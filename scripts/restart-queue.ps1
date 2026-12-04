# Signal queue workers to reload code after backend changes.
# Does not restart schedule:work (scheduler picks up code each run).

$ErrorActionPreference = "Stop"

$backend = Join-Path (Split-Path -Parent $PSScriptRoot) "backend"
$php = "php"
$laragonPhp = "C:\laragon\bin\php\php-8.1.10-Win32-vs16-x64\php.exe"
if (Test-Path $laragonPhp) {
    $php = $laragonPhp
}

Push-Location $backend
& $php artisan queue:restart
Pop-Location

Write-Host "Queue restart signal sent. Workers exit after the current job, then reload." -ForegroundColor Green
Write-Host "If no worker is running, start one: .\scripts\dev-workers.ps1" -ForegroundColor Yellow
