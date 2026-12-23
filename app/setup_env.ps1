$ErrorActionPreference = 'Stop'
$appDir = $PSScriptRoot
Write-Host "====================================================" -ForegroundColor Cyan
Write-Host "  QQPet-Steward Universal Pro - Environment Setup" -ForegroundColor Cyan
Write-Host "====================================================" -ForegroundColor Cyan

# 1. Check / install VC++ v14 Redistributable (needed by onnxruntime on Windows)
$msvcp = Get-Item 'C:\Windows\System32\msvcp140.dll' -ErrorAction SilentlyContinue
if (-not $msvcp -or [version]$msvcp.VersionInfo.FileVersion -lt [version]'14.40.0.0') {
  Write-Host "[1/4] Updating Microsoft VC++ v14 Redistributable (x64)..." -ForegroundColor Yellow
  winget install --id Microsoft.VCRedist.2015+.x64 -e --silent --accept-package-agreements --accept-source-agreements
} else {
  Write-Host "[1/4] VC++ Runtime OK ($($msvcp.VersionInfo.FileVersion))" -ForegroundColor Green
}

# 2. Check / install Python 3.13
$pyCandidates = @(
  "$env:LOCALAPPDATA\Programs\Python\Python313\python.exe",
  (Get-Command python -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
) | Where-Object { $_ -and (Test-Path $_) -and ($_ -notmatch 'WindowsApps\\python\.exe$') }
$py = $pyCandidates | Select-Object -First 1
if (-not $py) {
  Write-Host "[2/4] Installing Python 3.13 via winget..." -ForegroundColor Yellow
  winget install --id Python.Python.3.13 -e --silent --accept-package-agreements --accept-source-agreements --scope user
  $py = "$env:LOCALAPPDATA\Programs\Python\Python313\python.exe"
}
if (-not (Test-Path $py)) {
  throw "Python 3.13 not found. Please install Python 3.13 from https://www.python.org/downloads/ and re-run."
}
Write-Host "[2/4] Python OK: $py" -ForegroundColor Green

# 3. Create venv & install pinned dependencies (no Frida!)
$venvPy = Join-Path $appDir '.venv\Scripts\python.exe'
$venvPip = Join-Path $appDir '.venv\Scripts\pip.exe'
if (-not (Test-Path $venvPy)) {
  Write-Host "[3/4] Creating virtual environment (.venv)..." -ForegroundColor Yellow
  & $py -m venv (Join-Path $appDir '.venv')
}
Write-Host "[3/4] Installing dependencies (offline-friendly models already bundled)..." -ForegroundColor Yellow
& $venvPip install -r (Join-Path $appDir 'requirements-pro.txt')

# 4. Self-check core imports + bundled adb + bundled OCR models
Write-Host "[4/4] Running self-check..." -ForegroundColor Yellow
$env:PYTHONUTF8 = '1'
& $venvPy -c "
import pathlib, onnxruntime, rapidocr, uiautomator2, PIL, yaml
print('  onnxruntime:', onnxruntime.__version__)
print('  uiautomator2:', uiautomator2.__version__)
m = pathlib.Path(r'$appDir') / 'runs' / 'models' / 'rapidocr'
print('  OCR models:', [f.name for f in sorted(m.glob('*.onnx'))])
adb = pathlib.Path(r'$appDir') / 'resources' / 'platform-tools' / 'adb.exe'
print('  bundled adb:', adb.exists())
"
Write-Host ""
Write-Host "Setup complete! Now connect your Android phone (USB Debugging ON) and double-click the launcher." -ForegroundColor Green
