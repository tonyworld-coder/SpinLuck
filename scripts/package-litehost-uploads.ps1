# Zip frontend dist + backend for LiteHost File Manager upload
# Usage:  .\scripts\package-litehost-uploads.ps1
#         .\scripts\package-litehost-uploads.ps1 -IncludeVendor
#
# Backend zip NEVER includes: .env, storage/ (live uploads/logs), vendor/ (unless -IncludeVendor),
# or compiled bootstrap/cache/*.php — safe to extract with "overwrite" on the server for code paths.

param(
    [switch]$IncludeVendor,
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $projectRoot "deploy\out"
$dist = Join-Path $projectRoot "frontend\dist"
$backend = Join-Path $projectRoot "backend"

if (-not $SkipBuild) {
    Write-Host "Building frontend (use -SkipBuild to zip existing dist only)..." -ForegroundColor Cyan
    & (Join-Path $PSScriptRoot "build-for-litehost.ps1")
} elseif (-not (Test-Path $dist)) {
    Write-Error "frontend/dist missing. Run without -SkipBuild or build manually."
}

New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$frontendZip = Join-Path $outDir "spinluck-frontend-public_html.zip"
$backendZip = Join-Path $outDir "spinluck-backend-api-upload.zip"

if (Test-Path $frontendZip) { Remove-Item $frontendZip -Force }
Compress-Archive -Path (Join-Path $dist "*") -DestinationPath $frontendZip

if (Test-Path $backendZip) { Remove-Item $backendZip -Force }

$backendCacheDir = Join-Path $backend "bootstrap\cache"
if (Test-Path $backendCacheDir) {
    Get-ChildItem -Path $backendCacheDir -File | Where-Object { $_.Name -ne ".gitignore" } | Remove-Item -Force -ErrorAction SilentlyContinue
}

if ($IncludeVendor) {
    Write-Host "Packaging backend in-place (includes vendor/)..." -ForegroundColor Cyan
    Push-Location $backend
    try {
        $tarExcludes = @(".env", ".env.*", ".git", "node_modules", "storage")
        $tarArgs = @("-a", "-cf", $backendZip)
        foreach ($pattern in $tarExcludes) {
            $tarArgs += "--exclude=$pattern"
        }
        $tarArgs += "*"
        & tar @tarArgs
        if ($LASTEXITCODE -ne 0) {
            throw "tar failed with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }
} else {
    $staging = Join-Path $env:TEMP ("spinluck-backend-staging-" + [Guid]::NewGuid().ToString("n"))
    New-Item -ItemType Directory -Force -Path $staging | Out-Null

    $exclude = @(
        "vendor",
        "node_modules",
        ".git",
        ".env",
        ".env.example",
        "storage",
        "tests",
        ".phpunit.result.cache"
    )
    Get-ChildItem -Path $backend -Force | Where-Object {
        $name = $_.Name
        -not ($exclude -contains $name)
    } | ForEach-Object {
        Copy-Item -Path $_.FullName -Destination (Join-Path $staging $_.Name) -Recurse -Force
    }

    $cacheDir = Join-Path $staging "bootstrap\cache"
    if (Test-Path $cacheDir) {
        Get-ChildItem -Path $cacheDir -File | Where-Object { $_.Name -ne ".gitignore" } | Remove-Item -Force
    }

    Compress-Archive -Path (Join-Path $staging "*") -DestinationPath $backendZip
    Remove-Item $staging -Recurse -Force -ErrorAction SilentlyContinue
}

$instructionsPath = Join-Path $outDir "UPLOAD-INSTRUCTIONS.txt"
$vendorNote = if ($IncludeVendor) {
    "Backend zip INCLUDES vendor/ - no Composer on server required."
} else {
    "Backend zip has NO vendor/ - run: composer install --no-dev on the server via SSH."
}

@(
    "SpinLuck - upload these two zips to LiteHost"
    "Generated: $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
    ""
    "1) spinluck-frontend-public_html.zip"
    "   Extract ALL contents into:  /public_html  (spinluck.ng)"
    "   Must include: index.html, .htaccess, assets/, build-id.txt, sw.js, email-logo.png, bimi-logo.svg"
    "   Optional but recommended: delete public_html/assets/ before extract so old JS chunks cannot load."
    ""
    "2) spinluck-backend-api-upload.zip"
    "   Extract ALL contents into:  /api.spinluck.ng  (NOT inside public/ only)"
    "   Includes: app/, artisan, public/, database/, routes/, bootstrap/ (no cache php)"
    "   NOT in zip (server keeps these): .env, storage/, vendor/ (unless -IncludeVendor build)"
    "   Safe to use Extract + Overwrite for app/code; server .env and storage/ stay as-is."
    ""
    "3) LiteHost panel"
    "   api.spinluck.ng document root = /api.spinluck.ng/public"
    ""
    "4) Clear old Laravel cache files on server (File Manager is OK):"
    "   Delete every FILE inside /api.spinluck.ng/bootstrap/cache/"
    "   except .gitignore (especially routes-v7.php if present)."
    ""
    "5) $vendorNote"
    ""
    "6) SSH: from api root (folder with artisan), after composer install:"
    "   php artisan migrate --force"
    "   php artisan db:seed --class=GamePlanSeeder --force"
    "   (updates game_plans only; does not touch .env or storage/)"
    "   php artisan config:clear"
    "   php artisan cache:clear"
    "   php artisan route:clear"
    "   php artisan view:clear"
    "   php artisan queue:restart"
    "   php artisan palmpay:diagnostics"
    "   php artisan deposits:reconcile-palmpay -v"
    "   Do NOT run config:cache until PalmPay funding is verified (stale cache breaks PALMPAY_* / APP_URL)."
    ""
    "7) Server .env only (not in zip - add or update manually):"
    "   QUEUE_CONNECTION=database"
    "   EMAIL_VERIFICATION_QUEUE=false"
    "   NOTIFICATIONS_DELIVER_SYNC=true"
    "   MAIL_* = noreply verify/reset only; wallet/game = in-app bell"
    "   MAIL_MAILER=smtp  MAIL_HOST=mail.spinluck.ng  (see docs/LITEHOST-OUTBOUND-EMAIL.md)"
    "   Do NOT use MAIL_MAILER=failover on production."
    "   NOTIFICATIONS_TRIES=5"
    "   PalmPay fees:"
    "   PALMPAY_PAYOUT_FEE_BANK=50"
    "   PALMPAY_PAYOUT_FEE_WALLET=20"
    "   PALMPAY_PAYIN_BANK_TRANSFER_PERCENT=1"
    "   PALMPAY_PAYIN_PAY_WALLET_PERCENT=1.2"
    "   PALMPAY_PAYIN_FEE_BANK_TRANSFER=0"
    "   PALMPAY_PAYIN_FEE_PAY_WALLET=0"
    "   PALMPAY_PAYIN_NOTIFY_URL=https://api.spinluck.ng/api/palmpay/webhook/payin"
    "   Do not use /public/ in that URL (404 = no auto wallet update)."
    ""
    "8) Crons (LiteHost panel, every minute) - see deploy/litehost/cron.example"
    "   schedule:run + queue:work database --stop-when-empty --max-time=55 --tries=5"
    ""
    "9) Test"
    "   https://spinluck.ng/email-logo.png"
    "   https://spinluck.ng - hard refresh (Ctrl+F5)"
    "   Player login - wallet balance top-right; Game Lobby - prize amounts"
    ""
) | Set-Content -Path $instructionsPath -Encoding UTF8

Write-Host ""
Write-Host "Created:" -ForegroundColor Green
Write-Host "  $frontendZip  -> extract into /public_html" -ForegroundColor Green
Write-Host "  $backendZip   -> extract into /api.spinluck.ng" -ForegroundColor Green
Write-Host "  $instructionsPath" -ForegroundColor Green
if ($IncludeVendor) {
    Write-Host "Backend includes vendor/ - upload and extract, then clear bootstrap/cache on server." -ForegroundColor Cyan
} else {
    Write-Host "Then run composer install on the server via SSH." -ForegroundColor Cyan
}
