@echo off
setlocal
cd /d "%~dp0" || exit /b 1
call npm.cmd start
set "exit_code=%errorlevel%"
if "%exit_code%"=="0" exit /b 0
echo.
echo The central panel could not start. See the error above.
pause
exit /b %exit_code%
