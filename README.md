# 🛡️ GUARDIAN — Your Personal AI Cybersecurity Companion

> **"Your Computer. Your Privacy. Your Protection."**

GUARDIAN is an intelligent, friendly macOS cybersecurity desktop application designed specifically for ordinary users, students, office professionals, and non-technical computer owners. It continuously observes available security information, identifies suspicious activities, explains technical concepts in warm, simple language, and delivers automated executive security reports.

---

## 🌟 Key Features

1. **Strictly Observational & Read-Only**:
   - GUARDIAN **never** deletes files, alters system settings, terminates processes, or changes your firewall/FileVault/Gatekeeper settings.
   - All recommendations are strictly informative and advisory.

2. **🤖 Futuristic 3D Robot Companion**:
   - Rendered using Three.js directly on your dashboard.
   - Interactive head tracking, natural blinking, and color-coded emotional expressions:
     - 🟢 **GREEN**: All Systems Safe.
     - 🟡 **YELLOW**: Attention Needed (e.g. Firewall turned off).
     - 🟠 **ORANGE**: Security Concern.
     - 🔴 **RED**: Warning Alert.
   - Live speech bubbles that translate security states into clear human language.

3. **⚡ 10-Point One-Click Security Scanner**:
   - Sequential, non-destructive audit:
     1. System Security Configuration (SIP / csrutil)
     2. Firewall Configuration (socketfilterfw)
     3. FileVault Full-Disk Encryption (fdesetup)
     4. Gatekeeper Validation (spctl)
     5. Installed Applications & Signatures (/Applications & codesign)
     6. Running Processes Security (/tmp execution checks)
     7. Active Network Connections & Listening Ports (lsof)
     8. Software Update Configuration (AutomaticCheckEnabled)
     9. File Integrity Baselines (SHA-256 hash checks)
     10. Login Security & Audit Logs (last -n)
   - Real-time animated scanner progress and SQLite persistence.

4. **🧠 GUARDIAN AI Security Assistant**:
   - Converts technical findings into plain English explanations.
   - Explains cybersecurity concepts without technical jargon.
   - Works fully offline using built-in cybersecurity translation rules, with optional external LLM API integration.

5. **📧 Resend Email Alert System**:
   - **Instant Security Alerts**: Sent when critical configuration gaps or suspicious connections are detected.
   - **Weekly Security Digest**: Comprehensive health summary delivered every Sunday.
   - Beautiful, responsive HTML email templates with GUARDIAN branding and robot notes.

6. **📄 Professional PDF Reports**:
   - Downloadable, vector-rendered executive reports powered by jsPDF and autoTable.
   - Includes overall score, checkpoint matrix, detailed evidence, and privacy disclaimer.

7. **🔍 Cryptographic File Integrity Monitoring (FIM)**:
   - Tracks SHA-256 baselines of critical configuration files (`/etc/hosts`, `/etc/resolv.conf`, etc.).
   - Instant re-verification and custom file monitoring.

8. **🔒 Local SQLite Storage**:
   - All history, logs, and baselines stay strictly inside your Mac (`~/Library/Application Support/GUARDIAN/guardian.db`).
   - JSON data export and history wipe capabilities.

---

## 🚀 Getting Started

### Prerequisites

- **macOS**: macOS 13 (Ventura) or later.
- **Hardware**: Apple Silicon (M1/M2/M3/M4) or Intel Core.
- **Node.js**: v18+ (tested on v24).
- **Rust**: v1.75+ (tested on v1.99).
- **Xcode Command Line Tools**: `xcode-select --install`.

### Installation & Setup

1. **Clone or navigate to the repository**:
   ```bash
   cd "guard x"
   ```

2. **Install frontend dependencies**:
   ```bash
   npm install
   ```

3. **Run in Development Mode**:
   ```bash
   npm run tauri dev
   ```

4. **Run Automated Test Suites**:
   - Rust Security & Safety Tests:
     ```bash
     cd src-tauri && cargo test
     ```
   - Frontend Vitest Tests:
     ```bash
     npm run test
     ```

5. **Build Release Binary**:
   ```bash
   npm run tauri build
   ```

---

## 🏗️ Technology Stack

| Layer | Technologies |
|---|---|
| **Desktop Framework** | Tauri 2.1 |
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS |
| **3D Character** | Three.js WebGL Engine |
| **Backend** | Safe Rust 2021, Tokio, Sysinfo, Reqwest |
| **Local Database** | SQLite (rusqlite bundled) |
| **Reporting** | jsPDF, jspdf-autotable |
| **Email API** | Resend REST API |
| **Testing** | Vitest, Testing Library, Rust Cargo Test |

---

## 🛡️ Read-Only Security Guarantee

GUARDIAN adheres to the Principle of Least Privilege and Observational Safety. Our codebase contains automated policy verification tests confirming that no destructive commands (`rm`, `kill`, `pkill`, `launchctl unload`, `pfctl -d`, `fdesetup disable`, `csrutil disable`, `spctl --master-disable`) exist in the application.

---

## 📄 License

Proprietary Commercial Software. All rights reserved.
