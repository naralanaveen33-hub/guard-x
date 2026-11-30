use reqwest::header::{HeaderMap, HeaderValue, AUTHORIZATION, CONTENT_TYPE};
use serde::{Deserialize, Serialize};
use crate::models::{EmailConfig, ScanResult, SecurityEvent};

pub struct ResendClient;

#[derive(Serialize)]
struct ResendAttachment {
    filename: String,
    content: String,
}

#[derive(Serialize)]
struct ResendEmailPayload {
    from: String,
    to: Vec<String>,
    subject: String,
    html: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    attachments: Option<Vec<ResendAttachment>>,
}

#[derive(Deserialize, Debug)]
pub struct ResendResponse {
    pub id: Option<String>,
    pub message: Option<String>,
    pub name: Option<String>,
}

impl ResendClient {
    pub fn escape_html(input: &str) -> String {
        let mut out = String::with_capacity(input.len());
        for ch in input.chars() {
            match ch {
                '&' => out.push_str("&amp;"),
                '<' => out.push_str("&lt;"),
                '>' => out.push_str("&gt;"),
                '"' => out.push_str("&quot;"),
                '\'' => out.push_str("&#39;"),
                _ => out.push(ch),
            }
        }
        out
    }

    pub async fn send_test_email(config: &EmailConfig) -> Result<String, String> {
        if config.api_key.trim().is_empty() {
            return Err("Resend API key is not configured. Please enter your Resend API key in Settings > Email.".to_string());
        }
        if config.recipient_email.trim().is_empty() {
            return Err("Recipient email address is required.".to_string());
        }

        let subject = "🛡️ GUARDIAN Security Companion - Connection Verified".to_string();
        let html = Self::render_test_email_html(&config.recipient_email);

        Self::dispatch_resend(&config.api_key, &config.sender_email, &config.recipient_email, &subject, &html).await
    }

    pub async fn send_alert_email(config: &EmailConfig, event: &SecurityEvent, device_name: &str) -> Result<String, String> {
        if config.api_key.trim().is_empty() {
            return Err("Resend API key is missing.".to_string());
        }
        if !config.instant_alerts_enabled {
            return Ok("Instant alerts are disabled in user preferences.".to_string());
        }

        let subject = format!("⚠️ GUARDIAN Security Alert: {} on {}", event.title, device_name);
        let html = Self::render_alert_email_html(event, device_name);

        Self::dispatch_resend(&config.api_key, &config.sender_email, &config.recipient_email, &subject, &html).await
    }

    pub async fn send_weekly_report(config: &EmailConfig, latest_scan: &ScanResult, device_name: &str) -> Result<String, String> {
        if config.api_key.trim().is_empty() {
            return Err("Resend API key is missing.".to_string());
        }
        if !config.weekly_report_enabled {
            return Ok("Weekly reports are disabled in user preferences.".to_string());
        }

        let subject = format!("📊 Your GUARDIAN Weekly Security Health Report - Score: {}/100", latest_scan.score);
        let html = Self::render_weekly_email_html(latest_scan, device_name);

        Self::dispatch_resend(&config.api_key, &config.sender_email, &config.recipient_email, &subject, &html).await
    }

    pub async fn send_custom_report(
        config: &EmailConfig,
        recipient: &str,
        subject: &str,
        html: &str,
        pdf_base64: Option<String>,
    ) -> Result<String, String> {
        if config.api_key.trim().is_empty() {
            return Err("Resend API key is not configured. Please enter your Resend API key in Email Settings.".to_string());
        }
        if recipient.trim().is_empty() {
            return Err("Recipient email address is required.".to_string());
        }

        let attachments = pdf_base64.map(|content| vec![ResendAttachment {
            filename: format!("GUARDX_Security_Report_{}.pdf", chrono::Utc::now().format("%Y%m%d")),
            content,
        }]);

        Self::dispatch_resend_with_attachments(
            &config.api_key,
            &config.sender_email,
            recipient,
            subject,
            html,
            attachments,
        ).await
    }

    async fn dispatch_resend(api_key: &str, sender: &str, recipient: &str, subject: &str, html: &str) -> Result<String, String> {
        Self::dispatch_resend_with_attachments(api_key, sender, recipient, subject, html, None).await
    }

    async fn dispatch_resend_with_attachments(
        api_key: &str,
        sender: &str,
        recipient: &str,
        subject: &str,
        html: &str,
        attachments: Option<Vec<ResendAttachment>>,
    ) -> Result<String, String> {
        let client = reqwest::Client::new();
        let mut headers = HeaderMap::new();
        let auth_val = format!("Bearer {}", api_key.trim());
        headers.insert(AUTHORIZATION, HeaderValue::from_str(&auth_val).map_err(|e| e.to_string())?);
        headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));

        let sender_address = if sender.trim().is_empty() {
            "GUARDX Security <onboarding@resend.dev>".to_string()
        } else {
            sender.to_string()
        };

        let payload = ResendEmailPayload {
            from: sender_address,
            to: vec![recipient.trim().to_string()],
            subject: subject.to_string(),
            html: html.to_string(),
            attachments,
        };

        let response = client
            .post("https://api.resend.com/emails")
            .headers(headers)
            .json(&payload)
            .send()
            .await
            .map_err(|e| format!("Network request failed: {}", e))?;

        let status = response.status();
        let body_text = response.text().await.unwrap_or_default();

        if status.is_success() {
            if let Ok(resend_res) = serde_json::from_str::<ResendResponse>(&body_text) {
                if let Some(id) = resend_res.id {
                    return Ok(format!("Email dispatched successfully via Resend API. Message ID: {}", id));
                }
            }
            Ok("Email dispatched successfully via Resend API.".to_string())
        } else {
            Err(format!("Resend API Error (HTTP {}): {}", status.as_u16(), body_text))
        }
    }

    pub fn render_test_email_html(recipient: &str) -> String {
        format!(r#"<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #070B14; color: #F8FAFC; margin: 0; padding: 24px; }}
    .card {{ max-width: 600px; margin: 0 auto; background-color: #0D1527; border: 1px solid #1E293B; border-radius: 12px; overflow: hidden; }}
    .header {{ background: linear-gradient(135deg, #0D1527 0%, #1E1B4B 100%); padding: 32px; text-align: center; border-bottom: 1px solid rgba(0, 229, 255, 0.2); }}
    .brand {{ font-size: 24px; font-weight: 800; color: #00E5FF; letter-spacing: 2px; }}
    .tagline {{ color: #94A3B8; font-size: 13px; margin-top: 4px; }}
    .body-content {{ padding: 32px; font-size: 15px; line-height: 1.6; color: #CBD5E1; }}
    .badge {{ display: inline-block; padding: 6px 14px; background: rgba(16, 185, 129, 0.15); color: #10B981; border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 9999px; font-weight: 600; font-size: 13px; }}
    .box {{ background: #111C33; border: 1px solid #1E293B; border-radius: 8px; padding: 20px; margin: 20px 0; }}
    .footer {{ padding: 24px 32px; text-align: center; font-size: 12px; color: #64748B; border-top: 1px solid #1E293B; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="brand">GUARDIAN</div>
      <div class="tagline">Your Personal AI Cybersecurity Companion</div>
    </div>
    <div class="body-content">
      <div style="text-align: center; margin-bottom: 24px;">
        <span class="badge">CONNECTION VERIFIED</span>
      </div>
      <h2 style="color: #F8FAFC; margin-top: 0; text-align: center;">Test Notification Successful</h2>
      <p>Hello! Your GUARDIAN AI Companion has successfully established a secure connection to your email inbox ({recipient}).</p>
      <div class="box">
        <strong style="color: #38BDF8;">🤖 Robot Assistant Note:</strong><br/>
        “I'm connected and ready! Whenever there's an urgent security finding or when your weekly digest is ready, I will send you a clear, easy-to-read summary right here.”
      </div>
      <p>You can adjust notification frequency and quiet hours at any time in the GUARDIAN desktop app under <strong>Settings &gt; Email Notifications</strong>.</p>
    </div>
    <div class="footer">
      GUARDIAN is strictly an observational companion. It never alters system files or changes your settings.<br/>
      Your Computer. Your Privacy. Your Protection.
    </div>
  </div>
</body>
</html>"#, recipient = Self::escape_html(recipient))
    }

    pub fn render_alert_email_html(event: &SecurityEvent, device_name: &str) -> String {
        let (color, badge_text) = match event.severity {
            crate::models::EventSeverity::Critical => ("#EF4444", "CRITICAL ALERT"),
            crate::models::EventSeverity::High => ("#F97316", "HIGH PRIORITY"),
            crate::models::EventSeverity::Medium => ("#F59E0B", "SECURITY NOTICE"),
            _ => ("#38BDF8", "INFORMATIONAL"),
        };

        format!(r#"<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #070B14; color: #F8FAFC; margin: 0; padding: 24px; }}
    .card {{ max-width: 600px; margin: 0 auto; background-color: #0D1527; border: 1px solid #1E293B; border-radius: 12px; overflow: hidden; }}
    .header {{ background: linear-gradient(135deg, #0D1527 0%, #1E1B4B 100%); padding: 28px; text-align: center; border-bottom: 2px solid {color}; }}
    .brand {{ font-size: 22px; font-weight: 800; color: #00E5FF; letter-spacing: 2px; }}
    .badge {{ display: inline-block; padding: 4px 12px; background: rgba(239, 68, 68, 0.15); color: {color}; border: 1px solid {color}; border-radius: 9999px; font-weight: 700; font-size: 12px; margin-top: 12px; }}
    .content {{ padding: 32px; font-size: 15px; line-height: 1.6; color: #CBD5E1; }}
    .finding-box {{ background: #111C33; border-left: 4px solid {color}; border-radius: 6px; padding: 18px; margin: 20px 0; }}
    .rec-box {{ background: rgba(56, 189, 248, 0.08); border: 1px solid rgba(56, 189, 248, 0.2); border-radius: 8px; padding: 18px; margin: 20px 0; }}
    .footer {{ padding: 20px 32px; text-align: center; font-size: 12px; color: #64748B; border-top: 1px solid #1E293B; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="brand">GUARDIAN ALERT</div>
      <div><span class="badge">{badge_text}</span></div>
    </div>
    <div class="content">
      <h2 style="color: #F8FAFC; margin-top: 0;">{title}</h2>
      <p style="color: #94A3B8; font-size: 13px;">Observed on: <strong>{device_name}</strong> &bull; {timestamp}</p>
      
      <div class="finding-box">
        <strong style="color: #F8FAFC;">🤖 What Happened in Simple Terms:</strong><br/>
        <p style="margin: 8px 0 0 0;">{simple}</p>
      </div>

      <div style="font-size: 13px; color: #94A3B8; margin: 16px 0;">
        <strong>Technical Observation:</strong> {desc}<br/>
        <strong>Evidence:</strong> <code>{evidence}</code>
      </div>

      <div class="rec-box">
        <strong style="color: #00E5FF;">💡 Recommended Action:</strong>
        <p style="margin: 8px 0 0 0; color: #F1F5F9;">{rec}</p>
      </div>
    </div>
    <div class="footer">
      GUARDIAN is strictly read-only. It identifies issues and assists you without modifying your computer.
    </div>
  </div>
</body>
</html>"#,
        color = color,
        badge_text = badge_text,
        title = Self::escape_html(&event.title),
        device_name = Self::escape_html(device_name),
        timestamp = Self::escape_html(&event.timestamp),
        simple = Self::escape_html(&event.simple_explanation),
        desc = Self::escape_html(&event.description),
        evidence = Self::escape_html(&event.evidence),
        rec = Self::escape_html(&event.recommendation)
        )
    }

    pub fn render_weekly_email_html(scan: &ScanResult, device_name: &str) -> String {
        let (score_color, status_text) = match scan.score {
            90..=100 => ("#10B981", "EXCELLENT - SECURE"),
            75..=89 => ("#F59E0B", "GOOD - MINOR ATTENTION"),
            _ => ("#EF4444", "ATTENTION REQUIRED"),
        };

        let mut findings_html = String::new();
        for f in &scan.findings {
            let status_color = match f.state {
                crate::models::SecurityCheckState::Safe => "#10B981",
                crate::models::SecurityCheckState::Warning => "#F59E0B",
                _ => "#38BDF8",
            };
            findings_html.push_str(&format!(
                r#"<tr style="border-bottom: 1px solid #1E293B;">
                  <td style="padding: 10px 8px; font-weight: 500; color: #F8FAFC;">{}</td>
                  <td style="padding: 10px 8px; color: {}; font-weight: 600;">{:?}</td>
                  <td style="padding: 10px 8px; color: #94A3B8; font-size: 13px;">{}</td>
                </tr>"#,
                Self::escape_html(&f.title),
                status_color,
                f.state,
                Self::escape_html(&f.friendly_explanation)
            ));
        }

        format!(r#"<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #070B14; color: #F8FAFC; margin: 0; padding: 24px; }}
    .card {{ max-width: 650px; margin: 0 auto; background-color: #0D1527; border: 1px solid #1E293B; border-radius: 12px; overflow: hidden; }}
    .header {{ background: linear-gradient(135deg, #0D1527 0%, #1E1B4B 100%); padding: 32px; text-align: center; border-bottom: 1px solid rgba(0, 229, 255, 0.2); }}
    .brand {{ font-size: 24px; font-weight: 800; color: #00E5FF; letter-spacing: 2px; }}
    .score-circle {{ display: inline-block; width: 80px; height: 80px; line-height: 80px; border-radius: 50%; border: 3px solid {score_color}; font-size: 28px; font-weight: 800; color: {score_color}; margin: 16px auto; }}
    .content {{ padding: 32px; font-size: 15px; color: #CBD5E1; }}
    .robot-msg {{ background: #111C33; border: 1px solid #1E293B; border-radius: 8px; padding: 20px; margin: 20px 0; }}
    table {{ width: 100%; border-collapse: collapse; margin-top: 16px; }}
    .footer {{ padding: 20px 32px; text-align: center; font-size: 12px; color: #64748B; border-top: 1px solid #1E293B; }}
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="brand">GUARDIAN WEEKLY REPORT</div>
      <div style="color: #94A3B8; font-size: 13px; margin-top: 4px;">Device: {device_name} &bull; Generated {timestamp}</div>
      <div class="score-circle">{score}</div>
      <div style="font-weight: 700; color: {score_color}; font-size: 14px;">{status_text}</div>
    </div>
    <div class="content">
      <div class="robot-msg">
        <strong style="color: #00E5FF;">🤖 Robot Companion Weekly Wrap-up:</strong><br/>
        <p style="margin: 8px 0 0 0;">“{robot_msg}”</p>
      </div>

      <h3 style="color: #F8FAFC; margin-bottom: 8px;">10-Point Security Overview</h3>
      <table>
        <thead>
          <tr style="text-align: left; color: #64748B; font-size: 12px; border-bottom: 2px solid #1E293B;">
            <th style="padding: 8px;">Check</th>
            <th style="padding: 8px;">Status</th>
            <th style="padding: 8px;">Summary</th>
          </tr>
        </thead>
        <tbody>
          {findings_html}
        </tbody>
      </table>
    </div>
    <div class="footer">
      GUARDIAN Cybersecurity Companion &bull; Safe, Observational Protection for your Mac.
    </div>
  </div>
</body>
</html>"#,
        score_color = score_color,
        device_name = Self::escape_html(device_name),
        timestamp = Self::escape_html(&scan.timestamp),
        score = scan.score,
        status_text = status_text,
        robot_msg = Self::escape_html(&scan.robot_message),
        findings_html = findings_html
        )
    }
}
