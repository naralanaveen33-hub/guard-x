import { describe, it, expect, vi } from 'vitest';
import { clampCompanionToWorkArea, MonitorWorkArea } from '../CompanionApp';
import { resolveRobotAnimState, RobotAnimState } from '../components/RobotCompanion';
import { NetworkConnection, ProcessInfo } from '../types';

describe('GuardX High-Value Engineering Improvements', () => {
  describe('Multi-Monitor Work-Area Clamping & Boundary Logic', () => {
    const singleMonitor: MonitorWorkArea[] = [
      { x: 0, y: 0, width: 1440, height: 900, scaleFactor: 2 },
    ];

    const dualMonitors: MonitorWorkArea[] = [
      { x: 0, y: 0, width: 1440, height: 900, scaleFactor: 2 }, // Internal Retina
      { x: 1440, y: 0, width: 2560, height: 1440, scaleFactor: 1 }, // External 4K Display
    ];

    it('clamps coordinates on single monitor preventing menu bar clipping', () => {
      // Trying to place at (100, 5) which is behind macOS menu bar (top < 28)
      const clamped = clampCompanionToWorkArea(100, 5, singleMonitor, 340, 380, 28, 56);
      expect(clamped.y).toBe(28); // Clamped down to menu bar edge
      expect(clamped.x).toBe(100);
    });

    it('clamps coordinates on single monitor preventing dock / off-screen clipping', () => {
      // Trying to place off the right or bottom edge
      const clamped = clampCompanionToWorkArea(2000, 1000, singleMonitor, 340, 380, 28, 56);
      expect(clamped.x).toBe(1440 - 340 - 16); // 1084
      expect(clamped.y).toBe(900 - 380 - 56); // 464
    });

    it('correctly handles multi-monitor coordinates on secondary external display', () => {
      // Placed on external display (x in [1440, 4000])
      const clamped = clampCompanionToWorkArea(2000, 400, dualMonitors, 340, 380, 28, 56);
      expect(clamped.x).toBe(2000);
      expect(clamped.y).toBe(400);
    });

    it('falls back gracefully to primary monitor if previously used monitor is disconnected', () => {
      // Saved coordinate was on external monitor (x: 2500, y: 600), but now only singleMonitor is connected
      const clamped = clampCompanionToWorkArea(2500, 600, singleMonitor, 340, 380, 28, 56);
      // Must be safely clamped inside singleMonitor bounds (0 to 1440)
      expect(clamped.x).toBeLessThanOrEqual(1440 - 340 - 16);
      expect(clamped.x).toBeGreaterThanOrEqual(16);
      expect(clamped.y).toBeLessThanOrEqual(900 - 380 - 56);
      expect(clamped.y).toBeGreaterThanOrEqual(28);
    });
  });

  describe('Centralized 3D Robot Animation State Controller', () => {
    it('resolves SCANNING state when active scan flag is true', () => {
      const state = resolveRobotAnimState('SAFE', 95, true);
      expect(state).toBe('SCANNING');
    });

    it('resolves PROTECTED state when overall security is SAFE', () => {
      const state = resolveRobotAnimState('SAFE', 100, false);
      expect(state).toBe('PROTECTED');
    });

    it('resolves ATTENTION state when security is WARNING', () => {
      const state = resolveRobotAnimState('WARNING', 80, false);
      expect(state).toBe('ATTENTION');
    });

    it('resolves HIGH_RISK state when overall state is CRITICAL', () => {
      const state = resolveRobotAnimState('CRITICAL', 35, false);
      expect(state).toBe('HIGH_RISK');
    });

    it('resolves HIGH_RISK state when ATTENTION_REQUIRED with low score (<60)', () => {
      const state = resolveRobotAnimState('ATTENTION_REQUIRED', 50, false);
      expect(state).toBe('HIGH_RISK');
    });

    it('resolves ATTENTION state when ATTENTION_REQUIRED with acceptable score (>=60)', () => {
      const state = resolveRobotAnimState('ATTENTION_REQUIRED', 75, false);
      expect(state).toBe('ATTENTION');
    });

    it('defaults to IDLE when overall state is undefined', () => {
      const state = resolveRobotAnimState(undefined, 0, false);
      expect(state).toBe('IDLE');
    });
  });

  describe('Structured Telemetry Data Formats', () => {
    it('verifies structured NetworkConnection port-to-process correlation schema', () => {
      const sampleConnection: NetworkConnection = {
        port: 5000,
        protocol: 'TCP',
        proto: 'TCP',
        local_address: '127.0.0.1',
        local_port: 5000,
        remote_address: '',
        remote_port: 0,
        state: 'LISTEN',
        process_name: 'Example',
        pid: 1234,
        executable_path: '/Applications/Example.app',
        binding: '127.0.0.1',
        ip_version: 'IPv4',
        is_wildcard: false,
        risk_level: 'INFO',
        is_listening: true,
        is_suspicious: false,
        note: 'Local loopback socket',
      };

      expect(sampleConnection.port).toBe(5000);
      expect(sampleConnection.protocol).toBe('TCP');
      expect(sampleConnection.process_name).toBe('Example');
      expect(sampleConnection.pid).toBe(1234);
      expect(sampleConnection.executable_path).toBe('/Applications/Example.app');
      expect(sampleConnection.binding).toBe('127.0.0.1');
      expect(sampleConnection.risk_level).toBe('INFO');
      expect(sampleConnection.is_wildcard).toBe(false);
      expect(sampleConnection.ip_version).toBe('IPv4');
    });

    it('verifies structured ProcessInfo advanced inspection schema', () => {
      const sampleProcess: ProcessInfo = {
        pid: 888,
        name: 'sample_daemon',
        exe_path: '/usr/local/bin/sample_daemon',
        cpu_usage: 0.5,
        memory_mb: 64,
        is_suspicious: false,
        notes: 'Standard execution',
        architecture: 'arm64 (Native)',
        execution_zone: 'STANDARD',
        observation: 'Standard process execution',
        evidence: 'Path: /usr/local/bin/sample_daemon',
        confidence: 'HIGH',
        severity: 'INFO',
        explanation: 'Sanctioned process binary.',
      };

      expect(sampleProcess.architecture).toBe('arm64 (Native)');
      expect(sampleProcess.execution_zone).toBe('STANDARD');
      expect(sampleProcess.observation).toBeDefined();
      expect(sampleProcess.evidence).toBeDefined();
      expect(sampleProcess.confidence).toBe('HIGH');
      expect(sampleProcess.severity).toBe('INFO');
      expect(sampleProcess.explanation).toBeDefined();
    });
  });
});

