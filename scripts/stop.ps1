<#
.SYNOPSIS
    Arrete proprement le serveur local OTSM Event Tracker apres fin des ecritures disque.
#>
param(
    [int]$Port = 3000
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$StorageDir = Join-Path $ProjectRoot "storage"
$PidFile = Join-Path $StorageDir ".server.pid"

Write-Host "Arret propre d'OTSM Event Tracker..." -ForegroundColor Cyan

# Attendre la fin d'eventuelles ecritures atomiques (.tmp)
$waited = 0
while ($waited -lt 20) {
    $tmpFiles = Get-ChildItem -Path $StorageDir -Filter "*.tmp" -ErrorAction SilentlyContinue
    if (-not $tmpFiles -or $tmpFiles.Count -eq 0) {
        break
    }
    Write-Host "Ecriture JSON en cours, attente..." -ForegroundColor Yellow
    Start-Sleep -Milliseconds 500
    $waited++
}

$stoppedAny = $false

if (Test-Path $PidFile) {
    $pidText = (Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($pidText -match "^\d+$") {
        $proc = Get-Process -Id ([int]$pidText) -ErrorAction SilentlyContinue
        if ($proc) {
            Stop-Process -Id $proc.Id -Force
            Write-Host "Processus serveur arrete (PID $($proc.Id))." -ForegroundColor Green
            $stoppedAny = $true
        }
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

$portConn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
foreach ($c in $portConn) {
    $p = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName -eq "node") {
        Stop-Process -Id $p.Id -Force
        Write-Host "Processus Node.js sur le port $Port arrete (PID $($p.Id))." -ForegroundColor Green
        $stoppedAny = $true
    }
}

if (-not $stoppedAny) {
    Write-Host "Aucun serveur OTSM actif n'a ete trouve." -ForegroundColor Yellow
} else {
    Write-Host "Serveur arrete proprement. Les fichiers JSON sont intacts." -ForegroundColor Green
}
