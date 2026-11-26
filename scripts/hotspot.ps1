<#
.SYNOPSIS
    Active ou verifie le point d'acces mobile Windows 11 via l'API WinRT,
    meme sans connexion Internet ni Wi-Fi amont (en utilisant vEthernet / Loopback si disponible).
#>
param(
    [ValidateSet("start", "stop", "status")]
    [string]$Action = "status",
    [string]$Ssid = "",
    [string]$Password = ""
)

$ErrorActionPreference = "Stop"

[Windows.Networking.Connectivity.NetworkInformation, Windows.Networking.Connectivity, ContentType = WindowsRuntime] | Out-Null
[Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager, Windows.Networking.NetworkOperators, ContentType = WindowsRuntime] | Out-Null
[Windows.Networking.NetworkOperators.NetworkOperatorTetheringAccessPointConfiguration, Windows.Networking.NetworkOperators, ContentType = WindowsRuntime] | Out-Null

function Await-WinRT($AsyncOp) {
    $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like "IAsyncOperation*"
    } | Select-Object -First 1)

    $resultType = $AsyncOp.GetType().GetInterfaces() |
        Where-Object { $_.IsGenericType -and $_.GetGenericTypeDefinition().Name -like "IAsyncOperation*" } |
        Select-Object -First 1

    if ($resultType -and $asTaskGeneric) {
        $genericMethod = $asTaskGeneric.MakeGenericMethod($resultType.GetGenericArguments()[0])
        $task = $genericMethod.Invoke($null, @($AsyncOp))
        $task.Wait()
        return $task.Result
    }

    $asTaskAction = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq "IAsyncAction"
    } | Select-Object -First 1)
    if ($asTaskAction) {
        $task = $asTaskAction.Invoke($null, @($AsyncOp))
        $task.Wait()
    }
    return $null
}

$profiles = [Windows.Networking.Connectivity.NetworkInformation]::GetConnectionProfiles() |
    Where-Object { $_.GetNetworkConnectivityLevel() -ne "None" }

# Preferer un profil local (vEthernet / Loopback / Ethernet) pour rester independant du Wi-Fi Internet,
# sinon utiliser le premier profil actif disponible.
$selected = $profiles | Where-Object {
    $_.ProfileName -like "*vEthernet*" -or $_.ProfileName -like "*Loopback*" -or $_.ProfileName -like "*Ethernet*"
} | Select-Object -First 1

if (-not $selected) {
    $selected = $profiles | Select-Object -First 1
}

if (-not $selected) {
    Write-Host "ERREUR : Aucun profil reseau actif trouve (ni Wi-Fi, ni Ethernet, ni vEthernet/Loopback)." -ForegroundColor Red
    Write-Host "Astuce : Activez Hyper-V Default Switch, ou ajoutez 'Microsoft KM-TEST Loopback Adapter' dans le Gestionnaire de peripheriques, ou branchez un telephone en partage USB." -ForegroundColor Yellow
    exit 1
}

$cap = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::GetTetheringCapabilityFromConnectionProfile($selected)
$mgr = [Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile($selected)
$cfg = $mgr.GetCurrentAccessPointConfiguration()

Write-Host "Profil utilise   : $($selected.ProfileName) (Capacite: $cap)" -ForegroundColor Cyan
Write-Host "Etat actuel      : $($mgr.TetheringOperationalState) (Max clients: $($mgr.MaxClientCount))"
Write-Host "SSID Windows     : $($cfg.Ssid)"
Write-Host "Bande            : $($cfg.Band)"

if ($Action -eq "status") {
    exit 0
}

if ($Action -eq "stop") {
    $res = Await-WinRT ($mgr.StopTetheringAsync())
    Write-Host "Arret hotspot    : $($res.Status)" -ForegroundColor Yellow
    exit 0
}

if ($Ssid -or $Password) {
    $newCfg = New-Object Windows.Networking.NetworkOperators.NetworkOperatorTetheringAccessPointConfiguration
    $newCfg.Ssid = if ($Ssid) { $Ssid } else { $cfg.Ssid }
    $newCfg.Passphrase = if ($Password) { $Password } else { $cfg.Passphrase }
    $newCfg.Band = [Windows.Networking.NetworkOperators.TetheringWiFiBand]::TwoPointFourGigahertz
    Await-WinRT ($mgr.ConfigureAccessPointAsync($newCfg)) | Out-Null
    Write-Host "Configuration SSID/2.4GHz mise a jour : $($newCfg.Ssid)" -ForegroundColor Green
}

if ($mgr.TetheringOperationalState -ne "On") {
    $res = Await-WinRT ($mgr.StartTetheringAsync())
    Write-Host "Demarrage hotspot: $($res.Status)" -ForegroundColor Green
    if ($res.Status -ne "Success") {
        Write-Host "Detail erreur    : $($res.AdditionalErrorMessage)" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "Le point d'acces mobile est deja actif." -ForegroundColor Green
}
