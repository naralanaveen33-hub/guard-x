use std::process::Command;
use crate::models::NetworkConnection;
use sysinfo::System;

pub struct NetworkMonitor;

impl NetworkMonitor {
    /// Read-only inspection of active network connections and listening ports
    pub fn get_network_connections() -> Vec<NetworkConnection> {
        let mut connections = Vec::new();
        let mut sys = System::new();
        sys.refresh_processes();

        #[cfg(target_os = "windows")]
        {
            let output = Command::new("netstat")
                .args(["-ano"])
                .output();

            if let Ok(out) = output {
                let stdout = String::from_utf8_lossy(&out.stdout);
                for line in stdout.lines() {
                    let parts: Vec<&str> = line.split_whitespace().collect();
                    if parts.len() >= 4 {
                        let proto = parts[0].to_uppercase();
                        if proto != "TCP" && proto != "UDP" {
                            continue;
                        }
                        let local_raw = parts[1];
                        let remote_raw = parts[2];
                        let (state, pid_str) = if proto == "TCP" && parts.len() >= 5 {
                            (parts[3].to_string(), parts[4])
                        } else {
                            ("ACTIVE".to_string(), parts[parts.len() - 1])
                        };

                        let pid = pid_str.parse::<u32>().ok();
                        let is_listening = state == "LISTENING" || proto == "UDP";
                        let (local_address, local_port) = Self::split_ip_port(local_raw);
                        let (remote_address, remote_port) = Self::split_ip_port(remote_raw);

                        let (resolved_process_name, executable_path) = Self::resolve_process_and_path(&sys, pid, "");
                        let is_wildcard = Self::is_wildcard(&local_address);
                        let ip_version = Self::detect_ip_version(&local_address);
                        let (risk_level, is_suspicious, note) = Self::contextual_risk_evaluation(
                            is_listening,
                            is_wildcard,
                            local_port,
                            &executable_path,
                            &resolved_process_name,
                        );

                        connections.push(NetworkConnection {
                            port: local_port,
                            protocol: proto.clone(),
                            proto,
                            local_address: local_address.clone(),
                            local_port,
                            remote_address,
                            remote_port,
                            state,
                            process_name: resolved_process_name,
                            pid,
                            executable_path,
                            binding: local_address,
                            ip_version: ip_version.to_string(),
                            is_wildcard,
                            risk_level: risk_level.to_string(),
                            is_listening,
                            is_suspicious,
                            note,
                        });
                    }
                }
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            // Run lsof -i -P -n (read-only query)
            let output = Command::new("lsof")
                .args(["-i", "-P", "-n"])
                .output();

            if let Ok(out) = output {
                let stdout = String::from_utf8_lossy(&out.stdout);
                for line in stdout.lines().skip(1) {
                    let parts: Vec<&str> = line.split_whitespace().collect();
                    if parts.len() >= 9 {
                        let lsof_process_name = parts[0].to_string();
                        let pid = parts[1].parse::<u32>().ok();
                        let type_col = parts.get(4).unwrap_or(&"");
                        let proto = parts[7].to_uppercase(); // TCP or UDP
                        let name_field = parts[8]; // e.g. "127.0.0.1:49823->127.0.0.1:49902" or "*:49849"

                        let is_listening = line.contains("(LISTEN)");
                        let state = if is_listening {
                            "LISTEN".to_string()
                        } else if line.contains("(ESTABLISHED)") {
                            "ESTABLISHED".to_string()
                        } else if line.contains("(CLOSE_WAIT)") {
                            "CLOSE_WAIT".to_string()
                        } else {
                            "ACTIVE".to_string()
                        };

                        let (local_address, local_port, remote_address, remote_port) = Self::parse_endpoint(name_field);

                        let (resolved_process_name, executable_path) = Self::resolve_process_and_path(&sys, pid, &lsof_process_name);
                        let is_wildcard = Self::is_wildcard(&local_address);
                        let ip_version = if type_col.eq_ignore_ascii_case("IPv6") || local_address.contains(':') || local_address.starts_with('[') {
                            "IPv6"
                        } else {
                            "IPv4"
                        };
                        let (risk_level, is_suspicious, note) = Self::contextual_risk_evaluation(
                            is_listening,
                            is_wildcard,
                            local_port,
                            &executable_path,
                            &resolved_process_name,
                        );

                        connections.push(NetworkConnection {
                            port: local_port,
                            protocol: proto.clone(),
                            proto,
                            local_address: local_address.clone(),
                            local_port,
                            remote_address,
                            remote_port,
                            state,
                            process_name: resolved_process_name,
                            pid,
                            executable_path,
                            binding: local_address,
                            ip_version: ip_version.to_string(),
                            is_wildcard,
                            risk_level: risk_level.to_string(),
                            is_listening,
                            is_suspicious,
                            note,
                        });
                    }
                }
            }
        }

        // Limit to top 100 for responsive UI display
        connections.truncate(100);
        connections
    }

    /// Resolve process name and executable path using sysinfo.
    /// If ownership cannot be determined, returns "UNKNOWN" for name/path.
    pub fn resolve_process_and_path(sys: &System, pid: Option<u32>, fallback: &str) -> (String, String) {
        if let Some(p) = pid {
            if let Some(proc) = sys.process(sysinfo::Pid::from_u32(p)) {
                let name = proc.name().to_string();
                let path = proc.exe().map(|path| path.to_string_lossy().to_string()).unwrap_or_else(|| "UNKNOWN".to_string());
                let final_name = if !name.is_empty() {
                    name
                } else if !fallback.is_empty() {
                    fallback.to_string()
                } else {
                    "UNKNOWN".to_string()
                };
                return (final_name, path);
            }
        }

        let final_name = if !fallback.is_empty() {
            fallback.to_string()
        } else {
            "UNKNOWN".to_string()
        };
        (final_name, "UNKNOWN".to_string())
    }

    /// Identifies whether a binding address is wildcard (0.0.0.0, *, ::, [::])
    pub fn is_wildcard(address: &str) -> bool {
        let trimmed = address.trim();
        trimmed == "*" || trimmed == "0.0.0.0" || trimmed == "::" || trimmed == "[::]" || trimmed == "0.0.0.0/0"
    }

    /// Detects IPv4 vs IPv6
    pub fn detect_ip_version(address: &str) -> &'static str {
        let trimmed = address.trim();
        if trimmed == "::" || trimmed == "::1" || trimmed.starts_with('[') || (trimmed.contains(':') && !trimmed.contains('.')) {
            "IPv6"
        } else {
            "IPv4"
        }
    }

    /// Evaluates contextual risk level: INFO, LOW, MEDIUM, HIGH
    pub fn contextual_risk_evaluation(
        is_listening: bool,
        is_wildcard: bool,
        port: u16,
        exe_path: &str,
        process_name: &str,
    ) -> (&'static str, bool, String) {
        if !is_listening {
            return ("INFO", false, "Active outbound or established connection.".to_string());
        }

        // Check if executable path indicates suspicious execution location
        let is_suspicious_location = exe_path != "UNKNOWN" && (
            exe_path.contains("/tmp")
                || exe_path.contains("/var/tmp")
                || exe_path.contains("/private/tmp")
                || exe_path.contains("/.Trash")
                || exe_path.to_lowercase().contains(r"\appdata\local\temp")
                || exe_path.to_lowercase().contains(r"\$recycle.bin")
        );

        if is_suspicious_location {
            return (
                "HIGH",
                true,
                format!(
                    "Process '{}' running from non-standard directory '{}' is listening on port {}.",
                    process_name, exe_path, port
                ),
            );
        }

        if is_wildcard {
            // Standard known service ports are not threats
            if port == 80 || port == 443 || port == 22 || port == 5000 || port == 7000 || port == 135 || port == 445 {
                (
                    "LOW",
                    false,
                    format!("Service '{}' listening on all interfaces on recognized service port {}.", process_name, port),
                )
            } else if process_name == "UNKNOWN" {
                (
                    "MEDIUM",
                    false,
                    format!("Listening on wildcard interface on port {} with unverified process identity.", port),
                )
            } else {
                (
                    "MEDIUM",
                    false,
                    format!("Application '{}' is listening on all interfaces on port {}. Inbound LAN connections allowed.", process_name, port),
                )
            }
        } else {
            // Local loopback binding (127.0.0.1, ::1)
            (
                "INFO",
                false,
                format!("Local loopback socket for '{}' on port {}. Inbound external access restricted.", process_name, port),
            )
        }
    }

    pub fn parse_endpoint(raw: &str) -> (String, u16, String, u16) {
        if raw.contains("->") {
            let mut arrow_split = raw.split("->");
            let local_part = arrow_split.next().unwrap_or("");
            let remote_part = arrow_split.next().unwrap_or("");

            let (loc_ip, loc_port) = Self::split_ip_port(local_part);
            let (rem_ip, rem_port) = Self::split_ip_port(remote_part);
            (loc_ip, loc_port, rem_ip, rem_port)
        } else {
            let (loc_ip, loc_port) = Self::split_ip_port(raw);
            (loc_ip, loc_port, String::new(), 0)
        }
    }

    pub fn split_ip_port(s: &str) -> (String, u16) {
        if let Some(idx) = s.rfind(':') {
            let ip = &s[..idx];
            let port = s[idx + 1..].parse::<u16>().unwrap_or(0);
            (ip.to_string(), port)
        } else {
            (s.to_string(), 0)
        }
    }
}
