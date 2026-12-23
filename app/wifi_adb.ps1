$adb = Join-Path $PSScriptRoot 'resources\platform-tools\adb.exe'
$devs = & $adb devices | Where-Object { $_ -match '\tdevice$' } | ForEach-Object { ($_ -split '\t')[0] }
$usb = $devs | Where-Object { $_ -notmatch ':' } | Select-Object -First 1
if (-not $usb) {
  Write-Host "No USB Android device detected! Please plug in your phone with USB Debugging ON." -ForegroundColor Red
  exit 1
}
Write-Host "Detected USB device: $usb" -ForegroundColor Cyan
$ipLine = (& $adb -s $usb shell ip -f inet addr show wlan0) | Select-String 'inet\s+([0-9.]+)' | Select-Object -First 1
if (-not $ipLine) {
  Write-Host "Could not detect phone Wi-Fi IP. Please connect phone to the same Wi-Fi as this PC." -ForegroundColor Red
  exit 1
}
$ip = [regex]::Match($ipLine.Line, 'inet\s+([0-9.]+)').Groups[1].Value
Write-Host "Phone Wi-Fi IP: $ip" -ForegroundColor Green
& $adb -s $usb tcpip 5555
Start-Sleep -Seconds 2
& $adb connect "${ip}:5555"
& $adb devices -l
Write-Host ""
Write-Host "Done! If you see ${ip}:5555 as 'device', you can unplug the USB cable." -ForegroundColor Green
Write-Host "If multiple devices appear, set adb.device_serial to `"${ip}:5555`" in app\config.yaml." -ForegroundColor Yellow
