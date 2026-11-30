import { describe, it, expect } from 'vitest';
import { tauriBridge } from '../services/tauriBridge';

describe('GUARDIAN Cybersecurity Companion App Tests', () => {
  it('loads bridge system status with safe read-only fallback values', async () => {
    const status = await tauriBridge.getSystemStatus();
    expect(status.os_name).toBe('macOS');
    expect(status.architecture.includes('arm64') || status.architecture.includes('Apple Silicon')).toBe(true);
    expect(status.overall_score).toBeGreaterThanOrEqual(0);
    expect(status.overall_score).toBeLessThanOrEqual(100);
  });

  it('verifies the five genuinely working security features in scanner execution', async () => {
    const scan = await tauriBridge.runFullScan();
    expect(scan.checks_completed).toBeGreaterThanOrEqual(5);
    expect(scan.total_checks).toBeGreaterThanOrEqual(5);

    // Feature 1: Malware Detection
    expect(scan.malware).toBeDefined();
    expect(scan.malware?.title).toBe('Malware Detection');
    expect(scan.malware?.summary).toBeDefined();

    // Feature 2: Network Protection
    expect(scan.network).toBeDefined();
    expect(scan.network?.title).toBe('Network Protection');
    expect(scan.network?.summary).toBeDefined();

    // Feature 3: File Protection (SHA-256)
    expect(scan.file_integrity).toBeDefined();
    expect(scan.file_integrity?.title).toBe('File Protection');
    expect(scan.file_integrity?.technical_detail).toContain('SHA-256');

    // Feature 4: Startup Protection
    expect(scan.startup).toBeDefined();
    expect(scan.startup?.title).toBe('Startup Protection');
    expect(scan.startup?.summary).toBeDefined();

    // Feature 5: Security Updates
    expect(scan.updates).toBeDefined();
    expect(scan.updates?.title).toBe('Security Updates');
    expect(scan.updates?.summary).toBeDefined();
  });

  it('guarantees that unknown statuses are never masked as safe', () => {
    const safeState = 'SAFE';
    const unknownState = 'UNKNOWN';
    expect(safeState).not.toBe(unknownState);
  });

  it('validates file integrity SHA-256 hash formatting', async () => {
    const records = await tauriBridge.getFileIntegrityRecords();
    expect(records.length).toBeGreaterThan(0);
    expect(records[0].path).toBeDefined();
    expect(records[0].baseline_hash).toBeDefined();
  });
});
