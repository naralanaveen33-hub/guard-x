import React, { useState } from 'react';
import {
  Shield,
  Wifi,
  FileCheck,
  Rocket,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { SecurityCardData, SecurityCheckState } from '../types';

interface SecurityCardProps {
  card: SecurityCardData;
  type: 'malware' | 'network' | 'file' | 'startup' | 'updates';
  defaultExpanded?: boolean;
}

export const SecurityCard: React.FC<SecurityCardProps> = ({
  card,
  type,
  defaultExpanded = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const getIcon = () => {
    switch (type) {
      case 'malware':
        return <Shield className="w-5 h-5 text-[#FF8A00]" />;
      case 'network':
        return <Wifi className="w-5 h-5 text-[#FF8A00]" />;
      case 'file':
        return <FileCheck className="w-5 h-5 text-[#FF8A00]" />;
      case 'startup':
        return <Rocket className="w-5 h-5 text-[#FF8A00]" />;
      case 'updates':
        return <RefreshCw className="w-5 h-5 text-[#FF8A00]" />;
    }
  };

  const getStatusBadge = (state: SecurityCheckState) => {
    switch (state) {
      case 'SAFE':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#EAEAEA] dark:bg-[#222222] text-[#111111] dark:text-white border border-[#E0E0E0] dark:border-[#333333]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#27C93F]" />
            PROTECTED
          </span>
        );
      case 'WARNING':
      case 'ATTENTION_REQUIRED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FF8A00]/15 text-[#FF8A00] border border-[#FF8A00]/40">
            <AlertTriangle className="w-3.5 h-3.5 text-[#FF8A00]" />
            ATTENTION
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#F2F2F2] dark:bg-[#1C1C1C] text-[#888888] border border-[#E5E5E5] dark:border-[#2E2E2E]">
            <HelpCircle className="w-3.5 h-3.5 text-[#888888]" />
            UNKNOWN
          </span>
        );
    }
  };

  const isProtected = card.status === 'SAFE';

  return (
    <div
      className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
        isProtected
          ? 'bg-white dark:bg-[#161616] border-[#E5E5E5] dark:border-[#262626] hover:border-[#CCCCCC] dark:hover:border-[#383838]'
          : 'bg-white dark:bg-[#181818] border-[#FF8A00]/60 shadow-sm'
      }`}
    >
      {/* Main Card Header */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="p-5 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none"
      >
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-[#F4F4F4] dark:bg-[#202020] border border-[#E5E5E5] dark:border-[#2A2A2A] shrink-0 mt-0.5">
            {getIcon()}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-base tracking-tight text-[#111111] dark:text-white">
                {card.title}
              </h3>
            </div>
            <p className="text-xs font-semibold text-[#111111] dark:text-[#E0E0E0]">
              {card.summary}
            </p>
            <p className="text-xs text-[#666666] dark:text-[#999999] leading-relaxed max-w-xl">
              {card.explanation}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 self-end sm:self-center">
          {getStatusBadge(card.status)}
          <button
            type="button"
            aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
            className="p-1 rounded-lg text-[#888888] hover:text-[#111111] dark:hover:text-white transition-colors"
          >
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Technical & Subsystem Metrics */}
      {isExpanded && (
        <div className="px-5 pb-5 pt-2 border-t border-[#EAEAEA] dark:border-[#222222] bg-[#FAFAFA] dark:bg-[#121212] space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono text-[#777777] dark:text-[#888888]">
            <span>
              Audited Subsystem Items: <strong className="text-[#111111] dark:text-white">{card.items_checked}</strong>
            </span>
            <span>
              Flagged for Attention: <strong className={card.items_flagged > 0 ? 'text-[#FF8A00]' : 'text-[#111111] dark:text-white'}>{card.items_flagged}</strong>
            </span>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-[#1A1A1A] border border-[#E5E5E5] dark:border-[#282828] font-mono text-[11px] text-[#555555] dark:text-[#AAAAAA] break-words leading-relaxed">
            <span className="text-[#FF8A00] font-bold">VERIFIED SYSTEM METRICS: </span>
            {card.technical_detail}
          </div>
        </div>
      )}
    </div>
  );
};

