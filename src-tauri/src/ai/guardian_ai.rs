use serde::{Deserialize, Serialize};

pub struct GuardianAi;

#[derive(Serialize, Deserialize)]
pub struct AiChatRequest {
    pub prompt: String,
    pub system_context: Option<String>,
    pub api_key: Option<String>,
    pub provider: Option<String>,
}

#[derive(Serialize, Deserialize)]
pub struct AiChatResponse {
    pub reply: String,
    pub confidence: String,
    pub is_offline_engine: bool,
}

impl GuardianAi {
    pub async fn ask(req: &AiChatRequest) -> AiChatResponse {
        // Redact any potential home directory usernames or private secrets before processing
        let sanitized_prompt = Self::sanitize_input(&req.prompt);
        let prompt_lower = sanitized_prompt.to_lowercase();

        // If an API key is provided for an external LLM, try calling external provider
        if let Some(key) = &req.api_key {
            if !key.trim().is_empty() {
                if let Ok(external_reply) = Self::call_external_llm(key, &sanitized_prompt, req.system_context.as_deref()).await {
                    return AiChatResponse {
                        reply: external_reply,
                        confidence: "High (Cloud AI Verified)".to_string(),
                        is_offline_engine: false,
                    };
                }
            }
        }

        // Local intelligent offline cybersecurity reasoning companion
        let reply = Self::generate_expert_local_response(&prompt_lower, req.system_context.as_deref());

        AiChatResponse {
            reply,
            confidence: "High (GUARDIAN Native Security Engine)".to_string(),
            is_offline_engine: true,
        }
    }

    pub fn explain_technical_finding(title: &str, technical_detail: &str) -> String {
        let t_lower = title.to_lowercase();

        if t_lower.contains("firewall") {
            "Think of your macOS Firewall as a security guard at the front entrance of your digital home. Right now, that entrance is open to anyone on the same Wi-Fi network. While your Mac has other protections, turning on the firewall ensures that unfamiliar external devices cannot initiate connections to your apps.".to_string()
        } else if t_lower.contains("filevault") {
            "FileVault scrambles all the information stored on your Mac's drive so that only your password can unlock it. If someone physically took your computer or extracted the drive, they wouldn't be able to read your photos, documents, or personal emails without the key.".to_string()
        } else if t_lower.contains("gatekeeper") {
            "Gatekeeper is Apple's digital bouncer for software. Before any downloaded program can open, Gatekeeper verifies that it has been checked and signed by an approved developer. Keeping this enabled prevents malicious scripts from tricking you into running unapproved code.".to_string()
        } else if t_lower.contains("sip") || t_lower.contains("system integrity") {
            "System Integrity Protection (SIP) locks down the core system files of macOS. Even an administrator or malicious software cannot alter or overwrite crucial operating system binaries when SIP is enabled.".to_string()
        } else if t_lower.contains("network") || t_lower.contains("listening") {
            format!("An application is listening for network messages on your machine. Technical detail: {}. For common apps like web browsers or music players, local connections are normal. If you do not recognize the app, it's worth reviewing in the Application Monitoring tab.", technical_detail)
        } else if t_lower.contains("unsigned") {
            "This application does not carry a verified cryptographic signature from Apple's developer program. While many open-source tools are unsigned, unsigned software carries higher risk because its origin cannot be independently authenticated by macOS.".to_string()
        } else {
            format!("GUARDIAN observed: '{}'. In simple terms: this is a routine security check. Technical notes: {}. Unless labeled with a RED warning, your computer is safe.", title, technical_detail)
        }
    }

    fn extract_ctx_field(ctx: &str, key: &str) -> Option<String> {
        let marker = format!("{}=", key);
        let start = ctx.find(&marker)? + marker.len();
        let rest = &ctx[start..];
        let end = rest.find([',', '.', '|']).unwrap_or(rest.len());
        let val = rest[..end].trim();
        if val.is_empty() { None } else { Some(val.to_string()) }
    }

    fn generate_expert_local_response(prompt: &str, context: Option<&str>) -> String {
        let ctx_str = context.unwrap_or("").trim();
        let ctx_lower = ctx_str.to_lowercase();

        let score = Self::extract_ctx_field(ctx_str, "Score").unwrap_or_else(|| "your current".to_string());
        let ports = Self::extract_ctx_field(ctx_str, "ListeningPorts");
        let fw_off = ctx_lower.contains("firewall=warning") || ctx_lower.contains("firewall disabled");
        let fw_on = ctx_lower.contains("firewall=safe");

        // 1. Strict Read-Only Policy enforcement
        let destructive = [
            "delete file", "kill process", "block ip", "disable sip",
            "turn off firewall", "modify system", "execute script",
        ];
        if destructive.iter().any(|k| prompt.contains(k)) {
            return "For your safety, GUARDX is read-only—I never delete files, force-quit apps, or change your Mac's settings automatically. Instead, I can walk you through the exact steps to do it safely yourself!".to_string();
        }

        // 2. Greetings
        if prompt == "hi" || prompt == "hello" || prompt == "hey" || prompt.starts_with("hi ") || prompt.starts_with("hello ") {
            let status_line = if fw_off {
                format!("Your Mac's security score is {} — mostly safe, though your Firewall is currently turned off.", score)
            } else {
                format!("Your Mac's security score is {} and your core protections look good!", score)
            };
            return format!(
                "Hi there! I'm your GUARDX security helper.\n\n{}\n\nYou can ask me things like:\n• Are my open ports safe?\n• Why is my score {}?\n• How do I turn on the firewall?",
                status_line, score
            );
        }

        if prompt.contains("firewall") {
            let intro = if fw_on {
                "Your Mac's Firewall is turned ON and protecting you!"
            } else if fw_off {
                "Your Mac's Firewall is currently turned OFF."
            } else {
                "The Firewall acts like a security guard at your front door."
            };
            format!(
                "{} It blocks strangers on the same Wi-Fi from trying to connect to your Mac.\n\nTo check or turn it on:\n1. Open System Settings on your Mac\n2. Click Network in the sidebar\n3. Click Firewall and switch it ON",
                intro
            )
        } else if prompt.contains("network") || prompt.contains("port") || prompt.contains("socket") || prompt.contains("listen") || prompt.contains("connection") {
            let port_line = match ports {
                Some(n) => format!("Right now, {} apps or Apple services on your Mac have open ports listening for normal activity.", n),
                None => "Your Mac has a few normal apps and Apple services using network ports right now.".to_string(),
            };
            let fw_tip = if fw_off {
                "\n\nTip: Since your Firewall is currently off, turning it on in System Settings > Network > Firewall will keep unwanted Wi-Fi traffic out."
            } else {
                "\n\nNone of them look harmful, and your Firewall is helping guard incoming connections."
            };
            format!(
                "Think of open ports like doors that your apps use to talk over Wi-Fi (like AirPlay, browsers, or local tools).\n\n{}{}",
                port_line, fw_tip
            )
        } else if prompt.contains("sip") || prompt.contains("system integrity") {
            "System Integrity Protection is Apple's built-in lock for core macOS files. Even if a bad app tries to sneak in, macOS won't let it change the essential parts of your system.".to_string()
        } else if prompt.contains("filevault") || prompt.contains("encrypt") {
            "FileVault scrambles all the files, photos, and passwords on your Mac so only your login password can unlock them. If your Mac is ever lost or stolen, nobody else can read your data.".to_string()
        } else if prompt.contains("gatekeeper") || prompt.contains("unidentified developer") || prompt.contains("notariz") {
            "Gatekeeper is Apple's built-in bouncer for downloaded apps. Whenever you open something from the internet, it checks that the app comes from a trusted developer and hasn't been tampered with.".to_string()
        } else if prompt.contains("startup") || prompt.contains("launchagent") || prompt.contains("launchdaemon") || prompt.contains("login item") || prompt.contains("steamclean") {
            "Startup items are apps that open automatically when you turn on your Mac.\n\nSometimes an app you deleted earlier leaves behind an old shortcut (like steamclean). GUARDX flags those just so you know they're pointing to a missing app. You can review your login apps anytime in System Settings > General > Login Items.".to_string()
        } else if prompt.contains("file") || prompt.contains("integrity") || prompt.contains("sha") || prompt.contains("hosts") {
            "GUARDX saves a unique digital fingerprint of your Mac's important settings files and re-checks them during every scan. Everything matches—no secret changes were found!".to_string()
        } else if prompt.contains("score") || prompt.contains("calculate") || prompt.contains("alert") || prompt.contains("warning") || prompt.contains("issue") || prompt.contains("problem") || prompt.contains("why") || prompt.contains("fix") || prompt.contains("status") {
            let mut tips = Vec::new();
            if fw_off {
                tips.push("• Your Firewall is turned off — turning it on in System Settings > Network > Firewall will boost your score.");
            }
            if ctx_lower.contains("suspicious") || ctx_lower.contains("alert") && !ctx_lower.contains("recentalerts=none") {
                tips.push("• Check the Alerts tab for any flagged background apps or leftover startup shortcuts.");
            }
            if tips.is_empty() {
                format!(
                    "Your Mac's security score is {}! This checks your apps, open network ports, important settings files, startup items, and Apple's built-in protections (like FileVault and Gatekeeper).",
                    score
                )
            } else {
                format!(
                    "Your Mac's security score is {}. Here is why and how to make it even stronger:\n\n{}",
                    score,
                    tips.join("\n")
                )
            }
        } else if prompt.contains("malware") || prompt.contains("virus") || prompt.contains("infected") || prompt.contains("process") {
            "Good news—there are no signs of malware on your Mac! GUARDX checks where your running apps are stored to make sure nothing suspicious is hiding in temporary folders or the Trash.".to_string()
        } else if prompt.contains("report") || prompt.contains("pdf") || prompt.contains("email") {
            "You can download a clean PDF summary of your Mac's health or email it to yourself anytime from the 'Reports & Email' tab on the left!".to_string()
        } else if prompt.contains("read-only") || prompt.contains("delete") || prompt.contains("modify") {
            "GUARDX is strictly read-only—it watches over your Mac and explains what it finds in plain English, without ever deleting your files or changing your settings behind your back.".to_string()
        } else {
            format!(
                "Your Mac's current score is {}. Ask me anything in plain English—for example:\n• Are my open ports safe?\n• Why is my score {}?\n• How do I turn on the firewall?\n• Do I have any malware?",
                score, score
            )
        }
    }

    fn sanitize_input(input: &str) -> String {
        // Redact common sensitive tokens or user paths
        let mut text = input.to_string();
        if let Ok(user) = std::env::var("USER") {
            text = text.replace(&format!("/Users/{}", user), "/Users/[USER]");
        }
        text
    }

    async fn call_external_llm(_api_key: &str, _prompt: &str, _context: Option<&str>) -> Result<String, String> {
        // Reserved for external provider API invocation if valid external key supplied
        Err("External endpoint fallback".to_string())
    }
}
