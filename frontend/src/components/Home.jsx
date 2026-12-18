export default function Home({ onNavigate, result, historyCount }) {
  const modules = [
    {
      id: "assessment",
      icon: "🧭",
      title: "Habit & Exam Check-In",
      desc: "Log your daily study rhythm, sleep, stress, and upcoming exam dates in under a minute.",
    },
    {
      id: "dashboard",
      icon: "⚡",
      title: "Score & Burnout Guard",
      desc: "Dual ML models forecast exam readiness (96.4% R²) and flag burnout risk before it hits.",
    },
    {
      id: "planner",
      icon: "🗓️",
      title: "Priority Time-Blocking",
      desc: "Auto-balances urgent exams and weak subjects with a built-in 25/5 focus timer and .ICS export.",
    },
    {
      id: "quiz",
      icon: "🧠",
      title: "Active Recall Lab",
      desc: "Generate 5-question rapid-fire quizzes on any topic to lock in concepts and earn XP.",
    },
    {
      id: "analytics",
      icon: "📈",
      title: "Cohort Benchmarking",
      desc: "See how your study hours, sleep, and focus stack up against historical student clusters.",
    },
    {
      id: "copilot",
      icon: "💬",
      title: "24/7 Study Coach",
      desc: "Chat with an AI mentor that knows your live metrics, burnout risk, and weak subjects.",
      action: () => window.dispatchEvent(new CustomEvent("open-copilot")),
    },
  ];

  return (
    <div>
      {/* ── Hero Section ── */}
      <section className="glass-card">
        <div className="hero-grid">
          <div>
            <span className="hero-badge">⚡ StudyPulse AI · Personal Academic Co-Pilot</span>
            <h1 className="hero-title">
              Master Your Focus. <span className="gradient-text">Outsmart Burnout.</span>
            </h1>
            <p className="hero-desc">
              Turn daily habits into a realistic, exam-prioritized study routine. Forecast
              your performance, test &ldquo;what-if&rdquo; habit tweaks live, and keep your
              energy balanced all semester.
            </p>
            <div className="btn-row">
              <button className="btn-primary" style={{ width: "auto", padding: "13px 26px" }} onClick={() => onNavigate("assessment")}>
                🎯 Run Habit Check-In
              </button>
              {result ? (
                <button className="btn-secondary" onClick={() => onNavigate("dashboard")}>
                  📊 Open My Insights
                </button>
              ) : (
                <button className="btn-secondary" onClick={() => onNavigate("quiz")}>
                  🧠 Try Recall Lab
                </button>
              )}
            </div>
          </div>

          <div style={{ display: "grid", gap: 14 }}>
            <div className="metric-box" style={{ textAlign: "left" }}>
              <div className="metric-label">Forecast Precision</div>
              <div className="metric-value">96.4% R²</div>
              <div className="metric-sub">Random Forest + KMeans Peer Grouping</div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="metric-box" style={{ textAlign: "left" }}>
                <div className="metric-label">Burnout Radar</div>
                <div className="metric-value" style={{ fontSize: "1.4rem" }}>3-Level</div>
                <div className="metric-sub">Early Fatigue Detection</div>
              </div>
              <div className="metric-box" style={{ textAlign: "left" }}>
                <div className="metric-label">Check-Ins Saved</div>
                <div className="metric-value" style={{ fontSize: "1.4rem" }}>{historyCount}</div>
                <div className="metric-sub">Synced to Local DB</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Workspace Modules ── */}
      <section className="glass-card">
        <div className="section-title">🧩 Your StudyPulse Toolkit</div>
        <div className="feature-grid">
          {modules.map((m) => (
            <button
              key={m.id}
              type="button"
              className="feature-card"
              onClick={() => (m.action ? m.action() : onNavigate(m.id))}
            >
              <div className="feature-icon">{m.icon}</div>
              <h3 style={{ fontSize: "1.02rem", fontWeight: 700, marginBottom: 6 }}>{m.title}</h3>
              <p style={{ fontSize: "0.86rem", color: "var(--muted)", lineHeight: 1.5 }}>{m.desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* ── 4-Stage Rhythm ── */}
      <section className="glass-card">
        <div className="section-title">🔄 Your Weekly Study Rhythm</div>
        <div className="metrics-row">
          {[
            ["01", "Check In", "Enter your habits, subjects, and upcoming exam dates."],
            ["02", "Diagnose", "Review predicted readiness, burnout risk, and weak spots."],
            ["03", "Focus & Recall", "Run 25-min Pomodoro sprints and test yourself in Recall Lab."],
            ["04", "Refine", "Use What-If sliders and export your PDF or .ICS calendar."],
          ].map(([num, title, text]) => (
            <div key={num} className="metric-box" style={{ textAlign: "left" }}>
              <div style={{ color: "var(--primary)", fontWeight: 800, fontSize: "0.82rem", marginBottom: 6 }}>
                STAGE {num}
              </div>
              <div style={{ fontWeight: 700, fontSize: "1rem", marginBottom: 6 }}>{title}</div>
              <div className="metric-sub">{text}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
