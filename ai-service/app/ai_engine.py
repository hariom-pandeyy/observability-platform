import json
import re
from typing import Any, AsyncIterator

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI

from app.config import settings
from app.schemas import (
    ChatRequest,
    Citation,
    IncidentAnalysisResponse,
    IncidentAnalyzeRequest,
)
from app.vector_store import hybrid_search


def _get_llm(streaming: bool = False) -> ChatGoogleGenerativeAI:
    """Instantiate the Gemini chat model via LangChain."""
    if not settings.gemini_api_key.strip():
        raise ValueError("GEMINI_API_KEY is not configured in ai-service.")
    return ChatGoogleGenerativeAI(
        model=settings.gemini_model,
        google_api_key=settings.gemini_api_key,
        temperature=0.2,
        streaming=streaming,
    )


def _safe_search(
    *, user_id: int, query: str, monitor_url: str | None = None, limit: int = 4
) -> list[Citation]:
    """Query Qdrant safely so telemetry analysis never fails if Qdrant has no data yet."""
    try:
        return hybrid_search(
            user_id=user_id,
            query=query,
            limit=limit,
            monitor_url=monitor_url,
        )
    except Exception:
        return []


def _format_citations_context(citations: list[Citation]) -> str:
    if not citations:
        return "No matching runbooks or past incident resolutions found in Qdrant."

    lines = []
    for idx, c in enumerate(citations, start=1):
        page_info = f" (Page {c.page_number})" if c.page_number else ""
        lines.append(
            f"[{idx}] {c.title}{page_info} | type={c.source_type} | score={c.score}\n"
            f"Excerpt: {c.excerpt}"
        )
    return "\n\n".join(lines)


def _extract_json_block(raw_text: str) -> dict[str, Any]:
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    return json.loads(cleaned)


async def analyze_incident(payload: IncidentAnalyzeRequest) -> IncidentAnalysisResponse:
    """Generate a grounded Root Cause Analysis for a monitor incident."""
    search_query = (
        f"incident {payload.monitor_url} status {payload.incident_status} "
        f"timeout downtime latency error troubleshooting"
    )
    citations = _safe_search(
        user_id=payload.user_id,
        query=search_query,
        monitor_url=payload.monitor_url,
        limit=4,
    )

    logs_text = "\n".join(
        f"- {log.checked_at}: {log.status} ({log.response_time if log.response_time is not None else 'no response'} ms"
        f"{f' | HTTP {log.status_code}' if log.status_code else ''}"
        f"{f' | error={log.error_message}' if log.error_message else ''})"
        for log in payload.recent_logs[:20]
    ) or "No recent logs available."

    diagnostic_text = (
        json.dumps(payload.live_diagnostic, indent=2)
        if payload.live_diagnostic
        else "No live probe data available."
    )

    system_prompt = (
        "You are an expert Site Reliability Engineer (SRE) AI assistant inside an "
        "Observability Platform. Analyze the incident telemetry, live DNS/HTTP diagnostic probe, "
        "and retrieved runbooks/past incidents strictly based on provided evidence. Never fabricate metrics or logs.\n"
        "IMPORTANT: Always check `live_diagnostic` FIRST. If `url_valid` is false (ERR_INVALID_URL) or "
        "`dns_resolved` is false (especially ENOTFOUND), make the FIRST probable cause and summary clearly "
        "state that the monitored website URL/domain is likely wrong, mistyped, fake, unregistered, or expired—"
        "NOT a vague server crash or firewall issue. Cite exact HTTP or network error codes when present.\n"
        "Respond ONLY with valid JSON matching this exact schema:\n"
        "{\n"
        '  "severity": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",\n'
        '  "summary": "2-3 sentence concise diagnosis citing concrete probe findings",\n'
        '  "probable_causes": ["most likely cause first"],\n'
        '  "recommended_actions": ["specific action first"]\n'
        "}"
    )

    user_prompt = (
        f"Incident Details:\n"
        f"- URL: {payload.monitor_url}\n"
        f"- Status: {payload.incident_status}\n"
        f"- Started At: {payload.started_at}\n"
        f"- Resolved At: {payload.resolved_at or 'Still OPEN'}\n"
        f"- Check Interval: {payload.interval_seconds or 'unknown'}s\n"
        f"- Monitor Stats: {json.dumps(payload.stats)}\n\n"
        f"Live DNS / HTTP Diagnostic Probe (live_diagnostic):\n{diagnostic_text}\n\n"
        f"Recent Monitor Logs (newest first):\n{logs_text}\n\n"
        f"Retrieved Runbooks & Past Incident Resolutions (Qdrant):\n"
        f"{_format_citations_context(citations)}"
    )

    llm = _get_llm(streaming=False)
    response = await llm.ainvoke(
        [SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)]
    )
    content = (
        response.content
        if isinstance(response.content, str)
        else json.dumps(response.content)
    )

    try:
        parsed = _extract_json_block(content)
        severity = str(parsed.get("severity", "HIGH")).upper()
        if severity not in {"LOW", "MEDIUM", "HIGH", "CRITICAL"}:
            severity = "HIGH" if payload.incident_status == "OPEN" else "MEDIUM"
        return IncidentAnalysisResponse(
            severity=severity,  # type: ignore[arg-type]
            summary=str(parsed.get("summary", content)).strip(),
            probable_causes=[str(x) for x in parsed.get("probable_causes", [])][:5],
            recommended_actions=[
                str(x) for x in parsed.get("recommended_actions", [])
            ][:6],
            citations=citations,
        )
    except Exception:
        return IncidentAnalysisResponse(
            severity="HIGH" if payload.incident_status == "OPEN" else "MEDIUM",
            summary=content.strip(),
            probable_causes=["See summary for detailed diagnosis."],
            recommended_actions=["Inspect target endpoint logs and DNS/SSL health."],
            citations=citations,
        )


def _build_chat_messages(
    req: ChatRequest, citations: list[Citation]
) -> list[SystemMessage | HumanMessage | AIMessage]:
    system_prompt = (
        "You are Observability AI Copilot, an SRE assistant helping the user understand "
        "their website monitors, latency spikes, downtime incidents, and runbooks.\n"
        "Rules:\n"
        "1. Ground every claim in the Live Telemetry JSON or Retrieved Runbook Citations below.\n"
        "2. If data is missing, state clearly what is missing instead of guessing.\n"
        "3. When referencing a retrieved runbook or past incident, cite it inline as [1], [2], etc.\n"
        "4. Keep responses concise, structured with clear bullet points, and actionable.\n\n"
        f"Live Telemetry Context:\n{json.dumps(req.telemetry, indent=2)}\n\n"
        f"Retrieved Knowledge (Qdrant Runbooks & Past Resolutions):\n"
        f"{_format_citations_context(citations)}"
    )

    messages: list[SystemMessage | HumanMessage | AIMessage] = [
        SystemMessage(content=system_prompt)
    ]
    for item in req.history[-8:]:
        if item.role == "user":
            messages.append(HumanMessage(content=item.content))
        else:
            messages.append(AIMessage(content=item.content))
    messages.append(HumanMessage(content=req.message))
    return messages


async def run_chat(req: ChatRequest) -> tuple[str, list[Citation]]:
    """Run a non-streaming grounded chat turn."""
    citations = _safe_search(
        user_id=req.user_id,
        query=req.message,
        monitor_url=req.selected_monitor_url,
        limit=4,
    )
    llm = _get_llm(streaming=False)
    result = await llm.ainvoke(_build_chat_messages(req, citations))
    text = (
        result.content
        if isinstance(result.content, str)
        else json.dumps(result.content)
    )
    return text, citations


async def stream_chat_events(req: ChatRequest) -> AsyncIterator[str]:
    """Yield SSE-formatted chunks containing citations first, then streamed tokens."""
    citations = _safe_search(
        user_id=req.user_id,
        query=req.message,
        monitor_url=req.selected_monitor_url,
        limit=4,
    )
    meta_payload = {
        "type": "meta",
        "citations": [c.model_dump() for c in citations],
    }
    yield f"data: {json.dumps(meta_payload)}\n\n"

    try:
        llm = _get_llm(streaming=True)
        async for chunk in llm.astream(_build_chat_messages(req, citations)):
            token = chunk.content if isinstance(chunk.content, str) else ""
            if token:
                yield f"data: {json.dumps({'type': 'token', 'token': token})}\n\n"
        yield f"data: {json.dumps({'type': 'done'})}\n\n"
    except Exception as exc:
        yield f"data: {json.dumps({'type': 'error', 'error': str(exc)})}\n\n"
