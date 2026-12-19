import { useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config/api";
import type { IncidentAnalysis } from "../types/ai";

interface IncidentRcaPanelProps {
  incidentId: number;
  incidentStatus: string;
}

const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: "#dc2626",
  HIGH: "#ea580c",
  MEDIUM: "#d97706",
  LOW: "#16a34a",
};

export function IncidentRcaPanel({
  incidentId,
  incidentStatus,
}: IncidentRcaPanelProps) {
  const [analysis, setAnalysis] = useState<IncidentAnalysis | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);

  const runAnalysis = async (forceRefresh = false) => {
    const token = localStorage.getItem("token");
    if (!token) return;

    setOpen(true);
    setLoading(true);
    setError("");

    try {
      if (!forceRefresh) {
        try {
          const cached = await axios.get<IncidentAnalysis>(
            `${API_BASE_URL}/api/ai/incidents/${incidentId}/analysis`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          setAnalysis(cached.data);
          setResolutionNote(cached.data.resolution_note || "");
          setLoading(false);
          return;
        } catch {
          // No cached RCA yet; generate fresh one below.
        }
      }

      const res = await axios.post<IncidentAnalysis>(
        `${API_BASE_URL}/api/ai/incidents/${incidentId}/analyze`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setAnalysis(res.data);
      setResolutionNote(res.data.resolution_note || "");
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.error || err.message
        : "Failed to run AI root-cause analysis";
      setError(String(msg));
    } finally {
      setLoading(false);
    }
  };

  const saveResolutionNote = async () => {
    if (!resolutionNote.trim()) return;
    const token = localStorage.getItem("token");
    if (!token) return;

    setSavingNote(true);
    setNoteSaved(false);
    setError("");
    try {
      await axios.post(
        `${API_BASE_URL}/api/ai/incidents/${incidentId}/resolve-note`,
        { resolutionNote },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setNoteSaved(true);
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.error || err.message
        : "Failed to save resolution note";
      setError(String(msg));
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div
      style={{ width: "100%", marginTop: "10px" }}
      onClick={(e) => e.stopPropagation()}
    >
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        <button
          onClick={() => (open ? setOpen(false) : runAnalysis(false))}
          style={{
            background: "linear-gradient(135deg, #2563eb, #7c3aed)",
            color: "white",
            border: "none",
            padding: "7px 14px",
            borderRadius: "8px",
            cursor: "pointer",
            fontSize: "12px",
            fontWeight: "bold",
          }}
        >
          {open ? "Hide AI RCA" : "✨ AI Root-Cause Analysis"}
        </button>

        {open && (
          <button
            onClick={() => runAnalysis(true)}
            disabled={loading}
            style={{
              background: "#0f172a",
              color: "#38bdf8",
              border: "1px solid #334155",
              padding: "7px 12px",
              borderRadius: "8px",
              cursor: loading ? "not-allowed" : "pointer",
              fontSize: "12px",
              fontWeight: 600,
            }}
          >
            {loading ? "Analyzing..." : "↻ Re-analyze"}
          </button>
        )}
      </div>

      {open && (
        <div
          style={{
            marginTop: "12px",
            background: "#0f172a",
            border: "1px solid #334155",
            borderRadius: "10px",
            padding: "16px",
            textAlign: "left",
          }}
        >
          {loading && (
            <p style={{ color: "#38bdf8", fontSize: "13px" }}>
              Analyzing monitor logs, latency trends, and Qdrant runbooks with Gemini...
            </p>
          )}

          {error && (
            <p style={{ color: "#f87171", fontSize: "13px", marginBottom: "8px" }}>
              {error}
            </p>
          )}

          {analysis && !loading && (
            <>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  marginBottom: "10px",
                }}
              >
                <span
                  style={{
                    background:
                      SEVERITY_COLORS[analysis.severity] || "#d97706",
                    color: "white",
                    padding: "3px 10px",
                    borderRadius: "999px",
                    fontSize: "11px",
                    fontWeight: "bold",
                  }}
                >
                  {analysis.severity} SEVERITY
                </span>
                <span style={{ color: "#94a3b8", fontSize: "12px" }}>
                  Grounded on logs + Qdrant knowledge base
                </span>
              </div>

              <p style={{ color: "#e2e8f0", fontSize: "14px", lineHeight: 1.5 }}>
                {analysis.summary}
              </p>

              {analysis.probable_causes?.length > 0 && (
                <div style={{ marginTop: "12px" }}>
                  <strong style={{ color: "#38bdf8", fontSize: "13px" }}>
                    Probable Causes
                  </strong>
                  <ul
                    style={{
                      margin: "6px 0 0 18px",
                      padding: 0,
                      color: "#cbd5e1",
                      fontSize: "13px",
                    }}
                  >
                    {analysis.probable_causes.map((cause, idx) => (
                      <li key={idx} style={{ marginBottom: "4px" }}>
                        {cause}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.recommended_actions?.length > 0 && (
                <div style={{ marginTop: "12px" }}>
                  <strong style={{ color: "#22c55e", fontSize: "13px" }}>
                    Recommended Actions
                  </strong>
                  <ul
                    style={{
                      margin: "6px 0 0 18px",
                      padding: 0,
                      color: "#cbd5e1",
                      fontSize: "13px",
                    }}
                  >
                    {analysis.recommended_actions.map((action, idx) => (
                      <li key={idx} style={{ marginBottom: "4px" }}>
                        {action}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.citations?.length > 0 && (
                <div style={{ marginTop: "12px" }}>
                  <strong style={{ color: "#c084fc", fontSize: "12px" }}>
                    Matched Runbook & Past Incident Citations
                  </strong>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "6px",
                      marginTop: "6px",
                    }}
                  >
                    {analysis.citations.map((c, idx) => (
                      <span
                        key={`${c.doc_id}-${idx}`}
                        title={c.excerpt}
                        style={{
                          background: "#1e293b",
                          border: "1px solid #334155",
                          color: "#cbd5e1",
                          padding: "4px 8px",
                          borderRadius: "6px",
                          fontSize: "11px",
                        }}
                      >
                        [{idx + 1}] {c.title}
                        {c.page_number ? ` · p.${c.page_number}` : ""} (
                        {Math.round(c.score * 100)}%)
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div
                style={{
                  marginTop: "14px",
                  paddingTop: "12px",
                  borderTop: "1px solid #1e293b",
                }}
              >
                <label
                  style={{
                    display: "block",
                    color: "#94a3b8",
                    fontSize: "12px",
                    marginBottom: "6px",
                  }}
                >
                  Save Fix / Resolution Note to Qdrant (helps future{" "}
                  {incidentStatus === "RESOLVED" ? "incidents" : "auto-RCA"})
                </label>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <input
                    type="text"
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="e.g., Fixed expired TLS cert on Nginx ingress & restarted pod"
                    style={{
                      flex: 1,
                      minWidth: "220px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      border: "1px solid #334155",
                      background: "#1e293b",
                      color: "white",
                      fontSize: "13px",
                    }}
                  />
                  <button
                    onClick={saveResolutionNote}
                    disabled={savingNote || !resolutionNote.trim()}
                    style={{
                      background: "#16a34a",
                      color: "white",
                      border: "none",
                      padding: "8px 14px",
                      borderRadius: "8px",
                      cursor: savingNote ? "not-allowed" : "pointer",
                      fontSize: "12px",
                      fontWeight: "bold",
                    }}
                  >
                    {savingNote ? "Indexing..." : "Index Fix in Qdrant"}
                  </button>
                </div>
                {noteSaved && (
                  <p
                    style={{
                      color: "#4ade80",
                      fontSize: "12px",
                      marginTop: "6px",
                    }}
                  >
                    Resolution note indexed into Qdrant vector knowledge base.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
