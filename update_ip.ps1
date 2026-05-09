
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -ne '127.0.0.1' } | Select-Object -First 1).IPAddress

if (-not $ip) {
    Write-Host "Could not detect local IP address. Please ensure you are connected to a network." -ForegroundColor Red
    exit
}

Write-Host "Detected Local IP: $ip" -ForegroundColor Cyan

$filesToUpdate = @(
    "apps/partner/.env",
    "apps/user/.env",
    "apps/partner/services/apiClient.ts",
    "apps/partner/services/baseUrl.ts",
    "apps/user/services/apiClient.ts",
    "apps/user/services/baseUrl.ts",
    "apps/partner/app/upload-docs.tsx"
)

foreach ($file in $filesToUpdate) {
    $fullPath = Join-Path (Get-Location) $file
    if (Test-Path $fullPath) {
        Write-Host "Updating $file..."
        $content = Get-Content $fullPath
        # Regex to match 10.x.x.x or 192.168.x.x patterns for the API URL
        $newContent = $content -replace 'http://\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}:8000', "http://$($ip):8000"
        Set-Content -Path $fullPath -Value $newContent
    }
}

Write-Host "`nIP Sync Complete!" -ForegroundColor Green
Write-Host "1. Restart the Backend: python manage.py runserver 0.0.0.0:8000"
Write-Host "2. Restart Mobile Apps: npm start -c (to clear cache)"
