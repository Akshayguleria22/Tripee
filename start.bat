@echo off
echo ========================================
echo    Tripee - Starting All Services
echo ========================================
echo.

REM Check if Docker is running
docker info >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Docker is not running!
    echo Please start Docker Desktop and try again.
    pause
    exit /b 1
)

echo [1/4] Starting Docker services...
docker-compose up -d

echo.
echo [2/4] Waiting for services to be ready (30 seconds)...
timeout /t 30 /nobreak >nul

echo.
echo [3/4] Seeding database...
docker-compose exec -T backend npm run seed

echo.
echo [4/4] All services started!
echo.
echo ========================================
echo    Services Running:
echo ========================================
echo Frontend:  http://localhost:5173
echo Backend:   http://localhost:4000
echo ML Service: http://localhost:8000
echo MinIO Console: http://localhost:9001
echo.
echo MongoDB:   localhost:27017
echo Redis:     localhost:6379
echo ========================================
echo.
echo Login Credentials:
echo - Admin: admin@tripee.com / admin123
echo - Demo:  demo@tripee.com / demo123
echo.
echo Press Ctrl+C to view logs, or close to continue...
docker-compose logs -f
