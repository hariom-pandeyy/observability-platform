"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const express_1 = __importDefault(require("express"));
const multer_1 = __importDefault(require("multer"));
const db_1 = require("../db/db");
const Middleware_1 = require("../Middleware/Middleware");
const geminiFallback_1 = require("../services/geminiFallback");
const diagnosticProbe_1 = require("../services/diagnosticProbe");
const router = express_1.default.Router();
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";
const upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
});
function getAiUrl(path) {
    return `${AI_SERVICE_URL.replace(/\/+$/, "")}${path}`;
}
async function buildUserTelemetry(userId, selectedMonitorId) {
    const monitorsRes = await db_1.pool.query(`SELECT
       m.id,
       m.url,
       m.interval_seconds,
       COALESCE(
         (SELECT ml.status FROM monitor_logs ml WHERE ml.monitor_id = m.id ORDER BY ml.checked_at DESC LIMIT 1),
         'UNKNOWN'
       ) AS current_status,
       (SELECT ml.response_time FROM monitor_logs ml WHERE ml.monitor_id = m.id ORDER BY ml.checked_at DESC LIMIT 1) AS latest_response_ms,
       (SELECT ROUND(AVG(ml.response_time)) FROM monitor_logs ml WHERE ml.monitor_id = m.id AND ml.response_time IS NOT NULL) AS avg_response_ms
     FROM monitors m
     WHERE m.user_id = $1
     ORDER BY m.created_at DESC`, [userId]);
    const incidentsRes = await db_1.pool.query(`SELECT i.id, i.monitor_id, m.url, i.status, i.started_at, i.resolved_at
     FROM incidents i
     JOIN monitors m ON i.monitor_id = m.id
     WHERE m.user_id = $1
     ORDER BY i.started_at DESC
     LIMIT 15`, [userId]);
    let selectedMonitorLogs = [];
    let selectedMonitorUrl;
    const targetMonitor = monitorsRes.rows.find((m) => m.id === selectedMonitorId) ||
        monitorsRes.rows[0];
    if (targetMonitor) {
        selectedMonitorUrl = targetMonitor.url;
        const logsRes = await db_1.pool.query(`SELECT status, response_time, checked_at
       FROM monitor_logs
       WHERE monitor_id = $1
       ORDER BY checked_at DESC
       LIMIT 20`, [targetMonitor.id]);
        selectedMonitorLogs = logsRes.rows;
    }
    return {
        selectedMonitorUrl,
        telemetry: {
            total_monitors: monitorsRes.rows.length,
            up_monitors: monitorsRes.rows.filter((m) => m.current_status === "UP").length,
            down_monitors: monitorsRes.rows.filter((m) => m.current_status === "DOWN").length,
            monitors: monitorsRes.rows,
            recent_incidents: incidentsRes.rows,
            selected_monitor_recent_logs: selectedMonitorLogs,
        },
    };
}
/**
 * Health check bridging Node backend, FastAPI AI service, and Qdrant.
 */
router.get("/health", Middleware_1.authMiddleware, async (_req, res) => {
    try {
        const response = await fetch(getAiUrl("/health"));
        const data = await response.json();
        return res.json({
            node_ai_bridge: "ok",
            gemini_direct_configured: (0, geminiFallback_1.isGeminiConfigured)(),
            ai_service: data,
        });
    }
    catch (err) {
        return res.status((0, geminiFallback_1.isGeminiConfigured)() ? 200 : 503).json({
            node_ai_bridge: "ok",
            gemini_direct_configured: (0, geminiFallback_1.isGeminiConfigured)(),
            ai_service: {
                status: "unreachable",
                fallback_active: (0, geminiFallback_1.isGeminiConfigured)(),
                error: err instanceof Error ? err.message : "Failed to reach AI service",
            },
        });
    }
});
/**
 * List user's indexed runbooks.
 */
router.get("/runbooks", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const result = await db_1.pool.query(`SELECT id, title, file_name, file_type, monitor_url, page_count, chunks_count, created_at
       FROM ai_runbooks
       WHERE user_id = $1
       ORDER BY created_at DESC`, [req.userId]);
        return res.json(result.rows);
    }
    catch (err) {
        console.error("Error listing runbooks:", err);
        return res.status(500).json({ error: "Failed to load runbooks" });
    }
});
/**
 * Upload a PDF/DOCX/TXT/MD runbook or raw text note and index it in Qdrant.
 */
router.post("/runbooks/upload", Middleware_1.authMiddleware, upload.single("file"), async (req, res) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ error: "Unauthorized" });
        }
        const title = String(req.body.title || req.file?.originalname || "Runbook").trim();
        const monitorUrl = req.body.monitorUrl ? String(req.body.monitorUrl).trim() : "";
        const rawText = req.body.rawText ? String(req.body.rawText).trim() : "";
        if (!req.file && !rawText) {
            return res.status(400).json({ error: "Provide a runbook file or text content." });
        }
        const docId = crypto_1.default.randomUUID();
        const fileName = req.file ? req.file.originalname : `${title}.md`;
        const fileType = req.file
            ? req.file.originalname.split(".").pop()?.toLowerCase() || "txt"
            : "note";
        const plainTextContent = req.file
            ? ["txt", "md"].includes(fileType)
                ? req.file.buffer.toString("utf-8").trim()
                : ""
            : rawText;
        const form = new FormData();
        form.append("user_id", String(userId));
        form.append("title", title);
        form.append("doc_id", docId);
        if (monitorUrl)
            form.append("monitor_url", monitorUrl);
        if (req.file) {
            const blob = new Blob([new Uint8Array(req.file.buffer)], {
                type: req.file.mimetype || "application/octet-stream",
            });
            form.append("file", blob, req.file.originalname);
        }
        else {
            form.append("raw_text", rawText);
        }
        let indexed;
        try {
            const aiRes = await fetch(getAiUrl("/ai/runbooks/ingest"), {
                method: "POST",
                body: form,
            });
            if (!aiRes.ok) {
                const errBody = await aiRes.text();
                return res.status(aiRes.status).json({ error: errBody || "AI ingestion failed" });
            }
            indexed = (await aiRes.json());
        }
        catch (aiErr) {
            if (!(0, geminiFallback_1.isConnectionError)(aiErr)) {
                throw aiErr;
            }
            if (!plainTextContent) {
                return res.status(503).json({
                    error: "PDF/DOCX parsing requires Python ai-service (port 8000). Paste text notes or upload .txt/.md while ai-service is offline.",
                });
            }
            indexed = {
                doc_id: docId,
                title,
                chunks_indexed: Math.max(1, Math.ceil(plainTextContent.length / 800)),
                page_count: 1,
            };
        }
        const insertRes = await db_1.pool.query(`INSERT INTO ai_runbooks
         (id, user_id, title, file_name, file_type, monitor_url, page_count, chunks_count, content_text)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id, title, file_name, file_type, monitor_url, page_count, chunks_count, created_at`, [
            indexed.doc_id,
            userId,
            indexed.title,
            fileName,
            fileType,
            monitorUrl || null,
            indexed.page_count,
            indexed.chunks_indexed,
            plainTextContent || null,
        ]);
        return res.json({ success: true, runbook: insertRes.rows[0] });
    }
    catch (err) {
        console.error("Error uploading runbook:", err);
        return res.status(500).json({ error: "Runbook upload failed" });
    }
});
/**
 * Delete a runbook from both Qdrant and PostgreSQL.
 */
router.delete("/runbooks/:id", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const rawId = req.params.id;
        const docId = Array.isArray(rawId) ? rawId[0] : rawId;
        if (!userId || !docId) {
            return res.status(400).json({ error: "Missing user or document id" });
        }
        try {
            const aiRes = await fetch(getAiUrl(`/ai/runbooks/${encodeURIComponent(docId)}?user_id=${userId}`), { method: "DELETE" });
            if (!aiRes.ok) {
                const errBody = await aiRes.text();
                return res.status(aiRes.status).json({ error: errBody || "Failed to delete vectors" });
            }
        }
        catch (aiErr) {
            if (!(0, geminiFallback_1.isConnectionError)(aiErr)) {
                throw aiErr;
            }
        }
        await db_1.pool.query(`DELETE FROM ai_runbooks WHERE id = $1 AND user_id = $2`, [
            docId,
            userId,
        ]);
        return res.json({ success: true });
    }
    catch (err) {
        console.error("Error deleting runbook:", err);
        return res.status(500).json({ error: "Failed to delete runbook" });
    }
});
/**
 * Fetch saved AI analysis for an incident.
 */
router.get("/incidents/:incidentId/analysis", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const result = await db_1.pool.query(`SELECT * FROM incident_analyses WHERE incident_id = $1 AND user_id = $2`, [req.params.incidentId, req.userId]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: "No analysis generated yet" });
        }
        return res.json(result.rows[0]);
    }
    catch (err) {
        console.error("Error fetching analysis:", err);
        return res.status(500).json({ error: "Failed to load incident analysis" });
    }
});
/**
 * Run AI Root-Cause Analysis (RCA) on a specific incident using telemetry + Qdrant RAG.
 */
router.post("/incidents/:incidentId/analyze", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const incidentId = Number(req.params.incidentId);
        if (!userId || Number.isNaN(incidentId)) {
            return res.status(400).json({ error: "Invalid incident id" });
        }
        const incidentRes = await db_1.pool.query(`SELECT i.*, m.url, m.interval_seconds
         FROM incidents i
         JOIN monitors m ON i.monitor_id = m.id
         WHERE i.id = $1 AND m.user_id = $2`, [incidentId, userId]);
        const incident = incidentRes.rows[0];
        if (!incident) {
            return res.status(404).json({ error: "Incident not found" });
        }
        const logsRes = await db_1.pool.query(`SELECT status, response_time, checked_at, status_code, error_message
         FROM monitor_logs
         WHERE monitor_id = $1
         ORDER BY checked_at DESC
         LIMIT 25`, [incident.monitor_id]);
        const liveDiagnostic = await (0, diagnosticProbe_1.runLiveDiagnosticProbe)(incident.url);
        const totalChecks = logsRes.rows.length;
        const upChecks = logsRes.rows.filter((l) => l.status === "UP").length;
        const latencies = logsRes.rows
            .map((l) => l.response_time)
            .filter((v) => typeof v === "number");
        const avgMs = latencies.length > 0
            ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
            : 0;
        let analysis;
        const stats = {
            recent_checks: totalChecks,
            recent_up: upChecks,
            recent_down: totalChecks - upChecks,
            recent_avg_ms: avgMs,
        };
        const recentLogs = logsRes.rows.map((l) => ({
            status: String(l.status),
            response_time: typeof l.response_time === "number" ? l.response_time : null,
            checked_at: new Date(l.checked_at).toISOString(),
            status_code: typeof l.status_code === "number" ? l.status_code : null,
            error_message: typeof l.error_message === "string" ? l.error_message : null,
        }));
        try {
            const aiRes = await fetch(getAiUrl("/ai/incidents/analyze"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: userId,
                    incident_id: incident.id,
                    monitor_id: incident.monitor_id,
                    monitor_url: incident.url,
                    incident_status: incident.status,
                    started_at: new Date(incident.started_at).toISOString(),
                    resolved_at: incident.resolved_at
                        ? new Date(incident.resolved_at).toISOString()
                        : null,
                    interval_seconds: incident.interval_seconds,
                    stats,
                    recent_logs: recentLogs,
                    live_diagnostic: liveDiagnostic,
                }),
            });
            if (!aiRes.ok) {
                const errBody = await aiRes.text();
                return res.status(aiRes.status).json({ error: errBody || "AI RCA failed" });
            }
            analysis = (await aiRes.json());
        }
        catch (aiErr) {
            if (!(0, geminiFallback_1.isConnectionError)(aiErr)) {
                throw aiErr;
            }
            analysis = await (0, geminiFallback_1.analyzeIncidentWithGemini)({
                userId,
                incidentId: incident.id,
                monitorUrl: incident.url,
                incidentStatus: incident.status,
                startedAt: new Date(incident.started_at).toISOString(),
                resolvedAt: incident.resolved_at
                    ? new Date(incident.resolved_at).toISOString()
                    : null,
                intervalSeconds: incident.interval_seconds ?? null,
                stats,
                recentLogs,
                liveDiagnostic,
            });
        }
        const saved = await db_1.pool.query(`INSERT INTO incident_analyses
         (incident_id, user_id, severity, summary, probable_causes, recommended_actions, citations)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb)
         ON CONFLICT (incident_id) DO UPDATE SET
           severity = EXCLUDED.severity,
           summary = EXCLUDED.summary,
           probable_causes = EXCLUDED.probable_causes,
           recommended_actions = EXCLUDED.recommended_actions,
           citations = EXCLUDED.citations,
           updated_at = NOW()
         RETURNING *`, [
            incidentId,
            userId,
            analysis.severity,
            analysis.summary,
            JSON.stringify(analysis.probable_causes),
            JSON.stringify(analysis.recommended_actions),
            JSON.stringify(analysis.citations),
        ]);
        return res.json(saved.rows[0]);
    }
    catch (err) {
        console.error("Error analyzing incident:", err);
        const message = err instanceof Error ? err.message : "Incident analysis failed";
        const isConfigOrServiceIssue = message.includes("GEMINI_API_KEY") || (0, geminiFallback_1.isConnectionError)(err);
        return res.status(isConfigOrServiceIssue ? 503 : 500).json({
            error: message,
        });
    }
});
/**
 * Save a resolution note for an incident and index it into Qdrant for future RCA.
 */
router.post("/incidents/:incidentId/resolve-note", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const userId = req.userId;
        const incidentId = Number(req.params.incidentId);
        const resolutionNote = String(req.body.resolutionNote || "").trim();
        if (!userId || Number.isNaN(incidentId) || !resolutionNote) {
            return res.status(400).json({ error: "Resolution note is required" });
        }
        const incidentRes = await db_1.pool.query(`SELECT i.*, m.url
         FROM incidents i
         JOIN monitors m ON i.monitor_id = m.id
         WHERE i.id = $1 AND m.user_id = $2`, [incidentId, userId]);
        const incident = incidentRes.rows[0];
        if (!incident) {
            return res.status(404).json({ error: "Incident not found" });
        }
        try {
            const aiRes = await fetch(getAiUrl("/ai/incidents/index-resolution"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: userId,
                    incident_id: incident.id,
                    monitor_url: incident.url,
                    started_at: new Date(incident.started_at).toISOString(),
                    resolved_at: incident.resolved_at
                        ? new Date(incident.resolved_at).toISOString()
                        : null,
                    resolution_note: resolutionNote,
                }),
            });
            if (!aiRes.ok) {
                const errBody = await aiRes.text();
                return res
                    .status(aiRes.status)
                    .json({ error: errBody || "Failed to index resolution note" });
            }
        }
        catch (aiErr) {
            if (!(0, geminiFallback_1.isConnectionError)(aiErr)) {
                throw aiErr;
            }
        }
        await db_1.pool.query(`INSERT INTO incident_analyses
         (incident_id, user_id, severity, summary, resolution_note)
         VALUES ($1, $2, 'MEDIUM', 'Resolution note recorded.', $3)
         ON CONFLICT (incident_id) DO UPDATE SET
           resolution_note = EXCLUDED.resolution_note,
           updated_at = NOW()`, [incidentId, userId, resolutionNote]);
        return res.json({ success: true, resolution_note: resolutionNote });
    }
    catch (err) {
        console.error("Error indexing resolution note:", err);
        return res.status(500).json({ error: "Failed to save resolution note" });
    }
});
/**
 * Get AI copilot conversation history.
 */
router.get("/chat/history", Middleware_1.authMiddleware, async (req, res) => {
    try {
        const result = await db_1.pool.query(`SELECT id, role, content, citations, created_at
       FROM ai_chat_messages
       WHERE user_id = $1
       ORDER BY created_at ASC
       LIMIT 40`, [req.userId]);
        return res.json(result.rows);
    }
    catch (err) {
        console.error("Error fetching chat history:", err);
        return res.status(500).json({ error: "Failed to load chat history" });
    }
});
/**
 * Clear AI copilot conversation history.
 */
router.delete("/chat/history", Middleware_1.authMiddleware, async (req, res) => {
    try {
        await db_1.pool.query(`DELETE FROM ai_chat_messages WHERE user_id = $1`, [req.userId]);
        return res.json({ success: true });
    }
    catch (err) {
        console.error("Error clearing chat history:", err);
        return res.status(500).json({ error: "Failed to clear chat history" });
    }
});
/**
 * Stream AI copilot response via Server-Sent Events (SSE).
 */
router.post("/chat/stream", Middleware_1.authMiddleware, async (req, res) => {
    const userId = req.userId;
    const message = String(req.body.message || "").trim();
    const selectedMonitorId = req.body.selectedMonitorId
        ? Number(req.body.selectedMonitorId)
        : undefined;
    if (!userId || !message) {
        return res.status(400).json({ error: "Message is required" });
    }
    try {
        const historyRes = await db_1.pool.query(`SELECT role, content
       FROM ai_chat_messages
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 8`, [userId]);
        const history = historyRes.rows.reverse();
        const { telemetry, selectedMonitorUrl } = await buildUserTelemetry(userId, selectedMonitorId);
        await db_1.pool.query(`INSERT INTO ai_chat_messages (user_id, role, content) VALUES ($1, 'user', $2)`, [userId, message]);
        let aiRes = null;
        try {
            aiRes = await fetch(getAiUrl("/ai/chat/stream"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: userId,
                    message,
                    history,
                    telemetry,
                    selected_monitor_url: selectedMonitorUrl,
                }),
            });
        }
        catch (aiErr) {
            if (!(0, geminiFallback_1.isConnectionError)(aiErr)) {
                throw aiErr;
            }
            const { fullAnswer, citations } = await (0, geminiFallback_1.streamChatWithGemini)({
                userId,
                message,
                history,
                telemetry,
                ...(selectedMonitorUrl ? { selectedMonitorUrl } : {}),
                res,
            });
            if (fullAnswer.trim()) {
                await db_1.pool.query(`INSERT INTO ai_chat_messages (user_id, role, content, citations)
           VALUES ($1, 'assistant', $2, $3::jsonb)`, [userId, fullAnswer, JSON.stringify(citations)]);
            }
            return;
        }
        if (!aiRes.ok || !aiRes.body) {
            const errBody = await aiRes.text();
            return res.status(aiRes.status || 503).json({
                error: errBody || "AI service streaming unavailable",
            });
        }
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
        const reader = aiRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let fullAnswer = "";
        let citations = [];
        while (true) {
            const { value, done } = await reader.read();
            if (done)
                break;
            const chunkText = decoder.decode(value, { stream: true });
            res.write(chunkText);
            buffer += chunkText;
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";
            for (const line of lines) {
                if (!line.startsWith("data: "))
                    continue;
                try {
                    const parsed = JSON.parse(line.slice(6));
                    if (parsed.type === "meta" && Array.isArray(parsed.citations)) {
                        citations = parsed.citations;
                    }
                    else if (parsed.type === "token" && parsed.token) {
                        fullAnswer += parsed.token;
                    }
                }
                catch {
                    // Ignore partial SSE JSON lines during stream buffering
                }
            }
        }
        if (fullAnswer.trim()) {
            await db_1.pool.query(`INSERT INTO ai_chat_messages (user_id, role, content, citations)
         VALUES ($1, 'assistant', $2, $3::jsonb)`, [userId, fullAnswer, JSON.stringify(citations)]);
        }
        return res.end();
    }
    catch (err) {
        console.error("Chat stream error:", err);
        if (!res.headersSent) {
            return res.status(503).json({
                error: err instanceof Error ? err.message : "Failed to connect to AI service",
            });
        }
        res.write(`data: ${JSON.stringify({
            type: "error",
            error: err instanceof Error ? err.message : "Streaming error",
        })}\n\n`);
        return res.end();
    }
});
exports.default = router;
//# sourceMappingURL=ai.js.map