# One-shot: build frontend + zip frontend + backend (with vendor) for LiteHost upload-only deploy.
# Usage:  .\scripts\prepare-litehost-upload.ps1
#
# After this finishes, upload the two zips from deploy\out\ (see UPLOAD-INSTRUCTIONS.txt).

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $projectRoot "backend"

Write-Host "=== SpinLuck LiteHost upload pack ===" -ForegroundColor Cyan
Write-Host ""

Write-Host "[1/3] Building frontend for production..." -ForegroundColor Cyan
& (Join-Path $PSScriptRoot "build-for-litehost.ps1")

Write-Host ""
$autoload = Join-Path $backend "vendor\autoload.php"
if (-not (Test-Path $autoload)) {
    Write-Host "[2/3] Ensuring backend vendor/ (composer install --no-dev)..." -ForegroundColor Cyan
    Push-Location $backend
    try {
        composer install --no-dev --optimize-autoloader --no-interaction --no-ansi
        if ($LASTEXITCODE -ne 0) {
            throw "composer install failed with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }
} else {
    Write-Host "[2/3] backend/vendor/ already present - skipping composer install." -ForegroundColor Cyan
}

Write-Host ""
Write-Host "[3/3] Creating upload zips (backend includes vendor/)..." -ForegroundColor Cyan
& (Join-Path $PSScriptRoot "package-litehost-uploads.ps1") -IncludeVendor

Write-Host ""
Write-Host "Done. Open deploy\out\UPLOAD-INSTRUCTIONS.txt" -ForegroundColor Green
