/**
 * SettingsView.tsx - Reduced to EXACTLY FOUR settings:
 * 1. Appearance: Light / Dark
 * 2. Floating Companion: ON / OFF
 * 3. Sound: ON / OFF
 * 4. Launch at Startup: ON / OFF
 */

import React, { useState } from 'react';
import { Moon, Sun, Bot, Volume2, Power, Check } from 'lucide-react';
import { Switch } from '../components/ui/Switch';

interface SettingsViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: (newTheme: 'dark' | 'light') => void;
  companionEnabled: boolean;
  onToggleCompanion: (enabled: boolean) => void;
  soundEnabled: boolean;
  onToggleSound: (enabled: boolean) => void;
  launchAtStartup: boolean;
  onToggleLaunchAtStartup: (enabled: boolean) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onToggleTheme,
  companionEnabled,
  onToggleCompanion,
  soundEnabled,
  onToggleSound,
  launchAtStartup,
  onToggleLaunchAtStartup,
}) => {
  const [saveIndicator, setSaveIndicator] = useState<string | null>(null);

  const showSaveNotice = (label: string) => {
    setSaveIndicator(label);
    setTimeout(() => setSaveIndicator(null), 1800);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 py-8 px-4">
      {/* Header */}
      <div className="border-b border-[#E5E5E5] dark:border-[#262626] pb-5">
        <h1 className="text-2xl font-black tracking-tight text-[#111111] dark:text-white">
          Settings
        </h1>
        <p className="text-xs text-[#666666] dark:text-[#888888] mt-1">
          Preferences save automatically.
        </p>
      </div>

      {/* Save indicator pill */}
      {saveIndicator && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F2F2F2] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] text-xs font-semibold text-[#111111] dark:text-white animate-in fade-in duration-150 w-fit">
          <Check className="w-3.5 h-3.5 text-[#FF8A00]" />
          <span>{saveIndicator} saved</span>
        </div>
      )}

      {/* Exactly Four Settings */}
      <div className="divide-y divide-[#E5E5E5] dark:divide-[#262626] rounded-2xl bg-[#F2F2F2] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] overflow-hidden">
        {/* 1. Appearance: Light / Dark */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#222222] border border-[#E5E5E5] dark:border-[#333333] flex items-center justify-center text-[#111111] dark:text-white">
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-[#FF8A00]" />
              ) : (
                <Sun className="w-4 h-4 text-[#FF8A00]" />
              )}
            </div>
            <div>
              <span className="font-bold text-sm text-[#111111] dark:text-white block">
                Appearance
              </span>
              <span className="text-xs text-[#666666] dark:text-[#888888]">
                Switch between light and dark themes
              </span>
            </div>
          </div>

          {/* macOS Segmented Switch */}
          <div className="flex items-center bg-white dark:bg-[#222222] border border-[#E5E5E5] dark:border-[#333333] p-1 rounded-xl">
            <button
              onClick={() => {
                onToggleTheme('light');
                showSaveNotice('Appearance');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                theme === 'light'
                  ? 'bg-[#111111] text-white shadow-sm'
                  : 'text-[#666666] hover:text-[#111111]'
              }`}
            >
              Light
            </button>
            <button
              onClick={() => {
                onToggleTheme('dark');
                showSaveNotice('Appearance');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                theme === 'dark'
                  ? 'bg-white text-black shadow-sm'
                  : 'text-[#888888] hover:text-white'
              }`}
            >
              Dark
            </button>
          </div>
        </div>

        {/* 2. Floating Companion: ON / OFF */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#222222] border border-[#E5E5E5] dark:border-[#333333] flex items-center justify-center text-[#111111] dark:text-white">
              <Bot className="w-4 h-4 text-[#FF8A00]" />
            </div>
            <div>
              <span className="font-bold text-sm text-[#111111] dark:text-white block">
                Floating Companion
              </span>
              <span className="text-xs text-[#666666] dark:text-[#888888]">
                Display 3D cyber robot on desktop
              </span>
            </div>
          </div>

          <Switch
            checked={companionEnabled}
            onChange={(next) => {
              onToggleCompanion(next);
              showSaveNotice('Floating Companion');
            }}
            ariaLabel="Floating Companion"
          />
        </div>

        {/* 3. Sound: ON / OFF */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#222222] border border-[#E5E5E5] dark:border-[#333333] flex items-center justify-center text-[#111111] dark:text-white">
              <Volume2 className="w-4 h-4 text-[#FF8A00]" />
            </div>
            <div>
              <span className="font-bold text-sm text-[#111111] dark:text-white block">
                Sound
              </span>
              <span className="text-xs text-[#666666] dark:text-[#888888]">
                Play audio chimes during scans and alerts
              </span>
            </div>
          </div>

          <Switch
            checked={soundEnabled}
            onChange={(next) => {
              onToggleSound(next);
              showSaveNotice('Sound');
            }}
            ariaLabel="Sound"
          />
        </div>

        {/* 4. Launch at Startup: ON / OFF */}
        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#222222] border border-[#E5E5E5] dark:border-[#333333] flex items-center justify-center text-[#111111] dark:text-white">
              <Power className="w-4 h-4 text-[#FF8A00]" />
            </div>
            <div>
              <span className="font-bold text-sm text-[#111111] dark:text-white block">
                Launch at Startup
              </span>
              <span className="text-xs text-[#666666] dark:text-[#888888]">
                Start GUARDX automatically at macOS login
              </span>
            </div>
          </div>

          <Switch
            checked={launchAtStartup}
            onChange={(next) => {
              onToggleLaunchAtStartup(next);
              showSaveNotice('Launch at Startup');
            }}
            ariaLabel="Launch at Startup"
          />
        </div>
      </div>
    </div>
  );
};
