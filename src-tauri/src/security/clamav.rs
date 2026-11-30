use std::process::Command;
use crate::models::ClamAvStatus;

pub struct ClamAvScanner;

impl ClamAvScanner {
    pub fn get_status() -> ClamAvStatus {
        let output = Command::new("clamscan")
            .arg("--version")
            .output();

        match output {
            Ok(out) => {
                let stdout = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if out.status.success() && !stdout.is_empty() {
                    ClamAvStatus {
                        is_installed: true,
                        version: stdout.clone(),
                        database_date: "Active Database".to_string(),
                        description: "ClamAV engine is installed and integrated for local on-demand scanning.".to_string(),
                    }
                } else {
                    Self::not_installed_status()
                }
            }
            Err(_) => Self::not_installed_status(),
        }
    }

    fn not_installed_status() -> ClamAvStatus {
        ClamAvStatus {
            is_installed: false,
            version: "Not Installed".to_string(),
            database_date: "N/A".to_string(),
            description: "ClamAV is not installed on this Mac. GUARDIAN active heuristic inspection and macOS Gatekeeper / XProtect are protecting your system.".to_string(),
        }
    }

    pub fn is_safe_path(target_path: &str) -> bool {
        !target_path.trim().is_empty()
            && !target_path.contains('\0')
            && !target_path.starts_with('-')
            && std::path::Path::new(target_path).exists()
    }

    pub fn scan_path(target_path: &str) -> (bool, String) {
        if !Self::is_safe_path(target_path) {
            return (false, "Invalid or non-existent target path.".to_string());
        }

        let status = Self::get_status();
        if !status.is_installed {
            return (false, "ClamAV binary not found. Please install ClamAV via Homebrew (`brew install clamav`) to enable deep file scanning.".to_string());
        }

        // Run read-only scan with clamscan (-- prevents argument injection)
        let output = Command::new("clamscan")
            .args(["--stdout", "--no-summary", "--", target_path])
            .output();

        match output {
            Ok(out) => {
                let stdout = String::from_utf8_lossy(&out.stdout);
                let is_clean = out.status.code() == Some(0);
                (is_clean, stdout.to_string())
            }
            Err(e) => (false, format!("Failed to execute ClamAV scanner: {}", e)),
        }
    }
}
