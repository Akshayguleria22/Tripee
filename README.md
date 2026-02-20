# Tripee

Tripee is a full-stack travel and cultural discovery platform with:
- Trip planning and budget tracking
- Places and cultural artifacts discovery
- Visual search (ML embeddings)
- AI-assisted recommendations

## Tech Stack

- Frontend: React + Vite (`client/`)
- Backend API: Node.js + Express + MongoDB (`server/`)
- ML Service: FastAPI + CLIP (`ml-service/`)
- Optional cache/queue: Redis

## Monorepo Structure

```text
Tripee/
├─ client/       # Web app (Vercel-ready)
├─ server/       # API (Render-ready)
├─ ml-service/   # ML service (Hugging Face Spaces-ready)
├─ render.yaml   # Render blueprint for backend
├─ DEPLOYMENT.md # Detailed cloud deployment guide
└─ README.md
```

## Quick Start (Without Docker)

### 1) Backend

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

Backend runs on `http://localhost:4000` by default.

### 2) ML Service

```bash
cd ml-service
pip install -r requirements.txt
python app.py
```

ML service runs on `http://localhost:7860` by default.

### 3) Frontend

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Frontend runs on `http://localhost:5173`.

## Environment Variables

### Frontend (`client/.env`)

```env
VITE_API_URL=http://127.0.0.1:4000/api/v1
```

### Backend (`server/.env`)

Minimum for local run:

```env
PORT=4000
API_VERSION=v1
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/
ML_SERVICE_URL=http://127.0.0.1:7860
FRONTEND_URL=http://localhost:5173
```

Optional:
- `REDIS_URL` (if set, queue/cache are enabled)
- OAuth keys (Google/GitHub)
- `GROQ_API_KEY`

## Deployment (Recommended Free Setup)

- Frontend: Vercel (`client/`)
- Backend: Render (`server/` + `render.yaml`)
- ML Service: Hugging Face Spaces (`ml-service/`)

Full steps: [DEPLOYMENT.md](DEPLOYMENT.md)

## Docker Files — Do You Need Them?

Short answer: **No, Docker is optional for this project.**

If you delete Docker files (`docker-compose.yml`, Dockerfiles, `start.bat`, `stop.bat`):
- ✅ App still works with normal local commands (`npm`, `python`) and cloud deploys (Vercel/Render/HF)
- ✅ No runtime feature is lost in production
- ❌ You lose one-command local container setup and reproducible containerized dev environment

So if you do not want Docker, you can safely keep working without those files.

## When To Keep Docker

Keep Docker only if you want:
- Local services started together (frontend + backend + ml + redis)
- Team-wide consistent environment
- Easy migration to container platforms later

## Troubleshooting

- Blank destination images: fixed by using `images.unsplash.com` URLs (not deprecated `source.unsplash.com`)
- Atlas/Redis timeouts on some networks: project is configured to prefer IPv4 where needed
- Redis unavailable: backend continues gracefully; only caching/background queues are reduced
