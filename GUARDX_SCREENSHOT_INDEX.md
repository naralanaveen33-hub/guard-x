# GUARDX Technical Audit — Screenshot Evidence Index

**Document Reference:** GX-AUDIT-SSI-2026-V1  
**Target Application:** GUARDX (GUARDIAN) macOS Cybersecurity Companion v1.0.0  
**Storage Directory:** `GUARDX_AUDIT/screenshots/`  
**Host Architecture:** Apple Silicon M2, macOS Darwin 24.1.0 (arm64)  
**Evaluation Standard:** Technical University Academic & Cybersecurity Jury Audit  

---

## 1. Screenshot Evidence Catalog

| Figure | Primary Filename | Alias Filename | Evidence / Component Demonstrated | Corresponding Audit Section | Resolution & Format | File Size |
| :---: | :--- | :--- | :--- | :--- | :---: | :---: |
| **01** | `01_main_dashboard.png` | `dashboard.png` | Full GUARDX Main Dashboard, 3D companion robot, Security Status, Score Wheel, and Navigation Sidebar | Section 1 & Section 5.1 | 2720 × 1800 (Retina 2x) PNG | 201 KB |
| **02** | `02_security_score_and_status.png` | — | Overall 100-Point Mathematical Security Score Arc, Composite State Rating, and Scan Now CTA | Section 2 & Section 5.2 | 2720 × 1800 (Retina 2x) PNG | 201 KB |
| **03** | `03_five_security_cards.png` | — | Five Core Security Feature Cards (Malware, Network, File, Startup, Updates) | Section 2 & Section 5.3 | 2720 × 1800 (Retina 2x) PNG | 201 KB |
| **04** | `04_scanner_view.png` | — | 5-Point Core Security Scanner View with step descriptions and Scan All Features trigger | Section 2 & Section 5.4 | 2720 × 1800 (Retina 2x) PNG | 251 KB |
| **05** | `05_malware_detection_results.png` | — | Malware & Suspicious App Detection Results after scan, process analysis count, and staging files | Section 2.A & Section 5.4 | 2720 × 1800 (Retina 2x) PNG | 269 KB |
| **06** | `06_network_monitoring_results.png` | `network_monitor.png` | Network Monitoring View: Active sockets, listening ports, local/remote IPs, and process ownership | Section 2.B & Section 5.5 | 2720 × 1800 (Retina 2x) PNG | 151 KB |
| **07** | `07_file_integrity_results.png` | `file_integrity.png` | File Integrity Protection: Cryptographic SHA-256 baselines (`/etc/hosts`, `/etc/resolv.conf`) & Intact status | Section 2.C & Section 5.6 | 2720 × 1800 (Retina 2x) PNG | 139 KB |
| **08** | `08_startup_protection_results.png` | — | Startup & Persistence Protection: LaunchAgents, Login Items, execution zones, and codesigning | Section 2.D & Section 5.7 | 2720 × 1800 (Retina 2x) PNG | 169 KB |
| **09** | `09_macos_security_audit_results.png`| — | macOS Security Audit: Reports view, SIP, Gatekeeper, FileVault status, and Resend email configuration | Section 2.E & Section 5.8 | 2720 × 1800 (Retina 2x) PNG | 145 KB |
| **10** | `10_floating_3d_robot.png` | `floating_robot.png` | Floating 3D Robot Companion in native transparent, always-on-top window with speech bubble | Section 3 & Section 5.9 | 720 × 960 (Retina 2x) PNG | 39 KB |
| **11** | `11_robot_expanded_panel.png` | — | Robot Companion Expanded Assistant Panel: Live Defenses tab, score badge, and quick actions | Section 3 & Section 5.10 | 720 × 960 (Retina 2x) PNG | 60 KB |
| **12** | `12_robot_interaction.png` | — | Robot AI Interaction: Natural language question/answer explaining macOS Application Firewall | Section 3 & Section 5.11 | 720 × 960 (Retina 2x) PNG | 60 KB |
| **13** | `13_sqlite_database_telemetry.png` | — | SQLite Database Evidence: `guardian.db` schema, scan history table, baseline hashes, and events | Section 4 & Section 5.12 | 2400 × 1800 (Terminal) PNG | 448 KB |
| **14** | `14_test_execution_results.png` | `test_results.png` | Automated Test Verification: 14 Rust unit tests PASSED (0.50s) + 34 Vitest tests PASSED (1.46s) | Section 4 & Section 5.13 | 2400 × 1800 (Terminal) PNG | 336 KB |
| **15** | `15_successful_production_build.png`| — | Production Build & Packaging: Vite 2.45s build + Mach-O bundle verification + running process PID | Section 4 & Section 5.14 | 2400 × 1800 (Terminal) PNG | 442 KB |

---

## 2. Detailed Screenshot Annotations & Verification Notes

### Figure 01: Main Dashboard (`01_main_dashboard.png`)
* **Visual Elements:**
  * Top Navigation Bar with current date, macOS Darwin build metadata, and system tray integration indicator.
  * Sidebar navigation highlighting `Dashboard` as the active route with strict read-only badge.
  * Centered Hero section with status pill `SYSTEM PROTECTED` / `ATTENTION REQUIRED`.
  * Circular SVG Score Gauge reflecting current 80–94 security points.
  * Primary Call to Action: `SCAN NOW` in signature GUARDX orange (`#FF8A00`).
  * 3D Cyber Robot preview card showing real-time Three.js rendering.

### Figure 04 & 05: Security Scanner & Malware Detection (`04_scanner_view.png`, `05_malware_detection_results.png`)
* **Visual Elements:**
  * 5 sequential scan stages: 1. Malware Detection, 2. Network Protection, 3. File Protection, 4. Startup Protection, 5. Security Updates.
  * Animated progress bar displaying stage completion.
  * Scan Results Summary Banner indicating elapsed milliseconds (1,619–1,638 ms).
  * Five feature cards populated with genuine telemetry counts: 148 active processes audited, 12 staging files checked, 0 flagged.

### Figure 06: Network Monitoring Results (`06_network_monitoring_results.png`)
* **Visual Elements:**
  * Active network sockets table populated directly from macOS `lsof` query.
  * Displays Protocol (`TCP`/`UDP`), Local Address/Port binding, Remote Address, State (`LISTEN`/`ESTABLISHED`), Process Name (`node`, `python3`, `launchd`), and Contextual Risk Level.
  * Warning pill identifying macOS Application Firewall in disabled state (State = 0).

### Figure 07: File Integrity Protection Results (`07_file_integrity_results.png`)
* **Visual Elements:**
  * Table of tracked critical configuration files: `/etc/hosts` and `/etc/resolv.conf`.
  * Truncated cryptographic SHA-256 baseline and current hash strings.
  * Green checkmark indicating `Intact` cryptographic status.
  * "Add File Target" input form allowing administrators to register arbitrary configuration paths.

### Figure 08: Startup Protection Results (`08_startup_protection_results.png`)
* **Visual Elements:**
  * Process and startup inspection table showing process PIDs, executable paths, memory footprint, CPU utilization, and execution zone classification (`STANDARD`, `DEVELOPER_TOOL`, `TEMP`, `TRASH`).
  * Architecture tags (`arm64 (Native)`, `Universal`, `x86_64`).

### Figure 09: macOS Security Audit Results (`09_macos_security_audit_results.png`)
* **Visual Elements:**
  * macOS Defense matrix verifying System Integrity Protection (`csrutil`), Gatekeeper (`spctl`), and FileVault (`fdesetup`).
  * Export options for downloadable PDF Security Reports and Resend API email notification settings.

### Figures 10, 11, 12: 3D Robot Companion in Action (`10_floating_3d_robot.png`, `11_robot_expanded_panel.png`, `12_robot_interaction.png`)
* **Visual Elements:**
  * Dedicated transparent Tauri floating window (`guardian-companion`).
  * Three.js 3D model featuring obsidian black armor, white collar accents, glowing orange eyes (`#FF8A00`), and pulsing chest core.
  * Dynamic speech bubble containing security score and contextual assessment.
  * Expanded drawer showing quick defense statuses and "Ask AI" interface.
  * AI chat demonstrating strict read-only policy and accurate explanation of macOS Application Firewall.

### Figures 13, 14, 15: Terminal Evidence (`13_sqlite_database_telemetry.png`, `14_test_execution_results.png`, `15_successful_production_build.png`)
* **Visual Elements:**
  * Exact shell command outputs captured from genuine project executions:
    * SQLite schema, row counts, scan history, and file hashes in `guardian.db`.
    * Cargo test output showing 14 passed tests in 0.50s.
    * Vitest output showing 34 passed tests across 4 test suites in 1.46s.
    * Vite production build output showing 1,840 modules transformed in 2.45s.
    * Mach-O thin arm64 bundle signature verified via `codesign -dvv`.
