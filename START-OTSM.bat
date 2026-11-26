@echo off
title OTSM Event Tracker - Demarrage
echo ====================================================
echo   OTSM EVENT TRACKER - FOIRE ANALANJIROFO 2026
echo ====================================================
echo.
echo Demarrage du serveur local en cours...
echo Assurez-vous que le point d'acces mobile Windows 11 est active.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start.ps1"
if errorlevel 1 (
    echo.
    echo [ERREUR] Le serveur s'est arrete avec une erreur.
    pause
)
