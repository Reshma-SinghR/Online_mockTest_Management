# ⬡ Online Mock Test Management System

> A full-featured, browser-based online examination platform built with **React + Vite**. Designed to manage students, conduct timed exams, upload question banks, and analyze results — all without a backend server.

---

## 🔗 Live Repository

**GitHub:** [https://github.com/Reshma-SinghR/Online_mockTest_Management](https://github.com/Reshma-SinghR/Online_mockTest_Management)

---

## 📋 Table of Contents

- [Tech Stack](#-tech-stack)
- [Features](#-features)
- [Concepts Used](#-core-concepts-used)
- [Project Structure](#-project-structure)
- [How to Open & Run](#-how-to-open--run-the-project)
- [Implementation Steps](#-implementation-steps)
- [Default Credentials](#-default-credentials)
- [Question Upload Format](#-question-upload-format)
- [Scoring Logic](#-scoring-logic)
- [Pros & Cons](#-pros--cons)
- [Future Improvements](#-future-improvements)

---

## 🧱 Tech Stack

| Layer        | Technology              | Version   |
|--------------|-------------------------|-----------|
| UI Framework | React                   | ^18.2.0   |
| Build Tool   | Vite                    | ^5.0.8    |
| Language     | JavaScript (JSX/ES Modules) | ES2020+ |
| Styling      | Vanilla CSS (injected)  | —         |
| Fonts        | Google Fonts (Syne, JetBrains Mono) | — |
| Storage      | Browser `localStorage`  | —         |
| State Mgmt   | React `useState` / `useEffect` | — |

---

## ✨ Features

### 👩‍💼 Admin Panel
- Secure admin login (`admin / admin123`)
- **Dashboard** — total students, attended, absent, average & top scores
- **Question Bank** — upload questions via CSV/TSV drag-and-drop
- **Student Management** — add students, assign batch, set passwords
- **Results View** — all submissions with score breakdown
- **Exam Config** — set exam duration, active batch

### 📝 Student Portal
- Login with Registration Number, Password & Batch selection
- Waiting room with batch schedule display
- **Timed Exam** with live countdown timer
  - ⏱️ Warning at < 15 min (yellow), Danger at < 5 min (red + pulse)
  - Auto-submits when timer reaches 0
- **Question Navigator** — jump to any question, view answered/unanswered status
- **Tab Switch Detection** — 3 warnings → auto-submit (anti-cheat)
- Right-click disabled during exam
- Fullscreen mode auto-triggered
- **Results Page** — score, correct, wrong, unanswered breakdown

---

## 💡 Core Concepts Used

| Concept | Where Used |
|---|---|
| `useState` | Managing all app state (page routing, answers, login, etc.) |
| `useEffect` | Exam timer countdown, tab switch detection, localStorage sync |
| `useCallback` | Optimized state update helper |
| `useRef` | File input reference for CSV upload |
| `localStorage` | Persisting students, questions, submissions across sessions |
| Fisher-Yates Shuffle | Randomizing question order for each student |
| CSV Parsing | Reading uploaded question bank files |
| Visibility API | Detecting tab switches for anti-cheat |
| Fullscreen API | Auto-fullscreen during exam |
| Negative Marking | `+4` correct, `-1` wrong, `0` unanswered scoring |
| SPA Routing | Page-based navigation using state (no React Router) |
| CSS-in-JS (String) | All styles injected via `<style>` tag using template literals |

---

## 📁 Project Structure

```
Online_mockTest_Management/
│
├── index.html               ← App HTML entry point
├── vite.config.js           ← Vite dev server config (port 5173)
├── package.json             ← Project metadata & scripts
├── package-lock.json        ← Dependency lock file
├── .gitignore               ← Git exclusions (node_modules, dist, etc.)
│
└── src/
    ├── main.jsx             ← React DOM root mount point
    ├── App.jsx              ← Root component wrapper
    └── MockTestSystem.jsx   ← 🏗️ Core application (entire system in one component)
```

---

## 🚀 How to Open & Run the Project

### Prerequisites

Make sure you have the following installed:
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [Git](https://git-scm.com/)

---

### Step 1: Clone the Repository

```bash
git clone https://github.com/Reshma-SinghR/Online_mockTest_Management.git
```

### Step 2: Navigate to the Project Folder

```bash
cd Online_mockTest_Management
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Start the Development Server

```bash
npm run dev
```

### Step 5: Open in Browser

The app will automatically open at:
```
http://localhost:5173
```

> If it doesn't open automatically, manually go to `http://localhost:5173` in your browser.

---

### Other Useful Commands

| Command | Description |
|---|---|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build for production (outputs to `/dist`) |
| `npm run preview` | Preview the production build locally |

---

## 🛠️ Implementation Steps

Here's how the system was built step by step:

1. **Project Setup**
   - Initialized with `Vite + React` template
   - Configured dev server to run on port `5173` with auto-open

2. **State Architecture**
   - Defined a single global `INIT` state object
   - Used `localStorage` for data persistence across browser sessions
   - Implemented page-based SPA navigation using state (`home`, `admin`, `exam`, `result`, etc.)

3. **Admin Module**
   - Built admin login with hardcoded credentials
   - Created Dashboard, Questions, Students, Results, and Config tabs
   - Implemented CSV/TSV file parsing for bulk question upload

4. **Student Module**
   - Student login with Reg No + Password + Batch validation
   - Waiting room page for pre-exam period
   - Exam entry with fullscreen request

5. **Exam Engine**
   - Fisher-Yates shuffle for randomizing question order
   - `useEffect`-based countdown timer (updates every second)
   - Auto-submit on timer expiry
   - Question navigator panel with color-coded status

6. **Anti-Cheat System**
   - Browser Visibility API detects tab switching
   - 3 warnings before auto-submission
   - Right-click context menu disabled during exam

7. **Scoring & Results**
   - Negative marking: `+4` per correct, `-1` per wrong
   - Instant result display after submission
   - Admin can view all submissions in a table

8. **Design**
   - Dark theme with CSS custom properties (variables)
   - Google Fonts: `Syne` (UI) + `JetBrains Mono` (code/data)
   - Smooth hover transitions, animated timer pulse effect

---

## 🔐 Default Credentials

### Admin Login
| Field | Value |
|---|---|
| Username | `admin` |
| Password | `admin123` |

### Sample Student Logins
| Name | Reg No | Password | Batch |
|---|---|---|---|
| Arun Kumar | REG001 | pass001 | Batch 1 |
| Priya Nair | REG002 | pass002 | Batch 2 |
| Rahul Menon | REG003 | pass003 | Batch 1 |

---

## 📤 Question Upload Format

To upload your own questions, prepare a **CSV file** with this header:

```csv
Question,Option A,Option B,Option C,Option D,Answer
What is 2+2?,1,2,3,4,D
Capital of India?,Mumbai,Delhi,Chennai,Kolkata,B
```

- Save the file as `.csv`, `.tsv`, or `.txt`
- Upload via **Admin Panel → Questions → Drag & Drop / Browse**
- The answer column must contain `A`, `B`, `C`, or `D`

---

## 📊 Scoring Logic

| Action | Marks |
|---|---|
| Correct Answer | **+4** |
| Wrong Answer | **-1** |
| Unanswered | **0** |
| Max Score | `Total Questions × 4` |

**Formula:**
```
Final Score = (Correct × 4) - (Wrong × 1)
Percentage  = (Final Score / Max Score) × 100
```

---

## ✅ Pros & Cons

### ✅ Pros (Advantages)

| # | Advantage | Detail |
|---|---|---|
| 1 | **Zero Backend Required** | Fully runs in the browser — no server setup needed |
| 2 | **Fast & Lightweight** | Vite build is extremely fast; no unnecessary dependencies |
| 3 | **Offline Capable** | Works without internet after initial load (assets cached) |
| 4 | **Data Persistence** | `localStorage` saves students, questions, and results between sessions |
| 5 | **Anti-Cheat Features** | Tab switch detection, right-click disable, fullscreen enforcement |
| 6 | **Question Upload** | Supports CSV/TSV bulk upload — no manual entry needed |
| 7 | **Negative Marking** | Real exam-style scoring with penalty for wrong answers |
| 8 | **Responsive Design** | Dark themed, modern UI with Google Fonts |
| 9 | **Easy Deployment** | Can be hosted on GitHub Pages, Netlify, or Vercel for free |
| 10 | **Single Component** | Entire logic in one file — easy to read and understand for beginners |

---

### ❌ Cons (Limitations)

| # | Limitation | Detail |
|---|---|---|
| 1 | **No Real Authentication** | Admin password is hardcoded — not secure for production |
| 2 | **Data Not Shared** | `localStorage` is browser-specific — each device has its own data |
| 3 | **No Real-Time Sync** | Multiple students on different devices don't share state |
| 4 | **Data Can Be Lost** | Clearing browser cache deletes all students, results, and questions |
| 5 | **Admin is Not Configurable** | Cannot change admin username/password from the UI |
| 6 | **No Database** | Not suitable for schools with hundreds of students |
| 7 | **No Email/WhatsApp Alerts** | Results are not sent to students or parents automatically |
| 8 | **Anti-Cheat is Basic** | A tech-savvy student can bypass tab detection via DevTools |
| 9 | **No Multi-Exam Support** | Only one exam set at a time; no exam templates or history |
| 10 | **Single File Architecture** | `MockTestSystem.jsx` is 950+ lines — hard to scale/maintain |

---

## 🔮 Future Improvements

- [ ] **Backend**: Add Node.js + Express REST API
- [ ] **Database**: Integrate MongoDB for persistent, shared data storage
- [ ] **Real Authentication**: JWT-based secure login for admins and students
- [ ] **Multi-Exam Support**: Create, schedule, and manage multiple exam sets
- [ ] **WhatsApp / Email Notifications**: Auto-notify results to students/parents
- [ ] **Analytics**: Graphs for subject-wise performance analysis
- [ ] **Leaderboard**: Live rank board during/after exam
- [ ] **Question Types**: Support for true/false, fill-in-the-blank questions
- [ ] **Role-Based Access**: Super Admin, Exam Admin, Student roles
- [ ] **Mobile App**: React Native version for mobile exam-taking

---

## 👩‍💻 Author

**Reshma Singh R**
GitHub: [@Reshma-SinghR](https://github.com/Reshma-SinghR)

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).
