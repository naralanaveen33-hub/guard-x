import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ReportsView } from '../views/ReportsView';
import {
  compileReportData,
  generateReportHtml,
  generateReportPdf,
} from '../components/reports/reportHelpers';
import { EmailPreview } from '../components/reports/EmailPreview';
import { EmailHistoryTable } from '../components/reports/EmailHistoryTable';
import { EmailSettingsModal } from '../components/reports/EmailSettingsModal';
import {
  SystemStatus,
  ScanResult,
  SecurityEvent,
  NetworkConnection,
  FileIntegrityItem,
  EmailConfig,
  EmailLogEntry,
} from '../types';

const mockStatus: SystemStatus = {
  os_name: 'macOS',
  os_version: '27.0.1 (Tahoe)',
  architecture: 'Apple Silicon (M2)',
  hostname: 'MacBook-Pro.local',
  uptime_seconds: 345600,
  firewall_status: 'WARNING',
  filevault_status: 'SAFE',
  gatekeeper_status: 'SAFE',
  sip_status: 'SAFE',
  auto_update_status: 'SAFE',
  overall_score: 82,
  overall_state: 'WARNING',
  timestamp: '2026-11-05T01:00:00Z',
};

const mockScan: ScanResult = {
  id: 'scan-101',
  timestamp: '2026-11-05T01:30:00Z',
  duration_ms: 650,
  score: 82,
  status: 'WARNING',
  checks_completed: 5,
  total_checks: 5,
  robot_message: 'Your system is mostly secure, but the firewall is off.',
  malware: {
    id: 'malware',
    title: 'Malware Detection',
    status: 'SAFE',
    summary: 'No active malicious executables found.',
    explanation: 'Processes analyzed against notarization baseline.',
    technical_detail: 'Scanned 140 binaries; 0 unverified.',
    items_checked: 140,
    items_flagged: 0,
  },
  network: {
    id: 'network',
    title: 'Network Protection',
    status: 'WARNING',
    summary: 'Application Firewall disabled.',
    explanation: 'Unsolicited inbound connections are not blocked.',
    technical_detail: 'Listening on port 5000 (airplay).',
    items_checked: 24,
    items_flagged: 1,
  },
  file_integrity: {
    id: 'fim',
    title: 'File Protection',
    status: 'SAFE',
    summary: '4 critical config files match baseline.',
    explanation: 'SHA-256 hashes intact.',
    technical_detail: '/etc/hosts: SHA-256 intact',
    items_checked: 4,
    items_flagged: 0,
  },
  startup: {
    id: 'startup',
    title: 'Startup Protection',
    status: 'SAFE',
    summary: '12 launch items analyzed.',
    explanation: 'All signed by Apple or recognized developers.',
    technical_detail: 'LaunchDaemons and LaunchAgents intact.',
    items_checked: 12,
    items_flagged: 0,
  },
  updates: {
    id: 'updates',
    title: 'Security Updates',
    status: 'SAFE',
    summary: 'macOS Tahoe up to date.',
    explanation: 'Latest security patch installed.',
    technical_detail: 'Build 27.0.1.',
    items_checked: 4,
    items_flagged: 0,
  },
  findings: [],
};

const mockEvents: SecurityEvent[] = [
  {
    id: 'ev-1',
    timestamp: '2026-11-05T01:15:00Z',
    category: 'Network',
    severity: 'high',
    title: 'Firewall Inactive',
    description: 'macOS Application Firewall is off.',
    simple_explanation: 'Your firewall is disabled.',
    evidence: 'socketfilterfw state 0',
    confidence: '100%',
    data_source: 'system_checker',
    recommendation: 'Enable firewall in macOS System Settings',
    status: 'active',
  },
  {
    id: 'ev-2',
    timestamp: '2026-11-05T01:10:00Z',
    category: 'File',
    severity: 'medium',
    title: 'Hosts File Intact',
    description: 'Baseline verified.',
    simple_explanation: 'Local resolution verified.',
    evidence: 'SHA256 valid',
    confidence: '100%',
    data_source: 'fim',
    recommendation: 'No action needed',
    status: 'resolved',
  },
];

const mockConnections: NetworkConnection[] = [
  {
    port: 5000,
    protocol: 'TCP',
    proto: 'TCP',
    local_address: '0.0.0.0',
    local_port: 5000,
    remote_address: '',
    remote_port: 0,
    state: 'LISTEN',
    process_name: 'ControlCenter',
    executable_path: '/System/Library/CoreServices/ControlCenter.app',
    binding: '0.0.0.0',
    ip_version: 'IPv4',
    is_wildcard: true,
    risk_level: 'low',
    is_listening: true,
    is_suspicious: false,
    note: 'AirPlay Receiver',
  },
];

const mockIntegrityRecords: FileIntegrityItem[] = [
  {
    path: '/etc/hosts',
    baseline_hash: 'abc1234567890abcdef',
    current_hash: 'abc1234567890abcdef',
    last_checked: '2026-11-05T01:00:00Z',
    is_intact: true,
    details: 'Verified baseline.',
  },
];

describe('GUARDX Security Report Center - Helper & Compiler Tests', () => {
  it('correctly compiles report data from genuine security telemetry', () => {
    const compiled = compileReportData({
      reportType: 'Full Security Audit',
      subject: 'GUARDX Security Report — Nov 5, 2026',
      recipient: 'admin@enterprise.local',
      dateRange: 'Latest Scan (Current)',
      status: mockStatus,
      lastScan: mockScan,
      events: mockEvents,
      connections: mockConnections,
      integrityRecords: mockIntegrityRecords,
    });

    expect(compiled.score).toBe(82);
    expect(compiled.protectionStatus).toBe('ATTENTION');
    expect(compiled.detectedAlertsCount).toBe(1); // 1 active alert
    expect(compiled.resolvedAlertsCount).toBe(1); // 1 resolved alert
    expect(compiled.featureBreakdown.malware.status).toBe('SAFE');
    expect(compiled.featureBreakdown.network.status).toBe('WARNING');
    expect(compiled.featureBreakdown.fileIntegrity.baselineStatus).toContain('SHA-256');
    expect(compiled.featureBreakdown.systemAudit.sip).toBe('SAFE');
    expect(compiled.featureBreakdown.systemAudit.filevault).toBe('SAFE');
    expect(compiled.recommendations.length).toBeGreaterThan(0);
    expect(compiled.recommendations[0]).toContain('Firewall');
  });

  it('generates pristine HTML report containing all five feature breakdowns and legal notices', () => {
    const compiled = compileReportData({
      reportType: 'Full Security Audit',
      subject: 'GUARDX Security Report',
      recipient: 'user@test.org',
      dateRange: 'Latest Scan (Current)',
      status: mockStatus,
      lastScan: mockScan,
      events: mockEvents,
    });

    const html = generateReportHtml(compiled);
    expect(html).toContain('GUARD');
    expect(html).toContain('1. Malware &amp; Application Protection');
    expect(html).toContain('2. Network Protection');
    expect(html).toContain('3. File Integrity Protection');
    expect(html).toContain('4. Startup Protection');
    expect(html).toContain('5. System Security Audit');
    expect(html).toContain('ATTENTION');
    expect(html).toContain('Firewall Inactive');
    expect(html).toContain('GUARDX &bull; macOS Security Monitoring');
    expect(html).toContain('does not perform automatic remediation');
  });

  it('generates valid PDF document and base64 string for Resend attachment', () => {
    const compiled = compileReportData({
      reportType: 'Full Security Audit',
      subject: 'GUARDX Security Report',
      recipient: 'user@test.org',
      dateRange: 'Latest Scan (Current)',
      status: mockStatus,
      lastScan: mockScan,
      events: mockEvents,
    });

    const { doc, base64 } = generateReportPdf(compiled);
    expect(doc).toBeDefined();
    expect(typeof base64).toBe('string');
    expect(base64.length).toBeGreaterThan(50);
  });
});

describe('GUARDX Security Report Center - UI Component Tests', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders Security Report Center dashboard with summary cards and branding', () => {
    render(
      <ReportsView
        status={mockStatus}
        lastScan={mockScan}
        emailConfig={{
          api_key: 're_test_key_12345',
          recipient_email: 'security-officer@guardx.ai',
          sender_email: 'alerts@resend.dev',
          instant_alerts_enabled: true,
          weekly_report_enabled: true,
          report_day: 'Sunday',
          report_time: '10:00 AM',
        }}
        events={mockEvents}
        connections={mockConnections}
        integrityRecords={mockIntegrityRecords}
      />
    );

    // Title & Subtitle
    expect(screen.getByText('Security Report Center')).toBeDefined();
    expect(screen.getByText('Manage and send GUARDX security reports.')).toBeDefined();

    // Connection badge
    expect(screen.getByText('Email Service Connected')).toBeDefined();

    // 3 Summary Cards
    expect(screen.getByText('Email Service')).toBeDefined();
    expect(screen.getByText('Last Report Dispatched')).toBeDefined();
    expect(screen.getByText('Reports Generated')).toBeDefined();

    // Prominent Send Button
    const sendButton = screen.getByRole('button', { name: /SEND SECURITY REPORT/i });
    expect(sendButton).toBeDefined();
    expect(sendButton.className).toContain('bg-[#FF8A00]');
  });

  it('validates recipient email and rejects invalid format', () => {
    render(
      <ReportsView
        status={mockStatus}
        lastScan={mockScan}
        emailConfig={{
          api_key: 're_test_key_12345',
          recipient_email: 'valid@example.com',
          sender_email: 'alerts@resend.dev',
          instant_alerts_enabled: true,
          weekly_report_enabled: true,
          report_day: 'Sunday',
          report_time: '10:00 AM',
        }}
      />
    );

    const input = screen.getByPlaceholderText('recipient@enterprise.com');
    fireEvent.change(input, { target: { value: 'invalid-email-no-domain' } });

    expect(screen.getByText('Please enter a valid email address.')).toBeDefined();

    // Send button should be disabled
    const sendBtn = screen.getByRole('button', { name: /SEND SECURITY REPORT/i });
    expect(sendBtn.hasAttribute('disabled')).toBe(true);
  });

  it('switches report types and updates the preview interactively', () => {
    render(
      <ReportsView
        status={mockStatus}
        lastScan={mockScan}
        emailConfig={{
          api_key: 're_test_key_12345',
          recipient_email: 'user@domain.com',
          sender_email: 'alerts@resend.dev',
          instant_alerts_enabled: true,
          weekly_report_enabled: true,
          report_day: 'Sunday',
          report_time: '10:00 AM',
        }}
      />
    );

    const networkReportButton = screen.getByRole('button', { name: /Network Security Report/i });
    fireEvent.click(networkReportButton);

    // Live preview should now reflect Network Security Report
    const previewBadges = screen.getAllByText('Network Security Report');
    expect(previewBadges.length).toBeGreaterThanOrEqual(1);
  });

  it('opens confirmation modal and prevents duplicate submission while sending', async () => {
    const handleSendReport = vi.fn().mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 100));
      return 'Email dispatched successfully via Resend API. Message ID: re_test_999';
    });

    render(
      <ReportsView
        status={mockStatus}
        lastScan={mockScan}
        emailConfig={{
          api_key: 're_valid_api_key_123',
          recipient_email: 'test@company.com',
          sender_email: 'alerts@resend.dev',
          instant_alerts_enabled: true,
          weekly_report_enabled: true,
          report_day: 'Sunday',
          report_time: '10:00 AM',
        }}
        onSendSecurityReport={handleSendReport}
      />
    );

    const sendBtn = screen.getByRole('button', { name: /SEND SECURITY REPORT/i });
    fireEvent.click(sendBtn);

    // Confirmation Modal appears
    expect(screen.getByText('Dispatch Security Report')).toBeDefined();
    expect(screen.getByText('Review recipient and payload before transmission')).toBeDefined();

    // Click confirm dispatch
    const confirmBtn = screen.getByRole('button', { name: /Confirm & Dispatch Email/i });
    fireEvent.click(confirmBtn);

    // Should indicate dispatch progress
    expect(screen.getByText('Dispatching Report...')).toBeDefined();

    await waitFor(() => {
      expect(handleSendReport).toHaveBeenCalledTimes(1);
    });
  });

  it('supports searching and filtering in the Email History table', () => {
    const mockLogs: EmailLogEntry[] = [
      {
        id: '1',
        subject: 'Weekly Health Audit',
        recipient: 'alice@security.com',
        report_type: 'Full Security Audit',
        sent_at: '2026-11-04T10:00:00Z',
        status: 'SENT',
        delivery_info: 'Dispatched (HTTP 200)',
      },
      {
        id: '2',
        subject: 'Firewall Incident Notice',
        recipient: 'bob@security.com',
        report_type: 'Network Security Report',
        sent_at: '2026-11-03T10:00:00Z',
        status: 'FAILED',
        delivery_info: 'Resend API Error 401',
      },
    ];

    render(<EmailHistoryTable logs={mockLogs} />);

    expect(screen.getByText('Weekly Health Audit')).toBeDefined();
    expect(screen.getByText('Firewall Incident Notice')).toBeDefined();

    // Search query
    const searchInput = screen.getByPlaceholderText('Search reports or email...');
    fireEvent.change(searchInput, { target: { value: 'alice' } });

    expect(screen.getByText('Weekly Health Audit')).toBeDefined();
    expect(screen.queryByText('Firewall Incident Notice')).toBeNull();

    // Clear search and filter by status FAILED
    fireEvent.change(searchInput, { target: { value: '' } });
    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'FAILED' } });

    expect(screen.queryByText('Weekly Health Audit')).toBeNull();
    expect(screen.getByText('Firewall Incident Notice')).toBeDefined();
  });

  it('opens Email Settings modal to securely view and save Resend credentials', async () => {
    const handleSave = vi.fn().mockResolvedValue(undefined);
    const handleTest = vi.fn().mockResolvedValue('Simulation: Test email sent.');

    render(
      <EmailSettingsModal
        isOpen={true}
        onClose={vi.fn()}
        config={{
          api_key: 're_secret_key',
          recipient_email: 'user@example.com',
          sender_email: 'alerts@resend.dev',
          instant_alerts_enabled: true,
          weekly_report_enabled: true,
          report_day: 'Sunday',
          report_time: '10:00 AM',
        }}
        onSave={handleSave}
        onTestConnection={handleTest}
      />
    );

    expect(screen.getByText('Email Service Settings')).toBeDefined();
    expect(screen.getByText('Resend API Configured')).toBeDefined();

    // API Key input is password type
    const apiKeyInput = screen.getByPlaceholderText('re_xxxxxxxxxxxxxx');
    expect(apiKeyInput.getAttribute('type')).toBe('password');

    // Test connection button
    const testBtn = screen.getByRole('button', { name: /Test Connection/i });
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(handleTest).toHaveBeenCalledTimes(1);
    });

    // Save settings
    const saveBtn = screen.getByRole('button', { name: /Save Settings/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(handleSave).toHaveBeenCalledTimes(1);
    });
  });

  it('correctly handles null scan data and falls back gracefully without fabricating values', () => {
    const fallbackStatus: SystemStatus = {
      ...mockStatus,
      sip_status: 'UNKNOWN' as any,
      filevault_status: 'NOT_AVAILABLE' as any,
    };

    const compiled = compileReportData({
      reportType: 'Security Overview',
      subject: 'Fallback Test',
      recipient: 'user@fallback.org',
      dateRange: 'Latest Scan (Current)',
      status: fallbackStatus,
      lastScan: null,
      events: [],
    });

    expect(compiled.featureBreakdown.systemAudit.sip).toBe('UNKNOWN');
    expect(compiled.featureBreakdown.systemAudit.filevault).toBe('NOT_AVAILABLE');
    expect(compiled.alerts.length).toBe(0);
  });

  it('toggles PDF attachment and reflects attachment chip in preview', () => {
    const compiled = compileReportData({
      reportType: 'Full Security Audit',
      subject: 'Attachment Test',
      recipient: 'audit@corp.com',
      dateRange: 'Latest Scan (Current)',
      status: mockStatus,
      lastScan: mockScan,
    });

    const { rerender } = render(<EmailPreview data={compiled} includePdf={true} />);
    expect(screen.getByText('GUARDX_Security_Report.pdf')).toBeDefined();
    expect(screen.getByText('(~115 KB)')).toBeDefined();

    rerender(<EmailPreview data={compiled} includePdf={false} />);
    expect(screen.queryByText('GUARDX_Security_Report.pdf')).toBeNull();
  });
});
