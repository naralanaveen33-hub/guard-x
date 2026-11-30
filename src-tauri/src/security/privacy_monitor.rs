use crate::models::{PrivacyItem, SecurityCheckState};

pub struct PrivacyMonitor;

impl PrivacyMonitor {
    pub fn get_privacy_items() -> Vec<PrivacyItem> {
        vec![
            PrivacyItem {
                name: "Full Disk Access (FDA)".to_string(),
                description: "Permission required to access all protected user files and Apple system databases.".to_string(),
                status: SecurityCheckState::PermissionRequired,
                details: "macOS protects the Transparency, Consent, and Control (TCC) database under Full Disk Access. GUARDIAN operates in least-privilege mode and does not request or require full disk modification.".to_string(),
                user_guidance: "You can review which apps have Full Disk Access under System Settings > Privacy & Security > Full Disk Access.".to_string(),
            },
            PrivacyItem {
                name: "Camera & Microphone Access".to_string(),
                description: "Hardware sensors for video and audio input.".to_string(),
                status: SecurityCheckState::Safe,
                details: "macOS displays an orange dot in the menu bar when the microphone is active and a green dot when the camera is active. Applications cannot silently access sensors without user consent.".to_string(),
                user_guidance: "Review authorized apps under System Settings > Privacy & Security > Camera and Microphone. Revoke permissions for applications you do not recognize.".to_string(),
            },
            PrivacyItem {
                name: "Location Services".to_string(),
                description: "Determines physical device location via Wi-Fi and Apple location servers.".to_string(),
                status: SecurityCheckState::Safe,
                details: "Protected by macOS system policies. An icon appears in the menu bar whenever location is accessed.".to_string(),
                user_guidance: "Toggle Location Services or inspect allowed apps in System Settings > Privacy & Security > Location Services.".to_string(),
            },
            PrivacyItem {
                name: "Screen Recording & Accessibility".to_string(),
                description: "Allows applications to capture your screen contents or control your mouse/keyboard.".to_string(),
                status: SecurityCheckState::AttentionRequired,
                details: "High-privilege permissions that should only be granted to trusted tools (such as screen share or screen capture utilities). GUARDIAN never asks for screen recording or accessibility control.".to_string(),
                user_guidance: "Review apps in System Settings > Privacy & Security > Screen & System Audio Recording. Immediately remove any unknown apps.".to_string(),
            },
            PrivacyItem {
                name: "Input Monitoring & Keystroke Logging".to_string(),
                description: "Permits apps to capture keystrokes across other running programs.".to_string(),
                status: SecurityCheckState::Safe,
                details: "Strictly isolated by macOS sandboxing and kernel security. Only explicitly authorized utilities can monitor keyboard input.".to_string(),
                user_guidance: "Inspect System Settings > Privacy & Security > Input Monitoring. Keep this list empty or limited to trusted peripheral drivers.".to_string(),
            },
        ]
    }
}
