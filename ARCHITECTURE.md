# GUARDIAN Architecture Documentation

## 1. System Overview

GUARDIAN is built as a native macOS desktop security companion utilizing the **Tauri 2** framework. The architecture separates the user presentation layer (React + Vite + Three.js) from the low-level operating system telemetry and data storage layer (Rust + SQLite).

```
+-----------------------------------------------------------------------+
|                         macOS Desktop Window                          |
|                                                                       |
|  +-----------------------------------------------------------------+  |
|  |                 React 18 + TypeScript + Vite UI                 |  |
|  |  * 11 Navigation Views (Overview, Scanner, Threats, FIM, etc.)  |  |
|  |  * Three.js 3D Interactive Robot Companion                      |  |
|  |  * jsPDF Vector Report Generator                                |  |
|  +-----------------------------------------------------------------+  |
|                                  |                                    |
|                      Tauri 2 IPC (Type-Safe)                          |
|                                  v                                    |
|  +-----------------------------------------------------------------+  |
|  |                        Safe Rust Backend                        |  |
|  |                                                                 |  |
|  |  +-------------------+  +-------------------+  +-------------+  |  |
|  |  | Security Scanner  |  | Threat Engine     |  | Resend API  |  |  |
|  |  | (10 Checkpoints)  |  | (Event Sourcing)  |  | Client      |  |  |
|  |  +-------------------+  +-------------------+  +-------------+  |  |
|  |  +-------------------+  +-------------------+  +-------------+  |  |
|  |  | App Monitor       |  | Network Monitor   |  | GUARDIAN AI |  |  |
|  |  | (codesign audit)  |  | (lsof / netstat)  |  | Engine      |  |  |
|  |  +-------------------+  +-------------------+  +-------------+  |  |
|  |  +-------------------+  +-------------------+                   |  |
|  |  | FIM (SHA-256)     |  | SQLite Storage    |                   |  |
|  |  | Checksum Engine   |  | (rusqlite local)  |                   |  |
|  |  +-------------------+  +-------------------+                   |  |
|  +-----------------------------------------------------------------+  |
|                                  |                                    |
|                      Read-Only System Queries                         |
|                                  v                                    |
|  +-----------------------------------------------------------------+  |
|  |                          macOS Kernel                           |  |
|  |  * socketfilterfw  * fdesetup  * spctl  * csrutil  * lsof       |  |
|  +-----------------------------------------------------------------+  |
+-----------------------------------------------------------------------+
```

## 2. Core Subsystems

### A. Read-Only Observational Security Engine
- **`system_checker.rs`**: Queries System Integrity Protection (`csrutil status`), Gatekeeper (`spctl --status`), FileVault (`fdesetup status`), Firewall (`socketfilterfw --getglobalstate`), and SoftwareUpdate defaults.
- **`scanner.rs`**: Orchestrates sequential 10-step security scans, calculates health scores, generates friendly explanations, and feeds the Threat Event Engine.
- **`network_monitor.rs`**: Inspects active TCP/UDP sockets using `lsof -i -P -n`. Flags processes listening broadly on `0.0.0.0` or `*` on unstandardized ports.
- **`app_monitor.rs`**: Scans `/Applications` and `/System/Applications`, extracts bundle IDs via `Info.plist`, audits signatures with `codesign -dvv`, and inspects processes executing from `/tmp`.
- **`file_integrity.rs`**: Implements cryptographic SHA-256 baseline hashing on critical targets (`/etc/hosts`, `/etc/resolv.conf`) and detects modifications.

### B. 3D Robot Assistant (`RobotCompanion.tsx`)
- Constructed via Three.js with a hierarchical scene graph:
  - Cybernetic pod body (`MeshStandardMaterial` with metalness 0.85).
  - Floating head with smooth mouse orientation tracking.
  - Digital glowing visor with animated eyes and natural blinking intervals.
  - Color-coded emotional states:
    - `SAFE`: Green (`#10B981`)
    - `WARNING`: Yellow (`#F59E0B`)
    - `ATTENTION_REQUIRED`: Orange (`#F97316`)
    - `CRITICAL`: Red (`#EF4444`)

### C. Email Reporting Engine (`resend.rs`)
- Integrates directly with Resend REST API via authenticated HTTPS requests using `reqwest`.
- Provides two pre-rendered HTML templates:
  - Instant Security Alerts.
  - Weekly Sunday Digest.
- Enforces delivery confirmation: only flags success when the provider returns HTTP 200/201 and a message ID.

### D. SQLite Persistence (`db.rs`)
- Operates embedded SQLite with zero external database dependencies.
- Tables:
  - `devices`
  - `scan_history`
  - `security_events`
  - `file_integrity_baseline`
  - `email_config`
  - `settings`
- Indexed on timestamps and severities for sub-millisecond retrieval.
