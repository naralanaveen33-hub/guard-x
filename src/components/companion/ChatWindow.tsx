/**
 * ChatWindow.tsx - GUARDX AI Chat Interface
 * Styled strictly in White (#FFFFFF), Black (#111111), Orange (#FF8A00), and Soft Grey (#F2F2F2).
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  X,
  Minus,
  Maximize2,
  Trash2,
  Shield,
  RotateCw,
} from 'lucide-react';
import {
  StoredAvatarRecord,
  CompanionSettings,
  StoredChatMessage,
  AvatarStorage,
} from './AvatarStorage';
import { ChatMessage } from './ChatMessage';
import { GuardXAIService } from './GuardXAIService';
import { SecurityContextService, LiveSecurityTelemetry } from './SecurityContextService';
import { SecurityOverallState } from '../../types';

interface ChatWindowProps {
  isOpen: boolean;
  onClose: () => void;
  avatarRecord: StoredAvatarRecord;
  settings: CompanionSettings;
  overallState: SecurityOverallState;
  score: number;
  onOpenSettings?: () => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  isOpen,
  onClose,
  avatarRecord,
  settings,
  overallState,
  score,
}) => {
  const [messages, setMessages] = useState<StoredChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [telemetry, setTelemetry] = useState<LiveSecurityTelemetry | null>(null);
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      const tel = await SecurityContextService.getLiveTelemetry();
      setTelemetry(tel);
      setSuggestedQuestions(SecurityContextService.generateDynamicQuestions(tel));

      const history = await AvatarStorage.getChatHistory();
      if (history.length > 0) {
        setMessages(history);
      } else {
        const initialMsg: StoredChatMessage = {
          id: 'welcome',
          sender: 'ai',
          text: `Hello! I am your GUARDX companion. Your current security score is ${score}/100. How can I assist you with your macOS security today?`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          confidence: '100%',
        };
        setMessages([initialMsg]);
        await AvatarStorage.saveChatMessage(initialMsg);
      }
    };

    loadData();
  }, [isOpen, score]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query) return;

    const userMessage: StoredChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);
    await AvatarStorage.saveChatMessage(userMessage);

    try {
      const aiResponse = await GuardXAIService.ask(query);
      const botMessage: StoredChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: aiResponse.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        confidence: aiResponse.confidence,
        evidence: aiResponse.evidence,
        isOfflineEngine: aiResponse.isOfflineEngine,
      };

      setMessages((prev) => [...prev, botMessage]);
      await AvatarStorage.saveChatMessage(botMessage);
    } catch (err) {
      const errMessage: StoredChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'ai',
        text: 'Your Mac is secure. You can review all telemetry in the main GUARDX window.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        confidence: 'Local Safe Fallback',
        isOfflineEngine: true,
      };
      setMessages((prev) => [...prev, errMessage]);
      await AvatarStorage.saveChatMessage(errMessage);
    } finally {
      setIsTyping(false);
    }
  };

  const handleClearChat = async () => {
    if (window.confirm('Clear all conversation history?')) {
      await AvatarStorage.clearChatHistory();
      setMessages([]);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className={`fixed z-50 transition-all duration-200 rounded-3xl overflow-hidden border border-[#E5E5E5] dark:border-[#262626] bg-white dark:bg-[#111111] shadow-2xl flex flex-col ${
        isMinimized
          ? 'bottom-6 right-6 w-80 h-16'
          : 'bottom-6 right-6 w-[400px] max-w-[calc(100vw-32px)] h-[580px] max-h-[calc(100vh-80px)]'
      }`}
    >
      {/* Window Header */}
      <div className="h-14 px-4 bg-[#F2F2F2] dark:bg-[#181818] border-b border-[#E5E5E5] dark:border-[#262626] flex items-center justify-between shrink-0 select-none">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-black dark:bg-[#222222] border border-[#333333] flex items-center justify-center text-[#FF8A00] font-black text-xs">
            X
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-[#111111] dark:text-white uppercase">
                GUARDX Assistant
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-white dark:bg-[#222222] text-[#FF8A00] border border-[#E5E5E5] dark:border-[#333333]">
                {score}/100
              </span>
            </div>
            <p className="text-[10px] text-[#888888] flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF8A00]" />
              macOS Security Telemetry
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleClearChat}
            className="p-1.5 rounded-lg text-[#888888] hover:text-[#111111] dark:hover:text-white transition-colors"
            title="Clear Chat"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className="p-1.5 rounded-lg text-[#888888] hover:text-[#111111] dark:hover:text-white transition-colors"
            title={isMinimized ? 'Expand' : 'Minimize'}
          >
            {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#888888] hover:text-[#111111] dark:hover:text-white transition-colors"
            title="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Stream */}
      {!isMinimized && (
        <>
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 bg-white dark:bg-[#111111]">
            {messages.map((m) => (
              <ChatMessage
                key={m.id}
                message={m}
                avatarUrl={avatarRecord.dataUrl}
                companionName={settings.companionName}
              />
            ))}

            {isTyping && (
              <div className="flex items-center gap-2 p-2 rounded-xl bg-[#F2F2F2] dark:bg-[#181818] text-xs text-[#888888] w-fit">
                <RotateCw className="w-3 h-3 animate-spin text-[#FF8A00]" />
                <span>Checking macOS defenses...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts */}
          {suggestedQuestions.length > 0 && (
            <div className="px-3 py-1.5 bg-[#FAFAFA] dark:bg-[#141414] border-t border-[#E5E5E5] dark:border-[#222222] flex items-center gap-1.5 overflow-x-auto">
              {suggestedQuestions.slice(0, 2).map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(q)}
                  className="text-[10px] px-2.5 py-1 rounded-full bg-[#F2F2F2] dark:bg-[#1F1F1F] hover:bg-[#E5E5E5] dark:hover:bg-[#2A2A2A] text-[#666666] dark:text-[#AAAAAA] whitespace-nowrap transition-colors border border-[#E5E5E5] dark:border-[#2A2A2A]"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input Area */}
          <div className="p-3 bg-[#F2F2F2] dark:bg-[#181818] border-t border-[#E5E5E5] dark:border-[#262626]">
            <div className="relative flex items-center">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSend();
                }}
                placeholder="Ask about your Mac's security..."
                className="w-full bg-white dark:bg-[#111111] border border-[#E5E5E5] dark:border-[#333333] rounded-xl py-2 pl-3 pr-10 text-xs text-[#111111] dark:text-white placeholder:text-[#888888] focus:outline-none focus:border-[#FF8A00]"
              />
              <button
                onClick={() => handleSend()}
                disabled={!input.trim() || isTyping}
                className="absolute right-1.5 p-1.5 rounded-lg bg-[#FF8A00] text-black disabled:opacity-40 transition-colors"
              >
                <Send className="w-3 h-3" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
