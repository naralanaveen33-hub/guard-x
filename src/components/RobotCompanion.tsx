import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { SecurityOverallState } from '../types';
import { MessageSquare, Volume2, VolumeX, ShieldAlert, Check, Shield } from 'lucide-react';
import { tauriBridge } from '../services/tauriBridge';
import { soundEffects } from '../services/soundEffects';

export type RobotAnimState = 'IDLE' | 'SCANNING' | 'PROTECTED' | 'ATTENTION' | 'HIGH_RISK' | 'OFFLINE';

export function resolveRobotAnimState(
  overallState?: SecurityOverallState,
  score?: number,
  isScanning?: boolean
): RobotAnimState {
  if (isScanning) return 'SCANNING';
  if (!overallState) return 'IDLE';
  switch (overallState) {
    case 'SAFE':
      return 'PROTECTED';
    case 'WARNING':
      return 'ATTENTION';
    case 'ATTENTION_REQUIRED':
      return score !== undefined && score < 60 ? 'HIGH_RISK' : 'ATTENTION';
    case 'CRITICAL':
      return 'HIGH_RISK';
    default:
      return 'IDLE';
  }
}

interface RobotProps {
  overallState: SecurityOverallState;
  score: number;
  animState?: RobotAnimState;
  isScanning?: boolean;
  message?: string;
  onOpenChat?: () => void;
  onOpenDashboard?: () => void;
  compact?: boolean;
  nativeWindowMode?: boolean;
  onContextMenu?: (e: React.MouseEvent) => void;
}

export const RobotCompanion: React.FC<RobotProps> = ({
  overallState,
  score,
  animState,
  isScanning = false,
  message,
  onOpenChat,
  onOpenDashboard,
  compact = false,
  nativeWindowMode = false,
  onContextMenu,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const dragStartPos = useRef<{ x: number; y: number } | null>(null);
  const [speech, setSpeech] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Active animation state reference (smooth controller without renderer recreation)
  const currentResolvedState = animState || resolveRobotAnimState(overallState, score, isScanning);
  const animStateRef = useRef<RobotAnimState>(currentResolvedState);

  useEffect(() => {
    animStateRef.current = currentResolvedState;
  }, [currentResolvedState]);

  // Contextual speech messages based on security state
  useEffect(() => {
    if (message) {
      setSpeech(message);
    } else {
      if (currentResolvedState === 'PROTECTED') {
        setSpeech(`System protected. Security score is ${score}/100.`);
      } else if (currentResolvedState === 'SCANNING') {
        setSpeech('Deep security scan in progress. Analyzing system telemetry...');
      } else if (currentResolvedState === 'ATTENTION') {
        setSpeech('Attention needed: Review your security settings or run a scan.');
      } else if (currentResolvedState === 'HIGH_RISK') {
        setSpeech('Critical security alert: High risk system anomalies detected.');
      } else if (currentResolvedState === 'OFFLINE') {
        setSpeech('Guardian offline. Telemetry collector idle.');
      } else {
        setSpeech(`Review active security findings to secure your Mac.`);
      }
    }
    setIsSpeaking(true);
    const timer = setTimeout(() => setIsSpeaking(false), 7000);
    return () => clearTimeout(timer);
  }, [message, currentResolvedState, score]);

  // Three.js 3D Robot Setup: Strictly initialized ONCE on mount
  // Black (#111111), White (#FFFFFF), and Orange (#FF8A00) Identity
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 300;
    const height = container.clientHeight || 260;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, nativeWindowMode ? 6.0 : 5.5);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      // Graceful WebGL fallback when hardware acceleration is unavailable
      container.innerHTML = `
        <div class="flex flex-col items-center justify-center p-4 text-center select-none">
          <div class="w-12 h-12 rounded-full bg-[#181818] border border-[#FF8A00]/50 flex items-center justify-center mb-2 shadow-sm">
            <span class="w-3 h-3 rounded-full bg-[#FF8A00] animate-pulse"></span>
          </div>
          <span class="text-xs font-bold text-white">GUARDX ROBOT</span>
          <span class="text-[10px] text-[#888888]">Active Security Companion</span>
        </div>
      `;
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // WebGL Context Loss Recovery
    let animId: number;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(animId);
    };

    const handleContextRestored = () => {
      animate();
    };

    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    // Subtle neutral lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight.position.set(5, 10, 7);
    scene.add(dirLight);

    // Signature GUARDX Orange Glow (#FF8A00)
    const orangeHex = 0xff8a00;
    const glowLight = new THREE.PointLight(orangeHex, 2.2, 10);
    glowLight.position.set(0, 0.4, 2);
    scene.add(glowLight);

    // Robot Hierarchical Group
    const robotGroup = new THREE.Group();
    scene.add(robotGroup);

    // 1. Black Cyber Shell Material (#111111)
    const blackBodyMaterial = new THREE.MeshStandardMaterial({
      color: 0x111111,
      metalness: 0.8,
      roughness: 0.25,
    });

    // 2. White Contrast Accent Plating (#FFFFFF)
    const whiteAccentMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.2,
      roughness: 0.35,
    });

    // 3. Orange Core & Emissive Components (#FF8A00)
    const orangeCoreMaterial = new THREE.MeshStandardMaterial({
      color: orangeHex,
      emissive: orangeHex,
      emissiveIntensity: 0.9,
      metalness: 0.4,
      roughness: 0.15,
    });

    // Torso / Pod Body (Black Cybernetic Plating)
    const bodyGeometry = new THREE.SphereGeometry(1.0, 32, 32);
    bodyGeometry.scale(1, 1.2, 0.9);
    const body = new THREE.Mesh(bodyGeometry, blackBodyMaterial);
    body.position.y = -0.6;
    robotGroup.add(body);

    // Torso White Trim Collar
    const collarGeo = new THREE.TorusGeometry(0.75, 0.08, 16, 32);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, whiteAccentMaterial);
    collar.position.set(0, 0.25, 0);
    robotGroup.add(collar);

    // Orange Chest Core (Glowing Emblem)
    const chestGemGeo = new THREE.CylinderGeometry(0.25, 0.2, 0.15, 6);
    chestGemGeo.rotateX(Math.PI / 2);
    const chestGem = new THREE.Mesh(chestGemGeo, orangeCoreMaterial);
    chestGem.position.set(0, -0.4, 0.85);
    robotGroup.add(chestGem);

    // Floating Head Group
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.9, 0);
    robotGroup.add(headGroup);

    // Head Pod (Black Obsidian Shell)
    const headGeo = new THREE.SphereGeometry(0.85, 32, 32);
    headGeo.scale(1.1, 0.95, 1.0);
    const head = new THREE.Mesh(headGeo, blackBodyMaterial);
    headGroup.add(head);

    // White Top Head Crest
    const crestGeo = new THREE.BoxGeometry(0.12, 0.1, 0.8);
    const crest = new THREE.Mesh(crestGeo, whiteAccentMaterial);
    crest.position.set(0, 0.82, 0);
    headGroup.add(crest);

    // Visor Glass (Deep Gloss Black)
    const visorGeo = new THREE.SphereGeometry(0.72, 32, 32, 0, Math.PI);
    visorGeo.scale(1.05, 0.6, 0.95);
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x050505,
      metalness: 0.95,
      roughness: 0.05,
    });
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.05, 0.25);
    visor.rotation.y = -Math.PI / 2;
    headGroup.add(visor);

    // Ear Pods (White with Black Inset)
    const earGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.1, 16);
    earGeo.rotateZ(Math.PI / 2);
    const leftEar = new THREE.Mesh(earGeo, whiteAccentMaterial);
    leftEar.position.set(-0.95, 0.1, 0);
    headGroup.add(leftEar);

    const rightEar = leftEar.clone();
    rightEar.position.x = 0.95;
    headGroup.add(rightEar);

    // Antenna (Black stem, glowing Orange tip)
    const antennaGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8);
    const antenna = new THREE.Mesh(antennaGeo, blackBodyMaterial);
    antenna.position.set(0, 0.95, -0.1);
    headGroup.add(antenna);

    const antennaTipGeo = new THREE.SphereGeometry(0.09, 16, 16);
    const antennaTip = new THREE.Mesh(antennaTipGeo, orangeCoreMaterial);
    antennaTip.position.set(0, 1.15, -0.1);
    headGroup.add(antennaTip);

    // Digital Glowing Orange Eyes (#FF8A00)
    const eyeMat = new THREE.MeshBasicMaterial({
      color: orangeHex,
    });

    const eyeGeo = new THREE.SphereGeometry(0.14, 16, 16);
    eyeGeo.scale(1.2, 1.0, 0.4);

    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.35, 0.05, 0.92);
    headGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.35, 0.05, 0.92);
    headGroup.add(rightEye);

    // Smooth Cursor Gaze Tracking
    let targetRotY = 0;
    let targetRotX = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      targetRotY = x * 0.7;
      targetRotX = y * 0.4;
    };

    window.addEventListener('mousemove', handleMouseMove);

    // Reduced motion support
    const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let prefersReduced = motionQuery ? motionQuery.matches : false;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
    };
    motionQuery?.addEventListener?.('change', handleMotionChange);

    // Page visibility throttling
    let isVisible = true;
    const handleVisibilityChange = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Dynamic Animation Parameters (Interpolated per-frame)
    let clock = new THREE.Clock();
    let blinkTimer = 0;
    let isBlinking = false;
    let lastRenderTimestamp = 0;

    let activePulseSpeed = 2.5;
    let activeGlowIntensity = 2.0;
    let activeBobMagnitude = 0.08;
    let activeBobSpeed = 2.0;

    const animate = () => {
      animId = requestAnimationFrame(animate);

      // Frame throttling when backgrounded/hidden to avoid CPU/GPU usage
      const now = performance.now();
      if (!isVisible && now - lastRenderTimestamp < 1000) {
        return;
      }
      lastRenderTimestamp = now;

      const elapsedTime = clock.getElapsedTime();
      const state = animStateRef.current;

      // Determine state-specific target parameters
      let targetPulseSpeed = 2.5;
      let targetGlowIntensity = 2.0;
      let targetBobMagnitude = 0.08;
      let targetBobSpeed = 2.0;
      let scanTilt = 0;

      switch (state) {
        case 'SCANNING':
          targetPulseSpeed = 6.0;
          targetGlowIntensity = 2.8;
          targetBobSpeed = 2.8;
          targetBobMagnitude = 0.12;
          scanTilt = Math.sin(elapsedTime * 3.2) * 0.22;
          break;
        case 'PROTECTED':
          targetPulseSpeed = 2.0;
          targetGlowIntensity = 2.2;
          targetBobSpeed = 1.8;
          targetBobMagnitude = 0.06;
          break;
        case 'ATTENTION':
          targetPulseSpeed = 4.2;
          targetGlowIntensity = 2.8;
          targetBobSpeed = 2.4;
          targetBobMagnitude = 0.1;
          break;
        case 'HIGH_RISK':
          targetPulseSpeed = 8.5;
          targetGlowIntensity = 3.6;
          targetBobSpeed = 3.5;
          targetBobMagnitude = 0.14;
          break;
        case 'OFFLINE':
          targetPulseSpeed = 0.8;
          targetGlowIntensity = 0.5;
          targetBobSpeed = 1.0;
          targetBobMagnitude = 0.02;
          break;
        case 'IDLE':
        default:
          targetPulseSpeed = 2.5;
          targetGlowIntensity = 2.0;
          targetBobSpeed = 2.0;
          targetBobMagnitude = 0.08;
          break;
      }

      // Smooth parameter interpolation (LERP)
      activePulseSpeed += (targetPulseSpeed - activePulseSpeed) * 0.05;
      activeGlowIntensity += (targetGlowIntensity - activeGlowIntensity) * 0.05;
      activeBobMagnitude += (targetBobMagnitude - activeBobMagnitude) * 0.05;
      activeBobSpeed += (targetBobSpeed - activeBobSpeed) * 0.05;

      if (prefersReduced) {
        robotGroup.position.y = 0;
        robotGroup.rotation.y = 0;
        headGroup.rotation.x = 0;
        headGroup.rotation.y = 0;
      } else {
        // Floating bobbing and slight body sway
        robotGroup.position.y = Math.sin(elapsedTime * activeBobSpeed) * activeBobMagnitude;
        robotGroup.rotation.y = Math.sin(elapsedTime * (activeBobSpeed * 0.4)) * 0.04;

        // Smooth head tilt towards mouse pointer + scan sweep if scanning
        headGroup.rotation.y += (targetRotY + scanTilt - headGroup.rotation.y) * 0.08;
        headGroup.rotation.x += (targetRotX - headGroup.rotation.x) * 0.08;
      }

      // Natural Eyelid Blinking
      blinkTimer += 0.016;
      if (!isBlinking && blinkTimer > 3.2 + Math.random() * 2.0) {
        isBlinking = true;
        blinkTimer = 0;
      }
      if (isBlinking) {
        leftEye.scale.y = 0.1;
        rightEye.scale.y = 0.1;
        if (blinkTimer > 0.14) {
          isBlinking = false;
          leftEye.scale.y = 1.0;
          rightEye.scale.y = 1.0;
          blinkTimer = 0;
        }
      }

      // Emissive gentle pulse on Orange chest core and antenna
      const pulse = (Math.sin(elapsedTime * activePulseSpeed) + 1.0) * 0.5;
      orangeCoreMaterial.emissiveIntensity = (0.6 + pulse * 0.6) * (activeGlowIntensity / 2.0);
      glowLight.intensity = activeGlowIntensity + pulse * 0.8;

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery?.removeEventListener?.('change', handleMotionChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      cancelAnimationFrame(animId);

      // Traverse scene and dispose WebGL geometries and materials
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else if (obj.material) {
            obj.material.dispose();
          }
        }
      });

      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []); // Strictly mount-once: prevents Three.js renderer destruction on state updates

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, input, textarea, [data-no-drag]')) return;
    dragStartPos.current = { x: e.screenX, y: e.screenY };
    if (nativeWindowMode) {
      tauriBridge.startCompanionDragging();
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, [data-no-drag]')) return;
    if (nativeWindowMode && dragStartPos.current) {
      const dist = Math.hypot(e.screenX - dragStartPos.current.x, e.screenY - dragStartPos.current.y);
      if (dist > 5) return;
    }
    soundEffects.playMessageChime();
    onOpenChat?.();
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, [data-no-drag]')) return;
    soundEffects.playMessageChime();
    onOpenDashboard?.();
  };

  return (
    <div
      data-tauri-drag-region={nativeWindowMode ? '' : undefined}
      onPointerDown={handlePointerDown}
      onContextMenu={(e) => {
        e.preventDefault();
        onContextMenu?.(e);
      }}
      className={`relative flex flex-col items-center select-none w-full ${compact ? 'p-0.5' : 'p-3'}`}
    >
      {/* Minimal Apple-Style Speech Bubble */}
      {speech && (
        <div
          data-tauri-drag-region={nativeWindowMode ? '' : undefined}
          onPointerDown={handlePointerDown}
          onClick={handleClick}
          onDoubleClick={handleDoubleClick}
          className={`relative z-10 w-full cursor-pointer bg-white dark:bg-[#181818] border border-[#E5E5E5] dark:border-[#262626] shadow-sm transition-all duration-200 ${
            nativeWindowMode
              ? 'max-w-[216px] mb-1 rounded-xl px-2.5 py-1.5'
              : 'max-w-xs mb-2 rounded-2xl px-4 py-3'
          }`}
          title="Click to interact, double-click to open Dashboard"
        >
          <div className={`flex items-center gap-1.5 ${nativeWindowMode ? 'mb-0.5' : 'mb-1'}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF8A00]" />
            <span className={`${nativeWindowMode ? 'text-[10px]' : 'text-[11px]'} font-bold tracking-wider text-[#111111] dark:text-white uppercase`}>
              GUARDX
            </span>
            <span className={`${nativeWindowMode ? 'text-[8px] px-1.5 py-0.2' : 'text-[9px] px-2 py-0.5'} font-mono rounded-full bg-[#F2F2F2] dark:bg-[#262626] text-[#FF8A00] ml-auto`}>
              {currentResolvedState}
            </span>
          </div>
          <p className={`${nativeWindowMode ? 'text-[10px] leading-snug line-clamp-2' : 'text-xs leading-relaxed'} text-[#666666] dark:text-[#AAAAAA]`}>
            {speech}
          </p>

          {/* Minimal downward triangle */}
          <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-white dark:bg-[#181818] border-r border-b border-[#E5E5E5] dark:border-[#262626] rotate-45" />
        </div>
      )}

      {/* 3D Cyber Robot Canvas */}
      <div
        ref={mountRef}
        data-tauri-drag-region={nativeWindowMode ? '' : undefined}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        className={`w-full ${nativeWindowMode ? 'h-24' : compact ? 'h-40' : 'h-56'} flex items-center justify-center cursor-pointer`}
        title="GUARDX Companion - Click to interact, double-click to open Dashboard"
      />

      {/* Minimal Action Pill */}
      <div className={`flex items-center ${nativeWindowMode ? 'gap-1.5 mt-1' : 'gap-2 mt-2'}`} data-no-drag>
        {onOpenDashboard && (
          <button
            data-no-drag
            onClick={(e) => {
              e.stopPropagation();
              soundEffects.playMessageChime();
              onOpenDashboard();
            }}
            className={`flex items-center gap-1 rounded-full bg-[#FF8A00] hover:bg-[#FF8A00]/90 text-black font-bold transition-colors shadow-sm ${
              nativeWindowMode ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
            }`}
            title="Open GUARDX Main Dashboard"
          >
            <Shield className={`${nativeWindowMode ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-black`} />
            {nativeWindowMode ? 'Open' : 'Dashboard'}
          </button>
        )}
        <button
          data-no-drag
          onClick={(e) => {
            e.stopPropagation();
            soundEffects.playMessageChime();
            onOpenChat?.();
          }}
          className={`flex items-center gap-1 rounded-full bg-[#F2F2F2] dark:bg-[#1F1F1F] hover:bg-[#E5E5E5] dark:hover:bg-[#2A2A2A] text-[#111111] dark:text-white font-medium transition-colors ${
            nativeWindowMode ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
          }`}
        >
          <MessageSquare className={`${nativeWindowMode ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#FF8A00]`} />
          {nativeWindowMode ? 'Ask' : 'Interact'}
        </button>
        <button
          data-no-drag
          onClick={(e) => {
            e.stopPropagation();
            const nextSound = !soundEnabled;
            setSoundEnabled(nextSound);
            soundEffects.setEnabled(nextSound);
            if (nextSound) soundEffects.playMessageChime();
          }}
          className={`${nativeWindowMode ? 'p-1' : 'p-1.5'} rounded-full bg-[#F2F2F2] dark:bg-[#1F1F1F] hover:bg-[#E5E5E5] dark:hover:bg-[#2A2A2A] text-[#666666] dark:text-[#AAAAAA] transition-colors`}
          title={soundEnabled ? 'Mute' : 'Unmute'}
        >
          {soundEnabled ? (
            <Volume2 className={`${nativeWindowMode ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#FF8A00]`} />
          ) : (
            <VolumeX className={`${nativeWindowMode ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
          )}
        </button>
      </div>
    </div>
  );
};
