import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { API_BASE_URL } from "../config/api";
import type { ChatMessage, Citation } from "../types/ai";

interface AiCopilotDrawerProps {
  selectedMonitorId?: number | null;
}

const QUICK_PROMPTS = [
  "Summarize my current system health",
  "Why are my OPEN incidents failing and how do I fix them?",
  "Which monitor has the highest latency spikes?",
];

export function AiCopilotDrawer({ selectedMonitorId }: AiCopilotDrawerProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await axios.get<ChatMessage[]>(
        `${API_BASE_URL}/api/ai/chat/history`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMessages(res.data);
    } catch {
      // Ignore if backend AI tables not initialized yet
    }
  };

  useEffect(() => {
    if (open) {
      loadHistory();
    }
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const clearHistory = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/ai/chat/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMessages([]);
    } catch {
      setError("Failed to clear conversation history.");
    }
  };

  const sendMessage = async (textToSend?: string) => {
    const prompt = (textToSend ?? input).trim();
    if (!prompt || streaming) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    setInput("");
    setError("");
    setStreaming(true);

    setMessages((prev) => [
      ...prev,
      { role: "user", content: prompt },
      { role: "assistant", content: "", citations: [] },
    ]);

    try {
      const response = await fetch(`${API_BASE_URL}/api/ai/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: prompt,
          selectedMonitorId: selectedMonitorId || undefined,
        }),
      });

      if (!response.ok || !response.body) {
        const errText = await response.text();
        throw new Error(errText || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const evt = JSON.parse(line.slice(6)) as {
              type?: string;
              token?: string;
              citations?: Citation[];
              error?: string;
            };

            if (evt.type === "meta" && evt.citations) {
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.role === "assistant") {
                  updated[updated.length - 1] = {
                    ...last,
                    citations: evt.citations,
                  };
                }
                return updated;
              });
            } else if (evt.type === "token" && evt.token) {
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.role === "assistant") {
                  updated[updated.length - 1] = {
                    ...last,
                    content: last.content + evt.token,
                  };
                }
                return updated;
              });
            } else if (evt.type === "error" && evt.error) {
              setError(evt.error);
            }
          } catch {
            // Skip incomplete JSON chunks
          }
        }
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to stream AI response";
      setError(msg);
      setMessages((prev) =>
        prev.filter((m, idx) => !(idx === prev.length - 1 && !m.content))
      );
    } finally {
      setStreaming(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          zIndex: 950,
          background: "linear-gradient(135deg, #2563eb, #7c3aed)",
          color: "white",
          border: "1px solid rgba(255,255,255,0.2)",
          borderRadius: "999px",
          padding: "13px 20px",
          fontWeight: "bold",
          fontSize: "14px",
          cursor: "pointer",
          boxShadow: "0 14px 30px rgba(37, 99, 235, 0.45)",
        }}
      >
        {open ? "✕ Close Copilot" : "✨ AI Copilot"}
      </button>

      {open && (
        <div
          style={{
            position: "fixed",
            top: 0,
            right: 0,
            width: "min(440px, 100vw)",
            height: "100vh",
            background: "#0f172a",
            borderLeft: "1px solid #334155",
            zIndex: 960,
            display: "flex",
            flexDirection: "column",
            boxShadow: "-12px 0 40px rgba(0,0,0,0.55)",
            textAlign: "left",
          }}
        >
          <div
            style={{
              padding: "18px 20px",
              background: "#1e293b",
              borderBottom: "1px solid #334155",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <h3 style={{ margin: 0, color: "white", fontSize: "17px" }}>
                ✨ Observability AI Copilot
              </h3>
              <p style={{ margin: "3px 0 0", color: "#94a3b8", fontSize: "12px" }}>
                Gemini + LangChain + Qdrant Runbook RAG
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                onClick={clearHistory}
                style={{
                  background: "#334155",
                  color: "#cbd5e1",
                  border: "none",
                  borderRadius: "8px",
                  padding: "6px 10px",
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                Clear
              </button>
              <button
                onClick={() => setOpen(false)}
                style={{
                  background: "#334155",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  padding: "6px 10px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            {messages.length === 0 && (
              <div>
                <p style={{ color: "#94a3b8", fontSize: "13px", marginBottom: "10px" }}>
                  Ask anything about your live monitors, downtime incidents, latency spikes, or uploaded runbooks:
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      onClick={() => sendMessage(q)}
                      style={{
                        background: "#1e293b",
                        border: "1px solid #334155",
                        color: "#38bdf8",
                        padding: "10px 12px",
                        borderRadius: "10px",
                        textAlign: "left",
                        cursor: "pointer",
                        fontSize: "13px",
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
                  maxWidth: "90%",
                  background: msg.role === "user" ? "#2563eb" : "#1e293b",
                  border: msg.role === "user" ? "none" : "1px solid #334155",
                  color: "white",
                  padding: "11px 14px",
                  borderRadius: "12px",
                  fontSize: "13px",
                  lineHeight: 1.5,
                  whiteSpace: "pre-wrap",
                }}
              >
                {msg.content || (streaming ? "Thinking..." : "")}

                {msg.role === "assistant" &&
                  msg.citations &&
                  msg.citations.length > 0 && (
                    <div
                      style={{
                        marginTop: "8px",
                        paddingTop: "8px",
                        borderTop: "1px solid #334155",
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "5px",
                      }}
                    >
                      {msg.citations.map((c, cIdx) => (
                        <span
                          key={`${c.doc_id}-${cIdx}`}
                          title={c.excerpt}
                          style={{
                            background: "#0f172a",
                            border: "1px solid #475569",
                            color: "#c084fc",
                            padding: "2px 7px",
                            borderRadius: "6px",
                            fontSize: "11px",
                          }}
                        >
                          [{cIdx + 1}] {c.title}
                          {c.page_number ? ` p.${c.page_number}` : ""}
                        </span>
                      ))}
                    </div>
                  )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div
              style={{
                padding: "8px 16px",
                background: "rgba(220, 38, 38, 0.18)",
                color: "#fca5a5",
                fontSize: "12px",
              }}
            >
              {error}
            </div>
          )}

          <div
            style={{
              padding: "14px",
              background: "#1e293b",
              borderTop: "1px solid #334155",
              display: "flex",
              gap: "8px",
            }}
          >
            <input
              type="text"
              value={input}
              placeholder="Ask AI Copilot about logs, outages, runbooks..."
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") sendMessage();
              }}
              style={{
                flex: 1,
                padding: "10px 12px",
                borderRadius: "10px",
                border: "1px solid #334155",
                background: "#0f172a",
                color: "white",
                outline: "none",
                fontSize: "13px",
              }}
            />
            <button
              onClick={() => sendMessage()}
              disabled={streaming || !input.trim()}
              style={{
                background: "#2563eb",
                color: "white",
                border: "none",
                borderRadius: "10px",
                padding: "10px 16px",
                fontWeight: "bold",
                cursor: streaming ? "not-allowed" : "pointer",
              }}
            >
              {streaming ? "..." : "Send"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
