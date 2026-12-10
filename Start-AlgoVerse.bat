@echo off
setlocal
title AlgoVerse Launcher
cd /d "%~dp0"

echo [AlgoVerse] Starting backend and frontend servers...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-algoverse.ps1" -OpenBrowser

if %errorlevel% neq 0 (
    echo.
    echo [AlgoVerse] Startup stopped with an error. Review the message above.
    pause
)
