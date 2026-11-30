pub mod models;
pub mod db;
pub mod security;
pub mod email;
pub mod ai;
pub mod commands;

use std::sync::Arc;
use commands::AppState;
use db::Database;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Database location: local app data or current working directory fallback
    let db_path = match dirs_db_path() {
        Some(path) => path,
        None => std::path::PathBuf::from("guardian.db"),
    };

    let database = Database::new(db_path).expect("Failed to initialize GUARDIAN SQLite database");
    let state = AppState {
        db: Arc::new(database),
    };

    tauri::Builder::default()
        .manage(state)
        .setup(|app| {
            use tauri::Manager;
            if let Some(comp_win) = app.get_webview_window("guardian-companion") {
                let state = app.state::<AppState>();
                let enabled = state
                    .db
                    .get_setting("floating_companion_enabled")
                    .ok()
                    .flatten()
                    .map(|v| v != "false")
                    .unwrap_or(true);

                if enabled {
                    let saved_x = state
                        .db
                        .get_setting("floating_companion_x")
                        .ok()
                        .flatten()
                        .and_then(|v| v.parse::<f64>().ok());
                    let saved_y = state
                        .db
                        .get_setting("floating_companion_y")
                        .ok()
                        .flatten()
                        .and_then(|v| v.parse::<f64>().ok());

                    let (target_x, target_y) = match (saved_x, saved_y) {
                        (Some(x), Some(y)) => commands::clamp_window_to_monitors(&comp_win, x, y),
                        _ => {
                            let monitor = comp_win
                                .primary_monitor()
                                .ok()
                                .flatten()
                                .or_else(|| comp_win.current_monitor().ok().flatten());
                            if let Some(mon) = monitor {
                                let scale_factor = mon.scale_factor();
                                let phys_pos = mon.position();
                                let phys_size = mon.size();
                                let mon_x = phys_pos.x as f64 / scale_factor;
                                let mon_y = phys_pos.y as f64 / scale_factor;
                                let logical_w = phys_size.width as f64 / scale_factor;
                                let logical_h = phys_size.height as f64 / scale_factor;
                                commands::clamp_window_to_monitors_with_size(
                                    &comp_win,
                                    mon_x + logical_w - 236.0 - 24.0,
                                    mon_y + logical_h - 220.0 - 84.0,
                                    236.0,
                                    220.0,
                                )
                            } else {
                                (100.0, 100.0)
                            }
                        }
                    };

                    let _ = comp_win.set_size(tauri::Size::Logical(
                        tauri::LogicalSize::new(236.0, 220.0),
                    ));
                    let _ = comp_win.set_position(tauri::Position::Logical(
                        tauri::LogicalPosition::new(target_x, target_y),
                    ));
                    let _ = comp_win.set_always_on_top(true);
                    let _ = comp_win.show();
                }
            }

            // Setup System Tray
            let open_dashboard_i = tauri::menu::MenuItem::with_id(app, "open_dashboard", "Open Dashboard", true, None::<&str>)?;
            let toggle_companion_i = tauri::menu::MenuItem::with_id(app, "toggle_companion", "Toggle Desktop Companion", true, None::<&str>)?;
            let separator_i = tauri::menu::PredefinedMenuItem::separator(app)?;
            let quit_i = tauri::menu::MenuItem::with_id(app, "quit", "Quit GUARDIAN", true, None::<&str>)?;

            let tray_menu = tauri::menu::Menu::with_items(
                app,
                &[&open_dashboard_i, &toggle_companion_i, &separator_i, &quit_i],
            )?;

            let mut tray_builder = tauri::tray::TrayIconBuilder::with_id("guardian_tray")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .tooltip("GUARDIAN AI Cybersecurity Companion")
                .on_menu_event(|app, event| {
                    match event.id().as_ref() {
                        "open_dashboard" => {
                            let _ = commands::restore_main_window(app);
                        }
                        "toggle_companion" => {
                            use tauri::Manager;
                            if let Some(comp_win) = app.get_webview_window("guardian-companion") {
                                if comp_win.is_visible().unwrap_or(false) {
                                    let _ = comp_win.hide();
                                } else {
                                    let _ = comp_win.show();
                                    let _ = comp_win.set_always_on_top(true);
                                }
                            }
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => {}
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let tauri::tray::TrayIconEvent::Click {
                        button: tauri::tray::MouseButton::Left,
                        button_state: tauri::tray::MouseButtonState::Up,
                        ..
                    } = event {
                        let app = tray.app_handle();
                        let _ = commands::restore_main_window(app);
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let _ = tray_builder.build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    let _ = window.hide();
                    api.prevent_close();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_system_status,
            commands::run_full_scan,
            commands::get_scan_history,
            commands::get_security_events,
            commands::get_installed_applications,
            commands::get_running_processes,
            commands::get_network_connections,
            commands::get_privacy_status,
            commands::get_startup_items,
            commands::get_file_integrity_records,
            commands::check_file_integrity,
            commands::add_file_integrity_target,
            commands::get_clamav_status,
            commands::scan_path_clamav,
            commands::explain_security_finding,
            commands::ask_guardian_ai,
            commands::get_email_config,
            commands::save_email_config,
            commands::send_test_email,
            commands::send_security_alert_email,
            commands::send_weekly_report_email,
            commands::send_security_report,
            commands::get_email_history,
            commands::save_email_history_entry,
            commands::get_setting,
            commands::set_setting,
            commands::set_launch_at_startup,
            commands::clear_security_history,
            commands::export_all_data,
            commands::open_dashboard_window,
            commands::toggle_companion_window,
            commands::set_companion_position,
            commands::save_companion_position,
            commands::set_companion_size,
            commands::set_companion_always_on_top,
            commands::position_companion_bottom_right,
            commands::start_companion_dragging,
            commands::quit_application,
        ])
        .build(tauri::generate_context!())
        .expect("error while building GUARDIAN application")
        .run(|app_handle, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                let _ = commands::restore_main_window(app_handle);
            }
        });
}

fn dirs_db_path() -> Option<std::path::PathBuf> {
    #[cfg(target_os = "windows")]
    {
        if let Ok(appdata) = std::env::var("APPDATA") {
            let app_dir = std::path::PathBuf::from(appdata).join("GUARDIAN");
            let _ = std::fs::create_dir_all(&app_dir);
            return Some(app_dir.join("guardian.db"));
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(home) = std::env::var("HOME") {
            let app_dir = std::path::PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("GUARDIAN");
            let _ = std::fs::create_dir_all(&app_dir);
            return Some(app_dir.join("guardian.db"));
        }
    }
    None
}
