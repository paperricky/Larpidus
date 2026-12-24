@echo off
rem Opens Exodus in its own app window.
setlocal enabledelayedexpansion
set "APP=%~dp0"
set "URL="
for %%F in ("%APP%index.html") do set "URL=file:///%%~fF"

rem Environment helpers from other apps can break Electron. Clear them here.
set "NODE_OPTIONS="
set "ELECTRON_RUN_AS_NODE="
set "EXODUS_UI_DATA_DIR="
set "EXODUS_SIM_DATA_DIR="

rem 1) Built desktop app, if it exists.
if exist "%APP%dist\Exodus-win32-x64\Exodus.exe" (
  start "" "%APP%dist\Exodus-win32-x64\Exodus.exe"
  goto :eof
)

rem 2) Installed Electron shell (npm install).
if exist "%APP%node_modules\electron\dist\electron.exe" (
  start "" "%APP%node_modules\electron\dist\electron.exe" "%APP%."
  goto :eof
)

rem 3) Fallback: open the app in an installed Chromium browser in app mode.
set "BROWSER="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if not defined BROWSER start "" "%APP%index.html" & goto :eof
start "" "%BROWSER%" --app="%URL%" --user-data-dir="%LocalAppData%\ExodusUI" --no-first-run --no-default-browser-check --window-size=1440,900 --window-position=60,40
