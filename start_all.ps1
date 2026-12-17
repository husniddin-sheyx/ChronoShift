# Chrono Shift — One-click startup script
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting Chrono Shift on http://127.0.0.1:8081 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; python -m http.server 8081"
Start-Process "http://127.0.0.1:8081"
