/**
 * CompanionApp.tsx
 * Independent Native Floating Desktop AI Companion for macOS GUARDX.
 * Runs in a dedicated transparent Tauri window ('guardian-companion').
 * 
 * Design:
 * - Extremely minimal black, white and orange visual identity
 * - 3D cyber robot with orange eyes & chest core
 * - Compact interaction panel & minimal speech bubbles
 * - Native desktop window dragging
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  CompanionSettings,
  DEFAULT_COMPANION_SETTINGS,
  AvatarStorage,
  GuardXAIService,
} from './components/companion';
import { SystemStatus, SecurityEvent, ScanResult } from './types';
import { tauriBridge } from './services/tauriBridge';
import { soundEffects } from './services/soundEffects';
import { RobotCompanion, RobotAnimState } from './components/RobotCompanion';

export interface MonitorWorkArea {
  x: number;
  y: number;
  width: number;
  height: number;
  scaleFactor?: number;
}

export function clampCompanionToWorkArea(
  targetX: number,
  targetY: number,
  monitors: MonitorWorkArea[],
  windowWidth = 236,
  windowHeight = 220,
  menuBarHeight = 28,
  dockMargin = 84
): { x: number; y: number } {
  if (!monitors || monitors.length === 0) {
    return { x: Math.max(16, targetX), y: Math.max(menuBarHeight, targetY) };
  }

  let activeMon = monitors.find(
    (m) =>
      targetX >= m.x &&
      targetX < m.x + m.width &&
      targetY >= m.y &&
      targetY < m.y + m.height
  );

  if (!activeMon) {
    activeMon = monitors[0];
  }

  const minX = activeMon.x + 16;
  const maxX = Math.max(minX, activeMon.x + activeMon.width - windowWidth - 16);
  const minY = activeMon.y + menuBarHeight;
  const maxY = Math.max(minY, activeMon.y + activeMon.height - windowHeight - dockMargin);

  const clampedX = Math.min(Math.max(targetX, minX), maxX);
  const clampedY = Math.min(Math.max(targetY, minY), maxY);

  return { x: clampedX, y: clampedY };
}
import {
  Shield,
  ExternalLink,
  Volume2,
  VolumeX,
  X,
  Send,
  Eye,
  Power,
  RotateCcw,
} from 'lucide-react';

export const CompanionApp: React.FC = () => {
  const [settings, setSettings] = useState<CompanionSettings>(DEFAULT_COMPANION_SETTINGS);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isContextMenuOpen, setIsContextMenuOpen] = useState(false);
  const [contextMenuPos, setContextMenuPos] = useState({ x: 0, y: 0 });

  // Security telemetry from backend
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
  const [recentEvents, setRecentEvents] = useState<SecurityEvent[]>([]);
  const [lastScan, setLastScan] = useState<ScanResult | null>(null);

  // Interactive AI Question State
  const [query, setQuery] = useState('');
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ id: string; sender: 'user' | 'ai'; text: string }>>([]);
  const [panelTab, setPanelTab] = useState<'status' | 'ask' | 'alerts'>('ask');

  const panelRef = useRef<HTMLDivElement>(null);
  const queryInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Dynamically resize native companion window when panel expands/collapses
  useEffect(() => {
    if (isPanelOpen) {
      tauriBridge.setCompanionSize(320, 430);
      if (panelTab === 'ask') {
        setTimeout(() => queryInputRef.current?.focus(), 100);
      }
    } else {
      tauriBridge.setCompanionSize(236, 220);
    }
  }, [isPanelOpen]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isAiThinking]);

  // Initialize and load persistent settings
  useEffect(() => {
    const init = async () => {
      try {
        const [compSettings, status, events, scans] = await Promise.all([
          AvatarStorage.getSettings(),
          tauriBridge.getSystemStatus(),
          tauriBridge.getSecurityEvents(),
          tauriBridge.getScanHistory(),
        ]);

        setSettings(compSettings);
        setSystemStatus(status);
        setRecentEvents(events);
        if (scans && scans.length > 0) {
          setLastScan(scans[0]);
        }
        soundEffects.setEnabled(compSettings.soundEnabled);
      } catch (err) {
        console.error('Failed to init companion:', err);
      }
    };

    init();
  }, []);

  // Sync state periodically
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const [status, events, scans] = await Promise.all([
          tauriBridge.getSystemStatus(),
          tauriBridge.getSecurityEvents(),
          tauriBridge.getScanHistory(),
        ]);
        setSystemStatus(status);
        setRecentEvents(events);
        if (scans && scans.length > 0) {
          setLastScan(scans[0]);
        }
      } catch {}
    }, 6000);

    return () => clearInterval(interval);
  }, []);

  const handleUpdateSettings = async (newSettings: Partial<CompanionSettings>) => {
    const updated = await AvatarStorage.saveSettings(newSettings);
    setSettings(updated);
    if (newSettings.soundEnabled !== undefined) {
      soundEffects.setEnabled(newSettings.soundEnabled);
    }
  };

  const handleOpenDashboard = async () => {
    try {
      await tauriBridge.openDashboard();
    } catch (e) {
      console.warn('Failed to summon main window:', e);
    }
  };

  const handleHideCompanion = async () => {
    try {
      await tauriBridge.toggleCompanionWindow(false);
      await handleUpdateSettings({ desktopCompanionEnabled: false });
    } catch (e) {
      console.warn('Failed to hide companion window:', e);
    }
  };

  const handleQuit = async () => {
    try {
      await tauriBridge.quitApplication();
    } catch {}
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const x = Math.min(e.clientX, window.innerWidth - 200);
    const y = Math.min(e.clientY, window.innerHeight - 200);
    setContextMenuPos({ x, y });
    setIsContextMenuOpen(true);
  };

  const handleAskAi = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isAiThinking) return;

    setChatMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: trimmed },
    ]);
    setQuery('');
    setIsAiThinking(true);
    soundEffects.playScanStart();

    try {
      const res = await GuardXAIService.ask(trimmed);
      setChatMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, sender: 'ai', text: res.reply },
      ]);
      soundEffects.playMessageChime();
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'ai',
          text: `Your current Mac security score is ${systemStatus.overall_score}/100 (${systemStatus.overall_state}). Check the Dashboard for full scan details.`,
        },
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  return (
    <div
      data-tauri-drag-region
      onClick={(e) => {
        if (isContextMenuOpen) {
          const target = e.target as HTMLElement;
          if (!target.closest('[data-context-menu]')) {
            setIsContextMenuOpen(false);
          }
        }
      }}
      className={`relative w-screen h-screen flex flex-col items-center ${
        isPanelOpen ? 'justify-stretch p-1.5' : 'justify-center p-1'
      } select-none overflow-hidden bg-transparent cursor-grab active:cursor-grabbing font-sans`}
    >
      {/* 1. COMPACT 3D ROBOT COMPANION (shown in mini-bot mode) */}
      {!isPanelOpen && (
        <div
          data-tauri-drag-region
          className="relative flex flex-col items-center w-full max-w-[228px] cursor-grab active:cursor-grabbing transition-transform shrink-0"
        >
          <RobotCompanion
            overallState={systemStatus.overall_state}
            score={systemStatus.overall_score}
            message={lastScan?.robot_message}
            onOpenChat={() => {
              setPanelTab('ask');
              setIsPanelOpen(true);
            }}
            onOpenDashboard={handleOpenDashboard}
            compact={true}
            nativeWindowMode={true}
            onContextMenu={handleContextMenu}
          />
        </div>
      )}

      {/* 2. SLEEK EXPANDED INTERACTION PANEL */}
      {isPanelOpen && (
        <div
          ref={panelRef}
          className="w-full h-full min-h-0 rounded-2xl bg-[#111111]/95 backdrop-blur-md border border-[#262626] p-3 text-white flex flex-col gap-2 shadow-2xl animate-in fade-in duration-150"
        >
          {/* Header */}
          <div
            data-tauri-drag-region
            className="flex items-center justify-between pb-2 border-b border-[#262626] cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FF8A00]" />
              <span className="text-xs font-bold tracking-wider text-white">
                GUARDX
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#1F1F1F] text-[#FF8A00] border border-[#333333]">
                {systemStatus.overall_score}/100
              </span>
            </div>

            <div className="flex items-center gap-1" data-no-drag>
              <button
                onClick={handleOpenDashboard}
                title="Open Dashboard"
                className="p-1.5 rounded-lg hover:bg-[#262626] text-[#AAAAAA] hover:text-white transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setIsPanelOpen(false)}
                title="Close"
                className="p-1.5 rounded-lg hover:bg-[#262626] text-[#AAAAAA] hover:text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Sub Navigation Tabs */}
          <div className="flex items-center gap-1 bg-[#181818] p-1 rounded-xl border border-[#262626]">
            {(['status', 'ask', 'alerts'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  setPanelTab(tab);
                  if (tab === 'ask') {
                    setTimeout(() => queryInputRef.current?.focus(), 80);
                  }
                }}
                className={`flex-1 py-1 text-[11px] font-semibold rounded-lg capitalize transition-colors ${
                  panelTab === tab
                    ? 'bg-[#FF8A00] text-black font-bold'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                {tab === 'status' ? 'Defenses' : tab === 'ask' ? 'Ask AI' : `Alerts (${recentEvents.length})`}
              </button>
            ))}
          </div>

          {/* Tab 1: Defenses Status */}
          {panelTab === 'status' && (
            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Malware', status: lastScan?.malware?.status || 'SAFE' },
                  { label: 'Network', status: lastScan?.network?.status || systemStatus.firewall_status },
                  { label: 'Files (SHA)', status: lastScan?.file_integrity?.status || 'SAFE' },
                  { label: 'Startup', status: lastScan?.startup?.status || 'SAFE' },
                  { label: 'Updates', status: lastScan?.updates?.status || (systemStatus.sip_status === 'SAFE' ? 'SAFE' : 'WARNING') },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-2.5 rounded-xl bg-[#181818] border border-[#262626] flex items-center justify-between"
                  >
                    <span className="text-[#888888]">{item.label}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        item.status === 'SAFE'
                          ? 'bg-[#222222] text-white'
                          : 'bg-[#FF8A00]/20 text-[#FF8A00] border border-[#FF8A00]/40'
                      }`}
                    >
                      {item.status === 'SAFE' ? 'PROTECTED' : 'ATTENTION'}
                    </span>
                  </div>
                ))}
              </div>

              <button
                onClick={handleOpenDashboard}
                className="w-full py-2.5 px-3 mt-1 rounded-xl bg-white hover:bg-[#F2F2F2] text-black font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-[#FF8A00]" />
                Open GUARDX Dashboard
              </button>
            </div>
          )}

          {/* Tab 2: Ask AI */}
          {panelTab === 'ask' && (
            <div className="flex-1 min-h-0 flex flex-col gap-2 text-xs">
              {/* Quick Prompt Chips */}
              {chatMessages.length === 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {[
                    `Why is my score ${systemStatus.overall_score}?`,
                    'Explain latest alert',
                    'Check firewall',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleAskAi(chip)}
                      className="px-2.5 py-1 rounded-full bg-[#181818] hover:bg-[#242424] border border-[#2A2A2A] text-[10px] text-[#CCCCCC] hover:text-white transition-colors"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}

              {/* Scrollable Chat Messages */}
              <div className="flex-1 min-h-[110px] overflow-y-auto space-y-2 pr-1">
                {chatMessages.length === 0 && !isAiThinking && (
                  <div className="p-2.5 rounded-xl bg-[#181818] border border-[#262626] text-[11px] text-[#AAAAAA] leading-relaxed">
                    Ask me anything about your Mac’s score ({systemStatus.overall_score}/100), alerts, firewall, SIP, or startup items.
                  </div>
                )}

                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-2.5 rounded-xl text-[11px] leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-[#FF8A00] text-black font-semibold ml-6'
                        : 'bg-[#181818] border border-[#262626] text-[#E5E5E5] mr-3'
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}

                {isAiThinking && (
                  <div className="p-2.5 rounded-xl bg-[#181818] border border-[#262626] flex items-center gap-2 text-[#FF8A00] text-[11px]">
                    <RotateCcw className="w-3 h-3 animate-spin" />
                    <span>Inspecting security telemetry...</span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Input Box */}
              <div className="relative flex items-center shrink-0 pt-1">
                <input
                  ref={queryInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAskAi(query);
                    }
                  }}
                  placeholder="Ask a security question..."
                  className="w-full bg-[#181818] border border-[#333333] rounded-xl py-2 pl-3 pr-8 text-xs text-white placeholder:text-[#666666] focus:outline-none focus:border-[#FF8A00]"
                />
                <button
                  type="button"
                  onClick={() => handleAskAi(query)}
                  disabled={isAiThinking || !query.trim()}
                  className="absolute right-1.5 bottom-1.5 p-1 rounded-lg bg-[#FF8A00] text-black disabled:opacity-40 transition-colors"
                >
                  <Send className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}

          {/* Tab 3: Alerts */}
          {panelTab === 'alerts' && (
            <div className="flex-1 min-h-0 space-y-1.5 overflow-y-auto text-xs pr-0.5">
              {recentEvents.length === 0 ? (
                <div className="text-center py-6 text-[#888888]">
                  No active security threats detected.
                </div>
              ) : (
                recentEvents.slice(0, 8).map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2.5 rounded-xl bg-[#181818] border border-[#262626] flex items-start gap-2.5"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#FF8A00] mt-1 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-white truncate text-[11px]">{ev.title}</div>
                      <div className="text-[#888888] text-[10px] line-clamp-1">{ev.description}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. CONTEXT MENU */}
      {isContextMenuOpen && (
        <div
          data-context-menu
          className="fixed z-50 w-48 rounded-2xl bg-[#111111] border border-[#262626] shadow-2xl p-1.5 text-xs text-white animate-in fade-in duration-100"
          style={{
            left: `${contextMenuPos.x}px`,
            top: `${contextMenuPos.y}px`,
          }}
        >
          <div className="px-3 py-1.5 text-[10px] font-bold text-[#888888] uppercase tracking-wider border-b border-[#262626] mb-1">
            GUARDX Companion
          </div>

          <button
            onClick={() => {
              setIsContextMenuOpen(false);
              handleOpenDashboard();
            }}
            className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#1F1F1F] flex items-center gap-2 transition-colors"
          >
            <Shield className="w-3.5 h-3.5 text-[#FF8A00]" />
            <span>Open Dashboard</span>
          </button>

          <button
            onClick={() => {
              setIsContextMenuOpen(false);
              handleHideCompanion();
            }}
            className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#1F1F1F] flex items-center gap-2 transition-colors"
          >
            <Eye className="w-3.5 h-3.5 text-[#888888]" />
            <span>Hide Companion</span>
          </button>

          <button
            onClick={() => {
              const nextSound = !settings.soundEnabled;
              handleUpdateSettings({ soundEnabled: nextSound });
              if (nextSound) soundEffects.playMessageChime();
            }}
            className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#1F1F1F] flex items-center gap-2 transition-colors"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#FF8A00]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-[#888888]" />
            )}
            <span>{settings.soundEnabled ? 'Mute Sound' : 'Enable Sound'}</span>
          </button>

          <div className="my-1 border-t border-[#262626]" />

          <button
            onClick={() => {
              setIsContextMenuOpen(false);
              handleQuit();
            }}
            className="w-full px-3 py-2 rounded-xl text-left hover:bg-[#1F1F1F] text-[#888888] hover:text-white flex items-center gap-2 transition-colors"
          >
            <Power className="w-3.5 h-3.5" />
            <span>Quit GUARDX</span>
          </button>
        </div>
      )}
    </div>
  );
};
