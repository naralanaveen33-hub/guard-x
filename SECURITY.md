# GUARDIAN Security Policy & Safety Mandate

## 1. Absolute Read-Only Principle

GUARDIAN is built as an observational cybersecurity companion. It adheres strictly to the rule of **Zero Destructive Capability**:

### Strict Prohibitions
GUARDIAN will **NEVER**:
- Delete files or modify personal documents.
- Terminate, kill, or suspend user or system processes.
- Block network connections, modify routing, or alter pf/iptables firewall rules.
- Change Gatekeeper notarization requirements or disable FileVault.
- Quarantine files or alter system access permissions.
- Request root administrator privileges for routine operation.
- Construct shell commands using unvalidated, untrusted user inputs.

### Enforced Verification
Our automated test suite (`tests/security_policy_tests.rs`) parses and audits all backend Rust source code to guarantee that no destructive commands (`rm`, `kill`, `pkill`, `launchctl unload`, `pfctl -d`, `fdesetup disable`, `csrutil disable`, `spctl --master-disable`) exist in the application codebase.

## 2. macOS Security Handling & Permissions

- **Transparency, Consent, and Control (TCC)**: macOS isolates sensor permissions (Camera, Microphone, Screen Recording) and full disk access. GUARDIAN does not bypass Apple sandboxing or access controls.
- **Reporting Honest States**: If a permission or system endpoint is inaccessible, GUARDIAN transparently displays:
  - `PERMISSION REQUIRED`
  - `NOT AVAILABLE`
  - `UNKNOWN`
- **Zero Hallucination**: GUARDIAN never marks `UNKNOWN` as `SAFE`, and never invents scan results.

## 3. Credential Security

- API keys (such as Resend email credentials) are stored strictly inside the local encrypted SQLite database in the user's `~/Library/Application Support/GUARDIAN` directory.
- Credentials are never transmitted to analytics servers or logged in plaintext.
