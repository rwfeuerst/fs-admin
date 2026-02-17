#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Installs and configures Windows Remote Desktop (RDP) on a Windows machine.

.DESCRIPTION
    This script enables the Remote Desktop service, configures Windows Firewall rules,
    sets Network Level Authentication, and optionally creates a dedicated RDP user account.

.PARAMETER NLAEnabled
    Enable Network Level Authentication (NLA) for enhanced security. Default: $true

.PARAMETER RDPPort
    The port number to use for RDP. Default: 3389

.PARAMETER CreateUser
    Create a dedicated local user account for RDP access. Default: $false

.PARAMETER Username
    Username for the dedicated RDP account (used when CreateUser is $true).

.PARAMETER Password
    Password for the dedicated RDP account (used when CreateUser is $true).

.EXAMPLE
    # Basic setup with defaults
    .\setup-remote-desktop.ps1

.EXAMPLE
    # Setup with a custom port and a dedicated user
    .\setup-remote-desktop.ps1 -RDPPort 3390 -CreateUser -Username "rdpuser" -Password "SecureP@ss123"

.EXAMPLE
    # Setup without NLA (less secure, compatible with older clients)
    .\setup-remote-desktop.ps1 -NLAEnabled $false
#>

[CmdletBinding()]
param(
    [bool]$NLAEnabled = $true,
    [ValidateRange(1024, 65535)]
    [int]$RDPPort = 3389,
    [switch]$CreateUser,
    [string]$Username = "rdpuser",
    [string]$Password
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# ─────────────────────────────────────────────────────────────────────────────
# Helper functions
# ─────────────────────────────────────────────────────────────────────────────

function Write-Step {
    param([string]$Message)
    Write-Host "`n[*] $Message" -ForegroundColor Cyan
}

function Write-Success {
    param([string]$Message)
    Write-Host "    [OK] $Message" -ForegroundColor Green
}

function Write-Warn {
    param([string]$Message)
    Write-Host "    [WARN] $Message" -ForegroundColor Yellow
}

# ─────────────────────────────────────────────────────────────────────────────
# 1. Enable Remote Desktop
# ─────────────────────────────────────────────────────────────────────────────

Write-Step "Enabling Remote Desktop..."

$rdpRegPath = "HKLM:\System\CurrentControlSet\Control\Terminal Server"
Set-ItemProperty -Path $rdpRegPath -Name "fDenyTSConnections" -Value 0 -Type DWord
Write-Success "Remote Desktop enabled (fDenyTSConnections = 0)"

# ─────────────────────────────────────────────────────────────────────────────
# 2. Configure Network Level Authentication (NLA)
# ─────────────────────────────────────────────────────────────────────────────

Write-Step "Configuring Network Level Authentication (NLA)..."

$wtsRegPath = "HKLM:\System\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp"
$nlaValue   = if ($NLAEnabled) { 1 } else { 0 }
Set-ItemProperty -Path $wtsRegPath -Name "UserAuthentication" -Value $nlaValue -Type DWord

if ($NLAEnabled) {
    Write-Success "NLA enabled (UserAuthentication = 1) — clients must authenticate before session"
} else {
    Write-Warn "NLA disabled (UserAuthentication = 0) — consider enabling for better security"
}

# ─────────────────────────────────────────────────────────────────────────────
# 3. Configure RDP port
# ─────────────────────────────────────────────────────────────────────────────

Write-Step "Setting RDP port to $RDPPort..."

Set-ItemProperty -Path $wtsRegPath -Name "PortNumber" -Value $RDPPort -Type DWord
Write-Success "RDP port set to $RDPPort"

if ($RDPPort -ne 3389) {
    Write-Warn "Non-standard port in use. Update your firewall and client connection settings accordingly."
}

# ─────────────────────────────────────────────────────────────────────────────
# 4. Configure Windows Firewall
# ─────────────────────────────────────────────────────────────────────────────

Write-Step "Configuring Windows Firewall rules for RDP (port $RDPPort)..."

# Remove any existing RDP firewall rules to avoid duplicates
$existingRules = Get-NetFirewallRule -DisplayName "Remote Desktop*" -ErrorAction SilentlyContinue
if ($existingRules) {
    $existingRules | Remove-NetFirewallRule
    Write-Warn "Removed existing Remote Desktop firewall rules to recreate them cleanly."
}

# Allow inbound RDP TCP
New-NetFirewallRule `
    -DisplayName "Remote Desktop (TCP-In)" `
    -Direction    Inbound `
    -Protocol     TCP `
    -LocalPort    $RDPPort `
    -Action       Allow `
    -Profile      Any `
    -Enabled      True | Out-Null

# Allow inbound RDP UDP (used for RDP 8.0+ performance improvements)
New-NetFirewallRule `
    -DisplayName "Remote Desktop (UDP-In)" `
    -Direction    Inbound `
    -Protocol     UDP `
    -LocalPort    $RDPPort `
    -Action       Allow `
    -Profile      Any `
    -Enabled      True | Out-Null

Write-Success "Firewall rules created for TCP and UDP on port $RDPPort"

# ─────────────────────────────────────────────────────────────────────────────
# 5. Enable and start required services
# ─────────────────────────────────────────────────────────────────────────────

Write-Step "Enabling and starting Remote Desktop services..."

$services = @(
    @{ Name = "TermService";   DisplayName = "Remote Desktop Services" },
    @{ Name = "UmRdpService";  DisplayName = "Remote Desktop Services UserMode Port Redirector" },
    @{ Name = "SessionEnv";    DisplayName = "Remote Desktop Configuration" }
)

foreach ($svc in $services) {
    try {
        Set-Service -Name $svc.Name -StartupType Automatic
        $current = Get-Service -Name $svc.Name
        if ($current.Status -ne "Running") {
            Start-Service -Name $svc.Name
        }
        Write-Success "$($svc.DisplayName) — running (Automatic)"
    } catch {
        Write-Warn "Could not configure $($svc.DisplayName): $_"
    }
}

# ─────────────────────────────────────────────────────────────────────────────
# 6. Optionally create a dedicated RDP user account
# ─────────────────────────────────────────────────────────────────────────────

if ($CreateUser) {
    Write-Step "Creating dedicated RDP user account '$Username'..."

    if (-not $Password) {
        $securePassword = Read-Host "Enter password for '$Username'" -AsSecureString
    } else {
        $securePassword = ConvertTo-SecureString $Password -AsPlainText -Force
    }

    $existingUser = Get-LocalUser -Name $Username -ErrorAction SilentlyContinue
    if ($existingUser) {
        Write-Warn "User '$Username' already exists — updating password only."
        Set-LocalUser -Name $Username -Password $securePassword
    } else {
        New-LocalUser `
            -Name                  $Username `
            -Password              $securePassword `
            -FullName              "Remote Desktop User" `
            -Description           "Dedicated account for Remote Desktop access" `
            -PasswordNeverExpires  | Out-Null
        Write-Success "User '$Username' created"
    }

    # Add user to "Remote Desktop Users" group
    Add-LocalGroupMember -Group "Remote Desktop Users" -Member $Username -ErrorAction SilentlyContinue
    Write-Success "User '$Username' added to 'Remote Desktop Users' group"
}

# ─────────────────────────────────────────────────────────────────────────────
# 7. Add current user to Remote Desktop Users group (if not already admin)
# ─────────────────────────────────────────────────────────────────────────────

Write-Step "Ensuring current user has Remote Desktop access..."

$currentUser = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$rdpGroup    = "Remote Desktop Users"

try {
    Add-LocalGroupMember -Group $rdpGroup -Member $currentUser -ErrorAction Stop
    Write-Success "Added '$currentUser' to '$rdpGroup'"
} catch [Microsoft.PowerShell.Commands.MemberExistsException] {
    Write-Success "'$currentUser' is already in '$rdpGroup'"
} catch {
    Write-Warn "Could not add '$currentUser' to '$rdpGroup': $_ (Administrators can always connect.)"
}

# ─────────────────────────────────────────────────────────────────────────────
# 8. Security hardening
# ─────────────────────────────────────────────────────────────────────────────

Write-Step "Applying security hardening settings..."

# Limit concurrent sessions per user to 1
Set-ItemProperty -Path $rdpRegPath `
    -Name "MaxInstanceCount" -Value 1 -Type DWord -ErrorAction SilentlyContinue

# Set idle session timeout (30 minutes = 1800000 ms)
$policyPath = "HKLM:\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services"
if (-not (Test-Path $policyPath)) {
    New-Item -Path $policyPath -Force | Out-Null
}
Set-ItemProperty -Path $policyPath -Name "MaxIdleTime"         -Value 1800000 -Type DWord
Set-ItemProperty -Path $policyPath -Name "MaxDisconnectionTime" -Value 3600000 -Type DWord
Set-ItemProperty -Path $policyPath -Name "fResetBroken"        -Value 1       -Type DWord

Write-Success "Idle session timeout: 30 min | Disconnected session timeout: 60 min"

# ─────────────────────────────────────────────────────────────────────────────
# 9. Display connection info
# ─────────────────────────────────────────────────────────────────────────────

Write-Step "Remote Desktop setup complete!"

$ipAddresses = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object { $_.IPAddress -notmatch "^127\." } |
    Select-Object -ExpandProperty IPAddress

Write-Host "`n  Connection Details:" -ForegroundColor White
Write-Host "  ───────────────────────────────────────────" -ForegroundColor DarkGray

foreach ($ip in $ipAddresses) {
    if ($RDPPort -eq 3389) {
        Write-Host "    mstsc /v:$ip" -ForegroundColor Yellow
    } else {
        Write-Host "    mstsc /v:${ip}:$RDPPort" -ForegroundColor Yellow
    }
}

Write-Host "`n  NLA (Network Level Authentication): $(if ($NLAEnabled) { 'Enabled' } else { 'Disabled' })" -ForegroundColor White
Write-Host "  RDP Port: $RDPPort" -ForegroundColor White
if ($CreateUser) {
    Write-Host "  RDP User: $Username" -ForegroundColor White
}

Write-Host "`n  NOTE: If connecting through NAT/router, ensure port $RDPPort is forwarded." -ForegroundColor DarkGray
Write-Host ""
