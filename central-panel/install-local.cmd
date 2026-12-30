@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if /i "%~1"=="rollback" (
 node tools/install-local.cjs rollback
 exit /b
)
call npm.cmd run build || exit /b 1
node tools/install-local.cjs
