import { useEffect, useState } from "react";
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, LabelList,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from "recharts";
import { getAnalytics } from "../api/studyApi";

const BAR_COLORS = ["#6366f1","#a855f7","#ec4899","#10b981","#f59e0b","#3b82f6","#ef4444","#14b8a6"];

/* ── Custom Tooltips ── */
const ScatterTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div style={{ background:"#1e1b4b", border:"1px solid rgba(255,255,255,0.1)", borderRadius:10, padding:"10px 16px", fontSize:"0.85rem" }}>
      <p style={{ color:"#a5b4fc" }}>Study: <strong>{d.study_hours}h</strong></p>
      <p style={{ color:"#f9a8d4" }}>Score: <strong>{Number(d.predicted_performance)?.toFixed(1)}%</strong></p>
      {d.you && <p style={{ color:"#fbbf24", fontWeight:700 }}>⭐ YOU</p>}
    </div>
  );
};

const BarTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:"#1e1b4b", border:"1px solid rgba(255,255,255,0.1)", borderRadius:10, padding:"10px 16px", fontSize:"0.85rem" }}>
      <p style={{ color:"#a5b4fc" }}>{payload[0].payload.feature}</p>
      <p style={{ color:"white", fontWeight:700 }}>{(payload[0].value * 100).toFixed(2)}%</p>
    </div>
  );
};

/* ── Radar chart for student profile ── */
function StudentRadar({ result }) {
  const data = [
    { metric: "Study",      you: result.study_hours  / 12  * 100, ideal: 70 },
    { metric: "Sleep",      you: (result.sleep_hours ?? 7) / 10  * 100, ideal: 75 },
    { metric: "Focus",      you: (result.focus_level  ?? 7) * 10,       ideal: 80 },
    { metric: "Low Stress", you: 100 - (result.stress_level ?? 4) * 10, ideal: 80 },
    { metric: "Attendance", you: result.attendance ?? 85,                ideal: 90 },
    { metric: "Prev Marks", you: result.previous_marks ?? 75,            ideal: 85 },
  ];

  return (
    <ResponsiveContainer width="100%" height={280}>
      <RadarChart data={data} outerRadius={100}>
        <PolarGrid stroke="rgba(255,255,255,0.08)" />
        <PolarAngleAxis dataKey="metric" tick={{ fill: "#94a3b8", fontSize: 11, fontFamily: "Outfit" }} />
        <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
        <Radar name="Ideal" dataKey="ideal" stroke="#10b981" fill="#10b981" fillOpacity={0.08} strokeWidth={1.5} strokeDasharray="4 3" />
        <Radar name="You"   dataKey="you"   stroke="#6366f1" fill="#6366f1" fillOpacity={0.25} strokeWidth={2.5} />
        <Tooltip
          contentStyle={{ background:"#1e1b4b", border:"1px solid rgba(255,255,255,0.1)", borderRadius:10, fontFamily:"Outfit" }}
          labelStyle={{ color:"#a5b4fc" }}
          itemStyle={{ color:"white" }}
          formatter={(v) => `${v.toFixed(1)}%`}
        />
      </RadarChart>
    </ResponsiveContainer>
  );
}

/* ── Stat row ── */
function StatRow({ label, value, color }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", padding:"9px 0", borderBottom:"1px solid rgba(255,255,255,0.05)", fontSize:"0.88rem" }}>
      <span style={{ color:"var(--muted)" }}>{label}</span>
      <span style={{ fontWeight:700, color: color ?? "var(--text)" }}>{value}</span>
    </div>
  );
}

export default function Analytics({ result }) {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState("");

  useEffect(() => {
    getAnalytics()
      .then(setData)
      .catch(() => setError("Could not load analytics data from the backend."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="info-banner">
        <span className="banner-icon">⏳</span>
        Loading analytics data…
      </div>
    );
  }

  if (error) return <div className="alert alert-error">{error}</div>;

  const scatterHistorical = (data?.scatter ?? []).map((row) => ({
    study_hours:          row.study_hours,
    predicted_performance: row.predicted_performance,
    you: false,
  }));

  const youPoint = result
    ? {
        study_hours:          result.study_hours ?? 5,
        predicted_performance: result.score,
        you: true,
      }
    : null;

  const peerStats = data?.peer_stats || {};

  return (
    <div>
      {/* ── Cohort Summary Strip ── */}
      <div className="metric-grid section-gap">
        <div className="metric-box">
          <div className="metric-label">Dataset Records</div>
          <div className="metric-value">{peerStats.total ?? "—"}</div>
          <div className="metric-sub">Historical Students</div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Cohort Avg Score</div>
          <div className="metric-value">{peerStats.mean ? `${peerStats.mean}%` : "—"}</div>
          <div className="metric-sub">Median: {peerStats.median ?? "—"}%</div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Top 10% Threshold</div>
          <div className="metric-value">{peerStats.p90 ? `${peerStats.p90}%` : "—"}</div>
          <div className="metric-sub">90th Percentile</div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Avg Attendance</div>
          <div className="metric-value">{peerStats.avg_attendance ? `${peerStats.avg_attendance}%` : "—"}</div>
          <div className="metric-sub">Cohort Mean</div>
        </div>
      </div>

      {/* ── Row 1: Radar + Stats (when assessment exists) ── */}
      {result && (
      <div className="glass-card section-gap">
        <div className="section-title">🕸️ Student Profile Radar</div>
        <div className="two-col" style={{ alignItems: "start" }}>
          <div>
            <StudentRadar result={result} />
            <div style={{ display:"flex", gap:20, justifyContent:"center", marginTop:12, fontSize:"0.78rem" }}>
              <span style={{ display:"flex", alignItems:"center", gap:6 }}>
                <span style={{ width:14, height:3, background:"#6366f1", display:"inline-block", borderRadius:2 }} /> You
              </span>
              <span style={{ display:"flex", alignItems:"center", gap:6 }}>
                <span style={{ width:14, height:3, background:"#10b981", display:"inline-block", borderRadius:2 }} /> Ideal
              </span>
            </div>
          </div>

          <div style={{ paddingTop: 8 }}>
            <p style={{ fontSize:"0.8rem", color:"var(--muted)", textTransform:"uppercase", letterSpacing:1.2, fontWeight:700, marginBottom:16 }}>
              📋 Your Stats
            </p>
            <StatRow label="Predicted Score"    value={`${result.score.toFixed(1)}%`}               color="var(--primary)" />
            <StatRow label="Rank"               value={`${result.rank_icon} ${result.rank}`}         color={result.rank_color} />
            <StatRow label="Study Hours/Day"    value={`${result.study_hours ?? 5}h`} />
            <StatRow label="Sleep Hours/Day"    value={`${result.sleep_hours ?? 7}h`} />
            <StatRow label="Focus Level"        value={`${result.focus_level ?? 7}/10`} />
            <StatRow label="Stress Level"       value={`${result.stress_level ?? 4}/10`} />
            <StatRow label="Attendance"         value={`${result.attendance ?? 85}%`} />
            <StatRow label="Previous Marks"     value={`${result.previous_marks ?? 75}%`} />
            <StatRow label="AI Confidence"      value={`${(result.accuracy * 100).toFixed(1)}%`}   color="var(--accent)" />
          </div>
        </div>
      </div>
      )}

      {/* ── Row 2: Scatter + Feature Importance ── */}
      <div className="glass-card">
        <div className="section-title">📊 Comparative Intelligence</div>
        <div className="two-col">
          {/* Scatter */}
          <div>
            <p style={{ color:"var(--muted)", fontSize:"0.82rem", marginBottom:12, fontWeight:600 }}>
              Study Hours vs Performance
            </p>
            <ResponsiveContainer width="100%" height={290}>
              <ScatterChart>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                <XAxis
                  dataKey="study_hours" name="Study Hours"
                  tick={{ fill:"#94a3b8", fontSize:11 }}
                  label={{ value:"Study Hours (h/day)", position:"insideBottom", offset:-4, fill:"#64748b", fontSize:11 }}
                />
                <YAxis
                  dataKey="predicted_performance" name="Score" domain={[0,100]}
                  tick={{ fill:"#94a3b8", fontSize:11 }}
                  label={{ value:"Score %", angle:-90, position:"insideLeft", fill:"#64748b", fontSize:11 }}
                />
                <Tooltip content={<ScatterTooltip />} cursor={{ stroke:"rgba(255,255,255,0.08)" }} />
                <Scatter data={scatterHistorical} fill="#6366f1" fillOpacity={0.4} />
                {youPoint && (
                <Scatter
                  data={[youPoint]}
                  shape={({ cx, cy }) => (
                    <g>
                      <circle cx={cx} cy={cy} r={13} fill="#fbbf24" opacity={0.15} />
                      <circle cx={cx} cy={cy} r={8}  fill="#fbbf24" />
                      <text x={cx} y={cy - 18} textAnchor="middle" fill="#fbbf24" fontSize={10} fontWeight={800} fontFamily="Outfit">YOU</text>
                    </g>
                  )}
                />
                )}
              </ScatterChart>
            </ResponsiveContainer>
          </div>

          {/* Feature Importance */}
          <div>
            <p style={{ color:"var(--muted)", fontSize:"0.82rem", marginBottom:12, fontWeight:600 }}>
              Factor Influence Map
            </p>
            {data?.feature_importance?.length > 0 ? (
              <ResponsiveContainer width="100%" height={290}>
                <BarChart data={data.feature_importance} layout="vertical" margin={{ left:8, right:40 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" horizontal={false} />
                  <XAxis type="number" tick={{ fill:"#94a3b8", fontSize:10 }} />
                  <YAxis dataKey="feature" type="category" tick={{ fill:"#94a3b8", fontSize:12 }} width={68} />
                  <Tooltip content={<BarTooltip />} cursor={{ fill:"rgba(255,255,255,0.03)" }} />
                  <Bar dataKey="importance" radius={[0,6,6,0]}>
                    {data.feature_importance.map((_, i) => (
                      <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                    ))}
                    <LabelList
                      dataKey="importance"
                      position="right"
                      formatter={(v) => `${(v * 100).toFixed(1)}%`}
                      style={{ fill:"#64748b", fontSize:10, fontFamily:"Outfit" }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="alert alert-info">
                Feature importance not available for this model type.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Row 3: Habit Averages + Cluster Distribution ── */}
      {(data?.habit_averages?.length > 0 || data?.cluster_distribution?.length > 0) && (
        <div className="glass-card">
          <div className="section-title">🧬 Cohort Habits &amp; KMeans Clustering</div>
          <div className="two-col">
            {data?.habit_averages?.length > 0 && (
              <div>
                <p style={{ color: "var(--muted)", fontSize: "0.82rem", marginBottom: 12, fontWeight: 600 }}>
                  Dataset Habit Averages
                </p>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={data.habit_averages}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="habit" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ background: "#1e1b4b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10 }}
                    />
                    <Bar dataKey="average" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {data?.cluster_distribution?.length > 0 && (
              <div>
                <p style={{ color: "var(--muted)", fontSize: "0.82rem", marginBottom: 12, fontWeight: 600 }}>
                  KMeans Student Grouping
                </p>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={data.cluster_distribution}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="cluster" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ background: "#1e1b4b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 10 }}
                    />
                    <Bar dataKey="count" fill="#a855f7" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
