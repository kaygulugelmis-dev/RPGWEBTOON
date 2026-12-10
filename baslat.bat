@echo off
title Webtoon RPG Sidecar Orkestrator (Port 3847)
cd /d "%~dp0"
echo [1/2] Node.js surumu kontrol ediliyor...
node -v
if errorlevel 1 (
  echo HATA: Node.js bulunamadi. Lutfen Node.js 22+ kurulu oldugundan emin olun.
  pause
  exit /b 1
)
echo [2/2] Yerel Sidecar Orkestrator baslatiliyor (http://127.0.0.1:3847)...
echo Not: ComfyUI'yi --enable-cors-header "*" ile, LM Studio'yu 1234 portundan baslatin.
node sidecar-server.mjs
pause
