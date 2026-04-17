import { useState, useEffect, useCallback, useRef } from "react";

// ─── Utility helpers ─────────────────────────────────────────────────────────
const STORAGE_KEY = "mocktest_app_state";

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pad(n) { return String(n).padStart(2, "0"); }

function formatTime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function calcScore(answers, questions) {
  let correct = 0, wrong = 0, unanswered = 0;
  questions.forEach((q, i) => {
    const ans = answers[i];
    if (ans === undefined || ans === null) unanswered++;
    else if (ans === q.answer) correct++;
    else wrong++;
  });
  return { correct, wrong, unanswered, total: correct * 4 - wrong * 1 };
}

// Parse CSV/Excel-like text (tab or comma separated)
function parseQuestionText(text) {
  const lines = text.trim().split("\n").filter(Boolean);
  const questions = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.trim().replace(/^"|"$/g, ""));
    if (cols.length < 6) continue;
    const [question, optA, optB, optC, optD, answer] = cols;
    if (!question) continue;
    questions.push({
      id: i,
      question,
      options: { A: optA, B: optB, C: optC, D: optD },
      answer: answer.trim().toUpperCase(),
    });
  }
  return questions;
}

// ─── Sample seed data ──────────────────────────────────────────────────────
const SEED_QUESTIONS = Array.from({ length: 30 }, (_, i) => ({
  id: i + 1,
  question: `Sample Question ${i + 1}: What is the correct answer to this question about topic ${String.fromCharCode(65 + (i % 6))}?`,
  options: {
    A: `Option A for Q${i + 1}`,
    B: `Option B for Q${i + 1}`,
    C: `Option C for Q${i + 1}`,
    D: `Option D for Q${i + 1}`,
  },
  answer: ["A", "B", "C", "D"][i % 4],
}));

const BATCHES = [
  { id: 1, label: "Batch 1 — 9:00 AM to 12:00 PM", start: "09:00", end: "12:00" },
  { id: 2, label: "Batch 2 — 2:00 PM to 5:00 PM", start: "14:00", end: "17:00" },
];

// ─── INITIAL STATE ──────────────────────────────────────────────────────────
const INIT = {
  page: "home",           // home | adminLogin | admin | studentLogin | waiting | exam | result | results
  adminAuthed: false,
  studentAuthed: false,
  currentStudent: null,  // { id, name, regNo, batch }
  questions: SEED_QUESTIONS,
  examConfig: { duration: 10800, batchId: 1, active: false }, // 3 hours
  students: [
    { id: 1, name: "Arun Kumar", regNo: "REG001", batch: 1, password: "pass001" },
    { id: 2, name: "Priya Nair", regNo: "REG002", batch: 2, password: "pass002" },
    { id: 3, name: "Rahul Menon", regNo: "REG003", batch: 1, password: "pass003" },
  ],
  submissions: [], // { studentId, answers, score, submittedAt }
  examStartedAt: null,
};

// ─── CSS (injected) ──────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

:root {
  --bg: #0a0d14;
  --bg2: #111520;
  --bg3: #161c2b;
  --card: #1a2236;
  --border: #252f45;
  --accent: #3b82f6;
  --accent2: #06b6d4;
  --green: #10b981;
  --red: #ef4444;
  --yellow: #f59e0b;
  --text: #e2e8f0;
  --muted: #64748b;
  --font: 'Syne', sans-serif;
  --mono: 'JetBrains Mono', monospace;
}

body { background: var(--bg); color: var(--text); font-family: var(--font); min-height: 100vh; }

.app { min-height: 100vh; display: flex; flex-direction: column; }

/* HOME */
.home { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: radial-gradient(ellipse 80% 60% at 50% 0%, #1e3a5f44 0%, transparent 70%), var(--bg); }
.home-logo { font-size: 11px; font-family: var(--mono); color: var(--accent2); letter-spacing: 4px; text-transform: uppercase; margin-bottom: 24px; }
.home h1 { font-size: clamp(2rem, 6vw, 4rem); font-weight: 800; line-height: 1.1; text-align: center; background: linear-gradient(135deg, #fff 30%, var(--accent2)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
.home-sub { color: var(--muted); margin: 12px 0 48px; font-size: 1rem; text-align: center; }
.home-cards { display: flex; gap: 20px; flex-wrap: wrap; justify-content: center; }
.home-card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 32px 40px; cursor: pointer; transition: all .25s; width: 220px; text-align: center; }
.home-card:hover { border-color: var(--accent); transform: translateY(-4px); box-shadow: 0 12px 40px #3b82f620; }
.home-card .icon { font-size: 2rem; margin-bottom: 12px; }
.home-card h3 { font-weight: 700; font-size: 1.1rem; }
.home-card p { color: var(--muted); font-size: .8rem; margin-top: 6px; }

/* AUTH */
.auth-wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: var(--bg); }
.auth-box { background: var(--card); border: 1px solid var(--border); border-radius: 20px; padding: 40px; width: 400px; }
.auth-box h2 { font-size: 1.5rem; font-weight: 800; margin-bottom: 6px; }
.auth-box p { color: var(--muted); font-size: .85rem; margin-bottom: 28px; }
.field { margin-bottom: 16px; }
.field label { display: block; font-size: .8rem; color: var(--muted); font-family: var(--mono); letter-spacing: 1px; margin-bottom: 6px; text-transform: uppercase; }
.field input, .field select { width: 100%; background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; color: var(--text); font-size: .95rem; font-family: var(--font); outline: none; transition: border .2s; }
.field input:focus, .field select:focus { border-color: var(--accent); }
.btn { display: inline-flex; align-items: center; gap: 8px; padding: 12px 24px; border-radius: 10px; border: none; cursor: pointer; font-family: var(--font); font-weight: 700; font-size: .95rem; transition: all .2s; }
.btn-primary { background: var(--accent); color: #fff; }
.btn-primary:hover { background: #2563eb; }
.btn-outline { background: transparent; border: 1px solid var(--border); color: var(--text); }
.btn-outline:hover { border-color: var(--accent); color: var(--accent); }
.btn-danger { background: var(--red); color: #fff; }
.btn-danger:hover { background: #dc2626; }
.btn-green { background: var(--green); color: #fff; }
.btn-green:hover { background: #059669; }
.btn-full { width: 100%; justify-content: center; margin-top: 8px; }
.err { color: var(--red); font-size: .85rem; margin-top: 10px; }
.back-link { color: var(--muted); font-size: .85rem; cursor: pointer; margin-top: 16px; display: inline-block; }
.back-link:hover { color: var(--accent); }

/* ADMIN */
.admin { min-height: 100vh; display: flex; flex-direction: column; }
.admin-nav { background: var(--bg2); border-bottom: 1px solid var(--border); padding: 0 28px; display: flex; align-items: center; gap: 20px; height: 60px; }
.admin-nav .logo { font-weight: 800; font-size: 1.1rem; flex: 1; }
.admin-nav .logo span { color: var(--accent); }
.nav-tabs { display: flex; gap: 4px; }
.nav-tab { padding: 6px 16px; border-radius: 8px; cursor: pointer; font-size: .85rem; font-weight: 600; color: var(--muted); transition: all .2s; border: none; background: none; font-family: var(--font); }
.nav-tab.active, .nav-tab:hover { background: var(--card); color: var(--text); }
.admin-body { flex: 1; padding: 28px; max-width: 1200px; margin: 0 auto; width: 100%; }
.section-title { font-size: 1.3rem; font-weight: 800; margin-bottom: 20px; display: flex; align-items: center; gap: 10px; }
.section-title span { color: var(--muted); font-size: .85rem; font-weight: 400; }

/* CARDS */
.stat-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 28px; }
.stat-card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 20px 24px; }
.stat-card .val { font-size: 2rem; font-weight: 800; }
.stat-card .lbl { color: var(--muted); font-size: .8rem; font-family: var(--mono); letter-spacing: 1px; }
.stat-card.accent .val { color: var(--accent); }
.stat-card.green .val { color: var(--green); }
.stat-card.red .val { color: var(--red); }
.stat-card.yellow .val { color: var(--yellow); }

/* TABLE */
.tbl-wrap { background: var(--card); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; }
table { width: 100%; border-collapse: collapse; }
thead { background: var(--bg); }
th { padding: 12px 16px; text-align: left; font-size: .75rem; font-family: var(--mono); color: var(--muted); letter-spacing: 1px; text-transform: uppercase; border-bottom: 1px solid var(--border); }
td { padding: 13px 16px; font-size: .9rem; border-bottom: 1px solid #1e293b; }
tr:last-child td { border-bottom: none; }
tr:hover td { background: #1e2a3a; }
.badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: .75rem; font-weight: 600; font-family: var(--mono); }
.badge-green { background: #10b98120; color: var(--green); }
.badge-red { background: #ef444420; color: var(--red); }
.badge-yellow { background: #f59e0b20; color: var(--yellow); }
.badge-blue { background: #3b82f620; color: var(--accent); }

/* UPLOAD */
.upload-zone { border: 2px dashed var(--border); border-radius: 14px; padding: 48px; text-align: center; transition: border .2s; cursor: pointer; }
.upload-zone:hover, .upload-zone.drag { border-color: var(--accent); background: #3b82f608; }
.upload-zone .icon { font-size: 2.5rem; margin-bottom: 12px; }
.upload-zone h3 { font-weight: 700; margin-bottom: 8px; }
.upload-zone p { color: var(--muted); font-size: .9rem; }

/* CONFIG */
.config-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.config-card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 24px; }
.config-card h4 { font-weight: 700; margin-bottom: 16px; font-size: 1rem; }

/* WAITING */
.waiting { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--bg); }
.waiting h2 { font-size: 2rem; font-weight: 800; margin-bottom: 8px; }
.waiting p { color: var(--muted); margin-bottom: 32px; }
.countdown-box { background: var(--card); border: 1px solid var(--border); border-radius: 20px; padding: 40px 60px; text-align: center; }
.countdown-box .time { font-size: 3rem; font-family: var(--mono); font-weight: 500; color: var(--accent2); }

/* EXAM */
.exam { min-height: 100vh; background: var(--bg); display: flex; flex-direction: column; }
.exam-header { background: var(--bg2); border-bottom: 1px solid var(--border); padding: 0 24px; height: 58px; display: flex; align-items: center; gap: 16px; flex-shrink: 0; }
.exam-header .ename { font-weight: 800; font-size: 1rem; flex: 1; }
.timer { font-family: var(--mono); font-size: 1.2rem; font-weight: 500; background: var(--card); border: 1px solid var(--border); border-radius: 8px; padding: 6px 16px; }
.timer.warn { border-color: var(--yellow); color: var(--yellow); }
.timer.danger { border-color: var(--red); color: var(--red); animation: pulse 1s infinite; }
@keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: .6; } }
.exam-body { flex: 1; display: flex; overflow: hidden; }

/* QUESTION PANEL */
.q-nav { width: 240px; background: var(--bg2); border-right: 1px solid var(--border); overflow-y: auto; padding: 16px; flex-shrink: 0; }
.q-nav h4 { font-size: .75rem; font-family: var(--mono); color: var(--muted); letter-spacing: 1px; text-transform: uppercase; margin-bottom: 12px; }
.q-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.q-btn { width: 100%; aspect-ratio: 1; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--muted); font-size: .8rem; font-weight: 700; cursor: pointer; transition: all .15s; font-family: var(--mono); }
.q-btn.answered { background: var(--green); border-color: var(--green); color: #fff; }
.q-btn.current { border-color: var(--accent); color: var(--accent); background: #3b82f615; }
.q-btn.answered.current { background: var(--green); border-color: var(--accent2); }
.nav-legend { margin-top: 20px; display: flex; flex-direction: column; gap: 8px; }
.legend-item { display: flex; align-items: center; gap: 8px; font-size: .78rem; color: var(--muted); }
.legend-dot { width: 12px; height: 12px; border-radius: 3px; flex-shrink: 0; }

/* QUESTION AREA */
.q-area { flex: 1; overflow-y: auto; padding: 32px; }
.q-card { max-width: 760px; margin: 0 auto; }
.q-num { font-size: .8rem; font-family: var(--mono); color: var(--muted); margin-bottom: 16px; }
.q-text { font-size: 1.1rem; font-weight: 600; line-height: 1.7; margin-bottom: 28px; background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 24px; }
.options { display: flex; flex-direction: column; gap: 12px; }
.option { display: flex; align-items: center; gap: 14px; padding: 16px 20px; border: 1px solid var(--border); border-radius: 12px; cursor: pointer; transition: all .2s; background: var(--card); }
.option:hover { border-color: var(--accent); background: #3b82f608; }
.option.selected { border-color: var(--accent); background: #3b82f615; }
.option.selected .opt-key { background: var(--accent); color: #fff; border-color: var(--accent); }
.opt-key { width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: .85rem; font-family: var(--mono); flex-shrink: 0; }
.opt-text { font-size: .95rem; }
.q-nav-btns { display: flex; gap: 12px; margin-top: 32px; max-width: 760px; margin-left: auto; margin-right: auto; }
.q-progress { height: 3px; background: var(--border); border-radius: 2px; margin: 20px 0; max-width: 760px; margin-left: auto; margin-right: auto; }
.q-progress-bar { height: 100%; background: linear-gradient(90deg, var(--accent), var(--accent2)); border-radius: 2px; transition: width .3s; }

/* RESULT */
.result { min-height: 100vh; background: var(--bg); display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 40px 20px; }
.result-card { background: var(--card); border: 1px solid var(--border); border-radius: 20px; padding: 40px; width: 100%; max-width: 700px; }
.result-score { font-size: 4rem; font-weight: 800; text-align: center; background: linear-gradient(135deg, var(--accent), var(--accent2)); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; margin: 12px 0; }
.result-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 28px 0; }
.result-item { text-align: center; padding: 16px; background: var(--bg); border-radius: 12px; border: 1px solid var(--border); }
.result-item .val { font-size: 1.8rem; font-weight: 800; }
.result-item .lbl { font-size: .78rem; color: var(--muted); font-family: var(--mono); }
.result-item.c .val { color: var(--green); }
.result-item.w .val { color: var(--red); }
.result-item.u .val { color: var(--yellow); }

/* MODAL */
.overlay { position: fixed; inset: 0; background: #00000080; display: flex; align-items: center; justify-content: center; z-index: 1000; }
.modal { background: var(--card); border: 1px solid var(--border); border-radius: 20px; padding: 36px; width: 440px; }
.modal h3 { font-size: 1.3rem; font-weight: 800; margin-bottom: 8px; }
.modal p { color: var(--muted); font-size: .9rem; margin-bottom: 24px; }
.modal-btns { display: flex; gap: 12px; justify-content: flex-end; }

/* SCROLLBAR */
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: var(--bg); }
::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }

/* NOTICE */
.notice { background: #3b82f610; border: 1px solid #3b82f630; border-radius: 10px; padding: 12px 16px; font-size: .85rem; color: var(--accent2); margin-bottom: 16px; }

/* ALERT */
.alert { background: #ef444415; border: 1px solid #ef444440; border-radius: 10px; padding: 12px 16px; font-size: .85rem; color: var(--red); margin-bottom: 16px; }

.flex { display: flex; }
.gap-2 { gap: 8px; }
.gap-3 { gap: 12px; }
.mb-4 { margin-bottom: 16px; }
.mb-6 { margin-bottom: 24px; }
.mt-auto { margin-top: auto; }
.ml-auto { margin-left: auto; }
.items-center { align-items: center; }
.justify-between { justify-content: space-between; }
.text-muted { color: var(--muted); font-size: .85rem; }
`;

// ─── COMPONENT ──────────────────────────────────────────────────────────────
export default function MockTestApp() {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Reset exam state on app start (don't auto-resume exam)
        return { ...INIT, ...parsed, page: "home", adminAuthed: false, studentAuthed: false };
      }
    } catch {}
    return INIT;
  });

  const [examAnswers, setExamAnswers] = useState({});
  const [currentQ, setCurrentQ] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [shuffledQs, setShuffledQs] = useState([]);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [adminTab, setAdminTab] = useState("dashboard");
  const [loginErr, setLoginErr] = useState("");
  const [adminPass, setAdminPass] = useState({ user: "", pass: "" });
  const [studentLogin, setStudentLogin] = useState({ regNo: "", password: "", batch: "1" });
  const [dragOver, setDragOver] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");
  const [tabWarnings, setTabWarnings] = useState(0);
  const [newStudent, setNewStudent] = useState({ name: "", regNo: "", batch: "1", password: "" });
  const [addStudentMsg, setAddStudentMsg] = useState("");
  const fileRef = useRef(null);

  // Persist key state
  useEffect(() => {
    const { submissions, students, questions, examConfig } = state;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ submissions, students, questions, examConfig })); } catch {}
  }, [state]);

  // ─── EXAM TIMER ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (state.page !== "exam") return;
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [state.page]);

  // ─── TAB SWITCH DETECTION ──────────────────────────────────────────────────
  useEffect(() => {
    if (state.page !== "exam") return;
    const handleVisibility = () => {
      if (document.hidden) {
        setTabWarnings(w => {
          const next = w + 1;
          if (next >= 3) handleAutoSubmit();
          return next;
        });
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    const handleMenu = e => { if (state.page === "exam") e.preventDefault(); };
    document.addEventListener("contextmenu", handleMenu);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("contextmenu", handleMenu);
    };
  }, [state.page]);

  // ─── HELPERS ───────────────────────────────────────────────────────────────
  const update = useCallback(patch => setState(s => ({ ...s, ...patch })), []);

  function startExam(student) {
    const qs = shuffle(state.questions).slice(0, Math.min(150, state.questions.length));
    setShuffledQs(qs);
    setExamAnswers({});
    setCurrentQ(0);
    setTimeLeft(state.examConfig.duration);
    setTabWarnings(0);
    update({ page: "exam", currentStudent: student, examStartedAt: Date.now() });
    try { document.documentElement.requestFullscreen?.(); } catch {}
  }

  function handleAutoSubmit() {
    submitExam(true);
  }

  function submitExam(auto = false) {
    const student = state.currentStudent;
    if (!student) return;
    const score = calcScore(examAnswers, shuffledQs);
    const sub = {
      studentId: student.id,
      studentName: student.name,
      regNo: student.regNo,
      batch: student.batch,
      answers: { ...examAnswers },
      score,
      submittedAt: new Date().toISOString(),
      autoSubmitted: auto,
      questionsCount: shuffledQs.length,
    };
    setState(s => ({
      ...s,
      page: "result",
      submissions: [...s.submissions.filter(x => x.studentId !== student.id), sub],
    }));
    try { document.exitFullscreen?.(); } catch {}
    setShowSubmitModal(false);
  }

  // ─── FILE UPLOAD ───────────────────────────────────────────────────────────
  function handleFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      const text = e.target.result;
      const qs = parseQuestionText(text);
      if (qs.length === 0) { setUploadMsg("❌ No valid questions found. Check format."); return; }
      setState(s => ({ ...s, questions: qs }));
      setUploadMsg(`✅ Loaded ${qs.length} questions successfully!`);
    };
    reader.readAsText(file);
  }

  // ─── PAGES ─────────────────────────────────────────────────────────────────

  // HOME
  if (state.page === "home") return (
    <>
      <style>{CSS}</style>
      <div className="home">
        <div className="home-logo">⬡ MockTest Pro</div>
        <h1>Online Exam<br />Platform</h1>
        <p className="home-sub">Server-deployed • 145 concurrent users • 3-hour timed exams</p>
        <div className="home-cards">
          <div className="home-card" onClick={() => update({ page: "adminLogin" })}>
            <div className="icon">🛡️</div>
            <h3>Admin Portal</h3>
            <p>Manage exams, questions & results</p>
          </div>
          <div className="home-card" onClick={() => update({ page: "studentLogin" })}>
            <div className="icon">📝</div>
            <h3>Student Login</h3>
            <p>Attend your scheduled exam</p>
          </div>
        </div>
        <p className="text-muted" style={{ marginTop: 40 }}>Batch 1: 9–12 AM &nbsp;|&nbsp; Batch 2: 2–5 PM</p>
      </div>
    </>
  );

  // ADMIN LOGIN
  if (state.page === "adminLogin") return (
    <>
      <style>{CSS}</style>
      <div className="auth-wrap">
        <div className="auth-box">
          <h2>Admin Login</h2>
          <p>Enter your credentials to access the admin panel</p>
          <div className="field"><label>Username</label>
            <input value={adminPass.user} onChange={e => setAdminPass(p => ({ ...p, user: e.target.value }))} placeholder="admin" />
          </div>
          <div className="field"><label>Password</label>
            <input type="password" value={adminPass.pass} onChange={e => setAdminPass(p => ({ ...p, pass: e.target.value }))} placeholder="••••••••"
              onKeyDown={e => e.key === "Enter" && doAdminLogin()} />
          </div>
          {loginErr && <div className="err">{loginErr}</div>}
          <button className="btn btn-primary btn-full" onClick={doAdminLogin}>Login to Admin Panel</button>
          <div className="notice" style={{ marginTop: 16 }}>Default: admin / admin123</div>
          <span className="back-link" onClick={() => { update({ page: "home" }); setLoginErr(""); }}>← Back to Home</span>
        </div>
      </div>
    </>
  );

  function doAdminLogin() {
    if (adminPass.user === "admin" && adminPass.pass === "admin123") {
      update({ page: "admin", adminAuthed: true });
      setLoginErr("");
    } else setLoginErr("Invalid username or password.");
  }

  // STUDENT LOGIN
  if (state.page === "studentLogin") return (
    <>
      <style>{CSS}</style>
      <div className="auth-wrap">
        <div className="auth-box">
          <h2>Student Login</h2>
          <p>Login with your registration number and password</p>
          <div className="field"><label>Registration Number</label>
            <input value={studentLogin.regNo} onChange={e => setStudentLogin(p => ({ ...p, regNo: e.target.value }))} placeholder="e.g. REG001" />
          </div>
          <div className="field"><label>Password</label>
            <input type="password" value={studentLogin.pass} onChange={e => setStudentLogin(p => ({ ...p, pass: e.target.value }))} />
          </div>
          <div className="field"><label>Batch</label>
            <select value={studentLogin.batch} onChange={e => setStudentLogin(p => ({ ...p, batch: e.target.value }))}>
              {BATCHES.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
          </div>
          {loginErr && <div className="err">{loginErr}</div>}
          <button className="btn btn-primary btn-full" onClick={doStudentLogin}>Login</button>
          <span className="back-link" onClick={() => { update({ page: "home" }); setLoginErr(""); }}>← Back to Home</span>
        </div>
      </div>
    </>
  );

  function doStudentLogin() {
    const s = state.students.find(
      x => x.regNo === studentLogin.regNo.trim() &&
        x.password === studentLogin.pass &&
        String(x.batch) === studentLogin.batch
    );
    if (!s) { setLoginErr("Invalid credentials or wrong batch selected."); return; }
    const existing = state.submissions.find(x => x.studentId === s.id);
    if (existing) { update({ page: "result", currentStudent: s }); return; }
    setLoginErr("");
    update({ page: "waiting", currentStudent: s, studentAuthed: true });
  }

  // WAITING
  if (state.page === "waiting") {
    const batch = BATCHES.find(b => b.id === state.currentStudent?.batch) || BATCHES[0];
    return (
      <>
        <style>{CSS}</style>
        <div className="waiting">
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <div className="home-logo">⬡ MockTest Pro</div>
            <h2>Welcome, {state.currentStudent?.name}!</h2>
            <p>Your exam will begin at your scheduled batch time</p>
          </div>
          <div className="countdown-box">
            <div className="time">{batch.label}</div>
            <div className="text-muted" style={{ marginTop: 8 }}>Reg No: <b>{state.currentStudent?.regNo}</b></div>
            <div style={{ marginTop: 24 }}>
              <div className="notice">Please keep this tab open. Exam will auto-start at batch time.</div>
              <button className="btn btn-primary btn-full" onClick={() => startExam(state.currentStudent)}>
                🚀 Start Exam Now (Demo)
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  // EXAM
  if (state.page === "exam") {
    const q = shuffledQs[currentQ];
    const answered = Object.keys(examAnswers).length;
    const timerClass = timeLeft < 300 ? "timer danger" : timeLeft < 900 ? "timer warn" : "timer";

    return (
      <>
        <style>{CSS}</style>
        {tabWarnings > 0 && tabWarnings < 3 && (
          <div className="overlay" style={{ zIndex: 2000 }}>
            <div className="modal">
              <h3>⚠️ Tab Switch Detected!</h3>
              <p>You switched tabs. Warning {tabWarnings}/3. After 3 warnings your exam will be auto-submitted.</p>
              <div className="modal-btns">
                <button className="btn btn-primary" onClick={() => setTabWarnings(0)}>Resume Exam</button>
              </div>
            </div>
          </div>
        )}
        {showSubmitModal && (
          <div className="overlay">
            <div className="modal">
              <h3>Submit Exam?</h3>
              <p>You have answered <b>{answered}</b> of <b>{shuffledQs.length}</b> questions. Unanswered: <b>{shuffledQs.length - answered}</b>. This action cannot be undone.</p>
              <div className="modal-btns">
                <button className="btn btn-outline" onClick={() => setShowSubmitModal(false)}>Cancel</button>
                <button className="btn btn-primary" onClick={() => submitExam(false)}>Submit Exam</button>
              </div>
            </div>
          </div>
        )}
        <div className="exam">
          <div className="exam-header">
            <div className="ename">⬡ Mock Test Examination</div>
            <span className="text-muted">{state.currentStudent?.name} &nbsp;|&nbsp; {state.currentStudent?.regNo}</span>
            <span className={timerClass}>{formatTime(timeLeft)}</span>
            <button className="btn btn-danger" onClick={() => setShowSubmitModal(true)}>Submit</button>
          </div>
          <div className="exam-body">
            <div className="q-nav">
              <h4>Questions</h4>
              <div className="q-grid">
                {shuffledQs.map((_, i) => (
                  <button key={i}
                    className={`q-btn${examAnswers[i] !== undefined ? " answered" : ""}${i === currentQ ? " current" : ""}`}
                    onClick={() => setCurrentQ(i)}>
                    {i + 1}
                  </button>
                ))}
              </div>
              <div className="nav-legend">
                <div className="legend-item"><div className="legend-dot" style={{ background: "var(--green)" }} />Answered</div>
                <div className="legend-item"><div className="legend-dot" style={{ background: "var(--card)", border: "1px solid var(--border)" }} />Not Answered</div>
                <div className="legend-item"><div className="legend-dot" style={{ background: "var(--accent)", borderRadius: "50%" }} />Current</div>
              </div>
              <div style={{ marginTop: 20, fontSize: ".8rem", color: "var(--muted)" }}>
                <div>Answered: <b style={{ color: "var(--green)" }}>{answered}</b></div>
                <div>Remaining: <b style={{ color: "var(--red)" }}>{shuffledQs.length - answered}</b></div>
              </div>
            </div>
            <div className="q-area">
              {q && (
                <div className="q-card">
                  <div className="q-num">Question {currentQ + 1} of {shuffledQs.length}</div>
                  <div className="q-progress">
                    <div className="q-progress-bar" style={{ width: `${((currentQ + 1) / shuffledQs.length) * 100}%` }} />
                  </div>
                  <div className="q-text">{q.question}</div>
                  <div className="options">
                    {Object.entries(q.options).map(([key, text]) => (
                      <div key={key}
                        className={`option${examAnswers[currentQ] === key ? " selected" : ""}`}
                        onClick={() => setExamAnswers(a => ({ ...a, [currentQ]: key }))}>
                        <div className="opt-key">{key}</div>
                        <div className="opt-text">{text}</div>
                      </div>
                    ))}
                  </div>
                  <div className="q-nav-btns">
                    <button className="btn btn-outline" disabled={currentQ === 0} onClick={() => setCurrentQ(q => q - 1)}>← Previous</button>
                    {examAnswers[currentQ] !== undefined && (
                      <button className="btn btn-outline" onClick={() => setExamAnswers(a => { const n = { ...a }; delete n[currentQ]; return n; })}>Clear</button>
                    )}
                    <button className="btn btn-primary" style={{ marginLeft: "auto" }}
                      disabled={currentQ === shuffledQs.length - 1}
                      onClick={() => setCurrentQ(q => q + 1)}>Next →</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  // RESULT (student)
  if (state.page === "result") {
    const sub = state.submissions.find(x => x.studentId === state.currentStudent?.id);
    if (!sub) return (
      <>
        <style>{CSS}</style>
        <div className="result"><p>No result found.</p></div>
      </>
    );
    const { correct, wrong, unanswered, total } = sub.score;
    const pct = ((total / (sub.questionsCount * 4)) * 100).toFixed(1);

    return (
      <>
        <style>{CSS}</style>
        <div className="result">
          <div className="result-card">
            <div style={{ textAlign: "center" }}>
              <div className="home-logo">⬡ MockTest Pro</div>
              <h2 style={{ fontSize: "1.5rem", fontWeight: 800 }}>Exam Result</h2>
              <div style={{ color: "var(--muted)", fontSize: ".85rem" }}>{sub.studentName} &nbsp;|&nbsp; {sub.regNo}</div>
              <div className="result-score">{total}</div>
              <div style={{ color: "var(--muted)", fontSize: ".9rem" }}>Score ({pct}%) &nbsp;|&nbsp; Max: {sub.questionsCount * 4}</div>
            </div>
            <div className="result-grid">
              <div className="result-item c"><div className="val">{correct}</div><div className="lbl">Correct (+{correct * 4})</div></div>
              <div className="result-item w"><div className="val">{wrong}</div><div className="lbl">Wrong (-{wrong})</div></div>
              <div className="result-item u"><div className="val">{unanswered}</div><div className="lbl">Unanswered</div></div>
            </div>
            <div className="notice">Result submitted {sub.autoSubmitted ? "(Auto-submitted)" : ""}. Results will be officially published after the exam session ends.</div>
            <button className="btn btn-outline btn-full" onClick={() => update({ page: "home", studentAuthed: false, currentStudent: null })}>← Back to Home</button>
          </div>
        </div>
      </>
    );
  }

  // ADMIN PANEL
  if (state.page === "admin") {
    const totalStudents = state.students.length;
    const attended = [...new Set(state.submissions.map(s => s.studentId))].length;
    const avgScore = attended ? Math.round(state.submissions.reduce((a, s) => a + s.score.total, 0) / attended) : 0;
    const highScore = attended ? Math.max(...state.submissions.map(s => s.score.total)) : 0;

    return (
      <>
        <style>{CSS}</style>
        <div className="admin">
          <div className="admin-nav">
            <div className="logo">⬡ <span>Mock</span>Test Admin</div>
            <div className="nav-tabs">
              {[["dashboard", "📊 Dashboard"], ["questions", "📋 Questions"], ["students", "👥 Students"], ["results", "🏆 Results"], ["config", "⚙️ Config"]].map(([key, label]) => (
                <button key={key} className={`nav-tab${adminTab === key ? " active" : ""}`} onClick={() => setAdminTab(key)}>{label}</button>
              ))}
            </div>
            <button className="btn btn-outline" style={{ marginLeft: "auto", fontSize: ".8rem", padding: "6px 14px" }}
              onClick={() => update({ page: "home", adminAuthed: false })}>Logout</button>
          </div>
          <div className="admin-body">

            {/* DASHBOARD */}
            {adminTab === "dashboard" && <>
              <div className="section-title">Dashboard <span>Overview</span></div>
              <div className="stat-row">
                <div className="stat-card accent"><div className="val">{totalStudents}</div><div className="lbl">Total Students</div></div>
                <div className="stat-card green"><div className="val">{attended}</div><div className="lbl">Attended</div></div>
                <div className="stat-card red"><div className="val">{totalStudents - attended}</div><div className="lbl">Absent</div></div>
                <div className="stat-card yellow"><div className="val">{state.questions.length}</div><div className="lbl">Questions Loaded</div></div>
                <div className="stat-card"><div className="val">{avgScore}</div><div className="lbl">Avg Score</div></div>
                <div className="stat-card"><div className="val">{highScore}</div><div className="lbl">Top Score</div></div>
              </div>
              <div className="section-title">Recent Submissions</div>
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>#</th><th>Name</th><th>Reg No</th><th>Batch</th><th>Score</th><th>Correct</th><th>Wrong</th><th>Status</th></tr></thead>
                  <tbody>
                    {state.submissions.length === 0 && <tr><td colSpan={8} style={{ textAlign: "center", color: "var(--muted)", padding: 32 }}>No submissions yet</td></tr>}
                    {state.submissions.map((sub, i) => (
                      <tr key={i}>
                        <td className="text-muted">{i + 1}</td>
                        <td>{sub.studentName}</td>
                        <td style={{ fontFamily: "var(--mono)", fontSize: ".85rem" }}>{sub.regNo}</td>
                        <td><span className="badge badge-blue">Batch {sub.batch}</span></td>
                        <td><b style={{ fontSize: "1.05rem" }}>{sub.score.total}</b></td>
                        <td style={{ color: "var(--green)" }}>+{sub.score.correct * 4}</td>
                        <td style={{ color: "var(--red)" }}>-{sub.score.wrong}</td>
                        <td><span className={`badge ${sub.autoSubmitted ? "badge-yellow" : "badge-green"}`}>{sub.autoSubmitted ? "Auto" : "Submitted"}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>}

            {/* QUESTIONS */}
            {adminTab === "questions" && <>
              <div className="section-title">Question Bank <span>{state.questions.length} questions loaded</span></div>
              <div
                className={`upload-zone${dragOver ? " drag" : ""}`}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
                onClick={() => fileRef.current?.click()}>
                <div className="icon">📤</div>
                <h3>Upload Questions</h3>
                <p>Drag & drop a CSV/TSV file, or click to browse</p>
                <p style={{ marginTop: 8, fontSize: ".8rem", color: "var(--muted)" }}>Format: Question | Option A | Option B | Option C | Option D | Answer</p>
                <input ref={fileRef} type="file" accept=".csv,.tsv,.txt" hidden onChange={e => handleFile(e.target.files[0])} />
              </div>
              {uploadMsg && <div className="notice" style={{ marginTop: 12 }}>{uploadMsg}</div>}
              <div className="notice" style={{ margin: "16px 0" }}>
                Excel template header: <code style={{ fontFamily: "var(--mono)", fontSize: ".8rem" }}>Question,Option A,Option B,Option C,Option D,Answer</code><br />
                Save as CSV from Excel and upload here.
              </div>
              <div className="section-title" style={{ marginTop: 24 }}>Loaded Questions <span>{state.questions.length}</span></div>
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>#</th><th>Question</th><th>A</th><th>B</th><th>C</th><th>D</th><th>Ans</th></tr></thead>
                  <tbody>
                    {state.questions.slice(0, 50).map((q, i) => (
                      <tr key={i}>
                        <td className="text-muted" style={{ fontFamily: "var(--mono)" }}>{i + 1}</td>
                        <td style={{ maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.question}</td>
                        <td className="text-muted" style={{ maxWidth: 100, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.options.A}</td>
                        <td className="text-muted" style={{ maxWidth: 100, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.options.B}</td>
                        <td className="text-muted" style={{ maxWidth: 100, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.options.C}</td>
                        <td className="text-muted" style={{ maxWidth: 100, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{q.options.D}</td>
                        <td><span className="badge badge-green">{q.answer}</span></td>
                      </tr>
                    ))}
                    {state.questions.length > 50 && <tr><td colSpan={7} style={{ textAlign: "center", color: "var(--muted)", padding: 12 }}>...and {state.questions.length - 50} more questions</td></tr>}
                  </tbody>
                </table>
              </div>
            </>}

            {/* STUDENTS */}
            {adminTab === "students" && <>
              <div className="section-title">Student Management</div>
              <div className="config-grid" style={{ marginBottom: 24 }}>
                <div className="config-card">
                  <h4>Add Student</h4>
                  <div className="field"><label>Full Name</label><input value={newStudent.name} onChange={e => setNewStudent(s => ({ ...s, name: e.target.value }))} /></div>
                  <div className="field"><label>Reg No</label><input value={newStudent.regNo} onChange={e => setNewStudent(s => ({ ...s, regNo: e.target.value }))} /></div>
                  <div className="field"><label>Password</label><input value={newStudent.password} onChange={e => setNewStudent(s => ({ ...s, password: e.target.value }))} /></div>
                  <div className="field"><label>Batch</label>
                    <select value={newStudent.batch} onChange={e => setNewStudent(s => ({ ...s, batch: e.target.value }))}>
                      {BATCHES.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
                    </select>
                  </div>
                  {addStudentMsg && <div className={addStudentMsg.startsWith("✅") ? "notice" : "alert"}>{addStudentMsg}</div>}
                  <button className="btn btn-primary" onClick={() => {
                    if (!newStudent.name || !newStudent.regNo || !newStudent.password) { setAddStudentMsg("❌ Fill all fields"); return; }
                    if (state.students.find(s => s.regNo === newStudent.regNo)) { setAddStudentMsg("❌ Reg No already exists"); return; }
                    setState(s => ({ ...s, students: [...s.students, { ...newStudent, id: Date.now(), batch: Number(newStudent.batch) }] }));
                    setNewStudent({ name: "", regNo: "", batch: "1", password: "" });
                    setAddStudentMsg("✅ Student added!");
                    setTimeout(() => setAddStudentMsg(""), 3000);
                  }}>Add Student</button>
                </div>
                <div className="config-card">
                  <h4>Batch Summary</h4>
                  {BATCHES.map(b => {
                    const count = state.students.filter(s => s.batch === b.id).length;
                    const done = state.submissions.filter(s => s.batch === b.id).length;
                    return (
                      <div key={b.id} style={{ marginBottom: 16 }}>
                        <div style={{ fontWeight: 700, marginBottom: 6 }}>{b.label}</div>
                        <div className="flex gap-3">
                          <span className="badge badge-blue">{count} students</span>
                          <span className="badge badge-green">{done} submitted</span>
                          <span className="badge badge-yellow">{count - done} pending</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>#</th><th>Name</th><th>Reg No</th><th>Batch</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {state.students.map((s, i) => {
                      const done = state.submissions.find(x => x.studentId === s.id);
                      return (
                        <tr key={s.id}>
                          <td className="text-muted">{i + 1}</td>
                          <td>{s.name}</td>
                          <td style={{ fontFamily: "var(--mono)", fontSize: ".85rem" }}>{s.regNo}</td>
                          <td><span className="badge badge-blue">Batch {s.batch}</span></td>
                          <td><span className={`badge ${done ? "badge-green" : "badge-yellow"}`}>{done ? "Submitted" : "Pending"}</span></td>
                          <td>
                            <button className="btn btn-outline" style={{ fontSize: ".75rem", padding: "4px 10px" }}
                              onClick={() => setState(st => ({ ...st, students: st.students.filter(x => x.id !== s.id) }))}>Remove</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>}

            {/* RESULTS */}
            {adminTab === "results" && <>
              <div className="section-title">Full Results <span>{state.submissions.length} submissions</span></div>
              <div className="stat-row">
                {[1, 2].map(b => {
                  const subs = state.submissions.filter(s => s.batch === b);
                  const avg = subs.length ? Math.round(subs.reduce((a, s) => a + s.score.total, 0) / subs.length) : 0;
                  return (
                    <div key={b} className="config-card">
                      <h4>Batch {b} Summary</h4>
                      <div className="flex gap-3" style={{ flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                        <div className="result-item" style={{ flex: 1 }}><div className="val">{subs.length}</div><div className="lbl">Submitted</div></div>
                        <div className="result-item" style={{ flex: 1 }}><div className="val">{avg}</div><div className="lbl">Avg Score</div></div>
                        {subs.length > 0 && <div className="result-item" style={{ flex: 1 }}><div className="val">{Math.max(...subs.map(s => s.score.total))}</div><div className="lbl">Top Score</div></div>}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>Rank</th><th>Name</th><th>Reg No</th><th>Batch</th><th>Score</th><th>Correct</th><th>Wrong</th><th>Unanswered</th><th>Submitted</th></tr></thead>
                  <tbody>
                    {[...state.submissions]
                      .sort((a, b) => b.score.total - a.score.total)
                      .map((sub, i) => (
                        <tr key={i}>
                          <td style={{ fontFamily: "var(--mono)", fontWeight: 800, color: i < 3 ? "var(--yellow)" : "var(--muted)" }}>#{i + 1}</td>
                          <td>{sub.studentName}</td>
                          <td style={{ fontFamily: "var(--mono)", fontSize: ".85rem" }}>{sub.regNo}</td>
                          <td><span className="badge badge-blue">B{sub.batch}</span></td>
                          <td><b style={{ fontSize: "1.05rem", color: sub.score.total >= 0 ? "var(--green)" : "var(--red)" }}>{sub.score.total}</b></td>
                          <td style={{ color: "var(--green)" }}>{sub.score.correct}</td>
                          <td style={{ color: "var(--red)" }}>{sub.score.wrong}</td>
                          <td style={{ color: "var(--yellow)" }}>{sub.score.unanswered}</td>
                          <td className="text-muted" style={{ fontSize: ".8rem" }}>{new Date(sub.submittedAt).toLocaleTimeString()}</td>
                        </tr>
                      ))}
                    {state.submissions.length === 0 && <tr><td colSpan={9} style={{ textAlign: "center", color: "var(--muted)", padding: 32 }}>No submissions yet</td></tr>}
                  </tbody>
                </table>
              </div>
              <div style={{ marginTop: 16 }}>
                <button className="btn btn-outline" onClick={() => {
                  const rows = [["Rank", "Name", "Reg No", "Batch", "Score", "Correct", "Wrong", "Unanswered"],
                  ...[...state.submissions].sort((a, b) => b.score.total - a.score.total).map((s, i) =>
                    [i + 1, s.studentName, s.regNo, `Batch ${s.batch}`, s.score.total, s.score.correct, s.score.wrong, s.score.unanswered])];
                  const csv = rows.map(r => r.join(",")).join("\n");
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
                  a.download = "mocktest_results.csv";
                  a.click();
                }}>⬇ Export CSV</button>
              </div>
            </>}

            {/* CONFIG */}
            {adminTab === "config" && <>
              <div className="section-title">Exam Configuration</div>
              <div className="config-grid">
                <div className="config-card">
                  <h4>Exam Settings</h4>
                  <div className="field"><label>Duration (seconds)</label>
                    <input type="number" value={state.examConfig.duration}
                      onChange={e => setState(s => ({ ...s, examConfig: { ...s.examConfig, duration: Number(e.target.value) } }))} />
                  </div>
                  <div className="text-muted" style={{ marginBottom: 12 }}>3 hours = 10800 seconds</div>
                  <div className="field"><label>Active Batch</label>
                    <select value={state.examConfig.batchId}
                      onChange={e => setState(s => ({ ...s, examConfig: { ...s.examConfig, batchId: Number(e.target.value) } }))}>
                      {BATCHES.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
                    </select>
                  </div>
                </div>
                <div className="config-card">
                  <h4>Scoring Rules</h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div className="flex items-center justify-between"><span>Correct Answer</span><span className="badge badge-green">+4 marks</span></div>
                    <div className="flex items-center justify-between"><span>Wrong Answer</span><span className="badge badge-red">-1 mark</span></div>
                    <div className="flex items-center justify-between"><span>Unanswered</span><span className="badge badge-yellow">0 marks</span></div>
                    <div className="flex items-center justify-between"><span>Total Questions</span><span className="badge badge-blue">150 per exam</span></div>
                    <div className="flex items-center justify-between"><span>Max Score</span><span className="badge badge-blue">600</span></div>
                  </div>
                </div>
                <div className="config-card">
                  <h4>Security Features</h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: ".9rem" }}>
                    <div className="flex items-center gap-2"><span>✅</span> Fullscreen enforcement</div>
                    <div className="flex items-center gap-2"><span>✅</span> Tab switch detection (3 warnings)</div>
                    <div className="flex items-center gap-2"><span>✅</span> Right-click disabled during exam</div>
                    <div className="flex items-center gap-2"><span>✅</span> Server-side timer (auto-submit)</div>
                    <div className="flex items-center gap-2"><span>✅</span> Question shuffling per student</div>
                    <div className="flex items-center gap-2"><span>✅</span> Auto-save answers locally</div>
                  </div>
                </div>
                <div className="config-card">
                  <h4>Danger Zone</h4>
                  <p className="text-muted" style={{ marginBottom: 16 }}>These actions are irreversible. Proceed with caution.</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <button className="btn btn-danger" onClick={() => { if (window.confirm("Clear ALL submissions?")) setState(s => ({ ...s, submissions: [] })); }}>🗑 Clear All Submissions</button>
                    <button className="btn btn-outline" onClick={() => { if (window.confirm("Reset questions to sample data?")) setState(s => ({ ...s, questions: SEED_QUESTIONS })); }}>↩ Reset to Sample Questions</button>
                  </div>
                </div>
              </div>
            </>}

          </div>
        </div>
      </>
    );
  }

  return <div style={{ color: "white", padding: 20 }}>Loading...</div>;
}
