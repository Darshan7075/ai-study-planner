import { useState } from "react";
import { generateQuiz, logStudyActivity } from "../api/studyApi";
import { toast } from "./Toast";

export default function PracticeQuiz({ result, onLogActivity }) {
  const defaultSubject = result?.subjects?.[0] || "Computer Science";
  const [subject, setSubject] = useState(defaultSubject);
  const [topic, setTopic] = useState("Core Concepts & Problem Solving");
  const [questions, setQuestions] = useState([]);
  const [source, setSource] = useState("");
  const [selected, setSelected] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSubmitted(false);
    setSelected({});
    try {
      const res = await generateQuiz({ subject, topic, count: 5 });
      setQuestions(res.questions || []);
      setSource(res.source || "offline");
    } catch {
      toast("Could not generate quiz. Please check backend connection.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitQuiz = () => {
    setSubmitted(true);
    const correctCount = questions.filter((q, idx) => selected[idx] === q.answer_index).length;
    const xpEarned = Math.max(10, correctCount * 10);
    logStudyActivity({
      student_id: result?.student_id || "ST-001",
      log_type: "quiz",
      label: `Quiz: ${subject} (${correctCount}/${questions.length})`,
      minutes: 10,
      xp: xpEarned,
    })
      .then((stats) => onLogActivity?.(stats))
      .catch(() => {});
    toast(`Quiz graded: ${correctCount}/${questions.length} correct! +${xpEarned} XP`, "success");
  };

  const scoreCount = questions.filter((q, idx) => selected[idx] === q.answer_index).length;

  return (
    <div>
      <div className="glass-card section-gap">
        <div className="section-title">🧠 AI Active Recall Quiz Generator</div>
        <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginBottom: 18 }}>
          Generate 5 rapid-fire MCQs for any subject and topic to test recall and earn XP.
        </p>

        <form onSubmit={handleGenerate} className="two-col" style={{ alignItems: "end" }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Subject</label>
            <input
              className="form-input"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Physics, Mathematics, DBMS"
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Topic</label>
            <div style={{ display: "flex", gap: 10 }}>
              <input
                className="form-input"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Thermodynamics, Normalization"
              />
              <button
                type="submit"
                className="btn-primary"
                style={{ width: "auto", padding: "0 22px", whiteSpace: "nowrap" }}
                disabled={loading}
              >
                {loading ? "Generating…" : "✨ Generate Quiz"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {questions.length > 0 && (
        <div className="glass-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
            <div className="section-title" style={{ marginBottom: 0 }}>
              📝 {subject} — {topic}
            </div>
            <span className="category-tag">
              {source === "gemini" ? "✨ Gemini 2.5 Flash" : "⚡ Smart Offline Bank"}
            </span>
          </div>

          {questions.map((q, qIdx) => (
            <div
              key={qIdx}
              style={{
                padding: 18,
                borderRadius: 14,
                border: "1px solid var(--border)",
                marginBottom: 14,
                background: "rgba(99,102,241,0.03)",
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: 12 }}>
                {qIdx + 1}. {q.question}
              </div>
              <div style={{ display: "grid", gap: 8 }}>
                {(q.options || []).map((opt, oIdx) => {
                  const isPicked = selected[qIdx] === oIdx;
                  const isCorrect = q.answer_index === oIdx;
                  let borderColor = isPicked ? "var(--primary)" : "var(--border)";
                  if (submitted) {
                    if (isCorrect) borderColor = "var(--accent)";
                    else if (isPicked && !isCorrect) borderColor = "var(--danger)";
                  }
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => !submitted && setSelected((s) => ({ ...s, [qIdx]: oIdx }))}
                      style={{
                        textAlign: "left",
                        padding: "10px 14px",
                        borderRadius: 10,
                        border: `1px solid ${borderColor}`,
                        background: isPicked ? "rgba(99,102,241,0.14)" : "transparent",
                        color: "var(--text)",
                        fontFamily: "inherit",
                        cursor: submitted ? "default" : "pointer",
                      }}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {submitted && q.explanation && (
                <div style={{ marginTop: 10, fontSize: "0.84rem", color: "var(--muted)" }}>
                  💡 {q.explanation}
                </div>
              )}
            </div>
          ))}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            {submitted ? (
              <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>
                Score: <span className="gradient-text">{scoreCount} / {questions.length}</span>
              </div>
            ) : (
              <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                Select your answers and submit to earn XP.
              </span>
            )}
            {!submitted && (
              <button
                type="button"
                className="btn-primary"
                style={{ width: "auto", padding: "12px 24px" }}
                onClick={handleSubmitQuiz}
              >
                ✅ Check Answers
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

