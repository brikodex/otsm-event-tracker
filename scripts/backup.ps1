<#
.SYNOPSIS
    Verifie l'integrite des fichiers JSON et cree une sauvegarde horodatee lisible.
#>
$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "Verification et sauvegarde des donnees OTSM..." -ForegroundColor Cyan

node -e @"
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const storageDir = path.join(root, 'storage');
const backupDir = path.join(root, 'backups', 'manual');
fs.mkdirSync(backupDir, { recursive: true });

const event = JSON.parse(fs.readFileSync(path.join(storageDir, 'event.json'), 'utf8'));
const registrations = JSON.parse(fs.readFileSync(path.join(storageDir, 'registrations.json'), 'utf8'));
const settings = JSON.parse(fs.readFileSync(path.join(storageDir, 'settings.json'), 'utf8'));
JSON.parse(fs.readFileSync(path.join(storageDir, 'admins.json'), 'utf8'));
JSON.parse(fs.readFileSync(path.join(storageDir, 'audit-log.json'), 'utf8'));

const { sessionSecret, ...settingsPublic } = settings;
const now = new Date(Date.now() + 3 * 3600 * 1000).toISOString().replace(/\.\d{3}Z$/, '+03:00');
const safeTag = now.replace(/[:+]/g, '-');
const filename = 'otsm-backup-manual-' + safeTag + '.json';
const outPath = path.join(backupDir, filename);

const bundle = {
  formatVersion: 1,
  createdAt: now,
  category: 'manual',
  event,
  registrations,
  settingsPublic
};

fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2) + '\n', 'utf8');

// Re-lecture de controle
const verified = JSON.parse(fs.readFileSync(outPath, 'utf8'));
const people = verified.registrations.registrations.reduce((s, r) => s + r.totalPeople, 0);
console.log('Sauvegarde valide creee : ' + outPath);
console.log('Contenu verifie : ' + verified.registrations.registrations.length + ' inscriptions, ' + people + ' personnes.');
"@
