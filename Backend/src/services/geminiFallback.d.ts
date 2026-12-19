import { Response } from "express";
import type { LiveDiagnosticResult } from "./diagnosticProbe";
export interface Citation {
    doc_id: string;
    title: string;
    source_type: string;
    page_number?: number | null;
    monitor_url?: string | null;
    score: number;
    excerpt: string;
}
export interface IncidentRcaResult {
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    summary: string;
    probable_causes: string[];
    recommended_actions: string[];
    citations: Citation[];
}
export declare function isGeminiConfigured(): boolean;
export declare function isConnectionError(err: unknown): boolean;
/**
 * Lightweight PostgreSQL keyword search over runbooks and past incident resolutions
 * when the Python + Qdrant service is offline.
 */
export declare function searchLocalKnowledge(userId: number, query: string, monitorUrl?: string, limit?: number): Promise<Citation[]>;
/**
 * Call Gemini REST API directly from Node for incident Root-Cause Analysis.
 */
export declare function analyzeIncidentWithGemini(params: {
    userId: number;
    incidentId: number;
    monitorUrl: string;
    incidentStatus: string;
    startedAt: string;
    resolvedAt: string | null;
    intervalSeconds: number | null;
    stats: Record<string, unknown>;
    recentLogs: Array<{
        status: string;
        response_time: number | null;
        checked_at: string;
        status_code?: number | null;
        error_message?: string | null;
    }>;
    liveDiagnostic?: LiveDiagnosticResult | null;
}): Promise<IncidentRcaResult>;
/**
 * Stream Gemini chat completions as SSE directly to the Express response.
 */
export declare function streamChatWithGemini(params: {
    userId: number;
    message: string;
    history: Array<{
        role: string;
        content: string;
    }>;
    telemetry: Record<string, unknown>;
    selectedMonitorUrl?: string;
    res: Response;
}): Promise<{
    fullAnswer: string;
    citations: Citation[];
}>;
//# sourceMappingURL=geminiFallback.d.ts.map