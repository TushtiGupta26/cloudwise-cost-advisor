# CloudWise — Architecture Diagram

Export this diagram to PNG or PDF via [mermaid.live](https://mermaid.live), [mermaid.ai](https://mermaid.ai), or VS Code Mermaid Preview before uploading it to the hackathon submission form.

```mermaid
flowchart LR
    U["User / Evaluator Browser\n(Desktop & Mobile)"] -->|HTTPS| FE["Frontend SPA\nReact 18 + Vite 6 + TypeScript\nTailwind + Recharts\nVercel Hobby (Free)"]
    FE -->|"HTTPS (REST API + CORS + Bearer JWT)"| BE["Backend API\nNode.js + Express 4\nRender Free Web Service"]
    BE -->|"Mongoose 9 / mongodb+srv\n(MONGODB_URI)"| DB[("MongoDB Atlas M0\n(Free Forever, 512 MB)\nCollections: users, scenarios\nAuto-seeded: evaluator@abes.ac.in\nIP Access: 0.0.0.0/0")]
    GH["GitHub Public Repo\nSource + Commits"] -.->|"Auto-deploy frontend"| FE
    GH -.->|"Auto-deploy backend + commit SHA"| BE
    EVAL["Hackathon Evaluator"] -->|"GET /health"| BE
```

## Layer Summary

| Layer | Technology | Hosting Platform | Cloud Service Model | Why Chosen |
|---|---|---|---|---|
| **Presentation Layer (Frontend)** | React 18, Vite 6, TypeScript, Tailwind CSS, Recharts, jsPDF | Vercel Hobby (Free) | PaaS | Global CDN, automatic HTTPS, zero server management, instant SPA & API rewrites via `vercel.json` |
| **Application Layer (Backend)** | Node.js, Express 4, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit` | Render Free Web Service | PaaS | Stateless REST API hosting, native `GET /health` check, auto-injects `RENDER_GIT_COMMIT` |
| **Database Layer** | MongoDB Atlas M0 Free Cluster (Mongoose 9, collections: `users`, `scenarios`, with auto-seeded evaluator account `evaluator@abes.ac.in` and `0.0.0.0/0` IP access for Render) | MongoDB Atlas (Free Forever, 512 MB) | PaaS / DBaaS | Persistent managed NoSQL database configured via `MONGODB_URI`, survives Render Free restarts and sleeps with no card required |
| **Object Storage** | Not needed | N/A | N/A | Scenario PDF reports are generated client-side in the browser with `jsPDF` (zero storage cost) |
| **Source Control** | Git | GitHub (Public Repo) | SaaS | Version control, verified commit history, automatic deploy hooks to Vercel and Render |

## Request & Deployment Flow
1. **Browser → Vercel:** Users load the React SPA over HTTPS. `vercel.json` rewrites `/api/*` and `/health` to Render and routes all other paths to `/index.html`.
2. **Vercel / Browser → Render:** Requests hit the stateless Express API with REST JSON, CORS protection (`CORS_ORIGIN`), and `Authorization: Bearer <JWT>` for protected routes.
3. **Render → MongoDB Atlas:** Mongoose connects over `mongodb+srv` using `MONGODB_URI` (`maxPoolSize: 10`), stores `users` and `scenarios` documents, seeds `evaluator@abes.ac.in` with 2 starter scenarios on first boot, and responds to `GET /health` via `admin().ping()`.
4. **GitHub → Vercel & Render:** Pushing to the public repository automatically builds and deploys both services and updates the commit SHA reported by `/health`.
