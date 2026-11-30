/**
 * SystemMonitorView.tsx - Unified System Monitoring for GUARDX.
 * Preserves Network, App, Process, File Integrity, and Privacy monitoring.
 * Redesigned in minimal White, Black, Soft Grey, and Orange.
 */

import React, { useState } from 'react';
import {
  Network,
  Cpu,
  FileCheck,
  Eye,
  RefreshCw,
  Plus,
  Shield,
  Check,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import {
  NetworkConnection,
  AppInfo,
  ProcessInfo,
  FileIntegrityItem,
  PrivacyItem,
  StartupItemInfo,
} from '../types';

interface SystemMonitorViewProps {
  connections: NetworkConnection[];
  apps: AppInfo[];
  processes: ProcessInfo[];
  integrityRecords: FileIntegrityItem[];
  privacyItems: PrivacyItem[];
  startupItems?: StartupItemInfo[];
  onRefreshNetwork: () => Promise<void>;
  onRefreshApps: () => Promise<void>;
  onCheckIntegrity: () => Promise<void>;
  onAddIntegrityTarget: (path: string) => Promise<void>;
  isLoadingNetwork?: boolean;
  isLoadingApps?: boolean;
  isLoadingIntegrity?: boolean;
}

export const SystemMonitorView: React.FC<SystemMonitorViewProps> = ({
  connections,
  apps,
  processes,
  integrityRecords,
  privacyItems,
  startupItems = [],
  onRefreshNetwork,
  onRefreshApps,
  onCheckIntegrity,
  onAddIntegrityTarget,
  isLoadingNetwork = false,
  isLoadingApps = false,
  isLoadingIntegrity = false,
}) => {
  const [activeTab, setActiveTab] = useState<'network' | 'processes' | 'apps' | 'integrity' | 'startup' | 'privacy'>('network');
  const [newIntegrityPath, setNewIntegrityPath] = useState('');
  const [isAddingTarget, setIsAddingTarget] = useState(false);

  const handleAddTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIntegrityPath.trim()) return;
    setIsAddingTarget(true);
    try {
      await onAddIntegrityTarget(newIntegrityPath.trim());
      setNewIntegrityPath('');
    } finally {
      setIsAddingTarget(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-6 px-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E5E5] dark:border-[#262626] pb-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-[#111111] dark:text-white">
            System Monitor
          </h1>
          <p className="text-xs text-[#666666] dark:text-[#888888] mt-1">
            Real-time observational telemetry. Read-only inspection of network, processes, apps, integrity, and privacy.
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-1 bg-[#F2F2F2] dark:bg-[#181818] p-1 rounded-xl border border-[#E5E5E5] dark:border-[#262626] overflow-x-auto">
          {[
            { id: 'network', label: 'Network', count: connections.length },
            { id: 'processes', label: 'Processes', count: processes.length },
            { id: 'apps', label: 'Apps', count: apps.length },
            { id: 'integrity', label: 'Integrity', count: integrityRecords.length },
            { id: 'startup', label: 'Startup', count: startupItems.length },
            { id: 'privacy', label: 'Privacy', count: privacyItems.length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-[#2A2A2A] text-[#111111] dark:text-white shadow-sm'
                  : 'text-[#888888] hover:text-[#111111] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: NETWORK */}
      {activeTab === 'network' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#888888] uppercase tracking-wider">
              Listening Sockets ({connections.filter((c) => c.is_listening).length}) & Active Connections ({connections.length})
            </h3>
            <button
              onClick={onRefreshNetwork}
              disabled={isLoadingNetwork}
              className="text-xs font-bold text-[#111111] dark:text-white flex items-center gap-1.5 p-1.5 rounded-lg hover:bg-[#F2F2F2] dark:hover:bg-[#181818]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingNetwork ? 'animate-spin text-[#FF8A00]' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="rounded-2xl border border-[#E5E5E5] dark:border-[#262626] bg-[#F2F2F2] dark:bg-[#181818] overflow-hidden">
            <div className="max-h-[500px] overflow-y-auto divide-y divide-[#E5E5E5] dark:divide-[#262626] text-xs">
              {connections.length === 0 ? (
                <div className="p-8 text-center text-[#888888]">No active network sockets found.</div>
              ) : (
                connections.map((c, i) => (
                  <div key={i} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[#111111] dark:text-white">
                          {c.process_name || 'UNKNOWN'}
                        </span>
                        {c.pid && (
                          <span className="text-[10px] font-mono text-[#888888]">
                            PID {c.pid}
                          </span>
                        )}
                        {c.is_listening && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-[#262626] text-[#FF8A00] border border-[#FF8A00]/30">
                            LISTENING
                          </span>
                        )}
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-white dark:bg-[#262626] text-[#888888]">
                          {c.ip_version || 'IPv4'}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            c.risk_level === 'HIGH'
                              ? 'bg-[#FF8A00]/20 text-[#FF8A00] border border-[#FF8A00]'
                              : c.risk_level === 'MEDIUM'
                              ? 'bg-[#262626] text-[#FF8A00]'
                              : 'bg-white dark:bg-[#262626] text-[#888888]'
                          }`}
                        >
                          {c.risk_level || 'INFO'}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[#888888] block truncate">
                        {c.protocol || c.proto} • {c.binding || c.local_address}:{c.port || c.local_port} → {c.remote_address || '*'}:{c.remote_port || '*'}
                      </span>
                      {c.executable_path && c.executable_path !== 'UNKNOWN' && (
                        <span className="text-[10px] font-mono text-[#777777] block truncate">
                          Exe: {c.executable_path}
                        </span>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[11px] font-mono text-[#888888]">
                        {c.state}
                      </span>
                      {c.is_wildcard && (
                        <span className="text-[10px] text-[#FF8A00] block mt-0.5 font-medium">
                          Wildcard Interface
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROCESSES */}
      {activeTab === 'processes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#888888] uppercase tracking-wider">
              Running Processes ({processes.length})
            </h3>
            <span className="text-xs text-[#888888]">
              Read-only system process table
            </span>
          </div>

          <div className="rounded-2xl border border-[#E5E5E5] dark:border-[#262626] bg-[#F2F2F2] dark:bg-[#181818] overflow-hidden">
            <div className="max-h-[500px] overflow-y-auto divide-y divide-[#E5E5E5] dark:divide-[#262626] text-xs">
              {processes.length === 0 ? (
                <div className="p-8 text-center text-[#888888]">No processes found.</div>
              ) : (
                processes.map((p, i) => (
                  <div key={i} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[#111111] dark:text-white">
                          {p.name}
                        </span>
                        <span className="text-[10px] font-mono text-[#888888]">
                          PID {p.pid}
                        </span>
                        {p.architecture && (
                          <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-white dark:bg-[#262626] text-[#888888]">
                            {p.architecture}
                          </span>
                        )}
                        {p.execution_zone && p.execution_zone !== 'STANDARD' && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#FF8A00]/20 text-[#FF8A00] border border-[#FF8A00]/40">
                            {p.execution_zone}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-[#888888] block truncate">
                        {p.exe_path || 'Protected System Service'}
                      </span>
                      {p.observation && (
                        <p className="text-[10px] text-[#777777] line-clamp-1">
                          {p.observation}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-right font-mono text-[11px] text-[#888888]">
                      <span>{p.memory_mb} MB</span>
                      <span>{p.cpu_usage.toFixed(1)}% CPU</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: APPLICATIONS */}
      {activeTab === 'apps' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#888888] uppercase tracking-wider">
              Installed Applications ({apps.length})
            </h3>
            <button
              onClick={onRefreshApps}
              disabled={isLoadingApps}
              className="text-xs font-bold text-[#111111] dark:text-white flex items-center gap-1.5 p-1.5 rounded-lg hover:bg-[#F2F2F2] dark:hover:bg-[#181818]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingApps ? 'animate-spin text-[#FF8A00]' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="rounded-2xl border border-[#E5E5E5] dark:border-[#262626] bg-[#F2F2F2] dark:bg-[#181818] overflow-hidden">
            <div className="max-h-[480px] overflow-y-auto divide-y divide-[#E5E5E5] dark:divide-[#262626] text-xs">
              {apps.map((a, i) => (
                <div key={i} className="p-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h4 className="font-bold text-[#111111] dark:text-white truncate">
                      {a.name}
                    </h4>
                    <span className="text-[11px] font-mono text-[#888888] truncate block mt-0.5">
                      {a.bundle_id || a.path}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {a.is_signed ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-[#262626] text-[#111111] dark:text-white">
                        {a.authority && a.authority.includes('Apple') ? 'Apple Signed' : 'Signed'}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FF8A00]/20 text-[#FF8A00] border border-[#FF8A00]/40">
                        Unsigned / Invalid
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FILE INTEGRITY */}
      {activeTab === 'integrity' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#888888] uppercase tracking-wider">
              Monitored File Baselines ({integrityRecords.length})
            </h3>
            <button
              onClick={onCheckIntegrity}
              disabled={isLoadingIntegrity}
              className="text-xs font-bold text-[#111111] dark:text-white flex items-center gap-1.5 p-1.5 rounded-lg hover:bg-[#F2F2F2] dark:hover:bg-[#181818]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingIntegrity ? 'animate-spin text-[#FF8A00]' : ''}`} />
              <span>Verify Hashes</span>
            </button>
          </div>

          {/* Add Path form */}
          <form onSubmit={handleAddTarget} className="flex gap-2 text-xs">
            <input
              type="text"
              value={newIntegrityPath}
              onChange={(e) => setNewIntegrityPath(e.target.value)}
              placeholder="/etc/hosts or /path/to/target"
              className="flex-1 bg-[#F2F2F2] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] rounded-xl px-3 py-2 text-[#111111] dark:text-white focus:outline-none focus:border-[#FF8A00] font-mono text-xs"
            />
            <button
              type="submit"
              disabled={isAddingTarget || !newIntegrityPath.trim()}
              className="px-4 py-2 rounded-xl bg-[#FF8A00] hover:bg-[#E67C00] text-black font-bold disabled:opacity-40 transition-colors"
            >
              Add File
            </button>
          </form>

          <div className="rounded-2xl border border-[#E5E5E5] dark:border-[#262626] bg-[#F2F2F2] dark:bg-[#181818] overflow-hidden">
            <div className="divide-y divide-[#E5E5E5] dark:divide-[#262626] text-xs">
              {integrityRecords.map((item, i) => (
                <div key={i} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono font-bold text-xs text-[#111111] dark:text-white truncate">
                      {item.path}
                    </span>
                    {item.is_intact ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white dark:bg-[#262626] text-[#111111] dark:text-white shrink-0">
                        <Check className="w-3 h-3 text-[#27C93F]" />
                        INTACT
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FF8A00]/20 text-[#FF8A00] border border-[#FF8A00]/40 shrink-0">
                        <AlertTriangle className="w-3 h-3 text-[#FF8A00]" />
                        MODIFIED
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-[#888888] block truncate">
                    Baseline: {item.baseline_hash}
                  </span>
                  {!item.is_intact && (
                    <span className="text-[10px] font-mono text-[#FF8A00] block truncate">
                      Current: {item.current_hash}
                    </span>
                  )}
                  <span className="text-[11px] text-[#666666] dark:text-[#999999] block">
                    {item.details}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: STARTUP ITEMS */}
      {activeTab === 'startup' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#888888] uppercase tracking-wider">
              Startup Agents, Daemons &amp; Login Items ({startupItems.length})
            </h3>
            <span className="text-xs text-[#888888]">
              Read-only persistence audit
            </span>
          </div>

          <div className="rounded-2xl border border-[#E5E5E5] dark:border-[#262626] bg-[#F2F2F2] dark:bg-[#181818] overflow-hidden">
            <div className="max-h-[500px] overflow-y-auto divide-y divide-[#E5E5E5] dark:divide-[#262626] text-xs">
              {startupItems.length === 0 ? (
                <div className="p-8 text-center text-[#888888]">No startup items found.</div>
              ) : (
                startupItems.map((s, i) => (
                  <div key={i} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[#111111] dark:text-white">
                          {s.name}
                        </span>
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-white dark:bg-[#262626] text-[#888888]">
                          {s.location_type}
                        </span>
                        {s.is_suspicious && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#FF8A00]/20 text-[#FF8A00] border border-[#FF8A00]/40">
                            SUSPICIOUS
                          </span>
                        )}
                        {!s.exists && s.target_executable && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#FF8A00]/20 text-[#FF8A00]">
                            MISSING BINARY
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-[#888888] block truncate">
                        {s.target_executable || s.path}
                      </span>
                    </div>

                    <div className="shrink-0">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          s.is_signed
                            ? 'bg-white dark:bg-[#262626] text-[#111111] dark:text-white'
                            : 'bg-[#FF8A00]/20 text-[#FF8A00] border border-[#FF8A00]/40'
                        }`}
                      >
                        {s.is_signed ? 'Signed' : 'Unsigned'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: PRIVACY */}
      {activeTab === 'privacy' && (
        <div className="space-y-4">
          <h3 className="text-xs font-bold text-[#888888] uppercase tracking-wider">
            macOS Privacy Protections & TCC Sandboxes
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {privacyItems.map((p, i) => (
              <div key={i} className="p-4 rounded-2xl bg-[#F2F2F2] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-[#111111] dark:text-white">
                    {p.name}
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-[#262626] text-[#FF8A00]">
                    {p.status}
                  </span>
                </div>
                <p className="text-xs text-[#666666] dark:text-[#888888]">
                  {p.description}
                </p>
                <div className="pt-2 border-t border-[#E5E5E5] dark:border-[#262626] text-[11px] text-[#888888]">
                  {p.user_guidance}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
