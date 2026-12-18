import { useState } from "react";
import { predictPerformance, getBurnout, generateDailyPlan } from "../api/studyApi";
import { toast } from "./Toast";

const DEFAULT_SUBJECTS = [
  { name: "Mathematics", exam_date: "", confidence: "medium" },
  { name: "Physics", exam_date: "", confidence: "weak" },
  { name: "Computer Science", exam_date: "", confidence: "strong" },
];

const DEFAULT = {
  name: "Guest Student",
  student_id: "ST-001",
  preferred_start: "08:00",
  study_hours: 5,
  sleep_hours: 7,
  focus_level: 7,
  stress_level: 4,
  screen_time: 3,
  physical_activity: 1,
  attendance: 85,
  previous_marks: 75,
};

function SliderField({ label, name, min, max, step = 0.5, value, onChange, unit = "" }) {
  return (
    <div className="form-group">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <label className="form-label">{label}</label>
        <span className="slider-value">{value}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(name, step % 1 === 0 ? parseInt(e.target.value) : parseFloat(e.target.value))}
      />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "var(--muted)", marginTop: 3 }}>
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}

export default function AssessmentForm({ onResult }) {
  const [form, setForm] = useState(DEFAULT);
  const [subjectDetails, setSubjectDetails] = useState(DEFAULT_SUBJECTS);
  const [loading, setLoading] = useState(false);

  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const updateSubject = (idx, key, val) =>
    setSubjectDetails((prev) => prev.map((s, i) => (i === idx ? { ...s, [key]: val } : s)));

  const addSubjectRow = () =>
    setSubjectDetails((prev) => [...prev, { name: "", exam_date: "", confidence: "medium" }]);

  const removeSubjectRow = (idx) =>
    setSubjectDetails((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        study_hours: form.study_hours,
        sleep_hours: form.sleep_hours,
        focus_level: form.focus_level,
        stress_level: form.stress_level,
        screen_time: form.screen_time,
        physical_activity: form.physical_activity,
        attendance: form.attendance,
        previous_marks: form.previous_marks,
      };
      const cleanSubjects = subjectDetails
        .filter((s) => s.name.trim())
        .map((s) => ({ ...s, name: s.name.trim() }));
      const subjectsList = cleanSubjects.map((s) => s.name);

      // Run predictions + daily schedule generation in parallel
      const [result, burnoutResult, planResult] = await Promise.all([
        predictPerformance(payload),
        getBurnout(payload).catch(() => null),
        generateDailyPlan({
          study_hours: form.study_hours,
          sleep_hours: form.sleep_hours,
          focus_level: form.focus_level,
          stress_level: form.stress_level,
          subjects: subjectsList,
          subject_details: cleanSubjects,
          preferred_start: form.preferred_start,
        }).catch(() => ({ daily_schedule: [] })),
      ]);
      onResult({
        ...result,
        burnout: burnoutResult,
        daily_schedule: planResult?.daily_schedule || [],
        subjects: subjectsList,
        subject_details: cleanSubjects,
        preferred_start: form.preferred_start,
        name: form.name,
        student_id: form.student_id,
        study_hours: form.study_hours,
        sleep_hours: form.sleep_hours,
        focus_level: form.focus_level,
        stress_level: form.stress_level,
        screen_time: form.screen_time,
        physical_activity: form.physical_activity,
        attendance: form.attendance,
        previous_marks: form.previous_marks,
        created_at: new Date().toISOString(),
      });
      toast("Analysis complete! Redirecting to your dashboard…", "success");
    } catch (err) {
      toast(
        err?.response?.data?.detail ||
        "Could not reach the backend. Is the FastAPI server running on port 8000?",
        "error",
        6000
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="glass-card">
        <div className="section-title">🧭 Habit &amp; Exam Check-In</div>

        <div className="two-col">
          {/* ── Left Column ── */}
          <div>
            <p style={{ color: "var(--primary)", fontWeight: 700, marginBottom: 18, fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: 1.2 }}>
              👤 Student Profile
            </p>

            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                className="form-input"
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Enter your full name"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Student ID</label>
              <input
                className="form-input"
                value={form.student_id}
                onChange={(e) => set("student_id", e.target.value)}
                placeholder="e.g. ST-001"
              />
            </div>

            <div className="form-group">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <label className="form-label" style={{ marginBottom: 0 }}>Subjects, Exam Dates &amp; Confidence</label>
                <button type="button" className="btn-secondary" style={{ padding: "4px 10px", fontSize: "0.75rem" }} onClick={addSubjectRow}>
                  + Subject
                </button>
              </div>
              {subjectDetails.map((subj, idx) => (
                <div key={idx} style={{ display: "grid", gridTemplateColumns: "1.4fr 1.1fr 0.9fr auto", gap: 6, marginBottom: 8 }}>
                  <input
                    className="form-input"
                    value={subj.name}
                    onChange={(e) => updateSubject(idx, "name", e.target.value)}
                    placeholder="Subject name"
                  />
                  <input
                    type="date"
                    className="form-input"
                    value={subj.exam_date}
                    onChange={(e) => updateSubject(idx, "exam_date", e.target.value)}
                    title="Target exam date"
                  />
                  <select
                    className="form-select"
                    value={subj.confidence}
                    onChange={(e) => updateSubject(idx, "confidence", e.target.value)}
                  >
                    <option value="weak">Weak</option>
                    <option value="medium">Medium</option>
                    <option value="strong">Strong</option>
                  </select>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: "0 10px" }}
                    onClick={() => removeSubjectRow(idx)}
                    title="Remove subject"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="form-group">
              <label className="form-label">Preferred Study Start Time</label>
              <input
                type="time"
                className="form-input"
                value={form.preferred_start}
                onChange={(e) => set("preferred_start", e.target.value)}
              />
            </div>

            <p style={{ color: "var(--primary)", fontWeight: 700, margin: "24px 0 18px", fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: 1.2 }}>
              📖 Learning Habits
            </p>

            <SliderField label="Daily Study Hours" name="study_hours" min={1} max={12} step={0.5} value={form.study_hours} onChange={set} unit="h" />
            <SliderField label="Daily Sleep Hours" name="sleep_hours" min={4} max={10} step={0.5} value={form.sleep_hours} onChange={set} unit="h" />
            <SliderField label="Focus Level" name="focus_level" min={1} max={10} step={1} value={form.focus_level} onChange={set} />
          </div>

          {/* ── Right Column ── */}
          <div>
            <p style={{ color: "var(--secondary)", fontWeight: 700, marginBottom: 18, fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: 1.2 }}>
              ⚖️ Wellbeing & Lifestyle
            </p>

            <SliderField label="Stress Level" name="stress_level" min={1} max={10} step={1} value={form.stress_level} onChange={set} />
            <SliderField label="Non-Study Screen Time" name="screen_time" min={0} max={10} step={0.5} value={form.screen_time} onChange={set} unit="h" />

            <div className="form-group">
              <label className="form-label">Physical Activity</label>
              <select
                className="form-select"
                value={form.physical_activity}
                onChange={(e) => set("physical_activity", parseInt(e.target.value))}
              >
                <option value={1}>✅ Yes — I exercise regularly</option>
                <option value={0}>❌ No — I'm mostly sedentary</option>
              </select>
            </div>

            <p style={{ color: "var(--secondary)", fontWeight: 700, margin: "24px 0 18px", fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: 1.2 }}>
              🎓 Academic History
            </p>

            <SliderField label="Attendance" name="attendance" min={0} max={100} step={1} value={form.attendance} onChange={set} unit="%" />
            <SliderField label="Previous Marks" name="previous_marks" min={0} max={100} step={1} value={form.previous_marks} onChange={set} unit="%" />
          </div>
        </div>

        {/* ── Score Preview Banner ── */}
        <div style={{
          margin: "24px 0",
          padding: "14px 20px",
          borderRadius: "var(--radius-sm)",
          background: "rgba(99,102,241,0.07)",
          border: "1px solid rgba(99,102,241,0.15)",
          display: "flex",
          gap: 24,
          flexWrap: "wrap",
          fontSize: "0.85rem",
          color: "var(--muted)"
        }}>
          {[
            ["📖 Study", `${form.study_hours}h/day`],
            ["😴 Sleep", `${form.sleep_hours}h/day`],
            ["🎯 Focus", `${form.focus_level}/10`],
            ["😤 Stress", `${form.stress_level}/10`],
            ["🏃 Active", form.physical_activity ? "Yes" : "No"],
            ["📅 Attend", `${form.attendance}%`],
          ].map(([k, v]) => (
            <span key={k}><strong style={{ color: "var(--text)" }}>{k}:</strong> {v}</span>
          ))}
        </div>

        <button className="btn-primary" type="submit" disabled={loading}>
          {loading && <span className="spinner" />}
          {loading ? "Running ML models…" : "⚡ GENERATE MY STUDY INSIGHTS"}
        </button>
      </div>
    </form>
  );
}
