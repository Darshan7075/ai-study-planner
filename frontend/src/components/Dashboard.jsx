import { useEffect, useState } from "react";
import {
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { predictPerformance, getBurnout } from "../api/studyApi";

/* ── Animated counter hook ── */
function useCountUp(target, duration = 1000) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let start = null;
    let raf;
    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(eased * target);
      if (progress < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

/* ── Gauge Chart ── */
function GaugeChart({ score, color }) {
  const animScore = useCountUp(score, 900);
  const data = [{ value: animScore, fill: color }];

  return (
    <div style={{ width: "100%", height: 260 }}>
      <ResponsiveContainer>
        <RadialBarChart
          innerRadius="62%"
          outerRadius="95%"
          data={data}
          startAngle={210}
          endAngle={-30}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
          <RadialBar
            background={{ fill: "rgba(148,163,184,0.14)" }}
            dataKey="value"
            cornerRadius={10}
            angleAxisId={0}
          />
          <text
            x="50%"
            y="50%"
            textAnchor="middle"
            dominantBaseline="middle"
            style={{ fill: "var(--text)", fontSize: "2.3rem", fontWeight: 800, fontFamily: "Outfit" }}
          >
            {animScore.toFixed(1)}%
          </text>
          <text
            x="50%"
            y="64%"
            textAnchor="middle"
            dominantBaseline="middle"
            style={{ fill: "var(--muted)", fontSize: "0.78rem", fontFamily: "Outfit", letterSpacing: "1px" }}
          >
            PREDICTED SCORE
          </text>
        </RadialBarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ── Animated Metric Card ── */
function MetricCard({ label, display, sub, delay = 0 }) {
  return (
    <div className="metric-box" style={{ animationDelay: `${delay}ms` }}>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{display}</div>
      <div className="metric-sub">{sub}</div>
    </div>
  );
}

export default function Dashboard({ result, history = [], gamification, onNavigate }) {
  const [sim, setSim] = useState(null);
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  useEffect(() => {
    if (result) {
      setSim({
        study_hours: result.study_hours ?? 5,
        sleep_hours: result.sleep_hours ?? 7,
        focus_level: result.focus_level ?? 7,
        stress_level: result.stress_level ?? 4,
        screen_time: result.screen_time ?? 3,
      });
      setSimResult(null);
    }
  }, [result]);

  if (!result) {
    return (
      <div className="glass-card" style={{ textAlign: "center", padding: "56px 24px" }}>
        <div style={{ fontSize: "2.6rem", marginBottom: 12 }}>📊</div>
        <h2 style={{ fontSize: "1.4rem", fontWeight: 700, marginBottom: 8 }}>
          No Assessment Completed Yet
        </h2>
        <p style={{ color: "var(--muted)", marginBottom: 24 }}>
          Complete the 8-metric Student Assessment to unlock your AI Performance Score,
          Burnout Risk diagnosis, and What-If Simulator.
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

  const {
    score,
    cluster,
    rank,
    rank_icon,
    rank_color,
    accuracy,
    recommendations = [],
    burnout,
    name,
  } = result;

  const animScore = useCountUp(score, 950);
  const animAccuracy = useCountUp((accuracy || 0.96) * 100, 1100);

  const rankBg = {
    Diamond: "rgba(16,185,129,0.15)",
    Gold:    "rgba(245,158,11,0.15)",
    Silver:  "rgba(99,102,241,0.15)",
    Bronze:  "rgba(239,68,68,0.15)",
  }[rank] ?? "rgba(99,102,241,0.15)";

  const runSimulation = async () => {
    if (!sim) return;
    setSimLoading(true);
    try {
      const payload = {
        study_hours: sim.study_hours,
        sleep_hours: sim.sleep_hours,
        focus_level: sim.focus_level,
        stress_level: sim.stress_level,
        screen_time: sim.screen_time,
        physical_activity: result.physical_activity ?? 1,
        attendance: result.attendance ?? 85,
        previous_marks: result.previous_marks ?? 75,
      };
      const [p, b] = await Promise.all([
        predictPerformance(payload),
        getBurnout(payload).catch(() => null),
      ]);
      setSimResult({ ...p, burnout: b });
    } finally {
      setSimLoading(false);
    }
  };

  const metrics = [
    { label: "Predicted Score", display: `${animScore.toFixed(1)}%`, sub: `${rank_icon} ${rank}`, delay: 0 },
    { label: "Burnout Risk", display: burnout ? `${burnout.risk_icon} ${burnout.risk_label}` : "N/A", sub: burnout ? `High-Risk Prob: ${burnout.risk_score}%` : "Model offline", delay: 70 },
    { label: "Peer Cluster", display: `Group ${cluster}`, sub: "KMeans Segment", delay: 140 },
    { label: "Model R²", display: `${animAccuracy.toFixed(1)}%`, sub: "Random Forest", delay: 210 },
  ];

  const simDelta = simResult ? simResult.score - score : 0;

  return (
    <div>
      {/* ── Header Row ── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 24, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <h2 style={{ fontSize: "1.45rem", fontWeight: 700 }}>
            📈 Performance Dashboard for <span className="gradient-text">{name || "Student"}</span>
          </h2>
          <span
            className="rank-badge"
            style={{ background: rankBg, color: rank_color, border: `1px solid ${rank_color}44` }}
          >
            {rank_icon} {rank} Rank
          </span>
        </div>
        <div className="btn-row">
          <button className="btn-secondary" onClick={() => onNavigate("planner")}>
            🗓️ Open Study Planner
          </button>
          <button className="btn-secondary" onClick={() => onNavigate("reports")}>
            📄 Export PDF Report
          </button>
        </div>
      </div>

      {/* ── Metric Cards ── */}
      <div className="metric-grid section-gap">
        {metrics.map((m) => (
          <MetricCard key={m.label} {...m} />
        ))}
      </div>

      {/* ── Gauge + Strategic Tips ── */}
      <div className="glass-card section-gap">
        <div className="dash-split">
          <GaugeChart score={score} color={rank_color} />

          <div>
            <div className="section-title" style={{ fontSize: "0.88rem" }}>
              🎯 Strategic Recommendations
            </div>
            {recommendations.map((r, i) => (
              <div key={i} className="tip-item" style={{ borderLeftColor: rank_color, animationDelay: `${i * 70}ms` }}>
                {r}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Burnout Diagnosis Card ── */}
      {burnout && (
        <div className="glass-card section-gap">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <div className="section-title" style={{ marginBottom: 0 }}>
              🔥 Burnout Risk Analysis
            </div>
            <span
              className="rank-badge"
              style={{
                background: `${burnout.risk_color}20`,
                color: burnout.risk_color,
                border: `1px solid ${burnout.risk_color}44`,
              }}
            >
              {burnout.risk_icon} {burnout.risk_label}
            </span>
          </div>

          <div className="two-col">
            <div>
              <p style={{ fontSize: "0.86rem", color: "var(--muted)", marginBottom: 12 }}>
                Class Probability Breakdown
              </p>
              {Object.entries(burnout.probabilities || {}).map(([cls, pct]) => (
                <div key={cls} style={{ marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem", marginBottom: 4 }}>
                    <span>{cls}</span>
                    <strong>{pct}%</strong>
                  </div>
                  <div className="progress-track" style={{ height: 8 }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${pct}%`,
                        background:
                          cls === "High Risk" ? "var(--danger)" :
                          cls === "Medium Risk" ? "var(--gold)" : "var(--accent)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div>
              <p style={{ fontSize: "0.86rem", color: "var(--muted)", marginBottom: 12 }}>
                Recovery &amp; Prevention Advice
              </p>
              {(burnout.advice || []).map((item, idx) => (
                <div key={idx} className="tip-item" style={{ borderLeftColor: burnout.risk_color }}>
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Live What-If Habit Simulator ── */}
      {sim && (
        <div className="glass-card section-gap">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <div>
              <div className="section-title" style={{ marginBottom: 4 }}>🧪 Live What-If Habit Simulator</div>
              <p style={{ fontSize: "0.86rem", color: "var(--muted)" }}>
                Adjust your daily habits to preview how small changes impact your predicted score and burnout risk.
              </p>
            </div>
            <button
              className="btn-primary"
              style={{ width: "auto", padding: "10px 20px" }}
              onClick={runSimulation}
              disabled={simLoading}
            >
              {simLoading ? "Simulating…" : "⚡ Simulate Impact"}
            </button>
          </div>

          <div className="two-col">
            <div>
              {[
                ["Study Hours", "study_hours", 1, 12, 0.5, "h"],
                ["Sleep Hours", "sleep_hours", 4, 10, 0.5, "h"],
                ["Focus Level", "focus_level", 1, 10, 1, "/10"],
                ["Stress Level", "stress_level", 1, 10, 1, "/10"],
                ["Screen Time", "screen_time", 0, 10, 0.5, "h"],
              ].map(([label, key, min, max, step, unit]) => (
                <div key={key} style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.84rem" }}>
                    <span>{label}</span>
                    <strong>{sim[key]}{unit}</strong>
                  </div>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={sim[key]}
                    onChange={(e) =>
                      setSim((s) => ({
                        ...s,
                        [key]: step % 1 === 0 ? parseInt(e.target.value, 10) : parseFloat(e.target.value),
                      }))
                    }
                  />
                </div>
              ))}
            </div>

            <div className="metric-box" style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
              <div className="metric-label">Simulated Outcome</div>
              {simResult ? (
                <>
                  <div className="metric-value">
                    {simResult.score.toFixed(1)}%{" "}
                    <span style={{ fontSize: "1rem", color: simDelta >= 0 ? "var(--accent)" : "var(--danger)" }}>
                      ({simDelta >= 0 ? `+${simDelta.toFixed(1)}` : simDelta.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="metric-sub">
                    Rank: {simResult.rank_icon} {simResult.rank}
                    {simResult.burnout && ` · Burnout: ${simResult.burnout.risk_icon} ${simResult.burnout.risk_label}`}
                  </div>
                </>
              ) : (
                <div className="metric-sub">
                  Move any slider and click <strong>Simulate Impact</strong> to preview the new prediction.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Gamification & 7-Day Focus Consistency ── */}
      {gamification && (
        <div className="glass-card section-gap">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <div className="section-title" style={{ marginBottom: 0 }}>
              🔥 Study Streak &amp; 7-Day Consistency
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <span className="category-tag">🔥 {gamification.streak_days} Day Streak</span>
              <span className="category-tag">⚡ Level {gamification.level} ({gamification.total_xp} XP)</span>
              <span className="category-tag">⏱️ {gamification.total_minutes} mins logged</span>
            </div>
          </div>

          <div style={{ width: "100%", height: 190 }}>
            <ResponsiveContainer>
              <BarChart data={gamification.weekly_activity || []}>
                <CartesianGrid stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 12 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: "#1e1b4b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10 }}
                  formatter={(v) => [`${v} mins`, "Focus Time"]}
                />
                <Bar dataKey="minutes" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Exam Countdown Cards ── */}
      {result.subject_details?.some((s) => s.exam_date) && (
        <div className="glass-card section-gap">
          <div className="section-title">⏳ Exam Countdowns</div>
          <div className="feature-grid">
            {result.subject_details
              .filter((s) => s.exam_date)
              .map((s, idx) => {
                const days = Math.max(0, Math.ceil((new Date(s.exam_date) - new Date()) / 86400000));
                return (
                  <div key={idx} className="metric-box" style={{ textAlign: "left" }}>
                    <div className="metric-label">{s.confidence?.toUpperCase()} CONFIDENCE</div>
                    <div style={{ fontWeight: 700, fontSize: "1.05rem", margin: "4px 0" }}>{s.name}</div>
                    <div className="metric-value" style={{ fontSize: "1.4rem" }}>{days} days left</div>
                    <div className="metric-sub">Exam: {s.exam_date}</div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ── Assessment History ── */}
      {history.length > 0 && (
        <div className="glass-card">
          <div className="section-title">🕒 Recent Assessment History</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
              <thead>
                <tr style={{ textAlign: "left", color: "var(--muted)", borderBottom: "1px solid var(--border)" }}>
                  <th style={{ padding: "10px 8px" }}>Date</th>
                  <th style={{ padding: "10px 8px" }}>Student</th>
                  <th style={{ padding: "10px 8px" }}>Previous</th>
                  <th style={{ padding: "10px 8px" }}>Predicted</th>
                  <th style={{ padding: "10px 8px" }}>Rank</th>
                  <th style={{ padding: "10px 8px" }}>Burnout</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 6).map((item, idx) => (
                  <tr key={idx} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "10px 8px", color: "var(--muted)" }}>
                      {item.created_at ? new Date(item.created_at).toLocaleDateString() : "Recent"}
                    </td>
                    <td style={{ padding: "10px 8px", fontWeight: 600 }}>{item.name || "Student"}</td>
                    <td style={{ padding: "10px 8px" }}>{item.previous_marks ?? "—"}%</td>
                    <td style={{ padding: "10px 8px", fontWeight: 700 }}>{item.score?.toFixed(1)}%</td>
                    <td style={{ padding: "10px 8px" }}>{item.rank_icon} {item.rank}</td>
                    <td style={{ padding: "10px 8px" }}>
                      {item.burnout ? `${item.burnout.risk_icon} ${item.burnout.risk_label}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
