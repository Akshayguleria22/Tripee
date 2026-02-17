# Tripee

A full-stack travel and cultural discovery platform with trip planning, artifact exploration, visual search, and AI-powered insights.

## Overview

Tripee combines a modern React frontend, Node.js API, and Python ML microservice to help users:
- discover cultural artifacts and places,
- plan and manage trips with budgets,
- run image-based visual search,
- view contextual weather and nearby attractions,
- navigate with map and directions links.

## Architecture

- `client/` — React 19 + Vite 7 web app
- `server/` — Express + MongoDB API
- `ml-service/` — FastAPI embedding service (mock CLIP vectors for MVP)
- `docker-compose.yml` — local orchestration for full stack

```mermaid
graph TD
  A[React Client :5173] --> B[Express API :4000]
  B --> C[(MongoDB :27017)]
  B --> D[(Redis :6379)]
  B --> E[MinIO :9000]
  B --> F[ML Service :8000]
  B --> G[External APIs]
  G --> H[OpenWeather]
  G --> I[OpenTripMap]
  G --> J[Wikipedia]
```

## Core Features

### User Experience
- Authentication with JWT access/refresh flow
- Multi-theme UI (`dark`, `light`, `beach`, `mountain`)
- Ant Design + glass style components
- Responsive routes with protected pages

### Discovery
- Artifact browse, search, category filters, sorting
- Place browse, type filters, amenity indicators
- Detail pages for artifacts and places
- Favorites management

### Trip Planning
- Create and manage trips
- Add artifacts/places to trips
- Budget and expense tracking
- Trip-contextual filtering in Explore/Places (`All` vs selected trip)

### Visual + AI
- Visual search via image upload
- AI cultural context generation
- AI trip itinerary/suggestions endpoints

### Live Data Integrations
- Current weather + forecast (OpenWeather)
- Nearby attractions (OpenTripMap)
- Wikipedia summaries/links
- Directions URL generation (Google Maps links)
- Leaflet + OpenStreetMap map rendering

## Tech Stack

### Frontend
- React 19, React Router 7, Vite 7
- Ant Design, Framer Motion, Tailwind CSS v4
- React Query, Axios, Recharts, React Hot Toast
- Leaflet + React Leaflet

### Backend
- Node.js, Express, Mongoose
- JWT, Passport Google OAuth, Multer, Sharp
- Redis (`ioredis`), Bull queue
- AWS SDK (S3-compatible storage via MinIO in local dev)

### ML Service
- FastAPI, Uvicorn
- Pillow, NumPy
- MVP currently uses deterministic mock embeddings (CLIP-ready structure)

## Monorepo Structure

```text
Tripee/
├─ client/
├─ server/
├─ ml-service/
├─ docker-compose.yml
├─ start.bat
└─ stop.bat
```

## Getting Started

### Prerequisites
- Node.js `>=18`
- npm
- Python `3.10+`
- Docker Desktop (optional, for containerized setup)

## Option A: Local (recommended for development)

### 1) Backend
```bash
cd server
npm install
npm run dev
```

### 2) ML Service
```bash
cd ml-service
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 3) Frontend
```bash
cd client
npm install
npm run dev
```

### 4) Seed data (optional but recommended)
```bash
cd server
npm run seed
```

## Option B: Docker Compose

```bash
# from repo root
docker-compose up -d
```

Windows helpers:
- `start.bat` — starts stack, waits, and runs seed
- `stop.bat` — stops services

## Default Local URLs

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`
- ML Service: `http://localhost:8000`
- MinIO Console: `http://localhost:9001`

## Environment Variables

Create env files before running in non-Docker mode.

### `client/.env`

```env
VITE_API_URL=http://localhost:4000/api/v1
```

### `server/.env` (typical)

```env
NODE_ENV=development
PORT=4000
API_VERSION=v1

MONGODB_URI=mongodb://localhost:27017/tripee
REDIS_URL=redis://localhost:6379
ML_SERVICE_URL=http://localhost:8000

JWT_SECRET=replace-me
JWT_EXPIRES_IN=7d
JWT_REFRESH_SECRET=replace-me
JWT_REFRESH_EXPIRES_IN=30d

FRONTEND_URL=http://localhost:5173
FRONTEND_URLS=http://localhost:5173,http://localhost:5174

AWS_ACCESS_KEY_ID=minioadmin
AWS_SECRET_ACCESS_KEY=minioadmin
AWS_REGION=us-east-1
S3_BUCKET_NAME=tripee-images
S3_ENDPOINT=http://localhost:9000

MAX_FILE_SIZE=10485760
MAX_FILES_PER_REQUEST=5

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=/api/v1/auth/google/callback

GROQ_API_KEY=
OPENWEATHER_API_KEY=
OPENTRIPMAP_API_KEY=
```

## Scripts

### Frontend (`client`)
- `npm run dev` — start Vite dev server
- `npm run build` — production build
- `npm run lint` — lint code
- `npm run preview` — preview built app

### Backend (`server`)
- `npm run dev` — start with nodemon
- `npm start` — start server
- `npm run seed` — seed database

## Key Routes

### Frontend Pages
- `/landing`
- `/plan`
- `/explore`
- `/explore/:id`
- `/places`
- `/places/:id`
- `/visual-search`
- `/my-trips`
- `/favorites`
- `/profile`
- `/settings`
- `/login`, `/register`, `/forgot-password`, `/reset-password`

### API Base
- `http://localhost:4000/api/v1`

Main groups:
- `/auth`
- `/artifacts`
- `/places`
- `/images`
- `/trips`
- `/reviews`
- `/admin`
- `/ai`
- `/external`

## Demo Credentials

After running seed:
- Admin: `admin@tripee.com` / `admin123`
- Demo: `demo@tripee.com` / `demo123`

## Project Status

Active development. Current build passes (`client` production build succeeds).

## Notes

- The ML service currently returns mock embeddings for MVP behavior and development speed.
- `server/openapi.yaml` exists but may not fully reflect all latest endpoints.
- Never commit real API secrets to GitHub. Use local env files or GitHub Secrets.

## License

This repository currently declares `ISC` in backend package metadata. Update this section if you publish under a different license.
