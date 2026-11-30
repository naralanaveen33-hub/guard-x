use std::fs::{self, File};
use std::io::{BufReader, Read};
use std::path::Path;
use sha2::{Digest, Sha256};
use chrono::Utc;
use crate::models::FileIntegrityItem;

/// Maximum file size eligible for SHA-256 hashing (50 MB) to prevent OOM/DoS.
pub const MAX_FIM_FILE_SIZE_BYTES: u64 = 50 * 1024 * 1024;

pub struct FileIntegrityChecker;

impl FileIntegrityChecker {
    pub fn validate_target_path(path: &str) -> Result<(), String> {
        if path.trim().is_empty() || path.contains('\0') {
            return Err("Invalid file path.".to_string());
        }
        let p = Path::new(path);
        let meta = fs::metadata(p).map_err(|_| "Target file path does not exist or is inaccessible.".to_string())?;
        if !meta.is_file() {
            return Err("Target path must be a regular file.".to_string());
        }
        if meta.len() > MAX_FIM_FILE_SIZE_BYTES {
            return Err(format!(
                "Target file exceeds maximum allowed size ({} MB).",
                MAX_FIM_FILE_SIZE_BYTES / (1024 * 1024)
            ));
        }
        Ok(())
    }

    pub fn compute_sha256(path: &str) -> Option<String> {
        if Self::validate_target_path(path).is_err() {
            return None;
        }

        let file = File::open(path).ok()?;
        let mut reader = BufReader::with_capacity(64 * 1024, file);
        let mut hasher = Sha256::new();
        let mut buffer = [0u8; 64 * 1024];

        loop {
            let bytes_read = reader.read(&mut buffer).ok()?;
            if bytes_read == 0 {
                break;
            }
            hasher.update(&buffer[..bytes_read]);
        }

        Some(hex::encode(hasher.finalize()))
    }

    pub fn verify_target(baseline: &FileIntegrityItem) -> FileIntegrityItem {
        let current_hash = Self::compute_sha256(&baseline.path);
        let now = Utc::now().to_rfc3339();

        match current_hash {
            Some(hash) => {
                let is_intact = hash == baseline.baseline_hash;
                let details = if is_intact {
                    "File matches original security baseline signature. No unauthorized modifications detected.".to_string()
                } else {
                    "WARNING: File hash differs from baseline. The contents have been modified since the last verified snapshot.".to_string()
                };

                FileIntegrityItem {
                    path: baseline.path.clone(),
                    baseline_hash: baseline.baseline_hash.clone(),
                    current_hash: hash,
                    last_checked: now,
                    is_intact,
                    details,
                }
            }
            None => {
                FileIntegrityItem {
                    path: baseline.path.clone(),
                    baseline_hash: baseline.baseline_hash.clone(),
                    current_hash: "FILE_UNREADABLE_OR_DELETED".to_string(),
                    last_checked: now,
                    is_intact: false,
                    details: "File cannot be accessed or may have been moved or deleted.".to_string(),
                }
            }
        }
    }
}
