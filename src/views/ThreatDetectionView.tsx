/**
 * ThreatDetectionView.tsx - Security Alerts & SQLite History for GUARDX.
 * Preserves SQLite history and security findings with strict read-only policy.
 * Redesigned in minimal White, Black, Soft Grey, and signature Orange.
 */

import React, { useState } from 'react';
import {
  AlertTriangle,
  Search,
  Check,
  Copy,
  Terminal,
  Clock,
  Shield,
} from 'lucide-react';
import { SecurityEvent } from '../types';

interface ThreatDetectionViewProps {
  events: SecurityEvent[];
  onExplainEvent?: (title: string, evidence: string) => Promise<string> | void;
  onSendAlertEmail?: (eventId: string) => Promise<string> | void;
}

export const ThreatDetectionView: React.FC<ThreatDetectionViewProps> = ({
  events,
  onExplainEvent,
  onSendAlertEmail,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<SecurityEvent | null>(events[0] || null);
  const [copiedEvidence, setCopiedEvidence] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  const filteredEvents = events.filter((e) => {
    const matchesSearch =
      e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity = selectedSeverity === 'all' || e.severity === selectedSeverity;
    return matchesSearch && matchesSeverity;
  });

  const handleCopyEvidence = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedEvidence(true);
    setTimeout(() => setCopiedEvidence(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 py-6 px-4">
      {/* Header */}
      <div className="border-b border-[#E5E5E5] dark:border-[#262626] pb-6">
        <h1 className="text-2xl font-black tracking-tight text-[#111111] dark:text-white">
          Security Alerts
        </h1>
        <p className="text-xs text-[#666666] dark:text-[#888888] mt-1">
          Historical audit events and anomalies recorded in local SQLite database.
        </p>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#888888] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search security alerts..."
            className="w-full bg-[#F2F2F2] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] rounded-xl pl-9 pr-4 py-2 text-xs text-[#111111] dark:text-white placeholder:text-[#888888] focus:outline-none focus:border-[#FF8A00]"
          />
        </div>

        <div className="flex items-center gap-1 bg-[#F2F2F2] dark:bg-[#181818] p-1 rounded-xl border border-[#E5E5E5] dark:border-[#262626] self-stretch sm:self-auto">
          {(['all', 'high', 'medium', 'low'] as const).map((sev) => (
            <button
              key={sev}
              onClick={() => setSelectedSeverity(sev)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                selectedSeverity === sev
                  ? 'bg-white dark:bg-[#2A2A2A] text-[#111111] dark:text-white shadow-sm'
                  : 'text-[#888888] hover:text-[#111111] dark:hover:text-white'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Alerts List (Left) and Detail View (Right) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* List */}
        <div className="md:col-span-5 space-y-2">
          {filteredEvents.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[#F2F2F2] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] text-xs text-[#888888]">
              No matching alerts found.
            </div>
          ) : (
            filteredEvents.map((ev) => {
              const isSelected = selectedEvent?.id === ev.id;
              const isHigh = ev.severity === 'critical' || ev.severity === 'high';

              return (
                <div
                  key={ev.id}
                  onClick={() => setSelectedEvent(ev)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[#FF8A00] bg-white dark:bg-[#1E1E1E] shadow-sm'
                      : 'border-[#E5E5E5] dark:border-[#262626] bg-[#F2F2F2] dark:bg-[#181818] hover:border-[#CCCCCC] dark:hover:border-[#333333]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        isHigh
                          ? 'bg-[#FF8A00]/20 text-[#FF8A00]'
                          : 'bg-[#E5E5E5] dark:bg-[#262626] text-[#666666] dark:text-[#AAAAAA]'
                      }`}
                    >
                      {ev.severity}
                    </span>
                    <span className="text-[10px] font-mono text-[#888888]">
                      {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-[#111111] dark:text-white truncate">
                    {ev.title}
                  </h3>
                  <p className="text-xs text-[#666666] dark:text-[#888888] line-clamp-1 mt-0.5">
                    {ev.description}
                  </p>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Event Detail */}
        <div className="md:col-span-7">
          {selectedEvent ? (
            <div className="p-6 rounded-2xl bg-[#F2F2F2] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] space-y-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF8A00]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#888888] font-mono">
                    {selectedEvent.category} • {selectedEvent.severity}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-[#111111] dark:text-white">
                  {selectedEvent.title}
                </h2>
                <div className="flex items-center gap-1.5 text-xs text-[#888888] font-mono mt-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{new Date(selectedEvent.timestamp).toLocaleString()}</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-bold text-[#888888] uppercase tracking-wider block mb-1">
                  Description
                </span>
                <p className="text-xs text-[#111111] dark:text-white leading-relaxed">
                  {selectedEvent.description}
                </p>
              </div>

              {selectedEvent.evidence && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#888888] uppercase tracking-wider flex items-center gap-1.5 font-mono">
                      <Terminal className="w-3.5 h-3.5 text-[#FF8A00]" />
                      Evidence
                    </span>
                    <button
                      onClick={() => handleCopyEvidence(selectedEvent.evidence)}
                      className="text-[11px] font-semibold text-[#888888] hover:text-[#111111] dark:hover:text-white flex items-center gap-1 transition-colors"
                    >
                      {copiedEvidence ? <Check className="w-3 h-3 text-[#FF8A00]" /> : <Copy className="w-3 h-3" />}
                      {copiedEvidence ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-white dark:bg-black border border-[#E5E5E5] dark:border-[#262626] font-mono text-[11px] text-[#666666] dark:text-[#AAAAAA] overflow-x-auto leading-relaxed whitespace-pre-wrap">
                    {selectedEvent.evidence}
                  </pre>
                </div>
              )}

              {selectedEvent.recommendation && (
                <div className="p-4 rounded-xl bg-white dark:bg-[#1E1E1E] border border-[#E5E5E5] dark:border-[#262626] space-y-1">
                  <span className="text-[10px] font-bold text-[#FF8A00] uppercase tracking-wider block">
                    Security Recommendation
                  </span>
                  <p className="text-xs text-[#111111] dark:text-white font-medium">
                    {selectedEvent.recommendation}
                  </p>
                </div>
              )}

              {(onExplainEvent || onSendAlertEmail) && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {onExplainEvent && (
                    <button
                      type="button"
                      disabled={isExplaining}
                      onClick={async () => {
                        setIsExplaining(true);
                        setAiExplanation(null);
                        try {
                          const res = await onExplainEvent(selectedEvent.title, selectedEvent.evidence || selectedEvent.description);
                          if (typeof res === 'string') setAiExplanation(res);
                        } finally {
                          setIsExplaining(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#FF8A00] hover:bg-[#E67C00] text-black font-bold text-xs transition-colors disabled:opacity-50"
                    >
                      {isExplaining ? 'Analyzing...' : 'Explain with AI'}
                    </button>
                  )}
                  {onSendAlertEmail && (
                    <button
                      type="button"
                      disabled={isSendingEmail}
                      onClick={async () => {
                        setIsSendingEmail(true);
                        setEmailStatus(null);
                        try {
                          const res = await onSendAlertEmail(selectedEvent.id);
                          setEmailStatus(typeof res === 'string' ? res : 'Alert email dispatched.');
                        } catch (err: any) {
                          setEmailStatus(err?.message || String(err));
                        } finally {
                          setIsSendingEmail(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#222222] hover:bg-[#EAEAEA] dark:hover:bg-[#2A2A2A] text-[#111111] dark:text-white border border-[#E5E5E5] dark:border-[#333333] font-semibold text-xs transition-colors disabled:opacity-50"
                    >
                      {isSendingEmail ? 'Sending...' : 'Send Alert Email'}
                    </button>
                  )}
                </div>
              )}

              {aiExplanation && (
                <div className="p-4 rounded-xl bg-white dark:bg-[#1E1E1E] border border-[#FF8A00]/40 text-xs text-[#111111] dark:text-white leading-relaxed">
                  <span className="text-[10px] font-bold text-[#FF8A00] uppercase tracking-wider block mb-1">
                    GUARDX AI Explanation
                  </span>
                  {aiExplanation}
                </div>
              )}

              {emailStatus && (
                <div className="p-3 rounded-xl bg-white dark:bg-[#1E1E1E] border border-[#E5E5E5] dark:border-[#262626] text-xs text-[#666666] dark:text-[#AAAAAA]">
                  {emailStatus}
                </div>
              )}
            </div>
          ) : (
            <div className="p-12 text-center rounded-2xl bg-[#F2F2F2] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] text-xs text-[#888888]">
              Select an alert from the list to view evidence details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
