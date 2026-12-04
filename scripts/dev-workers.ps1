# SpinLuck local dev — queue worker + task scheduler
# Run from project root:  .\scripts\dev-workers.ps1

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $projectRoot "backend"

if (-not (Test-Path (Join-Path $backend "artisan"))) {
    Write-Error "backend/artisan not found. Run this from the SpinLuck repo."
}

# Prefer Laragon PHP when available.
$php = "php"
$laragonPhp = "C:\laragon\bin\php\php-8.1.10-Win32-vs16-x64\php.exe"
if (Test-Path $laragonPhp) {
    $php = $laragonPhp
}

Write-Host "SpinLuck dev workers" -ForegroundColor Cyan
Write-Host "  Backend: $backend"
Write-Host "  PHP:     $php"
Write-Host ""

# Stop duplicate workers first so we don't stack processes.
& (Join-Path $PSScriptRoot "stop-dev-workers.ps1")

Push-Location $backend
$queueCmd = "Set-Location '$backend'; Write-Host '=== Queue worker ===' -ForegroundColor Green; & '$php' artisan queue:work --tries=3"
$scheduleCmd = "Set-Location '$backend'; Write-Host '=== Task scheduler ===' -ForegroundColor Green; & '$php' artisan schedule:work"

Start-Process powershell -ArgumentList "-NoExit", "-Command", $queueCmd
Start-Sleep -Seconds 1
Start-Process powershell -ArgumentList "-NoExit", "-Command", $scheduleCmd

Pop-Location

Write-Host ""
Write-Host "Started two windows:" -ForegroundColor Green
Write-Host "  1. queue:work      (spins, notifications, payouts)"
Write-Host "  2. schedule:work   (finalize lobbies every minute)"
Write-Host ""
Write-Host "After backend code changes, run:  .\scripts\restart-queue.ps1" -ForegroundColor Yellow
Write-Host "To stop both:                     .\scripts\stop-dev-workers.ps1" -ForegroundColor Yellow
