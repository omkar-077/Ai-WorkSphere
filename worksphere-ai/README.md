# WorkSphere AI – Employee Task & Knowledge Management System

WorkSphere AI is a full-stack enterprise workplace platform built with the **MERN stack** (`frontend/` + `backend/`) and a separate **Python FastAPI RAG microservice** (`ai-service/`).

It provides role-based workflows for **HR Administrators**, **Managers**, and **Employees**, combining task management, leave management, document management, real-time Socket.IO notifications, analytics, and an RBAC-secured AI assistant grounded in authorized company documents and personal task records.

---

## Project Structure

```text
worksphere-ai/
├── frontend/        # React.js (Vite) + Tailwind CSS + Recharts + Socket.IO Client
├── backend/         # Node.js + Express + Mongoose + JWT + Socket.IO + Multer
├── ai-service/      # Python FastAPI + LangChain + PyMuPDF + python-docx + MongoDB Vector Search
├── uploads/         # Runtime storage for uploaded documents and task attachments
├── docs/
│   └── API.md       # REST API endpoint reference
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** `v18+` (verified with `v22.19.0`)
- **Python** `3.11+` (verified with `3.13.7`)
- **MongoDB** (MongoDB Atlas recommended for native Vector Search, or local MongoDB with built-in cosine fallback)
- **Gemini API key** (`GOOGLE_API_KEY`) or **OpenAI API key** (`OPENAI_API_KEY`)

---

## Quick Setup

### 1. Backend (`backend/`)

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and set:
- `MONGODB_URI`
- `JWT_SECRET` (strong random string, 32+ chars)
- `INTERNAL_API_KEY` (must match `ai-service/.env`)

*(Optional)* Seed base departments only — **no default user accounts or passwords are created**:

```bash
npm run seed
```

Register accounts for any role (**HR Administrator**, **Manager**, or **Employee**) directly from the Registration page (`/register`). You can also issue optional invitation tokens from the HR Employee Management page.

Start the backend server:

```bash
npm run dev
```

Runs at `http://localhost:5000` (`GET /api/health`).

---

### 2. AI / RAG Service (`ai-service/`)

```bash
cd ai-service
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Edit `ai-service/.env` and set:
- `MONGODB_URI` and `MONGODB_DB_NAME` (same database as backend)
- `INTERNAL_API_KEY` (exact match with `backend/.env`)
- `LLM_PROVIDER=gemini` with `GOOGLE_API_KEY=...` (or `LLM_PROVIDER=openai` with `OPENAI_API_KEY=...`)
- `USE_ATLAS_VECTOR_SEARCH=true` if using MongoDB Atlas Vector Search (leave `false` for local MongoDB cosine-similarity fallback)

Start the FastAPI service:

```bash
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Runs at `http://127.0.0.1:8000` (`GET /health`).

#### MongoDB Atlas Vector Search Index (optional for Atlas)

Create a Search Index named `vector_index` on the `documentchunks` collection:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 3072,
      "similarity": "cosine"
    },
    { "type": "filter", "path": "accessScope" },
    { "type": "filter", "path": "departmentId" }
  ]
}
```

> Use `numDimensions: 1536` when using OpenAI `text-embedding-3-small`, or `3072` for Gemini `models/gemini-embedding-001`.

---

### 3. Frontend (`frontend/`)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Runs at `http://localhost:5173`.

---

## Security & RBAC Highlights

- **No default credentials**: The app ships with zero hardcoded user logins. Register any entity (`hr_admin`, `manager`, or `employee`) via `/register`, with optional HR invitation token binding.
- **Role-based authorization on backend**: After registration/login, all API endpoints verify JWT tokens and enforce role/ownership middleware.
- **Pre-retrieval RAG filtering**: Both Atlas `$vectorSearch` and the local cosine-similarity fallback apply `accessScope` (`organization` / `department` / `confidential_hr`) and `departmentId` filters **before** similarity ranking.
- **Internal microservice auth**: Express communicates with FastAPI using `X-Internal-API-Key`. The browser never calls the AI service directly.
- **Rate limiting & auditing**: Auth and chat endpoints are rate-limited; administrative actions, logins, uploads, task reviews, and leave decisions are recorded in `AuditLog`.
- **Grounded AI responses**: The assistant cites source document names with page numbers (and task links) and refuses to fabricate answers when context is unavailable.

---

## Documentation

- See [docs/API.md](./docs/API.md) for the complete REST API endpoint reference.
