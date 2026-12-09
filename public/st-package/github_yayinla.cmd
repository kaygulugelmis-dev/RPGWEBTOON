@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul
title Webtoon RPG Studio - GitHub Yayinla
cd /d "%~dp0"

where git >nul 2>&1
if errorlevel 1 (
  echo [HATA] Git yuklu degil! Lutfen Git for Windows kurun: https://git-scm.com/download/win
  pause
  exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
  echo [HATA] Node.js bulunamadi! Lutfen Node.js 22+ kurun: https://nodejs.org/
  pause
  exit /b 1
)

echo ============================================================
echo   Webtoon RPG Studio - GitHub Deposu Yayinlama Yardimcisi
echo   Not: Kisisel sidecar-data ve launcher-config .gitignore ile korunur.
echo ============================================================
echo.

set "REPO_URL="
set /p "REPO_URL=GitHub depo URL veya kullanici/depo girin (ornek: adin/sillytavern-webtoon-rpg): "
if "%REPO_URL%"=="" (
  echo [IPTAL] Depo bilgisi girilmedi.
  pause
  exit /b 1
)

for /f "tokens=1,2,3 delims=|" %%A in ('node -e "const r=process.argv[1].trim().replace(/^https?:\/\/github\.com\//i,'').replace(/\.git$/i,'').replace(/^\/+|\/+$/g,'');const p=r.split('/').filter(Boolean);if(p.length<2){process.exit(1);}const o=p[0],n=p[1];console.log(o+'|'+n+'|https://github.com/'+o+'/'+n+'.git');" "%REPO_URL%"') do (
  set "GH_OWNER=%%A"
  set "GH_REPO=%%B"
  set "FULL_URL=%%C"
)

if "%GH_OWNER%"=="" (
  echo [HATA] Gecerli bir GitHub adresi okunamadi: "%REPO_URL%"
  echo Ornek: https://github.com/kullanici/depo veya kullanici/depo
  pause
  exit /b 1
)

set "GIT_NAME="
for /f "delims=" %%N in ('git config --get user.name 2^>nul') do set "GIT_NAME=%%N"
if "!GIT_NAME!"=="" (
  echo.
  echo [AYAR] Git ilk kez kullaniliyor. Kullanici adi tanimlanmali:
  set "INPUT_NAME="
  set /p "INPUT_NAME=Adiniz [varsayilan: %GH_OWNER%]: "
  if "!INPUT_NAME!"=="" set "INPUT_NAME=%GH_OWNER%"
  git config --global user.name "!INPUT_NAME!"
)

set "GIT_EMAIL="
for /f "delims=" %%E in ('git config --get user.email 2^>nul') do set "GIT_EMAIL=%%E"
if "!GIT_EMAIL!"=="" (
  echo.
  set "INPUT_EMAIL="
  set /p "INPUT_EMAIL=GitHub e-posta adresiniz (ornek: adin@gmail.com): "
  if "!INPUT_EMAIL!"=="" set "INPUT_EMAIL=%GH_OWNER%@users.noreply.github.com"
  git config --global user.email "!INPUT_EMAIL!"
)

node -e "const fs=require('fs');const p='launcher-config.json';let c={};try{c=JSON.parse(fs.readFileSync(p,'utf8'))}catch{};c.repoOwner=process.argv[1];c.repoName=process.argv[2];c.branch=c.branch||'main';fs.writeFileSync(p,JSON.stringify(c,null,2));const vp='version.json';if(fs.existsSync(vp)){const v=JSON.parse(fs.readFileSync(vp,'utf8'));v.defaultRepoOwner=process.argv[1];v.defaultRepoName=process.argv[2];fs.writeFileSync(vp,JSON.stringify(v,null,2));}" "%GH_OWNER%" "%GH_REPO%"

if not exist ".git" (
  git init
  git branch -M main
)

git config core.autocrlf false >nul 2>&1
git branch -M main >nul 2>&1

git remote remove origin >nul 2>&1
git remote add origin "%FULL_URL%"

set "PKG_VER=6.16.0"
for /f "delims=" %%V in ('node -e "try{const v=JSON.parse(require('fs').readFileSync('version.json','utf8')).version;if(v)console.log(v);}catch{}" 2^>nul') do set "PKG_VER=%%V"

git add -A
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "Webtoon RPG Studio v!PKG_VER! yayin"
  if errorlevel 1 (
    echo [HATA] Git commit olusturulamadi! Yukaridaki mesaji kontrol edin.
    pause
    exit /b 1
  )
) else (
  git rev-parse --verify HEAD >nul 2>&1
  if errorlevel 1 (
    git commit --allow-empty -m "Webtoon RPG Studio v!PKG_VER! yayin"
  ) else (
    echo [BILGI] Yeni degisiklik yok, mevcut commit gonderiliyor...
  )
)

echo.
echo GitHub'a gonderiliyor (%FULL_URL%)...
git push -u origin main
if errorlevel 1 (
  echo.
  echo [BILGI] Push basarisiz olduysa once GitHub uzerinde '%GH_REPO%' adli bos bir depo acip tekrar calistirin.
  echo Ayrica acilan pencerede GitHub girisi / tarayici onayi istenebilir.
) else (
  echo.
  echo [TAMAM] Proje GitHub'a basariyla yayinlandi!
  echo Launcher icindeki 'GitHub Guncelleyici' sekmesi artik %GH_OWNER%/%GH_REPO% reposuna bagli.
)
pause
exit /b 0
