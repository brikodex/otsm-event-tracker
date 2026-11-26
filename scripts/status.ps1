<#
.SYNOPSIS
    Affiche l'etat du hotspot Windows, du serveur local, du disque et des sauvegardes.
#>
param(
    [int]$Port = 3000
)

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$StorageDir = Join-Path $ProjectRoot "storage"
$BackupsDir = Join-Path $ProjectRoot "backups"

Write-Host "====================================================" -ForegroundColor DarkGreen
Write-Host "  STATUT OTSM EVENT TRACKER" -ForegroundColor White
Write-Host "====================================================" -ForegroundColor DarkGreen

# Hotspot & IPv4
$ipv4List = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -ne "127.0.0.1" -and $_.IPAddress -notlike "169.254.*" }

$hotspot = $ipv4List | Where-Object {
    $_.IPAddress -eq "192.168.137.1" -or
    $_.InterfaceAlias -like "*Local Area Connection*" -or
    $_.InterfaceAlias -like "*Connexion au*" -or
    $_.InterfaceAlias -like "*Wi-Fi Direct*" -or
    $_.InterfaceAlias -like "*Hotspot*"
} | Select-Object -First 1

if ($hotspot) {
    Write-Host "Hotspot Wi-Fi    : ACTIF ($($hotspot.InterfaceAlias) -> $($hotspot.IPAddress))" -ForegroundColor Green
} else {
    Write-Host "Hotspot Wi-Fi    : NON DETECTE" -ForegroundColor Yellow
}

$activeIp = if ($hotspot) { $hotspot.IPAddress } elseif ($ipv4List) { ($ipv4List | Select-Object -First 1).IPAddress } else { "127.0.0.1" }
Write-Host "Adresse IP       : $activeIp"

# Serveur & Port
$conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($conn) {
    Write-Host "Serveur Node.js  : EN LIGNE (PID $($conn[0].OwningProcess))" -ForegroundColor Green
} else {
    Write-Host "Serveur Node.js  : ARRETE" -ForegroundColor Red
}
Write-Host "Port             : $Port"
Write-Host "URL d'acces      : http://${activeIp}:${Port}" -ForegroundColor Cyan

# Pare-feu Windows (regles bloquantes Node.js / regle port 3000)
$nodeBlocks = Get-NetFirewallRule -DisplayName "Node.js JavaScript Runtime" -ErrorAction SilentlyContinue |
    Where-Object { $_.Enabled -eq "True" -and $_.Direction -eq "Inbound" -and $_.Action -eq "Block" }
$otsmAllow = Get-NetFirewallRule -DisplayName "OTSM Event Tracker" -ErrorAction SilentlyContinue |
    Where-Object { $_.Enabled -eq "True" -and $_.Direction -eq "Inbound" -and $_.Action -eq "Allow" }

if ($nodeBlocks) {
    Write-Host "Pare-feu Windows : BLOQUE (Node.js JavaScript Runtime est en 'Block')" -ForegroundColor Red
} elseif ($otsmAllow) {
    Write-Host "Pare-feu Windows : AUTORISE (regle OTSM Event Tracker active)" -ForegroundColor Green
} else {
    Write-Host "Pare-feu Windows : REGLE OTSM ABSENTE (port $Port peut etre bloque)" -ForegroundColor Yellow
}

# Disque disponible
$driveLetter = (Split-Path -Qualifier $ProjectRoot).TrimEnd(":")
$drive = Get-PSDrive -Name $driveLetter -ErrorAction SilentlyContinue
if ($drive) {
    $freeGb = [math]::Round($drive.Free / 1GB, 2)
    Write-Host "Espace disque    : $freeGb Go libres sur ${driveLetter}:"
}

# Derniere sauvegarde
$latestBackup = Get-ChildItem -Path $BackupsDir -Filter "*.json" -Recurse -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($latestBackup) {
    Write-Host "Derniere sauv.   : $($latestBackup.Name) ($($latestBackup.LastWriteTime))"
} else {
    Write-Host "Derniere sauv.   : Aucune sauvegarde trouvee" -ForegroundColor Yellow
}

# Inscriptions
$regPath = Join-Path $StorageDir "registrations.json"
if (Test-Path $regPath) {
    node -e "const d=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));const p=d.registrations.reduce((s,r)=>s+r.totalPeople,0);console.log('Donnees JSON     : '+d.registrations.length+' inscriptions / '+p+' personnes');" "$regPath"
}
