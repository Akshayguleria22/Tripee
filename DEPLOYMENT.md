# Tripee — Production Deployment Guide

## Architecture
```
┌─────────────┐    ┌─────────────┐    ┌─────────────────┐
│  Frontend    │───▶│  Backend    │───▶│  MongoDB Atlas   │
│  (nginx)     │    │  (Express)  │    │  (cloud DB)      │
│  Port 80     │    │  Port 4000  │    └─────────────────┘
└─────────────┘    │             │───▶┌─────────────────┐
                   │             │    │  Redis Cloud     │
                   └──────┬──────┘    └─────────────────┘
                          │
                   ┌──────▼──────┐
                   │  ML Service │
                   │  (FastAPI)  │
                   │  Port 8000  │
                   └─────────────┘
```

## Option 1: Docker Compose (VPS / self-hosted)

### Prerequisites
- Docker & Docker Compose installed
- A VPS (e.g., DigitalOcean $6/mo, Hetzner $4/mo)

### Steps
```bash
# 1. Clone and enter project
git clone <your-repo-url>
cd Tripee

# 2. Create env file
cp .env.example .env.prod
# Edit .env.prod with real values (MongoDB Atlas, Redis Cloud, etc.)

# 3. Build and start
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build

# 4. Check status
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f

# 5. Run image enrichment (one-time)
docker exec tripee-api node scripts/enrichImages.js --limit 500
```

### SSL with Caddy (recommended)
```bash
# Install Caddy and create Caddyfile
cat > Caddyfile << 'EOF'
your-domain.com {
    handle /api/* {
        reverse_proxy localhost:4000
    }
    handle {
        reverse_proxy localhost:80
    }
}
EOF

caddy start
```

---

## Option 2: Free Tier Deployment

### Frontend → Vercel (free)
```bash
cd client
npx vercel --prod
# Set env var: VITE_API_URL=https://your-backend.onrender.com/api/v1
```

### Backend → Render (free)
1. Push repo to GitHub
2. Go to render.com → New Web Service
3. Settings:
   - Build: `cd server && npm ci --only=production`
   - Start: `cd server && node index.js`
   - Env vars: Copy from .env.example

### ML Service → Railway (free tier) or HuggingFace Spaces
```bash
# Railway:
cd ml-service
railway init
railway up

# Or HuggingFace Spaces (free GPU!):
# Create a new Space with Docker SDK, copy ml-service/ contents
```

### Database → MongoDB Atlas (free M0 cluster)
Already using Atlas in development. Same connection string works.

### Cache → Redis Cloud (free 30MB)
Already using Redis Cloud in development. Same URL works.

---

## Option 3: Railway (all-in-one, free $5/mo credit)

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login and init
railway login
railway init

# Deploy each service
cd server && railway up
cd ../client && railway up
cd ../ml-service && railway up
```

---

## Environment Variables Checklist

| Variable | Required | Notes |
|----------|----------|-------|
| MONGODB_URI | ✅ | MongoDB Atlas connection string |
| REDIS_URL | ✅ | Redis Cloud URL |
| JWT_SECRET | ✅ | Random 64-char string |
| JWT_REFRESH_SECRET | ✅ | Different random 64-char string |
| GROQ_API_KEY | ✅ | For AI suggestions |
| MAILTRAP_TOKEN | ✅ | For password reset emails |
| GOOGLE_CLIENT_ID | Optional | For Google OAuth |
| GOOGLE_CLIENT_SECRET | Optional | For Google OAuth |
| GITHUB_CLIENT_ID | Optional | For GitHub OAuth |
| GITHUB_CLIENT_SECRET | Optional | For GitHub OAuth |
| FRONTEND_URL | ✅ | Your frontend domain |

## Post-Deployment

1. **Seed data**: `node scripts/seed.js`
2. **Enrich images**: `node scripts/enrichImages.js --limit 500`
3. **Create OAuth apps**:
   - Google: https://console.cloud.google.com/apis/credentials
   - GitHub: https://github.com/settings/developers
4. **DNS**: Point your domain to the server IP
5. **Monitor**: Check `/api/v1/health` and ML service `/health`
