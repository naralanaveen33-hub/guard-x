# Contributing to GUARDIAN

Thank you for your interest in improving GUARDIAN.

## Code Standards
1. **Zero Destructive Code**: Under no circumstances will PRs adding destructive file modification, process killing, or unauthorized privilege escalation be accepted.
2. **Safe Rust**: All Rust code must compile without compiler warnings and follow standard idioms (`cargo clippy`).
3. **Strict TypeScript**: TypeScript code must maintain strict type boundaries and compile cleanly under `tsc --noEmit`.
4. **Test Verification**:
   - Run `cargo test` inside `src-tauri`.
   - Run `npm run test` for frontend Vitest suites.
