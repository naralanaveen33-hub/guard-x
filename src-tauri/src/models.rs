use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SystemStatus {
    pub os_name: String,
    pub os_version: String,
    pub architecture: String,
    pub hostname: String,
    pub uptime_seconds: u64,
    pub firewall_status: SecurityCheckState,
    pub filevault_status: SecurityCheckState,
    pub gatekeeper_status: SecurityCheckState,
    pub sip_status: SecurityCheckState,
    pub auto_update_status: SecurityCheckState,
    pub overall_score: u32,
    pub overall_state: SecurityOverallState,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SecurityCheckState {
    Safe,
    Warning,
    AttentionRequired,
    PermissionRequired,
    NotAvailable,
    Unknown,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum SecurityOverallState {
    Safe,
    Warning,
    AttentionRequired,
    Critical,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecurityEvent {
    pub id: String,
    pub timestamp: String,
    pub category: String,
    pub severity: EventSeverity,
    pub title: String,
    pub description: String,
    pub simple_explanation: String,
    pub evidence: String,
    pub confidence: String,
    pub data_source: String,
    pub recommendation: String,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum EventSeverity {
    Critical,
    High,
    Medium,
    Low,
    Informational,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecurityCardData {
    pub id: String,
    pub title: String,
    pub status: SecurityCheckState,
    pub summary: String,
    pub explanation: String,
    pub technical_detail: String,
    pub items_checked: u32,
    pub items_flagged: u32,
}

impl Default for SecurityCardData {
    fn default() -> Self {
        SecurityCardData {
            id: String::new(),
            title: String::new(),
            status: SecurityCheckState::Safe,
            summary: String::new(),
            explanation: String::new(),
            technical_detail: String::new(),
            items_checked: 0,
            items_flagged: 0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StartupItemInfo {
    pub name: String,
    pub label: String,
    pub path: String,
    pub target_executable: String,
    pub exists: bool,
    pub is_signed: bool,
    pub authority: String,
    pub is_suspicious: bool,
    pub location_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanResult {
    pub id: String,
    pub timestamp: String,
    pub duration_ms: u64,
    pub score: u32,
    pub status: SecurityOverallState,
    pub checks_completed: u32,
    pub total_checks: u32,
    pub findings: Vec<ScanFinding>,
    pub robot_message: String,
    #[serde(default)]
    pub malware: SecurityCardData,
    #[serde(default)]
    pub network: SecurityCardData,
    #[serde(default)]
    pub file_integrity: SecurityCardData,
    #[serde(default)]
    pub startup: SecurityCardData,
    #[serde(default)]
    pub updates: SecurityCardData,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanFinding {
    pub step: u32,
    pub category: String,
    pub title: String,
    pub state: SecurityCheckState,
    pub technical_detail: String,
    pub friendly_explanation: String,
    pub recommendation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppInfo {
    pub name: String,
    pub bundle_id: String,
    pub path: String,
    pub version: String,
    pub is_signed: bool,
    pub authority: String,
    pub architecture: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProcessInfo {
    pub pid: u32,
    pub name: String,
    pub exe_path: String,
    pub cpu_usage: f32,
    pub memory_mb: u64,
    pub is_suspicious: bool,
    pub notes: String,
    pub architecture: String,
    pub execution_zone: String,
    pub observation: String,
    pub evidence: String,
    pub confidence: String,
    pub severity: String,
    pub explanation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NetworkConnection {
    pub port: u16,
    pub protocol: String,
    pub proto: String,
    pub local_address: String,
    pub local_port: u16,
    pub remote_address: String,
    pub remote_port: u16,
    pub state: String,
    pub process_name: String,
    pub pid: Option<u32>,
    pub executable_path: String,
    pub binding: String,
    pub ip_version: String,
    pub is_wildcard: bool,
    pub risk_level: String,
    pub is_listening: bool,
    pub is_suspicious: bool,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PrivacyItem {
    pub name: String,
    pub description: String,
    pub status: SecurityCheckState,
    pub details: String,
    pub user_guidance: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileIntegrityItem {
    pub path: String,
    pub baseline_hash: String,
    pub current_hash: String,
    pub last_checked: String,
    pub is_intact: bool,
    pub details: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmailConfig {
    pub api_key: String,
    pub recipient_email: String,
    pub sender_email: String,
    pub instant_alerts_enabled: bool,
    pub weekly_report_enabled: bool,
    pub report_day: String,
    pub report_time: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ClamAvStatus {
    pub is_installed: bool,
    pub version: String,
    pub database_date: String,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmailLogEntry {
    pub id: String,
    pub subject: String,
    pub recipient: String,
    pub report_type: String,
    pub sent_at: String,
    pub status: String,
    pub delivery_info: String,
}
