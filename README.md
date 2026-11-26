# OTSM Event Tracker — Foire Économique Régionale Analanjirofo 2026

Application web locale, mobile-first et autonome permettant à l'**Office du Tourisme de Sainte-Marie (OTSM)** d'enregistrer et de suivre les visiteurs de son stand pendant les **27, 28 et 29 novembre 2026** à Fénérive-Est, **sans connexion Internet**, directement sur l'ordinateur portable Windows 11 de l'OTSM.

---

## 1. Architecture retenue

- **Un seul service Node.js local** (`Next.js` + `TypeScript` + `Tailwind CSS`) écoutant sur `0.0.0.0:3000`.
- **Aucune base de données externe** (ni SQL, ni NoSQL, ni Vercel, ni CDN) : stockage centralisé en fichiers JSON atomiques dans `storage/` avec file d'attente par fichier, copies `.bak` et sauvegardes dans `backups/`.
- **Polices locales** (`Manrope` et `Inter` via `@fontsource`), icônes `lucide-react`, graphiques `Recharts`, QR Codes générés côté serveur (`qrcode`), exports Excel (`exceljs`), CSV UTF-8 BOM et JSON.
- **Horodatage serveur** verrouillé sur le fuseau `Indian/Antananarivo` (`UTC+03:00`).

---

## 2. Prérequis et installation (avant la foire)

1. Installer **Node.js LTS** (v20+ ou v24+) sur le PC Windows 11 de l'OTSM.
2. Ouvrir PowerShell dans le dossier du projet et lancer l'installation initiale :

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1
```

Ce script :
- Vérifie Node.js et installe les dépendances npm (étape à réaliser avec Internet avant le départ).
- Prépare `storage/`, `backups/` et `exports/`.
- Crée le compte administrateur principal (`admin`, mot de passe saisi lors de l'installation ; si laissé vide, le mot de passe initial par défaut est `OtsmFoire2026!`, à changer immédiatement dans **Paramètres**).
- Compile l'application Next.js en mode production (`npm run build`).

---

## 3. Réglages Windows 11 obligatoires le jour de la foire

1. **Alimentation secteur & veille** : brancher l'ordinateur sur secteur et désactiver la mise en veille (Écran et Veille sur « Jamais » sur secteur).
2. **Point d'accès mobile Windows 11 (avec ou sans Wi-Fi / Internet)** :
   - **Important (Windows 11 sans connexion amont)** : L'écran *Paramètres → Point d'accès mobile* de Windows 11 refuse souvent de s'activer s'il n'y a aucune connexion réseau active, et limite le hotspot Windows à **8 appareils simultanés**.
   - **Option A — Recommandée pour la foire (routeur Wi-Fi portable ou smartphone sans SIM)** : Utilisez un petit routeur Wi-Fi local (même sans Internet) ou un smartphone dédié diffusant le réseau `OTSM-FOIRE-2026`. Connectez le PC et les téléphones des visiteurs à ce réseau, puis validez l'IP du PC dans `/admin/qr-codes` (aucune limite à 8 clients).
   - **Option B — Hotspot Windows 11 autonome hors-ligne** : Ce PC dispose de l'interface virtuelle locale `vEthernet (Default Switch)` (ou vous pouvez ajouter la carte *Microsoft KM-TEST Loopback Adapter*). Vous pouvez piloter le hotspot Windows même sans Wi-Fi amont via :
     ```powershell
     powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\hotspot.ps1 -Action status
     powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\hotspot.ps1 -Action start -Ssid "OTSM-FOIRE-2026" -Password "MotDePasseOtsm"
     ```
   - Paramètres recommandés du réseau Wi-Fi : bande **2,4 GHz**, SSID `OTSM-FOIRE-2026`, sécurité **WPA2**.
3. **Pare-feu Windows (port `3000` et Node.js)** :
   Ne jamais désactiver globalement le pare-feu. Sous Windows 11, le point d'accès mobile utilise souvent le profil **Public** : si une alerte Windows a bloqué `Node.js JavaScript Runtime`, une règle `Block` prime sur les règles `Allow`. Dans PowerShell **en tant qu'administrateur**, exécutez :

```powershell
Get-NetFirewallRule -DisplayName "Node.js JavaScript Runtime" -ErrorAction SilentlyContinue | Where-Object { $_.Action -eq "Block" } | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName "OTSM Event Tracker" -Direction Inbound -Protocol TCP -LocalPort 3000 -Profile Private,Public -Action Allow
```

---

## 4. Démarrage, arrêt et contrôle

- **Démarrer le serveur** (après avoir activé le hotspot Wi-Fi) : double-cliquer sur `START-OTSM.bat`.
- **Arrêter proprement le serveur** (attend la fin des écritures JSON) : double-cliquer sur `STOP-OTSM.bat`.
- **Vérifier l'état complet (hotspot, IP, port, disque, dernière sauvegarde)** :

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\status.ps1
```

---

## 5. QR Codes (Wi-Fi et Inscription)

1. Connectez-vous à l'administration : `http://localhost:3000/admin/login`.
2. Ouvrez **Paramètres** pour renseigner le nom et le mot de passe du Wi-Fi `OTSM-FOIRE-2026`.
3. Ouvrez **QR Codes** : l'outil détecte automatiquement l'adresse IPv4 du hotspot Windows (ex. `192.168.137.1`).
4. Cliquez sur **Utiliser** / **Valider IP** puis téléchargez ou imprimez les deux affiches :
   - **QR Code 1 — Connexion Wi-Fi** (permet au visiteur de rejoindre `OTSM-FOIRE-2026`).
   - **QR Code 2 — Inscription visiteur** (ouvre `http://<IP_VALIDEE>:3000`).

---

## 6. Sauvegardes, exports et restauration

- **Sauvegarde manuelle rapide (script)** :
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\backup.ps1
  ```
- **Sauvegardes dans l'interface** : `/admin/backups` permet de créer une sauvegarde manuelle, vérifier l'intégrité JSON, télécharger une archive et (pour l'administrateur principal) restaurer une sauvegarde après confirmation explicite (une copie `pre-restore` est créée automatiquement avant tout remplacement).
- **Exports** : `/admin/reports` génère les fichiers `.xlsx` (3 feuilles : Synthèse, Inscriptions, Accompagnateurs), `.csv` (UTF-8 BOM compatible Excel) et `.json` (expurgé des secrets).

---

## 7. Mode hybride Vercel (Internet) + PC local (Hors-ligne)

L'application détecte automatiquement son environnement :
- **En local sur PC (sans variables Upstash)** : stockage sur disque dans `storage/*.json`.
- **Sur Vercel (avec Upstash Redis / Vercel KV)** : stockage persistant cloud avec verrous distribués.

### Déployer sur Vercel (pour les visiteurs avec Internet)

1. Dans votre projet Vercel, ajoutez l'intégration **Upstash for Redis** (Vercel Marketplace → crée automatiquement `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN`, ou `KV_REST_API_URL` / `KV_REST_API_TOKEN`).
2. Ajoutez les variables d'environnement suivantes dans **Settings → Environment Variables** sur Vercel :
   - `OTSM_SESSION_SECRET` : chaîne aléatoire d'au moins 32 caractères.
   - `OTSM_INITIAL_ADMIN_PASSWORD` : mot de passe initial du compte `admin` (min. 8 caractères).
   - `TZ` : `Indian/Antananarivo`.
3. Déployez le projet (`vercel --prod` ou via GitHub).
4. Connectez-vous à `https://<votre-projet>.vercel.app/admin/qr-codes` pour imprimer le **QR Code 2 (Internet)**.

### Fusionner les données Vercel et PC local sans doublons

À la fin de la journée ou de la foire :
1. Sur Vercel (`/admin/backups` ou `/admin/reports`), téléchargez une **Sauvegarde JSON** ou un **Export JSON**.
2. Sur le PC local (`/admin/backups`), cliquez sur **Fusionner un JSON** et sélectionnez ce fichier.
3. L'application crée automatiquement une copie de sécurité `pre-restore`, ignore les fiches déjà présentes et réattribue proprement les numéros `REG-2026-XXXXXX` en cas de collision.

---

## 8. Dépannage terrain

- **Le téléphone du visiteur affiche « Aucun accès Internet »** : comportement normal. Demander au visiteur de choisir « Rester connecté » ou de désactiver temporairement ses données mobiles (4G/3G) le temps de remplir le formulaire.
- **Un visiteur n'arrive pas à rejoindre le Wi-Fi** : un agent OTSM utilise le bouton **Saisie d'accueil** dans `/admin/registrations` pour enregistrer le visiteur depuis un appareil connecté.
- **L'adresse IP du hotspot a changé après un redémarrage** : ouvrez `/admin/qr-codes`, cliquez sur **Détecter le réseau**, validez la nouvelle IP et réimprimez/affichez le QR Code 2.
