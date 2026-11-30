import React from 'react';
import {
  X,
  Send,
  AlertTriangle,
  CheckCircle,
  FileText,
  Mail,
  Paperclip,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { CompiledReportData } from './reportHelpers';

interface SendConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isSending: boolean;
  sendingStep: string;
  data: CompiledReportData;
  includePdf: boolean;
  hasApiKey: boolean;
  onOpenSettings: () => void;
}

export const SendConfirmModal: React.FC<SendConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isSending,
  sendingStep,
  data,
  includePdf,
  hasApiKey,
  onOpenSettings,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#2D2D2D] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAEAEA] dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#1C1C1C]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FF8A00]/10 text-[#FF8A00]">
              <Send className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-[#111111] dark:text-white">
                Dispatch Security Report
              </h2>
              <p className="text-[11px] text-[#666666] dark:text-[#888888]">
                Review recipient and payload before transmission
              </p>
            </div>
          </div>
          {!isSending && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#888888] hover:text-[#111111] dark:hover:text-white hover:bg-[#EAEAEA] dark:hover:bg-[#252525] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 text-xs">
          {!hasApiKey ? (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 space-y-2">
              <div className="flex items-center gap-2 font-bold text-amber-800 dark:text-amber-400">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Resend API Key Missing</span>
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
                An active Resend API key is required to dispatch security reports to email. Please enter your API key in Email Settings.
              </p>
              <button
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="mt-1 px-3 py-1.5 rounded-lg bg-[#FF8A00] hover:bg-[#E67C00] text-black font-extrabold text-[11px] transition-colors"
              >
                Configure Resend API Key
              </button>
            </div>
          ) : (
            <>
              {/* Summary of dispatch */}
              <div className="space-y-2.5 p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#202020] border border-[#E5E5E5] dark:border-[#2D2D2D]">
                <div className="flex items-center justify-between pb-2 border-b border-[#EAEAEA] dark:border-[#2C2C2C]">
                  <span className="text-[#666666] dark:text-[#888888]">Recipient:</span>
                  <span className="font-bold font-mono text-[#111111] dark:text-white">
                    {data.recipient}
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-[#EAEAEA] dark:border-[#2C2C2C]">
                  <span className="text-[#666666] dark:text-[#888888]">Report Type:</span>
                  <span className="font-bold text-[#111111] dark:text-white">
                    {data.reportType}
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-[#EAEAEA] dark:border-[#2C2C2C]">
                  <span className="text-[#666666] dark:text-[#888888]">Security Score:</span>
                  <span className="font-black text-[#FF8A00]">
                    {data.score} / 100 ({data.protectionStatus})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#666666] dark:text-[#888888]">PDF Attachment:</span>
                  <span className="font-bold text-[#111111] dark:text-white">
                    {includePdf ? 'Included (~115 KB)' : 'Disabled'}
                  </span>
                </div>
              </div>

              {isSending ? (
                <div className="p-4 rounded-xl bg-[#FAFAFA] dark:bg-[#1E1E1E] border border-[#EAEAEA] dark:border-[#2D2D2D] flex items-center gap-3">
                  <Loader2 className="w-5 h-5 text-[#FF8A00] animate-spin shrink-0" />
                  <div>
                    <div className="font-bold text-[#111111] dark:text-white">
                      Dispatching Report...
                    </div>
                    <div className="text-[11px] text-[#666666] dark:text-[#888888]">
                      {sendingStep}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[#666666] dark:text-[#888888] leading-relaxed">
                  Clicking confirm will compile the verified macOS audit data and transmit it via the Resend API.
                </p>
              )}
            </>
          )}

          {/* Action buttons */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#EAEAEA] dark:border-[#262626]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSending}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#AAAAAA] hover:text-[#111111] dark:hover:text-white transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isSending || !hasApiKey}
              className="px-5 py-2.5 rounded-xl bg-[#FF8A00] hover:bg-[#E67C00] text-black font-extrabold text-xs transition-transform active:scale-95 shadow-xs disabled:opacity-50 flex items-center gap-2"
            >
              {isSending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
                  <span>Dispatching...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 text-black" />
                  <span>Confirm & Dispatch Email</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
