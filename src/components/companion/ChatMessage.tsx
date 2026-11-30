/**
 * ChatMessage.tsx - GUARDX Chat Message Bubble
 * Styled strictly in White (#FFFFFF), Black (#111111), Orange (#FF8A00), and Soft Grey (#F2F2F2).
 */

import React, { useState } from 'react';
import { User, Check, Copy, FileCode } from 'lucide-react';
import { StoredChatMessage } from './AvatarStorage';

interface ChatMessageProps {
  message: StoredChatMessage;
  companionName: string;
  avatarUrl: string;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  companionName,
  avatarUrl,
}) => {
  const [copied, setCopied] = useState(false);
  const isAi = message.sender === 'ai';

  const handleCopy = () => {
    navigator.clipboard.writeText(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`flex items-start gap-2.5 my-2 ${
        isAi ? 'flex-row' : 'flex-row-reverse'
      } group`}
    >
      {/* Icon */}
      <div
        className={`w-7 h-7 rounded-xl overflow-hidden shrink-0 border flex items-center justify-center ${
          isAi
            ? 'border-[#333333] bg-[#111111]'
            : 'border-[#E5E5E5] dark:border-[#333333] bg-[#F2F2F2] dark:bg-[#222222]'
        }`}
      >
        {isAi ? (
          <img
            src={avatarUrl}
            alt={companionName}
            className="w-full h-full object-cover"
          />
        ) : (
          <User className="w-3.5 h-3.5 text-[#666666] dark:text-[#AAAAAA]" />
        )}
      </div>

      {/* Message Bubble Container */}
      <div
        className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed space-y-1.5 border transition-all ${
          isAi
            ? 'bg-[#F2F2F2] dark:bg-[#181818] border-[#E5E5E5] dark:border-[#262626] text-[#111111] dark:text-white'
            : 'bg-[#FF8A00] border-[#FF8A00] text-black font-medium'
        }`}
      >
        {/* Header Metadata */}
        <div
          className={`flex items-center justify-between text-[10px] gap-2 pb-1 border-b ${
            isAi
              ? 'border-[#E5E5E5] dark:border-[#262626] text-[#888888]'
              : 'border-black/20 text-black/80 font-bold'
          }`}
        >
          <span className="font-bold uppercase tracking-wider">
            {isAi ? companionName : 'YOU'}
          </span>
          <div className="flex items-center gap-1.5">
            <span>{message.timestamp}</span>
            {isAi && (
              <button
                onClick={handleCopy}
                className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:text-[#FF8A00]"
                title="Copy text"
              >
                {copied ? <Check className="w-3 h-3 text-[#FF8A00]" /> : <Copy className="w-3 h-3" />}
              </button>
            )}
          </div>
        </div>

        {/* Message Content */}
        <div className="whitespace-pre-wrap font-normal leading-relaxed">
          {message.text}
        </div>

        {/* Evidence Card if attached */}
        {message.evidence && (
          <div className="mt-1.5 p-2 rounded-xl bg-white dark:bg-black border border-[#E5E5E5] dark:border-[#262626] text-[10px] font-mono text-[#666666] dark:text-[#AAAAAA] space-y-0.5">
            <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-[#FF8A00]">
              <FileCode className="w-3 h-3" />
              Evidence
            </div>
            <div className="break-all">{message.evidence}</div>
          </div>
        )}
      </div>
    </div>
  );
};
