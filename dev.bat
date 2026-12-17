@echo off
setlocal
cd /d "%~dp0"

echo ==========================================
echo   FCommerce SaaS - Dev Environment Setup
echo ==========================================
echo.

:: Check if docker is in PATH, otherwise fallback to default install locations
where docker >nul 2>&1
if %errorlevel% equ 0 (
    set "DOCKER_EXE=docker"
) else if exist "%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin\docker.exe" (
    set "DOCKER_EXE=%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin\docker.exe"
) else if exist "C:\Program Files\Docker\Docker\resources\bin\docker.exe" (
    set "DOCKER_EXE=C:\Program Files\Docker\Docker\resources\bin\docker.exe"
) else (
    echo [ERROR] Docker CLI not found. Please install Docker Desktop.
    pause
    exit /b 1
)

echo [1/4] Checking Docker engine...
"%DOCKER_EXE%" info >nul 2>&1
if errorlevel 1 (
    echo Docker engine is not running. Attempting to start Docker Desktop...
    if exist "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe" (
        start "" "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"
    ) else if exist "C:\Program Files\Docker\Docker\Docker Desktop.exe" (
        start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    ) else (
        echo [ERROR] Docker Desktop executable not found. Please start Docker Desktop manually.
        pause
        exit /b 1
    )
    echo Waiting for Docker engine to be ready...
    :wait_docker
    timeout /t 3 /nobreak >nul
    "%DOCKER_EXE%" info >nul 2>&1
    if errorlevel 1 goto wait_docker
)
echo Docker engine is ready.

echo.
echo [2/4] Starting Docker containers...
"%DOCKER_EXE%" compose up -d >nul 2>&1
if errorlevel 1 (
    "%DOCKER_EXE%" ps --filter "name=fcommerce_mssql" --format "{{.Names}}" | findstr /i "fcommerce_mssql" >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Failed to start Docker containers.
        "%DOCKER_EXE%" compose up -d
        pause
        exit /b 1
    ) else (
        echo Containers are already running. Continuing...
    )
)

echo.
echo [3/4] Starting API server...
start "FCommerce API" cmd /k "cd /d "%~dp0" && npm run dev:api"

echo [4/4] Starting Web server...
start "FCommerce Web" cmd /k "cd /d "%~dp0" && npm run dev:web"

echo.
echo ==========================================
echo   All services started!
echo   API : http://localhost:5000
echo   Web : http://localhost:3000
echo   DB  : 127.0.0.1:14330
echo   Redis: 6379  ^|  Qdrant: 6333
echo ==========================================
echo.
echo Close the "FCommerce API" and "FCommerce Web" windows to stop the servers.
pause
