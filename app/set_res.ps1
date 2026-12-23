param([ValidateSet('compat','reset')][string]$Mode = 'compat')
$adb = Join-Path $PSScriptRoot 'resources\platform-tools\adb.exe'
$dev = (& $adb devices | Where-Object { $_ -match '\tdevice$' } | Select-Object -First 1)
if (-not $dev) {
  Write-Host "No Android device detected!" -ForegroundColor Red
  exit 1
}
$serial = ($dev -split '\t')[0]
if ($Mode -eq 'reset') {
  Write-Host "Resetting display resolution on $serial..." -ForegroundColor Cyan
  & $adb -s $serial shell wm size reset
  & $adb -s $serial shell wm density reset
} else {
  $sizeLine = (& $adb -s $serial shell wm size | Select-String 'Physical size:\s*(\d+)x(\d+)' | Select-Object -First 1)
  $denLine  = (& $adb -s $serial shell wm density | Select-String 'Physical density:\s*(\d+)' | Select-Object -First 1)
  if ($sizeLine -and $denLine) {
    $pw = [int]$sizeLine.Matches[0].Groups[1].Value
    $pd = [int]$denLine.Matches[0].Groups[1].Value
    $newDpi = [int][Math]::Round($pd * 1080.0 / $pw)
  } else {
    $newDpi = 440
  }
  Write-Host "Setting $serial to 1080x2400 @ ${newDpi}dpi..." -ForegroundColor Cyan
  & $adb -s $serial shell wm size 1080x2400
  & $adb -s $serial shell wm density $newDpi
}
& $adb -s $serial shell wm size
& $adb -s $serial shell wm density
