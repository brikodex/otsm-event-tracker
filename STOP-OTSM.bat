@echo off
title OTSM Event Tracker - Arret
echo ====================================================
echo   OTSM EVENT TRACKER - ARRET PROPRE
echo ====================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop.ps1"
echo.
pause
