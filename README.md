# Tripee

Tripee is a full-stack travel + culture web app with:
- a React/Vite frontend (glassmorphism UI, multi-theme support),
- an Express + MongoDB backend API,
- a Python FastAPI ML microservice for image embedding/search,
- optional Docker Compose orchestration for local dev.

This README reflects the current implementation in this repository.

---

## What Tripee does (current)

- User authentication with email/password (JWT access + refresh tokens)
- Artifact discovery and filtering
- Places listing and search
- Visual search by image upload (`/images/search`)
- Trip creation and trip budget tracking
- Favorites saved in browser localStorage
- Profile and settings management (client-side settings + theme + local data reset)
- Admin API endpoints for moderation and dashboard operations

---

## Monorepo structure

```
Tripee/
  client/        # React 19 + Vite 7 frontend
  server/        # Express API + MongoDB models/routes
  ml-service/    # FastAPI service for embeddings/search support
  docker-compose.yml
  start.bat
  stop.bat
```

---

## Runtime architecture

Frontend (`client`) → Backend API (`server`) → MongoDB/Redis/MinIO + ML service (`ml-service`)

### Default ports

- Frontend: `5173`
- Backend API: `4000`
- ML service: `8000`
- MongoDB: `27017`
- Redis: `6379`
- MinIO API: `9000`
- MinIO Console: `9001`

---

## Frontend details (actual implementation)

### Tech stack

- React 19
- Vite 7
- React Router 7
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Framer Motion
- Recharts
- React Query (`@tanstack/react-query`)
- Axios
- React Hot Toast
- Lucide icons

### Frontend providers and app shell

`client/src/main.jsx` provider chain:

1. `QueryClientProvider`
2. `BrowserRouter`
3. `ThemeProvider`
4. `AuthProvider`
5. `App`

`App` uses:
- fixed glass navbar,
- `main` offset for navbar spacing,
- route-level `AnimatePresence` transitions,
- `ProtectedRoute` guard for authenticated pages.

### Theme system

Implemented in `client/src/context/ThemeContext.jsx` with `data-theme` on `<html>`.

Available themes:
- `dark`
- `light`
- `beach`
- `mountain`

Theme token definitions and global styling are in `client/src/index.css`.

---

## Frontend routes and pages (current)

| Route | Access | Page | What it does |
|---|---|---|---|
| `/` | Public | Home | Landing page with hero, features, stats, CTA |
| `/login` | Public | Login | Email/password auth form, demo credentials section |
| `/register` | Public | Register | Registration form with validation |
| `/explore` | Public | Explore | Artifact browsing, search, category chips, favorite toggle |
| `/places` | Auth | Places | Search and list cultural places/museums |
| `/visual-search` | Auth | VisualSearch | Drag/drop or file upload, visual similarity results |
| `/my-trips` | Auth | MyTrips | Create trips, view trip list, budget chart + meters |
| `/favorites` | Auth | Favorites | Favorite artifact cards stored in localStorage |
| `/profile` | Auth | Profile | User identity view, account cards, logout/actions |
| `/settings` | Auth | Settings | Theme selection, API URL view, clear local data |

> Note: Login UI links to `/forgot-password`, but that route is not yet defined in `App.jsx`.

---

## Page → component mapping (detailed)

### Home (`client/src/pages/Home.jsx`)
- Layout: `PageTransition`
- Components: `GlassCard`
- UI blocks: hero, floating artifact card, features grid, stats grid, CTA

### Login (`client/src/pages/Login.jsx`)
- Components: `GlassCard`, `InputField`, `Button`
- Hooks/context: `useAuth()` (`login`), `useNavigate()`

### Register (`client/src/pages/Register.jsx`)
- Components: `GlassCard`, `InputField`, `Button`
- Hooks/context: `useAuth()` (`register`), `useNavigate()`
- Client validation: password length and confirm-password check

### Explore (`client/src/pages/Explore.jsx`)
- Layout: `PageTransition`
- Components: `DestinationCard`, `LoadingSkeleton`
- Data source: `artifactAPI.getAll`
- Local features: category filter + search text filter + favorites localStorage sync

### Places (`client/src/pages/Places.jsx`)
- Layout: `PageTransition`
- Components: `InputField`, `Button`, `GlassCard`, `LoadingSkeleton`
- Data source: `placeAPI.getAll`

### VisualSearch (`client/src/pages/VisualSearch.jsx`)
- Layout: `PageTransition`
- Components: `GlassCard`, `Button`, `LoadingSkeleton`
- Data source: `imageAPI.search` (`POST /images/search`)
- UX: drag/drop upload, preview, similarity result cards

### MyTrips (`client/src/pages/MyTrips.jsx`)
- Layout: `PageTransition`
- Components: `ChartCard`, `BudgetMeter`, `TripAccordion`, `Modal`, `InputField`, `Button`, `GlassCard`, `LoadingSkeleton`
- Data source: `tripAPI.getAll`, `tripAPI.create`
- Visualization: Recharts pie chart for budget distribution

### Favorites (`client/src/pages/Favorites.jsx`)
- Layout: `PageTransition`
- Components: `GlassCard`, `Button`, `LoadingSkeleton`
- Data source: `artifactAPI.getById` for IDs from localStorage key `favoriteArtifactIds`

### Profile (`client/src/pages/Profile.jsx`)
- Layout: `PageTransition`
- Components: `GlassCard`, `Button`
- Context: `useAuth()` (`user`, `logout`)

### Settings (`client/src/pages/Settings.jsx`)
- Layout: `PageTransition`
- Components: `GlassCard`, `Button`, `ThemeSwitcher`
- Local action: clears auth/user/favorites data from localStorage

---

## Shared UI component catalog

In `client/src/components/ui/`:

- `Button` – variants (`primary`, `secondary`, `accent`, `ghost`, `danger`, `outline`) and sizes
- `GlassCard` – reusable glassmorphism card with optional motion effects
- `DestinationCard` – artifact card used in Explore
- `InputField` – labeled input with icon/error styling
- `LoadingSkeleton` – card/line/avatar skeleton loaders
- `Modal` – animated modal wrapper
- `ThemeSwitcher` – compact and full variants for theme selection
- `BudgetMeter` – spent-vs-total progress bar with status color
- `TripAccordion` – collapsible trip row/details renderer
- `ChartCard` – chart container card with title/subtitle

Layout component:
- `client/src/components/layout/PageTransition.jsx` – page-level motion wrapper

Navigation component:
- `client/src/components/Navbar.jsx` – fixed navbar, route links, profile dropdown, mobile menu, theme switcher

---

## Backend details (actual implementation)

### Tech stack

- Node.js + Express
- MongoDB + Mongoose
- Redis (`ioredis`)
- Bull queue
- Passport (Google OAuth)
- JWT auth
- Multer upload middleware
- AWS SDK S3-compatible storage (MinIO in local compose)
- Sharp image preprocessing

### API mount points

Mounted in `server/index.js` under `/api/v1`:

- `/auth`
- `/artifacts`
- `/images`
- `/trips`
- `/reviews`
- `/places`
- `/admin`

### Backend route summary

#### Auth (`server/routes/auth.js`)
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/google`
- `GET /auth/google/callback`
- `POST /auth/forgot-password`
- `POST /auth/reset-password`

#### Artifacts (`server/routes/artifacts.js`)
- `GET /artifacts`
- `GET /artifacts/:id`
- `POST /artifacts` (admin)
- `PUT /artifacts/:id` (admin)
- `DELETE /artifacts/:id` (admin, soft archive)
- `GET /artifacts/:id/related`
- `GET /artifacts/:id/images`

#### Images (`server/routes/images.js`)
- `POST /images/upload` (auth)
- `GET /images/:imageId/status` (auth)
- `POST /images/search`
- `DELETE /images/:imageId` (owner/admin)

#### Trips (`server/routes/trips.js`)
- `GET /trips` (auth)
- `POST /trips` (auth)
- `GET /trips/:id` (auth)
- `PUT /trips/:id` (owner)
- `DELETE /trips/:id` (owner)
- `POST /trips/:id/items` (owner)
- `PUT /trips/:id/items/:itemId` (owner)
- `DELETE /trips/:id/items/:itemId` (owner)
- `POST /trips/:id/share` (owner)
- `GET /trips/:id/budget` (owner/shared)

#### Places (`server/routes/places.js`)
- `GET /places`
- `GET /places/nearby`
- `GET /places/:id`
- `POST /places` (admin)
- `PUT /places/:id` (admin)
- `DELETE /places/:id` (admin)

#### Reviews (`server/routes/reviews.js`)
- `GET /reviews`
- `POST /reviews` (auth)
- `GET /reviews/:id`
- `PUT /reviews/:id` (owner)
- `DELETE /reviews/:id` (owner/admin)
- `POST /reviews/:id/helpful` (auth)
- `POST /reviews/:id/report` (auth)

#### Admin (`server/routes/admin.js`)
- `GET /admin/stats`
- `GET /admin/users`
- `PUT /admin/users/:id/role`
- `PUT /admin/users/:id/status`
- `GET /admin/pending-reviews`
- `PUT /admin/reviews/:id/moderate`
- `GET /admin/pending-images`
- `PUT /admin/artifacts/:id/approve`

### API response shape used by frontend

- Success: `{ success: true, data: ... }`
- Error: `{ success: false, error: "..." }` (or framework-level error payload)

Auth response used in frontend:
- `data.user`
- `data.tokens.accessToken`
- `data.tokens.refreshToken`

---

## ML service (`ml-service`)

Current dependencies:
- `fastapi`
- `uvicorn`
- `python-multipart`
- `Pillow`
- `numpy`

The Node image search route sends image bytes to the ML service and uses returned vector data for similarity lookup.

---

## Local setup

### 1) Docker Compose (recommended)

From project root:

```bash
docker-compose up -d
docker-compose exec -T backend npm run seed
```

Or on Windows, use:

```bat
start.bat
```

Stop services:

```bat
stop.bat
```

### 2) Local without Docker

#### Backend

```bash
cd server
npm install
npm run seed
npm run dev
```

#### ML service

```bash
cd ml-service
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python main.py
```

#### Frontend

```bash
cd client
npm install
npm run dev
```

---

## Environment configuration

### Frontend

- `VITE_API_URL` (default in code: `http://localhost:4000/api/v1`)

### Backend (commonly used)

- `PORT` (default `4000`)
- `API_VERSION` (default `v1`)
- `MONGODB_URI`
- `REDIS_URL`
- `ML_SERVICE_URL`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET` (optional; falls back to `JWT_SECRET`)
- `FRONTEND_URL` and/or `FRONTEND_URLS` (comma-separated for CORS)
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `S3_BUCKET_NAME`
- `S3_ENDPOINT`

---

## Scripts

### Root
- `start.bat` – starts compose stack + tails logs
- `stop.bat` – stops compose stack

### Frontend (`client/package.json`)
- `npm run dev`
- `npm run build`
- `npm run preview`
- `npm run lint`

### Backend (`server/package.json`)
- `npm run dev`
- `npm start`
- `npm run seed`

---

## Current status notes

- Frontend has been migrated to Tailwind v4 + glassmorphism component system.
- Old page-specific CSS files were removed; styling is centralized via Tailwind classes + `index.css` tokens.
- Visual search endpoint used by frontend is `POST /api/v1/images/search`.

---

If you update routes, UI composition, or API contracts, update this README in the same PR to keep it accurate.
