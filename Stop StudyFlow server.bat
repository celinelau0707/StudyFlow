@echo off
rem Stops the tiny local server used for notifications.
powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort 47873 -State Listen -ErrorAction SilentlyContinue; if ($c) { $c | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }; Write-Host 'StudyFlow server stopped.' } else { Write-Host 'StudyFlow server is not running.' }; Start-Sleep -Seconds 1"
