# GRPMIS — Graduate Research and Publication Management Information System

A full-featured, privacy-conscious web application supporting graduate researchers and authorized academic personnel at **Carlos Hilado Memorial State University (CHMSU)** to manage research topics, chapter-by-chapter progress, publication readiness, milestones, adviser collaboration, and institutional reporting.

---

## Individual Role Login Credentials

Each system role has its own individual login account (no role merging inside sessions):

| Role | Email | Password |
| :--- | :--- | :--- |
| **Graduate Student** | `jhey.ebro@chmsu.edu.ph` | `Chmsu@2026` |
| **Faculty Adviser** | `roberto.reyes@chmsu.edu.ph` | `Adviser@2026` |
| **Graduate Program Coordinator** | `andrea.lim@chmsu.edu.ph` | `Coord@2026` |
| **Research Administrator** | `elena.soriano@chmsu.edu.ph` | `Research@2026` |
| **System Administrator** | `admin@chmsu.edu.ph` | `Admin@2026` |

New users can also register via the **Sign up** tab on the login page (`POST /api/auth/signup`). Incorrect passwords or unregistered emails are rejected.

---

## Core System Functions

1. **Research Topic Registry & Ethics Tracking (`My Research`)**
   - Register, edit, filter by lifecycle phase, advance phases, and delete graduate research topics (Thesis, Dissertation, Action Research, Capstone, Institutional Study).
   - Store REC ethics clearance codes, advisers, abstracts, and individual study progress.
2. **Chapter & Progress Calculation Engine (`My Research` & `Dashboard`)**
   - Manage customizable thesis chapters and fieldwork stages with interactive sliders (`0%–100%`) and quick progress increments that dynamically recalculate overall completion.
3. **Publication Pipeline & Readiness Scorer (`Publications`)**
   - Manage journal articles, conference papers, book chapters, and policy briefs across 7 submission statuses (`Drafting` → `Published`) with target dates and DOIs.
   - Interactive 5-point submission readiness checklist (journal scope, ethics clearance, APA 7th formatting, plagiarism screening, declarations) that automatically calculates the aggregate readiness score.
4. **Milestone Scheduler & Compliance Calendar (`Milestones`)**
   - Add custom defense dates, consultations, ethics renewals, and colloquium schedules with priority levels, filtering (`All`, `Active`, `Completed`, `Priority`), and one-click completion toggles.
5. **Adviser Collaboration & Revision Thread (`Adviser Collaboration`)**
   - Advisory panel directory, consultation/feedback logging by manuscript section, status filtering, feedback acknowledgment, and inline researcher revision responses.
6. **Institutional Report Generator & Exporter (`Reports`)**
   - Generate timestamped progress snapshots by category (`Semester Progress Summary`, `Adviser Review Packet`, `Publication Readiness Dossier`, `Milestone Compliance Report`).
   - Export individual reports as **Markdown (`.md`)**, export the archive as **CSV (`.csv`)**, or **Print**.
7. **Global Search (`Ctrl+K`) & Dynamic Notifications**
   - Instant cross-module search across all topics, publications, milestones, adviser feedback, and reports, paired with live deadline and review alerts.
8. **System Functions Hub, Privacy Controls, Audit Log & JSON Backup (`System Functions` & `Settings`)**
   - Live activity audit trail recording workspace actions, editable researcher profile, restricted-access privacy controls, and full workspace **JSON Export / Restore**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript 5.7, Vite 8, Tailwind CSS v4
- **Backend:** FastAPI (Python), Bearer token authentication
- **Database:** Supabase (PostgreSQL) with automatic local SQLite (`backend/grpmis.db`) and offline `localStorage` fallback
- **Deployment:** Vercel (`vercel.json` + `api/index.py` serverless entrypoint)

---

## Project Structure

```text
├── api/
│   └── index.py                      # Vercel serverless FastAPI entrypoint
├── backend/
│   ├── app/
│   │   ├── auth.py                   # Bearer token signing & verification
│   │   ├── db.py                     # SQLite schema, migrations & seed data
│   │   ├── main.py                   # FastAPI CRUD routes & app setup
│   │   ├── schemas.py                # Pydantic request/response models
│   │   └── supabase_repo.py          # Supabase PostgREST repository
│   ├── .env.example                  # Backend environment variable template
│   ├── requirements.txt              # Backend Python dependencies
│   ├── run.py                        # Local Uvicorn server runner
│   └── supabase_schema.sql           # SQL schema for Supabase setup
├── public/
│   └── favicon.svg                   # Static SVG icon
├── src/
│   ├── api/
│   │   └── grpmis.ts                 # Typed REST API client & token storage
│   ├── components/
│   │   ├── CollaborationView.tsx     # Adviser Collaboration module
│   │   ├── Icons.tsx                 # Shared SVG icons, Action & Modal UI
│   │   ├── MilestonesView.tsx        # Milestone Scheduler module
│   │   ├── PublicationsView.tsx      # Publications & Readiness module
│   │   ├── ReportsView.tsx           # Report Generator & Exporter module
│   │   ├── ResearchView.tsx          # Research Topics & Chapter Tracker
│   │   └── SystemFunctionsView.tsx   # System Functions Hub, Audit Log & Backup
│   ├── store/
│   │   └── localStore.ts             # Offline persistent store & seed data
│   ├── App.tsx                       # Main shell, Dashboard, Search & Settings
│   ├── index.css                     # Global styles & Tailwind CSS v4 import
│   └── main.tsx                      # React DOM entrypoint
├── index.html                        # Vite HTML shell
├── package.json                      # Frontend scripts & dependencies
├── vercel.json                       # Vercel build & API rewrite configuration
└── vite.config.ts                    # Vite + React + Tailwind configuration
```

---

## Getting Started

### Prerequisites

- **Node.js** (v20+ recommended) & **npm** / **pnpm**
- **Python** (3.11+)

### 1. Install Frontend Dependencies

```bash
npm install
```

### 2. Set Up the Backend (Optional Local API)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

- Leave `SUPABASE_KEY` blank in `backend/.env` to use the built-in local SQLite database (`backend/grpmis.db`), or provide your `SUPABASE_URL` and `SUPABASE_KEY` after running `backend/supabase_schema.sql` in Supabase.
- If the Python server is not running, the frontend automatically runs with full persistence via browser `localStorage`.

### 3. Run Locally

```bash
# Terminal 1 — FastAPI backend
npm run backend

# Terminal 2 — Vite frontend
npm run dev
```

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server |
| `npm run backend` | Run the local FastAPI backend (`backend/run.py`) |
| `npm run build` | Build production assets into `dist/` |
| `npm run preview` | Locally preview the production build |
| `npm run format` | Format source files using `oxfmt` |

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check and active database mode (`supabase` or `sqlite`) |
| `POST` | `/api/auth/login` | Verify credentials and return bearer token + profile |
| `POST` | `/api/auth/signup` | Register a new institutional account and return bearer token |
| `GET` | `/api/dashboard` | Fetch full researcher workspace state |
| `POST` | `/api/progress` | Record quick incremental research progress |
| `POST` / `PATCH` / `DELETE` | `/api/progress-items` (`/{id}`) | Create, update, or delete chapter/progress stages |
| `POST` / `PATCH` / `DELETE` | `/api/topics` (`/{id}`) | Full CRUD for registered research topics |
| `POST` / `PATCH` / `DELETE` | `/api/publications` (`/{id}`) | Full CRUD for manuscripts & readiness checklists |
| `POST` | `/api/readiness/advance` | Advance publication readiness score |
| `POST` / `DELETE` | `/api/milestones` (`/{id}`) | Create or delete milestone entries |
| `POST` | `/api/milestones/{id}/toggle` | Toggle milestone completion status |
| `POST` / `DELETE` | `/api/feedback` (`/{id}`) | Log or delete adviser feedback entries |
| `POST` | `/api/feedback/{id}/acknowledge` | Acknowledge adviser feedback |
| `POST` | `/api/feedback/{id}/reply` | Submit researcher revision reply |
| `PATCH` | `/api/profile` | Update researcher full name, role, and program |
| `PATCH` | `/api/preferences` | Update privacy and notification preferences |
| `POST` | `/api/reports/generate` | Generate and archive an institutional progress report |
| `DELETE` | `/api/reports/{id}` | Delete an archived report |
