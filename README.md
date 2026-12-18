# ⚡ StudyPulse AI — Adaptive Study & Burnout Coach

**StudyPulse AI** is a full-stack machine learning and study productivity platform built with **React + Vite**, **FastAPI**, **Scikit-Learn**, and **SQLite**. It forecasts student exam readiness, detects burnout risk early, builds exam-prioritized daily timetables, and provides an interactive Active Recall Lab and AI Study Coach.

---

## ✨ Key Features

- **🧭 Habit & Exam Check-In:** 8-metric evaluation (study hours, sleep, focus, stress, screen time, physical activity, attendance, previous marks) plus multi-subject **Exam Date** and **Confidence Level** (`weak` / `medium` / `strong`) inputs.
- **📊 Insights & Burnout Guard:**
  - **Random Forest Performance Predictor** (`96.4% R²` on `data.csv`) with Diamond / Gold / Silver / Bronze rank classification.
  - **Burnout Risk Classifier** (`Low Risk` / `Medium Risk` / `High Risk`) with class probabilities and recovery advice.
  - **Live What-If Habit Simulator** to preview how habit adjustments change predicted score and burnout risk.
  - **Gamification & Persistence:** SQLite-backed assessment history, **Daily Streak 🔥**, **XP & Levels**, **7-Day Focus Consistency** chart, and **Exam Countdowns**.
- **🗓️ Daily Plan & Focus Timer:**
  - Subject-aware, exam-prioritized daily timetable with custom task creation.
  - **Export `.ICS`** button for Google Calendar / Outlook import.
  - Built-in **Pomodoro Focus Timer (25m / 5m)** with audio chime, browser notifications, and automatic `+25 XP` logging.
  - Interactive **4-Week Smart Study Roadmap**.
- **🧠 Recall Lab:** AI-powered 5-question MCQ generator (`POST /quiz`) using **Gemini 2.5 Flash** with a built-in smart offline fallback bank.
- **📈 Cohort Data:** Interactive Recharts visualizations (Student Profile Radar, Study Hours vs. Performance scatter, Feature Importance, Dataset Habit Averages, and KMeans 3-cluster grouping).
- **📄 PDF Summary:** Print-ready **Personal Progress Brief** (`Print / Save as PDF`).
- **💬 24/7 AI Study Coach:** Context-aware floating assistant (`POST /chat`) powered by Gemini 2.5 Flash with offline coaching fallback.

---

## 🛠️ Tech Stack

- **Frontend:** React, Vite, Recharts, Axios, CSS Variables (Dark & Light themes)
- **Backend:** FastAPI, Uvicorn, Pydantic, Pandas, NumPy, Scikit-Learn, Joblib, SQLite (`sqlite3`)
- **AI Integration:** Google Gemini API (`gemini-2.5-flash`) with offline fallback

---

## 🚀 Quick Start (Local Development)

### 1. One-Click Startup (Windows PowerShell)
```powershell
.\start.ps1
```
*(Starts the FastAPI backend with Python 3.14 on `http://127.0.0.1:8000` and the Vite frontend on `http://localhost:5173`.)*

### 2. Manual Setup

**Backend:**
```powershell
cd backend
py -3.14 -m pip install -r requirements.txt
# Optional: create backend/.env and add GEMINI_API_KEY=your_key
py -3.14 -u -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**Frontend:**
```powershell
cd frontend
npm install
# Optional: set VITE_API_URL=http://localhost:8000
npm run dev
```

---

## 📡 API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Health check and loaded ML model status |
| `POST` | `/predict` | Predict performance score, KMeans cluster, rank, and 4-week plan |
| `POST` | `/burnout` | Predict burnout risk (`Low` / `Medium` / `High`), probabilities, and advice |
| `POST` | `/planner/generate` | Generate exam- & confidence-prioritized daily timetable blocks |
| `GET` | `/analytics` | Historical scatter sample, peer percentiles, feature importances, habit averages, and clusters |
| `GET` / `POST` | `/assessments` | List or save student assessments in SQLite (`study_planner.db`) |
| `GET` | `/gamification` | Fetch streak, XP, level, and 7-day focus activity |
| `POST` | `/logs` | Log completed Pomodoro or quiz sessions |
| `POST` | `/quiz` | Generate 5 active-recall MCQs via Gemini 2.5 Flash or offline fallback |
| `POST` | `/chat` | Context-aware AI Study Coach |
