"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isGeminiConfigured = isGeminiConfigured;
exports.isConnectionError = isConnectionError;
exports.searchLocalKnowledge = searchLocalKnowledge;
exports.analyzeIncidentWithGemini = analyzeIncidentWithGemini;
exports.streamChatWithGemini = streamChatWithGemini;
const db_1 = require("../db/db");
function getGeminiConfig() {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
    return { apiKey, model };
}
function isGeminiConfigured() {
    return Boolean(getGeminiConfig().apiKey);
}
function isConnectionError(err) {
    if (!(err instanceof Error))
        return false;
    const msg = err.message.toLowerCase();
    const causeMsg = err.cause instanceof Error ? err.cause.message.toLowerCase() : "";
    return (msg.includes("fetch failed") ||
        msg.includes("econnrefused") ||
        causeMsg.includes("econnrefused"));
}
function tokenize(text) {
    return new Set(text.toLowerCase().match(/[a-z0-9_.-]{3,}/g) || []);
}
/**
 * Lightweight PostgreSQL keyword search over runbooks and past incident resolutions
 * when the Python + Qdrant service is offline.
 */
async function searchLocalKnowledge(userId, query, monitorUrl, limit = 4) {
    const queryTokens = tokenize(query);
    const candidates = [];
    const runbooksRes = await db_1.pool.query(`SELECT id, title, monitor_url, content_text
     FROM ai_runbooks
     WHERE user_id = $1 AND content_text IS NOT NULL`, [userId]);
    for (const row of runbooksRes.rows) {
        const content = String(row.content_text || "");
        if (!content.trim())
            continue;
        const docTokens = tokenize(`${row.title} ${content}`);
        const overlap = queryTokens.size > 0
            ? [...queryTokens].filter((t) => docTokens.has(t)).length /
                queryTokens.size
            : 0;
        const urlBoost = monitorUrl && row.monitor_url === monitorUrl ? 0.25 : 0;
        const score = Math.min(Number((0.35 + overlap * 0.5 + urlBoost).toFixed(3)), 1);
        candidates.push({
            doc_id: String(row.id),
            title: String(row.title),
            source_type: "runbook",
            page_number: 1,
            monitor_url: row.monitor_url || null,
            score,
            excerpt: content.slice(0, 260) + (content.length > 260 ? "..." : ""),
        });
    }
    const resolutionsRes = await db_1.pool.query(`SELECT ia.incident_id, ia.resolution_note, m.url
     FROM incident_analyses ia
     JOIN incidents i ON ia.incident_id = i.id
     JOIN monitors m ON i.monitor_id = m.id
     WHERE ia.user_id = $1 AND ia.resolution_note IS NOT NULL`, [userId]);
    for (const row of resolutionsRes.rows) {
        const note = String(row.resolution_note || "");
        if (!note.trim())
            continue;
        const docTokens = tokenize(`${row.url} ${note}`);
        const overlap = queryTokens.size > 0
            ? [...queryTokens].filter((t) => docTokens.has(t)).length /
                queryTokens.size
            : 0;
        const urlBoost = monitorUrl && row.url === monitorUrl ? 0.25 : 0;
        const score = Math.min(Number((0.35 + overlap * 0.5 + urlBoost).toFixed(3)), 1);
        candidates.push({
            doc_id: `incident-${row.incident_id}`,
            title: `Past Incident #${row.incident_id} (${row.url})`,
            source_type: "incident_resolution",
            page_number: 1,
            monitor_url: row.url,
            score,
            excerpt: note.slice(0, 260) + (note.length > 260 ? "..." : ""),
        });
    }
    return candidates.sort((a, b) => b.score - a.score).slice(0, limit);
}
function formatCitations(citations) {
    if (citations.length === 0) {
        return "No runbooks or past incident resolutions matched.";
    }
    return citations
        .map((c, idx) => `[${idx + 1}] ${c.title} (${c.source_type}, score=${c.score})\nExcerpt: ${c.excerpt}`)
        .join("\n\n");
}
function extractJsonBlock(rawText) {
    const cleaned = rawText.trim();
    const match = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
    const jsonStr = match && match[1] ? match[1].trim() : cleaned;
    return JSON.parse(jsonStr);
}
/**
 * Call Gemini REST API directly from Node for incident Root-Cause Analysis.
 */
async function analyzeIncidentWithGemini(params) {
    const { apiKey, model } = getGeminiConfig();
    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not configured in Backend/.env (and Python ai-service on port 8000 is not running).");
    }
    const citations = await searchLocalKnowledge(params.userId, `incident ${params.monitorUrl} ${params.incidentStatus} ${params.liveDiagnostic?.probe_error_code || ""} timeout latency error`, params.monitorUrl, 4);
    const logsText = params.recentLogs
        .slice(0, 20)
        .map((l) => {
        const latency = l.response_time !== null ? `${l.response_time} ms` : "no response";
        const extra = [
            l.status_code ? `HTTP ${l.status_code}` : null,
            l.error_message ? `error=${l.error_message}` : null,
        ]
            .filter(Boolean)
            .join(", ");
        return `- ${l.checked_at}: ${l.status} (${latency}${extra ? ` | ${extra}` : ""})`;
    })
        .join("\n") || "No recent logs available.";
    const diagnosticText = params.liveDiagnostic
        ? JSON.stringify(params.liveDiagnostic, null, 2)
        : "No live probe data available.";
    const systemInstruction = "You are an expert Site Reliability Engineer (SRE) AI assistant inside an Observability Platform. " +
        "Analyze the incident telemetry, live DNS/HTTP diagnostic probe, and retrieved runbooks strictly based on provided evidence. Never fabricate metrics.\n" +
        "IMPORTANT: Always check `live_diagnostic` FIRST. If `url_valid` is false (ERR_INVALID_URL) or `dns_resolved` is false (especially ENOTFOUND), " +
        "make the FIRST probable cause and summary clearly state that the monitored website URL/domain is likely wrong, mistyped, fake, unregistered, or expired—NOT a vague server crash or firewall issue. " +
        "Similarly, if an HTTP 4xx/5xx or specific network error code is present, cite that exact error code.\n" +
        "Respond ONLY with valid JSON matching this exact schema:\n" +
        '{"severity":"LOW|MEDIUM|HIGH|CRITICAL","summary":"2-3 sentence concise diagnosis citing concrete probe findings","probable_causes":["most likely cause first..."],"recommended_actions":["specific action first..."]}';
    const userPrompt = `Incident Details:\n` +
        `- URL: ${params.monitorUrl}\n` +
        `- Status: ${params.incidentStatus}\n` +
        `- Started At: ${params.startedAt}\n` +
        `- Resolved At: ${params.resolvedAt || "Still OPEN"}\n` +
        `- Check Interval: ${params.intervalSeconds ?? "unknown"}s\n` +
        `- Monitor Stats: ${JSON.stringify(params.stats)}\n\n` +
        `Live DNS / HTTP Diagnostic Probe (live_diagnostic):\n${diagnosticText}\n\n` +
        `Recent Monitor Logs (newest first):\n${logsText}\n\n` +
        `Retrieved Runbooks & Past Incident Resolutions:\n${formatCitations(citations)}`;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
                temperature: 0.2,
                responseMimeType: "application/json",
            },
        }),
    });
    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API error (${response.status}): ${errText}`);
    }
    const data = (await response.json());
    const rawText = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    try {
        const parsed = extractJsonBlock(rawText);
        const rawSeverity = String(parsed.severity || "HIGH").toUpperCase();
        const severity = (["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(rawSeverity)
            ? rawSeverity
            : params.incidentStatus === "OPEN"
                ? "HIGH"
                : "MEDIUM");
        return {
            severity,
            summary: String(parsed.summary || rawText).trim(),
            probable_causes: Array.isArray(parsed.probable_causes)
                ? parsed.probable_causes.map(String).slice(0, 5)
                : [],
            recommended_actions: Array.isArray(parsed.recommended_actions)
                ? parsed.recommended_actions.map(String).slice(0, 6)
                : [],
            citations,
        };
    }
    catch {
        return {
            severity: params.incidentStatus === "OPEN" ? "HIGH" : "MEDIUM",
            summary: rawText.trim() || "Unable to parse structured diagnosis.",
            probable_causes: ["See diagnosis summary above."],
            recommended_actions: ["Check target server logs, DNS, and SSL certificate."],
            citations,
        };
    }
}
/**
 * Stream Gemini chat completions as SSE directly to the Express response.
 */
async function streamChatWithGemini(params) {
    const { apiKey, model } = getGeminiConfig();
    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not configured in Backend/.env (and Python ai-service on port 8000 is not running).");
    }
    const citations = await searchLocalKnowledge(params.userId, params.message, params.selectedMonitorUrl, 4);
    const systemInstruction = "You are Observability AI Copilot, an SRE assistant helping the user understand " +
        "their website monitors, latency spikes, downtime incidents, and runbooks.\n" +
        "Rules:\n" +
        "1. Ground every claim in the Live Telemetry JSON or Retrieved Runbooks below.\n" +
        "2. If data is missing, say so clearly instead of guessing.\n" +
        "3. Cite matching runbooks inline as [1], [2], etc.\n" +
        "4. Keep responses concise and actionable.\n\n" +
        `Live Telemetry Context:\n${JSON.stringify(params.telemetry, null, 2)}\n\n` +
        `Retrieved Knowledge:\n${formatCitations(citations)}`;
    const contents = [
        ...params.history.slice(-8).map((item) => ({
            role: item.role === "assistant" ? "model" : "user",
            parts: [{ text: item.content }],
        })),
        { role: "user", parts: [{ text: params.message }] },
    ];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
    const geminiRes = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents,
            generationConfig: { temperature: 0.25 },
        }),
    });
    if (!geminiRes.ok || !geminiRes.body) {
        const errText = await geminiRes.text();
        throw new Error(`Gemini API error (${geminiRes.status}): ${errText}`);
    }
    params.res.setHeader("Content-Type", "text/event-stream");
    params.res.setHeader("Cache-Control", "no-cache");
    params.res.setHeader("Connection", "keep-alive");
    params.res.write(`data: ${JSON.stringify({ type: "meta", citations })}\n\n`);
    const reader = geminiRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullAnswer = "";
    while (true) {
        const { value, done } = await reader.read();
        if (done)
            break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
            if (!line.startsWith("data: "))
                continue;
            const jsonPart = line.slice(6).trim();
            if (!jsonPart)
                continue;
            try {
                const chunk = JSON.parse(jsonPart);
                const token = chunk.candidates?.[0]?.content?.parts
                    ?.map((p) => p.text || "")
                    .join("") || "";
                if (token) {
                    fullAnswer += token;
                    params.res.write(`data: ${JSON.stringify({ type: "token", token })}\n\n`);
                }
            }
            catch {
                // Ignore partial SSE lines
            }
        }
    }
    params.res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
    params.res.end();
    return { fullAnswer, citations };
}
//# sourceMappingURL=geminiFallback.js.map