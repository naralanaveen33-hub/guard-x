export type SecurityCheckState =
  | 'SAFE'
  | 'WARNING'
  | 'ATTENTION_REQUIRED'
  | 'PERMISSION_REQUIRED'
  | 'NOT_AVAILABLE'
  | 'UNKNOWN';

export type SecurityOverallState =
  | 'SAFE'
  | 'WARNING'
  | 'ATTENTION_REQUIRED'
  | 'CRITICAL';

export type EventSeverity =
  | 'critical'
  | 'high'
  | 'medium'
  | 'low'
  | 'informational';

export interface SystemStatus {
  os_name: string;
  os_version: string;
  architecture: string;
  hostname: string;
  uptime_seconds: number;
  firewall_status: SecurityCheckState;
  filevault_status: SecurityCheckState;
  gatekeeper_status: SecurityCheckState;
  sip_status: SecurityCheckState;
  auto_update_status: SecurityCheckState;
  overall_score: number;
  overall_state: SecurityOverallState;
  timestamp: string;
}

export interface ScanFinding {
  step: number;
  category: string;
  title: string;
  state: SecurityCheckState;
  technical_detail: string;
  friendly_explanation: string;
  recommendation: string;
}

export interface SecurityCardData {
  id: string;
  title: string;
  status: SecurityCheckState;
  summary: string;
  explanation: string;
  technical_detail: string;
  items_checked: number;
  items_flagged: number;
}

export interface StartupItemInfo {
  name: string;
  label: string;
  path: string;
  target_executable: string;
  exists: boolean;
  is_signed: boolean;
  authority: string;
  is_suspicious: boolean;
  location_type: string;
}

export interface ScanResult {
  id: string;
  timestamp: string;
  duration_ms: number;
  score: number;
  status: SecurityOverallState;
  checks_completed: number;
  total_checks: number;
  findings: ScanFinding[];
  robot_message: string;
  malware?: SecurityCardData;
  network?: SecurityCardData;
  file_integrity?: SecurityCardData;
  startup?: SecurityCardData;
  updates?: SecurityCardData;
}

export interface SecurityEvent {
  id: string;
  timestamp: string;
  category: string;
  severity: EventSeverity;
  title: string;
  description: string;
  simple_explanation: string;
  evidence: string;
  confidence: string;
  data_source: string;
  recommendation: string;
  status: string;
}

export interface AppInfo {
  name: string;
  bundle_id: string;
  path: string;
  version: string;
  is_signed: boolean;
  authority: string;
  architecture: string;
}

export interface ProcessInfo {
  pid: number;
  name: string;
  exe_path: string;
  cpu_usage: number;
  memory_mb: number;
  is_suspicious: boolean;
  notes: string;
  architecture: string;
  execution_zone: string;
  observation: string;
  evidence: string;
  confidence: string;
  severity: string;
  explanation: string;
}

export interface NetworkConnection {
  port: number;
  protocol: string;
  proto: string;
  local_address: string;
  local_port: number;
  remote_address: string;
  remote_port: number;
  state: string;
  process_name: string;
  pid?: number;
  executable_path: string;
  binding: string;
  ip_version: string;
  is_wildcard: boolean;
  risk_level: string;
  is_listening: boolean;
  is_suspicious: boolean;
  note: string;
}

export interface PrivacyItem {
  name: string;
  description: string;
  status: SecurityCheckState;
  details: string;
  user_guidance: string;
}

export interface FileIntegrityItem {
  path: string;
  baseline_hash: string;
  current_hash: string;
  last_checked: string;
  is_intact: boolean;
  details: string;
}

export interface EmailConfig {
  api_key: string;
  recipient_email: string;
  sender_email: string;
  instant_alerts_enabled: boolean;
  weekly_report_enabled: boolean;
  report_day: string;
  report_time: string;
}

export interface ClamAvStatus {
  is_installed: boolean;
  version: string;
  database_date: string;
  description: string;
}

export interface AiChatResponse {
  reply: string;
  confidence: string;
  is_offline_engine: boolean;
}

export type ReportType =
  | 'Security Overview'
  | 'Full Security Audit'
  | 'Network Security Report'
  | 'System Protection Report';

export interface EmailLogEntry {
  id: string;
  subject: string;
  recipient: string;
  report_type: string;
  sent_at: string;
  status: 'SENT' | 'FAILED' | 'PENDING';
  delivery_info: string;
}
