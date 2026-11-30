import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Sidebar, NavTab } from './components/Sidebar';
import { OverviewView } from './views/OverviewView';
import { ScannerView } from './views/ScannerView';
import { ThreatDetectionView } from './views/ThreatDetectionView';
import { SystemMonitorView } from './views/SystemMonitorView';
import { ReportsView } from './views/ReportsView';
import { SettingsView } from './views/SettingsView';
import { tauriBridge } from './services/tauriBridge';
import { soundEffects } from './services/soundEffects';
import {
  AvatarStorage,
  CompanionSettings,
  DEFAULT_COMPANION_SETTINGS,
} from './components/companion';
import {
  SystemStatus,
  ScanResult,
  SecurityEvent,
  AppInfo,
  ProcessInfo,
  NetworkConnection,
  PrivacyItem,
  FileIntegrityItem,
  EmailConfig,
  StartupItemInfo,
} from './types';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<NavTab>('overview');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('guardx_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    }
    return 'dark';
  });
  const [isScanning, setIsScanning] = useState(false);

  // Companion Settings (Desktop Floating Companion, Sound, Startup)
  const [companionSettings, setCompanionSettings] = useState<CompanionSettings>(DEFAULT_COMPANION_SETTINGS);

  // Core Data States
  const [systemStatus, setSystemStatus] = useState<SystemStatus>({
    os_name: 'macOS',
    os_version: '27.0.1 (Tahoe / Darwin 27.0.0)',
    architecture: 'Apple Silicon (M2)',
    hostname: 'MacBook-Pro.local',
    uptime_seconds: 345600,
    firewall_status: 'SAFE',
    filevault_status: 'SAFE',
    gatekeeper_status: 'SAFE',
    sip_status: 'SAFE',
    auto_update_status: 'SAFE',
    overall_score: 95,
    overall_state: 'SAFE',
    timestamp: new Date().toISOString(),
  });

  const [lastScan, setLastScan] = useState<ScanResult | null>(null);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [apps, setApps] = useState<AppInfo[]>([]);
  const [processes, setProcesses] = useState<ProcessInfo[]>([]);
  const [connections, setConnections] = useState<NetworkConnection[]>([]);
  const [privacyItems, setPrivacyItems] = useState<PrivacyItem[]>([]);
  const [integrityRecords, setIntegrityRecords] = useState<FileIntegrityItem[]>([]);
  const [startupItems, setStartupItems] = useState<StartupItemInfo[]>([]);
  const [emailConfig, setEmailConfig] = useState<EmailConfig>({
    api_key: '',
    recipient_email: 'user@example.com',
    sender_email: 'alerts@resend.dev',
    instant_alerts_enabled: true,
    weekly_report_enabled: true,
    report_day: 'Sunday',
    report_time: '10:00 AM',
  });

  const [isLoadingNetwork, setIsLoadingNetwork] = useState(false);
  const [isLoadingApps, setIsLoadingApps] = useState(false);
  const [isLoadingIntegrity, setIsLoadingIntegrity] = useState(false);

  // Apply Theme on load and change
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('guardx_theme', theme);
  }, [theme]);

  // Load initial backend telemetry & settings on mount
  useEffect(() => {
    const initData = async () => {
      try {
        const [sys, evts, scanHistory, initialApps, initialProcs, conns, priv, fim, startups, email, storedSettings] =
          await Promise.all([
            tauriBridge.getSystemStatus(),
            tauriBridge.getSecurityEvents(),
            tauriBridge.getScanHistory(1),
            tauriBridge.getInstalledApplications(),
            tauriBridge.getRunningProcesses(),
            tauriBridge.getNetworkConnections(),
            tauriBridge.getPrivacyStatus(),
            tauriBridge.getFileIntegrityRecords(),
            tauriBridge.getStartupItems(),
            tauriBridge.getEmailConfig(),
            AvatarStorage.getSettings(),
          ]);

        setSystemStatus(sys);
        setEvents(evts);
        if (scanHistory && scanHistory.length > 0 && scanHistory[0].network?.summary) {
          setLastScan(scanHistory[0]);
        }
        setApps(initialApps);
        setProcesses(initialProcs);
        setConnections(conns);
        setPrivacyItems(priv);
        setIntegrityRecords(fim);
        setStartupItems(startups);
        setEmailConfig(email);
        setCompanionSettings(storedSettings);
        soundEffects.setEnabled(storedSettings.soundEnabled);
      } catch (err) {
        console.error('Failed to load GUARDX telemetry:', err);
      }
    };

    initData();

    // Live Telemetry Sync: auto-refresh when switching between macOS System Settings & GUARDX
    const refreshLiveTelemetry = async () => {
      try {
        const [freshSys, freshEvts] = await Promise.all([
          tauriBridge.getSystemStatus(),
          tauriBridge.getSecurityEvents(),
        ]);
        setSystemStatus((prev) => {
          if (
            prev.firewall_status !== freshSys.firewall_status ||
            prev.filevault_status !== freshSys.filevault_status ||
            prev.sip_status !== freshSys.sip_status ||
            prev.overall_score !== freshSys.overall_score
          ) {
            return freshSys;
          }
          return prev;
        });
        setEvents(freshEvts);
      } catch {
        // silent background poll error
      }
    };

    window.addEventListener('focus', refreshLiveTelemetry);
    const interval = setInterval(refreshLiveTelemetry, 30000);

    return () => {
      window.removeEventListener('focus', refreshLiveTelemetry);
      clearInterval(interval);
    };
  }, []);

  // One-Click Scan Handler
  const handleExecuteScan = async () => {
    setIsScanning(true);
    soundEffects.playScanStart();
    try {
      const scan = await tauriBridge.runFullScan();
      setLastScan(scan);
      setSystemStatus((prev) => ({
        ...prev,
        overall_score: scan.score,
        overall_state: scan.status,
        timestamp: scan.timestamp,
      }));

      // Refresh events and integrity
      const [freshEvents, freshFim] = await Promise.all([
        tauriBridge.getSecurityEvents(),
        tauriBridge.getFileIntegrityRecords(),
      ]);
      setEvents(freshEvents);
      setIntegrityRecords(freshFim);
      soundEffects.playScanFinish(scan.score >= 90);
    } catch (err) {
      console.error('Scan execution error:', err);
    } finally {
      setIsScanning(false);
    }
  };

  // Handlers for monitoring tabs
  const handleRefreshNetwork = async () => {
    setIsLoadingNetwork(true);
    try {
      const fresh = await tauriBridge.getNetworkConnections();
      setConnections(fresh);
    } finally {
      setIsLoadingNetwork(false);
    }
  };

  const handleRefreshApps = async () => {
    setIsLoadingApps(true);
    try {
      const [freshApps, freshProcs] = await Promise.all([
        tauriBridge.getInstalledApplications(),
        tauriBridge.getRunningProcesses(),
      ]);
      setApps(freshApps);
      setProcesses(freshProcs);
    } finally {
      setIsLoadingApps(false);
    }
  };

  const handleCheckIntegrity = async () => {
    setIsLoadingIntegrity(true);
    try {
      const fresh = await tauriBridge.checkFileIntegrity();
      setIntegrityRecords(fresh);
    } finally {
      setIsLoadingIntegrity(false);
    }
  };

  const handleAddIntegrityTarget = async (path: string) => {
    const newItem = await tauriBridge.addFileIntegrityTarget(path);
    setIntegrityRecords((prev) => [...prev, newItem]);
  };

  const handleSaveEmailConfig = async (newConfig: EmailConfig) => {
    await tauriBridge.saveEmailConfig(newConfig);
    setEmailConfig(newConfig);
  };

  const handleSendTestEmail = async () => {
    return await tauriBridge.sendTestEmail();
  };

  // THE 4 SETTINGS HANDLERS (Saves immediately!)
  const handleToggleTheme = (newTheme: 'dark' | 'light') => {
    setTheme(newTheme);
  };

  const handleToggleCompanion = async (enabled: boolean) => {
    const updated = await AvatarStorage.saveSettings({ desktopCompanionEnabled: enabled });
    setCompanionSettings(updated);
    try {
      await tauriBridge.toggleCompanionWindow(enabled);
    } catch (e) {
      console.warn('Native companion window toggle fallback:', e);
    }
  };

  const handleToggleSound = async (enabled: boolean) => {
    const updated = await AvatarStorage.saveSettings({ soundEnabled: enabled });
    setCompanionSettings(updated);
    soundEffects.setEnabled(enabled);
    if (enabled) {
      soundEffects.playMessageChime();
    }
  };

  const handleToggleLaunchAtStartup = async (enabled: boolean) => {
    try {
      await tauriBridge.setLaunchAtStartup(enabled);
    } catch (e) {
      console.warn('Native LaunchAtStartup toggle fallback:', e);
    }
    const updated = await AvatarStorage.saveSettings({ launchAtStartup: enabled });
    setCompanionSettings(updated);
  };

  const handleOpenCompanionFromDashboard = async () => {
    try {
      await tauriBridge.toggleCompanionWindow(true);
      await handleToggleCompanion(true);
    } catch {
      setCurrentTab('settings');
    }
  };

  const score = lastScan?.score ?? systemStatus.overall_score;
  const overallState = lastScan?.status ?? systemStatus.overall_state;

  return (
    <div className={`h-screen w-screen flex flex-col bg-white dark:bg-[#111111] text-[#111111] dark:text-white overflow-hidden font-sans ${theme}`}>
      {/* Top Minimal Navigation Bar */}
      <Navbar
        score={score}
        overallState={overallState}
        onScanClick={async () => {
          setCurrentTab('scanner');
          await handleExecuteScan();
        }}
        isScanning={isScanning}
        theme={theme}
        onToggleTheme={() => handleToggleTheme(theme === 'dark' ? 'light' : 'dark')}
        unreadAlertsCount={events.filter((e) => e.severity === 'critical' || e.severity === 'high').length}
      />

      {/* Main Content Area (Sidebar + Active View) */}
      <div className="flex-1 flex overflow-hidden relative">
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          activeThreatCount={events.filter((e) => e.severity === 'critical' || e.severity === 'high').length}
        />

        <main className="flex-1 overflow-y-auto p-6 bg-white dark:bg-[#111111] transition-colors">
          {/* DASHBOARD */}
          {currentTab === 'overview' && (
            <OverviewView
              status={systemStatus}
              lastScan={lastScan}
              events={events}
              onStartScan={async () => {
                await handleExecuteScan();
              }}
              isScanning={isScanning}
              onNavigateTab={(tab) => setCurrentTab(tab)}
              onOpenCompanion={handleOpenCompanionFromDashboard}
              companionActive={companionSettings.desktopCompanionEnabled}
            />
          )}

          {/* SCANNER */}
          {currentTab === 'scanner' && (
            <ScannerView
              lastScan={lastScan}
              onExecuteScan={handleExecuteScan}
              isScanning={isScanning}
              onDownloadReport={() => setCurrentTab('reports')}
              onSendEmailAlert={() => setCurrentTab('reports')}
            />
          )}

          {/* ALERTS */}
          {currentTab === 'threats' && (
            <ThreatDetectionView
              events={events}
              onExplainEvent={(title, evidence) => tauriBridge.explainFinding(title, evidence)}
              onSendAlertEmail={(eventId) => tauriBridge.sendSecurityAlertEmail(eventId)}
            />
          )}

          {/* SYSTEM MONITOR */}
          {currentTab === 'system' && (
            <SystemMonitorView
              connections={connections}
              apps={apps}
              processes={processes}
              integrityRecords={integrityRecords}
              privacyItems={privacyItems}
              startupItems={startupItems}
              onRefreshNetwork={handleRefreshNetwork}
              onRefreshApps={handleRefreshApps}
              onCheckIntegrity={handleCheckIntegrity}
              onAddIntegrityTarget={handleAddIntegrityTarget}
              isLoadingNetwork={isLoadingNetwork}
              isLoadingApps={isLoadingApps}
              isLoadingIntegrity={isLoadingIntegrity}
            />
          )}

          {/* REPORTS & EMAIL (Security Report Center) */}
          {currentTab === 'reports' && (
            <ReportsView
              lastScan={lastScan}
              status={systemStatus}
              emailConfig={emailConfig}
              onSaveEmailConfig={handleSaveEmailConfig}
              onSendTestEmail={handleSendTestEmail}
              events={events}
              connections={connections}
              integrityRecords={integrityRecords}
              apps={apps}
              processes={processes}
            />
          )}

          {/* SETTINGS (Reduced to EXACTLY 4 settings) */}
          {currentTab === 'settings' && (
            <SettingsView
              theme={theme}
              onToggleTheme={handleToggleTheme}
              companionEnabled={companionSettings.desktopCompanionEnabled}
              onToggleCompanion={handleToggleCompanion}
              soundEnabled={companionSettings.soundEnabled}
              onToggleSound={handleToggleSound}
              launchAtStartup={companionSettings.launchAtStartup}
              onToggleLaunchAtStartup={handleToggleLaunchAtStartup}
            />
          )}
        </main>
      </div>
    </div>
  );
};
