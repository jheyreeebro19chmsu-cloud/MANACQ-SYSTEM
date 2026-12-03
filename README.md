# GRPMIS — Graduate Research System

A privacy-conscious web application supporting graduate researchers and authorized academic personnel at **Carlos Hilado Memorial State University (CHMSU)** to track research progress, assess publication readiness, manage milestones, and collaborate with advisers in one workspace.

---

## Features

- **Institutional Authentication** — Token-based sign-in that automatically provisions and restores researcher workspace state.
- **Research Progress Tracking** — Monitor thesis/dissertation stages (*Proposal & ethics clearance*, *Data collection*, *Analysis & interpretation*) and log incremental updates.
- **Publication Readiness** — Track and advance manuscript readiness scores toward journal submission.
- **Milestone Management** — Interactive checklist for chapter submissions, adviser consultations, and colloquium schedules.
- **Adviser Collaboration** — View and acknowledge section-specific feedback from research advisers.
- **Reports & Preferences** — Generate semester progress summary reports and manage strict privacy and email notification settings.

---

## Tech Stack

- **Frontend:** React 19, TypeScript 5.7, Vite 8, Tailwind CSS v4
- **Backend:** FastAPI (Python), token authentication
- **Database:** Supabase (PostgreSQL) with automatic local SQLite (`backend/grpmis.db`) fallback
- **Deployment:** Vercel (`vercel.json` + `api/index.py` serverless entrypoint)

---

## Project Structure

```text
├── api/
│   └── index.py              # Vercel serverless FastAPI entrypoint
├── backend/
│   ├── app/
│   │   ├── auth.py           # Bearer token signing & verification
│   │   ├── db.py             # Local SQLite schema & seed helpers
│   │   ├── main.py           # FastAPI routes & application setup
│   │   ├── schemas.py        # Pydantic request/response models
│   │   └── supabase_repo.py  # Supabase data access layer
│   ├── .env.example          # Backend environment variable template
│   ├── requirements.txt      # Backend Python dependencies
│   ├── run.py                # Local Uvicorn server runner
│   └── supabase_schema.sql   # SQL schema for Supabase setup
├── public/
│   └── favicon.svg           # Static SVG icon
├── src/
│   ├── api/
│   │   └── grpmis.ts         # Typed API client & token storage
│   ├── App.tsx               # Main UI application & views
│   ├── index.css             # Global styles & Tailwind CSS v4 import
│   └── main.tsx              # React DOM entrypoint
├── index.html                # Vite HTML shell
├── package.json              # Frontend scripts & dependencies
├── vercel.json               # Vercel build & API rewrite configuration
└── vite.config.ts            # Vite + React + Tailwind configuration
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

Create and activate a virtual environment inside `backend/`, install dependencies, and copy `.env.example` to `.env`:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

- Leave `SUPABASE_KEY` blank in `backend/.env` to use the built-in local SQLite database (`backend/grpmis.db`), or provide your `SUPABASE_URL` and `SUPABASE_KEY` after running `backend/supabase_schema.sql` in Supabase.

### 3. Run Locally

Start the FastAPI backend:

```bash
npm run backend
```

Start the Vite frontend dev server:

```bash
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
| `POST` | `/api/auth/login` | Authenticate user and return bearer token + profile |
| `GET` | `/api/dashboard` | Fetch researcher dashboard state |
| `POST` | `/api/progress` | Record incremental research progress |
| `POST` | `/api/readiness/advance` | Advance publication readiness score |
| `POST` | `/api/feedback/{feedback_id}/acknowledge` | Mark adviser feedback as reviewed |
| `POST` | `/api/milestones/{milestone_id}/toggle` | Toggle milestone completion status |
| `PATCH` | `/api/preferences` | Update privacy and notification preferences |
| `POST` | `/api/reports/generate` | Generate a semester progress summary report |
