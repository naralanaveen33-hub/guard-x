use rusqlite::{params, Connection, Result};
use std::path::PathBuf;
use std::sync::Mutex;
use crate::models::{EmailConfig, EmailLogEntry, FileIntegrityItem, ScanResult, SecurityEvent, EventSeverity};
use chrono::Utc;

pub struct Database {
    conn: Mutex<Connection>,
}

impl Database {
    pub fn new(db_path: PathBuf) -> Result<Self> {
        let conn = Connection::open(db_path)?;
        let db = Database {
            conn: Mutex::new(conn),
        };
        db.init_tables()?;
        db.seed_defaults()?;
        Ok(db)
    }

    pub fn new_in_memory() -> Result<Self> {
        let conn = Connection::open_in_memory()?;
        let db = Database {
            conn: Mutex::new(conn),
        };
        db.init_tables()?;
        db.seed_defaults()?;
        Ok(db)
    }

    fn init_tables(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();

        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS devices (
                id TEXT PRIMARY KEY,
                hostname TEXT NOT NULL,
                os_version TEXT NOT NULL,
                architecture TEXT NOT NULL,
                last_seen TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS scan_history (
                id TEXT PRIMARY KEY,
                timestamp TEXT NOT NULL,
                duration_ms INTEGER NOT NULL,
                score INTEGER NOT NULL,
                status TEXT NOT NULL,
                findings_json TEXT NOT NULL,
                robot_message TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS security_events (
                id TEXT PRIMARY KEY,
                timestamp TEXT NOT NULL,
                category TEXT NOT NULL,
                severity TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                simple_explanation TEXT NOT NULL,
                evidence TEXT NOT NULL,
                confidence TEXT NOT NULL,
                data_source TEXT NOT NULL,
                recommendation TEXT NOT NULL,
                status TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS file_integrity_baseline (
                path TEXT PRIMARY KEY,
                baseline_hash TEXT NOT NULL,
                current_hash TEXT NOT NULL,
                last_checked TEXT NOT NULL,
                is_intact INTEGER NOT NULL,
                details TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS email_config (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                api_key TEXT NOT NULL DEFAULT '',
                recipient_email TEXT NOT NULL DEFAULT '',
                sender_email TEXT NOT NULL DEFAULT 'alerts@resend.dev',
                instant_alerts_enabled INTEGER NOT NULL DEFAULT 1,
                weekly_report_enabled INTEGER NOT NULL DEFAULT 1,
                report_day TEXT NOT NULL DEFAULT 'Sunday',
                report_time TEXT NOT NULL DEFAULT '10:00 AM'
            );

            CREATE TABLE IF NOT EXISTS email_logs (
                id TEXT PRIMARY KEY,
                subject TEXT NOT NULL,
                recipient TEXT NOT NULL,
                report_type TEXT NOT NULL,
                sent_at TEXT NOT NULL,
                status TEXT NOT NULL,
                delivery_info TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_events_timestamp ON security_events (timestamp DESC);
            CREATE INDEX IF NOT EXISTS idx_events_severity ON security_events (severity);
            CREATE INDEX IF NOT EXISTS idx_scans_timestamp ON scan_history (timestamp DESC);
            CREATE INDEX IF NOT EXISTS idx_email_logs_sent_at ON email_logs (sent_at DESC);
            "
        )?;

        Ok(())
    }


    fn seed_defaults(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();

        // Ensure email config exists
        conn.execute(
            "INSERT OR IGNORE INTO email_config (id, api_key, recipient_email, sender_email, instant_alerts_enabled, weekly_report_enabled, report_day, report_time)
             VALUES (1, '', '', 'alerts@resend.dev', 1, 1, 'Sunday', '10:00 AM')",
            [],
        )?;

        // Ensure default settings exist
        let defaults = vec![
            ("start_at_login", "true"),
            ("robot_enabled", "true"),
            ("notifications_enabled", "true"),
            ("theme", "dark"),
            ("ai_assistant_enabled", "true"),
            ("scan_frequency", "daily"),
        ];

        for (k, v) in defaults {
            conn.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?1, ?2)",
                params![k, v],
            )?;
        }

        // Add initial baseline files for file integrity
        #[cfg(target_os = "windows")]
        let critical_files = vec![
            r"C:\Windows\System32\drivers\etc\hosts",
            r"C:\Windows\System32\drivers\etc\networks",
        ];

        #[cfg(not(target_os = "windows"))]
        let critical_files = vec![
            "/etc/hosts",
            "/etc/resolv.conf",
        ];

        for p in critical_files {
            if std::path::Path::new(p).exists() {
                if let Ok(data) = std::fs::read(p) {
                    use sha2::{Digest, Sha256};
                    let mut hasher = Sha256::new();
                    hasher.update(&data);
                    let hash_hex = hex::encode(hasher.finalize());
                    let now = Utc::now().to_rfc3339();

                    let _ = conn.execute(
                        "INSERT OR IGNORE INTO file_integrity_baseline (path, baseline_hash, current_hash, last_checked, is_intact, details)
                         VALUES (?1, ?2, ?2, ?3, 1, 'Standard system configuration file baseline established.')",
                        params![p, hash_hex, now],
                    );
                }
            }
        }

        // Auto-resolve any legacy firewall-disabled events if firewall is currently enabled
        if crate::security::system_checker::SystemChecker::check_firewall() == crate::models::SecurityCheckState::Safe {
            let _ = conn.execute(
                "UPDATE security_events SET status = 'Resolved' WHERE status != 'Resolved' AND (title LIKE '%Firewall%' OR description LIKE '%firewall%')",
                [],
            );
        }

        Ok(())
    }


    pub fn save_scan_result(&self, scan: &ScanResult) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let payload = serde_json::json!({
            "findings": scan.findings,
            "malware": scan.malware,
            "network": scan.network,
            "file_integrity": scan.file_integrity,
            "startup": scan.startup,
            "updates": scan.updates,
        });
        let findings_json = serde_json::to_string(&payload).unwrap_or_default();
        let status_str = format!("{:?}", scan.status);

        conn.execute(
            "INSERT OR REPLACE INTO scan_history (id, timestamp, duration_ms, score, status, findings_json, robot_message)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                scan.id,
                scan.timestamp,
                scan.duration_ms,
                scan.score,
                status_str,
                findings_json,
                scan.robot_message
            ],
        )?;

        Ok(())
    }


    pub fn get_scan_history(&self, limit: u32) -> Result<Vec<ScanResult>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, timestamp, duration_ms, score, status, findings_json, robot_message
             FROM scan_history ORDER BY timestamp DESC LIMIT ?1",
        )?;

        let rows = stmt.query_map(params![limit], |row| {
            let id: String = row.get(0)?;
            let timestamp: String = row.get(1)?;
            let duration_ms: u64 = row.get(2)?;
            let score: u32 = row.get(3)?;
            let status_str: String = row.get(4)?;
            let findings_json: String = row.get(5)?;
            let robot_message: String = row.get(6)?;

            let (findings, malware, network, file_integrity, startup, updates) = if let Ok(val) = serde_json::from_str::<serde_json::Value>(&findings_json) {
                if val.is_object() {
                    let f = serde_json::from_value(val.get("findings").cloned().unwrap_or_default()).unwrap_or_default();
                    let m = serde_json::from_value(val.get("malware").cloned().unwrap_or_default()).unwrap_or_default();
                    let n = serde_json::from_value(val.get("network").cloned().unwrap_or_default()).unwrap_or_default();
                    let fi = serde_json::from_value(val.get("file_integrity").cloned().unwrap_or_default()).unwrap_or_default();
                    let s = serde_json::from_value(val.get("startup").cloned().unwrap_or_default()).unwrap_or_default();
                    let u = serde_json::from_value(val.get("updates").cloned().unwrap_or_default()).unwrap_or_default();
                    (f, m, n, fi, s, u)
                } else if val.is_array() {
                    let f = serde_json::from_value(val).unwrap_or_default();
                    (f, Default::default(), Default::default(), Default::default(), Default::default(), Default::default())
                } else {
                    (Vec::new(), Default::default(), Default::default(), Default::default(), Default::default(), Default::default())
                }
            } else {
                (Vec::new(), Default::default(), Default::default(), Default::default(), Default::default(), Default::default())
            };

            let status = match status_str.as_str() {
                "Safe" => crate::models::SecurityOverallState::Safe,
                "Warning" => crate::models::SecurityOverallState::Warning,
                "Critical" => crate::models::SecurityOverallState::Critical,
                _ => crate::models::SecurityOverallState::AttentionRequired,
            };

            Ok(ScanResult {
                id,
                timestamp,
                duration_ms,
                score,
                status,
                checks_completed: 5,
                total_checks: 5,
                findings,
                robot_message,
                malware,
                network,
                file_integrity,
                startup,
                updates,
            })
        })?;

        let mut results = Vec::new();
        for r in rows {
            if let Ok(item) = r {
                results.push(item);
            }
        }
        Ok(results)
    }

    pub fn save_security_event(&self, event: &SecurityEvent) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        let sev_str = match event.severity {
            EventSeverity::Critical => "critical",
            EventSeverity::High => "high",
            EventSeverity::Medium => "medium",
            EventSeverity::Low => "low",
            EventSeverity::Informational => "informational",
        };

        conn.execute(
            "INSERT OR REPLACE INTO security_events
             (id, timestamp, category, severity, title, description, simple_explanation, evidence, confidence, data_source, recommendation, status)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            params![
                event.id,
                event.timestamp,
                event.category,
                sev_str,
                event.title,
                event.description,
                event.simple_explanation,
                event.evidence,
                event.confidence,
                event.data_source,
                event.recommendation,
                event.status,
            ],
        )?;

        Ok(())
    }


    pub fn resolve_events_matching(&self, pattern: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE security_events SET status = 'Resolved' WHERE status != 'Resolved' AND (title LIKE ?1 OR category LIKE ?1 OR description LIKE ?1)",
            params![format!("%{}%", pattern)],
        )?;
        Ok(())
    }


    pub fn get_security_events(&self, limit: u32, category: Option<String>, severity: Option<String>) -> Result<Vec<SecurityEvent>> {
        let conn = self.conn.lock().unwrap();
        let mut query = "SELECT id, timestamp, category, severity, title, description, simple_explanation, evidence, confidence, data_source, recommendation, status FROM security_events WHERE 1=1".to_string();

        if category.is_some() {
            query.push_str(" AND category = :cat");
        }
        if severity.is_some() {
            query.push_str(" AND severity = :sev");
        }
        query.push_str(" ORDER BY timestamp DESC LIMIT :lim");

        let mut stmt = conn.prepare(&query)?;
        let mut params_vec: Vec<(&str, &dyn rusqlite::ToSql)> = vec![(":lim", &limit)];
        
        let cat_ref = category.as_ref();
        if let Some(c) = cat_ref {
            params_vec.push((":cat", c));
        }
        let sev_ref = severity.as_ref();
        if let Some(s) = sev_ref {
            params_vec.push((":sev", s));
        }

        let rows = stmt.query_map(&params_vec[..], |row| {
            let id: String = row.get(0)?;
            let timestamp: String = row.get(1)?;
            let cat: String = row.get(2)?;
            let sev_str: String = row.get(3)?;
            let title: String = row.get(4)?;
            let desc: String = row.get(5)?;
            let simple: String = row.get(6)?;
            let evidence: String = row.get(7)?;
            let conf: String = row.get(8)?;
            let src: String = row.get(9)?;
            let rec: String = row.get(10)?;
            let status: String = row.get(11)?;

            let sev = match sev_str.as_str() {
                "critical" => EventSeverity::Critical,
                "high" => EventSeverity::High,
                "medium" => EventSeverity::Medium,
                "low" => EventSeverity::Low,
                _ => EventSeverity::Informational,
            };

            Ok(SecurityEvent {
                id,
                timestamp,
                category: cat,
                severity: sev,
                title,
                description: desc,
                simple_explanation: simple,
                evidence,
                confidence: conf,
                data_source: src,
                recommendation: rec,
                status,
            })
        })?;

        let mut events = Vec::new();
        for r in rows {
            if let Ok(ev) = r {
                events.push(ev);
            }
        }
        Ok(events)
    }

    pub fn get_email_config(&self) -> Result<EmailConfig> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT api_key, recipient_email, sender_email, instant_alerts_enabled, weekly_report_enabled, report_day, report_time FROM email_config WHERE id = 1",
        )?;

        let config = stmt.query_row([], |row| {
            let api_key: String = row.get(0)?;
            let recipient_email: String = row.get(1)?;
            let sender_email: String = row.get(2)?;
            let instant: i32 = row.get(3)?;
            let weekly: i32 = row.get(4)?;
            let report_day: String = row.get(5)?;
            let report_time: String = row.get(6)?;

            Ok(EmailConfig {
                api_key,
                recipient_email,
                sender_email,
                instant_alerts_enabled: instant == 1,
                weekly_report_enabled: weekly == 1,
                report_day,
                report_time,
            })
        })?;

        Ok(config)
    }

    pub fn save_email_config(&self, config: &EmailConfig) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE email_config SET api_key = ?1, recipient_email = ?2, sender_email = ?3,
             instant_alerts_enabled = ?4, weekly_report_enabled = ?5, report_day = ?6, report_time = ?7
             WHERE id = 1",
            params![
                config.api_key,
                config.recipient_email,
                config.sender_email,
                if config.instant_alerts_enabled { 1 } else { 0 },
                if config.weekly_report_enabled { 1 } else { 0 },
                config.report_day,
                config.report_time,
            ],
        )?;
        Ok(())
    }

    pub fn get_email_logs(&self, limit: u32) -> Result<Vec<EmailLogEntry>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, subject, recipient, report_type, sent_at, status, delivery_info
             FROM email_logs ORDER BY sent_at DESC LIMIT ?1"
        )?;

        let entries = stmt.query_map(params![limit], |row| {
            Ok(EmailLogEntry {
                id: row.get(0)?,
                subject: row.get(1)?,
                recipient: row.get(2)?,
                report_type: row.get(3)?,
                sent_at: row.get(4)?,
                status: row.get(5)?,
                delivery_info: row.get(6)?,
            })
        })?.filter_map(|r| r.ok()).collect();

        Ok(entries)
    }

    pub fn save_email_log(&self, entry: &EmailLogEntry) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT OR REPLACE INTO email_logs (id, subject, recipient, report_type, sent_at, status, delivery_info)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                entry.id,
                entry.subject,
                entry.recipient,
                entry.report_type,
                entry.sent_at,
                entry.status,
                entry.delivery_info,
            ],
        )?;
        Ok(())
    }



    pub fn get_file_integrity_records(&self) -> Result<Vec<FileIntegrityItem>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT path, baseline_hash, current_hash, last_checked, is_intact, details FROM file_integrity_baseline ORDER BY path ASC",
        )?;

        let rows = stmt.query_map([], |row| {
            let path: String = row.get(0)?;
            let baseline_hash: String = row.get(1)?;
            let current_hash: String = row.get(2)?;
            let last_checked: String = row.get(3)?;
            let intact: i32 = row.get(4)?;
            let details: String = row.get(5)?;

            Ok(FileIntegrityItem {
                path,
                baseline_hash,
                current_hash,
                last_checked,
                is_intact: intact == 1,
                details,
            })
        })?;

        let mut list = Vec::new();
        for r in rows {
            if let Ok(item) = r {
                list.push(item);
            }
        }
        Ok(list)
    }

    pub fn add_or_update_file_integrity(&self, item: &FileIntegrityItem) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT OR REPLACE INTO file_integrity_baseline (path, baseline_hash, current_hash, last_checked, is_intact, details)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                item.path,
                item.baseline_hash,
                item.current_hash,
                item.last_checked,
                if item.is_intact { 1 } else { 0 },
                item.details,
            ],
        )?;
        Ok(())
    }


    pub fn get_setting(&self, key: &str) -> Result<Option<String>> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT value FROM settings WHERE key = ?1")?;
        let mut rows = stmt.query(params![key])?;
        if let Some(row) = rows.next()? {
            let val: String = row.get(0)?;
            Ok(Some(val))
        } else {
            Ok(None)
        }
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2)",
            params![key, value],
        )?;
        Ok(())
    }


    pub fn clear_history(&self) -> Result<()> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM scan_history", [])?;
        conn.execute("DELETE FROM security_events", [])?;
        Ok(())
    }

}
