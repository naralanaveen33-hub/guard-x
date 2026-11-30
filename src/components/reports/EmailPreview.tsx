import React from 'react';
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  FileText,
  Clock,
  Lock,
  Globe,
  HardDrive,
  Cpu,
  Layers,
  Paperclip,
} from 'lucide-react';
import { CompiledReportData } from './reportHelpers';

interface EmailPreviewProps {
  data: CompiledReportData;
  includePdf: boolean;
}

export const EmailPreview: React.FC<EmailPreviewProps> = ({ data, includePdf }) => {
  const statusColor =
    data.protectionStatus === 'PROTECTED'
      ? 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20'
      : data.protectionStatus === 'ATTENTION'
      ? 'text-[#FF8A00] bg-[#FF8A00]/10 border-[#FF8A00]/20'
      : 'text-zinc-400 bg-zinc-500/10 border-zinc-500/20';

  const statusBadgeBg =
    data.protectionStatus === 'PROTECTED'
      ? 'bg-emerald-600'
      : data.protectionStatus === 'ATTENTION'
      ? 'bg-[#FF8A00]'
      : 'bg-zinc-500';

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#161616] rounded-2xl border border-[#E5E5E5] dark:border-[#262626] overflow-hidden shadow-sm">
      {/* Mail Window Chrome Header */}
      <div className="bg-[#FAFAFA] dark:bg-[#1C1C1C] border-b border-[#E5E5E5] dark:border-[#262626] px-4 py-3 flex flex-col gap-2 select-none">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-[#FF5F56] border border-[#E0443E]" />
              <div className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E] border border-[#DEA123]" />
              <div className="w-2.5 h-2.5 rounded-full bg-[#27C93F] border border-[#1AAB29]" />
            </div>
            <span className="text-[11px] font-bold text-[#888888] tracking-wider uppercase ml-2">
              Live Email Preview
            </span>
          </div>

          <div className="text-[10px] text-[#888888] font-mono">
            {data.generatedDate}
          </div>
        </div>

        {/* Email Header Metadata */}
        <div className="space-y-1 text-xs pt-1 border-t border-[#EAEAEA] dark:border-[#2A2A2A]">
          <div className="flex items-center text-[#666666] dark:text-[#AAAAAA]">
            <span className="w-16 font-semibold shrink-0 text-[11px]">Subject:</span>
            <span className="font-bold text-[#111111] dark:text-white truncate">
              {data.subject}
            </span>
          </div>
          <div className="flex items-center text-[#666666] dark:text-[#AAAAAA]">
            <span className="w-16 font-semibold shrink-0 text-[11px]">To:</span>
            <span className="font-mono text-[11px] text-[#333333] dark:text-[#DDDDDD] truncate">
              {data.recipient || 'recipient@example.com'}
            </span>
          </div>
          {includePdf && (
            <div className="flex items-center gap-2 pt-1">
              <span className="w-16 font-semibold shrink-0 text-[11px] text-[#666666] dark:text-[#AAAAAA]">
                Attach:
              </span>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#252525] border border-[#E5E5E5] dark:border-[#333333] text-[11px] text-[#111111] dark:text-white shadow-2xs">
                <Paperclip className="w-3 h-3 text-[#FF8A00]" />
                <span className="font-mono font-medium">GUARDX_Security_Report.pdf</span>
                <span className="text-[10px] text-[#888888]">(~115 KB)</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Email Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm text-[#111111] dark:text-white font-sans bg-[#FBFBFB] dark:bg-[#121212]">
        <div className="max-w-2xl mx-auto bg-white dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] rounded-xl overflow-hidden shadow-xs">
          
          {/* HEADER */}
          <div className="bg-[#111111] p-6 text-white border-b-2 border-[#FF8A00]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xl font-black tracking-wider flex items-center gap-1.5">
                  <span>GUARD</span>
                  <span className="text-[#FF8A00]">X</span>
                </div>
                <div className="text-[11px] font-semibold text-[#AAAAAA] uppercase tracking-wider mt-0.5">
                  {data.reportType}
                </div>
              </div>
              <div className="text-right text-[10px] text-[#888888] font-mono leading-tight">
                <div>HOST: {data.hostName}</div>
                <div>{data.generatedDate}</div>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* GREETING */}
            <div className="text-xs leading-relaxed text-[#333333] dark:text-[#CCCCCC] border-b border-[#F0F0F0] dark:border-[#242424] pb-4">
              <p className="font-semibold text-[#111111] dark:text-white">Hello,</p>
              <p className="mt-1">
                Your latest GUARDX security report is ready. This document details your macOS workstation health, current protection states, and verified telemetry findings.
              </p>
            </div>

            {/* SECURITY SUMMARY */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#1F1F1F] border border-[#E5E5E5] dark:border-[#2D2D2D] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-center justify-center w-16 h-16 rounded-xl bg-white dark:bg-[#282828] border border-[#E0E0E0] dark:border-[#383838] shadow-2xs">
                  <span className="text-2xl font-black text-[#111111] dark:text-white leading-none">
                    {data.score}
                  </span>
                  <span className="text-[9px] font-bold text-[#888888] uppercase tracking-wider mt-0.5">
                    Score
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider text-white ${statusBadgeBg}`}
                    >
                      {data.protectionStatus}
                    </span>
                    <span className="text-xs font-bold text-[#111111] dark:text-white">
                      Protection Status
                    </span>
                  </div>
                  <div className="text-[11px] text-[#666666] dark:text-[#AAAAAA] mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    <span>
                      Alerts Detected: <strong className="text-[#111111] dark:text-white">{data.detectedAlertsCount}</strong>
                    </span>
                    <span>
                      Resolved: <strong className="text-emerald-600 dark:text-emerald-400">{data.resolvedAlertsCount}</strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-[#888888] font-mono sm:text-right w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-[#EEEEEE] dark:border-[#2A2A2A]">
                <div className="flex items-center gap-1 sm:justify-end">
                  <Clock className="w-3 h-3 text-[#FF8A00]" />
                  <span>Last Scan:</span>
                </div>
                <div className="font-bold text-[#111111] dark:text-white mt-0.5">
                  {data.lastScanTime}
                </div>
              </div>
            </div>

            {/* FEATURE BREAKDOWN */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-[#F0F0F0] dark:border-[#242424] pb-2">
                <Layers className="w-3.5 h-3.5 text-[#FF8A00]" />
                <h3 className="text-xs font-black uppercase tracking-wider text-[#111111] dark:text-white">
                  Feature Breakdown
                </h3>
              </div>

              {/* 1. Malware & App Protection */}
              <div className="p-3.5 rounded-xl bg-[#FAFAFA] dark:bg-[#1E1E1E] border border-[#EAEAEA] dark:border-[#2A2A2A] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-[#111111] dark:text-white">
                    <Shield className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>1. Malware & Application Protection</span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EAEAEA] dark:bg-[#2C2C2C] text-[#333333] dark:text-[#CCCCCC]">
                    {data.featureBreakdown.malware.status}
                  </span>
                </div>
                <p className="text-[11px] text-[#555555] dark:text-[#AAAAAA]">
                  {data.featureBreakdown.malware.findings}
                </p>
                <div className="text-[10px] text-[#888888] font-mono bg-white dark:bg-[#181818] p-2 rounded-lg border border-[#EAEAEA] dark:border-[#2E2E2E]">
                  Evidence: {data.featureBreakdown.malware.evidence}
                </div>
              </div>

              {/* 2. Network Protection */}
              <div className="p-3.5 rounded-xl bg-[#FAFAFA] dark:bg-[#1E1E1E] border border-[#EAEAEA] dark:border-[#2A2A2A] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-[#111111] dark:text-white">
                    <Globe className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>2. Network Protection</span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EAEAEA] dark:bg-[#2C2C2C] text-[#333333] dark:text-[#CCCCCC]">
                    {data.featureBreakdown.network.status}
                  </span>
                </div>
                <p className="text-[11px] text-[#555555] dark:text-[#AAAAAA]">
                  {data.featureBreakdown.network.findings}
                </p>
                <div className="text-[10px] text-[#888888] font-mono bg-white dark:bg-[#181818] p-2 rounded-lg border border-[#EAEAEA] dark:border-[#2E2E2E]">
                  Sockets & Sinks: {data.featureBreakdown.network.evidence}
                </div>
              </div>

              {/* 3. File Integrity Protection */}
              <div className="p-3.5 rounded-xl bg-[#FAFAFA] dark:bg-[#1E1E1E] border border-[#EAEAEA] dark:border-[#2A2A2A] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-[#111111] dark:text-white">
                    <HardDrive className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>3. File Integrity Protection</span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EAEAEA] dark:bg-[#2C2C2C] text-[#333333] dark:text-[#CCCCCC]">
                    {data.featureBreakdown.fileIntegrity.status}
                  </span>
                </div>
                <p className="text-[11px] text-[#555555] dark:text-[#AAAAAA]">
                  {data.featureBreakdown.fileIntegrity.filesChecked} • {data.featureBreakdown.fileIntegrity.changesDetected}
                </p>
                <div className="text-[10px] text-[#888888] font-mono bg-white dark:bg-[#181818] p-2 rounded-lg border border-[#EAEAEA] dark:border-[#2E2E2E]">
                  Status: {data.featureBreakdown.fileIntegrity.baselineStatus}
                </div>
              </div>

              {/* 4. Startup Protection */}
              <div className="p-3.5 rounded-xl bg-[#FAFAFA] dark:bg-[#1E1E1E] border border-[#EAEAEA] dark:border-[#2A2A2A] text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-[#111111] dark:text-white">
                    <Cpu className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>4. Startup Protection</span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EAEAEA] dark:bg-[#2C2C2C] text-[#333333] dark:text-[#CCCCCC]">
                    {data.featureBreakdown.startup.status}
                  </span>
                </div>
                <p className="text-[11px] text-[#555555] dark:text-[#AAAAAA]">
                  {data.featureBreakdown.startup.entriesInspected}
                </p>
                <div className="text-[10px] text-[#888888] font-mono bg-white dark:bg-[#181818] p-2 rounded-lg border border-[#EAEAEA] dark:border-[#2E2E2E]">
                  Anomalies: {data.featureBreakdown.startup.suspiciousEntries}
                </div>
              </div>

              {/* 5. System Security Audit */}
              <div className="p-3.5 rounded-xl bg-[#FAFAFA] dark:bg-[#1E1E1E] border border-[#EAEAEA] dark:border-[#2A2A2A] text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-[#111111] dark:text-white">
                    <Lock className="w-3.5 h-3.5 text-[#FF8A00]" />
                    <span>5. System Security Audit</span>
                  </div>
                  <span className="text-[10px] font-bold text-[#888888] uppercase">
                    Core macOS Controls
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                  <div className="p-2 rounded bg-white dark:bg-[#181818] border border-[#EAEAEA] dark:border-[#2E2E2E]">
                    <span className="text-[#888888] block text-[9px] font-mono">SIP:</span>
                    <span className="font-bold text-[#111111] dark:text-white truncate block">
                      {data.featureBreakdown.systemAudit.sip}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-white dark:bg-[#181818] border border-[#EAEAEA] dark:border-[#2E2E2E]">
                    <span className="text-[#888888] block text-[9px] font-mono">Gatekeeper:</span>
                    <span className="font-bold text-[#111111] dark:text-white truncate block">
                      {data.featureBreakdown.systemAudit.gatekeeper}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-white dark:bg-[#181818] border border-[#EAEAEA] dark:border-[#2E2E2E]">
                    <span className="text-[#888888] block text-[9px] font-mono">FileVault:</span>
                    <span className="font-bold text-[#111111] dark:text-white truncate block">
                      {data.featureBreakdown.systemAudit.filevault}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-white dark:bg-[#181818] border border-[#EAEAEA] dark:border-[#2E2E2E]">
                    <span className="text-[#888888] block text-[9px] font-mono">Updates:</span>
                    <span className="font-bold text-[#111111] dark:text-white truncate block">
                      {data.featureBreakdown.systemAudit.securityUpdates}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ALERT DETAILS */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 border-b border-[#F0F0F0] dark:border-[#242424] pb-2">
                <AlertTriangle className="w-3.5 h-3.5 text-[#FF8A00]" />
                <h3 className="text-xs font-black uppercase tracking-wider text-[#111111] dark:text-white">
                  Alert Details & Findings
                </h3>
              </div>

              {data.alerts.length > 0 ? (
                <div className="space-y-2">
                  {data.alerts.map((alert, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-[#FAFAFA] dark:bg-[#1E1E1E] border border-[#EAEAEA] dark:border-[#2A2A2A] text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider text-white ${
                              alert.severity === 'CRITICAL'
                                ? 'bg-red-500'
                                : alert.severity === 'HIGH'
                                ? 'bg-orange-500'
                                : 'bg-amber-500'
                            }`}
                          >
                            {alert.severity}
                          </span>
                          <span className="font-bold text-[#111111] dark:text-white">
                            {alert.title}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#888888] font-mono">
                          {alert.date}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#666666] dark:text-[#AAAAAA] mt-1.5">
                        {alert.explanation}
                      </p>
                      <div className="text-[10px] text-[#888888] mt-1">
                        Status: <strong className="text-[#111111] dark:text-white">{alert.status}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-[#1F1F1F] border border-[#E5E5E5] dark:border-[#2D2D2D] text-xs text-[#666666] dark:text-[#AAAAAA] flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>No security alerts detected on this host.</span>
                </div>
              )}
            </div>

            {/* RECOMMENDATIONS */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 border-b border-[#F0F0F0] dark:border-[#242424] pb-2">
                <FileText className="w-3.5 h-3.5 text-[#FF8A00]" />
                <h3 className="text-xs font-black uppercase tracking-wider text-[#111111] dark:text-white">
                  Practical Recommendations
                </h3>
              </div>
              <ul className="space-y-1.5 text-xs text-[#333333] dark:text-[#CCCCCC] pl-1">
                {data.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#FF8A00]/10 text-[#FF8A00] flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="text-[11px] leading-relaxed">{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* FOOTER */}
          <div className="p-4 bg-[#F8FAFC] dark:bg-[#151515] border-t border-[#EAEAEA] dark:border-[#262626] text-[10px] text-[#777777] dark:text-[#888888] text-center space-y-1 leading-relaxed">
            <div className="font-bold text-[#111111] dark:text-white">
              GUARDX — macOS Security Monitoring
            </div>
            <div>Report Timestamp: {data.generatedTimestamp}</div>
            <div>
              Privacy Notice: GUARDX is an observational monitoring companion and does not upload your files.
            </div>
            <div className="text-[9px] text-[#999999] dark:text-[#777777]">
              Disclaimer: GUARDX provides security monitoring, verification, and reporting. It does not perform automatic remediation or modify system configurations.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
