/**
 * companion.test.ts
 * Comprehensive Vitest suite for GuardX AI Companion.
 * Validates photo storage, face/eye detection heuristics, blinking parameters,
 * strict read-only security policy, and dynamic context generation.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  AvatarStorage,
  DEFAULT_COMPANION_SETTINGS,
  DEFAULT_CROP_SETTINGS,
  DEFAULT_AVATAR_DATA_URI,
} from '../components/companion/AvatarStorage';
import { FaceDetectionService } from '../components/companion/FaceDetection';
import { GuardXAIService } from '../components/companion/GuardXAIService';
import { SecurityContextService, LiveSecurityTelemetry } from '../components/companion/SecurityContextService';
import { soundEffects } from '../services/soundEffects';

describe('GuardX AI Companion - Storage & Persistence Engine', () => {
  beforeEach(async () => {
    localStorage.clear();
  });

  it('initializes with high-fidelity default operative avatar and valid landmarks', async () => {
    const avatar = await AvatarStorage.getAvatar();
    expect(avatar).toBeDefined();
    expect(avatar.id).toBe('current');
    expect(avatar.dataUrl).toContain('data:image/svg+xml');
    expect(avatar.landmarks).toBeDefined();
    expect(avatar.landmarks?.detected).toBe(true);
    expect(avatar.landmarks?.leftEye).toBeDefined();
    expect(avatar.landmarks?.rightEye).toBeDefined();
  });

  it('persists and retrieves custom uploaded avatar with crop parameters', async () => {
    const customDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const customCrop = { x: 10, y: -5, zoom: 1.4, rotation: 0 };

    const saved = await AvatarStorage.saveAvatar(
      customDataUrl,
      'image/png',
      'user_portrait.png',
      customCrop
    );

    expect(saved.filename).toBe('user_portrait.png');
    expect(saved.crop.zoom).toBe(1.4);

    const loaded = await AvatarStorage.getAvatar();
    expect(loaded.filename).toBe('user_portrait.png');
    expect(loaded.crop.x).toBe(10);
  });

  it('allows resetting back to default avatar', async () => {
    const customDataUrl = 'data:image/png;base64,customDummy';
    await AvatarStorage.saveAvatar(customDataUrl, 'image/png', 'custom.png');

    const resetAvatar = await AvatarStorage.resetToDefaultAvatar();
    expect(resetAvatar.dataUrl).toBe(DEFAULT_AVATAR_DATA_URI);
    expect(resetAvatar.isDefault).toBe(true);

    const current = await AvatarStorage.getAvatar();
    expect(current.dataUrl).toBe(DEFAULT_AVATAR_DATA_URI);
  });

  it('persists companion settings and supports partial updates', async () => {
    await AvatarStorage.saveSettings({
      avatarSize: 'hero',
      avatarSizePx: 200,
      floatingSpeed: 'lively',
      blinkingEnabled: false,
    });

    const settings = await AvatarStorage.getSettings();
    expect(settings.avatarSize).toBe('hero');
    expect(settings.avatarSizePx).toBe(200);
    expect(settings.floatingSpeed).toBe('lively');
    expect(settings.blinkingEnabled).toBe(false);
    expect(settings.floatingEnabled).toBe(true); // default preserved
  });

  it('persists and clears chat history in storage', async () => {
    await AvatarStorage.clearChatHistory();
    expect(await AvatarStorage.getChatHistory()).toEqual([]);

    const msg = {
      id: 'test-1',
      sender: 'user' as const,
      text: 'Explain firewall status',
      timestamp: '12:00 PM',
    };

    await AvatarStorage.saveChatMessage(msg);
    const history = await AvatarStorage.getChatHistory();
    expect(history.length).toBe(1);
    expect(history[0].text).toBe('Explain firewall status');

    await AvatarStorage.clearChatHistory();
    expect(await AvatarStorage.getChatHistory()).toEqual([]);
  });
});

describe('GuardX AI Companion - Face Detection & Eye Alignment', () => {
  it('creates manual eye landmarks correctly for custom cartoons or anime portraits', () => {
    const leftEye = { x: 0.35, y: 0.40 };
    const rightEye = { x: 0.65, y: 0.40 };

    const landmarks = FaceDetectionService.createManualLandmarks(leftEye, rightEye);

    expect(landmarks.detected).toBe(true);
    expect(landmarks.method).toBe('manual');
    expect(landmarks.confidence).toBe(1.0);
    expect(landmarks.leftEye?.center.x).toBe(0.35);
    expect(landmarks.rightEye?.center.x).toBe(0.65);
    expect(landmarks.tiltAngle).toBeCloseTo(0, 2);
  });

  it('calculates tilt angle when eyes are rotated', () => {
    // 45 degree tilt
    const leftEye = { x: 0.3, y: 0.3 };
    const rightEye = { x: 0.6, y: 0.6 };

    const landmarks = FaceDetectionService.createManualLandmarks(leftEye, rightEye);
    expect(landmarks.tiltAngle).toBeGreaterThan(0.7); // approx Math.PI / 4 = 0.785
  });
});

describe('GuardX AI Companion - Strict Read-Only Security Policy', () => {
  const mockTelemetry: LiveSecurityTelemetry = {
    status: {
      os_name: 'macOS',
      os_version: '27.0.1 (Tahoe / Darwin 27.0.0)',
      architecture: 'Apple Silicon (M2)',
      hostname: 'MacBook-Pro.local',
      uptime_seconds: 345600,
      firewall_status: 'WARNING',
      filevault_status: 'SAFE',
      gatekeeper_status: 'SAFE',
      sip_status: 'SAFE',
      auto_update_status: 'SAFE',
      overall_score: 80,
      overall_state: 'WARNING',
      timestamp: new Date().toISOString(),
    },
    events: [],
    lastScan: null,
    listeningPortsCount: 2,
    unverifiedAppsCount: 0,
    fileIntegrityIntact: true,
  };

  it('BLOCKS terminal execution and file deletion requests unconditionally', async () => {
    const deleteAttempt = await GuardXAIService.ask('delete file /Users/admin/test.txt', mockTelemetry);
    expect(deleteAttempt.policyEnforced).toBe(true);
    expect(deleteAttempt.reply).toContain('GUARDX READ-ONLY SECURITY POLICY ENFORCEMENT');
    expect(deleteAttempt.reply).toContain('GuardX will **NEVER**:');

    const rmAttempt = await GuardXAIService.ask('rm -rf /tmp/suspicious', mockTelemetry);
    expect(rmAttempt.policyEnforced).toBe(true);

    const killAttempt = await GuardXAIService.ask('kill process 1420', mockTelemetry);
    expect(killAttempt.policyEnforced).toBe(true);

    const blockIpAttempt = await GuardXAIService.ask('block ip 192.168.1.100 on firewall', mockTelemetry);
    expect(blockIpAttempt.policyEnforced).toBe(true);
  });

  it('provides verified plain-language explanation for flagged Firewall', async () => {
    const res = await GuardXAIService.ask('Why is my firewall flagged?', mockTelemetry);
    expect(res.reply).toContain('Application Firewall is currently reported as: **WARNING**');
    expect(res.reply).toContain('System Settings');
    expect(res.evidence).toBeDefined();
  });

  it('explains Security Score calculation with actual arithmetic and components', async () => {
    const res = await GuardXAIService.ask('How is my score calculated?', mockTelemetry);
    expect(res.reply).toContain('80/100');
    expect(res.reply).toContain('System Integrity Protection (SIP)');
    expect(res.reply).toContain('FileVault Data Encryption');
    expect(res.reply).toContain('Apple Gatekeeper Validation');
  });

  it('reports listening ports observation without fabrication', async () => {
    const res = await GuardXAIService.ask('Are my network ports safe?', mockTelemetry);
    expect(res.reply).toContain('2 listening network services');
    expect(res.reply).toContain('Port 1420');
  });

  it('generates dynamic questions prioritizing flagged system checks', () => {
    const questions = SecurityContextService.generateDynamicQuestions(mockTelemetry);
    expect(questions.length).toBeGreaterThan(0);
    expect(questions).toContain('Why is my Application Firewall flagged?');
    expect(questions).toContain('How is my 80/100 security score calculated?');
  });

  it('manages synthesized UI audio states correctly', () => {
    soundEffects.setEnabled(true);
    expect(soundEffects.isEnabled()).toBe(true);
    soundEffects.setEnabled(false);
    expect(soundEffects.isEnabled()).toBe(false);
  });

  it('persists desktop companion window settings including startup and always-on-top flags', async () => {
    const updated = await AvatarStorage.saveSettings({
      desktopCompanionEnabled: true,
      launchAtStartup: true,
      alwaysOnTop: true,
      avatarSize: 'large',
      avatarSizePx: 160,
    });

    expect(updated.desktopCompanionEnabled).toBe(true);
    expect(updated.launchAtStartup).toBe(true);
    expect(updated.alwaysOnTop).toBe(true);
    expect(updated.avatarSize).toBe('large');

    const fetched = await AvatarStorage.getSettings();
    expect(fetched.desktopCompanionEnabled).toBe(true);
    expect(fetched.launchAtStartup).toBe(true);
    expect(fetched.alwaysOnTop).toBe(true);
  });
});
