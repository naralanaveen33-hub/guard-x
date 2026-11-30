use std::path::{Path, PathBuf};
use std::process::Command;
use crate::models::StartupItemInfo;
use crate::security::app_monitor::AppMonitor;

pub struct StartupMonitor;

impl StartupMonitor {
    pub fn get_startup_items() -> Vec<StartupItemInfo> {
        let mut items = Vec::new();

        #[cfg(target_os = "macos")]
        {
            // 1. User LaunchAgents: ~/Library/LaunchAgents
            if let Ok(home) = std::env::var("HOME") {
                let user_agents = PathBuf::from(home).join("Library/LaunchAgents");
                Self::scan_plist_directory(&user_agents, "User LaunchAgent", &mut items);
            }

            // 2. System LaunchAgents: /Library/LaunchAgents
            let system_agents = PathBuf::from("/Library/LaunchAgents");
            Self::scan_plist_directory(&system_agents, "System LaunchAgent", &mut items);

            // 3. System LaunchDaemons: /Library/LaunchDaemons
            let system_daemons = PathBuf::from("/Library/LaunchDaemons");
            Self::scan_plist_directory(&system_daemons, "System LaunchDaemon", &mut items);

            // 4. macOS Login Items
            Self::scan_login_items(&mut items);
        }

        #[cfg(not(target_os = "macos"))]
        {
            // Cross-platform mock for test builds on non-macOS environments
            items.push(StartupItemInfo {
                name: "SystemStartupAgent".to_string(),
                label: "com.apple.system.agent".to_string(),
                path: "/Library/LaunchAgents/com.apple.system.agent.plist".to_string(),
                target_executable: "/usr/libexec/system_agent".to_string(),
                exists: true,
                is_signed: true,
                authority: "Apple Computer, Inc.".to_string(),
                is_suspicious: false,
                location_type: "System LaunchAgent".to_string(),
            });
        }

        // Deduplicate and sort by name
        items.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
        items.dedup_by(|a, b| a.path == b.path && a.name == b.name);
        items
    }

    #[cfg(target_os = "macos")]
    fn scan_plist_directory(dir: &Path, location_type: &str, items: &mut Vec<StartupItemInfo>) {
        if !dir.exists() || !dir.is_dir() {
            return;
        }

        let entries = match std::fs::read_dir(dir) {
            Ok(e) => e,
            Err(_) => return,
        };

        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().map_or(false, |ext| ext == "plist") {
                if let Some(item) = Self::parse_launch_plist(&path, location_type) {
                    items.push(item);
                }
            }
        }
    }

    #[cfg(target_os = "macos")]
    fn parse_launch_plist(path: &Path, location_type: &str) -> Option<StartupItemInfo> {
        let path_str = path.to_string_lossy();
        if path_str.contains('\0') || path_str.starts_with('-') {
            return None;
        }
        let filename = path.file_stem()?.to_string_lossy().to_string();

        // Convert plist to JSON via plutil -convert json -o - -- <path>
        let output = Command::new("plutil")
            .args(["-convert", "json", "-o", "-", "--", &path_str])
            .output()
            .ok()?;

        if !output.status.success() {
            return None;
        }

        let json_str = String::from_utf8_lossy(&output.stdout);
        let parsed: serde_json::Value = serde_json::from_str(&json_str).ok()?;

        let label = parsed.get("Label")
            .and_then(|v| v.as_str())
            .unwrap_or(&filename)
            .to_string();

        let mut target_executable = String::new();

        if let Some(prog) = parsed.get("Program").and_then(|v| v.as_str()) {
            target_executable = prog.to_string();
        } else if let Some(args) = parsed.get("ProgramArguments").and_then(|v| v.as_array()) {
            if let Some(first) = args.first().and_then(|v| v.as_str()) {
                target_executable = first.to_string();
            }
        }

        let exists = if !target_executable.is_empty() {
            Path::new(&target_executable).exists()
        } else {
            false
        };

        let lower = target_executable.to_lowercase();
        let is_suspicious = lower.contains("/tmp/")
            || lower.contains("/private/tmp/")
            || lower.contains("/var/tmp/")
            || lower.contains("/.trash/")
            || (!exists && !target_executable.is_empty());

        let (is_signed, authority) = if exists {
            AppMonitor::check_codesign(&target_executable)
        } else if target_executable.is_empty() {
            (true, "Internal System Dispatcher".to_string())
        } else {
            (false, "Binary Not Found on Disk".to_string())
        };

        Some(StartupItemInfo {
            name: label.split('.').last().unwrap_or(&label).to_string(),
            label,
            path: path.to_string_lossy().to_string(),
            target_executable,
            exists,
            is_signed,
            authority,
            is_suspicious,
            location_type: location_type.to_string(),
        })
    }

    #[cfg(target_os = "macos")]
    fn scan_login_items(items: &mut Vec<StartupItemInfo>) {
        let script = r#"tell application "System Events" to get {name, path} of every login item"#;
        let output = Command::new("osascript")
            .args(["-e", script])
            .output();

        if let Ok(out) = output {
            if out.status.success() {
                let result = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if !result.is_empty() && result != "{}" {
                    // Result format: {name1, name2}, {path1, path2}
                    let parts: Vec<&str> = result.split("}, {").collect();
                    if parts.len() == 2 {
                        let names_raw = parts[0].trim_start_matches('{').trim();
                        let paths_raw = parts[1].trim_end_matches('}').trim();
                        let names: Vec<&str> = names_raw.split(", ").collect();
                        let paths: Vec<&str> = paths_raw.split(", ").collect();

                        for (i, name) in names.iter().enumerate() {
                            let clean_name = name.trim().trim_matches('"');
                            if clean_name.is_empty() {
                                continue;
                            }
                            let item_path = paths.get(i).map(|p| p.trim().trim_matches('"')).unwrap_or("");
                            let exists = if !item_path.is_empty() {
                                Path::new(item_path).exists()
                            } else {
                                false
                            };
                            let (is_signed, authority) = if exists {
                                AppMonitor::check_codesign(item_path)
                            } else {
                                (false, "Unverified Login Item".to_string())
                            };

                            items.push(StartupItemInfo {
                                name: clean_name.to_string(),
                                label: format!("loginitem.{}", clean_name.to_lowercase().replace(' ', "-")),
                                path: item_path.to_string(),
                                target_executable: item_path.to_string(),
                                exists,
                                is_signed,
                                authority,
                                is_suspicious: !exists && !item_path.is_empty(),
                                location_type: "Login Item".to_string(),
                            });
                        }
                    }
                }
            }
        }
    }
}

