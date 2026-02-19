# Tripee Free-Tier Deployment Guide

## Target Platforms

- Frontend: Vercel
- Backend API: Render (free web service)
- ML Service: HuggingFace Spaces (FastAPI)
- Database: MongoDB Atlas
- Cache/Queue: Redis Cloud

## 1) HuggingFace Space (ML)

1. Create a new HuggingFace Space (SDK: Python / Gradio-free custom app runtime).
2. Upload contents of `ml-service/`.
3. Ensure `app.py` exists and runs port `7860`.
4. Add Space variables if needed:
   - `BACKEND_URL=https://tripee-api.onrender.com`
5. Deploy and verify:
   - `https://USERNAME-tripee-ml.hf.space/health`

## 2) Render (Backend)

1. Connect repo to Render.
2. Use `render.yaml` or configure manually:
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
3. Set backend env vars from `server/.env.example`:
   - `PORT=10000`
   - `MONGODB_URI=mongodb+srv://...`
   - `REDIS_URL=rediss://default:<password>@<host>:<port>`
   - `ML_SERVICE_URL=https://USERNAME-tripee-ml.hf.space`
   - `FRONTEND_URL=https://YOUR_APP.vercel.app`
   - `FRONTEND_URLS=https://YOUR_APP.vercel.app`
4. Verify health:
   - `https://tripee-api.onrender.com/health`

## 3) Vercel (Frontend)

1. Import `client/` as a Vercel project.
2. Build settings are already defined in `client/vercel.json`.
3. Add env variable:
   - `VITE_API_URL=https://tripee-api.onrender.com/api/v1`
4. Deploy and verify app loads.

## 4) OAuth Callback URLs

Update provider console callbacks to backend Render URL:

- Google: `https://tripee-api.onrender.com/api/v1/auth/google/callback`
- GitHub: `https://tripee-api.onrender.com/api/v1/auth/github/callback`

## 5) Free-Tier Stability Notes

- Visual search calls ML over HTTPS with retry and timeout.
- ML vectors/responses are cached via Redis when available.
- External API responses are cached via Redis.
- If ML is unavailable, backend returns metadata-based fallback results.
