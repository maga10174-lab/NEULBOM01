@echo off
rem Neulbom weekly backup - run by Windows Task Scheduler
chcp 65001 >nul
cd /d "%~dp0"
node backup.mjs >> "%~dp0backup.log" 2>&1
