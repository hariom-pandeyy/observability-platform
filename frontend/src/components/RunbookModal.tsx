import { useEffect, useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config/api";
import type { RunbookItem } from "../types/ai";

interface RunbookModalProps {
  open: boolean;
  onClose: () => void;
  monitors: Array<{ id: number; url: string }>;
}

export function RunbookModal({ open, onClose, monitors }: RunbookModalProps) {
  const [runbooks, setRunbooks] = useState<RunbookItem[]>([]);
  const [title, setTitle] = useState("");
  const [monitorUrl, setMonitorUrl] = useState("");
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const fetchRunbooks = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await axios.get<RunbookItem[]>(
        `${API_BASE_URL}/api/ai/runbooks`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setRunbooks(res.data);
    } catch {
      // Ignore initial load error until modal action
    }
  };

  useEffect(() => {
    if (open) {
      fetchRunbooks();
    }
  }, [open]);

  if (!open) return null;

  const handleUpload = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    if (!file && !rawText.trim()) {
      setError("Upload a PDF/DOCX/TXT/MD file or paste runbook notes.");
      return;
    }

    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append(
        "title",
        title.trim() || file?.name || "Troubleshooting Runbook"
      );
      if (monitorUrl) form.append("monitorUrl", monitorUrl);
      if (file) {
        form.append("file", file);
      } else {
        form.append("rawText", rawText);
      }

      await axios.post(`${API_BASE_URL}/api/ai/runbooks/upload`, form, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setTitle("");
      setMonitorUrl("");
      setRawText("");
      setFile(null);
      await fetchRunbooks();
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.error || err.message
        : "Failed to upload runbook";
      setError(String(msg));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/ai/runbooks/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setRunbooks((prev) => prev.filter((r) => r.id !== id));
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.error || err.message
        : "Failed to delete runbook";
      setError(String(msg));
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(2, 6, 23, 0.78)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: "20px",
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "720px",
          maxHeight: "88vh",
          overflowY: "auto",
          background: "#1e293b",
          border: "1px solid #334155",
          borderRadius: "16px",
          padding: "24px",
          color: "white",
          textAlign: "left",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px",
          }}
        >
          <div>
            <h2 style={{ margin: 0, color: "white" }}>
              📚 Runbooks & Knowledge Base (Qdrant RAG)
            </h2>
            <p style={{ color: "#94a3b8", fontSize: "13px", marginTop: "4px" }}>
              Upload PDF, DOCX, Markdown, or TXT runbooks. AI Copilot and Root-Cause Analysis cite these pages automatically.
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "#334155",
              color: "white",
              border: "none",
              borderRadius: "8px",
              padding: "6px 12px",
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            background: "#0f172a",
            border: "1px solid #334155",
            borderRadius: "12px",
            padding: "16px",
            marginBottom: "20px",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "10px",
              marginBottom: "10px",
            }}
          >
            <input
              type="text"
              placeholder="Runbook Title (e.g. Nginx 502 Playbook)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #334155",
                background: "#1e293b",
                color: "white",
              }}
            />

            <select
              value={monitorUrl}
              onChange={(e) => setMonitorUrl(e.target.value)}
              style={{
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #334155",
                background: "#1e293b",
                color: "white",
              }}
            >
              <option value="">All Monitors (Global Runbook)</option>
              {monitors.map((m) => (
                <option key={m.id} value={m.url}>
                  {m.url}
                </option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: "10px" }}>
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              style={{ color: "#cbd5e1", fontSize: "13px" }}
            />
          </div>

          {!file && (
            <textarea
              rows={3}
              placeholder="Or paste troubleshooting steps / architecture notes here..."
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #334155",
                background: "#1e293b",
                color: "white",
                marginBottom: "10px",
                fontFamily: "inherit",
              }}
            />
          )}

          {error && (
            <p style={{ color: "#f87171", fontSize: "13px", marginBottom: "8px" }}>
              {error}
            </p>
          )}

          <button
            onClick={handleUpload}
            disabled={uploading}
            style={{
              background: "#2563eb",
              color: "white",
              border: "none",
              padding: "10px 18px",
              borderRadius: "8px",
              cursor: uploading ? "not-allowed" : "pointer",
              fontWeight: "bold",
            }}
          >
            {uploading ? "Embedding & Indexing..." : "Index Runbook in Qdrant"}
          </button>
        </div>

        <h3 style={{ margin: "0 0 10px 0", fontSize: "16px", color: "#38bdf8" }}>
          Indexed Documents ({runbooks.length})
        </h3>
        {runbooks.length === 0 ? (
          <p style={{ color: "#94a3b8", fontSize: "13px" }}>
            No runbooks uploaded yet. Upload a PDF/DOCX or paste notes above.
          </p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {runbooks.map((rb) => (
              <div
                key={rb.id}
                style={{
                  background: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: "10px",
                  padding: "12px 14px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div>
                  <strong style={{ fontSize: "14px" }}>{rb.title}</strong>
                  <p style={{ color: "#94a3b8", fontSize: "12px", marginTop: "4px" }}>
                    {rb.file_name} · {rb.page_count} page(s) · {rb.chunks_count}{" "}
                    chunks
                    {rb.monitor_url ? ` · Scoped to ${rb.monitor_url}` : ""}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(rb.id)}
                  style={{
                    background: "#ef4444",
                    color: "white",
                    border: "none",
                    padding: "6px 12px",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "12px",
                  }}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
