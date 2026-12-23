@echo off
chcp 65001 >nul
title Next.js - Cloudflare Stable Tunnel
cd /d "%~dp0"

echo ===================================================
echo Starting Next.js and Cloudflare Stable Tunnel...
echo ===================================================

if not defined ADMIN_TOKEN if not exist ".admin_token.dpapi" (
    echo No saved Worker ADMIN_TOKEN found.
    echo A new token will be generated. Copy it to the Cloudflare Worker secret named ADMIN_TOKEN.
    echo Save/deploy the Worker, then press Enter in this window to continue.
    echo.
)

node n_server.js

echo.
echo Process finished. Check any error messages above.
pause
