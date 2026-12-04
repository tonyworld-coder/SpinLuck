# SpinLuck — build frontend for production
# Usage:  .\scripts\build-frontend.ps1

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$frontend = Join-Path $projectRoot "frontend"

if (-not (Test-Path (Join-Path $frontend "package.json"))) {
    Write-Error "frontend/package.json not found."
}

Push-Location $frontend

if (-not (Test-Path ".env") -and (Test-Path ".env.production.example")) {
    Write-Host "No frontend/.env — copy .env.production.example to .env and set VITE_API_URL first." -ForegroundColor Yellow
}

Write-Host "Installing dependencies..." -ForegroundColor Cyan
npm install

$dist = Join-Path $frontend "dist"
if (Test-Path $dist) {
    Write-Host "Removing old dist/ for a clean build..." -ForegroundColor DarkGray
    Remove-Item -Recurse -Force $dist
}

Write-Host "Building production bundle..." -ForegroundColor Cyan
npm run build

Pop-Location

$dist = Join-Path $frontend "dist"
if (Test-Path $dist) {
    Write-Host ""
    Write-Host "Build complete: $dist" -ForegroundColor Green
    Write-Host "Deploy the contents of frontend/dist to your static host or nginx root." -ForegroundColor Green
} else {
    Write-Error "Build failed — dist folder not found."
}
