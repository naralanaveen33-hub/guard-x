import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { OverviewView } from '../views/OverviewView';
import { SettingsView } from '../views/SettingsView';
import { Navbar } from '../components/Navbar';
import { SystemStatus, SecurityEvent } from '../types';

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
  overall_score: 80,
  overall_state: 'WARNING',
  timestamp: new Date().toISOString(),
};

const mockEvents: SecurityEvent[] = [
  {
    id: 'ev-1',
    timestamp: new Date().toISOString(),
    category: 'Network',
    severity: 'high',
    title: 'Application Firewall Disabled',
    description: 'Incoming connections are not filtered.',
    simple_explanation: 'Your firewall is off.',
    evidence: 'socket listening',
    confidence: '100%',
    data_source: 'socketquery',
    recommendation: 'Enable firewall in Settings',
    status: 'active',
  },
  {
    id: 'ev-2',
    timestamp: new Date().toISOString(),
    category: 'Integrity',
    severity: 'medium',
    title: 'System Hosts File Checked',
    description: 'Verified standard localhost resolution.',
    simple_explanation: 'Hosts file intact.',
    evidence: 'SHA256 valid',
    confidence: '100%',
    data_source: 'fim',
    recommendation: 'No action needed',
    status: 'active',
  },
  {
    id: 'ev-3',
    timestamp: new Date().toISOString(),
    category: 'Account',
    severity: 'low',
    title: 'Audit Session Validated',
    description: 'Single authenticated console user detected.',
    simple_explanation: 'Active login is verified.',
    evidence: 'console session 0',
    confidence: '100%',
    data_source: 'auth_log',
    recommendation: 'No action needed',
    status: 'active',
  },
  {
    id: 'ev-4',
    timestamp: new Date().toISOString(),
    category: 'App',
    severity: 'low',
    title: 'Extra Alert',
    description: 'This is the 4th alert and should not appear in top 3.',
    simple_explanation: 'Extra alert.',
    evidence: 'evidence',
    confidence: '100%',
    data_source: 'app_monitor',
    recommendation: 'No action',
    status: 'active',
  },
];

describe('GUARDX Minimal Redesign - Dashboard Tests', () => {
  it('renders exactly the 6 required dashboard elements', () => {
    const handleStartScan = vi.fn();
    const handleNavigate = vi.fn();
    const handleOpenCompanion = vi.fn();

    render(
      <OverviewView
        status={mockStatus}
        lastScan={null}
        events={mockEvents}
        onStartScan={handleStartScan}
        isScanning={false}
        onNavigateTab={handleNavigate}
        onOpenCompanion={handleOpenCompanion}
        companionActive={true}
      />
    );

    // 1. GUARDX Branding
    expect(screen.getAllByText(/GUARD/).length).toBeGreaterThanOrEqual(1);

    // 2. Overall Security Status
    expect(screen.getByText('ATTENTION REQUIRED')).toBeDefined();

    // 3. Security Score
    expect(screen.getByText('80')).toBeDefined();
    expect(screen.getByText('/ 100')).toBeDefined();

    // 4. One large orange SCAN NOW button
    const scanButton = screen.getByRole('button', { name: /SCAN NOW/i });
    expect(scanButton).toBeDefined();
    expect(scanButton.className).toContain('bg-[#FF8A00]');

    fireEvent.click(scanButton);
    expect(handleStartScan).toHaveBeenCalledTimes(1);

    // 5. Three most recent security alerts (and only 3)
    expect(screen.getByText('Application Firewall Disabled')).toBeDefined();
    expect(screen.getByText('System Hosts File Checked')).toBeDefined();
    expect(screen.getByText('Audit Session Validated')).toBeDefined();
    // 4th alert should NOT be in the recent alerts list
    expect(screen.queryByText('Extra Alert')).toBeNull();

    // 6. Floating Companion Access
    expect(screen.getByText('Floating Companion')).toBeDefined();
    const companionButton = screen.getByRole('button', { name: /Summon Desktop Companion|Launch Companion|Interact with Companion/i });
    expect(companionButton).toBeDefined();
    fireEvent.click(companionButton);
    expect(handleOpenCompanion).toHaveBeenCalledTimes(1);
  });
});

describe('GUARDX Minimal Redesign - Settings Tests (Exactly Four)', () => {
  it('renders exactly four settings and saves immediately on change', () => {
    const onToggleTheme = vi.fn();
    const onToggleCompanion = vi.fn();
    const onToggleSound = vi.fn();
    const onToggleLaunchAtStartup = vi.fn();

    const { rerender } = render(
      <SettingsView
        theme="dark"
        onToggleTheme={onToggleTheme}
        companionEnabled={true}
        onToggleCompanion={onToggleCompanion}
        soundEnabled={true}
        onToggleSound={onToggleSound}
        launchAtStartup={true}
        onToggleLaunchAtStartup={onToggleLaunchAtStartup}
      />
    );

    // Setting 1. Appearance: Light / Dark
    expect(screen.getByText('Appearance')).toBeDefined();
    const lightButton = screen.getByRole('button', { name: 'Light' });
    const darkButton = screen.getByRole('button', { name: 'Dark' });
    expect(lightButton).toBeDefined();
    expect(darkButton).toBeDefined();

    fireEvent.click(lightButton);
    expect(onToggleTheme).toHaveBeenCalledWith('light');

    // Setting 2. Floating Companion: ON / OFF
    expect(screen.getByText('Floating Companion')).toBeDefined();
    const companionSwitch = screen.getByRole('switch', { name: 'Floating Companion' });
    expect(companionSwitch).toBeDefined();
    expect(companionSwitch.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(companionSwitch);
    expect(onToggleCompanion).toHaveBeenCalledWith(false);

    // Setting 3. Sound: ON / OFF
    expect(screen.getByText('Sound')).toBeDefined();
    const soundSwitch = screen.getByRole('switch', { name: 'Sound' });
    expect(soundSwitch).toBeDefined();
    expect(soundSwitch.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(soundSwitch);
    expect(onToggleSound).toHaveBeenCalledWith(false);

    // Setting 4. Launch at Startup: ON / OFF
    expect(screen.getByText('Launch at Startup')).toBeDefined();
    const startupSwitch = screen.getByRole('switch', { name: 'Launch at Startup' });
    expect(startupSwitch).toBeDefined();
    expect(startupSwitch.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(startupSwitch);
    expect(onToggleLaunchAtStartup).toHaveBeenCalledWith(false);

    // Test rerender with toggled state to verify OFF state
    rerender(
      <SettingsView
        theme="light"
        onToggleTheme={onToggleTheme}
        companionEnabled={false}
        onToggleCompanion={onToggleCompanion}
        soundEnabled={false}
        onToggleSound={onToggleSound}
        launchAtStartup={false}
        onToggleLaunchAtStartup={onToggleLaunchAtStartup}
      />
    );

    expect(screen.getByRole('switch', { name: 'Floating Companion' }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('switch', { name: 'Sound' }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('switch', { name: 'Launch at Startup' }).getAttribute('aria-checked')).toBe('false');

    // Toggle back to ON
    fireEvent.click(screen.getByRole('switch', { name: 'Floating Companion' }));
    expect(onToggleCompanion).toHaveBeenCalledWith(true);
  });
});

describe('GUARDX Minimal Redesign - Light & Dark Modes', () => {
  it('toggles light and dark mode in Navbar', () => {
    const onToggleTheme = vi.fn();
    const onScanClick = vi.fn();

    const { rerender } = render(
      <Navbar
        score={80}
        overallState="WARNING"
        onScanClick={onScanClick}
        isScanning={false}
        theme="dark"
        onToggleTheme={onToggleTheme}
        unreadAlertsCount={1}
      />
    );

    const themeButton = screen.getByTitle('Switch to Light Mode');
    expect(themeButton).toBeDefined();
    fireEvent.click(themeButton);
    expect(onToggleTheme).toHaveBeenCalledTimes(1);

    rerender(
      <Navbar
        score={80}
        overallState="WARNING"
        onScanClick={onScanClick}
        isScanning={false}
        theme="light"
        onToggleTheme={onToggleTheme}
        unreadAlertsCount={1}
      />
    );

    expect(screen.getByTitle('Switch to Dark Mode')).toBeDefined();
  });
});
