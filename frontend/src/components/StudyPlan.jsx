import { useState, useEffect } from "react";
import { generateDailyPlan, logStudyActivity } from "../api/studyApi";
import { toast } from "./Toast";

function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Ignore audio context restriction
  }
}

function downloadICS(schedule) {
  if (!schedule?.length) return;
  const today = new Date();
  const ymd = today.toISOString().slice(0, 10).replace(/-/g, "");
  const pad = (n) => String(n).padStart(2, "0");

  const to24 = (tStr) => {
    const m = tStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!m) return "090000";
    let h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    const ampm = m[3].toUpperCase();
    if (ampm === "PM" && h !== 12) h += 12;
    if (ampm === "AM" && h === 12) h = 0;
    return `${pad(h)}${pad(min)}00`;
  };

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Smart AI Study Planner//EN",
  ];
  schedule.forEach((b, idx) => {
    const parts = (b.time || "").split("–");
    if (parts.length < 2) return;
    lines.push(
      "BEGIN:VEVENT",
      `UID:study-block-${idx}-${ymd}@aistudyplanner`,
      `DTSTAMP:${ymd}T080000Z`,
      `DTSTART:${ymd}T${to24(parts[0])}`,
      `DTEND:${ymd}T${to24(parts[1])}`,
      `SUMMARY:${b.title}`,
      `DESCRIPTION:Category: ${b.category} (${b.duration_mins} mins)`,
      "END:VEVENT"
    );
  });
  lines.push("END:VCALENDAR");

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `study-timetable-${ymd}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

const WEEK_COLORS = ["#6366f1", "#a855f7", "#ec4899", "#10b981"];
const STORAGE_KEY = "study_planner_tasks";
const DAILY_DONE_KEY = "study_daily_done_v3";
const CUSTOM_TASKS_KEY = "study_custom_tasks_v3";

function WeekCard({ title, tasks, color, phaseNum, defaultOpen, taskStatus, onToggle }) {
  const [open, setOpen] = useState(defaultOpen);
  const done  = tasks.filter((t) => taskStatus[`${title}_${t}`]).length;
  const total = tasks.length;
  const pct   = total > 0 ? (done / total) * 100 : 0;

  return (
    <div
      className="week-card"
      style={{ borderColor: open ? `${color}55` : "var(--border)" }}
    >
      <div className="week-header" onClick={() => setOpen((o) => !o)}>
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{
            background: `${color}20`,
            color,
            borderRadius: "50%",
            width: 28, height: 28,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: "0.75rem", fontWeight: 800
          }}>
            {phaseNum}
          </span>
          <span style={{ fontSize: "0.93rem" }}>{title.split(":")[1]?.trim() ?? title}</span>
        </span>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <svg width="28" height="28" viewBox="0 0 28 28">
            <circle cx="14" cy="14" r="11" fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="3" />
            <circle
              cx="14" cy="14" r="11"
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeDasharray={`${2 * Math.PI * 11}`}
              strokeDashoffset={`${2 * Math.PI * 11 * (1 - pct / 100)}`}
              strokeLinecap="round"
              transform="rotate(-90 14 14)"
              style={{ transition: "stroke-dashoffset 0.5s ease" }}
            />
            <text x="14" y="17" textAnchor="middle" fontSize="7" fontWeight="700" fill={pct === 100 ? color : "#94a3b8"} fontFamily="Outfit">
              {done}/{total}
            </text>
          </svg>
          <span style={{ color, fontSize: "1rem" }}>{open ? "▲" : "▼"}</span>
        </div>
      </div>

      {open && (
        <div className="week-body">
          <div className="week-phase" style={{ color, borderColor: `${color}55` }}>
            PHASE {phaseNum}: ACTION ITEMS
          </div>
          {tasks.map((task) => {
            const key     = `${title}_${task}`;
            const checked = !!taskStatus[key];
            return (
              <label
                key={key}
                className={`task-item ${checked ? "done" : ""}`}
                onClick={() => onToggle(key)}
              >
                <div className="task-check">
                  {checked && (
                    <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <span className="task-text">{task}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PomodoroTimer({ studentId, onLogActivity }) {
  const [mode, setMode] = useState("focus"); // "focus" | "break"
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          playChime();
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification("Smart AI Study Planner", {
              body: mode === "focus" ? "Focus session complete! Time for a 5-min break." : "Break over! Ready for your next focus sprint?",
            });
          }
          if (mode === "focus") {
            setSessions((c) => c + 1);
            logStudyActivity({
              student_id: studentId || "ST-001",
              log_type: "pomodoro",
              label: "25m Focus Sprint",
              minutes: 25,
              xp: 25,
            })
              .then((stats) => onLogActivity?.(stats))
              .catch(() => {});
            toast("🎯 Focus sprint complete! +25 XP logged.", "success");
            setMode("break");
            return 5 * 60;
          }
          setMode("focus");
          return 25 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode, studentId, onLogActivity]);

  const startOrPause = () => {
    if (!running && typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    setRunning((r) => !r);
  };

  const switchMode = (next) => {
    setRunning(false);
    setMode(next);
    setSecondsLeft(next === "focus" ? 25 * 60 : 5 * 60);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="glass-card" style={{ marginBottom: 0 }}>
      <div className="section-title" style={{ marginBottom: 10 }}>⏱️ Pomodoro Focus Timer</div>
      <div className="btn-row" style={{ justifyContent: "center" }}>
        <button
          type="button"
          className={`nav-pill ${mode === "focus" ? "active" : ""}`}
          onClick={() => switchMode("focus")}
        >
          🎯 Focus (25m)
        </button>
        <button
          type="button"
          className={`nav-pill ${mode === "break" ? "active" : ""}`}
          onClick={() => switchMode("break")}
        >
          ☕ Break (5m)
        </button>
      </div>

      <div className="pomodoro-clock gradient-text">{mins}:{secs}</div>

      <div className="btn-row" style={{ justifyContent: "center", marginBottom: 12 }}>
        <button
          type="button"
          className="btn-primary"
          style={{ width: "auto", padding: "10px 22px" }}
          onClick={startOrPause}
        >
          {running ? "⏸ Pause" : "▶ Start"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => switchMode(mode)}
        >
          ↺ Reset
        </button>
      </div>

      <div style={{ textAlign: "center", fontSize: "0.84rem", color: "var(--muted)" }}>
        Completed Focus Sessions Today: <strong style={{ color: "var(--text)" }}>{sessions}</strong>
      </div>
    </div>
  );
}

export default function StudyPlan({ result, studyPlan, plan, onNavigate, onLogActivity }) {
  const effectivePlan = studyPlan || plan || result?.study_plan;

  const [taskStatus, setTaskStatus] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); }
    catch { return {}; }
  });
  const [dailyDone, setDailyDone] = useState(() => {
    try { return JSON.parse(localStorage.getItem(DAILY_DONE_KEY) || "{}"); }
    catch { return {}; }
  });
  const [customTasks, setCustomTasks] = useState(() => {
    try { return JSON.parse(localStorage.getItem(CUSTOM_TASKS_KEY) || "[]"); }
    catch { return []; }
  });
  const [newTaskText, setNewTaskText] = useState("");
  const [schedule, setSchedule] = useState(result?.daily_schedule || []);
  const [regenLoading, setRegenLoading] = useState(false);

  useEffect(() => {
    if (result?.daily_schedule?.length) {
      setSchedule(result.daily_schedule);
    }
  }, [result]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(taskStatus));
  }, [taskStatus]);

  useEffect(() => {
    localStorage.setItem(DAILY_DONE_KEY, JSON.stringify(dailyDone));
  }, [dailyDone]);

  useEffect(() => {
    localStorage.setItem(CUSTOM_TASKS_KEY, JSON.stringify(customTasks));
  }, [customTasks]);

  if (!effectivePlan) {
    return (
      <div className="glass-card" style={{ textAlign: "center", padding: "56px 24px" }}>
        <div style={{ fontSize: "2.6rem", marginBottom: 12 }}>🗓️</div>
        <h2 style={{ fontSize: "1.4rem", fontWeight: 700, marginBottom: 8 }}>
          No Study Plan Generated Yet
        </h2>
        <p style={{ color: "var(--muted)", marginBottom: 24 }}>
          Fill out the Student Assessment (including your subjects) to generate a
          personalized daily timetable and 4-week study roadmap.
        </p>
        {onNavigate && (
          <button
            className="btn-primary"
            style={{ width: "auto", padding: "12px 26px", margin: "0 auto" }}
            onClick={() => onNavigate("assessment")}
          >
            📝 Go to Assessment
          </button>
        )}
      </div>
    );
  }

  const regenerateSchedule = async () => {
    setRegenLoading(true);
    try {
      const res = await generateDailyPlan({
        study_hours: result?.study_hours ?? 5,
        sleep_hours: result?.sleep_hours ?? 7,
        focus_level: result?.focus_level ?? 7,
        stress_level: result?.stress_level ?? 4,
        subjects: result?.subjects?.length ? result.subjects : ["Mathematics", "Core Science", "Practice"],
        preferred_start: result?.preferred_start || "08:00",
      });
      setSchedule(res.daily_schedule || []);
    } finally {
      setRegenLoading(false);
    }
  };

  const addCustomTask = (e) => {
    e.preventDefault();
    const txt = newTaskText.trim();
    if (!txt) return;
    setCustomTasks((prev) => [
      ...prev,
      { id: `custom-${Date.now()}`, time: "Flexible", duration_mins: 30, title: txt, category: "Custom" },
    ]);
    setNewTaskText("");
  };

  const combinedDaily = [...schedule, ...customTasks];
  const dailyCompletedCount = combinedDaily.filter((b) => dailyDone[b.id]).length;

  const allKeys   = Object.entries(effectivePlan).flatMap(([w, tasks]) => tasks.map((t) => `${w}_${t}`));
  const completed = allKeys.filter((k) => taskStatus[k]).length;
  const pct       = allKeys.length > 0 ? (completed / allKeys.length) * 100 : 0;

  const toggle = (key) => setTaskStatus((prev) => ({ ...prev, [key]: !prev[key] }));
  const weeks = Object.keys(effectivePlan);

  return (
    <div>
      {/* ── Daily Timetable + Pomodoro ── */}
      <div className="planner-grid section-gap">
        <div className="glass-card" style={{ marginBottom: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
            <div>
              <div className="section-title" style={{ marginBottom: 4 }}>
                🗓️ Today&apos;s Subject Timetable
              </div>
              <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>
                {dailyCompletedCount} / {combinedDaily.length} blocks completed
              </div>
            </div>
            <div className="btn-row">
              <button type="button" className="btn-secondary" onClick={regenerateSchedule} disabled={regenLoading}>
                {regenLoading ? "Updating…" : "🔄 Refresh Timetable"}
              </button>
              {schedule.length > 0 && (
                <button type="button" className="btn-secondary" onClick={() => downloadICS(schedule)}>
                  📆 Export .ICS
                </button>
              )}
            </div>
          </div>

          {combinedDaily.length === 0 ? (
            <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
              Click &quot;Refresh Timetable&quot; to generate your time-blocked daily schedule.
            </p>
          ) : (
            combinedDaily.map((block) => {
              const isDone = !!dailyDone[block.id];
              return (
                <div
                  key={block.id}
                  className={`schedule-item ${isDone ? "completed" : ""}`}
                  onClick={() => setDailyDone((d) => ({ ...d, [block.id]: !d[block.id] }))}
                  style={{ cursor: "pointer" }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "0.94rem" }}>{block.title}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: 2 }}>
                      {block.time} · {block.duration_mins} mins
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="category-tag">{block.category}</span>
                    <span>{isDone ? "✅" : "⬜"}</span>
                  </div>
                </div>
              );
            })
          )}

          {/* Add Custom Task */}
          <form onSubmit={addCustomTask} style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <input
              type="text"
              className="form-input"
              placeholder="Add custom study task (e.g. Solve Ch. 4 exercises)…"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
            />
            <button type="submit" className="btn-secondary" style={{ whiteSpace: "nowrap" }}>
              + Add Task
            </button>
          </form>
        </div>

        <PomodoroTimer studentId={result?.student_id} onLogActivity={onLogActivity} />
      </div>

      {/* ── 4-Week Smart Study Roadmap ── */}
      <div className="glass-card">
        <div className="section-title">📅 4-Week Smart Study Roadmap</div>

        <div className="progress-wrap" style={{ marginBottom: 24 }}>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="progress-label">
            {completed}/{allKeys.length}
            {pct === 100 && " 🎉"}
          </span>
        </div>

        <div className="week-grid">
          {weeks.map((week, idx) => (
            <WeekCard
              key={week}
              title={week}
              tasks={effectivePlan[week]}
              color={WEEK_COLORS[idx % WEEK_COLORS.length]}
              phaseNum={idx + 1}
              defaultOpen={idx === 0}
              taskStatus={taskStatus}
              onToggle={toggle}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
