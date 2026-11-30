/**
 * EyeBlinkAnimation.tsx
 * Production-quality natural eye blinking canvas renderer for GuardX AI Companion.
 * Features:
 * - Natural randomized intervals (2.8s - 5.8s)
 * - Synchronized bilateral blinking
 * - Occasional natural double-blinking (~18% chance)
 * - Smooth eyelid descent and ascent with easing
 * - Skin-tone matched eyelid gradient with natural eyelid crease shadow and soft eyelash curve
 * - Zero unrealistic black-line animations
 * - Reduced-motion support and battery-conscious background suspension
 */

import React, { useEffect, useRef } from 'react';
import { EyeLandmark } from './AvatarStorage';

interface EyeBlinkAnimationProps {
  leftEye?: EyeLandmark;
  rightEye?: EyeLandmark;
  blinkingEnabled: boolean;
  width: number;
  height: number;
  className?: string;
}

export const EyeBlinkAnimation: React.FC<EyeBlinkAnimationProps> = ({
  leftEye,
  rightEye,
  blinkingEnabled = true,
  width,
  height,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    // Support macOS Retina displays
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform before scaling
    ctx.scale(dpr, dpr);

    // Check system prefers-reduced-motion
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!blinkingEnabled || prefersReducedMotion || !leftEye || !rightEye) {
      ctx.clearRect(0, 0, width, height);
      return;
    }

    let animId: number;
    let isMounted = true;

    // Timing state
    let state: 'idle' | 'closing' | 'holding' | 'opening' = 'idle';
    let progress = 0; // 0 (fully open) to 1 (fully closed)
    let stateStartTime = performance.now();
    let nextBlinkDelay = getRandomBlinkInterval();
    let isDoubleBlinkQueued = false;

    // Duration parameters in ms
    const CLOSE_DURATION = 80;
    const HOLD_DURATION = 25;
    const OPEN_DURATION = 100;
    const DOUBLE_BLINK_PAUSE = 120;

    function getRandomBlinkInterval(): number {
      // Human blinking occurs every 2.8 to 5.8 seconds
      return 2800 + Math.random() * 3000;
    }

    const drawEyelid = (eye: EyeLandmark, eyeProgress: number) => {
      if (eyeProgress <= 0.01) return;

      const cx = eye.center.x * width;
      const cy = eye.center.y * height;
      const eyeW = eye.width * width;
      const eyeH = eye.height * height;
      const halfW = eyeW * 0.52;
      const halfH = eyeH * 0.52;

      ctx.save();
      ctx.translate(cx, cy);
      if (eye.angle) {
        ctx.rotate(eye.angle);
      }

      // Smooth easing of eyelid descent
      // progress 0 -> lid at top (-halfH), progress 1 -> lid fully covers bottom (+halfH)
      const easedProgress = Math.sin((eyeProgress * Math.PI) / 2);
      const lidBottomY = -halfH + halfH * 2 * easedProgress;

      // Create clipping mask matching the natural almond shape of the eye socket
      ctx.beginPath();
      ctx.moveTo(-halfW, 0);
      ctx.bezierCurveTo(-halfW * 0.5, -halfH, halfW * 0.5, -halfH, halfW, 0);
      ctx.bezierCurveTo(halfW * 0.5, halfH, -halfW * 0.5, halfH, -halfW, 0);
      ctx.closePath();
      ctx.clip();

      // Sampled skin tone or realistic cybernetic skin fallback
      const baseTone = eye.skinTone || '#c49a75';

      // 1. Natural Eyelid Skin Gradient
      const grad = ctx.createLinearGradient(0, -halfH, 0, lidBottomY);
      grad.addColorStop(0, adjustColorBrightness(baseTone, -15)); // subtle crease shadow
      grad.addColorStop(0.3, baseTone);
      grad.addColorStop(0.85, adjustColorBrightness(baseTone, 8)); // soft light on eyelid fold
      grad.addColorStop(1, adjustColorBrightness(baseTone, -25)); // eyelid edge depth

      ctx.fillStyle = grad;

      // Draw descending upper eyelid curve
      ctx.beginPath();
      ctx.moveTo(-halfW * 1.1, -halfH * 1.2);
      ctx.lineTo(halfW * 1.1, -halfH * 1.2);
      ctx.lineTo(halfW * 1.1, lidBottomY);
      // Natural curved eyelid bottom matching the eye contour
      ctx.bezierCurveTo(
        halfW * 0.4,
        lidBottomY + halfH * 0.25 * easedProgress,
        -halfW * 0.4,
        lidBottomY + halfH * 0.25 * easedProgress,
        -halfW * 1.1,
        lidBottomY
      );
      ctx.closePath();
      ctx.fill();

      // 2. Subtle Eyelid Crease Depth (Upper soft fold)
      if (eyeProgress > 0.3) {
        ctx.beginPath();
        ctx.moveTo(-halfW * 0.8, -halfH * 0.6);
        ctx.quadraticCurveTo(0, -halfH * 0.85, halfW * 0.8, -halfH * 0.6);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.lineWidth = Math.max(1, eyeH * 0.08);
        ctx.stroke();
      }

      // 3. Natural Eyelash Border (Fine, realistic hair line along contact edge)
      if (eyeProgress > 0.65) {
        ctx.beginPath();
        ctx.moveTo(-halfW * 0.95, lidBottomY);
        ctx.bezierCurveTo(
          -halfW * 0.35,
          lidBottomY + halfH * 0.2 * easedProgress,
          halfW * 0.35,
          lidBottomY + halfH * 0.2 * easedProgress,
          halfW * 0.95,
          lidBottomY
        );
        ctx.strokeStyle = 'rgba(25, 20, 15, 0.65)';
        ctx.lineWidth = Math.max(1.2, eyeH * 0.1);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      ctx.restore();
    };

    const render = (now: number) => {
      if (!isMounted) return;

      // Suspend render loop when tab is hidden to save energy
      if (document.hidden) {
        animId = requestAnimationFrame(render);
        return;
      }

      const elapsed = now - stateStartTime;

      switch (state) {
        case 'idle':
          progress = 0;
          if (elapsed >= nextBlinkDelay) {
            state = 'closing';
            stateStartTime = now;
            // 18% probability of double blinking
            isDoubleBlinkQueued = Math.random() < 0.18;
          }
          break;

        case 'closing':
          progress = Math.min(1, elapsed / CLOSE_DURATION);
          if (elapsed >= CLOSE_DURATION) {
            progress = 1;
            state = 'holding';
            stateStartTime = now;
          }
          break;

        case 'holding':
          progress = 1;
          if (elapsed >= HOLD_DURATION) {
            state = 'opening';
            stateStartTime = now;
          }
          break;

        case 'opening':
          progress = Math.max(0, 1 - elapsed / OPEN_DURATION);
          if (elapsed >= OPEN_DURATION) {
            progress = 0;
            stateStartTime = now;
            if (isDoubleBlinkQueued) {
              // Trigger second quick blink
              isDoubleBlinkQueued = false;
              nextBlinkDelay = DOUBLE_BLINK_PAUSE;
              state = 'idle';
            } else {
              nextBlinkDelay = getRandomBlinkInterval();
              state = 'idle';
            }
          }
          break;
      }

      // Clear previous frame
      ctx.clearRect(0, 0, width, height);

      // Render bilateral synchronized eyelids
      if (progress > 0) {
        drawEyelid(leftEye, progress);
        drawEyelid(rightEye, progress);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      isMounted = false;
      cancelAnimationFrame(animId);
      if (canvas) {
        const c = canvas.getContext('2d');
        c?.clearRect(0, 0, width, height);
      }
    };
  }, [leftEye, rightEye, blinkingEnabled, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={`pointer-events-none absolute inset-0 z-10 ${className}`}
      style={{ width: `${width}px`, height: `${height}px` }}
    />
  );
};

/**
 * Utility to darken or lighten a hex or rgb color string for natural shading
 */
function adjustColorBrightness(colorStr: string, percent: number): string {
  let r = 196,
    g = 154,
    b = 117;

  if (colorStr.startsWith('#')) {
    const hex = colorStr.replace('#', '');
    if (hex.length === 6) {
      r = parseInt(hex.substring(0, 2), 16);
      g = parseInt(hex.substring(2, 4), 16);
      b = parseInt(hex.substring(4, 6), 16);
    }
  } else if (colorStr.startsWith('rgb')) {
    const parts = colorStr.match(/\d+/g);
    if (parts && parts.length >= 3) {
      r = parseInt(parts[0], 10);
      g = parseInt(parts[1], 10);
      b = parseInt(parts[2], 10);
    }
  }

  const amt = Math.round(2.55 * percent);
  const clamp = (val: number) => Math.min(255, Math.max(0, val + amt));

  return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
}

