<#
.SYNOPSIS
    Starts both the AlgoVerse FastAPI backend (port 8000) and Next.js frontend (port 3000).
#>
param(
    [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"

function Test-TcpPort {
    param(
        [string]$Address,
        [int]$Port
    )

    $client = $null
    try {
        $family = if ($Address -eq "::1") {
            [System.Net.Sockets.AddressFamily]::InterNetworkV6
        }
        else {
            [System.Net.Sockets.AddressFamily]::InterNetwork
        }
        $client = [System.Net.Sockets.TcpClient]::new($family)
        return ($client.ConnectAsync($Address, $Port).Wait(250) -and $client.Connected)
    }
    catch {
        return $false
    }
    finally {
        if ($null -ne $client) {
            $client.Dispose()
        }
    }
}

function Test-LocalPort {
    param([int]$Port)

    return (Test-TcpPort -Address "127.0.0.1" -Port $Port) -or (Test-TcpPort -Address "::1" -Port $Port)
}

function Test-HttpReady {
    param([string]$Url)

    try {
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2
        return ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500)
    }
    catch {
        return $false
    }
}

$RootDir = $PSScriptRoot
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

$NpmCmd = Get-Command "npm.cmd" -ErrorAction SilentlyContinue
if ($null -eq $NpmCmd) {
    $NpmCmd = Get-Command "npm" -ErrorAction SilentlyContinue
}
if ($null -eq $NpmCmd) {
    throw "Node.js / npm was not found on PATH. Install Node.js 20+ from https://nodejs.org/ and try again."
}
$NpmExe = $NpmCmd.Source

$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    $PythonCmd = Get-Command "python" -ErrorAction SilentlyContinue
    $PythonArgsPrefix = @()
    if ($null -eq $PythonCmd) {
        $PythonCmd = Get-Command "py" -ErrorAction SilentlyContinue
        $PythonArgsPrefix = @("-3")
    }
    if ($null -eq $PythonCmd) {
        throw "Python 3.10+ was not found on PATH. Install Python from https://www.python.org/downloads/ and try again."
    }

    Write-Host "[AlgoVerse] Creating Python virtual environment in backend\.venv..." -ForegroundColor Cyan
    Push-Location $BackendDir
    try {
        & $PythonCmd.Source @PythonArgsPrefix -m venv .venv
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
    Write-Host "[AlgoVerse] Installing frontend packages in frontend\node_modules..." -ForegroundColor Cyan
    Push-Location $FrontendDir
    try {
        & $NpmExe install
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to install frontend packages with npm install."
        }
    }
    finally {
        Pop-Location
    }
}

$StartedProcs = @()

if (-not (Test-LocalPort 8000)) {
    Write-Host "[AlgoVerse] Starting FastAPI backend on http://localhost:8000 ..." -ForegroundColor Cyan
    $BackendProc = Start-Process `
        -FilePath $VenvPython `
        -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
        -WorkingDirectory $BackendDir `
        -PassThru `
        -NoNewWindow
    $StartedProcs += $BackendProc
}
else {
    Write-Host "[AlgoVerse] Backend is already running on http://localhost:8000 ." -ForegroundColor Yellow
}

if (-not (Test-LocalPort 3000)) {
    $NextDevLock = Join-Path $FrontendDir ".next\dev\lock"
    if (Test-Path $NextDevLock) {
        Remove-Item -Path $NextDevLock -Force -ErrorAction SilentlyContinue
    }

    Write-Host "[AlgoVerse] Starting Next.js frontend on http://localhost:3000 ..." -ForegroundColor Cyan
    $FrontendProc = Start-Process `
        -FilePath $NpmExe `
        -ArgumentList "run", "dev", "--", "--port", "3000" `
        -WorkingDirectory $FrontendDir `
        -PassThru `
        -NoNewWindow
    $StartedProcs += $FrontendProc
}
else {
    Write-Host "[AlgoVerse] Frontend is already running on http://localhost:3000 ." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "  Workspace: http://localhost:3000" -ForegroundColor White
Write-Host "  API Docs:  http://localhost:8000/docs" -ForegroundColor White
Write-Host "  Routes:    /simulator/quicksort | /simulator/heapsort | /simulator/mergesort | /simulator/insertionsort | /arena" -ForegroundColor Gray
Write-Host ""

if ($StartedProcs.Count -eq 0) {
    if ($OpenBrowser) {
        Start-Process "http://localhost:3000"
        Write-Host "[AlgoVerse] Both servers are already running. Opened http://localhost:3000 in your browser." -ForegroundColor Cyan
    }
    return
}

if (-not $OpenBrowser) {
    Write-Host "[AlgoVerse] Services running. Press Ctrl+C to stop both servers." -ForegroundColor Cyan
}
else {
    Write-Host "[AlgoVerse] Waiting for http://localhost:3000 to respond before opening your browser..." -ForegroundColor Cyan
}

$BrowserOpened = $false
$StartWait = Get-Date

try {
    while ($true) {
        $anyExited = $false
        foreach ($proc in $StartedProcs) {
            if ($proc.HasExited) {
                $anyExited = $true
                break
            }
        }
        if ($anyExited) {
            break
        }

        if ($OpenBrowser -and -not $BrowserOpened) {
            $elapsedSec = ((Get-Date) - $StartWait).TotalSeconds
            $httpUp = Test-HttpReady -Url "http://localhost:3000"
            if ($httpUp -or ($elapsedSec -ge 25 -and (Test-LocalPort 3000))) {
                Start-Process "http://localhost:3000"
                Write-Host "[AlgoVerse] Opened http://localhost:3000 in your browser. Keep this window open while using the app; press Ctrl+C to stop both servers." -ForegroundColor Cyan
                $BrowserOpened = $true
            }
        }

        Start-Sleep -Milliseconds 500
    }
}
finally {
    Write-Host "`n[AlgoVerse] Shutting down services..." -ForegroundColor Yellow
    foreach ($Proc in $StartedProcs) {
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
