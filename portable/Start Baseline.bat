@echo off
title Baseline
cd /d "%~dp0"
if not exist "app\python\python.exe" (
  echo Baseline cannot start from inside the zip.
  echo Right-click the zip, choose Extract All, then double-click Start Baseline.bat in the extracted folder.
  pause
  exit /b 1
)
"app\python\python.exe" -I -u "app\baseline_portable.py"
if errorlevel 1 pause
