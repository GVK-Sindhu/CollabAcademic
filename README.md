# AI-Powered Academic Opportunity Matching, Team Formation and Intelligent Collaboration Platform

> B.Tech Computer Science & Engineering — Final Year Project  
> Academic Session 2026

---

## Overview

A unified, full-stack academic collaboration platform connecting **Students**, **Faculty Mentors**, and **Administrators** across all 7 core modules:

1. **Module 1 — Student Profile & NLP Skill Analysis**
   - Full structured profiles (technical skills, soft skills, academic year, CGPA, interests, preferred domains, certifications, career goals, projects, bio).
   - Automated NLP keyword/alias extraction from free-text bio/projects, taxonomy domain affinity scores, profile completeness, and opportunity-market skill gap analysis.
2. **Module 2 — Academic Opportunity Discovery & Intelligent Matching**
   - 16 seeded opportunities across 9 categories (Internships, Hackathons, Competitions, Research Fellowships, Workshops, Scholarships, Academic Programs, Training Programs, Project Opportunities).
   - Transparent 3-tier matching: Rule-based eligibility checks (year & CGPA) + Local TF-IDF cosine similarity + exact/alias skill coverage + optional OpenAI `text-embedding-3-small` semantic hybrid matching (configurable weights in Admin Console).
3. **Module 3 — Intelligent Complementary-Skill Team Formation**
   - Greedy optimization heuristic with **redundancy penalty**, **TF-IDF domain alignment**, role alignment, and weekly availability weighting.
   - Outputs composite Team Score breakdown, Skill Coverage Matrix, per-member selection rationales, and saves formed teams directly into Workspace projects.
4. **Module 4 — Intelligent Mentor Matching & Requests**
   - Ranks faculty/industry mentors via direct expertise overlap, **team skill-gap coverage bonus**, TF-IDF semantic alignment, and domain matching.
   - Full mentorship request workflow: students send requests linked to a project; mentors accept/decline and are automatically assigned to accepted projects.
5. **Module 5 — Project Collaboration & Workspace Management**
   - Create/delete projects, add members, manage prioritized tasks (`Low`, `Medium`, `High`, `Critical`) with statuses (`Todo`, `In Progress`, `Blocked`, `Completed`), track **Milestones**, maintain **Shared Documentation Notes**, view **Team Activity Log**, and monitor real dynamically computed progress (`60% task completion + 40% milestone completion`).
6. **Module 6 — Meeting Intelligence**
   - Analyze pasted discussion notes or uploaded `.txt` meeting transcripts.
   - Extracts concise summaries, discussion points, explicit decisions, and action items with strict anti-hallucination handling (unidentified owners/deadlines explicitly marked `Unidentified` / `Not specified`).
   - Supports OpenAI `gpt-4o-mini` JSON extraction with automatic local NLP extractive fallback (TF-IDF sentence ranking + rule-based cue extraction), plus one-click **Convert Action Item to Workspace Task**.
7. **Module 7 — RAG-Based Academic Knowledge Assistant**
   - Full 10-stage pipeline: upload multi-page PDF/TXT → per-page text extraction (`pdf-parse` v2 `PDFParse` API) → cleaning → SHA-256 deduplication → sliding-window chunking with page & chunk ID metadata → embeddings (`text-embedding-3-small`) or BM25/TF-IDF keyword index → retrieval → grounded answer generation (`gpt-4o-mini`) or clearly labeled **Keyword Retrieval Fallback** → source attribution with page number, chunk ID, and excerpt preview.
8. **Role-Based Access Control (RBAC) & Admin Console**
   - Secure `scrypt` salted password hashing + HS256 JWT authentication (Node.js built-in `crypto`).
   - Roles: `student`, `mentor`, `admin`.
   - Admin Console for user management, opportunity CRUD, content moderation reports, hybrid matching weight settings, AI status, and platform activity audit log.

---

## Demonstration Accounts (Local Seed)

All three demo accounts use password `Demo@2026` (one-click buttons are available on the Sign-In screen):

| Role | Email | Capabilities |
|---|---|---|
| **Student** | `aarav.sharma@college.edu` | Profile, Skill Analysis, Matching, Teams, Mentor Requests, Workspace, Meetings, RAG |
| **Faculty Mentor** | `arvind.sharma@college.edu` | Mentor profile editor, review/accept/decline mentorship requests, monitor projects |
| **Administrator** | `admin@college.edu` | Admin Console (Users, Opportunities CRUD, Reports, Settings, Activity Log) |

---

## Windows Setup & Execution Instructions

### 1. Configure Environment (optional OpenAI key)
```powershell
Copy-Item server\.env.example server\.env
```
Edit `server\.env` to set:
- `PORT=5000`
- `OPENAI_API_KEY=` *(optional — without a valid key or credits, the platform automatically operates in local TF-IDF / BM25 / rule-based NLP fallback mode)*
- `JWT_SECRET=` *(optional — if omitted, a random local secret is persisted in `server/.jwt_secret`, which is git-ignored)*
- `CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173`

### 2. Install Dependencies (if not already installed)
```powershell
npm run install-all
```

### 3. Run Backend & Frontend (two PowerShell terminals)

**Terminal 1 — Express Backend (`http://localhost:5000`):**
```powershell
npm run server
```

**Terminal 2 — React + Vite Frontend (`http://localhost:5173`):**
```powershell
npm run client
```

Open **http://localhost:5173** in your browser.

---

## Automated Testing & Empirical Evaluation

```powershell
# Run full unit + HTTP RBAC integration test suite (cleans up after itself)
npm test

# Run empirical evaluation benchmark & generate server/tests/evaluation_report.json
node server/tests/evaluate.js

# Build production frontend bundle
npm --prefix client run build
```

---

## Key API Endpoints

| Group | Method | Endpoint | Access |
|---|---|---|---|
| **Auth** | POST | `/api/auth/register`, `/api/auth/login` | Public |
| **Auth** | GET | `/api/auth/me`, `/api/auth/demo-accounts` | Auth / Public |
| **Profile** | GET/PUT | `/api/profile` | Public read / Auth write |
| **Profile** | GET | `/api/profile/analysis` | Public / Auth |
| **Opportunities** | GET | `/api/opportunities`, `/api/opportunities/:id` | Public |
| **Opportunities** | POST | `/api/opportunities/match`, `/api/opportunities/match-hybrid` | Public / Auth |
| **Opportunities** | POST/PUT/DELETE | `/api/opportunities`, `/api/opportunities/:id` | Admin only |
| **Teams** | GET/POST | `/api/teams`, `/api/teams/:id/join`, `/api/teams/recommend` | Public read / Auth write |
| **Mentors** | GET/POST/PUT | `/api/mentors`, `/api/mentors/match`, `/api/mentors/profile` | Mentor/Admin for edit |
| **Mentors** | GET/POST/PATCH | `/api/mentors/requests`, `/api/mentors/requests/:id` | Auth / Mentor+Admin respond |
| **Projects** | GET/POST/PATCH/DELETE | `/api/projects`, `/api/projects/:id` | Auth + Member check |
| **Workspace** | POST/PATCH/DELETE | `/api/projects/:id/tasks`, `/api/tasks/:id`, `/milestones`, `/notes` | Auth + Member check |
| **Meetings** | GET/POST/DELETE | `/api/meetings`, `/api/meetings/analyze`, `/upload`, `/:id/convert-action` | Auth for write |
| **RAG** | GET/POST/DELETE | `/api/knowledge/documents`, `/upload`, `/:id/reindex`, `/chat`, `/health` | Auth for write/chat |
| **Reports** | POST | `/api/reports` | Auth |
| **Admin** | GET/PUT/PATCH | `/api/admin/overview`, `/users`, `/opportunities`, `/reports`, `/settings`, `/activity` | Admin only |

---

## Honest Notes on AI Modes & Limitations

- **OpenAI vs. Local Fallback**: Every AI-assisted feature clearly badges whether output came from OpenAI (`openai-hybrid`, `openai-llm`, `openai-rag`) or from local deterministic algorithms (`tfidf-hybrid`, `local-nlp`, `keyword-extractive`). Local fallbacks never pretend to be LLM output.
- **Prototype Data Storage**: Uses atomic JSON file storage under `server/data/storage/` for portability and zero-dependency evaluation (not intended as a production database or vector DB at scale).
- **Scanned PDFs**: `pdf-parse` extracts embedded text layers; image-only scanned PDFs require OCR preprocessing (future scope).
- **Audio Meetings**: Meeting Intelligence currently supports pasted transcripts and `.txt` uploads; speech-to-text transcription is future scope.
- **Academic Seed Data**: Default student, mentor, and opportunity records are demonstration datasets labeled `isDemonstration: true`.
