import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { OverviewView } from '../views/OverviewView';
import { SystemMonitorView } from '../views/SystemMonitorView';
import { ThreatDetectionView } from '../views/ThreatDetectionView';
import { SystemStatus, ScanResult, SecurityEvent } from '../types';

const safeFirewallStatus: SystemStatus = {
  os_name: 'macOS',
  os_version: '15.1',
  architecture: 'arm64',
  hostname: 'TestMac.local',
  uptime_seconds: 1000,
  firewall_status: 'SAFE',
  filevault_status: 'SAFE',
  gatekeeper_status: 'SAFE',
  sip_status: 'SAFE',
  auto_update_status: 'SAFE',
  overall_score: 100,
  overall_state: 'SAFE',
  timestamp: '2026-11-30T00:00:00Z',
};

describe('GUARDX Security & Bug Regression Tests', () => {
  it('OverviewView preserves actual scan score instead of forcing 100 when firewall is SAFE', () => {
    const scanWithIssue: ScanResult = {
      id: 'scan-reg-1',
      timestamp: '2026-11-30T00:00:00Z',
      duration_ms: 500,
      score: 75,
      status: 'WARNING',
      checks_completed: 5,
      total_checks: 5,
      findings: [],
      robot_message: 'Attention required on File Protection.',
    };

    render(
      <OverviewView
        status={safeFirewallStatus}
        lastScan={scanWithIssue}
        events={[]}
        onStartScan={() => {}}
        isScanning={false}
        onNavigateTab={() => {}}
      />
    );

    expect(screen.queryByText('ATTENTION REQUIRED')).toBeTruthy();
  });

  it('SystemMonitorView displays MODIFIED for tampered files, Unsigned for unsigned apps, and Startup tab', () => {
    render(
      <SystemMonitorView
        connections={[]}
        processes={[]}
        privacyItems={[]}
        apps={[
          {
            name: 'UntrustedTool.app',
            bundle_id: 'com.test.untrusted',
            path: '/Applications/UntrustedTool.app',
            version: '1.0',
            is_signed: false,
            authority: 'Unsigned / Invalid Signature',
            architecture: 'arm64',
          },
        ]}
        integrityRecords={[
          {
            path: '/etc/hosts',
            baseline_hash: 'aaaa1111',
            current_hash: 'bbbb2222',
            last_checked: '2026-11-30T00:00:00Z',
            is_intact: false,
            details: 'WARNING: File hash differs from baseline.',
          },
        ]}
        startupItems={[
          {
            name: 'SuspiciousAgent',
            label: 'com.test.suspicious',
            path: '/Users/test/Library/LaunchAgents/com.test.suspicious.plist',
            target_executable: '/tmp/evil_agent',
            exists: false,
            is_signed: false,
            authority: 'Binary Not Found on Disk',
            is_suspicious: true,
            location_type: 'User LaunchAgent',
          },
        ]}
        onRefreshNetwork={async () => {}}
        onRefreshApps={async () => {}}
        onCheckIntegrity={async () => {}}
        onAddIntegrityTarget={async () => {}}
      />
    );

    // Check Integrity tab shows MODIFIED
    fireEvent.click(screen.getByText('Integrity'));
    expect(screen.getByText('MODIFIED')).toBeTruthy();
    expect(screen.queryByText('INTACT')).toBeNull();

    // Check Apps tab shows Unsigned / Invalid
    fireEvent.click(screen.getByText('Apps'));
    expect(screen.getByText('Unsigned / Invalid')).toBeTruthy();
    expect(screen.queryByText('Apple Signed')).toBeNull();

    // Check Startup tab renders startup item
    fireEvent.click(screen.getByText('Startup'));
    expect(screen.getByText('SuspiciousAgent')).toBeTruthy();
    expect(screen.getByText('SUSPICIOUS')).toBeTruthy();
  });

  it('ThreatDetectionView invokes wired onExplainEvent and onSendAlertEmail handlers', () => {
    const onExplain = vi.fn().mockResolvedValue('Plain English explanation.');
    const onSendEmail = vi.fn().mockResolvedValue('Sent');

    const ev: SecurityEvent = {
      id: 'ev-reg-1',
      timestamp: '2026-11-30T00:00:00Z',
      category: 'File Protection',
      severity: 'high',
      title: 'File Integrity Mismatch',
      description: 'Hash mismatch on /etc/hosts',
      simple_explanation: 'File changed',
      evidence: 'Baseline != Current',
      confidence: 'High',
      data_source: 'FIM',
      recommendation: 'Check /etc/hosts',
      status: 'Detected',
    };

    render(
      <ThreatDetectionView
        events={[ev]}
        onExplainEvent={onExplain}
        onSendAlertEmail={onSendEmail}
      />
    );

    fireEvent.click(screen.getByText('Explain with AI'));
    expect(onExplain).toHaveBeenCalledWith('File Integrity Mismatch', 'Baseline != Current');

    fireEvent.click(screen.getByText('Send Alert Email'));
    expect(onSendEmail).toHaveBeenCalledWith('ev-reg-1');
  });
});
