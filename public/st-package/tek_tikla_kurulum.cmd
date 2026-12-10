@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul
title Webtoon RPG Orkestrator v8.0.1 (Otomatik Pass 2 Korumasi + Konsolide Tek-Pass2 + 0ms Kural Hakem + Coklu Model 400 Fix) - Tek Tikla Kurulum

set "SRC_DIR=%~dp0"
if "%SRC_DIR:~-1%"=="\" set "SRC_DIR=%SRC_DIR:~0,-1%"

set "ST_ROOT=E:\AIMODEL\SillyTavern"

if exist "%SRC_DIR%\public\scripts\extensions" (
  set "ST_ROOT=%SRC_DIR%"
) else if exist "%SRC_DIR%\..\public\scripts\extensions" (
  for %%P in ("%SRC_DIR%\..") do set "ST_ROOT=%%~fP"
)

if not exist "%ST_ROOT%\data" (
  echo SillyTavern klasoru bulunamadi: "%ST_ROOT%"
  set /p "USER_ST=SillyTavern ana klasor yolunu girin (ornek E:\AIMODEL\SillyTavern): "
  if not "!USER_ST!"=="" set "ST_ROOT=!USER_ST!"
)

set "ST_ROOT=%ST_ROOT:"=%"
if "%ST_ROOT:~-1%"=="\" set "ST_ROOT=%ST_ROOT:~0,-1%"

if not exist "%ST_ROOT%" (
  echo.
  echo [HATA] Hedef SillyTavern klasoru bulunamadi: "%ST_ROOT%"
  echo Lutfen klasor yolunu kontrol edip tekrar calistirin.
  pause
  exit /b 1
)

set "TS=%RANDOM%_%TIME:~0,2%%TIME:~3,2%%TIME:~6,2%"
set "TS=%TS: =0%"
set "BACKUP_DIR=%ST_ROOT%\_yedek_%TS%"

echo.
echo ============================================================
echo   Webtoon RPG Orkestrator v8.0.1 (Otomatik Pass 2 Korumasi + Konsolide Tek-Pass2 + 0ms Kural Hakem + Coklu Model 400 Fix) - Tek Tikla Kurulum
echo ============================================================
echo Kaynak Klasor : "%SRC_DIR%"
echo Hedef Klasor  : "%ST_ROOT%"
echo Yedek Klasoru : "%BACKUP_DIR%"
echo.

echo [TEMIZLIK] Calisan eski WebtoonRPG Launcher/Sidecar surecleri kapatiliyor...
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -Method Post -Uri 'http://127.0.0.1:3848/api/process/stop-all' -Body '{}' -ContentType 'application/json' -TimeoutSec 3 | Out-Null } catch {}; Get-Process -Name 'WebtoonRPG_Launcher' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue; Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'launcher\.mjs|sidecar-server\.mjs' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1
timeout /t 1 /nobreak >nul

set /a COPIED=0
set /a MISSING=0
set /a FAILED=0

call :InstallFile "sidecar-server.mjs" "sidecar\sidecar-server.mjs"
call :InstallFile "sidecar-ui.mjs" "sidecar\sidecar-ui.mjs"
call :InstallFile "lore-engine.mjs" "sidecar\lore-engine.mjs"
call :InstallFile "launcher.mjs" "sidecar\launcher.mjs"
call :InstallFile "launcher-host.cs" "sidecar\launcher-host.cs"
call :InstallFile "merge-st-settings.mjs" "sidecar\merge-st-settings.mjs"
call :InstallFile "WebtoonRPG_Launcher.cmd" "sidecar\WebtoonRPG_Launcher.cmd"
call :InstallFile "baslat.bat" "sidecar\baslat.bat"
call :InstallFile "version.json" "sidecar\version.json"
call :InstallFile ".gitignore" "sidecar\.gitignore"
call :InstallFile "github_yayinla.cmd" "sidecar\github_yayinla.cmd"
call :InstallFile "RPG.json" "sidecar\RPG.json"
call :InstallFile "Default.json" "sidecar\Default.json"
call :InstallFile "krea2.json" "sidecar\krea2.json"
call :InstallFile "settings.json" "sidecar\settings.json"
call :InstallFile "index.js" "public\scripts\extensions\third-party\state-img-injector\index.js"
call :InstallFile "manifest.json" "public\scripts\extensions\third-party\state-img-injector\manifest.json"

echo @echo off>"%ST_ROOT%\WebtoonRPG_Launcher.cmd"
echo if exist "%%~dp0WebtoonRPG_Launcher.exe" goto :RunExe>>"%ST_ROOT%\WebtoonRPG_Launcher.cmd"
echo call "%%~dp0sidecar\WebtoonRPG_Launcher.cmd">>"%ST_ROOT%\WebtoonRPG_Launcher.cmd"
echo exit /b %%errorlevel%%>>"%ST_ROOT%\WebtoonRPG_Launcher.cmd"
echo :RunExe>>"%ST_ROOT%\WebtoonRPG_Launcher.cmd"
echo start "" "%%~dp0WebtoonRPG_Launcher.exe">>"%ST_ROOT%\WebtoonRPG_Launcher.cmd"
echo exit /b 0>>"%ST_ROOT%\WebtoonRPG_Launcher.cmd"

set "EXE_READY=0"
set "CSC_BIN="
if exist "%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" set "CSC_BIN=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if "!CSC_BIN!"=="" if exist "%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe" set "CSC_BIN=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"

if not "!CSC_BIN!"=="" if exist "%ST_ROOT%\sidecar\launcher-host.cs" (
  echo.
  echo [DERLEME] Masauestu baslatici derleniyor ^(WebtoonRPG_Launcher.exe^)...
  "!CSC_BIN!" /nologo /target:winexe /optimize /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /out:"%ST_ROOT%\sidecar\WebtoonRPG_Launcher.exe" "%ST_ROOT%\sidecar\launcher-host.cs"
  if exist "%ST_ROOT%\sidecar\WebtoonRPG_Launcher.exe" (
    copy /Y "%ST_ROOT%\sidecar\WebtoonRPG_Launcher.exe" "%ST_ROOT%\WebtoonRPG_Launcher.exe" >nul
    set "EXE_READY=1"
    echo [HAZIR]   WebtoonRPG_Launcher.exe olusturuldu: "%ST_ROOT%\WebtoonRPG_Launcher.exe"
    set "ST_SHORTCUT_ROOT=%ST_ROOT%"
    powershell -NoProfile -Command "try { $r = $env:ST_SHORTCUT_ROOT; $ws = New-Object -ComObject WScript.Shell; $lnk = $ws.CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Webtoon RPG Studio.lnk')); $lnk.TargetPath = (Join-Path $r 'WebtoonRPG_Launcher.exe'); $lnk.WorkingDirectory = $r; $lnk.Description = 'Webtoon RPG Studio Launcher'; $lnk.Save(); Write-Host '[KISAYOL] Masauestu kisayolu olusturuldu: Webtoon RPG Studio.lnk' } catch {}"
  ) else (
    echo [UYARI]   WebtoonRPG_Launcher.exe derlenemedi; yedek .cmd kullanilacak.
  )
)

echo.
echo [AYAR] SillyTavern ayarlari mevcut tema/personalar korunarak yamalanıyor...
where node >nul 2>&1
if errorlevel 1 (
  echo [UYARI] Node.js bulunamadi! settings.json elle yamalanamadi. Lutfen Node.js 22+ kurun.
  if not exist "%ST_ROOT%\data\default-user\settings.json" (
    call :InstallFile "settings.json" "data\default-user\settings.json"
  )
) else (
  node "%ST_ROOT%\sidecar\merge-st-settings.mjs" --stRoot "%ST_ROOT%" --srcDir "%SRC_DIR%" --backupDir "%BACKUP_DIR%"
)

netsh advfirewall firewall delete rule name="Webtoon RPG Sidecar 3847" >nul 2>&1
netsh advfirewall firewall add rule name="Webtoon RPG Sidecar 3847" dir=in action=allow protocol=TCP localport=3847 profile=any >nul 2>&1
netsh advfirewall firewall delete rule name="Webtoon RPG Launcher 3848" >nul 2>&1
netsh advfirewall firewall add rule name="Webtoon RPG Launcher 3848" dir=in action=allow protocol=TCP localport=3848 profile=any >nul 2>&1
netsh advfirewall firewall delete rule name="Webtoon RPG SillyTavern 8000" >nul 2>&1
netsh advfirewall firewall add rule name="Webtoon RPG SillyTavern 8000" dir=in action=allow protocol=TCP localport=8000 profile=any >nul 2>&1

echo.
echo ============================================================
echo Kurulan dosya: !COPIED! ^| Atlanan: !MISSING! ^| Hata: !FAILED!
echo ============================================================
echo.
if !COPIED! GTR 0 (
  echo Kurulum tamamlandi!
  if "!EXE_READY!"=="1" (
    echo Masauestundeki "Webtoon RPG Studio" kisayolundan veya SillyTavern klasorundeki
    echo WebtoonRPG_Launcher.exe dosyasindan cmd acilmadan baslatabilirsiniz.
  ) else (
    echo Baslatmak icin SillyTavern klasorundeki WebtoonRPG_Launcher.cmd dosyasini kullanabilirsiniz.
  )
  echo.
  set "LAUNCH_NOW=E"
  set /p "LAUNCH_NOW=Unified Launcher simdi baslatilsin mi? [E/h]: "
  if /I "!LAUNCH_NOW!"=="E" (
    if "!EXE_READY!"=="1" (
      start "" "%ST_ROOT%\WebtoonRPG_Launcher.exe"
    ) else (
      call "%ST_ROOT%\sidecar\WebtoonRPG_Launcher.cmd"
    )
    exit /b 0
  )
)
echo.
pause
exit /b 0

:InstallFile
set "F_NAME=%~1"
set "REL_DST=%~2"
set "SRC_PATH=%SRC_DIR%\%F_NAME%"
set "DST_PATH=%ST_ROOT%\%REL_DST%"

if /I "%SRC_PATH%"=="%DST_PATH%" (
  echo [KORUNDU] Zaten hedefte: %REL_DST%
  goto :eof
)

if not exist "%SRC_PATH%" (
  echo [ATLANDI] Kaynak bulunamadi: %F_NAME%
  set /a MISSING+=1
  goto :eof
)

for %%D in ("%DST_PATH%") do set "DST_PARENT=%%~dpD"
if not exist "!DST_PARENT!" mkdir "!DST_PARENT!" 2>nul

if exist "%DST_PATH%" (
  if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%" 2>nul
  copy /Y "%DST_PATH%" "%BACKUP_DIR%\%F_NAME%" >nul
)

copy /Y "%SRC_PATH%" "%DST_PATH%" >nul
if errorlevel 1 (
  echo [HATA]    Kopyalanamadi: %F_NAME% -^> %REL_DST%
  set /a FAILED+=1
) else (
  echo [KURULDU] %F_NAME% -^> %REL_DST%
  set /a COPIED+=1
)
goto :eof
