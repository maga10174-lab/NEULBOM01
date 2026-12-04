@echo off
rem Neulbom daily occupancy sheet export - run every day by Windows Task Scheduler
chcp 65001 >nul
cd /d "%~dp0"
node export.mjs >> "%~dp0export.log" 2>&1
