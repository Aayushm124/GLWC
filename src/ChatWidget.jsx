import React, { useEffect, useRef, useState } from "react";

// Floating shopping assistant. Talks to /api/chat (see api/chat.js), which
// retrieves matching products from the catalog and asks Gemini to answer.

const STORAGE_KEY = "glcw_chat_v1";
const GREETING = {
  role: "assistant",
  content:
    "Hi! I'm the GLCW assistant. Tell me what you're looking for, like a gift, a gaming mousepad or LED décor, and I'll find it for you.",
  products: [],
};
const SUGGESTIONS = [
  "Gift ideas under ₹1000",
  "Mousepad for a gaming desk",
  "LED décor for my room",
  "How do I order?",
];

const GOLD = "#b8860b";
const GOLD_LIGHT = "#daa532";

function loadHistory() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved) && saved.length) return saved;
  } catch {}
  return [GREETING];
}

function ChatIcon({ size = 24, color = "#fff" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <path d="M8 9h8M8 13h5" />
    </svg>
  );
}

function CloseIcon({ size = 18, color = "#1a1208" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

function SendIcon({ size = 18, color = "#fff" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />
    </svg>
  );
}

function ProductChip({ p }) {
  const discount =
    p.old && p.price && Number(p.old) > Number(p.price)
      ? Math.round((1 - p.price / p.old) * 100)
      : 0;
  return (
    <a
      href={`/product/${p.id}`}
      style={{
        display: "flex",
        gap: 10,
        alignItems: "center",
        padding: 8,
        borderRadius: 12,
        background: "#fff",
        border: "1px solid rgba(180,150,80,0.25)",
        color: "#1a1208",
        textDecoration: "none",
      }}
    >
      <div
        style={{
          width: 52,
          height: 52,
          flexShrink: 0,
          borderRadius: 8,
          background: "#f5f0e8",
          overflow: "hidden",
        }}
      >
        {p.image && (
          <img
            src={p.image}
            alt={p.name}
            loading="lazy"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        )}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            fontSize: "0.82rem",
            fontWeight: 600,
            lineHeight: 1.3,
            overflow: "hidden",
            textOverflow: "ellipsis",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
          }}
        >
          {p.name}
        </div>
        <div style={{ fontSize: "0.8rem", marginTop: 3, display: "flex", gap: 6, alignItems: "baseline" }}>
          {p.price != null && <strong style={{ color: GOLD }}>₹{p.price}</strong>}
          {discount > 0 && (
            <>
              <span style={{ textDecoration: "line-through", color: "#7a6a4a", fontSize: "0.72rem" }}>₹{p.old}</span>
              <span style={{ color: "#1a7a3a", fontSize: "0.72rem", fontWeight: 600 }}>{discount}% off</span>
            </>
          )}
        </div>
      </div>
      <span style={{ color: GOLD, fontSize: "0.75rem", fontWeight: 600, flexShrink: 0 }}>View →</span>
    </a>
  );
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(loadHistory);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {}
  }, [messages]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, loading, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const send = async (text) => {
    const content = text.trim();
    if (!content || loading) return;
    setError("");
    setInput("");
    const next = [...messages, { role: "user", content }];
    setMessages(next);
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        signal: AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // The greeting is UI only; the API wants the conversation to start with the shopper.
          messages: next
            .filter((m) => m !== GREETING && !(m.role === "assistant" && m.content === GREETING.content))
            .map(({ role, content }) => ({ role, content })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      setMessages((m) => [
        ...m,
        { role: "assistant", content: data.reply, products: data.products || [] },
      ]);
    } catch (err) {
      setError(
        err && (err.name === "TimeoutError" || err.name === "AbortError")
          ? "The assistant took too long to answer. Please try again."
          : err.message || "Couldn't reach the assistant. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const onlyGreeting = messages.length === 1;

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="GLCW shopping assistant"
          style={{
            position: "fixed",
            right: "max(12px, env(safe-area-inset-right))",
            bottom: "calc(84px + env(safe-area-inset-bottom))",
            width: "min(380px, calc(100vw - 24px))",
            height: "min(560px, calc(100dvh - 110px))",
            zIndex: 400,
            display: "flex",
            flexDirection: "column",
            borderRadius: 20,
            overflow: "hidden",
            background: "#f5f0e8",
            border: "1px solid rgba(180,150,80,0.35)",
            boxShadow: "0 24px 60px rgba(60,40,0,0.25)",
            fontFamily: "Instrument Sans, sans-serif",
            animation: "glcwChatIn 0.22s ease-out",
          }}
        >
          <style>{`
            @keyframes glcwChatIn { from { opacity: 0; transform: translateY(12px) scale(0.98); } to { opacity: 1; transform: none; } }
            @keyframes glcwDot { 0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 1; } }
          `}</style>

          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "14px 16px",
              background: "#fff",
              borderBottom: "1px solid rgba(180,150,80,0.2)",
            }}
          >
            <div>
              <div style={{ fontFamily: "Syne, sans-serif", fontWeight: 700, fontSize: "1rem", color: "#1a1208" }}>
                GLCW Assistant
              </div>
              <div style={{ fontSize: "0.72rem", color: "#7a6a4a" }}>Finds products from our catalog</div>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              style={{ border: "none", background: "transparent", padding: 6, borderRadius: 8, display: "flex" }}
            >
              <CloseIcon />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            style={{ flex: 1, overflowY: "auto", padding: "14px 12px", display: "flex", flexDirection: "column", gap: 10 }}
          >
            {messages.map((m, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: m.role === "user" ? "flex-end" : "flex-start", gap: 6 }}>
                <div
                  style={{
                    maxWidth: "85%",
                    padding: "9px 13px",
                    borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                    background: m.role === "user" ? `linear-gradient(135deg, ${GOLD_LIGHT}, ${GOLD})` : "#fff",
                    color: m.role === "user" ? "#fff" : "#1a1208",
                    border: m.role === "user" ? "none" : "1px solid rgba(180,150,80,0.2)",
                    fontSize: "0.875rem",
                    lineHeight: 1.45,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                  }}
                >
                  {m.content}
                </div>
                {m.products && m.products.length > 0 && (
                  <div style={{ width: "92%", display: "flex", flexDirection: "column", gap: 6 }}>
                    {m.products.map((p) => (
                      <ProductChip key={p.id} p={p} />
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div
                aria-label="Assistant is typing"
                style={{
                  alignSelf: "flex-start",
                  padding: "10px 14px",
                  borderRadius: "16px 16px 16px 4px",
                  background: "#fff",
                  border: "1px solid rgba(180,150,80,0.2)",
                  display: "flex",
                  gap: 4,
                }}
              >
                {[0, 1, 2].map((d) => (
                  <span
                    key={d}
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: GOLD,
                      animation: `glcwDot 1.2s ${d * 0.15}s infinite`,
                    }}
                  />
                ))}
              </div>
            )}

            {onlyGreeting && !loading && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    style={{
                      padding: "6px 11px",
                      borderRadius: 999,
                      border: "1px solid rgba(180,150,80,0.4)",
                      background: "rgba(218,165,50,0.08)",
                      color: "#7a5a08",
                      fontSize: "0.78rem",
                      fontWeight: 500,
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {error && (
              <div style={{ alignSelf: "center", fontSize: "0.78rem", color: "#cc2200", textAlign: "center", padding: "0 8px" }}>
                {error}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            style={{ display: "flex", gap: 8, padding: 10, background: "#fff", borderTop: "1px solid rgba(180,150,80,0.2)" }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about a product…"
              maxLength={800}
              aria-label="Your message"
              style={{
                flex: 1,
                minWidth: 0,
                padding: "10px 14px",
                borderRadius: 12,
                border: "1px solid rgba(180,150,80,0.3)",
                background: "#faf7f1",
                fontSize: "16px", // 16px stops iOS from zooming in on focus
                outline: "none",
                color: "#1a1208",
                fontFamily: "inherit",
              }}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send"
              style={{
                width: 44,
                borderRadius: 12,
                border: "none",
                background: loading || !input.trim() ? "rgba(184,134,11,0.35)" : `linear-gradient(135deg, ${GOLD_LIGHT}, ${GOLD})`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <SendIcon />
            </button>
          </form>
        </div>
      )}

      {/* Launcher */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close shopping assistant" : "Open shopping assistant"}
        aria-expanded={open}
        style={{
          position: "fixed",
          right: "max(16px, env(safe-area-inset-right))",
          bottom: "calc(16px + env(safe-area-inset-bottom))",
          zIndex: 400,
          width: 58,
          height: 58,
          borderRadius: "50%",
          border: "none",
          background: `linear-gradient(135deg, ${GOLD_LIGHT}, ${GOLD})`,
          boxShadow: "0 10px 28px rgba(184,134,11,0.4)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {open ? <CloseIcon size={22} color="#fff" /> : <ChatIcon size={26} />}
      </button>
    </>
  );
}
