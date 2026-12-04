# Safe full rebuild: frontend build + fresh deploy zips (absolute paths only)
# Usage:  powershell -ExecutionPolicy Bypass -File C:\laragon\www\SpinLuck\scripts\rebuild-deploy-zips.ps1

$ErrorActionPreference = "Stop"

$projectRoot = "C:\laragon\www\SpinLuck"
$outDir = Join-Path $projectRoot "deploy\out"
$packageScript = Join-Path $projectRoot "scripts\package-litehost-uploads.ps1"

if (-not (Test-Path $packageScript)) {
    Write-Error "Missing package script: $packageScript"
}

New-Item -ItemType Directory -Force -Path $outDir | Out-Null

foreach ($name in @("spinluck-frontend-public_html.zip", "spinluck-backend-api-upload.zip", "UPLOAD-INSTRUCTIONS.txt")) {
    $path = Join-Path $outDir $name
    if (Test-Path $path) {
        Remove-Item -LiteralPath $path -Force
        Write-Host "Removed old $name" -ForegroundColor DarkGray
    }
}

& $packageScript

Write-Host ""
Write-Host "Done. Upload from:" -ForegroundColor Green
Write-Host "  $outDir" -ForegroundColor Green
