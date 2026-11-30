/**
 * ReportsView.tsx - Security Report Center for GUARDX.
 * macOS Native UI, Dark/Light mode, Live Email Preview, Resend API integration,
 * PDF Generation, and persistent Audit Trail.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Download,
  Mail,
  Send,
  Check,
  AlertTriangle,
  Server,
  Clock,
  BarChart3,
  SlidersHorizontal,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import {
  ScanResult,
  SystemStatus,
  EmailConfig,
  SecurityEvent,
  NetworkConnection,
  FileIntegrityItem,
  AppInfo,
  ProcessInfo,
  ReportType,
  EmailLogEntry,
} from '../types';
import {
  compileReportData,
  generateReportHtml,
  generateReportPdf,
} from '../components/reports/reportHelpers';
import { EmailPreview } from '../components/reports/EmailPreview';
import { EmailHistoryTable } from '../components/reports/EmailHistoryTable';
import { EmailSettingsModal } from '../components/reports/EmailSettingsModal';
import { SendConfirmModal } from '../components/reports/SendConfirmModal';
import { tauriBridge } from '../services/tauriBridge';

export interface ReportsViewProps {
  lastScan: ScanResult | null;
  status: SystemStatus;
  emailConfig?: EmailConfig;
  onSaveEmailConfig?: (cfg: EmailConfig) => Promise<void>;
  onSendTestEmail?: () => Promise<string>;
  events?: SecurityEvent[];
  connections?: NetworkConnection[];
  integrityRecords?: FileIntegrityItem[];
  apps?: AppInfo[];
  processes?: ProcessInfo[];
  onSendSecurityReport?: (
    recipient: string,
    subject: string,
    html: string,
    pdfBase64?: string
  ) => Promise<string>;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  lastScan,
  status,
  emailConfig = {
    api_key: '',
    recipient_email: 'user@example.com',
    sender_email: 'alerts@resend.dev',
    instant_alerts_enabled: true,
    weekly_report_enabled: true,
    report_day: 'Sunday',
    report_time: '10:00 AM',
  },
  onSaveEmailConfig,
  onSendTestEmail,
  events = [],
  connections = [],
  integrityRecords = [],
  apps = [],
  processes = [],
  onSendSecurityReport,
}) => {
  // Current Date string for default subject
  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, []);

  // Form states
  const [recipient, setRecipient] = useState<string>(emailConfig.recipient_email || 'user@example.com');
  const [subject, setSubject] = useState<string>(`GUARDX Security Report — ${todayFormatted}`);
  const [reportType, setReportType] = useState<ReportType>('Full Security Audit');
  const [dateRange, setDateRange] = useState<string>('Latest Scan (Current)');
  const [includePdf, setIncludePdf] = useState<boolean>(true);

  // Email Config State
  const [localEmailConfig, setLocalEmailConfig] = useState<EmailConfig>({ ...emailConfig });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Send & Modal States
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendingStep, setSendingStep] = useState<string>('');
  const [notification, setNotification] = useState<{
    text: string;
    isError?: boolean;
    timestamp?: string;
  } | null>(null);

  // Direct PDF Download State
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfDownloaded, setPdfDownloaded] = useState(false);

  // Email History State
  const [emailLogs, setEmailLogs] = useState<EmailLogEntry[]>([]);
  const [totalScansCount, setTotalScansCount] = useState<number>(1);

  // Update recipient if prop changes
  useEffect(() => {
    if (emailConfig.recipient_email) {
      setRecipient(emailConfig.recipient_email);
    }
    setLocalEmailConfig({ ...emailConfig });
  }, [emailConfig]);

  // Load Email History and Scan Count on Mount
  useEffect(() => {
    const loadAuditTrail = async () => {
      try {
        const [history, scans] = await Promise.all([
          tauriBridge.getEmailHistory(),
          tauriBridge.getScanHistory(50),
        ]);
        if (history) setEmailLogs(history);
        if (scans && scans.length > 0) setTotalScansCount(scans.length);
      } catch (err) {
        console.warn('Failed to load email history:', err);
      }
    };
    loadAuditTrail();
  }, []);

  // Compile Report Data for Preview and Delivery
  const compiledData = useMemo(() => {
    return compileReportData({
      reportType,
      subject,
      recipient,
      dateRange,
      status,
      lastScan,
      events,
      connections,
      integrityRecords,
    });
  }, [
    reportType,
    subject,
    recipient,
    dateRange,
    status,
    lastScan,
    events,
    connections,
    integrityRecords,
  ]);

  // Validate Email Address
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const isEmailValid = emailRegex.test(recipient.trim());
  const hasApiKey = Boolean(
    localEmailConfig.api_key && localEmailConfig.api_key.trim().length > 5
  );

  // Direct PDF Download Handler
  const handleDownloadPdf = () => {
    setIsDownloadingPdf(true);
    try {
      const { doc } = generateReportPdf(compiledData);
      const filename = `GUARDX_${reportType.replace(/\s+/g, '_')}_${new Date()
        .toISOString()
        .slice(0, 10)}.pdf`;
      doc.save(filename);
      setPdfDownloaded(true);
      setTimeout(() => setPdfDownloaded(false), 3000);
    } catch (e) {
      console.error('Failed to generate PDF:', e);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Dispatch Email Handler
  const handleDispatchEmail = async () => {
    if (!isEmailValid) {
      setNotification({
        text: 'Please enter a valid recipient email address.',
        isError: true,
      });
      return;
    }

    if (!hasApiKey) {
      setIsSettingsOpen(true);
      return;
    }

    setIsSending(true);
    setSendingStep('Compiling verified telemetry report...');

    try {
      // Step 1: Render HTML
      await new Promise((r) => setTimeout(r, 400));
      const html = generateReportHtml(compiledData);

      // Step 2: Render PDF if enabled
      let pdfBase64: string | undefined = undefined;
      if (includePdf) {
        setSendingStep('Generating cryptographic PDF attachment...');
        const { base64 } = generateReportPdf(compiledData);
        pdfBase64 = base64;
      }

      // Step 3: Dispatch via Resend
      setSendingStep('Dispatching payload via Resend API...');
      let resultMessage: string;
      if (onSendSecurityReport) {
        resultMessage = await onSendSecurityReport(recipient, subject, html, pdfBase64);
      } else {
        resultMessage = await tauriBridge.sendSecurityReport(
          recipient,
          subject,
          html,
          pdfBase64
        );
      }

      // Record in History
      const sentTime = new Date().toISOString();
      const newEntry: EmailLogEntry = {
        id: `log-${Date.now()}`,
        subject,
        recipient,
        report_type: reportType,
        sent_at: sentTime,
        status: 'SENT',
        delivery_info: resultMessage,
      };

      await tauriBridge.saveEmailHistoryEntry(newEntry);
      setEmailLogs((prev) => [newEntry, ...prev.filter((p) => p.id !== newEntry.id)]);

      setIsConfirmOpen(false);
      setNotification({
        text: `Report successfully dispatched to ${recipient}. API status: ${resultMessage}`,
        timestamp: new Date().toLocaleTimeString(),
      });
      setTimeout(() => setNotification(null), 8000);
    } catch (err: any) {
      const errTime = new Date().toISOString();
      const failedEntry: EmailLogEntry = {
        id: `log-${Date.now()}`,
        subject,
        recipient,
        report_type: reportType,
        sent_at: errTime,
        status: 'FAILED',
        delivery_info: err.message || err.toString(),
      };
      await tauriBridge.saveEmailHistoryEntry(failedEntry);
      setEmailLogs((prev) => [failedEntry, ...prev]);

      setIsConfirmOpen(false);
      setNotification({
        text: `Failed to dispatch report: ${err.message || err.toString()}`,
        isError: true,
      });
    } finally {
      setIsSending(false);
      setSendingStep('');
    }
  };

  const handleSaveEmailConfigInternal = async (cfg: EmailConfig) => {
    setLocalEmailConfig(cfg);
    if (onSaveEmailConfig) {
      await onSaveEmailConfig(cfg);
    } else {
      await tauriBridge.saveEmailConfig(cfg);
    }
  };

  const handleSendTestInternal = async () => {
    if (onSendTestEmail) {
      return await onSendTestEmail();
    }
    return await tauriBridge.sendTestEmail();
  };

  // Last sent report log
  const lastSentLog = emailLogs.length > 0 ? emailLogs[0] : null;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 select-none">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#E5E5E5] dark:border-[#262626] gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black tracking-tight text-[#111111] dark:text-white">
              Security Report Center
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#FF8A00] text-black">
              macOS
            </span>
          </div>
          <p className="text-xs text-[#666666] dark:text-[#888888] mt-1">
            Manage and send GUARDX security reports.
          </p>
        </div>

        {/* Header Right: Connection Indicator & Settings Button */}
        <div className="flex items-center gap-3">
          {/* Connection Indicator */}
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              hasApiKey
                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50'
                : 'bg-[#F2F2F2] dark:bg-[#1E1E1E] text-[#777777] dark:text-[#999999] border-[#E5E5E5] dark:border-[#333333]'
            }`}
          >
            <div
              className={`w-2 h-2 rounded-full ${
                hasApiKey ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span>
              {hasApiKey ? 'Email Service Connected' : 'Email Service Not Connected'}
            </span>
          </div>

          {/* Email Settings Toggle */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1F1F1F] hover:bg-[#F2F2F2] dark:hover:bg-[#2A2A2A] text-[#111111] dark:text-white border border-[#E5E5E5] dark:border-[#333333] text-xs font-bold transition-colors shadow-2xs"
            title="Configure Resend API and email preferences"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF8A00]" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* NOTIFICATION BANNER */}
      {notification && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 animate-in fade-in duration-200 ${
            notification.isError
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.isError ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            ) : (
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-500" />
            )}
            <span>{notification.text}</span>
          </div>
          {notification.timestamp && (
            <span className="text-[10px] opacity-75 font-mono shrink-0">
              {notification.timestamp}
            </span>
          )}
        </div>
      )}

      {/* 2. THREE COMPACT SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Card 1: Email Service */}
        <div className="p-4 rounded-2xl bg-[#FAFAFA] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-[#888888] uppercase tracking-wider block">
              Email Service
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm font-black text-[#111111] dark:text-white">
                {hasApiKey ? 'Connected' : 'Disconnected'}
              </span>
              <span
                className={`w-2 h-2 rounded-full ${
                  hasApiKey ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
            </div>
            <span className="text-[11px] text-[#666666] dark:text-[#AAAAAA] mt-0.5 block truncate max-w-[190px]">
              Resend API ({localEmailConfig.sender_email || 'alerts@resend.dev'})
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#202020] border border-[#E5E5E5] dark:border-[#2E2E2E] text-[#FF8A00]">
            <Server className="w-4 h-4" />
          </div>
        </div>

        {/* Card 2: Last Report */}
        <div className="p-4 rounded-2xl bg-[#FAFAFA] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-[#888888] uppercase tracking-wider block">
              Last Report Dispatched
            </span>
            <div className="text-sm font-black text-[#111111] dark:text-white mt-1 truncate max-w-[190px]">
              {lastSentLog?.sent_at
                ? new Date(lastSentLog.sent_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'None sent yet'}
            </div>
            <span className="text-[11px] text-[#666666] dark:text-[#AAAAAA] mt-0.5 block truncate max-w-[190px]">
              {lastSentLog?.delivery_info
                ? lastSentLog.delivery_info.split('•')[0]
                : 'Awaiting first dispatch'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#202020] border border-[#E5E5E5] dark:border-[#2E2E2E] text-[#FF8A00]">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        {/* Card 3: Reports Generated */}
        <div className="p-4 rounded-2xl bg-[#FAFAFA] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-[#888888] uppercase tracking-wider block">
              Reports Generated
            </span>
            <div className="text-sm font-black text-[#111111] dark:text-white mt-1">
              {totalScansCount + emailLogs.length} Total Audits
            </div>
            <span className="text-[11px] text-[#666666] dark:text-[#AAAAAA] mt-0.5 block">
              {totalScansCount} local scans &bull; {emailLogs.length} email dispatches
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-white dark:bg-[#202020] border border-[#E5E5E5] dark:border-[#2E2E2E] text-[#FF8A00]">
            <BarChart3 className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* 3 & 4 & 5. TWO-PANEL DESKTOP LAYOUT (MOBILE RESPONSIVE STACK) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT PANEL: COMPOSE SECURITY REPORT */}
        <div className="lg:col-span-5 bg-white dark:bg-[#161616] rounded-2xl border border-[#E5E5E5] dark:border-[#262626] p-6 space-y-5 shadow-sm">
          <div className="border-b border-[#F0F0F0] dark:border-[#242424] pb-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#111111] dark:text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#FF8A00]" />
              <span>Compose Security Report</span>
            </h2>
            <p className="text-[11px] text-[#666666] dark:text-[#888888] mt-0.5">
              Specify recipient, report scope, and attachment options.
            </p>
          </div>

          <div className="space-y-4 text-xs">
            {/* Recipient Email */}
            <div className="space-y-1">
              <label className="block font-bold text-[#111111] dark:text-white">
                Recipient Email
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="recipient@enterprise.com"
                  className={`w-full bg-[#FAFAFA] dark:bg-[#202020] border rounded-xl px-3 py-2 text-xs text-[#111111] dark:text-white font-mono placeholder:text-[#999999] focus:outline-none transition-colors ${
                    recipient && !isEmailValid
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-[#E0E0E0] dark:border-[#333333] focus:border-[#FF8A00]'
                  }`}
                />
              </div>
              {recipient && !isEmailValid ? (
                <span className="text-[10px] text-red-500 font-semibold block">
                  Please enter a valid email address.
                </span>
              ) : (
                <span className="text-[10px] text-[#888888] block">
                  Destination inbox for official cybersecurity report.
                </span>
              )}
            </div>

            {/* Subject */}
            <div className="space-y-1">
              <label className="block font-bold text-[#111111] dark:text-white">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="GUARDX Security Report"
                className="w-full bg-[#FAFAFA] dark:bg-[#202020] border border-[#E0E0E0] dark:border-[#333333] rounded-xl px-3 py-2 text-xs text-[#111111] dark:text-white placeholder:text-[#999999] focus:outline-none focus:border-[#FF8A00] transition-colors"
              />
            </div>

            {/* Report Type */}
            <div className="space-y-1.5">
              <label className="block font-bold text-[#111111] dark:text-white">
                Report Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    id: 'Security Overview' as ReportType,
                    desc: 'High-level score and primary status',
                  },
                  {
                    id: 'Full Security Audit' as ReportType,
                    desc: 'Comprehensive 5-pillar telemetry audit',
                  },
                  {
                    id: 'Network Security Report' as ReportType,
                    desc: 'Firewall, sockets, and ports focus',
                  },
                  {
                    id: 'System Protection Report' as ReportType,
                    desc: 'SIP, Gatekeeper, FileVault, FIM',
                  },
                ].map((type) => {
                  const isSelected = reportType === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setReportType(type.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'border-[#FF8A00] bg-[#FF8A00]/5 dark:bg-[#FF8A00]/10 shadow-2xs'
                          : 'border-[#E0E0E0] dark:border-[#2D2D2D] bg-[#FAFAFA] dark:bg-[#1E1E1E] hover:border-[#CCCCCC] dark:hover:border-[#444444]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-bold text-[11px] block ${
                            isSelected
                              ? 'text-[#FF8A00]'
                              : 'text-[#111111] dark:text-white'
                          }`}
                        >
                          {type.id}
                        </span>
                        {isSelected && (
                          <div className="w-1.5 h-1.5 rounded-full bg-[#FF8A00]" />
                        )}
                      </div>
                      <span className="text-[10px] text-[#777777] dark:text-[#999999] block mt-0.5 leading-tight">
                        {type.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Date Range Selector */}
            <div className="space-y-1">
              <label className="block font-bold text-[#111111] dark:text-white">
                Telemetry Date Range
              </label>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="w-full bg-[#FAFAFA] dark:bg-[#202020] border border-[#E0E0E0] dark:border-[#333333] rounded-xl px-3 py-2 text-xs text-[#111111] dark:text-white focus:outline-none focus:border-[#FF8A00] transition-colors cursor-pointer"
              >
                <option value="Latest Scan (Current)">Latest Scan (Current Snapshot)</option>
                <option value="Past 24 Hours">Past 24 Hours</option>
                <option value="Past 7 Days">Past 7 Days</option>
                <option value="Past 30 Days">Past 30 Days</option>
              </select>
            </div>

            {/* Include PDF Attachment Toggle */}
            <div className="p-3 rounded-xl bg-[#FAFAFA] dark:bg-[#1E1E1E] border border-[#E5E5E5] dark:border-[#2D2D2D] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#FF8A00]" />
                  <div>
                    <span className="font-bold text-[#111111] dark:text-white block text-xs">
                      Attach Official PDF Report
                    </span>
                    <span className="text-[10px] text-[#777777] dark:text-[#888888]">
                      Includes signed macOS audit PDF document (~115 KB)
                    </span>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePdf}
                    onChange={(e) => setIncludePdf(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-[#D1D5DB] dark:bg-[#333333] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#FF8A00]"></div>
                </label>
              </div>

              {/* Direct Offline PDF Download Button */}
              <div className="pt-2 border-t border-[#EAEAEA] dark:border-[#282828] flex items-center justify-between text-[11px]">
                <span className="text-[#888888]">Need an offline copy?</span>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isDownloadingPdf}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#252525] border border-[#E0E0E0] dark:border-[#383838] text-[#111111] dark:text-white hover:bg-[#F2F2F2] dark:hover:bg-[#2E2E2E] font-semibold text-[10px] transition-colors"
                >
                  {pdfDownloaded ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span>Downloaded</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3 h-3 text-[#FF8A00]" />
                      <span>{isDownloadingPdf ? 'Generating...' : 'Download PDF'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* SEND BUTTON: Prominent Orange Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmOpen(true)}
                disabled={isSending || !isEmailValid}
                className="w-full py-3.5 px-6 rounded-xl bg-[#FF8A00] hover:bg-[#E67C00] active:scale-[0.99] text-black font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-4 h-4 text-black animate-spin" />
                    <span>Dispatching...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 text-black" />
                    <span>SEND SECURITY REPORT</span>
                  </>
                )}
              </button>
            </div>

            {!hasApiKey && (
              <p className="text-[10px] text-amber-600 dark:text-amber-400 text-center font-medium">
                Resend API key is required to send emails.{' '}
                <button
                  onClick={() => setIsSettingsOpen(true)}
                  className="underline hover:text-[#FF8A00] font-bold"
                >
                  Configure in Settings
                </button>
              </p>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: LIVE EMAIL PREVIEW */}
        <div className="lg:col-span-7 h-[680px]">
          <EmailPreview data={compiledData} includePdf={includePdf} />
        </div>
      </div>

      {/* 7. EMAIL HISTORY TABLE */}
      <div className="pt-2">
        <EmailHistoryTable logs={emailLogs} />
      </div>

      {/* 8. EMAIL SETTINGS MODAL */}
      <EmailSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={localEmailConfig}
        onSave={handleSaveEmailConfigInternal}
        onTestConnection={handleSendTestInternal}
      />

      {/* 6. SEND CONFIRMATION MODAL */}
      <SendConfirmModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleDispatchEmail}
        isSending={isSending}
        sendingStep={sendingStep}
        data={compiledData}
        includePdf={includePdf}
        hasApiKey={hasApiKey}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />
    </div>
  );
};
