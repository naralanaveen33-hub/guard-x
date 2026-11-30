use guardian_lib::db::Database;
use guardian_lib::models::{
    EventSeverity, ScanFinding, ScanResult, SecurityCheckState, SecurityEvent, SecurityOverallState,
};
use guardian_lib::security::file_integrity::FileIntegrityChecker;
use guardian_lib::security::network_monitor::NetworkMonitor;
use guardian_lib::security::app_monitor::AppMonitor;
use guardian_lib::ai::guardian_ai::GuardianAi;
use guardian_lib::commands::clamp_coordinates_to_monitor_rect;
use sysinfo::System;
use std::fs;

#[test]
fn test_database_lifecycle_in_memory() {
    let db = Database::new_in_memory().expect("In-memory DB creation must succeed");

    // Test saving and retrieving a scan result
    let scan = ScanResult {
        id: "test-scan-001".to_string(),
        timestamp: "2026-11-04T12:00:00Z".to_string(),
        duration_ms: 120,
        score: 95,
        status: SecurityOverallState::Safe,
        checks_completed: 10,
        total_checks: 10,
        findings: vec![ScanFinding {
            step: 1,
            category: "System Integrity".to_string(),
            title: "System Integrity Protection (SIP)".to_string(),
            state: SecurityCheckState::Safe,
            technical_detail: "Status: Safe".to_string(),
            friendly_explanation: "SIP active".to_string(),
            recommendation: "Keep active".to_string(),
        }],
        robot_message: "Mac is secure!".to_string(),
        malware: Default::default(),
        network: Default::default(),
        file_integrity: Default::default(),
        startup: Default::default(),
        updates: Default::default(),
    };

    db.save_scan_result(&scan).expect("Scan must save");
    let history = db.get_scan_history(5).expect("Scan history query must succeed");
    assert_eq!(history.len(), 1);
    assert_eq!(history[0].id, "test-scan-001");
    assert_eq!(history[0].score, 95);

    // Test saving and retrieving security events
    let event = SecurityEvent {
        id: "ev-test-01".to_string(),
        timestamp: "2026-11-04T12:01:00Z".to_string(),
        category: "Network".to_string(),
        severity: EventSeverity::Medium,
        title: "Test Event".to_string(),
        description: "Test description".to_string(),
        simple_explanation: "Simple explanation".to_string(),
        evidence: "Port 8080".to_string(),
        confidence: "High".to_string(),
        data_source: "lsof".to_string(),
        recommendation: "Review service".to_string(),
        status: "Active".to_string(),
    };

    db.save_security_event(&event).expect("Event must save");
    let events = db.get_security_events(10, None, None).expect("Events query must succeed");
    assert_eq!(events.len(), 1);
    assert_eq!(events[0].title, "Test Event");

    // Test resolving matching events
    db.resolve_events_matching("Test").expect("Resolve must succeed");
    let events_after = db.get_security_events(10, None, None).expect("Events query must succeed");
    assert_eq!(events_after[0].status, "Resolved");
}

#[test]
fn test_file_integrity_sha256() {
    let temp_file = "/tmp/guardian_test_integrity.txt";
    fs::write(temp_file, b"GUARDIAN-INTEGRITY-TEST-PAYLOAD").expect("Must write temp file");

    let hash1 = FileIntegrityChecker::compute_sha256(temp_file).expect("Must compute hash");
    assert!(!hash1.is_empty());

    let hash2 = FileIntegrityChecker::compute_sha256(temp_file).expect("Must compute hash");
    assert_eq!(hash1, hash2);

    let _ = fs::remove_file(temp_file);
}

#[test]
fn test_ai_technical_explainer() {
    let expl = GuardianAi::explain_technical_finding("Firewall is disabled", "State = 0");
    assert!(expl.contains("Firewall"));
    assert!(expl.contains("entrance") || expl.contains("connections"));

    let fv_expl = GuardianAi::explain_technical_finding("FileVault is Off", "fdesetup status returned disabled");
    assert!(fv_expl.contains("FileVault"));
}

#[test]
fn test_network_wildcard_and_ip_detection() {
    // Wildcard addresses
    assert!(NetworkMonitor::is_wildcard("*"));
    assert!(NetworkMonitor::is_wildcard("0.0.0.0"));
    assert!(NetworkMonitor::is_wildcard("::"));
    assert!(NetworkMonitor::is_wildcard("[::]"));

    // Non-wildcard (loopback or specific IP)
    assert!(!NetworkMonitor::is_wildcard("127.0.0.1"));
    assert!(!NetworkMonitor::is_wildcard("::1"));
    assert!(!NetworkMonitor::is_wildcard("192.168.1.100"));

    // IPv4 vs IPv6
    assert_eq!(NetworkMonitor::detect_ip_version("0.0.0.0"), "IPv4");
    assert_eq!(NetworkMonitor::detect_ip_version("127.0.0.1"), "IPv4");
    assert_eq!(NetworkMonitor::detect_ip_version("192.168.1.1"), "IPv4");
    assert_eq!(NetworkMonitor::detect_ip_version("::1"), "IPv6");
    assert_eq!(NetworkMonitor::detect_ip_version("::"), "IPv6");
    assert_eq!(NetworkMonitor::detect_ip_version("[fe80::1]"), "IPv6");
}

#[test]
fn test_missing_process_permissions_fallback() {
    let sys = System::new();
    // Non-existent PID should gracefully fall back to UNKNOWN
    let (name, path) = NetworkMonitor::resolve_process_and_path(&sys, Some(99999999), "");
    assert_eq!(name, "UNKNOWN");
    assert_eq!(path, "UNKNOWN");

    // When PID is None and fallback is empty
    let (name_none, path_none) = NetworkMonitor::resolve_process_and_path(&sys, None, "");
    assert_eq!(name_none, "UNKNOWN");
    assert_eq!(path_none, "UNKNOWN");

    // When PID is None but fallback name is provided
    let (name_fb, path_fb) = NetworkMonitor::resolve_process_and_path(&sys, None, "launchd");
    assert_eq!(name_fb, "launchd");
    assert_eq!(path_fb, "UNKNOWN");
}

#[test]
fn test_contextual_risk_evaluation() {
    // 1. Loopback listener should be INFO
    let (risk, is_susp, _) = NetworkMonitor::contextual_risk_evaluation(
        true,
        false,
        3000,
        "/Applications/Node.app",
        "node",
    );
    assert_eq!(risk, "INFO");
    assert!(!is_susp);

    // 2. Standard service port on wildcard should be LOW
    let (risk_std, is_susp_std, _) = NetworkMonitor::contextual_risk_evaluation(
        true,
        true,
        443,
        "/usr/sbin/httpd",
        "httpd",
    );
    assert_eq!(risk_std, "LOW");
    assert!(!is_susp_std);

    // 3. Unrecognized wildcard listener should be MEDIUM (not HIGH, never threat solely on port)
    let (risk_wild, is_susp_wild, _) = NetworkMonitor::contextual_risk_evaluation(
        true,
        true,
        49849,
        "/usr/bin/python3",
        "python3",
    );
    assert_eq!(risk_wild, "MEDIUM");
    assert!(!is_susp_wild);

    // 4. Listening binary running from /tmp should be HIGH risk and flagged suspicious
    let (risk_high, is_susp_high, note) = NetworkMonitor::contextual_risk_evaluation(
        true,
        true,
        9999,
        "/tmp/malicious_agent",
        "malicious_agent",
    );
    assert_eq!(risk_high, "HIGH");
    assert!(is_susp_high);
    assert!(note.contains("non-standard"));
}

#[test]
fn test_process_execution_zone_heuristics() {
    // 1. Trash execution
    let (zone_trash, _, _, conf_trash, sev_trash, is_susp_trash, _) =
        AppMonitor::analyze_process_path("/Users/test/.Trash/suspicious_binary");
    assert_eq!(zone_trash, "TRASH");
    assert_eq!(conf_trash, "HIGH");
    assert_eq!(sev_trash, "HIGH");
    assert!(is_susp_trash);

    // 2. Temp execution (informational / low severity, not automatically marked malware)
    let (zone_temp, _, _, _, sev_temp, is_susp_temp, _) =
        AppMonitor::analyze_process_path("/private/tmp/installer_helper");
    assert_eq!(zone_temp, "TEMP");
    assert_eq!(sev_temp, "LOW");
    assert!(!is_susp_temp);

    // 3. Hidden directory without whitelist
    let (zone_hidden, _, _, _, sev_hidden, is_susp_hidden, _) =
        AppMonitor::analyze_process_path("/Users/test/.hidden_folder/daemon");
    assert_eq!(zone_hidden, "HIDDEN");
    assert_eq!(sev_hidden, "MEDIUM");
    assert!(is_susp_hidden);

    // 4. Hidden directory with developer whitelist
    let (zone_dev, _, _, _, sev_dev, is_susp_dev, _) =
        AppMonitor::analyze_process_path("/Users/test/.cargo/bin/cargo");
    assert_eq!(zone_dev, "DEVELOPER_TOOL");
    assert_eq!(sev_dev, "INFO");
    assert!(!is_susp_dev);

    // 5. Standard Applications path
    let (zone_std, _, _, _, sev_std, is_susp_std, _) =
        AppMonitor::analyze_process_path("/Applications/Safari.app/Contents/MacOS/Safari");
    assert_eq!(zone_std, "STANDARD");
    assert_eq!(sev_std, "INFO");
    assert!(!is_susp_std);
}

#[test]
fn test_real_macho_architecture_inspection() {
    #[cfg(target_os = "macos")]
    {
        // /bin/ls is a universal fat binary on macOS
        let arch_ls = AppMonitor::detect_process_architecture("/bin/ls");
        assert_eq!(arch_ls, "Universal");

        // /bin/zsh is universal
        let arch_zsh = AppMonitor::detect_process_architecture("/bin/zsh");
        assert_eq!(arch_zsh, "Universal");

        // Pure thin arm64 binary
        if std::path::Path::new("target/release/guardian-backend").exists() {
            let arch_backend = AppMonitor::detect_process_architecture("target/release/guardian-backend");
            assert_eq!(arch_backend, "arm64 (Native)");
        }
    }
}

#[test]
fn test_macho_malformed_and_inaccessible_files() {
    // 1. Non-existent file must not crash
    let arch_missing = AppMonitor::detect_process_architecture("/invalid/path/does_not_exist");
    assert!(!arch_missing.is_empty());

    // 2. Corrupt / truncated file (less than 8 bytes)
    let temp_corrupt = "/tmp/guardian_test_corrupt.bin";
    let _ = fs::write(temp_corrupt, b"\xCA\xFE");
    let arch_corrupt = AppMonitor::detect_process_architecture(temp_corrupt);
    assert!(!arch_corrupt.is_empty());
    let _ = fs::remove_file(temp_corrupt);

    // 3. Regular text file (not a binary)
    let temp_text = "/tmp/guardian_test_text.txt";
    let _ = fs::write(temp_text, b"This is just plain text content.");
    let arch_text = AppMonitor::detect_process_architecture(temp_text);
    assert!(!arch_text.is_empty());
    let _ = fs::remove_file(temp_text);
}

#[test]
fn test_multi_monitor_work_area_clamping_rust() {
    // Single monitor: 1440x900 logical, companion size 340x380
    // Menu bar height = 28, Dock margin = 56
    let (cx1, cy1) = clamp_coordinates_to_monitor_rect(
        100.0, 5.0, // Behind menu bar
        0.0, 0.0, 1440.0, 900.0,
        340.0, 380.0,
        28.0, 56.0,
    );
    assert_eq!(cy1, 28.0); // Clamped to menu bar edge
    assert_eq!(cx1, 100.0);

    // Off bottom-right edge
    let (cx2, cy2) = clamp_coordinates_to_monitor_rect(
        2000.0, 1200.0,
        0.0, 0.0, 1440.0, 900.0,
        340.0, 380.0,
        28.0, 56.0,
    );
    assert_eq!(cx2, 1440.0 - 340.0 - 16.0); // 1084.0
    assert_eq!(cy2, 900.0 - 380.0 - 56.0);  // 464.0

    // Secondary 4K display positioned at x = 1440.0
    let (cx3, cy3) = clamp_coordinates_to_monitor_rect(
        1800.0, 400.0,
        1440.0, 0.0, 1920.0, 1080.0,
        340.0, 380.0,
        28.0, 56.0,
    );
    assert_eq!(cx3, 1800.0);
    assert_eq!(cy3, 400.0);

    // Expanding from bottom-right grows upward above Dock (dock_margin = 84.0)
    let (ax, ay) = guardian_lib::commands::compute_anchored_resize_position(
        1180.0, 596.0, 236.0, 220.0,
        320.0, 430.0,
        0.0, 0.0, 1440.0, 900.0,
        28.0, 84.0,
    );
    assert_eq!(ax, 1096.0);
    assert_eq!(ay, 386.0);
}

#[test]
fn test_network_socket_resolution_real_processes() {
    let connections = NetworkMonitor::get_network_connections();
    // On any active macOS host, there are always system listening sockets
    assert!(!connections.is_empty(), "NetworkMonitor must report active connections");

    for conn in &connections {
        assert!(!conn.protocol.is_empty(), "Protocol must be non-empty");
        assert!(conn.port > 0 || !conn.is_listening, "Listening sockets must have valid port");
        assert!(conn.ip_version == "IPv4" || conn.ip_version == "IPv6", "IP version must be IPv4 or IPv6");
        assert!(!conn.process_name.is_empty(), "Process name must never be blank (UNKNOWN fallback required)");
    }
}

#[test]
fn test_read_only_safety_policy_no_destructive_commands() {
    let banned_commands = [
        "rm -rf",
        "rmdir",
        "kill -9",
        "kill -15",
        "killall",
        "pkill",
        "iptables",
        "pfctl -d",
        "pfctl -F",
        "fdesetup disable",
        "spctl --master-disable",
        "csrutil disable",
        "launchctl unload",
        "launchctl remove",
        "dscl . -delete",
        "chmod 777",
    ];

    let src_dir = std::path::Path::new("src");
    let mut files_scanned = 0;

    fn check_dir(dir: &std::path::Path, banned: &[&str], count: &mut usize) {
        if let Ok(entries) = fs::read_dir(dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.is_dir() {
                    check_dir(&p, banned, count);
                } else if p.extension().map_or(false, |e| e == "rs") {
                    let content = fs::read_to_string(&p).unwrap_or_default();
                    for b in banned {
                        assert!(
                            !content.contains(b),
                            "SAFETY VIOLATION: Found banned destructive command '{}' in {:?}",
                            b,
                            p
                        );
                    }
                    *count += 1;
                }
            }
        }
    }

    check_dir(src_dir, &banned_commands, &mut files_scanned);
    assert!(files_scanned >= 5, "Must have verified multiple rust files");
}

#[test]
fn test_five_features_full_scan() {
    use guardian_lib::security::scanner::SecurityScanner;
    let (scan, _events) = SecurityScanner::execute_full_scan();

    assert!(!scan.id.is_empty());
    assert!(scan.score <= 100);
    assert_eq!(scan.total_checks, 5);
    assert_eq!(scan.checks_completed, 5);

    // Verify all 5 features are populated with genuine data
    assert_eq!(scan.malware.id, "malware");
    assert!(!scan.malware.summary.is_empty());
    assert!(!scan.malware.technical_detail.is_empty());

    assert_eq!(scan.network.id, "network");
    assert!(!scan.network.summary.is_empty());
    assert!(!scan.network.technical_detail.is_empty());

    assert_eq!(scan.file_integrity.id, "file_integrity");
    assert!(!scan.file_integrity.summary.is_empty());
    assert!(!scan.file_integrity.technical_detail.is_empty());

    assert_eq!(scan.startup.id, "startup");
    assert!(!scan.startup.summary.is_empty());
    assert!(!scan.startup.technical_detail.is_empty());

    assert_eq!(scan.updates.id, "updates");
    assert!(!scan.updates.summary.is_empty());
    assert!(!scan.updates.technical_detail.is_empty());

    // Verify companion speech message exists
    assert!(!scan.robot_message.is_empty());
}

#[test]
fn test_startup_items_inspection() {
    use guardian_lib::security::startup_monitor::StartupMonitor;
    let items = StartupMonitor::get_startup_items();
    for item in &items {
        assert!(!item.name.is_empty());
        assert!(!item.location_type.is_empty());
    }
}

#[test]
fn test_fim_scan_detects_baseline_modification() {
    use guardian_lib::models::FileIntegrityItem;
    use guardian_lib::security::scanner::SecurityScanner;

    let db = Database::new_in_memory().expect("In-memory DB creation must succeed");
    let temp_file = "/tmp/guardian_fim_regression_test.txt";
    fs::write(temp_file, b"ORIGINAL-CLEAN-CONTENT").expect("Must write temp file");

    let initial_hash = FileIntegrityChecker::compute_sha256(temp_file).expect("Hash must succeed");
    db.add_or_update_file_integrity(&FileIntegrityItem {
        path: temp_file.to_string(),
        baseline_hash: initial_hash.clone(),
        current_hash: initial_hash,
        last_checked: "2026-11-30T00:00:00Z".to_string(),
        is_intact: true,
        details: "Initial test baseline".to_string(),
    })
    .expect("Must save baseline");

    // Tamper with file after baseline
    fs::write(temp_file, b"TAMPERED-MALICIOUS-CONTENT").expect("Must overwrite temp file");

    let (card, events) = SecurityScanner::audit_file_integrity_with_db(Some(&db));
    let _ = fs::remove_file(temp_file);

    assert_eq!(card.status, SecurityCheckState::AttentionRequired);
    assert!(card.items_flagged >= 1);
    assert!(events.iter().any(|e| e.title.contains(temp_file)));
}

#[test]
fn test_fim_streaming_validation_rejects_directories_and_invalid_paths() {
    assert!(FileIntegrityChecker::validate_target_path("").is_err());
    assert!(FileIntegrityChecker::validate_target_path("/tmp/nonexistent_guardx_file_123").is_err());
    assert!(FileIntegrityChecker::validate_target_path("/tmp").is_err());
    assert!(FileIntegrityChecker::compute_sha256("/tmp").is_none());
}

#[test]
fn test_html_escaping_prevents_xss_in_emails() {
    use guardian_lib::email::resend::ResendClient;

    let malicious_event = SecurityEvent {
        id: "ev-xss".to_string(),
        timestamp: "2026-11-30T00:00:00Z".to_string(),
        category: "Malware".to_string(),
        severity: EventSeverity::High,
        title: "<script>alert('xss')</script>".to_string(),
        description: "Desc <img src=x onerror=alert(1)>".to_string(),
        simple_explanation: "Simple".to_string(),
        evidence: "Evidence & \"quotes\"".to_string(),
        confidence: "High".to_string(),
        data_source: "Test".to_string(),
        recommendation: "Review".to_string(),
        status: "Detected".to_string(),
    };

    let html = ResendClient::render_alert_email_html(&malicious_event, "<Mac&Book>");
    assert!(!html.contains("<script>alert('xss')</script>"));
    assert!(html.contains("&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;"));
    assert!(!html.contains("<img src=x onerror=alert(1)>"));
    assert!(html.contains("&lt;Mac&amp;Book&gt;"));
}

#[test]
fn test_api_key_masking_and_clamav_path_validation() {
    use guardian_lib::commands::mask_api_key;
    use guardian_lib::security::clamav::ClamAvScanner;

    assert_eq!(mask_api_key(""), "");
    assert_eq!(mask_api_key("short"), "••••••••");
    let masked = mask_api_key("re_1234567890abcdef");
    assert_eq!(masked, "re_••••cdef");
    assert!(!masked.contains("1234567890"));

    assert!(!ClamAvScanner::is_safe_path("--remove"));
    assert!(!ClamAvScanner::is_safe_path(""));
}
