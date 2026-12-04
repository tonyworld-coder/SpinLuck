# Create github.com/tonyworld-coder/SpinLuck and push (run after: gh auth login)
# Usage: powershell -ExecutionPolicy Bypass -File .\scripts\publish-to-github.ps1

$ErrorActionPreference = "Stop"
$gh = "C:\Program Files\GitHub CLI\gh.exe"
if (-not (Test-Path $gh)) { $gh = "gh" }

$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

Write-Host "Checking GitHub CLI login..." -ForegroundColor Cyan
& $gh auth status
if ($LASTEXITCODE -ne 0) {
    Write-Host "Run: gh auth login" -ForegroundColor Yellow
    exit 1
}

$repo = "tonyworld-coder/SpinLuck"
Write-Host "Checking if $repo exists..." -ForegroundColor Cyan
& $gh repo view $repo 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Creating public repository $repo ..." -ForegroundColor Cyan
    & $gh repo create SpinLuck --public --description "Full-stack game lobby platform — Laravel API + React PWA"
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} else {
    Write-Host "Repository already exists." -ForegroundColor Green
}

if (-not (git remote get-url origin 2>$null)) {
    git remote add origin "https://github.com/$repo.git"
} else {
    git remote set-url origin "https://github.com/$repo.git"
}

Write-Host "Pushing main..." -ForegroundColor Cyan
git push -u origin main

Write-Host ""
Write-Host "Done: https://github.com/$repo" -ForegroundColor Green