# Build frontend for LiteHost (spinluck.ng / api.spinluck.ng)
# Usage:  .\scripts\build-for-litehost.ps1

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$srcEnv = Join-Path $projectRoot "deploy\litehost\frontend.env"
$destEnv = Join-Path $projectRoot "frontend\.env"

if (-not (Test-Path $srcEnv)) {
    Write-Error "Missing $srcEnv"
}

Copy-Item -Path $srcEnv -Destination $destEnv -Force
Write-Host "Using deploy/litehost/frontend.env -> frontend/.env" -ForegroundColor Cyan

& (Join-Path $PSScriptRoot "build-frontend.ps1")

$htaccess = Join-Path $projectRoot "frontend\public\.htaccess"
$distHtaccess = Join-Path $projectRoot "frontend\dist\.htaccess"
if ((Test-Path $htaccess) -and (Test-Path (Join-Path $projectRoot "frontend\dist"))) {
    Copy-Item -Path $htaccess -Destination $distHtaccess -Force
    Write-Host "Ensured frontend/dist/.htaccess for Apache SPA routes." -ForegroundColor Green
}

$distRoot = Join-Path $projectRoot "frontend\dist"
if (Test-Path $distRoot) {
    $label = "deploy-$(Get-Date -Format 'yyyy-MM-dd HH:mm') share-image-only sw-v67"
    $indexHtml = Join-Path $distRoot "index.html"
    $indexChunk = "unknown"
    $gameViewChunk = "unknown"

    if (Test-Path $indexHtml) {
        $html = Get-Content -Path $indexHtml -Raw
        if ($html -match 'src="/assets/(index-[^"]+\.js)"') {
            $indexChunk = $Matches[1]
        }
    }

    $assetsDir = Join-Path $distRoot "assets"
    if (Test-Path $assetsDir) {
        $gv = Get-ChildItem -Path $assetsDir -Filter "GameView-*.js" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($gv) {
            $gameViewChunk = $gv.Name
        }
    }

    $buildIdBody = @(
        $label
        "index=$indexChunk"
        "gameview=$gameViewChunk"
    ) -join "`n"

    Set-Content -Path (Join-Path $distRoot "build-id.txt") -Value $buildIdBody -Encoding UTF8 -NoNewline
    Copy-Item -Path (Join-Path $projectRoot "frontend\public\sw.js") -Destination (Join-Path $distRoot "sw.js") -Force
    Write-Host "Wrote dist/build-id.txt (with asset hashes) and sw.js" -ForegroundColor Green
}
