@echo off
title Control de Aportes
cd /d "%~dp0"
echo Iniciando Control de Aportes...
start "" http://localhost:8765
python -m http.server 8765 >nul 2>&1
