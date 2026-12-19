import io
import math
import os
import re
import uuid
from functools import lru_cache
from typing import Optional

import httpx
from docx import Document as DocxDocument
from huggingface_hub import InferenceClient
from langchain_core.embeddings import Embeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    FieldCondition,
    Filter,
    FilterSelector,
    MatchValue,
    PointStruct,
    VectorParams,
)

from app.config import settings
from app.schemas import Citation

VECTOR_SIZE = 384  # Shared dimension for all-MiniLM-L6-v2 and Gemini 384-dim embeddings


def _l2_normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(v * v for v in vec))
    if norm == 0:
        return vec
    return [v / norm for v in vec]


def _mean_pool_if_nested(raw: object) -> list[float]:
    """Convert HF feature-extraction output (1D or 2D token matrix) into a 1D vector."""
    if hasattr(raw, "tolist"):
        raw = raw.tolist()  # type: ignore[union-attr]
    if isinstance(raw, list) and raw and isinstance(raw[0], list):
        dim = len(raw[0])
        count = len(raw)
        pooled = [sum(row[i] for row in raw) / count for i in range(dim)]
        return _l2_normalize([float(x) for x in pooled])
    if isinstance(raw, list):
        return _l2_normalize([float(x) for x in raw])
    raise ValueError("Unexpected embedding response format.")


class RemoteEmbeddings(Embeddings):
    """Low-memory HTTP embeddings compatible with Render 512MB tier.

    Uses Hugging Face Inference API when HF_TOKEN is configured, and falls back
    to Gemini 384-dim embeddings so zero PyTorch RAM is consumed in-container.
    """

    def __init__(self) -> None:
        self.hf_token = (
            settings.hf_token.strip()
            or os.getenv("HUGGINGFACEHUB_API_TOKEN", "").strip()
        )
        self.hf_client = (
            InferenceClient(token=self.hf_token, timeout=30.0)
            if self.hf_token
            else None
        )

    def _embed_with_hf(self, texts: list[str]) -> list[list[float]]:
        assert self.hf_client is not None
        vectors: list[list[float]] = []
        for text in texts:
            raw = self.hf_client.feature_extraction(
                text, model=settings.hf_embedding_model
            )
            vectors.append(_mean_pool_if_nested(raw))
        return vectors

    def _embed_with_gemini(self, texts: list[str]) -> list[list[float]]:
        api_key = settings.gemini_api_key.strip()
        if not api_key:
            raise ValueError("GEMINI_API_KEY is not configured for embeddings.")

        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"gemini-embedding-001:batchEmbedContents?key={api_key}"
        )
        vectors: list[list[float]] = []
        with httpx.Client(timeout=30.0) as client:
            for start in range(0, len(texts), 50):
                batch = texts[start : start + 50]
                payload = {
                    "requests": [
                        {
                            "model": "models/gemini-embedding-001",
                            "content": {"parts": [{"text": t}]},
                            "outputDimensionality": VECTOR_SIZE,
                        }
                        for t in batch
                    ]
                }
                res = client.post(url, json=payload)
                if not res.is_success:
                    raise RuntimeError(
                        f"Gemini embedding error ({res.status_code}): {res.text}"
                    )
                data = res.json()
                for item in data.get("embeddings", []):
                    vectors.append(
                        _l2_normalize([float(x) for x in item.get("values", [])])
                    )
        return vectors

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        if self.hf_client is not None:
            try:
                return self._embed_with_hf(texts)
            except Exception:
                pass
        return self._embed_with_gemini(texts)

    def embed_query(self, text: str) -> list[float]:
        return self.embed_documents([text])[0]


@lru_cache(maxsize=1)
def get_embeddings() -> RemoteEmbeddings:
    """Return a cached low-memory HTTP embeddings client."""
    return RemoteEmbeddings()


@lru_cache(maxsize=1)
def get_qdrant_client() -> QdrantClient:
    """Return a cached Qdrant client instance (remote URL or local embedded path)."""
    qdrant_dir = settings.qdrant_path.strip()
    if qdrant_dir:
        os.makedirs(qdrant_dir, exist_ok=True)
        return QdrantClient(path=qdrant_dir)
    api_key = settings.qdrant_api_key.strip() or None
    return QdrantClient(url=settings.qdrant_url, api_key=api_key, timeout=15.0)


def ensure_collection() -> None:
    """Create the Qdrant knowledge collection if it does not already exist."""
    client = get_qdrant_client()
    collections = client.get_collections().collections
    if any(c.name == settings.qdrant_collection for c in collections):
        return

    client.create_collection(
        collection_name=settings.qdrant_collection,
        vectors_config=VectorParams(size=VECTOR_SIZE, distance=Distance.COSINE),
    )


def extract_pages_from_bytes(filename: str, content: bytes) -> list[tuple[int, str]]:
    """Extract (page_number, text) pairs from PDF, DOCX, TXT, or Markdown files."""
    lower = filename.lower()
    if lower.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        pages: list[tuple[int, str]] = []
        for idx, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages.append((idx, text))
        return pages

    if lower.endswith(".docx"):
        doc = DocxDocument(io.BytesIO(content))
        text = "\n".join(p.text.strip() for p in doc.paragraphs if p.text.strip())
        return [(1, text)] if text else []

    text = content.decode("utf-8", errors="ignore").strip()
    return [(1, text)] if text else []


def index_document_pages(
    *,
    user_id: int,
    doc_id: str,
    title: str,
    source_type: str,
    pages: list[tuple[int, str]],
    monitor_url: Optional[str] = None,
) -> int:
    """Chunk extracted pages, embed with Hugging Face, and upsert into Qdrant."""
    if not pages:
        return 0

    ensure_collection()
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
        separators=["\n\n", "\n", ". ", " ", ""],
    )

    chunks: list[dict] = []
    for page_number, page_text in pages:
        for chunk_text in splitter.split_text(page_text):
            cleaned = chunk_text.strip()
            if cleaned:
                chunks.append({"page_number": page_number, "text": cleaned})

    if not chunks:
        return 0

    embeddings = get_embeddings()
    vectors = embeddings.embed_documents([c["text"] for c in chunks])

    points = []
    for idx, (chunk, vector) in enumerate(zip(chunks, vectors)):
        # Deterministic UUID per (doc_id, chunk_index) prevents duplicate vectors on re-index.
        point_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, f"{user_id}:{doc_id}:{idx}"))
        points.append(
            PointStruct(
                id=point_id,
                vector=vector,
                payload={
                    "user_id": user_id,
                    "doc_id": doc_id,
                    "title": title,
                    "source_type": source_type,
                    "monitor_url": monitor_url,
                    "page_number": chunk["page_number"],
                    "chunk_index": idx,
                    "text": chunk["text"],
                },
            )
        )

    get_qdrant_client().upsert(collection_name=settings.qdrant_collection, points=points)
    return len(points)


def delete_document_vectors(user_id: int, doc_id: str) -> None:
    """Remove all vector points belonging to a user's document."""
    ensure_collection()
    query_filter = Filter(
        must=[
            FieldCondition(key="user_id", match=MatchValue(value=user_id)),
            FieldCondition(key="doc_id", match=MatchValue(value=doc_id)),
        ]
    )
    get_qdrant_client().delete(
        collection_name=settings.qdrant_collection,
        points_selector=FilterSelector(filter=query_filter),
    )


def _tokenize(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9_.-]{3,}", text.lower()))


def hybrid_search(
    *,
    user_id: int,
    query: str,
    limit: int = 5,
    monitor_url: Optional[str] = None,
) -> list[Citation]:
    """Retrieve semantic candidates from Qdrant and rerank using lexical + URL boost."""
    if not query.strip():
        return []

    ensure_collection()
    query_vector = get_embeddings().embed_query(query)
    user_filter = Filter(
        must=[FieldCondition(key="user_id", match=MatchValue(value=user_id))]
    )

    hits = get_qdrant_client().query_points(
        collection_name=settings.qdrant_collection,
        query=query_vector,
        query_filter=user_filter,
        limit=max(limit * 3, 12),
        with_payload=True,
    ).points

    query_tokens = _tokenize(query)
    reranked: list[tuple[float, Citation]] = []

    for hit in hits:
        payload = hit.payload or {}
        text = str(payload.get("text", ""))
        doc_tokens = _tokenize(f"{payload.get('title', '')} {text}")
        overlap = (
            len(query_tokens & doc_tokens) / max(len(query_tokens), 1)
            if query_tokens
            else 0.0
        )
        url_boost = (
            0.12
            if monitor_url and payload.get("monitor_url") == monitor_url
            else 0.0
        )
        combined_score = float(hit.score) * 0.78 + overlap * 0.22 + url_boost

        citation = Citation(
            doc_id=str(payload.get("doc_id", "")),
            title=str(payload.get("title", "Runbook")),
            source_type=str(payload.get("source_type", "runbook")),
            page_number=payload.get("page_number"),
            monitor_url=payload.get("monitor_url"),
            score=round(min(combined_score, 1.0), 3),
            excerpt=text[:260] + ("..." if len(text) > 260 else ""),
        )
        reranked.append((combined_score, citation))

    reranked.sort(key=lambda item: item[0], reverse=True)
    return [item[1] for item in reranked[:limit]]
