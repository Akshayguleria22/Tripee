# Tripee

Tripee is a full-stack travel and cultural discovery platform with trip planning, artifact exploration, visual search, and AI-powered insights.

## Free Cloud Architecture

- Frontend: Vercel (`client/`)
- Backend API: Render free web service (`server/`)
- ML Service: HuggingFace Spaces (`ml-service/`)
- Database: MongoDB Atlas
- Cache/Queue: Redis Cloud (`rediss://`)

```mermaid
graph TD
  A[Vercel Frontend] --> B[Render API]
  B --> C[(MongoDB Atlas)]
  B --> D[(Redis Cloud)]
  B --> E[HuggingFace Space ML]
  B --> F[External APIs]
```

## Monorepo Structure

```text
Tripee/
├─ client/                # Vercel-deployed Vite frontend
│  ├─ vercel.json
│  └─ .env.example
├─ server/                # Render-deployed Node API
│  └─ .env.example
├─ ml-service/            # HuggingFace FastAPI app
│  ├─ app.py
│  ├─ main.py
│  └─ requirements.txt
├─ render.yaml            # Render blueprint
└─ .env.example           # Cloud deployment env template
```

## Required Environment Variables

### Frontend (`client/.env`)

```env
VITE_API_URL=https://tripee-api.onrender.com/api/v1
```

### Backend (`server/.env`)

```env
PORT=10000
API_VERSION=v1
MONGODB_URI=mongodb+srv://...
REDIS_URL=rediss://default:password@host:port
ML_SERVICE_URL=https://USERNAME-tripee-ml.hf.space
FRONTEND_URL=https://tripee.vercel.app
FRONTEND_URLS=https://tripee.vercel.app
```

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for end-to-end free-tier deployment steps.

## Notes

- Business logic is unchanged; only deployment/networking behavior is adapted.
- Visual search now supports ML timeout/retry, Redis caching, and metadata fallback.
- Redis is optional at runtime; app continues gracefully when unavailable.
