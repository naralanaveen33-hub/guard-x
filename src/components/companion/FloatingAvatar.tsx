/**
 * FloatingAvatar.tsx - GUARDX Character Companion Avatar
 * Styled strictly in White (#FFFFFF), Black (#111111), Orange (#FF8A00), and Soft Grey (#F2F2F2).
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { EyeBlinkAnimation } from './EyeBlinkAnimation';
import { StoredAvatarRecord, CompanionSettings } from './AvatarStorage';
import { Settings, MessageSquare, Volume2, VolumeX, Move } from 'lucide-react';
import { SecurityOverallState } from '../../types';
import { soundEffects } from '../../services/soundEffects';
import { tauriBridge } from '../../services/tauriBridge';

interface FloatingAvatarProps {
  avatarRecord: StoredAvatarRecord;
  settings: CompanionSettings;
  overallState: SecurityOverallState;
  score: number;
  isChatOpen: boolean;
  onToggleChat: () => void;
  onOpenSettings: () => void;
  onUpdateSettings: (newSettings: Partial<CompanionSettings>) => Promise<void>;
  speakingMessage?: string | null;
  nativeWindowMode?: boolean;
  onContextMenu?: (e: React.MouseEvent) => void;
  onOpenDashboard?: () => void;
}

export const FloatingAvatar: React.FC<FloatingAvatarProps> = ({
  avatarRecord,
  settings,
  overallState,
  score,
  isChatOpen,
  onToggleChat,
  onOpenSettings,
  onUpdateSettings,
  speakingMessage,
  nativeWindowMode = false,
  onContextMenu,
  onOpenDashboard,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: -1, y: -1 });
  const [isHovered, setIsHovered] = useState(false);
  const [floatOffsetY, setFloatOffsetY] = useState(0);
  const [floatAngle, setFloatAngle] = useState(0);
  const [cursorGaze, setCursorGaze] = useState({ tiltX: 0, tiltY: 0 });

  useEffect(() => {
    soundEffects.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  useEffect(() => {
    if (speakingMessage && !isChatOpen) {
      soundEffects.playMessageChime();
    }
  }, [speakingMessage, isChatOpen]);

  const dragStartPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasDragged = useRef(false);

  const clampPosition = useCallback((x: number, y: number, sizePx: number) => {
    if (typeof window === 'undefined') return { x, y };
    const pad = 16;
    const maxX = window.innerWidth - sizePx - pad;
    const maxY = window.innerHeight - sizePx - pad - 30;
    const minX = pad;
    const minY = 64;

    return {
      x: Math.min(maxX, Math.max(minX, x)),
      y: Math.min(maxY, Math.max(minY, y)),
    };
  }, []);

  const getSizePx = (size: CompanionSettings['avatarSize']): number => {
    switch (size) {
      case 'compact': return 96;
      case 'large': return 160;
      case 'hero': return 200;
      case 'medium':
      default: return 130;
    }
  };

  const sizePx = settings.avatarSizePx || getSizePx(settings.avatarSize);

  useEffect(() => {
    if (nativeWindowMode) return;
    if (settings.position && settings.position.x >= 0 && settings.position.y >= 0) {
      setPosition(clampPosition(settings.position.x, settings.position.y, sizePx));
    } else {
      const defaultX = typeof window !== 'undefined' ? window.innerWidth - sizePx - 32 : 800;
      const defaultY = typeof window !== 'undefined' ? window.innerHeight - sizePx - 36 : 600;
      setPosition(clampPosition(defaultX, defaultY, sizePx));
    }
  }, [settings.position, sizePx, clampPosition, nativeWindowMode]);

  useEffect(() => {
    if (!settings.floatingEnabled) {
      setFloatOffsetY(0);
      setFloatAngle(0);
      return;
    }

    let frameId: number;
    let startTime = performance.now();
    const period = settings.floatingSpeed === 'slow' ? 4000 : settings.floatingSpeed === 'lively' ? 1800 : 2800;
    const amplitude = settings.floatingSpeed === 'slow' ? 4 : settings.floatingSpeed === 'lively' ? 8 : 6;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const phase = (elapsed % period) / period;
      const y = Math.sin(phase * Math.PI * 2) * amplitude;
      const angle = Math.cos(phase * Math.PI * 2) * 1.5;
      setFloatOffsetY(y);
      setFloatAngle(angle);
      frameId = requestAnimationFrame(animate);
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [settings.floatingEnabled, settings.floatingSpeed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = (e.clientX - centerX) / Math.max(window.innerWidth / 2, 1);
      const deltaY = (e.clientY - centerY) / Math.max(window.innerHeight / 2, 1);

      const maxTilt = 8;
      setCursorGaze({
        tiltX: -Math.min(maxTilt, Math.max(-maxTilt, deltaY * maxTilt)),
        tiltY: Math.min(maxTilt, Math.max(-maxTilt, deltaX * maxTilt)),
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;

    if (nativeWindowMode) {
      if ((e.target as HTMLElement).closest('button, input, textarea, [data-no-drag]')) {
        return;
      }
      dragStartPos.current = { x: e.screenX, y: e.screenY };
      hasDragged.current = false;
      tauriBridge.startCompanionDragging();
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    setIsDragging(true);
    hasDragged.current = false;
    dragStartPos.current = { x: e.clientX, y: e.clientY };

    const rect = container.getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });

    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (nativeWindowMode) {
      if (dragStartPos.current) {
        const dist = Math.hypot(e.screenX - dragStartPos.current.x, e.screenY - dragStartPos.current.y);
        if (dist > 5) hasDragged.current = true;
      }
      return;
    }

    if (!isDragging) return;

    const dist = Math.hypot(e.clientX - dragStartPos.current.x, e.clientY - dragStartPos.current.y);
    if (dist > 5) hasDragged.current = true;

    const nextX = e.clientX - dragOffset.x;
    const nextY = e.clientY - dragOffset.y;
    const clamped = clampPosition(nextX, nextY, sizePx);
    setPosition(clamped);
  };

  const handlePointerUp = async (e: React.PointerEvent) => {
    if (nativeWindowMode) {
      if (dragStartPos.current) {
        const dist = Math.hypot(e.screenX - dragStartPos.current.x, e.screenY - dragStartPos.current.y);
        if (dist > 5) hasDragged.current = true;
      }
      return;
    }

    if (!isDragging) return;
    setIsDragging(false);

    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}

    if (hasDragged.current) {
      await onUpdateSettings({ position });
    }
  };

  const handleClick = (e?: React.MouseEvent) => {
    if (e && (e.target as HTMLElement).closest('button, [data-no-click], [data-no-drag]')) return;

    if (nativeWindowMode) {
      if (e && dragStartPos.current) {
        const dist = Math.hypot(e.screenX - dragStartPos.current.x, e.screenY - dragStartPos.current.y);
        if (dist > 5) return;
      }
      if (hasDragged.current) return;
    } else {
      if (hasDragged.current) return;
    }

    soundEffects.playMessageChime();
    onToggleChat();
  };

  const handleDoubleClick = (e?: React.MouseEvent) => {
    if (e && (e.target as HTMLElement).closest('button, [data-no-click], [data-no-drag]')) return;
    soundEffects.playMessageChime();
    onOpenDashboard?.();
  };

  const effectiveSpeech =
    speakingMessage ||
    (isHovered && !isChatOpen
      ? overallState === 'SAFE'
        ? `Security score is ${score}/100. All macOS defenses active.`
        : `Security score is ${score}/100. Action recommended.`
      : null);

  if (!nativeWindowMode && (position.x < 0 || position.y < 0)) return null;

  return (
    <div
      ref={containerRef}
      data-tauri-drag-region={nativeWindowMode ? '' : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu?.(e);
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={
        nativeWindowMode
          ? 'relative select-none mx-auto'
          : 'fixed z-40 select-none touch-none transition-shadow'
      }
      style={
        nativeWindowMode
          ? {
              width: `${sizePx}px`,
              height: `${sizePx}px`,
              transform: `translate3d(0, ${floatOffsetY}px, 0) perspective(700px) rotateX(${cursorGaze.tiltX}deg) rotateY(${cursorGaze.tiltY + floatAngle}deg)`,
              transition: isDragging ? 'none' : 'transform 0.12s ease-out',
              cursor: 'grab',
            }
          : {
              left: `${position.x}px`,
              top: `${position.y}px`,
              width: `${sizePx}px`,
              height: `${sizePx}px`,
              transform: `translate3d(0, ${floatOffsetY}px, 0) perspective(700px) rotateX(${cursorGaze.tiltX}deg) rotateY(${cursorGaze.tiltY + floatAngle}deg)`,
              transition: isDragging ? 'none' : 'transform 0.12s ease-out',
              cursor: isDragging ? 'grabbing' : 'grab',
            }
      }
    >
      {/* Minimal Speech Bubble */}
      {effectiveSpeech && !isChatOpen && (
        <div
          className="absolute -top-16 right-0 max-w-xs pointer-events-auto cursor-pointer p-3 rounded-2xl bg-white dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] text-xs text-[#111111] dark:text-white z-50 shadow-md animate-in fade-in duration-200"
          style={{ minWidth: '180px' }}
          onClick={handleClick}
        >
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF8A00]" />
            <span className="text-[10px] font-bold uppercase text-[#111111] dark:text-white">
              GUARDX
            </span>
          </div>
          <p className="text-[11px] text-[#666666] dark:text-[#AAAAAA] leading-snug">
            {effectiveSpeech}
          </p>
          <div className="absolute -bottom-1.5 right-8 w-3 h-3 bg-white dark:bg-[#181818] border-r border-b border-[#E5E5E5] dark:border-[#262626] rotate-45" />
        </div>
      )}

      {/* Quick Action Ribbon */}
      {isHovered && !isDragging && (
        <div
          data-no-drag
          className="absolute -top-10 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-white dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#333333] px-2 py-1 rounded-full shadow-md z-30 animate-in fade-in"
        >
          <button
            data-no-drag
            onClick={(e) => {
              e.stopPropagation();
              onToggleChat();
            }}
            className="p-1 rounded-full text-[#111111] dark:text-white hover:text-[#FF8A00] transition-colors"
            title="Chat"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>
          <button
            data-no-drag
            onClick={(e) => {
              e.stopPropagation();
              onOpenSettings();
            }}
            className="p-1 rounded-full text-[#111111] dark:text-white hover:text-[#FF8A00] transition-colors"
            title="Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            data-no-drag
            onClick={(e) => {
              e.stopPropagation();
              onUpdateSettings({ soundEnabled: !settings.soundEnabled });
            }}
            className="p-1 rounded-full text-[#111111] dark:text-white hover:text-[#FF8A00] transition-colors"
            title={settings.soundEnabled ? 'Mute' : 'Unmute'}
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#FF8A00]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      )}

      {/* Avatar Container: Black, White, and Orange */}
      <div
        data-tauri-drag-region={nativeWindowMode ? '' : undefined}
        onClick={handleClick}
        className="relative w-full h-full rounded-[26px] overflow-hidden p-[2px] transition-all bg-[#111111] border border-[#333333] shadow-md"
      >
        <div
          data-tauri-drag-region={nativeWindowMode ? '' : undefined}
          className="relative w-full h-full bg-[#111111] rounded-[24px] overflow-hidden flex items-center justify-center"
        >
          <img
            data-tauri-drag-region={nativeWindowMode ? '' : undefined}
            src={avatarRecord.dataUrl}
            alt={settings.companionName}
            className="w-full h-full object-cover pointer-events-none select-none"
            style={{
              transform: `scale(${avatarRecord.crop?.zoom || 1}) translate(${
                (avatarRecord.crop?.x || 0) * 0.5
              }%, ${(avatarRecord.crop?.y || 0) * 0.5}%) rotate(${
                avatarRecord.crop?.rotation || 0
              }deg)`,
            }}
          />

          {settings.blinkingEnabled &&
            avatarRecord.landmarks?.detected &&
            avatarRecord.landmarks.leftEye &&
            avatarRecord.landmarks.rightEye && (
              <EyeBlinkAnimation
                leftEye={avatarRecord.landmarks.leftEye}
                rightEye={avatarRecord.landmarks.rightEye}
                blinkingEnabled={settings.blinkingEnabled}
                width={sizePx}
                height={sizePx}
              />
            )}

          {/* Bottom Minimal Pill */}
          <div
            data-tauri-drag-region={nativeWindowMode ? '' : undefined}
            className="absolute bottom-1.5 inset-x-2 flex items-center justify-between px-2 py-0.5 rounded-full bg-black/90 border border-[#333333]"
          >
            <span className="text-[9px] font-bold text-white uppercase">
              GUARDX
            </span>
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF8A00]" />
              <span className="text-[8px] font-mono text-white">
                {score}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
