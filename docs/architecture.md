# CloudWise — Architecture Diagram

Export this diagram to PNG or PDF via [mermaid.live](https://mermaid.live) or VS Code Mermaid Preview before uploading it to the hackathon submission form.

```mermaid
flowchart LR
    U[User / Evaluator Browser\nDesktop & Mobile] -->|HTTPS| FE[Frontend SPA\nReact + Vite + Recharts\nVercel Hobby - Free]
    FE -->|REST JSON + CORS\nAuthorization: Bearer JWT| BE[Backend API\nNode.js + Express\nRender Free Web Service]
    BE -->|SSL Pool / pg\nDATABASE_URL env var| DB[(PostgreSQL Database\nNeon Free or Supabase Free)]
    GH[Public GitHub Repo\nSource + Commits] -.->|Auto-deploy frontend| FE
    GH -.->|Auto-deploy backend + commit SHA| BE
    EVAL[Hackathon Evaluator] -->|GET /health| BE
```

## Layer Summary

| Layer | Technology | Hosting Platform | Cloud Service Model | Why Chosen |
|---|---|---|---|---|
| Frontend (UI) | React + Vite + TypeScript + Tailwind + Recharts + jsPDF | Vercel Hobby (or Netlify Free) | PaaS | Global CDN, automatic HTTPS, zero server management, instant SPA rewrites via `vercel.json` |
| Backend (API) | Node.js + Express + JWT + bcryptjs | Render Free | PaaS | Easy Express container deployment, native `GET /health` check, auto-injects `RENDER_GIT_COMMIT` |
| Database | PostgreSQL (`users`, `scenarios` tables) | Neon Free (or Supabase Free) | PaaS / DBaaS | Serverless Postgres with `DATABASE_URL` env var, scale-to-zero, persistent across backend restarts |
| Object Storage | Not needed | N/A | N/A | PDF reports are generated client-side with jsPDF (zero storage cost) |
| Source Control | Git | GitHub (Public) | SaaS | Version control, commit history, CI/CD deploy hooks |
