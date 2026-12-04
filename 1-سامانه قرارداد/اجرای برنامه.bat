@echo off
chcp 65001 >nul
cd /d "%~dp0"
start "" "BanaSazanContracts.exe" --app "%CD%\app"
exit
