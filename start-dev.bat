@echo off
setlocal
cd /d "D:\AI Software"

set "DOCKER_EXE=%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin\docker.exe"
set "DOCKER_DESKTOP=%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"

echo [1/4] Starting Docker Desktop (if not running)...
if not exist "%DOCKER_DESKTOP%" (
    echo Docker Desktop not found at: %DOCKER_DESKTOP%
    pause
    exit /b 1
)
start "" "%DOCKER_DESKTOP%"

echo [2/4] Waiting for Docker engine to be ready...
:wait_docker
"%DOCKER_EXE%" info >nul 2>&1
if errorlevel 1 (
    timeout /t 3 /nobreak >nul
    goto wait_docker
)
echo Docker engine is ready.

echo [3/4] Starting containers (mssql, redis, qdrant)...
"%DOCKER_EXE%" compose up -d
if errorlevel 1 (
    echo Failed to start containers.
    pause
    exit /b 1
)

echo [4/4] Starting API and Web servers...
start "FCommerce API" cmd /k "cd /d D:\AI Software && npm run dev:api"
start "FCommerce Web" cmd /k "cd /d D:\AI Software && npm run dev:web"

echo.
echo Done.
echo   API: http://localhost:5000
echo   Web: http://localhost:3000 (when ready)
echo   DB : 127.0.0.1:14330  Redis: 6379  Qdrant: 6333
echo.
echo Close the "FCommerce API" and "FCommerce Web" windows to stop servers.
echo Containers keep running in background (restart: unless-stopped).
pause
