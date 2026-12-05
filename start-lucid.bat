@echo off
setlocal EnableExtensions
title Lucid
cd /d "%~dp0"
REM Double-click to set up and start Lucid. "start-lucid.bat reset" also restores the showcase data.
if not defined PORT set "PORT=3000"
set "URL=http://localhost:%PORT%"

echo.
echo  ==============================
echo   Lucid - setup and start
echo  ==============================
echo.

REM 1. Node.js 22.13 or later (built-in SQLite)
where node >nul 2>nul
if errorlevel 1 goto :nonode
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  for /f %%v in ('node -v') do echo  Node.js %%v is too old. Lucid needs 22.13 or later.
  goto :nonode
)
for /f %%v in ('node -v') do echo  [1/5] Node.js %%v found.

REM 2. Packages (already included when Lucid was copied as an archive, so no internet is needed)
if exist "node_modules\@openaigents\package.json" (
  echo  [2/5] Packages found.
) else (
  echo  [2/5] Installing packages...
  call npm install --no-fund --no-audit --loglevel=error
  if errorlevel 1 goto :fail
)

REM 3. Settings file
if not exist ".env" (
  copy /y ".env.example" ".env" >nul
  echo  [3/5] Created .env. Add OPENAI_API_KEY there later to turn on the live AI agent.
) else (
  echo  [3/5] .env found.
)

REM 4. Offline translator and voices (about 1.3 GB the first time, skipped after)
echo  [4/5] Checking offline translator and voices...
call npm run models --silent
if errorlevel 1 (
  echo.
  echo  The model download did not finish. Check the internet connection and run this file again.
  echo  Lucid still works without them, using the phrasebook and the browser's voices.
  echo.
)

if /i "%~1"=="reset" (
  echo  Restoring the showcase data...
  call npm run reset --silent
)

REM 5. Start, unless it is already running
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if not errorlevel 1 (
  echo  [5/5] Lucid is already running. Opening %URL%
  call :open
  goto :end
)
echo  [5/5] Starting Lucid at %URL%   (close this window or press Ctrl+C to stop)
echo.
REM Opens the browser once the server answers. Edge is preferred: it has the Moroccan Arabic voices.
if not defined LUCID_NO_BROWSER start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 90;$i++){try{Invoke-WebRequest -UseBasicParsing '%URL%/api/config' -TimeoutSec 2 | Out-Null; break}catch{Start-Sleep 1}}; try{Start-Process msedge '%URL%' -ErrorAction Stop}catch{Start-Process '%URL%'}"
node server\server.js
goto :end

:open
if not defined LUCID_NO_BROWSER powershell -NoProfile -Command "try{Start-Process msedge '%URL%' -ErrorAction Stop}catch{Start-Process '%URL%'}"
exit /b

:nonode
echo.
echo  Lucid needs Node.js 22.13 or later.
choice /c YN /m " Install the current Node.js LTS now with winget"
if errorlevel 2 (
  echo  Install it from https://nodejs.org, then run this file again.
  goto :end
)
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements
echo.
echo  Node.js installed. Close this window and run start-lucid.bat again.
goto :end

:fail
echo.
echo  Setup failed. Read the message above, fix it, then run start-lucid.bat again.

:end
echo.
pause
