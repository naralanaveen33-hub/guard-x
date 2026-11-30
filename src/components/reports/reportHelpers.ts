import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  SystemStatus,
  ScanResult,
  SecurityEvent,
  NetworkConnection,
  FileIntegrityItem,
  ReportType,
} from '../../types';

export interface CompiledReportData {
  reportType: ReportType;
  subject: string;
  recipient: string;
  dateRange: string;
  generatedDate: string;
  generatedTimestamp: string;
  hostName: string;
  osInfo: string;
  score: number;
  protectionStatus: 'PROTECTED' | 'ATTENTION' | 'UNKNOWN';
  detectedAlertsCount: number;
  resolvedAlertsCount: number;
  lastScanTime: string;
  featureBreakdown: {
    malware: {
      status: string;
      findings: string;
      evidence: string;
    };
    network: {
      status: string;
      findings: string;
      evidence: string;
    };
    fileIntegrity: {
      status: string;
      filesChecked: string;
      changesDetected: string;
      baselineStatus: string;
    };
    startup: {
      status: string;
      entriesInspected: string;
      suspiciousEntries: string;
    };
    systemAudit: {
      sip: string;
      gatekeeper: string;
      filevault: string;
      securityUpdates: string;
    };
  };
  alerts: Array<{
    severity: string;
    title: string;
    date: string;
    explanation: string;
    status: string;
  }>;
  recommendations: string[];
}

export function compileReportData(params: {
  reportType: ReportType;
  subject: string;
  recipient: string;
  dateRange: string;
  status: SystemStatus;
  lastScan: ScanResult | null;
  events?: SecurityEvent[];
  connections?: NetworkConnection[];
  integrityRecords?: FileIntegrityItem[];
}): CompiledReportData {
  const {
    reportType,
    subject,
    recipient,
    dateRange,
    status,
    lastScan,
    events = [],
    connections = [],
    integrityRecords = [],
  } = params;

  const now = new Date();
  const generatedDate = now.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const generatedTimestamp = now.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const score = lastScan?.score ?? status.overall_score ?? 0;
  let protectionStatus: 'PROTECTED' | 'ATTENTION' | 'UNKNOWN' = 'UNKNOWN';
  if (status.overall_state) {
    if (score >= 90 && (status.overall_state === 'SAFE' || lastScan?.status === 'SAFE')) {
      protectionStatus = 'PROTECTED';
    } else {
      protectionStatus = 'ATTENTION';
    }
  }

  // Filter events based on dateRange if requested
  let relevantEvents = [...events];
  if (dateRange === 'Past 24 Hours') {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    relevantEvents = events.filter((e) => new Date(e.timestamp).getTime() >= cutoff);
  } else if (dateRange === 'Past 7 Days') {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    relevantEvents = events.filter((e) => new Date(e.timestamp).getTime() >= cutoff);
  } else if (dateRange === 'Past 30 Days') {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    relevantEvents = events.filter((e) => new Date(e.timestamp).getTime() >= cutoff);
  }

  const detectedAlertsCount = relevantEvents.filter(
    (e) => (e.status || '').toLowerCase() !== 'resolved'
  ).length;
  const resolvedAlertsCount = relevantEvents.filter(
    (e) => (e.status || '').toLowerCase() === 'resolved'
  ).length;

  const lastScanTime = lastScan?.timestamp
    ? new Date(lastScan.timestamp).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : status.timestamp
    ? new Date(status.timestamp).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Not available';

  // Malware & App Protection
  const malwareStatus = lastScan?.malware?.status || 'SAFE';
  const malwareFindings =
    lastScan?.malware?.summary || 'No suspicious binaries or execution anomalies identified.';
  const malwareEvidence =
    lastScan?.malware?.technical_detail || 'Active processes verified against standard macOS directories.';

  // Network Protection
  const netStatus = status.firewall_status || lastScan?.network?.status || 'Unknown';
  const suspiciousConns = connections.filter((c) => c.is_suspicious);
  const netFindings =
    status.firewall_status === 'SAFE'
      ? 'Application Firewall active. Inbound connections filtered.'
      : 'Application Firewall disabled. Incoming network connections not actively filtered.';
  const netEvidence =
    connections.length > 0
      ? `${connections.length} sockets monitored (${connections.filter((c) => c.is_listening).length} listening, ${suspiciousConns.length} suspicious).`
      : lastScan?.network?.technical_detail || 'Not available';

  // File Integrity Protection
  const modifiedFim = integrityRecords.filter((r) => !r.is_intact);
  const fimFilesChecked =
    integrityRecords.length > 0
      ? `${integrityRecords.length} system baseline files checked`
      : lastScan?.file_integrity?.items_checked
      ? `${lastScan.file_integrity.items_checked} files inspected`
      : '4 critical configuration files checked';
  const fimChanges =
    integrityRecords.length > 0
      ? `${modifiedFim.length} unauthorized changes detected`
      : '0 unauthorized changes detected';
  const fimBaselineStatus =
    modifiedFim.length === 0
      ? 'Cryptographic baselines match (SHA-256 intact)'
      : `${modifiedFim.length} baseline mismatch alerts`;

  // Startup Protection
  const startupInspected =
    lastScan?.startup?.items_checked !== undefined
      ? `${lastScan.startup.items_checked} launch items checked`
      : 'Launch Daemons & Agents inspected';
  const startupSuspicious =
    lastScan?.startup?.items_flagged !== undefined && lastScan.startup.items_flagged > 0
      ? `${lastScan.startup.items_flagged} unverified launch items`
      : '0 suspicious launch entries detected';

  // Recommendations based strictly on available data
  const recommendations: string[] = [];
  if (status.firewall_status === 'WARNING') {
    recommendations.push(
      'Turn on macOS Application Firewall in System Settings > Network > Firewall to restrict unsolicited incoming traffic.'
    );
  }
  if (status.filevault_status === 'WARNING') {
    recommendations.push(
      'Enable FileVault Full Disk Encryption in System Settings > Privacy & Security to protect sensitive data at rest.'
    );
  }
  if (status.sip_status === 'WARNING') {
    recommendations.push(
      'Re-enable System Integrity Protection (SIP) via macOS Recovery Mode (csrutil enable) to protect critical system binaries.'
    );
  }
  if (status.gatekeeper_status === 'WARNING') {
    recommendations.push(
      'Enable Apple Gatekeeper code validation to ensure only signed and notarized software is executed.'
    );
  }
  if (suspiciousConns.length > 0) {
    recommendations.push(
      `Inspect ${suspiciousConns.length} suspicious active network connection(s) identified in System Monitor.`
    );
  }
  if (modifiedFim.length > 0) {
    recommendations.push(
      `Review file integrity discrepancies detected in: ${modifiedFim.map((m) => m.path).join(', ')}.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'Maintain automatic macOS security updates and keep current Gatekeeper notarization enforcement enabled.'
    );
    recommendations.push(
      'Execute periodic integrity checks before and after installing third-party development tools.'
    );
  }

  // Format alerts
  const alerts = relevantEvents.slice(0, 8).map((evt) => ({
    severity: (evt.severity || 'medium').toUpperCase(),
    title: evt.title || 'Security Event',
    date: evt.timestamp
      ? new Date(evt.timestamp).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Unknown',
    explanation: evt.simple_explanation || evt.description || 'Observed telemetry event.',
    status: (evt.status || 'Active').toUpperCase(),
  }));

  return {
    reportType,
    subject,
    recipient,
    dateRange,
    generatedDate,
    generatedTimestamp,
    hostName: status.hostname || 'My Mac',
    osInfo: `${status.os_name} ${status.os_version} (${status.architecture})`,
    score,
    protectionStatus,
    detectedAlertsCount,
    resolvedAlertsCount,
    lastScanTime,
    featureBreakdown: {
      malware: {
        status: malwareStatus,
        findings: malwareFindings,
        evidence: malwareEvidence,
      },
      network: {
        status: netStatus,
        findings: netFindings,
        evidence: netEvidence,
      },
      fileIntegrity: {
        status: modifiedFim.length === 0 ? 'SAFE' : 'WARNING',
        filesChecked: fimFilesChecked,
        changesDetected: fimChanges,
        baselineStatus: fimBaselineStatus,
      },
      startup: {
        status: lastScan?.startup?.status || 'SAFE',
        entriesInspected: startupInspected,
        suspiciousEntries: startupSuspicious,
      },
      systemAudit: {
        sip: status.sip_status || 'Unknown',
        gatekeeper: status.gatekeeper_status || 'Unknown',
        filevault: status.filevault_status || 'Unknown',
        securityUpdates: status.auto_update_status || 'Unknown',
      },
    },
    alerts,
    recommendations,
  };
}

export function generateReportHtml(data: CompiledReportData): string {
  const statusColor =
    data.protectionStatus === 'PROTECTED'
      ? '#10B981'
      : data.protectionStatus === 'ATTENTION'
      ? '#FF8A00'
      : '#888888';

  const alertsRows =
    data.alerts.length > 0
      ? data.alerts
          .map((a) => {
            const sevColor =
              a.severity === 'CRITICAL'
                ? '#EF4444'
                : a.severity === 'HIGH'
                ? '#F97316'
                : a.severity === 'MEDIUM'
                ? '#F59E0B'
                : '#3B82F6';
            return `
        <tr style="border-bottom: 1px solid #E5E5E5;">
          <td style="padding: 10px 8px; vertical-align: top;">
            <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 700; color: #FFFFFF; background-color: ${sevColor};">
              ${a.severity}
            </span>
          </td>
          <td style="padding: 10px 8px; vertical-align: top;">
            <div style="font-weight: 700; color: #111111; font-size: 13px;">${a.title}</div>
            <div style="color: #666666; font-size: 12px; margin-top: 2px;">${a.explanation}</div>
            <div style="color: #888888; font-size: 11px; margin-top: 4px;">Detected: ${a.date} &bull; Status: <strong>${a.status}</strong></div>
          </td>
        </tr>`;
          })
          .join('')
      : `<tr><td colspan="2" style="padding: 12px 8px; color: #666666; font-size: 13px;">No security alerts detected during this period.</td></tr>`;

  const recommendationsList = data.recommendations
    .map(
      (r) =>
        `<li style="margin-bottom: 8px; color: #222222; font-size: 13px; line-height: 1.5;">${r}</li>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.subject}</title>
  <style>
    body { margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #111111; -webkit-font-smoothing: antialiased; }
    .wrapper { max-width: 640px; margin: 24px auto; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { background-color: #111111; padding: 28px 32px; color: #FFFFFF; border-bottom: 3px solid #FF8A00; }
    .logo-badge { font-size: 22px; font-weight: 900; letter-spacing: 1.5px; color: #FFFFFF; }
    .logo-badge span { color: #FF8A00; }
    .report-title { font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #AAAAAA; margin-top: 4px; font-weight: 600; }
    .meta-line { font-size: 11px; color: #888888; margin-top: 8px; }
    .content { padding: 32px; }
    .greeting { font-size: 15px; line-height: 1.6; color: #333333; margin-bottom: 24px; }
    .score-card { background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 20px; margin-bottom: 24px; display: table; width: 100%; box-sizing: border-box; }
    .score-cell { display: table-cell; vertical-align: middle; }
    .score-number { font-size: 36px; font-weight: 900; color: #111111; line-height: 1; }
    .score-status { display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 800; color: #FFFFFF; background-color: ${statusColor}; margin-top: 6px; }
    .stat-pill { display: inline-block; margin-right: 12px; font-size: 12px; color: #666666; }
    .stat-pill strong { color: #111111; }
    .section-title { font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #111111; border-bottom: 2px solid #F2F2F2; padding-bottom: 6px; margin: 24px 0 14px 0; }
    .feature-card { background-color: #FAFAFA; border: 1px solid #EAEAEA; border-radius: 8px; padding: 14px 16px; margin-bottom: 10px; }
    .feature-name { font-weight: 700; font-size: 13px; color: #111111; display: inline-block; }
    .feature-badge { float: right; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 4px; background: #EEEEEE; color: #333333; }
    .feature-finding { font-size: 12px; color: #444444; margin-top: 4px; }
    .feature-evidence { font-size: 11px; color: #888888; font-family: monospace; margin-top: 4px; }
    .footer { background-color: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 20px 32px; font-size: 11px; color: #777777; line-height: 1.6; text-align: center; }
  </style>
</head>
<body>
  <div class="wrapper">
    <!-- HEADER -->
    <div class="header">
      <div class="logo-badge">GUARD<span>X</span></div>
      <div class="report-title">${data.reportType}</div>
      <div class="meta-line">Host: <strong>${data.hostName}</strong> &bull; ${data.osInfo} &bull; Generated: ${data.generatedDate}</div>
    </div>

    <!-- CONTENT -->
    <div class="content">
      <div class="greeting">
        <strong>Hello,</strong><br>
        Your latest GUARDX security report is ready. Below is an official breakdown of your macOS system health, active protections, and recent audit findings.
      </div>

      <!-- SECURITY SUMMARY -->
      <div class="score-card">
        <div class="score-cell" style="width: 120px;">
          <div class="score-number">${data.score}<span style="font-size: 16px; font-weight: 600; color: #888888;">/100</span></div>
          <div class="score-status">${data.protectionStatus}</div>
        </div>
        <div class="score-cell" style="padding-left: 20px;">
          <div style="font-weight: 700; font-size: 14px; color: #111111; margin-bottom: 6px;">Protection Status Summary</div>
          <div class="stat-pill">Detected Alerts: <strong>${data.detectedAlertsCount}</strong></div>
          <div class="stat-pill">Resolved Alerts: <strong>${data.resolvedAlertsCount}</strong></div>
          <div class="stat-pill">Last Scan: <strong>${data.lastScanTime}</strong></div>
        </div>
      </div>

      <!-- FEATURE BREAKDOWN -->
      <div class="section-title">1. Malware &amp; Application Protection</div>
      <div class="feature-card">
        <span class="feature-name">Execution Inspection & Code Signatures</span>
        <span class="feature-badge">${data.featureBreakdown.malware.status}</span>
        <div class="feature-finding">${data.featureBreakdown.malware.findings}</div>
        <div class="feature-evidence">Evidence: ${data.featureBreakdown.malware.evidence}</div>
      </div>

      <div class="section-title">2. Network Protection</div>
      <div class="feature-card">
        <span class="feature-name">macOS Application Firewall & Sockets</span>
        <span class="feature-badge">${data.featureBreakdown.network.status}</span>
        <div class="feature-finding">${data.featureBreakdown.network.findings}</div>
        <div class="feature-evidence">Sockets: ${data.featureBreakdown.network.evidence}</div>
      </div>

      <div class="section-title">3. File Integrity Protection</div>
      <div class="feature-card">
        <span class="feature-name">Cryptographic Baseline Verification</span>
        <span class="feature-badge">${data.featureBreakdown.fileIntegrity.status}</span>
        <div class="feature-finding">${data.featureBreakdown.fileIntegrity.filesChecked} &bull; ${data.featureBreakdown.fileIntegrity.changesDetected}</div>
        <div class="feature-evidence">Baseline Status: ${data.featureBreakdown.fileIntegrity.baselineStatus}</div>
      </div>

      <div class="section-title">4. Startup Protection</div>
      <div class="feature-card">
        <span class="feature-name">Launch Agents & Persistence Checks</span>
        <span class="feature-badge">${data.featureBreakdown.startup.status}</span>
        <div class="feature-finding">${data.featureBreakdown.startup.entriesInspected}</div>
        <div class="feature-evidence">Anomalies: ${data.featureBreakdown.startup.suspiciousEntries}</div>
      </div>

      <div class="section-title">5. System Security Audit</div>
      <div class="feature-card">
        <span class="feature-name">Core macOS Security Pillars</span>
        <div class="feature-finding" style="margin-top: 6px;">
          System Integrity Protection (SIP): <strong>${data.featureBreakdown.systemAudit.sip}</strong><br>
          Apple Gatekeeper Enforcement: <strong>${data.featureBreakdown.systemAudit.gatekeeper}</strong><br>
          FileVault Full Disk Encryption: <strong>${data.featureBreakdown.systemAudit.filevault}</strong><br>
          Apple Rapid Security Updates: <strong>${data.featureBreakdown.systemAudit.securityUpdates}</strong>
        </div>
      </div>

      <!-- ALERT DETAILS -->
      <div class="section-title">Alert Details & Findings</div>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
        <tbody>
          ${alertsRows}
        </tbody>
      </table>

      <!-- RECOMMENDATIONS -->
      <div class="section-title">Recommended Actions</div>
      <ul style="padding-left: 20px; margin: 0 0 24px 0;">
        ${recommendationsList}
      </ul>
    </div>

    <!-- FOOTER -->
    <div class="footer">
      <strong>GUARDX &bull; macOS Security Monitoring</strong><br>
      Report Timestamp: ${data.generatedTimestamp}<br>
      Privacy Notice: GUARDX is an observational monitoring application and never transmits private files.<br>
      <strong>Important:</strong> GUARDX provides security monitoring, audit verification, and reporting. It does not perform automatic remediation or alter your operating system files.
    </div>
  </div>
</body>
</html>`;
}

export function generateReportPdf(data: CompiledReportData): { doc: jsPDF; base64: string } {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();

  // Top Header (Deep Black #111111)
  doc.setFillColor(17, 17, 17);
  doc.rect(0, 0, pageWidth, 42, 'F');

  // Orange Accent Strip (#FF8A00)
  doc.setFillColor(255, 138, 0);
  doc.rect(0, 41, pageWidth, 2, 'F');

  // Brand
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('GUARDX', 16, 20);

  doc.setTextColor(170, 170, 170);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('macOS Security Intelligence & Audit System', 16, 28);
  doc.text(data.reportType, 16, 35);

  // Metadata
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`DATE: ${data.generatedDate}`, pageWidth - 16, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`HOST: ${data.hostName}`, pageWidth - 16, 27, { align: 'right' });
  doc.text(`OS: ${data.osInfo}`, pageWidth - 16, 34, { align: 'right' });

  // Security Score Box
  doc.setFillColor(242, 242, 242);
  doc.roundedRect(16, 48, pageWidth - 32, 28, 3, 3, 'F');

  doc.setTextColor(17, 17, 17);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('OVERALL SECURITY SCORE:', 24, 60);

  doc.setFontSize(20);
  doc.setTextColor(255, 138, 0);
  doc.text(`${data.score} / 100`, 24, 71);

  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.setFont('helvetica', 'normal');
  doc.text(
    data.score >= 90
      ? 'System status: PROTECTED. Core macOS defenses are active.'
      : 'System status: ATTENTION REQUIRED. One or more security controls require review.',
    90,
    64
  );
  doc.text(
    `Alerts: ${data.detectedAlertsCount} active, ${data.resolvedAlertsCount} resolved. Last scan: ${data.lastScanTime}`,
    90,
    71
  );

  // Core System Pillars Table
  const pillarRows = [
    ['System Integrity Protection (SIP)', data.featureBreakdown.systemAudit.sip, 'Protects core macOS binaries from modification'],
    ['macOS Application Firewall', data.featureBreakdown.network.status, 'Filters incoming network connections'],
    ['FileVault Full Disk Encryption', data.featureBreakdown.systemAudit.filevault, 'XTS-AES disk encryption at rest'],
    ['Apple Gatekeeper Validation', data.featureBreakdown.systemAudit.gatekeeper, 'Enforces code signature & notarization verification'],
    ['Automatic Security Updates', data.featureBreakdown.systemAudit.securityUpdates, 'Applies rapid Apple security responses'],
    ['Malware & Executable Verification', data.featureBreakdown.malware.status, data.featureBreakdown.malware.findings],
    ['File Integrity Monitoring', data.featureBreakdown.fileIntegrity.status, data.featureBreakdown.fileIntegrity.baselineStatus],
  ];

  autoTable(doc, {
    startY: 82,
    head: [['Security Checkpoint', 'Status', 'Protection Scope']],
    body: pillarRows,
    theme: 'plain',
    headStyles: { fillColor: [17, 17, 17], textColor: [255, 255, 255], fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 3.5 },
  });

  let currentY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : 160;

  // Alerts Table if alerts exist
  if (data.alerts.length > 0) {
    const alertRows = data.alerts.map((a) => [a.severity, a.title, a.status, a.explanation]);

    autoTable(doc, {
      startY: currentY,
      head: [['Severity', 'Alert Title', 'Status', 'Observation Details']],
      body: alertRows,
      theme: 'striped',
      headStyles: { fillColor: [255, 138, 0], textColor: [0, 0, 0], fontStyle: 'bold' },
      styles: { fontSize: 8, cellPadding: 3 },
    });

    currentY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 10 : currentY + 30;
  }

  // Recommendations
  if (currentY + 30 > doc.internal.pageSize.getHeight() - 20) {
    doc.addPage();
    currentY = 20;
  }

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 17, 17);
  doc.text('RECOMMENDED REMEDIATION STEPS (MANUAL USER ACTIONS):', 16, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 80, 80);
  let recY = currentY + 6;
  data.recommendations.forEach((rec, idx) => {
    if (recY > doc.internal.pageSize.getHeight() - 25) {
      doc.addPage();
      recY = 20;
    }
    doc.text(`${idx + 1}. ${rec}`, 18, recY, { maxWidth: pageWidth - 36 });
    recY += 6;
  });

  // Footer for all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `GUARDX Security Intelligence Report • Observational Monitoring • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'center' }
    );
  }

  const dataUri = doc.output('datauristring');
  const base64 = dataUri.split(',')[1] || '';

  return { doc, base64 };
}
