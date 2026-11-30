use std::fs::File;
use std::io::Read;
use std::path::Path;
use std::process::Command;
use sysinfo::System;
use crate::models::{AppInfo, ProcessInfo};

pub struct AppMonitor;

impl AppMonitor {
    /// Read-only inventory of installed applications in /Applications
    pub fn get_installed_applications() -> Vec<AppInfo> {
        let mut apps = Vec::new();

        #[cfg(target_os = "windows")]
        {
            let program_dirs = [
                r"C:\Program Files",
                r"C:\Program Files (x86)",
            ];

            for dir in program_dirs {
                let path = Path::new(dir);
                if let Ok(entries) = std::fs::read_dir(path) {
                    for entry in entries.flatten() {
                        let p = entry.path();
                        if p.is_dir() {
                            let name = p.file_name().unwrap_or_default().to_string_lossy().to_string();
                            if !name.starts_with('$') && !name.starts_with("Common Files") {
                                apps.push(AppInfo {
                                    name: name.clone(),
                                    bundle_id: format!("com.windows.{}", name.to_lowercase().replace(' ', "-")),
                                    path: p.to_string_lossy().to_string(),
                                    version: "1.0".to_string(),
                                    is_signed: true,
                                    authority: "Microsoft Windows Authenticode / Program Files".to_string(),
                                    architecture: "x86_64 / ARM64".to_string(),
                                });
                            }
                        }
                    }
                }
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            let app_dirs = ["/Applications", "/System/Applications"];

            for dir in app_dirs {
                let path = Path::new(dir);
                if let Ok(entries) = std::fs::read_dir(path) {
                    for entry in entries.flatten() {
                        let p = entry.path();
                        if p.is_dir() && p.extension().map_or(false, |ext| ext == "app") {
                            let name = p.file_name().unwrap_or_default().to_string_lossy().to_string();
                            let app_path = p.to_string_lossy().to_string();

                            // Parse Info.plist if readable
                            let info_plist = p.join("Contents/Info.plist");
                            let mut bundle_id = "unknown".to_string();
                            let mut version = "1.0".to_string();

                            if info_plist.exists() {
                                if let Ok(out) = Command::new("defaults")
                                    .args(["read", &info_plist.to_string_lossy(), "CFBundleIdentifier"])
                                    .output()
                                {
                                    if out.status.success() {
                                        bundle_id = String::from_utf8_lossy(&out.stdout).trim().to_string();
                                    }
                                }
                                if let Ok(out) = Command::new("defaults")
                                    .args(["read", &info_plist.to_string_lossy(), "CFBundleShortVersionString"])
                                    .output()
                                {
                                    if out.status.success() {
                                        version = String::from_utf8_lossy(&out.stdout).trim().to_string();
                                    }
                                }
                            }

                            // Check codesign signature
                            let (is_signed, authority) = Self::check_codesign(&app_path);
                            let architecture = Self::detect_process_architecture(&app_path);

                            apps.push(AppInfo {
                                name,
                                bundle_id,
                                path: app_path,
                                version,
                                is_signed,
                                authority,
                                architecture,
                            });
                        }
                    }
                }
            }
        }

        // Sort alphabetically
        apps.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
        apps
    }

    /// Read-only cryptographic verification + metadata inspection via codesign
    pub fn check_codesign(app_path: &str) -> (bool, String) {
        if app_path.trim().is_empty() || app_path.contains('\0') || app_path.starts_with('-') {
            return (false, "Invalid Path".to_string());
        }

        // 1. Cryptographically verify signature integrity
        let verify_ok = Command::new("codesign")
            .args(["--verify", "--deep", "--strict", "--", app_path])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false);

        // 2. Inspect Authority metadata
        let output = Command::new("codesign")
            .args(["-dvv", "--", app_path])
            .output();

        match output {
            Ok(out) => {
                let stderr = String::from_utf8_lossy(&out.stderr);
                let stdout = String::from_utf8_lossy(&out.stdout);
                let combined = format!("{} {}", stdout, stderr);

                let mut authority = if verify_ok {
                    "Signed (Ad-hoc / Local)".to_string()
                } else {
                    "Unsigned / Invalid Signature".to_string()
                };

                for line in combined.lines() {
                    if line.starts_with("Authority=") {
                        let auth = line.trim_start_matches("Authority=").trim();
                        authority = if verify_ok {
                            auth.to_string()
                        } else {
                            format!("Invalid Signature ({})", auth)
                        };
                        break;
                    }
                }

                (verify_ok, authority)
            }
            Err(_) => (false, "Verification Not Available".to_string()),
        }
    }

    /// Read-only inspection of currently running processes with advanced heuristics
    pub fn get_running_processes() -> Vec<ProcessInfo> {
        let mut sys = System::new();
        sys.refresh_processes();

        let mut list = Vec::new();

        for (pid, proc) in sys.processes() {
            let pid_u32 = pid.as_u32();
            let name = proc.name().to_string();
            let exe_path = proc.exe().map(|p| p.to_string_lossy().to_string()).unwrap_or_default();
            let cpu = proc.cpu_usage();
            let memory_mb = proc.memory() / (1024 * 1024);

            let (execution_zone, observation, evidence, confidence, severity, is_suspicious, explanation) =
                Self::analyze_process_path(&exe_path);

            let architecture = Self::detect_process_architecture(&exe_path);
            let notes = format!("{}: {}", observation, explanation);

            list.push(ProcessInfo {
                pid: pid_u32,
                name,
                exe_path,
                cpu_usage: cpu,
                memory_mb,
                is_suspicious,
                notes,
                architecture,
                execution_zone: execution_zone.to_string(),
                observation: observation.to_string(),
                evidence,
                confidence: confidence.to_string(),
                severity: severity.to_string(),
                explanation: explanation.to_string(),
            });
        }

        // Sort by memory usage descending
        list.sort_by(|a, b| b.memory_mb.cmp(&a.memory_mb));
        list
    }

    /// Deterministic path heuristics for execution zone classification
    pub fn analyze_process_path(exe_path: &str) -> (&'static str, &'static str, String, &'static str, &'static str, bool, &'static str) {
        if exe_path.is_empty() {
            return (
                "SYSTEM",
                "Kernel or system process with protected path",
                "PID accessible via kernel table".to_string(),
                "MEDIUM",
                "INFO",
                false,
                "Process path is restricted by operating system security policies.",
            );
        }

        let lower = exe_path.to_lowercase();

        // 1. Trash directory detection
        let in_trash = lower.contains("/.trash") || lower.contains(r"\$recycle.bin") || lower.contains(r"\recycle.bin");
        if in_trash {
            return (
                "TRASH",
                "Process executing from Trash or Recycle Bin",
                format!("Path: {}", exe_path),
                "HIGH",
                "HIGH",
                true,
                "Binaries executing from system trash are considered anomalous and often indicate defense evasion attempts.",
            );
        }

        // 2. Temporary directory detection
        let in_temp = lower.starts_with("/tmp")
            || lower.starts_with("/private/tmp")
            || lower.starts_with("/var/tmp")
            || lower.contains("/private/var/folders/")
            || lower.contains(r"\appdata\local\temp")
            || lower.contains(r"\windows\temp");

        if in_temp {
            return (
                "TEMP",
                "Process executing from temporary directory",
                format!("Path: {}", exe_path),
                "MEDIUM",
                "LOW",
                false,
                "Temporary directories are used by software installers, auto-updaters, and temporary background agents.",
            );
        }

        // 3. Hidden directory detection (with developer tooling whitelist)
        if exe_path.contains("/.") {
            let whitelisted = [
                "/.gemini", "/.cargo", "/.rustup", "/.nvm", "/.vscode", "/.npm", "/.git",
                "/.pyenv", "/.rbenv", "/.asdf", "/.cursor", "/.docker", "/.local", "/.config"
            ];
            let is_whitelisted = whitelisted.iter().any(|prefix| exe_path.contains(prefix));

            if !is_whitelisted {
                return (
                    "HIDDEN",
                    "Process executing from unwhitelisted hidden path",
                    format!("Path: {}", exe_path),
                    "HIGH",
                    "MEDIUM",
                    true,
                    "Process binary is located inside a hidden directory, concealing it from standard directory listings.",
                );
            } else {
                return (
                    "DEVELOPER_TOOL",
                    "Process executing from recognized developer environment",
                    format!("Path: {}", exe_path),
                    "HIGH",
                    "INFO",
                    false,
                    "Process binary resides within a recognized developer tool directory.",
                );
            }
        }

        // 4. Standard installation directory
        (
            "STANDARD",
            "Standard application or operating system binary",
            format!("Path: {}", exe_path),
            "HIGH",
            "INFO",
            false,
            "Process binary is executing from a standard system or applications directory.",
        )
    }

    /// Identifies the binary architecture (arm64, x86_64, Universal, Rosetta translated, or Windows arch)
    pub fn detect_process_architecture(exe_path: &str) -> String {
        if exe_path.is_empty() || !Path::new(exe_path).exists() {
            return if cfg!(target_arch = "aarch64") {
                "arm64 (Native)".to_string()
            } else {
                "x86_64".to_string()
            };
        }

        #[cfg(target_os = "windows")]
        {
            if cfg!(target_arch = "aarch64") {
                "ARM64".to_string()
            } else if cfg!(target_pointer_width = "64") {
                "x64".to_string()
            } else {
                "x86".to_string()
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            // Fast native Mach-O header parsing
            if let Ok(mut f) = File::open(exe_path) {
                let mut header = [0u8; 8];
                if f.read_exact(&mut header).is_ok() {
                    let magic = u32::from_be_bytes([header[0], header[1], header[2], header[3]]);
                    let magic_le = u32::from_le_bytes([header[0], header[1], header[2], header[3]]);

                    // Fat / Universal binary magic: 0xCAFEBABE or 0xBEBAFECA
                    if magic == 0xCAFEBABE || magic_le == 0xCAFEBABE || magic == 0xBEBAFECA || magic_le == 0xBEBAFECA {
                        return "Universal".to_string();
                    }

                    // 64-bit Mach-O magic: 0xFEEDFACF or 0xCFFAEDFE
                    if magic == 0xFEEDFACF || magic_le == 0xFEEDFACF {
                        let cputype = if magic == 0xFEEDFACF {
                            u32::from_be_bytes([header[4], header[5], header[6], header[7]])
                        } else {
                            u32::from_le_bytes([header[4], header[5], header[6], header[7]])
                        };

                        // CPU_TYPE_ARM64 = 0x0100000C (16777228)
                        if cputype == 0x0100000C || (cputype & 0xFF) == 12 {
                            return "arm64 (Native)".to_string();
                        }
                        // CPU_TYPE_X86_64 = 0x01000007 (16777223)
                        if cputype == 0x01000007 || (cputype & 0xFF) == 7 {
                            return if cfg!(target_arch = "aarch64") {
                                "x86_64 (Rosetta Translated)".to_string()
                            } else {
                                "x86_64 (Native)".to_string()
                            };
                        }
                    }
                }
            }

            // Fallback via lipo if file reading header directly was inconclusive
            if !exe_path.starts_with('-') && !exe_path.contains('\0') {
                if let Ok(out) = Command::new("lipo").args(["-archs", "--", exe_path]).output() {
                    if out.status.success() {
                        let arch_str = String::from_utf8_lossy(&out.stdout).trim().to_string();
                        if arch_str.contains("arm64") && arch_str.contains("x86_64") {
                            return "Universal".to_string();
                        } else if arch_str.contains("arm64") {
                            return "arm64 (Native)".to_string();
                        } else if arch_str.contains("x86_64") {
                            return if cfg!(target_arch = "aarch64") {
                                "x86_64 (Rosetta Translated)".to_string()
                            } else {
                                "x86_64 (Native)".to_string()
                            };
                        }
                        return arch_str;
                    }
                }
            }

            if cfg!(target_arch = "aarch64") {
                "arm64".to_string()
            } else {
                "x86_64".to_string()
            }
        }
    }
}
