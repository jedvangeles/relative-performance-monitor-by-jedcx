@echo off
setlocal
cd /d "%~dp0"
if exist "node.exe" (set "NODEBIN=.\node.exe") else (set "NODEBIN=node")
"%NODEBIN%" verify.js
pause
