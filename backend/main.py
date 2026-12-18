from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd
import numpy as np
import joblib
import os
import json
import re
from datetime import datetime
from sklearn.metrics import r2_score
from dotenv import load_dotenv
import database

load_dotenv()
database.init_db()

app = FastAPI(title="AI Study Planner API", version="3.0")

extra_origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", *extra_origins],
    allow_origin_regex=r"https://.*\.onrender\.com",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Paths ───────────────────────────────────────────────────────────────────
ROOT = os.path.join(os.path.dirname(__file__), "..")

MODEL_FILES = {
    "model":          os.path.join(ROOT, "student_performance_model.pkl"),
    "scaler":         os.path.join(ROOT, "scaler.pkl"),
    "encoder":        os.path.join(ROOT, "label_encoder.pkl"),
    "clusters":       os.path.join(ROOT, "student_clusters.pkl"),
    "burnout_model":  os.path.join(ROOT, "burnout_model.pkl"),
}
DATA_FILE = os.path.join(ROOT, "data.csv")

# ─── Load models once at startup ─────────────────────────────────────────────
_models: dict = {}
_df_historical: pd.DataFrame = pd.DataFrame()

def load_models():
    global _models, _df_historical
    for key, path in MODEL_FILES.items():
        if os.path.exists(path):
            _models[key] = joblib.load(path)
        else:
            print(f"[WARN] Missing model file: {path}")

    # R² accuracy on historical data
    accuracy = 0.85
    if os.path.exists(DATA_FILE):
        try:
            _df_historical = pd.read_csv(DATA_FILE)
            if "predicted_performance" in _df_historical.columns and not _df_historical.empty:
                X = _df_historical.drop("predicted_performance", axis=1)
                y = _df_historical["predicted_performance"]
                accuracy = float(r2_score(y, _models["model"].predict(X)))
        except Exception as e:
            print(f"[WARN] Accuracy calculation skipped: {e}")
    _models["accuracy"] = accuracy

load_models()

# ─── Pydantic schemas ─────────────────────────────────────────────────────────
class StudentInput(BaseModel):
    study_hours: float
    sleep_hours: float
    focus_level: int
    stress_level: int
    screen_time: float
    physical_activity: int
    attendance: int
    previous_marks: int

class PredictResponse(BaseModel):
    score: float
    cluster: int
    rank: str
    rank_icon: str
    rank_color: str
    accuracy: float
    recommendations: list[str]
    study_plan: dict

class BurnoutResponse(BaseModel):
    risk_label: str          # "Low Risk" | "Medium Risk" | "High Risk"
    risk_score: float        # 0–100 (probability of highest risk class)
    risk_color: str
    risk_icon: str
    probabilities: dict      # {"Low Risk": x, "Medium Risk": y, "High Risk": z}
    advice: list[str]

class SubjectDetail(BaseModel):
    name: str
    exam_date: str | None = None
    confidence: str = "medium"   # "weak" | "medium" | "strong"

class PlannerRequest(BaseModel):
    study_hours: float = 5.0
    sleep_hours: float = 7.0
    focus_level: int = 7
    stress_level: int = 4
    subjects: list[str] = ["Mathematics", "Core Science", "Programming / Practice"]
    subject_details: list[SubjectDetail] = []
    preferred_start: str = "08:00"

class StudyLogRequest(BaseModel):
    student_id: str = "ST-001"
    log_type: str = "pomodoro"
    label: str = "Focus Session"
    minutes: int = 25
    xp: int = 25

class QuizRequest(BaseModel):
    subject: str = "Computer Science"
    topic: str = "Algorithms"
    count: int = 5

class ChatRequest(BaseModel):
    message: str
    history: list[dict] = []
    context: dict | None = None

# ─── Helpers ─────────────────────────────────────────────────────────────────
def classify_rank(score: float):
    if score >= 85: return "Diamond", "💎", "#10b981"
    if score >= 70: return "Gold",    "🥇", "#f59e0b"
    if score >= 50: return "Silver",  "🥈", "#6366f1"
    return "Bronze", "🥉", "#ef4444"

def generate_recommendations(data: dict, score: float) -> list[str]:
    recs = []
    if score < 60:
        recs.append("🔴 Focus on core fundamentals through active recall.")
    if data["sleep_hours"] < 7:
        recs.append("😴 Increase sleep to 7.5+ hours for memory consolidation.")
    if data["focus_level"] < 6:
        recs.append("🧠 Use Pomodoro technique (25/5 breaks) to boost focus.")
    if data["stress_level"] > 6:
        recs.append("🧘 Include 15 mins of mindfulness or physical activity daily.")
    if data["study_hours"] < 4:
        recs.append("📖 Gradually increase study blocks by 30 mins each week.")
    if not recs:
        recs.append("✅ You are on a great path! Keep the consistency.")
    return recs

def generate_study_plan(score: float, sleep: float, focus: int, stress: int) -> dict:
    plan = {
        "Week 1: Foundation & Habit Building": [
            "Review past exam papers to identify weak areas",
            "Set up a dedicated, distraction-free study space",
            "Master one difficult concept from your core subject",
            "Practice Pomodoro technique (25m study / 5m break)",
        ],
        "Week 2: Deep Dive & Skill Refinement": [
            "Create mind maps for complex chapters",
            "Solve 2 practice sets under timed conditions",
            "Explain a concept to a friend (Feynman Technique)",
            "Review Week 1 mistakes and re-solve those problems",
        ],
        "Week 3: Intensive Practice & Strategy": [
            "Take a full-length mock test",
            "Deep dive into advanced topics related to weak areas",
            "Collaborate on a study group for peer learning",
            "Optimize your schedule for top-tier productivity",
        ],
        "Week 4: Final Revision & Peak Performance": [
            "Quick review of all summary notes",
            "Final mock test and performance analysis",
            "Prepare a 'cheat sheet' of formulas and key points",
            "Focus on mental relaxation and adequate sleep",
        ],
    }
    if score < 60:
        plan["Week 1: Foundation & Habit Building"].insert(0, "🆘 Focus on solving basic examples first")
    elif score > 85:
        plan["Week 1: Foundation & Habit Building"].insert(0, "🚀 Start with high-difficulty conceptual challenges")
    if stress > 6:
        for week in plan:
            plan[week].append("🧘 10 mins of daily mindfulness to manage stress")
    if focus < 6:
        plan["Week 1: Foundation & Habit Building"].append("🚫 Block social media apps during study hours")
        plan["Week 2: Deep Dive & Skill Refinement"].append("🎧 Use Lo-fi or White Noise for better focus")
    if sleep < 7:
        plan["Week 4: Final Revision & Peak Performance"].append("🛌 Ensure 8 hours of sleep for peak brain function")
    return plan

def generate_daily_schedule(
    study_hours: float,
    focus: int,
    stress: int,
    subjects: list[str] | None = None,
    preferred_start: str = "08:00",
    subject_details: list[dict] | None = None,
) -> list[dict]:
    """Build a subject-aware, exam-priority time-blocked daily study timetable."""
    prioritized: list[tuple[str, int, str]] = []
    today = datetime.utcnow().date()

    if subject_details:
        for item in subject_details:
            name = (item.get("name") or "").strip()
            if not name:
                continue
            conf = (item.get("confidence") or "medium").lower()
            weight = 3 if conf == "weak" else (2 if conf == "medium" else 1)
            days_left = 999
            exam_date = item.get("exam_date")
            if exam_date:
                try:
                    ed = datetime.strptime(exam_date, "%Y-%m-%d").date()
                    days_left = max(0, (ed - today).days)
                    if days_left <= 7:
                        weight += 3
                    elif days_left <= 21:
                        weight += 2
                    else:
                        weight += 1
                except Exception:
                    pass
            tag = f"{days_left}d left" if days_left < 999 else conf.title()
            prioritized.append((name, weight, tag))

    if not prioritized:
        clean_subjects = [s.strip() for s in (subjects or []) if s and s.strip()]
        if not clean_subjects:
            clean_subjects = ["Core Subject 1", "Core Subject 2", "Practice & Revision"]
        prioritized = [(s, 2, "Core") for s in clean_subjects]

    # Sort highest priority first and expand weighted rotation
    prioritized.sort(key=lambda x: x[1], reverse=True)
    rotation: list[tuple[str, str]] = []
    for name, weight, tag in prioritized:
        for _ in range(max(1, min(weight, 3))):
            rotation.append((name, tag))

    try:
        sh, sm = [int(x) for x in preferred_start.split(":")]
    except Exception:
        sh, sm = 8, 0
    cursor_mins = sh * 60 + sm

    def fmt_time(total_mins: int) -> str:
        total_mins = total_mins % (24 * 60)
        h, m = divmod(total_mins, 60)
        ampm = "AM" if h < 12 else "PM"
        h12 = h % 12 or 12
        return f"{h12:02d}:{m:02d} {ampm}"

    total_study_mins = max(60, int(round(study_hours * 60)))
    block_len = 45 if focus < 6 else (60 if stress <= 6 else 50)
    break_len = 15 if stress >= 7 else 10

    blocks: list[dict] = []
    remaining = total_study_mins
    idx = 0
    while remaining > 0:
        dur = min(block_len, remaining)
        subj, priority_tag = rotation[idx % len(rotation)]
        if idx == 0:
            category = "Deep Focus"
            title = f"{subj} — Concept Mastery ({priority_tag})"
        elif remaining <= block_len:
            category = "Revision"
            title = f"{subj} — Active Recall & Notes"
        elif idx % 2 == 1:
            category = "Practice"
            title = f"{subj} — Problem Solving"
        else:
            category = "Deep Focus"
            title = f"{subj} — Core Study ({priority_tag})"

        blocks.append({
            "id": f"block-{idx + 1}",
            "time": f"{fmt_time(cursor_mins)} – {fmt_time(cursor_mins + dur)}",
            "duration_mins": dur,
            "subject": subj,
            "priority": priority_tag,
            "title": title,
            "category": category,
        })
        cursor_mins += dur
        remaining -= dur
        idx += 1

        if remaining > 0:
            blocks.append({
                "id": f"break-{idx}",
                "time": f"{fmt_time(cursor_mins)} – {fmt_time(cursor_mins + break_len)}",
                "duration_mins": break_len,
                "subject": "Recovery",
                "priority": "Break",
                "title": "Mindful Recharge Break (Stretch & Hydrate)",
                "category": "Break",
            })
            cursor_mins += break_len

    return blocks

def offline_copilot_reply(message: str, context: dict | None) -> str:
    """Context-aware offline coaching fallback when Gemini API key is not configured."""
    msg = message.lower()
    score = context.get("score") if context else None
    sleep = context.get("sleep_hours") if context else None
    stress = context.get("stress_level") if context else None
    focus = context.get("focus_level") if context else None

    tips = []
    if any(k in msg for k in ["focus", "concentrat", "distract", "pomodoro"]):
        tips.append("**Focus Protocol:** Try **25/5 Pomodoro sprints** (or 45/10 if focus > 6). Keep your phone in another room and write down distracting thoughts on paper instead of acting on them.")
    if any(k in msg for k in ["sleep", "tired", "burnout", "exhaust"]):
        tips.append("**Recovery & Sleep:** Aim for **7.5–8 hours** of consistent sleep. Cut bright screens 45 minutes before bed so memory consolidation stays high.")
    if any(k in msg for k in ["stress", "anxi", "overwhelm", "exam", "panic"]):
        tips.append("**Stress Reset:** Use **4-4-4-4 box breathing** for 2 minutes, then break your syllabus into the smallest 30-minute win instead of looking at the whole mountain.")
    if any(k in msg for k in ["plan", "schedule", "timetable", "time", "routine"]):
        tips.append("**Daily Structure:** Tackle your hardest subject in your first high-energy block, pair it with 20% active recall (closed-book testing), and end with a 15-minute review.")

    if not tips:
        tips.append("**Smart Study Strategy:** Focus on **Active Recall** (self-quizzing) and **Spaced Repetition** rather than passive re-reading—it doubles retention in half the time.")

    if context and score is not None:
        tips.append(
            f"**Your Current Snapshot:** Predicted Score **{score:.1f}%**"
            + (f" · Sleep **{sleep}h**" if sleep is not None else "")
            + (f" · Focus **{focus}/10**" if focus is not None else "")
            + (f" · Stress **{stress}/10**" if stress is not None else "")
            + ". Use the **What-If Simulator** on the Dashboard to test small habit improvements!"
        )

    tips.append("_Tip: Add `GEMINI_API_KEY` in `backend/.env` anytime to unlock live Gemini 2.5 Flash AI responses._")
    return "\n\n".join(tips)

def burnout_advice(label: str, data: dict) -> list[str]:
    advice = []
    if label == "High Risk":
        advice.append("🚨 Critical: Take a full rest day this week — no studying.")
        advice.append("📵 Disconnect from screens for at least 2 hours before bed.")
        advice.append("🗣️ Talk to a counsellor or mentor about your workload.")
    elif label == "Medium Risk":
        advice.append("⚠️ Your stress and screen time are elevated — rebalance now.")
        advice.append("🧘 Add 15-minute mindfulness breaks between study sessions.")
        advice.append("🏃 30 minutes of physical activity daily reduces cortisol by 26%.")
    else:
        advice.append("✅ Burnout risk is low. Maintain your current routine.")
        advice.append("💧 Stay hydrated and keep up the consistent sleep schedule.")

    if data["sleep_hours"] < 6.5:
        advice.append("😴 Sleeping under 6.5h is the #1 burnout accelerator — prioritise it.")
    if data["stress_level"] >= 8:
        advice.append("🧠 High stress detected. Try box breathing (4-4-4-4 sec) before exams.")
    return advice

# ─── Routes ──────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {
        "status": "ok",
        "models_loaded": [k for k in MODEL_FILES if k in _models],
        "burnout_model": "burnout_model" in _models,
        "version": "3.0"
    }

@app.post("/predict", response_model=PredictResponse)
def predict(student: StudentInput):
    try:
        data = student.model_dump()
        df = pd.DataFrame([{
            "study_hours":       data["study_hours"],
            "sleep_hours":       data["sleep_hours"],
            "focus_level":       data["focus_level"],
            "stress_level":      data["stress_level"],
            "screen_time":       data["screen_time"],
            "physical_activity": data["physical_activity"],
            "attendance":        data["attendance"],
            "previous_marks":    data["previous_marks"],
        }])
        score   = float(_models["model"].predict(df)[0])
        scaled  = _models["scaler"].transform(df)
        cluster = int(_models["clusters"].predict(scaled)[0])
        rank, icon, color = classify_rank(score)
        return PredictResponse(
            score=score, cluster=cluster, rank=rank, rank_icon=icon,
            rank_color=color, accuracy=_models["accuracy"],
            recommendations=generate_recommendations(data, score),
            study_plan=generate_study_plan(score, data["sleep_hours"], data["focus_level"], data["stress_level"]),
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/burnout", response_model=BurnoutResponse)
def burnout(student: StudentInput):
    """Predict burnout risk using the burnout_model.pkl RandomForestClassifier.
    The model needs 12 features; 4 are derived from the 8 available inputs.
    """
    if "burnout_model" not in _models:
        raise HTTPException(status_code=503, detail="Burnout model not loaded.")
    try:
        data = student.model_dump()

        # ── Derive the 4 extra features ──────────────────────────────────────
        # break_time      → inverse of study intensity: more study = fewer breaks
        break_time    = max(0.5, 6.0 - data["study_hours"] * 0.4)
        # revision       → estimated revision hours based on study × focus
        revision      = round(data["study_hours"] * (data["focus_level"] / 10) * 0.4, 2)
        # effective_time → study_hours adjusted by focus ratio
        effective_time = round(data["study_hours"] * (data["focus_level"] / 10), 2)
        # sleep_quality  → 1–10 proxy: penalise for stress and screen time
        sleep_quality  = max(1, min(10, round(
            data["sleep_hours"] * 1.2
            - data["stress_level"] * 0.3
            - data["screen_time"] * 0.2
        )))

        burnout_df = pd.DataFrame([{
            "study_hours":       data["study_hours"],
            "sleep_hours":       data["sleep_hours"],
            "focus_level":       data["focus_level"],
            "stress_level":      data["stress_level"],
            "break_time":        break_time,
            "revision":          revision,
            "screen_time":       data["screen_time"],
            "physical_activity": data["physical_activity"],
            "attendance":        data["attendance"],
            "previous_marks":    data["previous_marks"],
            "effective_time":    effective_time,
            "sleep_quality":     sleep_quality,
        }])

        bm          = _models["burnout_model"]
        raw_label   = bm.predict(burnout_df)[0]
        proba       = bm.predict_proba(burnout_df)[0]
        raw_classes = bm.classes_.tolist()

        encoder = _models.get("encoder")
        if encoder is not None and not isinstance(raw_label, str):
            label   = str(encoder.inverse_transform([int(raw_label)])[0])
            classes = [str(c) for c in encoder.inverse_transform([int(c) for c in raw_classes])]
        else:
            label   = str(raw_label)
            classes = [str(c) for c in raw_classes]

        proba_dict = {c: round(float(p) * 100, 1) for c, p in zip(classes, proba)}

        risk_score = proba_dict.get("High Risk", 0.0)

        color_map = {"Low Risk": "#10b981", "Medium Risk": "#f59e0b", "High Risk": "#ef4444"}
        icon_map  = {"Low Risk": "💚",       "Medium Risk": "⚠️",       "High Risk": "🚨"}

        return BurnoutResponse(
            risk_label=label,
            risk_score=risk_score,
            risk_color=color_map.get(label, "#6366f1"),
            risk_icon=icon_map.get(label, "❓"),
            probabilities=proba_dict,
            advice=burnout_advice(label, data),
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/planner/generate")
def planner_generate(req: PlannerRequest):
    return {
        "daily_schedule": generate_daily_schedule(
            req.study_hours,
            req.focus_level,
            req.stress_level,
            req.subjects,
            req.preferred_start,
            [d.model_dump() for d in req.subject_details] if req.subject_details else None,
        )
    }

@app.get("/assessments")
def get_assessments():
    return {"assessments": database.list_assessments(limit=20)}

@app.post("/assessments")
def create_assessment(record: dict):
    row_id = database.save_assessment(record)
    return {"id": row_id, "status": "saved"}

@app.get("/gamification")
def get_gamification():
    return database.get_gamification_stats()

@app.post("/logs")
def create_log(log: StudyLogRequest):
    stats = database.add_study_log(log.student_id, log.log_type, log.label, log.minutes, log.xp)
    return stats

@app.post("/quiz")
def generate_quiz(req: QuizRequest):
    """Generate 5 active-recall MCQs via Gemini 2.5 Flash, with smart offline fallback."""
    subject = req.subject.strip() or "General Studies"
    topic = req.topic.strip() or "Core Concepts"
    count = max(3, min(8, req.count))

    fallback_questions = [
        {
            "question": f"Which study technique is most effective for long-term retention in {subject} ({topic})?",
            "options": [
                "Passive re-reading of highlighted notes",
                "Active recall & spaced repetition testing",
                "Cramming everything the night before",
                "Copying textbook paragraphs verbatim",
            ],
            "answer_index": 1,
            "explanation": "Active recall forces memory retrieval, strengthening neural pathways far better than passive review.",
        },
        {
            "question": f"When solving complex {topic} problems in {subject}, what should you do right after making a mistake?",
            "options": [
                "Ignore it and move to easier questions",
                "Read the solution once without re-solving",
                "Log the error type and re-solve from scratch after 24 hours",
                "Switch subjects immediately",
            ],
            "answer_index": 2,
            "explanation": "Error logging + delayed re-solving ensures you fix the underlying conceptual gap.",
        },
        {
            "question": f"What does the Feynman Technique recommend when learning {topic}?",
            "options": [
                "Memorize definitions word-for-word",
                "Explain the concept in plain language as if teaching a beginner",
                "Study without taking any breaks",
                "Skip foundational examples",
            ],
            "answer_index": 1,
            "explanation": "Teaching a concept simply exposes any hidden gaps in understanding.",
        },
        {
            "question": f"How should you structure a 60-minute {subject} study block on {topic}?",
            "options": [
                "60 minutes of continuous video watching",
                "40m focused concept/problem solving + 15m closed-book recall + 5m review",
                "Check phone every 5 minutes",
                "Only read solved examples",
            ],
            "answer_index": 1,
            "explanation": "Combining focused practice with closed-book recall maximizes learning efficiency.",
        },
        {
            "question": f"Before an exam on {topic}, which habit best protects cognitive performance?",
            "options": [
                "Sleeping 4 hours to study longer",
                "Getting 7.5–8 hours of sleep for memory consolidation",
                "Skipping meals and hydration",
                "Increasing late-night screen time",
            ],
            "answer_index": 1,
            "explanation": "Sleep consolidates declarative and procedural memory formed during study.",
        },
    ][:count]

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "YOUR_GEMINI_API_KEY_HERE" or api_key.strip() == "":
        return {"source": "offline", "questions": fallback_questions}

    try:
        import requests
        prompt = (
            f"Generate {count} multiple-choice active-recall quiz questions for a student studying '{subject}', topic '{topic}'. "
            "Return ONLY a valid JSON array (no markdown fences) where each item has: "
            '"question" (string), "options" (array of 4 strings), "answer_index" (0-3 integer), "explanation" (1 concise sentence).'
        )
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
        res = requests.post(
            url,
            json={"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0.5}},
            timeout=15,
        )
        res.raise_for_status()
        text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
        match = re.search(r"\[.*\]", text, re.DOTALL)
        if match:
            parsed = json.loads(match.group(0))
            if isinstance(parsed, list) and len(parsed) > 0:
                return {"source": "gemini", "questions": parsed[:count]}
    except Exception:
        pass

    return {"source": "offline", "questions": fallback_questions}

@app.get("/analytics")
def analytics():
    try:
        result: dict = {
            "scatter": [],
            "feature_importance": [],
            "peer_stats": {},
            "habit_averages": [],
            "cluster_distribution": [],
        }

        if not _df_historical.empty:
            # ── Scatter sample ─────────────────────────────────────────────
            sample = _df_historical.sample(min(300, len(_df_historical))).to_dict(orient="records")
            result["scatter"] = sample

            # ── Peer percentile stats ──────────────────────────────────────
            perf_col = _df_historical["predicted_performance"]
            result["peer_stats"] = {
                "mean":   round(float(perf_col.mean()), 2),
                "median": round(float(perf_col.median()), 2),
                "p25":    round(float(perf_col.quantile(0.25)), 2),
                "p75":    round(float(perf_col.quantile(0.75)), 2),
                "p90":    round(float(perf_col.quantile(0.90)), 2),
                "max":    round(float(perf_col.max()), 2),
                "min":    round(float(perf_col.min()), 2),
                "total":  int(len(perf_col)),
                "avg_attendance": round(float(_df_historical["attendance"].mean()), 2) if "attendance" in _df_historical.columns else 0.0,
                # distribution buckets for histogram
                "histogram": [
                    {"range": f"{lo}–{lo+10}", "count": int(((perf_col >= lo) & (perf_col < lo + 10)).sum())}
                    for lo in range(0, 100, 10)
                ],
            }

            habit_cols = [
                ("study_hours", "Study (h)"),
                ("sleep_hours", "Sleep (h)"),
                ("focus_level", "Focus (/10)"),
                ("stress_level", "Stress (/10)"),
                ("screen_time", "Screen (h)"),
                ("physical_activity", "Activity"),
            ]
            result["habit_averages"] = [
                {"habit": label, "average": round(float(_df_historical[col].mean()), 2)}
                for col, label in habit_cols
                if col in _df_historical.columns
            ]

            if "scaler" in _models and "clusters" in _models:
                feature_cols = ["study_hours", "sleep_hours", "focus_level", "stress_level", "screen_time", "physical_activity", "attendance", "previous_marks"]
                if all(c in _df_historical.columns for c in feature_cols):
                    scaled_all = _models["scaler"].transform(_df_historical[feature_cols])
                    cluster_ids = _models["clusters"].predict(scaled_all)
                    counts = pd.Series(cluster_ids).value_counts().sort_index()
                    result["cluster_distribution"] = [
                        {"cluster": f"Group {int(cid)}", "count": int(cnt)}
                        for cid, cnt in counts.items()
                    ]

        # ── Feature importances ────────────────────────────────────────────
        model = _models.get("model")
        if hasattr(model, "feature_importances_"):
            features    = ["Study", "Sleep", "Focus", "Stress", "Screen", "Activity", "Attendance", "Marks"]
            importances = model.feature_importances_.tolist()
            result["feature_importance"] = [
                {"feature": f, "importance": round(v, 4)} for f, v in zip(features, importances)
            ]
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/chat")
def chat(payload: ChatRequest):
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "YOUR_GEMINI_API_KEY_HERE" or api_key.strip() == "":
        return {"reply": offline_copilot_reply(payload.message, payload.context)}

    try:
        system_instruction = (
            "You are a helpful, encouraging AI Study Copilot for the Smart AI Study Planner. "
            "Your goal is to guide students on study techniques (like Pomodoro, Feynman, Active Recall), time management, "
            "stress reduction, sleep hygiene, and concept explanations. "
            "Be motivating, structured, and action-oriented. Use Markdown formatting (bolding, lists). "
            "Keep answers relatively concise (under 2-3 paragraphs) and highly practical."
        )

        context_str = ""
        if payload.context:
            c = payload.context
            context_str = (
                f"Student Profile Metrics:\n"
                f"- Name: {c.get('name', 'Student')}\n"
                f"- Predicted Performance Score: {c.get('score', 0):.1f}%\n"
            )
            if 'burnout' in c and c['burnout']:
                b = c['burnout']
                context_str += f"- Burnout Risk Level: {b.get('risk_label', 'Unknown')} (Score: {b.get('risk_score', 0):.1f}%)\n"
            context_str += (
                f"- Focus Level: {c.get('focus_level', 5)}/10\n"
                f"- Stress Level: {c.get('stress_level', 5)}/10\n"
                f"- Sleep Hours: {c.get('sleep_hours', 7)}h\n"
                f"- Screen Time: {c.get('screen_time', 3)}h\n"
            )
            if 'recommendations' in c and c['recommendations']:
                context_str += f"- Current Recommendations: {', '.join(c['recommendations'])}\n"
            context_str += "\n"

        contents = []
        for i, turn in enumerate(payload.history):
            role = "user" if turn.get("role") == "user" else "model"
            text = turn.get("text", "")
            if i == 0 and role == "user":
                text = f"{system_instruction}\n\n{context_str}User's initial question: {text}"
            contents.append({
                "role": role,
                "parts": [{"text": text}]
            })

        current_text = payload.message
        if not contents:
            current_text = f"{system_instruction}\n\n{context_str}User's question: {current_text}"

        contents.append({
            "role": "user",
            "parts": [{"text": current_text}]
        })

        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
        headers = {"Content-Type": "application/json"}
        req_body = {
            "contents": contents,
            "generationConfig": {
                "temperature": 0.7,
                "maxOutputTokens": 800
            }
        }

        import requests
        response = requests.post(url, json=req_body, headers=headers, timeout=15)
        response.raise_for_status()

        res_json = response.json()
        reply_text = ""
        if "candidates" in res_json and len(res_json["candidates"]) > 0:
            candidate = res_json["candidates"][0]
            if "content" in candidate and "parts" in candidate["content"] and len(candidate["content"]["parts"]) > 0:
                reply_text = candidate["content"]["parts"][0].get("text", "")

        if not reply_text:
            reply_text = "I received an empty response from the AI model. Please try again."

        return {"reply": reply_text}

    except Exception as e:
        return {"reply": f"⚠️ **Error calling Gemini API:**\n\n`{str(e)}`"}
