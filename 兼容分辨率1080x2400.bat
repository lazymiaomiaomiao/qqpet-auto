@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\set_res.ps1" -Mode compat
pause
