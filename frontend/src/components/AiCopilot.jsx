import { useEffect, useRef, useState } from "react";
import { sendChatMessage } from "../api/studyApi";

function formatMarkdown(text) {
  if (!text) return "";
  // Escape HTML characters
  let html = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Bold (**text**)
  html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

  // Bullet points
  html = html.replace(/^\s*[-*]\s+(.*)$/gm, "• $1");

  // Links [text](url)
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

  // Newlines to <br/>
  html = html.replace(/\n/g, "<br/>");

  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function AiCopilot({ context }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const onOpen = () => setIsOpen(true);
    window.addEventListener("open-copilot", onOpen);
    return () => window.removeEventListener("open-copilot", onOpen);
  }, []);

  // Sync initial greeting when context is loaded or changed
  useEffect(() => {
    if (context && context.name) {
      setMessages([
        {
          role: "model",
          text: `👋 Hi **${context.name}**! I'm your AI Study Copilot.\n\nI've analyzed your evaluation:\n- Predicted Score: **${context.score?.toFixed(1)}%**\n- Focus Level: **${context.focus_level}/10**\n- Stress Level: **${context.stress_level}/10**\n- Sleep: **${context.sleep_hours}h**\n- Burnout Risk: **${context.burnout?.risk_label || "Low Risk"}**\n\nHow can I help you improve your score or deal with your stress today?`
        }
      ]);
    } else {
      setMessages([
        {
          role: "model",
          text: "👋 Hi! I'm your AI Study Copilot.\n\nPlease fill out the **Assessment Form** so I can analyze your metrics and give you personalized study guidelines. You can also ask me general study and productivity questions!"
        }
      ]);
    }
  }, [context]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = { role: "user", text: input };
    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input;
    setInput("");
    setLoading(true);

    try {
      // Exclude system/initial greeting from history when sending to API to keep it clean
      // or we can just send everything. Let's send the whole message log except the very first greeting if it was model-only
      const historyToSend = messages
        .filter((msg, idx) => !(idx === 0 && msg.role === "model"))
        .map((msg) => ({
          role: msg.role,
          text: msg.text,
        }));

      const data = await sendChatMessage(currentInput, historyToSend, context);
      
      setMessages((prev) => [
        ...prev,
        { role: "model", text: data.reply },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "model", text: "⚠️ Sorry, I'm having trouble connecting. Make sure your backend API is online." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="copilot-container">
      {/* ── Chat Toggle Bubble ── */}
      <button 
        className={`copilot-bubble ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle AI Copilot"
      >
        {isOpen ? (
          <span className="close-icon">✖</span>
        ) : (
          <span className="bot-icon">🤖</span>
        )}
        {!isOpen && context && <span className="bubble-badge" />}
      </button>

      {/* ── Chat Window ── */}
      {isOpen && (
        <div className="copilot-window glass-card">
          <div className="copilot-header">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="header-avatar">🧠</span>
              <div>
                <div className="header-title">AI Study Copilot</div>
                <div className="header-subtitle">
                  <span className="status-dot online" /> Active Session
                </div>
              </div>
            </div>
            <button className="copilot-close-btn" onClick={() => setIsOpen(false)}>
              ✕
            </button>
          </div>

          <div className="copilot-messages">
            {messages.map((msg, idx) => (
              <div key={idx} className={`message-wrapper ${msg.role}`}>
                <div className={`message-bubble ${msg.role}`}>
                  {formatMarkdown(msg.text)}
                </div>
              </div>
            ))}
            
            {loading && (
              <div className="message-wrapper model">
                <div className="message-bubble model typing">
                  <span className="dot" />
                  <span className="dot" />
                  <span className="dot" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSend} className="copilot-input-area">
            <input
              type="text"
              placeholder="Ask anything..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button type="submit" disabled={loading || !input.trim()}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
