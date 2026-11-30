import React from 'react';
import {
  LayoutDashboard,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Sliders,
  Shield,
  Activity,
} from 'lucide-react';

export type NavTab =
  | 'overview'
  | 'scanner'
  | 'threats'
  | 'system'
  | 'reports'
  | 'settings';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activeThreatCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  activeThreatCount = 0,
}) => {
  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'scanner', label: 'Scanner', icon: <ShieldCheck className="w-4 h-4" /> },
    {
      id: 'threats',
      label: 'Alerts',
      icon: <AlertTriangle className="w-4 h-4" />,
      badge: activeThreatCount > 0 ? activeThreatCount : undefined,
    },
    { id: 'system', label: 'System Monitor', icon: <Activity className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports & Email', icon: <FileText className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Sliders className="w-4 h-4" /> },
  ];

  return (
    <aside className="w-56 border-r border-[#E5E5E5] dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#161616] flex flex-col justify-between p-3 select-none shrink-0 transition-colors">
      {/* Navigation Links */}
      <div className="space-y-1">
        <div className="px-3 py-2 text-[10px] font-bold text-[#888888] uppercase tracking-wider">
          GUARDX
        </div>
        {navItems.map((item) => {
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-white dark:bg-[#222222] text-[#111111] dark:text-white shadow-sm border border-[#E5E5E5] dark:border-[#333333]'
                  : 'text-[#666666] dark:text-[#888888] hover:text-[#111111] dark:hover:text-white hover:bg-[#F2F2F2] dark:hover:bg-[#1F1F1F] border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className={isActive ? 'text-[#FF8A00]' : 'text-inherit'}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span className="px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-[#FF8A00] text-black">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Strict Read-Only Security Assurance */}
      <div className="p-3 rounded-xl bg-white dark:bg-[#1C1C1C] border border-[#E5E5E5] dark:border-[#262626]">
        <div className="flex items-center gap-2 mb-1">
          <Shield className="w-3.5 h-3.5 text-[#FF8A00]" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#111111] dark:text-white">
            Read-Only
          </span>
        </div>
        <p className="text-[10px] text-[#888888] leading-tight">
          Strict non-destructive observation policy.
        </p>
      </div>
    </aside>
  );
};
