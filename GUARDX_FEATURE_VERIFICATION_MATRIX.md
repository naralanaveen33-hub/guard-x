# GUARDX macOS Cybersecurity Companion — Feature Verification Matrix

**Document Reference:** GX-AUDIT-FVM-2026-V1  
**Target Application:** GUARDX (GUARDIAN) macOS Cybersecurity Companion v1.0.0  
**Evaluator:** Senior Cybersecurity Software Auditor & macOS Security Engineer  
**Audit Date:** November 5, 2026  
**Host Architecture:** Apple Silicon (M2), macOS Darwin 24.1.0 (macOS 15.1 Sequoia), arm64  

---

## 1. Feature Verification Summary

| Feature Identifier | Feature Domain | Implementation Status | Test Status | Verification Status | Works on Current Host | Risk / Limitation Level |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | Malware & Suspicious Application Detection | Implemented | Tested (Automated & Manual) | **VERIFIED** | Yes | Low (Heuristic, not byte-sig AV) |
| **SEC-02** | Network Protection & Port Audit | Implemented | Tested (Automated & Manual) | **VERIFIED** | Yes | Low (Local user scope for unprivileged lsof) |
| **SEC-03** | Cryptographic File Integrity Protection | Implemented | Tested (Automated & Manual) | **VERIFIED** | Yes | Low (Monitors targeted critical configurations) |
| **SEC-04** | Startup & Persistence Protection | Implemented | Tested (Automated & Manual) | **VERIFIED** | Yes | Low (Read-only persistence audit) |
| **SEC-05** | Security Updates & macOS Baseline Audit | Implemented | Tested (Automated & Manual) | **VERIFIED** | Yes | Low (Read-only macOS native inspection) |
| **COMP-01**| 3D Cyber Companion Robot & Three.js | Implemented | Tested (Automated & Manual) | **VERIFIED** | Yes | Low (Hardware WebGL with 2D fallback) |
| **COMP-02**| Native Floating Tauri Window & Clamping | Implemented | Tested (Automated & Manual) | **VERIFIED** | Yes | Low (Multi-monitor boundary clamping verified) |
| **COMP-03**| AI Companion Reasoning & Policy Engine | Implemented | Tested (Automated & Manual) | **VERIFIED** | Yes | None (Strict Read-Only Enforcement) |
| **DATA-01**| Local SQLite Telemetry & Privacy Store | Implemented | Tested (Automated & Manual) | **VERIFIED** | Yes | None (100% offline, zero data exfiltration) |

---

## 2. Detailed Technical Feature Breakdown

### Feature SEC-01: Malware & Suspicious Application Detection

* **Implementation Status:** FULLY IMPLEMENTED
* **Source Files:**
  * Rust Backend: [`src-tauri/src/security/app_monitor.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/security/app_monitor.rs), [`src-tauri/src/security/scanner.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/security/scanner.rs), [`src-tauri/src/security/clamav.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/security/clamav.rs)
  * Frontend: [`src/views/ThreatDetectionView.tsx`](file:///Users/naralanaveen/guard%20x/src/views/ThreatDetectionView.tsx), [`src/views/ScannerView.tsx`](file:///Users/naralanaveen/guard%20x/src/views/ScannerView.tsx)
* **Inspection Method:**
  * Active process enumeration via `sysinfo::System::refresh_processes()`.
  * Path heuristic classification (`analyze_process_path`) across 4 execution zones:
    * `TRASH` (`/.Trash`, `\$Recycle.Bin`) — Flagged suspicious (High Severity).
    * `TEMP` (`/tmp`, `/private/tmp`, `/var/tmp`) — Flagged informational (Low Severity).
    * `HIDDEN` (`/.hidden`) with developer tool whitelist (`.cargo`, `.rustup`, `.gemini`, `.nvm`, `.vscode`, `.npm`, `.git`, `.docker`).
    * `STANDARD` (`/Applications`, `/System`, `/usr/bin`).
  * Direct binary header reading for Mach-O architecture identification (`0xCAFEBABE` Universal, `0xFEEDFACF` 64-bit arm64 vs x86_64).
  * Digital signature verification via `codesign -dvv` command execution and `Authority` field extraction.
  * Staging directory scanning in `~/Downloads` and `/tmp` for double extensions and dangerous scripts (`.app.zip`, `.pdf.sh`, `.command`, `.bin`).
* **Evidence Collected:**
  * Unit test `test_process_execution_zone_heuristics`: PASSED.
  * Unit test `test_real_macho_architecture_inspection`: PASSED (`/bin/ls` verified as Universal, `guardian-backend` verified as arm64 Native).
  * Unit test `test_macho_malformed_and_inaccessible_files`: PASSED.
  * Genuine screenshot: `05_malware_detection_results.png`.
* **Known Limitations:**
  * Operates on deterministic path heuristics, staging file extension analysis, and codesign authenticity.
  * Does not perform dynamic kernel-level behavioral heuristics or byte-level signature scanning in memory (unless external ClamAV is installed via Homebrew).
* **Current Machine Result:** OPERATIONAL. 148 active processes analyzed, 0 malicious staging files found.
* **Verification Status:** **VERIFIED**

---

### Feature SEC-02: Network Protection & Listening Port Audit

* **Implementation Status:** FULLY IMPLEMENTED
* **Source Files:**
  * Rust Backend: [`src-tauri/src/security/network_monitor.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/security/network_monitor.rs), [`src-tauri/src/security/system_checker.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/security/system_checker.rs)
  * Frontend: [`src/views/SystemMonitorView.tsx`](file:///Users/naralanaveen/guard%20x/src/views/SystemMonitorView.tsx)
* **Inspection Method:**
  * Executes non-destructive query `/usr/bin/lsof -i -P -n`.
  * Correlates PID with active process table via `sysinfo::System` to resolve process name and binary path (`resolve_process_and_path`).
  * Endpoint parsing (`parse_endpoint`) splits IPv4/IPv6 addresses and ports.
  * Wildcard binding evaluation (`*`, `0.0.0.0`, `::`, `[::]`).
  * Contextual risk matrix:
    * Loopback socket -> `INFO` (0 risk).
    * Standard service port (80, 443, 22, 5000, 7000) -> `LOW`.
    * Wildcard listener with unverified binary -> `MEDIUM`.
    * Listening binary from non-standard path (`/tmp`, `/.Trash`) -> `HIGH`.
  * Firewall status verified via `/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate`.
* **Evidence Collected:**
  * Unit test `test_network_wildcard_and_ip_detection`: PASSED.
  * Unit test `test_contextual_risk_evaluation`: PASSED.
  * Unit test `test_network_socket_resolution_real_processes`: PASSED.
  * Live database record: `ev-dbffacf4-d6cf-4143-8850-cdb7ccacddbc` recorded firewall warning.
  * Genuine screenshot: `06_network_monitoring_results.png`.
* **Known Limitations:**
  * Without root privileges, `lsof` reports system daemon sockets (such as `launchd` or `mDNSResponder`) without full command-line arguments. GUARDX safely handles this with an `UNKNOWN` fallback rather than crashing.
  * Non-destructive: Does not block network ports or drop packets.
* **Current Machine Result:** OPERATIONAL. Correlates all user sockets, detected disabled macOS application firewall (State = 0).
* **Verification Status:** **VERIFIED**

---

### Feature SEC-03: Cryptographic File Integrity Protection (FIM)

* **Implementation Status:** FULLY IMPLEMENTED
* **Source Files:**
  * Rust Backend: [`src-tauri/src/security/file_integrity.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/security/file_integrity.rs), [`src-tauri/src/db.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/db.rs)
  * Frontend: [`src/views/SystemMonitorView.tsx`](file:///Users/naralanaveen/guard%20x/src/views/SystemMonitorView.tsx)
* **Inspection Method:**
  * Pure cryptographic SHA-256 calculation using `sha2::Sha256` crate.
  * Initial seed baseline stored in SQLite table `file_integrity_baseline` for `/etc/hosts` and `/etc/resolv.conf`.
  * Dynamic verification checks `/etc/hosts`, `/etc/resolv.conf`, `/etc/pam.d/sudo`, and `~/.zshrc`.
  * User-specified file tracking through `add_file_integrity_target` Tauri command.
  * Cryptographic comparison: Baseline hash vs freshly computed hash; flags hash discrepancy or file deletion.
* **Evidence Collected:**
  * Unit test `test_file_integrity_sha256`: PASSED.
  * Live SQLite database query verified:
    * `/etc/hosts` SHA-256: `c7dd0e2ed261ce76d76f852596c5b54026b9a894fa481381ffd399b556c0e2da` (Intact = 1).
    * `/etc/resolv.conf` SHA-256: `79bf4f1701de2f9ab6d267959eed3e47cd27f9f5539b2b83abf4d803d92055df` (Intact = 1).
  * Genuine screenshot: `07_file_integrity_results.png`.
* **Known Limitations:**
  * Scope is focused on designated critical configuration files and user-registered targets rather than continuous real-time `fs-events` daemon monitoring.
* **Current Machine Result:** OPERATIONAL. Baseline verified with zero tampering.
* **Verification Status:** **VERIFIED**

---

### Feature SEC-04: Startup & Persistence Protection

* **Implementation Status:** FULLY IMPLEMENTED
* **Source Files:**
  * Rust Backend: [`src-tauri/src/security/startup_monitor.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/security/startup_monitor.rs)
  * Frontend: [`src/views/ScannerView.tsx`](file:///Users/naralanaveen/guard%20x/src/views/ScannerView.tsx), [`src/views/SystemMonitorView.tsx`](file:///Users/naralanaveen/guard%20x/src/views/SystemMonitorView.tsx)
* **Inspection Method:**
  * Scans 3 primary launch configuration directories:
    1. User LaunchAgents: `~/Library/LaunchAgents`
    2. System LaunchAgents: `/Library/LaunchAgents`
    3. System LaunchDaemons: `/Library/LaunchDaemons`
  * Inspects macOS user Login Items via AppleScript: `tell application "System Events" to get {name, path} of every login item`.
  * Converts Apple property list (`.plist`) files to JSON using `/usr/bin/plutil -convert json -o - <path>`.
  * Parses `Program` and `ProgramArguments` targets.
  * Validates on-disk existence of target executables.
  * Validates cryptographic code signing via `codesign -dvv`.
  * Flags missing binary references (ghost persistence) or temporary folder targets (`/tmp`, `/.Trash`).
* **Evidence Collected:**
  * Unit test `test_startup_items_inspection`: PASSED.
  * Genuine screenshot: `08_startup_protection_results.png`.
* **Known Limitations:**
  * Read-only inspection; does not modify or delete startup plists (strictly enforcing non-destructive policy).
  * On macOS Ventura+, Apple's internal Background Task Management database (`sfltool`) is read through system events and plist discovery.
* **Current Machine Result:** OPERATIONAL. Launch configuration files scanned and verified.
* **Verification Status:** **VERIFIED**

---

### Feature SEC-05: Security Updates & macOS Native Baseline Audit

* **Implementation Status:** FULLY IMPLEMENTED
* **Source Files:**
  * Rust Backend: [`src-tauri/src/security/system_checker.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/security/system_checker.rs), [`src-tauri/src/security/scanner.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/security/scanner.rs)
  * Frontend: [`src/views/ReportsView.tsx`](file:///Users/naralanaveen/guard%20x/src/views/ReportsView.tsx), [`src/views/OverviewView.tsx`](file:///Users/naralanaveen/guard%20x/src/views/OverviewView.tsx)
* **Inspection Method:**
  * macOS SIP status via `/usr/bin/csrutil status` (expects "System Integrity Protection status: enabled.").
  * Apple Gatekeeper status via `/usr/sbin/spctl --status` (expects "assessments enabled").
  * FileVault Full Disk Encryption via `/usr/bin/fdesetup status` (expects "FileVault is On.").
  * Automatic Security Updates via `/usr/bin/defaults read /Library/Preferences/com.apple.SoftwareUpdate AutomaticCheckEnabled`.
  * System metadata: Darwin kernel version, uptime, architecture via `sysinfo`.
  * Calculates deterministic 100-point security composite score (SIP: 25, Gatekeeper: 25, FileVault: 25, Firewall: 25/5).
* **Evidence Collected:**
  * Full scan unit test `test_five_features_full_scan`: PASSED.
  * Host check outputs:
    * `csrutil status`: enabled (Safe)
    * `spctl --status`: assessments enabled (Safe)
    * `fdesetup status`: FileVault is On (Safe)
    * `socketfilterfw --getglobalstate`: State = 0 (Warning)
    * Composite Score: 80/100 (Accurately deducts 20 points for disabled firewall).
  * Genuine screenshot: `09_macos_security_audit_results.png`.
* **Known Limitations:**
  * Read-only query; does not download or patch OS binaries.
  * Apple Software Update check queries local configuration defaults; does not issue live HTTP download requests to Apple CDN without user initiation.
* **Current Machine Result:** OPERATIONAL. Accurately audited all 4 macOS native defense pillars.
* **Verification Status:** **VERIFIED**

---

### Feature COMP-01 to COMP-03: AI Desktop Companion & Floating 3D Robot

* **Implementation Status:** FULLY IMPLEMENTED
* **Source Files:**
  * Frontend: [`src/components/RobotCompanion.tsx`](file:///Users/naralanaveen/guard%20x/src/components/RobotCompanion.tsx), [`src/CompanionApp.tsx`](file:///Users/naralanaveen/guard%20x/src/CompanionApp.tsx), [`src/components/companion/GuardXAIService.ts`](file:///Users/naralanaveen/guard%20x/src/components/companion/GuardXAIService.ts)
  * Backend: [`src-tauri/src/commands.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/commands.rs), [`src-tauri/src/ai/guardian_ai.rs`](file:///Users/naralanaveen/guard%20x/src-tauri/src/ai/guardian_ai.rs)
* **Inspection Method:**
  * Native WebGL rendering via Three.js with obsidian body, white crest, and glowing orange visor.
  * Dynamic animation state machine (`IDLE`, `SCANNING`, `PROTECTED`, `ATTENTION`, `HIGH_RISK`, `OFFLINE`).
  * Mouse pointer gaze tracking (`targetRotX`, `targetRotY` LERP interpolation).
  * Eyelid blink cycle (randomized between 3.2s and 5.2s).
  * Window clamping: Rust-level `clamp_coordinates_to_monitor_rect` enforces Menu Bar (28px) and Dock (56px) exclusion zones across multi-monitor setups.
  * Strict Read-Only Policy Guardian rejects destructive prompts (`rm`, `kill`, `pkill`, `sudo`).
  * Telemetry-driven truthful explanations: Never hallucinates malware when system is secure.
* **Evidence Collected:**
  * Rust test `test_multi_monitor_work_area_clamping_rust`: PASSED.
  * Rust test `test_ai_technical_explainer`: PASSED.
  * Frontend test `src/tests/companion.test.ts` (14 tests): PASSED.
  * Genuine screenshots: `10_floating_3d_robot.png`, `11_robot_expanded_panel.png`, `12_robot_interaction.png`.
* **Verification Status:** **VERIFIED**
