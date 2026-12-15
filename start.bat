@echo off
setlocal
cd /d "%~dp0"
if exist "node.exe" (set "NODEBIN=.\node.exe") else (set "NODEBIN=node")
"%NODEBIN%" -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)" 2>nul
if errorlevel 1 (
 echo Install Node.js 22 or newer from https://nodejs.org/ or put Node 24 node.exe beside start.bat.
 pause
 exit /b 1
)
"%NODEBIN%" server.js --open
if errorlevel 1 pause
