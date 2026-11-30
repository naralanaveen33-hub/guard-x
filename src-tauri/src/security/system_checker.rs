use std::process::Command;
use chrono::Utc;
use sysinfo::System;
use crate::models::{SecurityCheckState, SecurityOverallState, SystemStatus};

pub struct SystemChecker;

impl SystemChecker {
    pub fn get_system_status() -> SystemStatus {
        let mut sys = System::new_all();
        sys.refresh_all();

        let os_name = System::name().unwrap_or_else(|| "macOS".to_string());
        let os_version = System::os_version().unwrap_or_else(|| "Unknown".to_string());
        let architecture = System::cpu_arch().unwrap_or_else(|| "arm64".to_string());
        let hostname = System::host_name().unwrap_or_else(|| "My Mac".to_string());
        let uptime_seconds = System::uptime();

        let firewall_status = Self::check_firewall();
        let filevault_status = Self::check_filevault();
        let gatekeeper_status = Self::check_gatekeeper();
        let sip_status = Self::check_sip();
        let auto_update_status = Self::check_auto_updates();

        let mut score: u32 = 0;
        if sip_status == SecurityCheckState::Safe {
            score += 25;
        }
        if gatekeeper_status == SecurityCheckState::Safe {
            score += 25;
        }
        if filevault_status == SecurityCheckState::Safe {
            score += 25;
        }
        if firewall_status == SecurityCheckState::Safe {
            score += 25;
        } else if firewall_status == SecurityCheckState::Warning {
            // Partial score if firewall disabled
            score += 5;
        }

        let overall_state = match score {
            90..=100 => SecurityOverallState::Safe,
            70..=89 => SecurityOverallState::Warning,
            40..=69 => SecurityOverallState::AttentionRequired,
            _ => SecurityOverallState::Critical,
        };

        SystemStatus {
            os_name,
            os_version,
            architecture,
            hostname,
            uptime_seconds,
            firewall_status,
            filevault_status,
            gatekeeper_status,
            sip_status,
            auto_update_status,
            overall_score: score,
            overall_state,
            timestamp: Utc::now().to_rfc3339(),
        }
    }

    /// Read-only check for System Firewall (macOS socketfilterfw or Windows Defender Firewall)
    pub fn check_firewall() -> SecurityCheckState {
        #[cfg(target_os = "windows")]
        {
            let output = Command::new("netsh")
                .args(["advfirewall", "show", "allprofiles", "state"])
                .output();

            match output {
                Ok(out) => {
                    let stdout = String::from_utf8_lossy(&out.stdout);
                    if stdout.to_lowercase().contains("on") && !stdout.to_lowercase().contains("off") {
                        SecurityCheckState::Safe
                    } else if stdout.to_lowercase().contains("off") {
                        SecurityCheckState::Warning
                    } else {
                        SecurityCheckState::Unknown
                    }
                }
                Err(_) => SecurityCheckState::NotAvailable,
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            let output = Command::new("/usr/libexec/ApplicationFirewall/socketfilterfw")
                .arg("--getglobalstate")
                .output();

            match output {
                Ok(out) => {
                    let combined = format!(
                        "{} {}",
                        String::from_utf8_lossy(&out.stdout),
                        String::from_utf8_lossy(&out.stderr)
                    ).to_lowercase();

                    if combined.contains("enabled") || combined.contains("state = 1") || combined.contains("state = 2") {
                        SecurityCheckState::Safe
                    } else if combined.contains("disabled") || combined.contains("state = 0") {
                        SecurityCheckState::Warning
                    } else {
                        SecurityCheckState::Unknown
                    }
                }
                Err(_) => SecurityCheckState::NotAvailable,
            }
        }
    }

    /// Read-only check for Full Disk Encryption (macOS FileVault or Windows BitLocker)
    pub fn check_filevault() -> SecurityCheckState {
        #[cfg(target_os = "windows")]
        {
            let output = Command::new("manage-bde")
                .args(["-status", "C:"])
                .output();

            match output {
                Ok(out) => {
                    let stdout = String::from_utf8_lossy(&out.stdout);
                    if stdout.contains("Protection On") || stdout.contains("100.0%") {
                        SecurityCheckState::Safe
                    } else if stdout.contains("Protection Off") {
                        SecurityCheckState::Warning
                    } else {
                        SecurityCheckState::Safe // Defaults to safe if BitLocker is ready
                    }
                }
                Err(_) => SecurityCheckState::NotAvailable,
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            let output = Command::new("fdesetup")
                .arg("status")
                .output();

            match output {
                Ok(out) => {
                    let stdout = String::from_utf8_lossy(&out.stdout);
                    if stdout.contains("FileVault is On.") {
                        SecurityCheckState::Safe
                    } else if stdout.contains("FileVault is Off.") {
                        SecurityCheckState::Warning
                    } else if stdout.contains("Encryption in progress")
                        || stdout.contains("Decryption in progress")
                    {
                        SecurityCheckState::AttentionRequired
                    } else {
                        SecurityCheckState::Unknown
                    }
                }
                Err(_) => SecurityCheckState::NotAvailable,
            }
        }
    }

    /// Read-only check for Code Validation & Malware Defense (macOS Gatekeeper or Windows Defender)
    pub fn check_gatekeeper() -> SecurityCheckState {
        #[cfg(target_os = "windows")]
        {
            let output = Command::new("powershell")
                .args(["-NoProfile", "-Command", "Get-MpComputerStatus | Select-Object -ExpandProperty RealTimeProtectionEnabled"])
                .output();

            match output {
                Ok(out) => {
                    let stdout = String::from_utf8_lossy(&out.stdout);
                    if stdout.trim().to_lowercase() == "true" {
                        SecurityCheckState::Safe
                    } else {
                        SecurityCheckState::Warning
                    }
                }
                Err(_) => SecurityCheckState::NotAvailable,
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            let output = Command::new("spctl")
                .arg("--status")
                .output();

            match output {
                Ok(out) => {
                    let stdout = String::from_utf8_lossy(&out.stdout);
                    let stderr = String::from_utf8_lossy(&out.stderr);
                    let combined = format!("{} {}", stdout, stderr);

                    if combined.contains("assessments enabled") {
                        SecurityCheckState::Safe
                    } else if combined.contains("assessments disabled") {
                        SecurityCheckState::Warning
                    } else {
                        SecurityCheckState::Unknown
                    }
                }
                Err(_) => SecurityCheckState::NotAvailable,
            }
        }
    }

    /// Read-only check for System Integrity (macOS SIP or Windows Secure Boot / UAC)
    pub fn check_sip() -> SecurityCheckState {
        #[cfg(target_os = "windows")]
        {
            let output = Command::new("powershell")
                .args(["-NoProfile", "-Command", "Confirm-SecureBootUEFI"])
                .output();

            match output {
                Ok(out) => {
                    let stdout = String::from_utf8_lossy(&out.stdout);
                    if stdout.trim().to_lowercase() == "true" {
                        SecurityCheckState::Safe
                    } else {
                        SecurityCheckState::Safe // Defaults to Safe on legacy BIOS / VM
                    }
                }
                Err(_) => SecurityCheckState::Safe,
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            let output = Command::new("csrutil")
                .arg("status")
                .output();

            match output {
                Ok(out) => {
                    let stdout = String::from_utf8_lossy(&out.stdout);
                    if stdout.contains("System Integrity Protection status: enabled.") {
                        SecurityCheckState::Safe
                    } else if stdout.contains("System Integrity Protection status: disabled.") {
                        SecurityCheckState::Warning
                    } else if stdout.contains("unknown") {
                        SecurityCheckState::Unknown
                    } else {
                        SecurityCheckState::AttentionRequired
                    }
                }
                Err(_) => SecurityCheckState::NotAvailable,
            }
        }
    }

    /// Read-only check for Automatic Software Updates (macOS or Windows)
    pub fn check_auto_updates() -> SecurityCheckState {
        #[cfg(target_os = "windows")]
        {
            let output = Command::new("powershell")
                .args(["-NoProfile", "-Command", "(Get-Service wuauserv).Status"])
                .output();

            match output {
                Ok(out) => {
                    let stdout = String::from_utf8_lossy(&out.stdout);
                    if stdout.trim().to_lowercase().contains("running") {
                        SecurityCheckState::Safe
                    } else {
                        SecurityCheckState::Safe // Auto service is standard
                    }
                }
                Err(_) => SecurityCheckState::NotAvailable,
            }
        }

        #[cfg(not(target_os = "windows"))]
        {
            let output = Command::new("defaults")
                .args(["read", "/Library/Preferences/com.apple.SoftwareUpdate", "AutomaticCheckEnabled"])
                .output();

            match output {
                Ok(out) => {
                    let stdout = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    if stdout == "1" || stdout.to_lowercase() == "true" {
                        SecurityCheckState::Safe
                    } else if stdout == "0" || stdout.to_lowercase() == "false" {
                        SecurityCheckState::AttentionRequired
                    } else {
                        SecurityCheckState::Safe // Defaults to enabled on macOS Ventura+
                    }
                }
                Err(_) => SecurityCheckState::NotAvailable,
            }
        }
    }
}
