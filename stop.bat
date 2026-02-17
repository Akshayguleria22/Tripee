@echo off
echo ========================================
echo    Tripee - Stopping All Services
echo ========================================
echo.

docker-compose down

echo.
echo All services stopped!
echo.
pause
