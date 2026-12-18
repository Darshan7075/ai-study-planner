export default function Reports({ result, onNavigate }) {
  if (!result) {
    return (
      <div className="glass-card" style={{ textAlign: "center", padding: "56px 24px" }}>
        <div style={{ fontSize: "2.6rem", marginBottom: 12 }}>📄</div>
        <h2 style={{ fontSize: "1.4rem", fontWeight: 700, marginBottom: 8 }}>
          No Report Available Yet
        </h2>
        <p style={{ color: "var(--muted)", marginBottom: 24 }}>
          Complete an assessment first to generate your printable Performance &amp; Burnout PDF report.
        </p>
        <button
          className="btn-primary"
          style={{ width: "auto", padding: "12px 26px", margin: "0 auto" }}
          onClick={() => onNavigate("assessment")}
        >
          📝 Start Assessment
        </button>
      </div>
    );
  }

  const handlePrint = () => window.print();

  return (
    <div>
      <div className="glass-card no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
        <div>
          <div className="section-title" style={{ marginBottom: 4 }}>📄 Academic &amp; Wellbeing Report</div>
          <p style={{ fontSize: "0.88rem", color: "var(--muted)" }}>
            Review your full summary below and click <strong>Print / Save as PDF</strong> to download.
          </p>
        </div>
        <button className="btn-primary" style={{ width: "auto", padding: "12px 24px" }} onClick={handlePrint}>
          🖨️ Print / Save as PDF
        </button>
      </div>

      {/* ── Printable Report Sheet ── */}
      <div className="glass-card">
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 16, borderBottom: "1px solid var(--border)", paddingBottom: 18, marginBottom: 22 }}>
          <div>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 800 }}>
              ⚡ StudyPulse AI — Personal Progress Brief
            </h2>
            <p style={{ color: "var(--muted)", fontSize: "0.88rem", marginTop: 4 }}>
              Student: <strong>{result.name || "Guest Student"}</strong> ({result.student_id || "ST-001"}) · Generated on{" "}
              {new Date(result.created_at || Date.now()).toLocaleString()}
            </p>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "1.7rem", fontWeight: 800, color: result.rank_color }}>
              {result.score?.toFixed(1)}%
            </div>
            <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>
              {result.rank_icon} {result.rank} Rank · Group {result.cluster}
            </div>
          </div>
        </div>

        {/* Metrics Summary */}
        <div className="metric-grid" style={{ marginBottom: 24 }}>
          <div className="metric-box">
            <div className="metric-label">Predicted Performance</div>
            <div className="metric-value">{result.score?.toFixed(1)}%</div>
            <div className="metric-sub">Model R²: {((result.accuracy || 0.96) * 100).toFixed(1)}%</div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Burnout Risk</div>
            <div className="metric-value" style={{ fontSize: "1.3rem" }}>
              {result.burnout ? `${result.burnout.risk_icon} ${result.burnout.risk_label}` : "N/A"}
            </div>
            <div className="metric-sub">
              {result.burnout ? `High-Risk Prob: ${result.burnout.risk_score}%` : "—"}
            </div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Study &amp; Sleep</div>
            <div className="metric-value" style={{ fontSize: "1.3rem" }}>
              {result.study_hours}h / {result.sleep_hours}h
            </div>
            <div className="metric-sub">Focus {result.focus_level}/10 · Stress {result.stress_level}/10</div>
          </div>
          <div className="metric-box">
            <div className="metric-label">Academics</div>
            <div className="metric-value" style={{ fontSize: "1.3rem" }}>
              {result.attendance}% / {result.previous_marks}%
            </div>
            <div className="metric-sub">Attendance / Previous Marks</div>
          </div>
        </div>

        {/* Recommendations */}
        <div style={{ marginBottom: 24 }}>
          <div className="section-title">🎯 Strategic &amp; Burnout Recommendations</div>
          {(result.recommendations || []).map((r, i) => (
            <div key={i} className="tip-item" style={{ borderLeftColor: result.rank_color }}>
              {r}
            </div>
          ))}
          {(result.burnout?.advice || []).map((a, i) => (
            <div key={`b-${i}`} className="tip-item" style={{ borderLeftColor: result.burnout?.risk_color }}>
              {a}
            </div>
          ))}
        </div>

        {/* Daily Timetable */}
        {result.daily_schedule?.length > 0 && (
          <div style={{ marginBottom: 24 }}>
            <div className="section-title">🗓️ Daily Subject Timetable</div>
            {result.daily_schedule.map((b) => (
              <div key={b.id} className="schedule-item">
                <div>
                  <strong>{b.title}</strong>
                  <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>{b.time} ({b.duration_mins} mins)</div>
                </div>
                <span className="category-tag">{b.category}</span>
              </div>
            ))}
          </div>
        )}

        {/* 4-Week Roadmap */}
        {result.study_plan && (
          <div>
            <div className="section-title">📅 4-Week Roadmap</div>
            <div className="two-col">
              {Object.entries(result.study_plan).map(([week, tasks]) => (
                <div key={week} className="metric-box" style={{ textAlign: "left" }}>
                  <div style={{ fontWeight: 700, marginBottom: 8 }}>{week}</div>
                  <ul style={{ paddingLeft: 18, fontSize: "0.85rem", color: "var(--muted)", lineHeight: 1.6 }}>
                    {tasks.map((t, idx) => (
                      <li key={idx}>{t}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

