@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul
title Webtoon RPG Studio - Masauestu Baslatici (Port 3848)

set "WORK_DIR=%~dp0"
if "%WORK_DIR:~-1%"=="\" set "WORK_DIR=%WORK_DIR:~0,-1%"
if not exist "%WORK_DIR%\launcher.mjs" (
  if exist "%WORK_DIR%\sidecar\launcher.mjs" (
    set "WORK_DIR=%WORK_DIR%\sidecar"
  )
)

if not exist "%WORK_DIR%\launcher.mjs" (
  echo [HATA] launcher.mjs bulunamadi: "%WORK_DIR%"
  echo Lutfen tek_tikla_kurulum.cmd ile kurulumu tamamlayin.
  pause
  exit /b 1
)

cd /d "%WORK_DIR%"

set "EXE_PATH=%WORK_DIR%\WebtoonRPG_Launcher.exe"
if exist "%EXE_PATH%" (
  start "" "%EXE_PATH%"
  exit /b 0
)

if exist "%WORK_DIR%\launcher-host.cs" (
  set "CSC_BIN="
  if exist "%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" set "CSC_BIN=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
  if "!CSC_BIN!"=="" if exist "%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe" set "CSC_BIN=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
  if not "!CSC_BIN!"=="" (
    echo [0/2] Masauestu WebtoonRPG_Launcher.exe derleniyor...
    "!CSC_BIN!" /nologo /target:winexe /optimize /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /out:"%EXE_PATH%" "%WORK_DIR%\launcher-host.cs"
    if exist "%EXE_PATH%" (
      start "" "%EXE_PATH%"
      exit /b 0
    )
  )
)

set "NODE_BIN="
for /f "delims=" %%N in ('where node 2^>nul') do (
  if "!NODE_BIN!"=="" set "NODE_BIN=%%N"
)
if "!NODE_BIN!"=="" if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_BIN=%ProgramFiles%\nodejs\node.exe"
if "!NODE_BIN!"=="" if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE_BIN=%ProgramFiles(x86)%\nodejs\node.exe"
if "!NODE_BIN!"=="" if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE_BIN=%LOCALAPPDATA%\Programs\nodejs\node.exe"

if "!NODE_BIN!"=="" (
  echo [HATA] Node.js ^(node.exe^) bulunamadi!
  echo Lutfen https://nodejs.org adresinden Node.js 22+ kurun.
  pause
  exit /b 1
)

set "LAUNCHER_TARGET=http://127.0.0.1:3848"
set "LOG_FILE=%WORK_DIR%\launcher-boot.log"
set "ERR_FILE=%WORK_DIR%\launcher-boot.err.log"

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3848/health' -TimeoutSec 1; exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
  echo [1/2] Unified Launcher baslatiliyor ^(%LAUNCHER_TARGET%^)...
  set "WR_NODE=%NODE_BIN%"
  set "WR_DIR=%WORK_DIR%"
  set "WR_LOG=%LOG_FILE%"
  set "WR_ERR=%ERR_FILE%"
  powershell -NoProfile -Command "Start-Process -FilePath $env:WR_NODE -ArgumentList 'launcher.mjs' -WorkingDirectory $env:WR_DIR -WindowStyle Hidden -RedirectStandardOutput $env:WR_LOG -RedirectStandardError $env:WR_ERR"
  if errorlevel 1 (
    echo [HATA] Node.js sureci baslatilamadi.
    pause
    exit /b 1
  )

  set /a TRIES=0
  :wait_loop
  set /a TRIES+=1
  powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3848/health' -TimeoutSec 1; exit 0 } catch { exit 1 }" >nul 2>&1
  if not errorlevel 1 goto :ready
  if !TRIES! GEQ 20 (
    echo.
    echo [HATA] Launcher 3848 portunda yanit vermedi.
    if exist "%LOG_FILE%" type "%LOG_FILE%"
    if exist "%WORK_DIR%\launcher-boot.err.log" type "%WORK_DIR%\launcher-boot.err.log"
    echo.
    pause
    exit /b 1
  )
  timeout /t 1 /nobreak >nul
  goto :wait_loop
) else (
  echo [1/2] Launcher zaten 3848 portunda aktif.
)

:ready
echo [2/2] Studio arayuzu aciliyor: %LAUNCHER_TARGET%
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=%LAUNCHER_TARGET% --window-size=1280,860
) else if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" --app=%LAUNCHER_TARGET% --window-size=1280,860
) else if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=%LAUNCHER_TARGET% --window-size=1280,860
) else if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" (
  start "" "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" --app=%LAUNCHER_TARGET% --window-size=1280,860
) else (
  start "" "%LAUNCHER_TARGET%"
)
exit /b 0
