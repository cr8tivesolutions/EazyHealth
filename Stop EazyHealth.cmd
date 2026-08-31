@echo off
setlocal
cd /d "%~dp0"
set "EAZYHEALTH_NODE=node.exe"
where node.exe >nul 2>nul
if errorlevel 1 set "EAZYHEALTH_NODE=%ProgramFiles%\nodejs\node.exe"
"%EAZYHEALTH_NODE%" "%~dp0scripts\start-local.mjs" --stop
if errorlevel 1 pause
endlocal
