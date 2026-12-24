# CloudWise

## 1. Project Overview
- **Project Name:** CloudWise
- **Student Name:** `[YOUR FULL NAME]`
- **University Roll Number:** `[YOUR FULL ROLL NUMBER — ending in 52]`
- **Section:** `[CSE 1 / CSE 2 / CSE 3 / CSE AIML / CSE DS]`
- **Problem Chosen:** Problem 2 — CloudWise (Service-Model & Cost Advisor)
- **Summary (≤ 15 words):** Advises startups on cloud models, simulated ABES pricing, and 24-hour elastic scaling.

---

## 2. System Parameters
Every system parameter and ABES Cloud price lives in a single config file:
**[`backend/config/systemParams.js`](backend/config/systemParams.js)**

| Parameter | Value | Description |
|---|---|---|
| Target utilisation | `70%` (`0.70`) | Headroom per instance before scaling out |
| Minimum instances | `1` | Running at every hour, even at 0 req/s |
| Scale-up delay | `1 hour` | New instances serve traffic starting the next hour |
| Billing month | `30 days (720 hrs)` | Used for all monthly cost calculations |

Formula: `instancesNeeded = max(minInstances, ceil(reqPerSec ÷ (instanceCapacity × targetUtilisation)))`

> **Note:** The Problem 2 PDF specifies shared system parameters for all students rather than a roll-number-calculated variant. The roll-number suffix (`52`) is configurable via `ROLL_NO` for `GET /health`.

---

## 3. Technical Architecture

```mermaid
flowchart LR
    U[User / Evaluator Browser\nDesktop & 375px Mobile] -->|HTTPS| FE[Frontend SPA\nReact + Vite + Tailwind + Recharts\nVercel Hobby]
    FE -->|REST JSON + CORS\nBearer JWT| BE[Backend API\nNode.js + Express\nRender Free]
    BE -->|SSL Pool / pg\nDATABASE_URL| DB[(PostgreSQL Database\nNeon Free / Supabase Free)]
    GH[Public GitHub Repository] -.->|Auto-deploy| FE
    GH -.->|Auto-deploy + Commit SHA| BE
    EVAL[Evaluator] -->|GET /health| BE
```

| Layer | Where It Runs | Service Model | Why |
|---|---|---|---|
| **Frontend (UI)** | Vercel Hobby (or Netlify Free) | **PaaS** | Zero-ops SPA hosting with global CDN, HTTPS, and automatic Git deploys |
| **Backend (API)** | Render Free Web Service | **PaaS** | Stateless Express API with native `/health` check and auto-injected `RENDER_GIT_COMMIT` |
| **Database** | Neon Free (or Supabase Postgres Free) | **PaaS (DBaaS)** | Managed serverless PostgreSQL storing `users` and `scenarios` persistently |
| **Object Storage** | Not needed | — | Scenario PDF reports are generated client-side in the browser via jsPDF |
| **Source Control** | GitHub (Public Repo) | **SaaS** | Managed version control, commit history, and CI/CD webhooks |

---

## 4. Proof of Zero Cost
| Service | Free Tier Used | Card Required? |
|---|---|---|
| GitHub | Free public repository | No |
| Vercel Hobby (or Netlify Free) | 100 GB bandwidth/mo, personal project | No |
| Render Free | 750 instance hours/mo free web service | No |
| Neon Free (or Supabase Free) | 1 GB Postgres / 100 compute-hrs (no expiry) | No |

**Confirmation:** *No credit or debit card was entered on any platform, and no paid plan or pay-as-you-go upgrade was started.*

---

## 5. Scaling to 800 Users
If all **800 students** open CloudWise simultaneously:
1. **Frontend (Vercel CDN):** Handles 800 concurrent static bundle loads effortlessly via edge caching with zero bottleneck.
2. **What fails first:** **Render Free** (single shared CPU / 512 MB RAM container, 15-min idle sleep cold start ~30–60s) and the `120 req/min` per-IP rate limiter (if students share campus NAT IP!). Next bottleneck is the PostgreSQL connection pool (`max: 10` connections in `db/pool.js`).
3. **How elasticity fixes it:**
   - **Frontend:** Already edge-cached globally.
   - **Backend:** Move stateless Express routes to **auto-scaling horizontal instances** or **serverless functions** (e.g., Vercel Functions / Azure App Service scale-out) behind a load balancer, plus keep-alive or higher minimum instance count to eliminate cold starts.
   - **Database:** Enable **PgBouncer / Neon connection pooling** so hundreds of short-lived serverless connections multiplex safely onto Postgres.
   - **Rate limit:** Tune limits per authenticated user ID instead of shared campus IP.

---

## 6. Setup and API

### Local Setup
```bash
# 1. Start Backend
cd backend
cp .env.example .env
# Edit .env: paste your Neon/Supabase DATABASE_URL (or set USE_LOCAL_MOCK_DB=true for offline dev only)
npm install
npm test        # runs unit tests verifying every PDF rule & edge case
npm run dev     # runs on http://localhost:4000

# 2. Start Frontend (new terminal)
cd ../frontend
cp .env.example .env.local
npm install
npm run dev     # runs on http://localhost:5173
```

### Environment Variables (`.env.example` names only)
- **Backend (`backend/.env.example`):** `PORT`, `ROLL_NO`, `GIT_COMMIT`, `DATABASE_URL`, `DATABASE_SSL`, `JWT_SECRET`, `CORS_ORIGIN`, `EVALUATOR_EMAIL`, `EVALUATOR_PASSWORD`, `EVALUATOR_NAME`, `USE_LOCAL_MOCK_DB`
- **Frontend (`frontend/.env.example`):** `VITE_API_URL`

### Seeded Test Login for Evaluators
- **Email:** `evaluator@abes.ac.in`
- **Password:** `CloudWise@2026`
*(Auto-seeded with 2 sample scenarios on backend startup.)*

### API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Returns `{ status: "ok", service: "cloudwise-api", timestamp, roll_no, problem: 2, commit, database }` |
| `GET` | `/api/config` | Public | Returns system parameters, ABES rate card, templates, and decision rules |
| `POST` | `/api/estimate` | Public | Accepts workload JSON; returns full recommendation, cost breakdown, 24h elasticity simulation, mixed plan, & break-even analysis |
| `POST` | `/api/auth/register` | Public | Creates a new user account and returns `{ token, user }` |
| `POST` | `/api/auth/login` | Public | Authenticates user and returns `{ token, user }` |
| `GET` | `/api/auth/me` | Bearer JWT | Returns current authenticated user |
| `GET` | `/api/scenarios` | Bearer JWT | Lists saved scenarios for the logged-in user |
| `POST` | `/api/scenarios` | Bearer JWT | Server-validates & persists a scenario in PostgreSQL |
| `GET` | `/api/scenarios/:id` | Public | Fetches a single shareable scenario report (`/scenario/:id`) |
| `DELETE` | `/api/scenarios/:id` | Bearer JWT | Deletes an owned scenario |

#### Sample `POST /api/estimate` Request
```bash
curl -X POST https://<your-backend-url>/api/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "users": 450,
    "storageGb": 80,
    "dataOutGb": 350,
    "osControlNeeded": false,
    "dataOnCampus": false,
    "sharedInstitution": false,
    "spikePercent": 0,
    "hourlyRps": [25,12,8,6,8,15,25,45,70,90,140,260,390,340,180,95,110,160,310,460,420,290,140,60]
  }'
```

---

## 7. Important Links
- **Live Frontend Demo:** `[ADD YOUR VERCEL / NETLIFY URL]`
- **Backend `/health`:** `[ADD YOUR RENDER /health URL]`
- **Public GitHub Repo:** `[ADD YOUR GITHUB REPO URL]`
- **Demo Video (2–3 min):** `[ADD YOUR UNLISTED YOUTUBE / DRIVE LINK]`
- **Viva Logic Guide:** [`LOGIC_EXPLANATION.md`](LOGIC_EXPLANATION.md)

---

## 8. Declaration
This project is my own individual work completed within the 48-hour hackathon window, and I understand and can explain every file, formula, and rule in this repository.

**AI Tools Used:**
- `[PLACEHOLDER: List the AI tool(s) used and what you used them for — e.g., "Used Antigravity / Gemini for scaffolding boilerplate, reviewing edge-case formulas, and drafting README documentation. All logic verified manually and tested with unit tests."]`
