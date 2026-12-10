<#
.SYNOPSIS
    Starts both the AlgoVerse FastAPI backend (port 8000) and Next.js frontend (port 3000).
#>

$ErrorActionPreference = "Stop"

$RootDir = $PSScriptRoot
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    Write-Host "[AlgoVerse] Creating Python virtual environment in backend\.venv..." -ForegroundColor Cyan
    Push-Location $BackendDir
    try {
        python -m venv .venv
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to create Python virtual environment."
        }
        & $VenvPython -m pip install -r (Join-Path $BackendDir "requirements.txt")
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to install backend requirements."
        }
    }
    finally {
        Pop-Location
    }
}

if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "[AlgoVerse] Warning: frontend\node_modules not found. Run 'npm install' inside frontend if Next.js fails to start." -ForegroundColor Yellow
}

Write-Host "[AlgoVerse] Starting FastAPI backend on http://localhost:8000 ..." -ForegroundColor Green
$BackendProc = Start-Process `
    -FilePath $VenvPython `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
    -WorkingDirectory $BackendDir `
    -PassThru `
    -NoNewWindow

Write-Host "[AlgoVerse] Starting Next.js frontend on http://localhost:3000 ..." -ForegroundColor Green
$FrontendProc = Start-Process `
    -FilePath "npm.cmd" `
    -ArgumentList "run", "dev", "--", "--port", "3000" `
    -WorkingDirectory $FrontendDir `
    -PassThru `
    -NoNewWindow

Write-Host "[AlgoVerse] Services running. Press Ctrl+C to stop both servers." -ForegroundColor Cyan

try {
    while (-not $BackendProc.HasExited -and -not $FrontendProc.HasExited) {
        Start-Sleep -Milliseconds 500
    }
}
finally {
    Write-Host "`n[AlgoVerse] Shutting down services..." -ForegroundColor Yellow
    foreach ($Proc in @($BackendProc, $FrontendProc)) {
        if ($null -ne $Proc -and -not $Proc.HasExited) {
            try {
                & taskkill /PID $Proc.Id /T /F | Out-Null
            }
            catch {
                Stop-Process -Id $Proc.Id -Force -ErrorAction SilentlyContinue
            }
        }
    }
    Write-Host "[AlgoVerse] Stopped." -ForegroundColor Gray
}
