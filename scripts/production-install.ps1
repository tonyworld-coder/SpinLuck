# SpinLuck — first-time backend setup (run on server after copying .env)
# Usage:  .\scripts\production-install.ps1

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $projectRoot "backend"

$php = "php"
$laragonPhp = "C:\laragon\bin\php\php-8.1.10-Win32-vs16-x64\php.exe"
if (Test-Path $laragonPhp) { $php = $laragonPhp }

Push-Location $backend

if (-not (Test-Path ".env")) {
    if (Test-Path ".env.production.example") {
        Copy-Item ".env.production.example" ".env"
        Write-Host "Created .env from .env.production.example — edit it before continuing." -ForegroundColor Yellow
    } else {
        Write-Error ".env not found."
    }
}

Write-Host "Installing Composer dependencies..." -ForegroundColor Cyan
composer install --no-dev --optimize-autoloader

if (-not (Select-String -Path ".env" -Pattern "APP_KEY=base64:" -Quiet)) {
    Write-Host "Generating APP_KEY..." -ForegroundColor Cyan
    & $php artisan key:generate
}

Write-Host "Running migrations..." -ForegroundColor Cyan
& $php artisan migrate --force

Write-Host "Seeding game plans + admin..." -ForegroundColor Cyan
& $php artisan db:seed --force

Write-Host "Linking storage..." -ForegroundColor Cyan
& $php artisan storage:link

Write-Host "Caching config/routes..." -ForegroundColor Cyan
& $php artisan config:cache
& $php artisan route:cache
& $php artisan view:cache

Pop-Location

Write-Host ""
Write-Host "Backend install complete." -ForegroundColor Green
Write-Host "Next: build frontend (.\scripts\build-frontend.ps1), start queue worker, configure nginx." -ForegroundColor Green
Write-Host "See docs/DEPLOYMENT.md" -ForegroundColor Cyan
