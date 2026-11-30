import React, { useState } from 'react';
import {
  X,
  Key,
  Mail,
  Send,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  Server,
} from 'lucide-react';
import { EmailConfig } from '../../types';

interface EmailSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: EmailConfig;
  onSave: (config: EmailConfig) => Promise<void>;
  onTestConnection: () => Promise<string>;
}

export const EmailSettingsModal: React.FC<EmailSettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onSave,
  onTestConnection,
}) => {
  const [formData, setFormData] = useState<EmailConfig>({ ...config });
  const [showKey, setShowKey] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    try {
      await onSave(formData);
      setFeedback({ text: 'Email settings saved successfully.' });
      setTimeout(() => setFeedback(null), 3500);
    } catch (err: any) {
      setFeedback({ text: `Failed to save: ${err.message || err.toString()}`, isError: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTest = async () => {
    setIsTesting(true);
    setFeedback(null);
    try {
      const res = await onTestConnection();
      setFeedback({ text: res || 'Test connection email dispatched successfully.' });
      setTimeout(() => setFeedback(null), 4500);
    } catch (err: any) {
      setFeedback({ text: `Connection test error: ${err.message || err.toString()}`, isError: true });
    } finally {
      setIsTesting(false);
    }
  };

  const isConnected = !!formData.api_key && formData.api_key.trim().length > 5;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#2D2D2D] rounded-2xl shadow-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAEAEA] dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#1C1C1C]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FF8A00]/10 text-[#FF8A00]">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-[#111111] dark:text-white tracking-tight">
                Email Service Settings
              </h2>
              <p className="text-[11px] text-[#666666] dark:text-[#888888]">
                Configure Resend API credentials for automated security reports
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#888888] hover:text-[#111111] dark:hover:text-white hover:bg-[#EAEAEA] dark:hover:bg-[#252525] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Indicator */}
        <div className="px-6 py-3 bg-[#F2F2F2] dark:bg-[#202020] border-b border-[#EAEAEA] dark:border-[#262626] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${
                isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span className="font-bold text-[#111111] dark:text-white">
              {isConnected ? 'Resend API Configured' : 'Resend API Key Required'}
            </span>
          </div>
          <span className="text-[10px] font-mono text-[#888888]">
            Provider: Resend (Cloud)
          </span>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mx-6 mt-4 p-3 rounded-xl border text-xs flex items-center gap-2 ${
              feedback.isError
                ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400'
                : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {feedback.isError ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            ) : (
              <Check className="w-4 h-4 shrink-0 text-emerald-500" />
            )}
            <span className="font-medium">{feedback.text}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
          {/* Resend API Key */}
          <div className="space-y-1">
            <label className="block font-bold text-[#111111] dark:text-white">
              Resend API Key
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={formData.api_key}
                onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
                placeholder="re_xxxxxxxxxxxxxx"
                className="w-full bg-[#FAFAFA] dark:bg-[#202020] border border-[#E0E0E0] dark:border-[#333333] rounded-xl px-3 py-2 pr-10 text-[#111111] dark:text-white font-mono placeholder:text-[#999999] focus:outline-none focus:border-[#FF8A00] transition-colors"
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#888888] hover:text-[#111111] dark:hover:text-white"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[10px] text-[#888888]">
              Your Resend API token from resend.com/api-keys. Stored strictly in local SQLite.
            </p>
          </div>

          {/* Sender Email */}
          <div className="space-y-1">
            <label className="block font-bold text-[#111111] dark:text-white">
              Sender Email Address
            </label>
            <input
              type="text"
              value={formData.sender_email}
              onChange={(e) => setFormData({ ...formData, sender_email: e.target.value })}
              placeholder="GUARDX Security <alerts@resend.dev>"
              className="w-full bg-[#FAFAFA] dark:bg-[#202020] border border-[#E0E0E0] dark:border-[#333333] rounded-xl px-3 py-2 text-[#111111] dark:text-white font-mono placeholder:text-[#999999] focus:outline-none focus:border-[#FF8A00] transition-colors"
            />
            <p className="text-[10px] text-[#888888]">
              Defaults to onboarding@resend.dev or alerts@resend.dev for test domains.
            </p>
          </div>

          {/* Recipient Email Default */}
          <div className="space-y-1">
            <label className="block font-bold text-[#111111] dark:text-white">
              Default Recipient Email
            </label>
            <input
              type="email"
              value={formData.recipient_email}
              onChange={(e) => setFormData({ ...formData, recipient_email: e.target.value })}
              placeholder="security@enterprise.com"
              className="w-full bg-[#FAFAFA] dark:bg-[#202020] border border-[#E0E0E0] dark:border-[#333333] rounded-xl px-3 py-2 text-[#111111] dark:text-white font-mono placeholder:text-[#999999] focus:outline-none focus:border-[#FF8A00] transition-colors"
            />
          </div>

          {/* Security Notice */}
          <div className="p-3 rounded-xl bg-[#FAFAFA] dark:bg-[#202020] border border-[#EAEAEA] dark:border-[#2D2D2D] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#FF8A00] shrink-0 mt-0.5" />
            <p className="text-[10px] text-[#666666] dark:text-[#999999] leading-relaxed">
              <strong>Local Security Guarantee:</strong> GUARDX never transmits API secrets to third parties. Tokens are saved encrypted in macOS application data storage.
            </p>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-between border-t border-[#EAEAEA] dark:border-[#262626]">
            <button
              type="button"
              onClick={handleTest}
              disabled={isTesting || !formData.api_key}
              className="px-4 py-2 rounded-xl bg-white dark:bg-[#242424] hover:bg-[#EAEAEA] dark:hover:bg-[#2E2E2E] text-[#111111] dark:text-white border border-[#E0E0E0] dark:border-[#383838] font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5 text-[#FF8A00]" />
              <span>{isTesting ? 'Testing...' : 'Test Connection'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#666666] dark:text-[#AAAAAA] hover:text-[#111111] dark:hover:text-white transition-colors"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-[#FF8A00] hover:bg-[#E67C00] text-black font-extrabold text-xs transition-transform active:scale-95 shadow-xs disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
