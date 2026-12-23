# AssignGuard

> **AI-Powered Academic Integrity, Smart Classroom & Automated Evaluation Platform**

AssignGuard is a full-stack MERN application built for educational institutions. It unifies classroom management, multi-format assignment submission, anti-evasion plagiarism detection (text, source code, and regional languages), optional AI-assisted grading, proctored online quizzes, and downloadable official PDF integrity certificates.

---

## ✨ Key Features

### 🔐 Role-Based Access & Security
- **Three Dedicated Roles**: **Student**, **Teacher**, and **Admin**.
- **Hybrid Authentication**: Firebase Auth (Email/Password + 1-click Google Sign-In) verified on the backend via Firebase Admin SDK (`verifyIdToken`).
- **Teacher Access Gate**: Registering as a teacher strictly requires `TEACHER_SECRET_CODE` from the server environment.
- **Admin 2FA OTP**: Admin email/password logins require a bcrypt-hashed **6-digit OTP** emailed via Nodemailer (10-minute expiry), protected by a strict rate limiter.
- **API Hardening**: Protected with `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `xss-clean`, `hpp`, and `100kb` JSON/form body size limits.

### 🏫 Classrooms, Materials & Quizzes
- **Classroom Management**: Teachers create classrooms with auto-generated 6-character invite codes and approve/reject student join requests (with Roll No & Division tracking).
- **Study Materials Hub**: Upload and share subject-wise notes, PDFs, DOCX, PPTs, TXT, and images (up to 25 MB) via Cloudinary.
- **Proctored Online Quizzes**: Timed, password-protected, division-filtered MCQs. Correct answers are stripped from student API responses until after submission. Browser tab-switching (`document.hidden`) triggers warnings and **auto-submits after 3 violations**.

### 🛡️ Assignment Ingestion & Anti-Cheat Pipeline
- **Non-Blocking Uploads (< 250ms response)**: Multer stores files in RAM and streams directly to Cloudinary. Heavy OCR and plagiarism checks run asynchronously in the background via `setImmediate()`.
- **Multi-Format Text Extraction**:
  - Digital PDFs → `pdf-parse`
  - Word documents (`.docx` / `.doc`) → `mammoth`
  - Images & scanned PDFs → `tesseract.js` OCR with **Google Gemini 2.5 Flash Vision OCR** fallback
  - Source code & plain text (`.py`, `.java`, `.cpp`, `.c`, `.js`, `.ts`, `.txt`) → UTF-8 text ingestion
- **Empty Submission Blocker**: Automatically rejects blank or dummy submissions containing fewer than **15 words** (or **50 characters**) and lets students re-upload before the deadline.
- **Anti-Evasion Sanitizer**: Strips invisible zero-width Unicode characters (`\u200B`, `\uFEFF`, etc.) and normalizes Cyrillic homoglyph lookalikes back to ASCII Latin.
- **Plagiarism Detection (TF-IDF + Cosine Similarity)**:
  - Uses `natural` TF-IDF vectorization and Cosine Similarity against all peer submissions for the same assignment.
  - Submissions with **≥ 65% similarity** are automatically placed in **`quarantine`**, linked to the matched peer, and flagged to the teacher via email and live WebSocket alerts.
- **MOSS-Style Code Plagiarism Tokenizer**: Strips comments/literals and normalizes variable/function identifiers (`v0`, `v1`, `v2`...) so copied code with renamed variables is still detected.
- **Multilingual / Regional Language Support**: Unicode-aware tokenization (`\p{L}`) and multilingual Gemini OCR/evaluation prompts (Hindi, Marathi, etc.).

### 🤖 AI Audits, Optional Grading & Certificates
- **On-Demand AI Detection**: Teachers can run Google Gemini 2.5 Flash audits returning `ai_probability`, `verdict` (`Human` / `AI` / `Mixed`), `reason`, and highlighted `suspicious_sentences`.
- **Optional Expected Answer & AI Suggested Grading**: Teachers may optionally enter an **Expected Answer / Model Solution**. When provided, Gemini evaluates concept coverage and suggests a grade out of 10 with concise feedback for 1-click teacher approval. When left blank, grading remains manual.
- **Pre-Flight Draft Checker**: Students get up to **2 private draft checks per assignment** to test similarity and receive constructive AI writing advice without alerting the teacher.
- **Official PDF Integrity Certificate**: One-click downloadable PDF report (`jspdf` & `jspdf-autotable`) for both students and teachers containing Certificate ID, verification badge (`VERIFIED & CLEAN` / `QUARANTINED`), similarity & AI audit summary, grade, feedback, and digital verification seal.
- **Real-Time 2D Plagiarism Graph**: Live updates via `Socket.io` and `react-force-graph-2d`.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS, React Router v7, Axios, Firebase Client SDK, Socket.io Client, Recharts, `react-force-graph-2d`, `jspdf`, `jspdf-autotable`, `lucide-react`, `react-toastify` |
| **Backend** | Node.js, Express 4, MongoDB Atlas, Mongoose 8, Firebase Admin SDK, Socket.io, Multer, Cloudinary, Nodemailer, `bcryptjs`, Passport.js |
| **AI & NLP** | Google Gemini 2.5 Flash (`@google/generative-ai`), `natural` (TF-IDF), `pdf-parse`, `mammoth`, `tesseract.js` |
| **Security** | `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `xss-clean`, `hpp` |

---

## 📁 Project Structure

```text
assignmrtch/
├── backend/
│   ├── config/          # MongoDB, Cloudinary, and Passport config
│   ├── controllers/     # Business logic for auth, classrooms, assignments, submissions, quizzes, materials, admin
│   ├── middleware/      # Firebase auth/RBAC middleware & Multer upload filters
│   ├── models/          # Mongoose schemas (User, Classroom, Assignment, Submission, DraftAttempt, Quiz, QuizSubmission, Material)
│   ├── routes/          # Express REST API routes
│   ├── utils/           # extractText, codeTokenizer, duplicateCheck, geminiCheck, sendEmail
│   ├── server.js        # Express + Socket.io entry point
│   ├── resetAllData.js  # Utility script to wipe non-admin data (npm run reset-data)
│   └── showDB.js        # Quick MongoDB inspection script
└── frontend/
    └── src/
        ├── components/  # Navbar, ProtectedRoute, AnalyticsDashboard, SimilarityMeter, StatusBadge
        ├── context/     # AuthContext, ThemeContext
        ├── pages/       # Home, Login, Register, Admin/Teacher/Student Dashboards, ClassroomView, SubmitAssignment, AssignmentResult, AssignmentSubmissionsView, TakeQuiz, QuizResultsView
        └── utils/       # api.js (Axios + Bearer token), generateCertificate.js (PDF report)
```

---

## 🌐 Main API Endpoints

| Prefix | Purpose |
| :--- | :--- |
| `/api/auth` | Firebase user sync, Admin 2FA OTP verification (`verify-otp`), current user profile (`me`) |
| `/api/classrooms` | Create classroom, join with invite code, approve students, list classrooms |
| `/api/assignments` | Assignment CRUD (with optional `expectedAnswer`), analytics, CSV export |
| `/api/submissions` | Submit assignment, pre-flight draft check, grading, status updates, on-demand AI audit |
| `/api/quizzes` | Create quiz, fetch quiz (answers stripped for students), submit & auto-grade, results |
| `/api/materials` | Upload, list, and delete subject-wise study materials |
| `/api/admin` | Platform statistics, role distribution, and 7-day user growth analytics |
| `/api/ping` | Health check and MongoDB connection ping |

---

## 🚀 Getting Started (Local Development)

### 1. Prerequisites
- **Node.js** (v18+ recommended)
- **MongoDB Atlas** cluster (make sure it is active and your IP is whitelisted)
- **Firebase** project (with Email/Password + Google Auth enabled and `backend/serviceAccountKey.json`)
- **Google Gemini API Key** (from Google AI Studio)
- **Cloudinary** account (for file storage)
- **SMTP / Gmail App Password** (for Nodemailer emails)

### 2. Backend Setup
```powershell
cd backend
npm install
```
Create `backend/.env` based on `backend/.env.example` and add your keys (`MONGODB_URI`, `GEMINI_API_KEY`, `CLOUDINARY_*`, `EMAIL_USER`, `EMAIL_PASS`, `CLIENT_URL`, `TEACHER_SECRET_CODE`, `ADMIN_EMAIL`).

Start the backend:
```powershell
npm run dev
```
Runs on `http://localhost:5000` (check DB health at `http://localhost:5000/api/ping`).

### 3. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
Runs on `http://localhost:5173`.

### 4. Useful Utility Commands
- **Reset database (keep only Admin account):**
  ```powershell
  cd backend
  npm run reset-data
  ```
- **Inspect sample MongoDB records:**
  ```powershell
  cd backend
  node showDB.js
  ```

---

## 🔄 How It Works (Quick Flow)
1. **Login**: Student / Teacher / Admin signs in via Firebase (Admin completes 2FA OTP).
2. **Classroom**: Teacher creates a class and shares the 6-char code; students request to join and get approved.
3. **Submission**: Student uploads a PDF, DOCX, image, or source code file → Multer + Cloudinary respond instantly (`< 250ms`).
4. **Verification Pipeline**: Background extraction/OCR → anti-evasion sanitization → empty file check (≥ 15 words) → code/multilingual TF-IDF Cosine Similarity check (`≥ 65%` → `quarantine`).
5. **Evaluation**: Optional Gemini 2.5 Flash concept grading against the teacher's `expectedAnswer`, on-demand AI detection, and 1-click downloadable PDF Integrity Certificate.
