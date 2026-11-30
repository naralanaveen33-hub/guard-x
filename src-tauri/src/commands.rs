use std::sync::Arc;
use tauri::State;
use crate::ai::guardian_ai::{AiChatRequest, AiChatResponse, GuardianAi};
use crate::db::Database;
use crate::email::resend::ResendClient;
use crate::models::{
    AppInfo, ClamAvStatus, EmailConfig, EmailLogEntry, FileIntegrityItem, NetworkConnection, PrivacyItem,
    ProcessInfo, ScanResult, SecurityEvent, SystemStatus,
};
use crate::security::app_monitor::AppMonitor;
use crate::security::clamav::ClamAvScanner;
use crate::security::file_integrity::FileIntegrityChecker;
use crate::security::network_monitor::NetworkMonitor;
use crate::security::privacy_monitor::PrivacyMonitor;
use crate::security::scanner::SecurityScanner;
use crate::security::system_checker::SystemChecker;

pub struct AppState {
    pub db: Arc<Database>,
}

#[tauri::command]
pub fn get_system_status(state: State<AppState>) -> Result<SystemStatus, String> {
    let status = SystemChecker::get_system_status();
    if status.firewall_status == crate::models::SecurityCheckState::Safe {
        let _ = state.db.resolve_events_matching("Firewall");
    }
    Ok(status)
}

#[tauri::command]
pub fn run_full_scan(state: State<AppState>) -> Result<ScanResult, String> {
    let (scan_result, events) = SecurityScanner::execute_full_scan_with_db(Some(&state.db));

    // Persist scan to SQLite
    state.db.save_scan_result(&scan_result).map_err(|e| e.to_string())?;

    // If network protection is Safe, auto-resolve any prior firewall alert
    if scan_result.network.status == crate::models::SecurityCheckState::Safe {
        let _ = state.db.resolve_events_matching("Firewall");
    }

    // Persist any generated events
    for ev in events {
        let _ = state.db.save_security_event(&ev);
    }

    Ok(scan_result)
}

#[tauri::command]
pub fn get_scan_history(state: State<AppState>, limit: Option<u32>) -> Result<Vec<ScanResult>, String> {
    state.db.get_scan_history(limit.unwrap_or(20)).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_security_events(
    state: State<AppState>,
    limit: Option<u32>,
    category: Option<String>,
    severity: Option<String>,
) -> Result<Vec<SecurityEvent>, String> {
    state
        .db
        .get_security_events(limit.unwrap_or(50), category, severity)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_installed_applications() -> Result<Vec<AppInfo>, String> {
    Ok(AppMonitor::get_installed_applications())
}

#[tauri::command]
pub fn get_running_processes() -> Result<Vec<ProcessInfo>, String> {
    Ok(AppMonitor::get_running_processes())
}

#[tauri::command]
pub fn get_network_connections() -> Result<Vec<NetworkConnection>, String> {
    Ok(NetworkMonitor::get_network_connections())
}

#[tauri::command]
pub fn get_privacy_status() -> Result<Vec<PrivacyItem>, String> {
    Ok(PrivacyMonitor::get_privacy_items())
}

#[tauri::command]
pub fn get_startup_items() -> Result<Vec<crate::models::StartupItemInfo>, String> {
    Ok(crate::security::startup_monitor::StartupMonitor::get_startup_items())
}

#[tauri::command]
pub fn get_file_integrity_records(state: State<AppState>) -> Result<Vec<FileIntegrityItem>, String> {
    state.db.get_file_integrity_records().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn check_file_integrity(state: State<AppState>) -> Result<Vec<FileIntegrityItem>, String> {
    let records = state.db.get_file_integrity_records().map_err(|e| e.to_string())?;
    let mut updated_list = Vec::new();

    for item in records {
        let checked = FileIntegrityChecker::verify_target(&item);
        let _ = state.db.add_or_update_file_integrity(&checked);
        updated_list.push(checked);
    }

    Ok(updated_list)
}

#[tauri::command]
pub fn add_file_integrity_target(state: State<AppState>, path: String) -> Result<FileIntegrityItem, String> {
    FileIntegrityChecker::validate_target_path(&path)?;

    let canonical = std::fs::canonicalize(&path)
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|_| path.clone());

    let hash = FileIntegrityChecker::compute_sha256(&canonical)
        .ok_or_else(|| "Could not read file to compute hash.".to_string())?;

    let now = chrono::Utc::now().to_rfc3339();
    let item = FileIntegrityItem {
        path: canonical,
        baseline_hash: hash.clone(),
        current_hash: hash,
        last_checked: now,
        is_intact: true,
        details: "User added file baseline registered.".to_string(),
    };

    state.db.add_or_update_file_integrity(&item).map_err(|e| e.to_string())?;
    Ok(item)
}

#[tauri::command]
pub fn get_clamav_status() -> Result<ClamAvStatus, String> {
    Ok(ClamAvScanner::get_status())
}

#[tauri::command]
pub fn scan_path_clamav(path: String) -> Result<(bool, String), String> {
    Ok(ClamAvScanner::scan_path(&path))
}

#[tauri::command]
pub fn explain_security_finding(title: String, technical_detail: String) -> Result<String, String> {
    Ok(GuardianAi::explain_technical_finding(&title, &technical_detail))
}

#[tauri::command]
pub async fn ask_guardian_ai(req: AiChatRequest) -> Result<AiChatResponse, String> {
    Ok(GuardianAi::ask(&req).await)
}

const KEYCHAIN_SERVICE: &str = "com.guardian.security";
const KEYCHAIN_ACCOUNT: &str = "resend_api_key";

pub fn mask_api_key(key: &str) -> String {
    let trimmed = key.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() <= 8 {
        return "••••••••".to_string();
    }
    let prefix: String = chars[..3].iter().collect();
    let suffix: String = chars[chars.len() - 4..].iter().collect();
    format!("{}••••{}", prefix, suffix)
}

#[cfg(target_os = "macos")]
fn save_api_key_to_keychain(api_key: &str) -> Result<(), String> {
    let trimmed = api_key.trim();
    if trimmed.is_empty() {
        let _ = std::process::Command::new("/usr/bin/security")
            .args(["delete-generic-password", "-a", KEYCHAIN_ACCOUNT, "-s", KEYCHAIN_SERVICE])
            .output();
        return Ok(());
    }
    // Use interactive stdin mode (`security -i`) so the secret never appears in `ps` process arguments
    use std::io::Write;
    let mut child = std::process::Command::new("/usr/bin/security")
        .arg("-i")
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to launch macOS security tool: {}", e))?;

    if let Some(mut stdin) = child.stdin.take() {
        let escaped = trimmed.replace('\\', "\\\\").replace('"', "\\\"");
        let cmd = format!(
            "add-generic-password -U -a \"{}\" -s \"{}\" -w \"{}\"\n",
            KEYCHAIN_ACCOUNT, KEYCHAIN_SERVICE, escaped
        );
        stdin
            .write_all(cmd.as_bytes())
            .map_err(|e| format!("Failed to write Keychain command: {}", e))?;
    }

    let output = child.wait_with_output().map_err(|e| e.to_string())?;
    if output.status.success() {
        Ok(())
    } else {
        Err(format!(
            "Keychain storage failed: {}",
            String::from_utf8_lossy(&output.stderr).trim()
        ))
    }
}

#[cfg(not(target_os = "macos"))]
fn save_api_key_to_keychain(_api_key: &str) -> Result<(), String> {
    Ok(())
}

#[cfg(target_os = "macos")]
fn load_api_key_from_keychain() -> Option<String> {
    let out = std::process::Command::new("/usr/bin/security")
        .args(["find-generic-password", "-a", KEYCHAIN_ACCOUNT, "-s", KEYCHAIN_SERVICE, "-w"])
        .output()
        .ok()?;
    if out.status.success() {
        let val = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if !val.is_empty() {
            return Some(val);
        }
    }
    None
}

#[cfg(not(target_os = "macos"))]
fn load_api_key_from_keychain() -> Option<String> {
    None
}

fn load_hydrated_email_config(db: &Database) -> Result<EmailConfig, String> {
    let mut config = db.get_email_config().map_err(|e| e.to_string())?;
    if !config.api_key.trim().is_empty() {
        // Migrate legacy plaintext SQLite key into macOS Keychain and scrub SQLite
        let legacy = config.api_key.clone();
        if save_api_key_to_keychain(&legacy).is_ok() {
            let mut scrubbed = config.clone();
            scrubbed.api_key = String::new();
            let _ = db.save_email_config(&scrubbed);
        }
        config.api_key = legacy;
    } else if let Some(kc_key) = load_api_key_from_keychain() {
        config.api_key = kc_key;
    }
    Ok(config)
}

#[tauri::command]
pub fn get_email_config(state: State<AppState>) -> Result<EmailConfig, String> {
    let mut config = load_hydrated_email_config(&state.db)?;
    config.api_key = mask_api_key(&config.api_key);
    Ok(config)
}

#[tauri::command]
pub fn save_email_config(state: State<AppState>, mut config: EmailConfig) -> Result<(), String> {
    if !config.api_key.contains("••••") {
        save_api_key_to_keychain(&config.api_key)?;
    }
    // Never store plaintext API keys in SQLite
    config.api_key = String::new();
    state.db.save_email_config(&config).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn send_test_email(state: State<'_, AppState>) -> Result<String, String> {
    let config = load_hydrated_email_config(&state.db)?;
    ResendClient::send_test_email(&config).await
}

#[tauri::command]
pub async fn send_security_alert_email(state: State<'_, AppState>, event_id: String) -> Result<String, String> {
    let config = load_hydrated_email_config(&state.db)?;
    let events = state.db.get_security_events(100, None, None).map_err(|e| e.to_string())?;
    let event = events.into_iter().find(|e| e.id == event_id)
        .ok_or_else(|| "Security event not found.".to_string())?;

    let host = sysinfo::System::host_name().unwrap_or_else(|| "My Mac".to_string());
    ResendClient::send_alert_email(&config, &event, &host).await
}

#[tauri::command]
pub async fn send_weekly_report_email(state: State<'_, AppState>) -> Result<String, String> {
    let config = load_hydrated_email_config(&state.db)?;
    let history = state.db.get_scan_history(1).map_err(|e| e.to_string())?;
    let latest_scan = history.into_iter().next()
        .ok_or_else(|| "No scan history available to compile weekly report.".to_string())?;

    let host = sysinfo::System::host_name().unwrap_or_else(|| "My Mac".to_string());
    ResendClient::send_weekly_report(&config, &latest_scan, &host).await
}

#[tauri::command]
pub async fn send_security_report(
    state: State<'_, AppState>,
    recipient: String,
    subject: String,
    html: String,
    pdf_base64: Option<String>,
) -> Result<String, String> {
    let config = load_hydrated_email_config(&state.db)?;
    ResendClient::send_custom_report(&config, &recipient, &subject, &html, pdf_base64).await
}

#[tauri::command]
pub fn get_email_history(state: State<AppState>, limit: Option<u32>) -> Result<Vec<EmailLogEntry>, String> {
    state.db.get_email_logs(limit.unwrap_or(50)).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_email_history_entry(state: State<AppState>, entry: EmailLogEntry) -> Result<(), String> {
    state.db.save_email_log(&entry).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_setting(state: State<AppState>, key: String) -> Result<Option<String>, String> {
    state.db.get_setting(&key).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_setting(state: State<AppState>, key: String, value: String) -> Result<(), String> {
    state.db.set_setting(&key, &value).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_launch_at_startup(state: State<AppState>, enabled: bool) -> Result<bool, String> {
    state
        .db
        .set_setting("start_at_login", if enabled { "true" } else { "false" })
        .map_err(|e| e.to_string())?;
    state
        .db
        .set_setting(
            "floating_companion_launch_at_startup",
            if enabled { "true" } else { "false" },
        )
        .map_err(|e| e.to_string())?;

    #[cfg(target_os = "macos")]
    {
        let home = std::env::var("HOME").map_err(|_| "HOME directory unavailable".to_string())?;
        let agents_dir = std::path::PathBuf::from(&home).join("Library/LaunchAgents");
        let plist_path = agents_dir.join("com.guardian.security.plist");

        if enabled {
            std::fs::create_dir_all(&agents_dir).map_err(|e| e.to_string())?;
            let exe_path = std::env::current_exe().map_err(|e| e.to_string())?;
            let exe_str = exe_path.to_string_lossy();
            let escaped_exe = crate::email::resend::ResendClient::escape_html(&exe_str);
            let plist_content = format!(
                r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.guardian.security</string>
  <key>ProgramArguments</key>
  <array>
    <string>{}</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
</dict>
</plist>
"#,
                escaped_exe
            );
            std::fs::write(&plist_path, plist_content).map_err(|e| e.to_string())?;
        } else if plist_path.exists() {
            std::fs::remove_file(&plist_path).map_err(|e| e.to_string())?;
        }
    }

    Ok(enabled)
}

#[tauri::command]
pub fn clear_security_history(state: State<AppState>) -> Result<(), String> {
    state.db.clear_history().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn export_all_data(state: State<AppState>) -> Result<String, String> {
    let scans = state.db.get_scan_history(100).map_err(|e| e.to_string())?;
    let events = state.db.get_security_events(100, None, None).map_err(|e| e.to_string())?;
    let integrity = state.db.get_file_integrity_records().map_err(|e| e.to_string())?;
    let email_config = state.db.get_email_config().map_err(|e| e.to_string())?;

    let export = serde_json::json!({
        "app": "GUARDIAN",
        "exported_at": chrono::Utc::now().to_rfc3339(),
        "scan_history": scans,
        "security_events": events,
        "file_integrity": integrity,
        "email_settings": {
            "recipient_email": email_config.recipient_email,
            "instant_alerts_enabled": email_config.instant_alerts_enabled,
            "weekly_report_enabled": email_config.weekly_report_enabled
        }
    });

    Ok(serde_json::to_string_pretty(&export).unwrap_or_default())
}

pub fn restore_main_window(app: &tauri::AppHandle) -> Result<(), String> {
    use tauri::Manager;
    #[cfg(target_os = "macos")]
    {
        let _ = app.show();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.unminimize();
        let _ = main_win.show();
        let _ = main_win.set_focus();
        Ok(())
    } else {
        tauri::WebviewWindowBuilder::new(
            app,
            "main",
            tauri::WebviewUrl::App("index.html".into()),
        )
        .title("GUARDIAN - Your Personal AI Cybersecurity Companion")
        .inner_size(1360.0, 900.0)
        .min_inner_size(1080.0, 720.0)
        .resizable(true)
        .center()
        .theme(Some(tauri::Theme::Dark))
        .build()
        .map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[tauri::command]
pub fn open_dashboard_window(app: tauri::AppHandle) -> Result<(), String> {
    restore_main_window(&app)
}

#[tauri::command]
pub fn toggle_companion_window(app: tauri::AppHandle, show: bool) -> Result<(), String> {
    use tauri::Manager;
    if let Some(comp_win) = app.get_webview_window("guardian-companion") {
        if show {
            let _ = comp_win.show();
            let _ = comp_win.set_always_on_top(true);
        } else {
            let _ = comp_win.hide();
        }
        Ok(())
    } else {
        Err("Companion window not found".to_string())
    }
}

/// Pure calculation: Clamps target coordinates to a monitor's work area
pub fn clamp_coordinates_to_monitor_rect(
    target_x: f64,
    target_y: f64,
    mon_x: f64,
    mon_y: f64,
    mon_w: f64,
    mon_h: f64,
    comp_w: f64,
    comp_h: f64,
    menu_bar_h: f64,
    dock_margin: f64,
) -> (f64, f64) {
    let min_x = mon_x + 16.0;
    let max_x = (mon_x + mon_w - comp_w - 16.0).max(min_x);
    let min_y = mon_y + menu_bar_h;
    let max_y = (mon_y + mon_h - comp_h - dock_margin).max(min_y);

    let clamped_x = target_x.clamp(min_x, max_x);
    let clamped_y = target_y.clamp(min_y, max_y);
    (clamped_x, clamped_y)
}

/// Pure calculation: Anchors a window resize so expanding near the bottom/right
/// of the screen grows upward/leftward instead of falling behind the Dock.
pub fn compute_anchored_resize_position(
    cur_x: f64,
    cur_y: f64,
    old_w: f64,
    old_h: f64,
    new_w: f64,
    new_h: f64,
    mon_x: f64,
    mon_y: f64,
    mon_w: f64,
    mon_h: f64,
    menu_bar_h: f64,
    dock_margin: f64,
) -> (f64, f64) {
    let center_x = cur_x + old_w / 2.0;
    let center_y = cur_y + old_h / 2.0;
    let anchor_right = center_x > (mon_x + mon_w / 2.0);
    let anchor_bottom = center_y > (mon_y + mon_h * 0.45);

    let target_x = if anchor_right { cur_x + old_w - new_w } else { cur_x };
    let target_y = if anchor_bottom { cur_y + old_h - new_h } else { cur_y };

    clamp_coordinates_to_monitor_rect(
        target_x,
        target_y,
        mon_x,
        mon_y,
        mon_w,
        mon_h,
        new_w,
        new_h,
        menu_bar_h,
        dock_margin,
    )
}

/// Clamps logical coordinates using explicit window dimensions.
pub fn clamp_window_to_monitors_with_size(
    comp_win: &tauri::WebviewWindow,
    target_x: f64,
    target_y: f64,
    comp_w: f64,
    comp_h: f64,
) -> (f64, f64) {
    let monitors = comp_win.available_monitors().unwrap_or_default();
    let current_mon = comp_win.current_monitor().ok().flatten();
    let primary = comp_win.primary_monitor().ok().flatten();

    let matched_monitor = monitors.iter().find(|m| {
        let sf = m.scale_factor();
        let mx = m.position().x as f64 / sf;
        let my = m.position().y as f64 / sf;
        let mw = m.size().width as f64 / sf;
        let mh = m.size().height as f64 / sf;
        target_x >= mx && target_x < (mx + mw) && target_y >= my && target_y < (my + mh)
    }).or(current_mon.as_ref())
      .or(primary.as_ref());

    if let Some(mon) = matched_monitor {
        let sf = mon.scale_factor();
        let mx = mon.position().x as f64 / sf;
        let my = mon.position().y as f64 / sf;
        let mw = mon.size().width as f64 / sf;
        let mh = mon.size().height as f64 / sf;

        clamp_coordinates_to_monitor_rect(
            target_x,
            target_y,
            mx,
            my,
            mw,
            mh,
            comp_w,
            comp_h,
            28.0,
            84.0,
        )
    } else {
        (target_x.max(16.0), target_y.max(28.0))
    }
}

/// Clamps logical coordinates to remain inside available display boundaries,
/// accounting for macOS menu bar (top offset >= 28px) and Dock/taskbar (bottom margin).
/// If coordinates fall outside all monitors (e.g. secondary monitor disconnected),
/// falls back safely to the primary monitor.
pub fn clamp_window_to_monitors(
    comp_win: &tauri::WebviewWindow,
    target_x: f64,
    target_y: f64,
) -> (f64, f64) {
    let sf = comp_win
        .current_monitor()
        .ok()
        .flatten()
        .map(|m| m.scale_factor())
        .unwrap_or(1.0);
    let (comp_w, comp_h) = comp_win
        .outer_size()
        .map(|s| (s.width as f64 / sf, s.height as f64 / sf))
        .unwrap_or((236.0, 220.0));
    clamp_window_to_monitors_with_size(comp_win, target_x, target_y, comp_w, comp_h)
}

#[tauri::command]
pub fn set_companion_position(app: tauri::AppHandle, x: f64, y: f64) -> Result<(), String> {
    use tauri::Manager;
    if let Some(comp_win) = app.get_webview_window("guardian-companion") {
        let (clamped_x, clamped_y) = clamp_window_to_monitors(&comp_win, x, y);
        let _ = comp_win.set_position(tauri::Position::Logical(tauri::LogicalPosition::new(clamped_x, clamped_y)));
        Ok(())
    } else {
        Err("Companion window not found".to_string())
    }
}

#[tauri::command]
pub fn save_companion_position(
    app: tauri::AppHandle,
    state: State<AppState>,
    x: f64,
    y: f64,
) -> Result<(f64, f64), String> {
    use tauri::Manager;
    if let Some(comp_win) = app.get_webview_window("guardian-companion") {
        let (clamped_x, clamped_y) = clamp_window_to_monitors(&comp_win, x, y);
        let _ = comp_win.set_position(tauri::Position::Logical(tauri::LogicalPosition::new(clamped_x, clamped_y)));
        let _ = state.db.set_setting("floating_companion_x", &clamped_x.to_string());
        let _ = state.db.set_setting("floating_companion_y", &clamped_y.to_string());
        Ok((clamped_x, clamped_y))
    } else {
        Err("Companion window not found".to_string())
    }
}

#[tauri::command]
pub fn set_companion_size(app: tauri::AppHandle, width: f64, height: f64) -> Result<(), String> {
    use tauri::Manager;
    if let Some(comp_win) = app.get_webview_window("guardian-companion") {
        let mon_opt = comp_win
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| comp_win.primary_monitor().ok().flatten());

        let old_pos = comp_win.outer_position().ok();
        let old_size = comp_win.outer_size().ok();

        let _ = comp_win.set_size(tauri::Size::Logical(tauri::LogicalSize::new(width, height)));

        if let (Some(pos), Some(size), Some(mon)) = (old_pos, old_size, mon_opt) {
            let sf = mon.scale_factor();
            let cur_x = pos.x as f64 / sf;
            let cur_y = pos.y as f64 / sf;
            let old_w = size.width as f64 / sf;
            let old_h = size.height as f64 / sf;
            let mx = mon.position().x as f64 / sf;
            let my = mon.position().y as f64 / sf;
            let mw = mon.size().width as f64 / sf;
            let mh = mon.size().height as f64 / sf;

            let (new_x, new_y) = compute_anchored_resize_position(
                cur_x, cur_y, old_w, old_h, width, height, mx, my, mw, mh, 28.0, 84.0,
            );
            let _ = comp_win.set_position(tauri::Position::Logical(tauri::LogicalPosition::new(
                new_x, new_y,
            )));
        }
        Ok(())
    } else {
        Err("Companion window not found".to_string())
    }
}

#[tauri::command]
pub fn set_companion_always_on_top(app: tauri::AppHandle, always_on_top: bool) -> Result<(), String> {
    use tauri::Manager;
    if let Some(comp_win) = app.get_webview_window("guardian-companion") {
        let _ = comp_win.set_always_on_top(always_on_top);
        Ok(())
    } else {
        Err("Companion window not found".to_string())
    }
}

#[tauri::command]
pub fn position_companion_bottom_right(app: tauri::AppHandle, state: State<AppState>) -> Result<(), String> {
    use tauri::Manager;
    if let Some(comp_win) = app.get_webview_window("guardian-companion") {
        let monitor = comp_win
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| comp_win.primary_monitor().ok().flatten());
        if let Some(mon) = monitor {
            let scale_factor = mon.scale_factor();
            let phys_pos = mon.position();
            let phys_size = mon.size();
            let mon_x = phys_pos.x as f64 / scale_factor;
            let mon_y = phys_pos.y as f64 / scale_factor;
            let logical_w = phys_size.width as f64 / scale_factor;
            let logical_h = phys_size.height as f64 / scale_factor;

            let comp_w = 236.0;
            let comp_h = 220.0;

            let target_x = mon_x + logical_w - comp_w - 24.0;
            let target_y = mon_y + logical_h - comp_h - 84.0;

            let (clamped_x, clamped_y) = clamp_window_to_monitors_with_size(&comp_win, target_x, target_y, comp_w, comp_h);

            let _ = comp_win.set_position(tauri::Position::Logical(tauri::LogicalPosition::new(
                clamped_x, clamped_y,
            )));
            let _ = state.db.set_setting("floating_companion_x", &clamped_x.to_string());
            let _ = state.db.set_setting("floating_companion_y", &clamped_y.to_string());
        }
        Ok(())
    } else {
        Err("Companion window not found".to_string())
    }
}

#[tauri::command]
pub fn start_companion_dragging(window: tauri::Window) -> Result<(), String> {
    window.start_dragging().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn quit_application(app: tauri::AppHandle) -> Result<(), String> {
    app.exit(0);
    Ok(())
}

