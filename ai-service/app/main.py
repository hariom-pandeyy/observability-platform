import uuid
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from app.ai_engine import analyze_incident, run_chat, stream_chat_events
from app.config import settings
from app.schemas import (
    ChatRequest,
    ChatResponse,
    IncidentAnalysisResponse,
    IncidentAnalyzeRequest,
    IndexResolutionRequest,
    IngestResponse,
)
from app.vector_store import (
    delete_document_vectors,
    extract_pages_from_bytes,
    get_qdrant_client,
    index_document_pages,
)

app = FastAPI(
    title="Observability AI Service",
    description="LangChain + Gemini + HuggingFace + Qdrant AIOps microservice",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict:
    """Report readiness of the AI service, Gemini key configuration, and Qdrant."""
    qdrant_ok = False
    qdrant_error: Optional[str] = None
    try:
        get_qdrant_client().get_collections()
        qdrant_ok = True
    except Exception as exc:
        qdrant_error = str(exc)

    return {
        "status": "ok",
        "gemini_configured": bool(settings.gemini_api_key.strip()),
        "gemini_model": settings.gemini_model,
        "embedding_model": settings.hf_embedding_model,
        "qdrant_ok": qdrant_ok,
        "qdrant_error": qdrant_error,
    }


@app.post("/ai/runbooks/ingest", response_model=IngestResponse)
async def ingest_runbook(
    user_id: int = Form(...),
    title: str = Form(...),
    doc_id: Optional[str] = Form(None),
    monitor_url: Optional[str] = Form(None),
    raw_text: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
) -> IngestResponse:
    """Parse a PDF/DOCX/TXT/MD runbook or raw text and index its chunks in Qdrant."""
    assigned_doc_id = doc_id or str(uuid.uuid4())
    pages: list[tuple[int, str]] = []

    if file is not None:
        content = await file.read()
        if not content:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")
        pages = extract_pages_from_bytes(file.filename or "runbook.txt", content)
    elif raw_text and raw_text.strip():
        pages = [(1, raw_text.strip())]
    else:
        raise HTTPException(
            status_code=400, detail="Provide either a file or raw_text to index."
        )

    if not pages:
        raise HTTPException(
            status_code=422, detail="Could not extract readable text from document."
        )

    try:
        chunks_indexed = index_document_pages(
            user_id=user_id,
            doc_id=assigned_doc_id,
            title=title.strip() or "Untitled Runbook",
            source_type="runbook",
            pages=pages,
            monitor_url=monitor_url.strip() if monitor_url else None,
        )
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Vector indexing failed: {exc}")

    return IngestResponse(
        doc_id=assigned_doc_id,
        title=title.strip() or "Untitled Runbook",
        chunks_indexed=chunks_indexed,
        page_count=len(pages),
    )


@app.delete("/ai/runbooks/{doc_id}")
def remove_runbook(doc_id: str, user_id: int = Query(...)) -> dict:
    """Delete all vectors for a runbook belonging to the specified user."""
    try:
        delete_document_vectors(user_id=user_id, doc_id=doc_id)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Vector deletion failed: {exc}")
    return {"success": True, "doc_id": doc_id}


@app.post("/ai/incidents/analyze", response_model=IncidentAnalysisResponse)
async def analyze_incident_endpoint(
    payload: IncidentAnalyzeRequest,
) -> IncidentAnalysisResponse:
    """Perform RAG-grounded root-cause analysis for an incident."""
    try:
        return await analyze_incident(payload)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"RCA generation failed: {exc}")


@app.post("/ai/incidents/index-resolution", response_model=IngestResponse)
def index_resolution(payload: IndexResolutionRequest) -> IngestResponse:
    """Index a resolved incident's root-cause note into Qdrant for future incidents."""
    doc_id = f"incident-{payload.incident_id}"
    title = f"Past Incident #{payload.incident_id} ({payload.monitor_url})"
    text = (
        f"Monitor URL: {payload.monitor_url}\n"
        f"Started: {payload.started_at}\n"
        f"Resolved: {payload.resolved_at or 'Resolved'}\n"
        f"Resolution Note:\n{payload.resolution_note.strip()}"
    )
    try:
        chunks_indexed = index_document_pages(
            user_id=payload.user_id,
            doc_id=doc_id,
            title=title,
            source_type="incident_resolution",
            pages=[(1, text)],
            monitor_url=payload.monitor_url,
        )
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Vector indexing failed: {exc}")

    return IngestResponse(
        doc_id=doc_id,
        title=title,
        chunks_indexed=chunks_indexed,
        page_count=1,
    )


@app.post("/ai/chat", response_model=ChatResponse)
async def chat_endpoint(payload: ChatRequest) -> ChatResponse:
    """Non-streaming AI copilot chat endpoint."""
    try:
        answer, citations = await run_chat(payload)
        return ChatResponse(answer=answer, citations=citations)
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Chat failed: {exc}")


@app.post("/ai/chat/stream")
async def chat_stream_endpoint(payload: ChatRequest) -> StreamingResponse:
    """Server-Sent Events (SSE) streaming AI copilot chat endpoint."""
    return StreamingResponse(
        stream_chat_events(payload),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )
