# SpinLuck — verify production readiness on the server
# Usage:  .\scripts\production-check.ps1

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $projectRoot "backend"

if (-not (Test-Path (Join-Path $backend "artisan"))) {
    Write-Error "backend/artisan not found."
}

$php = "php"
$laragonPhp = "C:\laragon\bin\php\php-8.1.10-Win32-vs16-x64\php.exe"
if (Test-Path $laragonPhp) {
    $php = $laragonPhp
}

Push-Location $backend

Write-Host "SpinLuck production checklist" -ForegroundColor Cyan
Write-Host ""

$failures = 0

function Test-Condition {
    param($Label, $Ok, $Hint)
    if ($Ok) {
        Write-Host "  [OK]   $Label" -ForegroundColor Green
    } else {
        Write-Host "  [FAIL] $Label" -ForegroundColor Red
        if ($Hint) { Write-Host "         $Hint" -ForegroundColor DarkYellow }
        $script:failures++
    }
}

# .env exists
Test-Condition ".env file exists" (Test-Path ".env") "Copy .env.production.example to .env"

if (Test-Path ".env") {
    $envContent = Get-Content ".env" -Raw
    Test-Condition "APP_KEY is set" ($envContent -match 'APP_KEY=base64:') "Run: php artisan key:generate"
    Test-Condition "APP_ENV=production" ($envContent -match '(?m)^APP_ENV=production\s*$') "Set APP_ENV=production"
    Test-Condition "APP_DEBUG=false" ($envContent -match 'APP_DEBUG=false') "Set APP_DEBUG=false in production"
    Test-Condition "QUEUE_CONNECTION=database" ($envContent -match 'QUEUE_CONNECTION=database') "Production needs queue workers"
    Test-Condition "FRONTEND_URL set" ($envContent -match 'FRONTEND_URL=https?://') "Set FRONTEND_URL for CORS and Paystack"
    Test-Condition "APP_URL set" ($envContent -match 'APP_URL=https?://') "Set APP_URL to your API URL"
    Test-Condition "Paystack secret set" ($envContent -match 'PAYSTACK_SECRET_KEY=\S+') "Set PAYSTACK_SECRET_KEY"
    Test-Condition "Paystack public set" ($envContent -match 'PAYSTACK_PUBLIC_KEY=\S+') "Set PAYSTACK_PUBLIC_KEY"
    Test-Condition "Mail not empty host" (
        ($envContent -match 'MAIL_MAILER=log') -or ($envContent -match 'MAIL_HOST=\S+')
    ) "Configure MAIL_* for password-reset emails (SMTP in production)"
    Test-Condition "Admin password not blank" (-not ($envContent -match '(?m)^ADMIN_PASSWORD=\s*$')) "Set ADMIN_PASSWORD before seeding"
}

# Storage link
$publicStorage = Join-Path $backend "public\storage"
Test-Condition "storage link (public/storage)" (Test-Path $publicStorage) "Run: php artisan storage:link"

# Migrations / DB
try {
    & $php artisan migrate:status 2>&1 | Out-Null
    Test-Condition "Database connection" $true
} catch {
    Test-Condition "Database connection" $false "Check DB_* in .env"
}

# Game plans seeded?
try {
    $planCount = & $php artisan tinker --execute="echo App\Models\GamePlan::count();" 2>$null
    $planOk = ($planCount -as [int]) -gt 0
    Test-Condition "Game plans seeded" $planOk "Run: php artisan db:seed --force"
} catch {
    Test-Condition "Game plans seeded" $false "Run: php artisan db:seed --force"
}

# Frontend build
$distIndex = Join-Path $projectRoot "frontend\dist\index.html"
Test-Condition "Frontend built (frontend/dist)" (Test-Path $distIndex) "Run: .\scripts\build-frontend.ps1"

Write-Host ""
Write-Host "Also confirm outside this script:" -ForegroundColor Cyan
Write-Host "  - queue worker running (php artisan queue:work database)"
Write-Host "  - cron every minute: php artisan schedule:run"
Write-Host "  - Paystack webhook -> https://api.../api/paystack/webhook"
Write-Host ""

if ($failures -eq 0) {
    Write-Host "All checks passed." -ForegroundColor Green
} else {
    Write-Host "$failures check(s) failed — see docs/DEPLOYMENT.md" -ForegroundColor Red
    exit 1
}

Pop-Location
