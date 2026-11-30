import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { SecurityOverallState } from '../types';
import { tauriBridge } from '../services/tauriBridge';

interface NavbarProps {
  score: number;
  overallState: SecurityOverallState;
  onScanClick: () => void;
  isScanning: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  unreadAlertsCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  score,
  overallState,
  onScanClick,
  isScanning,
  theme,
  onToggleTheme,
  unreadAlertsCount,
}) => {
  return (
    <header className="h-12 border-b border-[#E5E5E5] dark:border-[#262626] bg-white dark:bg-[#111111] px-4 flex items-center justify-between select-none z-30 shrink-0 transition-colors">
      {/* Left: macOS Traffic Lights + Minimal Brand */}
      <div className="flex items-center gap-4">
        {/* macOS traffic lights styling & controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => tauriBridge.hideMainWindow()}
            title="Close to Dock (Command+W)"
            aria-label="Close"
            className="w-3 h-3 rounded-full bg-[#FF5F56] border border-[#E0443E]/50 hover:brightness-90 active:scale-95 transition-transform cursor-pointer"
          />
          <button
            onClick={() => tauriBridge.minimizeMainWindow()}
            title="Minimize to Dock (Command+M)"
            aria-label="Minimize"
            className="w-3 h-3 rounded-full bg-[#FFBD2E] border border-[#DEA123]/50 hover:brightness-90 active:scale-95 transition-transform cursor-pointer"
          />
          <button
            onClick={() => tauriBridge.toggleMaximizeMainWindow()}
            title="Zoom / Fullscreen"
            aria-label="Zoom"
            className="w-3 h-3 rounded-full bg-[#27C93F] border border-[#1AAB29]/50 hover:brightness-90 active:scale-95 transition-transform cursor-pointer"
          />
        </div>

        <div className="h-4 w-[1px] bg-[#E5E5E5] dark:bg-[#262626]" />

        <div className="flex items-center gap-2">
          <span className="font-extrabold text-sm tracking-tight text-[#111111] dark:text-white">
            GUARD<span className="text-[#FF8A00]">X</span>
          </span>
        </div>
      </div>

      {/* Right: Security Score Pill + Theme Toggle */}
      <div className="flex items-center gap-3">
        {/* Score Pill */}
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#F2F2F2] dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] text-xs font-semibold text-[#111111] dark:text-white">
          <span className="w-2 h-2 rounded-full bg-[#FF8A00]" />
          <span>Score: {score}/100</span>
        </div>

        {/* Theme Toggle */}
        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-1.5 rounded-full bg-[#F2F2F2] dark:bg-[#181818] hover:bg-[#E5E5E5] dark:hover:bg-[#222222] text-[#111111] dark:text-white border border-[#E5E5E5] dark:border-[#262626] transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-[#FF8A00]" />
          ) : (
            <Moon className="w-4 h-4 text-[#FF8A00]" />
          )}
        </button>
      </div>
    </header>
  );
};
