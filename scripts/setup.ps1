<#
.SYNOPSIS
    Installation et initialisation locale d'OTSM Event Tracker sur Windows 11.
#>
param(
    [string]$AdminUser = "",
    [string]$AdminPassword = "",
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "====================================================" -ForegroundColor DarkGreen
Write-Host "  OTSM EVENT TRACKER - INSTALLATION WINDOWS 11" -ForegroundColor White
Write-Host "  Foire Economique Regionale Analanjirofo 2026" -ForegroundColor Gray
Write-Host "====================================================" -ForegroundColor DarkGreen
Write-Host ""

# 1. Verification de Node.js
Write-Host "[1/5] Verification de Node.js..." -ForegroundColor Cyan
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "ERREUR : Node.js n'est pas installe. Installez Node.js LTS puis relancez ce script." -ForegroundColor Red
    exit 1
}
$nodeVersion = node -v
Write-Host "      Node.js detecte : $nodeVersion" -ForegroundColor Green

# 2. Dependances npm
Write-Host "[2/5] Verification des dependances..." -ForegroundColor Cyan
if (-not (Test-Path (Join-Path $ProjectRoot "node_modules"))) {
    Write-Host "      Installation des paquets npm (connexion requise avant la foire)..." -ForegroundColor Yellow
    npm install
} else {
    Write-Host "      Dossier node_modules deja present." -ForegroundColor Green
}

# 3. Dossiers locaux
Write-Host "[3/5] Preparation des dossiers de stockage et sauvegardes..." -ForegroundColor Cyan
$dirs = @(
    "storage",
    "backups\daily",
    "backups\manual",
    "backups\pre-restore",
    "exports"
)
foreach ($d in $dirs) {
    $full = Join-Path $ProjectRoot $d
    if (-not (Test-Path $full)) {
        New-Item -ItemType Directory -Path $full -Force | Out-Null
    }
}
Write-Host "      Dossiers prets." -ForegroundColor Green

# 4. Initialisation des fichiers JSON et compte administrateur principal
Write-Host "[4/5] Initialisation du stockage JSON et du compte administrateur..." -ForegroundColor Cyan

if ([string]::IsNullOrWhiteSpace($AdminUser)) {
    $inputUser = Read-Host "      Identifiant administrateur principal [defaut: admin]"
    $AdminUser = if ([string]::IsNullOrWhiteSpace($inputUser)) { "admin" } else { $inputUser.Trim() }
}

if ([string]::IsNullOrWhiteSpace($AdminPassword)) {
    $secPass = Read-Host "      Mot de passe administrateur (min. 8 car., Entree = conserver/defaut)" -AsSecureString
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPass)
    try {
        $AdminPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
    } finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

$env:OTSM_SETUP_USER = $AdminUser
$env:OTSM_SETUP_PASS = $AdminPassword

node -e @"
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const root = process.cwd();
const storageDir = path.join(root, 'storage');

function writeIfMissing(file, data) {
  const full = path.join(storageDir, file);
  if (!fs.existsSync(full)) {
    fs.writeFileSync(full, JSON.stringify(data, null, 2) + '\n', 'utf8');
  }
}

const now = new Date(Date.now() + 3 * 3600 * 1000).toISOString().replace(/\.\d{3}Z$/, '+03:00');

writeIfMissing('event.json', {
  id: 'FAIRE-ANALANJIROFO-2026',
  name: 'Foire Économique Régionale Analanjirofo',
  organization: 'Office du Tourisme de Sainte-Marie',
  location: 'Fénérive-Est, Madagascar',
  startDate: '2026-11-27',
  endDate: '2026-11-29',
  timezone: 'Indian/Antananarivo',
  status: 'active'
});

writeIfMissing('registrations.json', { version: 1, registrations: [] });
writeIfMissing('audit-log.json', { version: 1, entries: [] });
writeIfMissing('settings.json', {
  version: 1,
  wifiSsid: 'OTSM-FOIRE-2026',
  wifiSecurity: 'WPA',
  wifiPassword: '',
  serverPort: 3000,
  configuredIp: '',
  sessionHours: 12,
  sessionSecret: crypto.randomBytes(32).toString('hex'),
  retentionDays: 365,
  lastAutoBackupAt: null
});

const adminsPath = path.join(storageDir, 'admins.json');
const username = process.env.OTSM_SETUP_USER || 'admin';
const rawPass = process.env.OTSM_SETUP_PASS || '';

let adminsData = { version: 1, admins: [] };
if (fs.existsSync(adminsPath)) {
  adminsData = JSON.parse(fs.readFileSync(adminsPath, 'utf8'));
}

const existingIdx = adminsData.admins.findIndex(a => a.username.toLowerCase() === username.toLowerCase());
if (existingIdx >= 0) {
  if (rawPass.length >= 8) {
    adminsData.admins[existingIdx].passwordHash = bcrypt.hashSync(rawPass, 10);
    adminsData.admins[existingIdx].updatedAt = now;
    console.log('      Mot de passe mis a jour pour:', username);
  } else {
    console.log('      Compte existant conserve pour:', username);
  }
} else {
  const effectivePass = rawPass.length >= 8 ? rawPass : 'OtsmFoire2026!';
  adminsData.admins.push({
    id: 'ADM-' + String(adminsData.admins.length + 1).padStart(3, '0'),
    username,
    fullName: 'Administrateur Principal OTSM',
    role: 'super_admin',
    passwordHash: bcrypt.hashSync(effectivePass, 10),
    active: true,
    createdAt: now,
    updatedAt: null
  });
  console.log('      Compte super_admin cree:', username);
  if (rawPass.length < 8) {
    console.log('      Mot de passe initial applique (voir README.md). Changez-le des la premiere connexion.');
  }
}
fs.writeFileSync(adminsPath, JSON.stringify(adminsData, null, 2) + '\n', 'utf8');
"@

$env:OTSM_SETUP_USER = $null
$env:OTSM_SETUP_PASS = $null

# 5. Build de production
if (-not $SkipBuild) {
    Write-Host "[5/5] Compilation de l'application en mode production..." -ForegroundColor Cyan
    npm run build
} else {
    Write-Host "[5/5] Compilation ignoree (-SkipBuild)." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Installation terminee." -ForegroundColor Green
Write-Host "NOTE PARE-FEU (PowerShell Administrateur) : Pour autoriser les smartphones sur le port 3000 :" -ForegroundColor Gray
Write-Host "Get-NetFirewallRule -DisplayName 'Node.js JavaScript Runtime' -ErrorAction SilentlyContinue | Where-Object { `$_.Action -eq 'Block' } | Remove-NetFirewallRule" -ForegroundColor Gray
Write-Host "New-NetFirewallRule -DisplayName 'OTSM Event Tracker' -Direction Inbound -Protocol TCP -LocalPort 3000 -Profile Private,Public -Action Allow" -ForegroundColor Gray
