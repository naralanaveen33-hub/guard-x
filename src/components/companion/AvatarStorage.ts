/**
 * AvatarStorage.ts
 * High-performance, persistent IndexedDB storage engine for GuardX AI Companion.
 * Stores face photographs, crop parameters, detected landmarks, companion settings, and chat history.
 */

export interface CropSettings {
  x: number; // offset X percentage (-50 to 50)
  y: number; // offset Y percentage (-50 to 50)
  zoom: number; // 1.0 to 3.0
  rotation: number; // degrees 0, 90, 180, 270
}

export interface EyeLandmark {
  center: { x: number; y: number }; // normalized 0..1 relative to cropped image
  width: number; // normalized width
  height: number; // normalized height
  angle: number; // rotation in radians
  skinTone?: string; // hex or rgb sampled from forehead/eyelid
}

export interface FaceLandmarksData {
  detected: boolean;
  leftEye?: EyeLandmark;
  rightEye?: EyeLandmark;
  faceBounds?: { x: number; y: number; width: number; height: number };
  tiltAngle: number;
  confidence: number;
  method: 'mediapipe' | 'heuristic' | 'manual';
  errorMessage?: string;
}

export interface CompanionSettings {
  avatarSize: 'compact' | 'medium' | 'large' | 'hero';
  avatarSizePx: number;
  floatingEnabled: boolean;
  floatingSpeed: 'slow' | 'normal' | 'lively';
  blinkingEnabled: boolean;
  position: { x: number; y: number };
  companionName: string;
  soundEnabled: boolean;
  manualEyes?: { leftEye: { x: number; y: number }; rightEye: { x: number; y: number } };
  desktopCompanionEnabled: boolean;
  launchAtStartup: boolean;
  alwaysOnTop: boolean;
  characterType: '3d-robot' | 'operative-photo';
}

export interface StoredAvatarRecord {
  id: string;
  dataUrl: string;
  mimeType: string;
  filename: string;
  fileSizeBytes: number;
  crop: CropSettings;
  landmarks: FaceLandmarksData | null;
  updatedAt: string;
  isDefault: boolean;
}

export interface StoredChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  confidence?: string;
  evidence?: string;
  isOfflineEngine?: boolean;
}

const DB_NAME = 'GuardXCompanionDB';
const DB_VERSION = 1;
const AVATAR_STORE = 'avatars';
const SETTINGS_STORE = 'settings';
const CHAT_STORE = 'chat_history';

export const DEFAULT_CROP_SETTINGS: CropSettings = {
  x: 0,
  y: 0,
  zoom: 1.0,
  rotation: 0,
};

export const DEFAULT_COMPANION_SETTINGS: CompanionSettings = {
  avatarSize: 'medium',
  avatarSizePx: 130,
  floatingEnabled: true,
  floatingSpeed: 'normal',
  blinkingEnabled: true,
  position: { x: -1, y: -1 }, // -1 means default bottom-right
  companionName: 'GUARDX AI',
  soundEnabled: true,
  desktopCompanionEnabled: true,
  launchAtStartup: true,
  alwaysOnTop: true,
  characterType: '3d-robot',
};

// High-fidelity default cybersecurity operative SVG portrait
export const DEFAULT_AVATAR_DATA_URI = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <defs>
    <radialGradient id="bgGrad" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="%231a2942"/>
      <stop offset="100%" stop-color="%23070b14"/>
    </radialGradient>
    <radialGradient id="skinGrad" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="%23dfbe9f"/>
      <stop offset="70%" stop-color="%23c49a75"/>
      <stop offset="100%" stop-color="%239c714f"/>
    </radialGradient>
    <linearGradient id="cyberSuit" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="%230f1b2b"/>
      <stop offset="50%" stop-color="%231a2c42"/>
      <stop offset="100%" stop-color="%230b131f"/>
    </linearGradient>
    <linearGradient id="visorGlow" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="%2300e5ff" stop-opacity="0.8"/>
      <stop offset="50%" stop-color="%2338bdf8" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="%2300e5ff" stop-opacity="0.8"/>
    </linearGradient>
    <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- Background Canvas -->
  <rect width="400" height="400" fill="url(%23bgGrad)"/>
  <circle cx="200" cy="200" r="185" fill="none" stroke="%2300e5ff" stroke-width="1.5" stroke-dasharray="6,6" opacity="0.3"/>

  <!-- Cyber Shoulder Armor -->
  <path d="M70 400 C90 320, 140 280, 200 280 C260 280, 310 320, 330 400 Z" fill="url(%23cyberSuit)"/>
  <path d="M130 280 L200 340 L270 280" fill="none" stroke="%2300e5ff" stroke-width="2.5" opacity="0.8"/>
  <circle cx="200" cy="335" r="7" fill="%2300e5ff" filter="url(%23glow)"/>

  <!-- Neck -->
  <path d="M165 240 L165 285 L235 285 L235 240 Z" fill="%239c714f"/>

  <!-- Head / Face Contour -->
  <path d="M130 150 C130 80, 270 80, 270 150 C270 230, 240 265, 200 265 C160 265, 130 230, 130 150 Z" fill="url(%23skinGrad)"/>

  <!-- Tactical Hair / Headset -->
  <path d="M125 145 C120 70, 280 65, 275 145 C250 110, 220 100, 200 100 C170 100, 145 115, 125 145 Z" fill="%231a2333"/>
  <path d="M118 160 C118 130, 125 110, 135 100" fill="none" stroke="%2338bdf8" stroke-width="3" opacity="0.7"/>

  <!-- Cyber Tactical Ear Rig -->
  <rect x="110" y="165" width="16" height="32" rx="4" fill="%23111c33" stroke="%2300e5ff" stroke-width="1.5"/>
  <circle cx="118" cy="181" r="3" fill="%2300e5ff" filter="url(%23glow)"/>
  <rect x="274" y="165" width="16" height="32" rx="4" fill="%23111c33" stroke="%2300e5ff" stroke-width="1.5"/>

  <!-- Eyebrows -->
  <path d="M145 162 Q168 153 186 163" fill="none" stroke="%232c241e" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M214 163 Q232 153 255 162" fill="none" stroke="%232c241e" stroke-width="4.5" stroke-linecap="round"/>

  <!-- Realistic Left Eye -->
  <ellipse cx="166" cy="178" rx="16" ry="9" fill="%23ffffff"/>
  <circle cx="166" cy="178" r="7" fill="%231e3a8a"/>
  <circle cx="166" cy="178" r="4.2" fill="%23030712"/>
  <circle cx="168.5" cy="175.5" r="2.2" fill="%23ffffff"/>
  <path d="M150 178 Q166 168 182 178" fill="none" stroke="%233b2a1a" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M150 178 Q166 186 182 178" fill="none" stroke="%236e523b" stroke-width="1.5" stroke-linecap="round"/>

  <!-- Realistic Right Eye -->
  <ellipse cx="234" cy="178" rx="16" ry="9" fill="%23ffffff"/>
  <circle cx="234" cy="178" r="7" fill="%231e3a8a"/>
  <circle cx="234" cy="178" r="4.2" fill="%23030712"/>
  <circle cx="236.5" cy="175.5" r="2.2" fill="%23ffffff"/>
  <path d="M218 178 Q234 168 250 178" fill="none" stroke="%233b2a1a" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M218 178 Q234 186 250 178" fill="none" stroke="%236e523b" stroke-width="1.5" stroke-linecap="round"/>

  <!-- Nose & Mouth -->
  <path d="M196 178 L194 206 L206 206" fill="none" stroke="%23a07855" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M182 232 Q200 238 218 232" fill="none" stroke="%2385583b" stroke-width="3" stroke-linecap="round"/>

  <!-- Cyber Sub-dermal Tech Accents -->
  <path d="M256 195 L268 205 L268 225" fill="none" stroke="%2300e5ff" stroke-width="1.5" opacity="0.6"/>
  <circle cx="268" cy="225" r="2" fill="%2300e5ff"/>
  <path d="M144 195 L132 205 L132 225" fill="none" stroke="%2300e5ff" stroke-width="1.5" opacity="0.6"/>
  <circle cx="132" cy="225" r="2" fill="%2300e5ff"/>
</svg>`;

export class AvatarStorage {
  private static dbPromise: Promise<IDBDatabase> | null = null;

  private static async getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB not supported in this environment'));
        return;
      }

      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(AVATAR_STORE)) {
          db.createObjectStore(AVATAR_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
          db.createObjectStore(SETTINGS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(CHAT_STORE)) {
          db.createObjectStore(CHAT_STORE, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        console.error('IndexedDB open error:', request.error);
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  /**
   * Save uploaded avatar to IndexedDB
   */
  public static async saveAvatar(
    dataUrl: string,
    mimeType: string,
    filename: string,
    crop: CropSettings = DEFAULT_CROP_SETTINGS,
    landmarks: FaceLandmarksData | null = null,
    isDefault: boolean = false
  ): Promise<StoredAvatarRecord> {
    const record: StoredAvatarRecord = {
      id: 'current',
      dataUrl,
      mimeType,
      filename,
      fileSizeBytes: Math.round((dataUrl.length * 3) / 4),
      crop,
      landmarks,
      updatedAt: new Date().toISOString(),
      isDefault,
    };

    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([AVATAR_STORE], 'readwrite');
        const store = tx.objectStore(AVATAR_STORE);
        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.warn('Fallback to localStorage for avatar:', e);
      try {
        localStorage.setItem('guardx_avatar_record', JSON.stringify(record));
      } catch (storageErr) {
        console.error('localStorage quota exceeded:', storageErr);
      }
    }

    return record;
  }

  /**
   * Update crop settings and landmarks for current avatar
   */
  public static async updateAvatarMetadata(
    crop: CropSettings,
    landmarks?: FaceLandmarksData | null
  ): Promise<void> {
    const current = await this.getAvatar();
    if (!current) return;

    current.crop = crop;
    if (landmarks !== undefined) {
      current.landmarks = landmarks;
    }
    current.updatedAt = new Date().toISOString();

    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([AVATAR_STORE], 'readwrite');
        const store = tx.objectStore(AVATAR_STORE);
        const req = store.put(current);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      localStorage.setItem('guardx_avatar_record', JSON.stringify(current));
    }
  }

  /**
   * Retrieve active avatar from IndexedDB (or fallback default)
   */
  public static async getAvatar(): Promise<StoredAvatarRecord> {
    try {
      const db = await this.getDB();
      const record = await new Promise<StoredAvatarRecord | null>((resolve) => {
        const tx = db.transaction([AVATAR_STORE], 'readonly');
        const store = tx.objectStore(AVATAR_STORE);
        const req = store.get('current');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });

      if (record) return record;
    } catch {
      const raw = localStorage.getItem('guardx_avatar_record');
      if (raw) {
        try {
          return JSON.parse(raw);
        } catch {}
      }
    }

    return this.getDefaultRecord();
  }

  /**
   * Return high-tech default operative avatar record synchronously
   */
  public static getDefaultRecord(): StoredAvatarRecord {
    return {
      id: 'current',
      dataUrl: DEFAULT_AVATAR_DATA_URI,
      mimeType: 'image/svg+xml',
      filename: 'guardx-operative-default.svg',
      fileSizeBytes: DEFAULT_AVATAR_DATA_URI.length,
      crop: DEFAULT_CROP_SETTINGS,
      landmarks: {
        detected: true,
        leftEye: {
          center: { x: 0.415, y: 0.445 },
          width: 0.08,
          height: 0.045,
          angle: 0,
          skinTone: '#c49a75',
        },
        rightEye: {
          center: { x: 0.585, y: 0.445 },
          width: 0.08,
          height: 0.045,
          angle: 0,
          skinTone: '#c49a75',
        },
        faceBounds: { x: 0.325, y: 0.22, width: 0.35, height: 0.45 },
        tiltAngle: 0,
        confidence: 0.99,
        method: 'heuristic',
      },
      updatedAt: new Date().toISOString(),
      isDefault: true,
    };
  }

  /**
   * Reset avatar back to the high-tech default operative
   */
  public static async resetToDefaultAvatar(): Promise<StoredAvatarRecord> {
    const defaultRecord = await this.saveAvatar(
      DEFAULT_AVATAR_DATA_URI,
      'image/svg+xml',
      'guardx-operative-default.svg',
      DEFAULT_CROP_SETTINGS,
      {
        detected: true,
        leftEye: {
          center: { x: 0.415, y: 0.445 },
          width: 0.08,
          height: 0.045,
          angle: 0,
          skinTone: '#c49a75',
        },
        rightEye: {
          center: { x: 0.585, y: 0.445 },
          width: 0.08,
          height: 0.045,
          angle: 0,
          skinTone: '#c49a75',
        },
        faceBounds: { x: 0.325, y: 0.22, width: 0.35, height: 0.45 },
        tiltAngle: 0,
        confidence: 0.99,
        method: 'heuristic',
      },
      true
    );

    return defaultRecord;
  }

  /**
   * Remove current photograph (resets to default)
   */
  public static async removeAvatar(): Promise<StoredAvatarRecord> {
    return this.resetToDefaultAvatar();
  }

  /**
   * Companion Settings Persistence
   */
  public static async getSettings(): Promise<CompanionSettings> {
    try {
      const db = await this.getDB();
      const settings = await new Promise<any>((resolve) => {
        const tx = db.transaction([SETTINGS_STORE], 'readonly');
        const store = tx.objectStore(SETTINGS_STORE);
        const req = store.get('config');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });

      if (settings) {
        return { ...DEFAULT_COMPANION_SETTINGS, ...settings };
      }
    } catch {
      const raw = localStorage.getItem('guardx_companion_settings');
      if (raw) {
        try {
          return { ...DEFAULT_COMPANION_SETTINGS, ...JSON.parse(raw) };
        } catch {}
      }
    }

    return DEFAULT_COMPANION_SETTINGS;
  }

  public static async saveSettings(
    newSettings: Partial<CompanionSettings>
  ): Promise<CompanionSettings> {
    const current = await this.getSettings();
    const updated = { ...current, ...newSettings, id: 'config' };

    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([SETTINGS_STORE], 'readwrite');
        const store = tx.objectStore(SETTINGS_STORE);
        const req = store.put(updated);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      localStorage.setItem('guardx_companion_settings', JSON.stringify(updated));
    }

    // Mirror to backend SQLite for native window startup restoration
    try {
      if (typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)) {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('set_setting', {
          key: 'floating_companion_enabled',
          value: String(updated.desktopCompanionEnabled),
        }).catch(() => {});
        if (updated.position.x >= 0 && updated.position.y >= 0) {
          await invoke('set_setting', {
            key: 'floating_companion_x',
            value: String(updated.position.x),
          }).catch(() => {});
          await invoke('set_setting', {
            key: 'floating_companion_y',
            value: String(updated.position.y),
          }).catch(() => {});
        }
        await invoke('set_setting', {
          key: 'floating_companion_sound',
          value: String(updated.soundEnabled),
        }).catch(() => {});
        await invoke('set_setting', {
          key: 'floating_companion_size',
          value: updated.avatarSize,
        }).catch(() => {});
        await invoke('set_setting', {
          key: 'floating_companion_launch_at_startup',
          value: String(updated.launchAtStartup),
        }).catch(() => {});
        await invoke('set_setting', {
          key: 'floating_companion_always_on_top',
          value: String(updated.alwaysOnTop),
        }).catch(() => {});
      }
    } catch {}

    return updated;
  }

  public static async resetSettings(): Promise<CompanionSettings> {
    return this.saveSettings(DEFAULT_COMPANION_SETTINGS);
  }

  /**
   * Chat History Persistence
   */
  public static async getChatHistory(): Promise<StoredChatMessage[]> {
    try {
      const db = await this.getDB();
      const messages = await new Promise<StoredChatMessage[]>((resolve) => {
        const tx = db.transaction([CHAT_STORE], 'readonly');
        const store = tx.objectStore(CHAT_STORE);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });

      if (messages && messages.length > 0) return messages;
    } catch {}

    const raw = localStorage.getItem('guardx_chat_history');
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {}
    }

    return [];
  }

  public static async saveChatMessage(msg: StoredChatMessage): Promise<void> {
    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([CHAT_STORE], 'readwrite');
        const store = tx.objectStore(CHAT_STORE);
        const req = store.put(msg);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      const list = await this.getChatHistory();
      list.push(msg);
      localStorage.setItem('guardx_chat_history', JSON.stringify(list.slice(-100)));
    }
  }

  public static async clearChatHistory(): Promise<void> {
    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([CHAT_STORE], 'readwrite');
        const store = tx.objectStore(CHAT_STORE);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      localStorage.removeItem('guardx_chat_history');
    }
  }
}

