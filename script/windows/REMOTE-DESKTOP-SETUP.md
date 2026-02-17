# Windows Remote Desktop Setup

This script enables and configures Windows Remote Desktop (RDP) on a Windows machine.

## Requirements

- Windows 10 Pro / Windows 11 Pro or any Windows Server edition
  *(Home editions do not support incoming RDP connections)*
- PowerShell 5.1 or later
- Must be run as **Administrator**

## Quick Start

Open PowerShell as Administrator and run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\setup-remote-desktop.ps1
```

## Parameters

| Parameter     | Type    | Default   | Description                                      |
|---------------|---------|-----------|--------------------------------------------------|
| `NLAEnabled`  | bool    | `$true`   | Require Network Level Authentication (recommended) |
| `RDPPort`     | int     | `3389`    | TCP/UDP port for RDP (1024–65535)                |
| `CreateUser`  | switch  | off       | Create a dedicated local RDP user account        |
| `Username`    | string  | `rdpuser` | Username for the dedicated account               |
| `Password`    | string  | *(prompt)*| Password for the dedicated account               |

## Examples

### Basic setup (default port 3389, NLA enabled)
```powershell
.\setup-remote-desktop.ps1
```

### Custom port with a dedicated user account
```powershell
.\setup-remote-desktop.ps1 -RDPPort 3390 -CreateUser -Username "rdpuser" -Password "SecureP@ss123"
```

### Disable NLA (for older RDP clients)
```powershell
.\setup-remote-desktop.ps1 -NLAEnabled $false
```

## What the Script Does

1. **Enables Remote Desktop** — sets `fDenyTSConnections = 0` in the registry
2. **Configures NLA** — enforces pre-session authentication for better security
3. **Sets RDP port** — updates the registry and creates matching firewall rules
4. **Configures Windows Firewall** — opens the RDP port for TCP and UDP inbound traffic
5. **Starts required services** — ensures `TermService`, `UmRdpService`, and `SessionEnv` are running and set to Automatic startup
6. **Creates a dedicated user** (optional) — adds the user to the *Remote Desktop Users* group
7. **Adds current user** to the *Remote Desktop Users* group
8. **Applies security hardening** — sets idle/disconnection timeouts

## Connecting via Windows Remote Desktop Client

```
mstsc /v:<hostname-or-ip>
# or for a non-standard port:
mstsc /v:<hostname-or-ip>:<port>
```

## Security Notes

- Always keep NLA enabled to prevent unauthenticated connections
- Consider changing the default port (3389) to reduce automated scanning
- Use a strong password for any RDP-enabled accounts
- Restrict access via firewall rules to known IP ranges when possible
- Enable Windows Update to keep RDP patched against vulnerabilities
