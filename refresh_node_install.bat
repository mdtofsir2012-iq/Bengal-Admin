@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto node_missing

where npm >nul 2>nul
if errorlevel 1 goto npm_missing

echo Using installed Node.js:
node --version
if errorlevel 1 goto node_failed
call npm --version
if errorlevel 1 goto npm_failed

if exist "node_modules" (
    echo Removing old node_modules...
    rmdir /s /q "node_modules"
    if exist "node_modules" goto node_modules_remove_failed
)

if exist ".next" (
    echo Removing old .next...
    rmdir /s /q ".next"
    if exist ".next" goto next_remove_failed
)

echo Installing dependencies from package.json without changing package-lock.json...
call npm install --package-lock=false --include=optional
if errorlevel 1 goto install_failed

echo Done.
pause
exit /b 0

:node_missing
echo ERROR: Node.js was not found in PATH.
goto failed

:npm_missing
echo ERROR: npm was not found in PATH.
goto failed

:node_failed
echo ERROR: Could not read the Node.js version.
goto failed

:npm_failed
echo ERROR: Could not read the npm version.
goto failed

:node_modules_remove_failed
echo ERROR: Could not remove node_modules.
goto failed

:next_remove_failed
echo ERROR: Could not remove .next.
goto failed

:install_failed
echo ERROR: Dependency installation failed.

:failed
echo.
pause
exit /b 1
