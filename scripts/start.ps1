<#
.SYNOPSIS
    Demarre le serveur local OTSM Event Tracker sur Windows 11 (0.0.0.0:3000).
#>
param(
    [int]$Port = 3000
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

$PidFile = Join-Path $ProjectRoot "storage\.server.pid"

Write-Host "====================================================" -ForegroundColor DarkGreen
Write-Host "  DEMARRAGE OTSM EVENT TRACKER" -ForegroundColor White
Write-Host "====================================================" -ForegroundColor DarkGreen

# Verification du build production
if (-not (Test-Path (Join-Path $ProjectRoot ".next\BUILD_ID"))) {
    Write-Host "Build de production absent. Lancement de 'npm run build'..." -ForegroundColor Yellow
    npm run build
}

# Verification si le port est deja utilise
$existingConn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($existingConn) {
    Write-Host "ATTENTION : Le port $Port est deja occupe (PID $($existingConn[0].OwningProcess))." -ForegroundColor Red
    Write-Host "Utilisez STOP-OTSM.bat ou scripts\stop.ps1 avant de redemarrer." -ForegroundColor Yellow
    exit 1
}

# Detection des adresses IPv4 locales et du Hotspot Windows 11
$ipv4List = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -ne "127.0.0.1" -and $_.IPAddress -notlike "169.254.*" }

$hotspotIp = ($ipv4List | Where-Object {
    $_.IPAddress -eq "192.168.137.1" -or
    $_.InterfaceAlias -like "*Local Area Connection*" -or
    $_.InterfaceAlias -like "*Connexion au*" -or
    $_.InterfaceAlias -like "*Wi-Fi Direct*" -or
    $_.InterfaceAlias -like "*Hotspot*"
} | Select-Object -First 1).IPAddress

$displayIp = if ($hotspotIp) { $hotspotIp } elseif ($ipv4List) { ($ipv4List | Select-Object -First 1).IPAddress } else { "127.0.0.1" }

Write-Host ""
if ($hotspotIp) {
    Write-Host "[OK] Hotspot Windows detecte : $hotspotIp" -ForegroundColor Green
} else {
    Write-Host "[INFO] Hotspot 192.168.137.1 non detecte. Activez le point d'acces mobile Windows 11." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "URL publique locale (formulaire) : http://${displayIp}:${Port}" -ForegroundColor Cyan
Write-Host "URL administration               : http://${displayIp}:${Port}/admin" -ForegroundColor Cyan
Write-Host "Acces local PC                   : http://localhost:${Port}/admin" -ForegroundColor Gray
Write-Host ""

# Lancement du processus Node.js unique
$nextBin = Join-Path $ProjectRoot "node_modules\next\dist\bin\next"
if (-not (Test-Path $nextBin)) {
    Write-Host "ERREUR : Next.js introuvable dans node_modules. Executez scripts\setup.ps1." -ForegroundColor Red
    exit 1
}

$env:PORT = "$Port"
$env:TZ = "Indian/Antananarivo"

$proc = Start-Process -FilePath "node" `
    -ArgumentList "`"$nextBin`" start -H 0.0.0.0 -p $Port" `
    -WorkingDirectory $ProjectRoot `
    -NoNewWindow `
    -PassThru

$proc.Id | Out-File -FilePath $PidFile -Encoding ascii -Force
Write-Host "Serveur demarre (PID $($proc.Id)). Laissez cette fenetre ouverte pendant la foire." -ForegroundColor Green
Write-Host "Pour arreter proprement : utilisez STOP-OTSM.bat ou Ctrl+C." -ForegroundColor Gray

try {
    Wait-Process -Id $proc.Id
} finally {
    if (Test-Path $PidFile) {
        Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
    }
}
