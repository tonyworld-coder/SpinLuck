# Stop SpinLuck queue workers and schedulers (php artisan queue:work / schedule:work)

$stopped = 0

Get-CimInstance Win32_Process -Filter "Name = 'php.exe'" -ErrorAction SilentlyContinue |
    Where-Object {
        $_.CommandLine -match 'artisan\s+(queue:work|schedule:work)'
    } |
    ForEach-Object {
        Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
        $stopped++
    }

if ($stopped -gt 0) {
    Write-Host "Stopped $stopped worker process(es)." -ForegroundColor Yellow
} else {
    Write-Host "No queue/scheduler workers were running." -ForegroundColor DarkGray
}
