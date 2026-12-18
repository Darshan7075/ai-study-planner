import { useEffect, useState } from "react";
import Home from "./components/Home";
import AssessmentForm from "./components/AssessmentForm";
import Dashboard from "./components/Dashboard";
import StudyPlan from "./components/StudyPlan";
import Analytics from "./components/Analytics";
import PracticeQuiz from "./components/PracticeQuiz";
import Reports from "./components/Reports";
import ToastProvider from "./components/Toast";
import AiCopilot from "./components/AiCopilot";
import { healthCheck, getAssessments, saveAssessment, getGamification } from "./api/studyApi";

const TABS = [
  { id: "home",       label: "🏠 Home"          },
  { id: "assessment", label: "📝 Habit Check"   },
  { id: "dashboard",  label: "📊 Insights"      },
  { id: "planner",    label: "🗓️ Daily Plan"    },
  { id: "quiz",       label: "🧠 Recall Lab"    },
  { id: "analytics",  label: "📈 Cohort Data"   },
  { id: "reports",    label: "📄 PDF Summary"   },
];

const HISTORY_KEY = "study_planner_history_v3";

export default function App() {
  const [activeTab, setActiveTab] = useState("home");
  const [theme, setTheme]         = useState(() => localStorage.getItem("study_theme") || "dark");
  const [history, setHistory]     = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const [result, setResult]       = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return saved[0] || null;
    } catch {
      return null;
    }
  });
  const [apiStatus, setApiStatus]       = useState("checking");
  const [gamification, setGamification] = useState(null);
  const [tabKey, setTabKey]             = useState(0);

  // Sync theme attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("study_theme", theme);
  }, [theme]);

  // Load persisted assessments & gamification from SQLite
  useEffect(() => {
    getAssessments()
      .then((res) => {
        if (res?.assessments?.length) {
          setHistory(res.assessments);
          setResult((prev) => prev || res.assessments[0]);
          localStorage.setItem(HISTORY_KEY, JSON.stringify(res.assessments));
        }
      })
      .catch(() => {});
    getGamification()
      .then(setGamification)
      .catch(() => {});
  }, []);

  // Backend health check
  useEffect(() => {
    const check = async () => {
      try {
        await healthCheck();
        setApiStatus("online");
      } catch {
        setApiStatus("offline");
      }
    };
    check();
    const id = setInterval(check, 30_000);
    return () => clearInterval(id);
  }, []);

  const switchTab = (id) => {
    setActiveTab(id);
    setTabKey((k) => k + 1);
  };

  const handleResult = (data) => {
    setResult(data);
    setHistory((prev) => {
      const next = [data, ...prev].slice(0, 12);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    });
    saveAssessment(data).catch(() => {});
    setTimeout(() => switchTab("dashboard"), 300);
  };

  const statusLabel = {
    online:   "API Online",
    offline:  "API Offline",
    checking: "Connecting…",
  }[apiStatus];

  return (
    <>
      <ToastProvider />

      <div className="container">
        {/* ── Top SaaS Navigation ── */}
        <header className="topbar">
          <button type="button" className="brand-btn" onClick={() => switchTab("home")}>
            <div className="brand-logo">⚡</div>
            <div>
              <div className="brand-title">StudyPulse AI</div>
              <div className="brand-sub">Adaptive Study &amp; Burnout Coach</div>
            </div>
          </button>

          <nav className="nav-links" role="tablist">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`nav-pill ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => switchTab(tab.id)}
                role="tab"
                aria-selected={activeTab === tab.id}
              >
                {tab.label}
                {tab.id === "dashboard" && result && activeTab !== "dashboard" && (
                  <span className="tab-badge" />
                )}
              </button>
            ))}
          </nav>

          <div className="topbar-actions">
            <span className={`status-pill ${apiStatus}`}>
              <span className="status-dot" />
              {statusLabel}
            </span>
            <button
              type="button"
              className="theme-toggle"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              title="Toggle dark/light theme"
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
          </div>
        </header>

        {/* ── Active View ── */}
        <main key={tabKey} className="page-enter">
          {activeTab === "home" && (
            <Home onNavigate={switchTab} result={result} historyCount={history.length} />
          )}
          {activeTab === "assessment" && <AssessmentForm onResult={handleResult} />}
          {activeTab === "dashboard" && (
            <Dashboard
              result={result}
              history={history}
              gamification={gamification}
              onNavigate={switchTab}
            />
          )}
          {activeTab === "planner" && (
            <StudyPlan
              result={result}
              plan={result?.study_plan}
              onNavigate={switchTab}
              onLogActivity={setGamification}
            />
          )}
          {activeTab === "quiz" && (
            <PracticeQuiz result={result} onLogActivity={setGamification} />
          )}
          {activeTab === "analytics" && <Analytics result={result} />}
          {activeTab === "reports" && (
            <Reports result={result} onNavigate={switchTab} />
          )}
        </main>

        {/* ── Footer ── */}
        <footer className="footer no-print">
          StudyPulse AI · Adaptive Scheduling, Burnout Guard &amp; Active Recall
        </footer>
      </div>

      <AiCopilot context={result} />
    </>
  );
}
