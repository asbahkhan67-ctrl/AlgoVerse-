@echo off
setlocal
title AlgoVerse Launcher
cd /d "%~dp0"

echo ========================================================
echo   AlgoVerse - Sorting Visualizer ^& Complexity Lab
echo   Web App:  http://localhost:3000
echo   API Docs: http://localhost:8000/docs
echo ========================================================
echo.
echo [AlgoVerse] Preparing dependencies and starting servers...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-algoverse.ps1" -OpenBrowser

if %errorlevel% neq 0 (
    echo.
    echo [AlgoVerse] Startup stopped with an error. Review the message above.
    pause
)
