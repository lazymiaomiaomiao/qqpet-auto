$ErrorActionPreference = 'SilentlyContinue'
$appDir = $PSScriptRoot
$pyw = Join-Path $appDir '.venv\Scripts\pythonw.exe'
$py  = Join-Path $appDir '.venv\Scripts\python.exe'
$dash = Join-Path $appDir 'dashboard.py'
$port = 8787
$url = "http://127.0.0.1:$port"

if (-not (Test-Path $py)) {
  Add-Type -AssemblyName PresentationFramework
  [System.Windows.MessageBox]::Show("Virtual environment not found. Please run first-time setup (.bat) first!", "QQPet-Steward") | Out-Null
  exit 1
}

function Test-Port {
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $ar = $c.BeginConnect('127.0.0.1', $port, $null, $null)
    $ok = $ar.AsyncWaitHandle.WaitOne(250, $false)
    if ($ok -and $c.Connected) { $c.Close(); return $true }
    $c.Close()
  } catch {}
  return $false
}

if (-not (Test-Port)) {
  $env:PYTHONUTF8 = '1'
  $exe = if (Test-Path $pyw) { $pyw } else { $py }
  Start-Process -FilePath $exe -ArgumentList "`"$dash`" --port $port" -WorkingDirectory $appDir -WindowStyle Hidden
  for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 250
    if (Test-Port) { break }
  }
}

$existingWin = Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -eq 'QQ宠物托管' } | Select-Object -First 1
if ($existingWin) {
  Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class WinFocus {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
}
"@ -ErrorAction SilentlyContinue
  [WinFocus]::ShowWindowAsync($existingWin.MainWindowHandle, 9) | Out-Null
  [WinFocus]::SetForegroundWindow($existingWin.MainWindowHandle) | Out-Null
  exit 0
}

$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($browser) {
  $profile = Join-Path $appDir 'runs\app_window_profile'
  Start-Process -FilePath $browser -ArgumentList "--app=$url --window-size=430,880 --user-data-dir=`"$profile`" --no-first-run --no-default-browser-check"
} else {
  Start-Process $url
}
