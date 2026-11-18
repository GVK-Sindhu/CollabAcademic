# AI-Powered Academic Opportunity Matching, Team Formation and Intelligent Collaboration Platform

**B.Tech Computer Science & Engineering — Final Year Capstone Project**  
**Project Status:** Functional Working Implementation

---

## 1. Project Overview

Academic environments often suffer from fragmented communication where students miss competitive opportunities (hackathons, research fellowships, internships) aligned with their technical skill sets. Simultaneously, forming complementary capstone project teams is typically reduced to peer friendship rather than optimal competency coverage.

This project implements an intelligent, formal, and deterministic platform that provides:
1. **Academic Opportunity Matching:** Computes a transparent, baseline skill-match score and identifies actionable skill gaps.
2. **Algorithmic Team Formation:** Uses a greedy skill-coverage heuristic to select distinct student profiles that maximize project skill coverage while balancing preferred roles and availability.
3. **Faculty & Industry Mentor Matching:** Suggests research advisors based on domain overlap and guidance capacity.
4. **Project Collaboration Workspace:** Delivers persistent task scheduling and milestone tracking.

> **Demonstration Notice:** In accordance with university project review standards, all demonstration datasets (students, opportunities, and mentors) are clearly identified as simulated demonstration data. The matching algorithm relies on a transparent mathematical baseline and does not make unsubstantiated claims regarding pre-trained black-box LLMs.

---

## 2. Technology Stack & Ports

- **Frontend:** React 18, Vite 5, Plain CSS (Formal Academic Design System)
  - Port: `http://localhost:5173`
- **Backend:** Node.js, Express 4, Native File I/O
  - Port: `http://localhost:5000`
- **Language:** JavaScript (ES6+ / CommonJS Backend, ESM Frontend)
- **Data Architecture:** Dual-layer storage separating immutable seed baselines (`server/data/seed/`) from mutable, atomic file-persisted runtime stores (`server/data/storage/`).
- **Communication:** Native Fetch API with CORS integration.

---

## 3. Directory Structure

```
finalyear_project/
├── package.json                 # Root npm scripts orchestration
├── README.md                    # Project documentation & review report
├── client/                      # React + Vite Frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js           # Port 5173 configuration & proxy
│   └── src/
│       ├── main.jsx
│       ├── App.jsx              # Navigation controller & global profile state
│       ├── components/
│       │   ├── Sidebar.jsx      # Left academic navigation sidebar
│       │   ├── Header.jsx       # Header with live API heartbeat & active student pill
│       │   ├── SkillBadge.jsx   # Matched / missing skill tag component
│       │   ├── Alert.jsx        # Standardized feedback banners
│       │   └── Icons.jsx        # SVG icons (formal, no emojis)
│       ├── pages/
│       │   ├── Dashboard.jsx    # System metrics, top matches, recent catalog
│       │   ├── Profile.jsx      # Student profile form, validation & live preview
│       │   ├── Opportunities.jsx# 10 opportunities, category filter & matcher
│       │   ├── TeamFormation.jsx# Greedy team engine with dynamic project presets
│       │   ├── Mentors.jsx      # 4 demo faculty/industry mentors with ranking
│       │   └── Workspace.jsx    # Capstone deliverables & persistent task board
│       ├── services/
│       │   └── api.js           # Centralized Fetch API client
│       └── styles/
│           └── index.css        # Navy Blue (#1E3A6C), Mint Green (#4CAF50), Gold palette
└── server/                      # Node.js + Express Backend
    ├── package.json
    ├── server.js                # Server bootstrap on port 5000
    ├── app.js                   # Express application, CORS & error handling
    ├── data/
    │   ├── seed/                # Immutable demonstration datasets
    │   │   ├── defaultProfile.json
    │   │   ├── opportunities.json   # 10 verified academic opportunities
    │   │   ├── students.json        # 10 diverse candidate profiles
    │   │   ├── mentors.json         # 4 faculty / industry advisors
    │   │   └── projects.json        # Capstone projects & initial deliverables
    │   └── storage/             # File-based runtime persistence (auto-created)
    │       ├── profile.json     # Persisted user edits
    │       └── projects.json    # Persisted tasks and statuses
    ├── routes/
    │   ├── health.js            # GET /api/health
    │   ├── dashboard.js         # GET /api/dashboard
    │   ├── profile.js           # GET /api/profile, PUT /api/profile
    │   ├── opportunities.js     # GET /api/opportunities, POST /api/opportunities/match
    │   ├── students.js          # GET /api/students
    │   ├── teams.js             # POST /api/teams/recommend
    │   ├── mentors.js           # GET /api/mentors, POST /api/mentors/match
    │   ├── projects.js          # GET /api/projects, POST /api/projects/:id/tasks
    │   └── tasks.js             # PATCH /api/tasks/:id
    ├── services/
    │   ├── storageService.js    # Atomic JSON read/write persistence engine
    │   ├── matchingService.js   # Deterministic baseline opportunity matching
    │   ├── teamFormationService.js # Greedy skill-coverage team heuristic
    │   └── mentorService.js     # Faculty expertise ranking
    └── tests/
        └── verify.js            # Automated backend verification suite
```

---

## 4. Installation & Startup Instructions

### Prerequisites
- Node.js (v18.x or v20.x recommended)
- npm (v9.x or v10.x)
- Windows PowerShell or command prompt

### Step 1: Install Dependencies
Open a terminal in the root directory `d:\projects\finalyear_project`:

```powershell
# Install server dependencies
cd server
npm install
cd ..

# Install client dependencies
cd client
npm install
cd ..
```

*(Alternatively, run `npm run install-all` from the project root).*

---

### Step 2: Start the Backend Server
In Terminal 1 (from `d:\projects\finalyear_project`):

```powershell
npm run server
```
*The Express server will start at `http://localhost:5000`.*  
*Verify health check at: `http://localhost:5000/api/health`.*

---

### Step 3: Start the Frontend Client
In Terminal 2 (from `d:\projects\finalyear_project`):

```powershell
npm run client
```
*Vite will start the client at `http://localhost:5173`.*  
Open your browser and navigate to: `http://localhost:5173`.

---

### Step 4: Run the Automated Verification Suite
To verify the matching algorithms, edge case handling, and file persistence without starting the browser:

```powershell
npm run test
```
*(Executes `node server/tests/verify.js`)*

---

## 5. Algorithmic Formulations

### A. Baseline Opportunity Matching Formula
For each opportunity $O$ requiring skill set $S_{req}$ and a student with skill set $S_{stu}$:

$$\text{Match Score} = \begin{cases} 
100\% & \text{if } |S_{req}| = 0 \text{ (Open Prerequisite)} \\ 
\operatorname{round}\left( \frac{|S_{req} \cap S_{stu}|}{|S_{req}|} \times 100 \right) & \text{otherwise}
\end{cases}$$

- **Matched Skills:** $S_{req} \cap S_{stu}$
- **Missing Skills (Skill Gap):** $S_{req} \setminus S_{stu}$
- Skill comparisons are canonicalized using normalized aliases (e.g. `React.js` $\to$ `react`, `py` $\to$ `python`, `ml` $\to$ `machine learning`).

---

### B. Greedy Skill-Coverage Team Recommendation Heuristic
Given project requirements:
- Required skills $R$
- Target team size $K$
- Candidate student pool $C = \{c_1, c_2, \dots, c_N\}$

In each iteration $t \in [1, K]$:
1. Calculate candidate marginal coverage:
   $$\Delta S(c_i) = \text{Skills}(c_i) \cap U_{t-1}$$
   where $U_{t-1}$ is the set of project skills not yet covered by previously selected team members.
2. Calculate composite selection score:
   $$\text{Score}(c_i) = 100 \cdot |\Delta S(c_i)| + 10 \cdot |\text{Skills}(c_i) \cap R| + \text{RoleBonus}(c_i) + \text{AvailabilityWeight}(c_i)$$
3. Pick $c^* = \arg\max_{c \in C_{avail}} \text{Score}(c)$.
4. Add $c^*$ to team, remove $c^*$ from available pool $C_{avail}$ (guaranteeing **distinct students**), and update uncovered skills:
   $$U_t = U_{t-1} \setminus \text{Skills}(c^*)$$
5. Repeat until $K$ members are selected or pool is exhausted.
6. The engine outputs: Selected team, Step-by-step selection explanations, covered skills, and uncovered skill gaps.

---

## 6. API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service uptime and milestone status |
| `GET` | `/api/dashboard` | Aggregated counts, top matches, and recent feeds |
| `GET` | `/api/profile` | Retrieves current saved student profile |
| `PUT` | `/api/profile` | Validates & persists student profile to disk |
| `GET` | `/api/opportunities` | Lists opportunities with `category` and `search` query filtering |
| `GET` | `/api/opportunities/:id` | Returns single opportunity record |
| `POST` | `/api/opportunities/match` | Runs baseline skill-match against profile or custom skills |
| `GET` | `/api/students` | Lists demonstration student candidate roster (10 profiles) |
| `POST` | `/api/teams/recommend` | Runs greedy team formation with custom requirements |
| `GET` | `/api/mentors` | Lists 4 demonstration faculty & industry mentors |
| `POST` | `/api/mentors/match` | Ranks mentors by project skills and research domain |
| `GET` | `/api/projects` | Lists collaboration workspace projects |
| `GET` | `/api/projects/:id/tasks` | Returns tasks for specific project |
| `POST` | `/api/projects/:id/tasks` | Adds a new project task with file persistence |
| `PATCH` | `/api/tasks/:id` | Updates task status (`Todo`, `In Progress`, `Completed`) |

---

## 7. College Review Feature Status

### Implemented Core Features
- [x] Express backend server with modular routes and services.
- [x] React + Vite frontend with formal Navy Blue/Mint Green academic theme.
- [x] Dual-layer storage (immutable seed data + atomic file-based persistence in `data/storage/`).
- [x] Student profile editor with multi-skill tag manager, validation, and disk persistence.
- [x] 10 realistic demonstration academic opportunities (Hackathons, Internships, Competitions, Fellowships).
- [x] Opportunity search, category filtering, and transparent baseline match formula calculation.
- [x] 10 diverse demonstration student profiles with distinct skills, roles, and availability.
- [x] Greedy skill-coverage team formation algorithm with preset buttons demonstrating dynamic adaptation.
- [x] Guaranteed distinct student selection and strict team size enforcement.
- [x] 4 faculty and industry mentor profiles with expertise ranking.
- [x] Capstone collaboration workspace with task creation and inline status dropdown persistence.
- [x] Automated backend verification test suite (`server/tests/verify.js`).

### Planned Modules (Phase 2 & Phase 3 Roadmap)
- [ ] Real-time meeting audio transcription pipeline (WebRTC + Whisper integration).
- [ ] RAG (Retrieval-Augmented Generation) academic document search assistant.
- [ ] Multi-tenant JWT authentication and university single sign-on (SSO).
- [ ] Genetic algorithm comparison benchmark against the greedy baseline.

---

## 8. Summary for Project Evaluators

This project provides an authentic engineering artifact ready for evaluation. All algorithms execute in real time on the local Express server, and all frontend actions are connected to real backend endpoints.
