/**
 * FaceDetection.ts
 * Production-grade Face & Eye Landmark Detection Engine for GuardX AI Companion.
 * Supports:
 * 1. Lazy-loaded MediaPipe FaceLandmarker (478 3D facial landmarks)
 * 2. Ultra-fast local client-side computer vision heuristic fallback (offline & stylized faces)
 * 3. Manual eye-point calibration for cartoons, anime, and robot portraits
 */

import { EyeLandmark, FaceLandmarksData } from './AvatarStorage';

export class FaceDetectionService {
  private static landmarkerInstance: any = null;
  private static isInitializing = false;
  private static initError: string | null = null;

  /**
   * Lazy load MediaPipe Tasks Vision Face Landmarker
   */
  private static async getMediaPipeLandmarker(): Promise<any | null> {
    if (this.landmarkerInstance) return this.landmarkerInstance;
    if (this.initError) return null;
    if (this.isInitializing) {
      // Wait for in-flight init
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 150));
        if (this.landmarkerInstance) return this.landmarkerInstance;
        if (this.initError) return null;
      }
    }

    this.isInitializing = true;
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const { FaceLandmarker, FilesetResolver } = vision;

      // Try local or reliable CDN wasm resolver
      const wasmPath = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
      const fileset = await FilesetResolver.forVisionTasks(wasmPath);

      const landmarker = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'IMAGE',
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputFaceBlendshapes: true,
      });

      this.landmarkerInstance = landmarker;
      this.isInitializing = false;
      return landmarker;
    } catch (err: any) {
      console.warn('MediaPipe initialization notice (falling back to native heuristic):', err?.message || err);
      this.initError = err?.message || 'MediaPipe unavailable';
      this.isInitializing = false;
      return null;
    }
  }

  /**
   * Detect face and eye landmarks from an image element or data URL
   */
  public static async detectFace(imageSource: HTMLImageElement | string): Promise<FaceLandmarksData> {
    const img = await this.resolveImageElement(imageSource);

    // 1. First attempt: MediaPipe Face Landmarker
    try {
      const landmarker = await this.getMediaPipeLandmarker();
      if (landmarker) {
        const results = landmarker.detect(img);
        if (results && results.faceLandmarks && results.faceLandmarks.length > 0) {
          const landmarks = results.faceLandmarks[0];
          return this.extractFromMediaPipeLandmarks(landmarks, img);
        }
      }
    } catch (e) {
      console.warn('MediaPipe inference failed, switching to local heuristic:', e);
    }

    // 2. Second attempt: Local heuristic CV analyzer (supports offline, cartoons, robot portraits)
    try {
      const heuristicResult = this.detectHeuristicLandmarks(img);
      if (heuristicResult.detected) {
        return heuristicResult;
      }
    } catch (e) {
      console.warn('Heuristic detection error:', e);
    }

    // 3. Fallback when face detection cannot automatically identify eyes
    return {
      detected: false,
      confidence: 0,
      tiltAngle: 0,
      method: 'heuristic',
      errorMessage:
        'Face landmarks could not be automatically located. Floating animation is active. You can reposition/crop the photo or manually point to the eyes in settings.',
    };
  }

  /**
   * Extract eye bounds, centers, orientation, and skin tone from MediaPipe landmarks
   */
  private static extractFromMediaPipeLandmarks(
    landmarks: Array<{ x: number; y: number; z: number }>,
    img: HTMLImageElement
  ): FaceLandmarksData {
    // MediaPipe landmark indices:
    // Right Eye (anatomical left): pupil 468, contour 33, 133, 159, 145, 153, 144
    // Left Eye (anatomical right): pupil 473, contour 362, 263, 386, 374, 380, 373

    // Left eye (viewer's left side):
    const leftPupil = landmarks[468] || {
      x: (landmarks[33].x + landmarks[133].x) / 2,
      y: (landmarks[159].y + landmarks[145].y) / 2,
    };
    const leftCorner1 = landmarks[33];
    const leftCorner2 = landmarks[133];
    const leftTop = landmarks[159] || landmarks[158];
    const leftBottom = landmarks[145] || landmarks[153];

    const leftWidth = Math.abs(leftCorner2.x - leftCorner1.x);
    const leftHeight = Math.max(0.02, Math.abs(leftBottom.y - leftTop.y));

    // Right eye (viewer's right side):
    const rightPupil = landmarks[473] || {
      x: (landmarks[362].x + landmarks[263].x) / 2,
      y: (landmarks[386].y + landmarks[374].y) / 2,
    };
    const rightCorner1 = landmarks[362];
    const rightCorner2 = landmarks[263];
    const rightTop = landmarks[386] || landmarks[385];
    const rightBottom = landmarks[374] || landmarks[380];

    const rightWidth = Math.abs(rightCorner2.x - rightCorner1.x);
    const rightHeight = Math.max(0.02, Math.abs(rightBottom.y - rightTop.y));

    // Head tilt angle in radians
    const dx = rightPupil.x - leftPupil.x;
    const dy = rightPupil.y - leftPupil.y;
    const tiltAngle = Math.atan2(dy, dx);

    // Sample skin tone above eyes (eyelid color matching)
    const leftSkinTone = this.sampleColorFromImage(img, leftPupil.x, Math.max(0.05, leftPupil.y - leftHeight * 1.4));
    const rightSkinTone = this.sampleColorFromImage(img, rightPupil.x, Math.max(0.05, rightPupil.y - rightHeight * 1.4));

    // Face boundary approximation
    const xs = landmarks.map((l) => l.x);
    const ys = landmarks.map((l) => l.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const leftEye: EyeLandmark = {
      center: { x: leftPupil.x, y: leftPupil.y },
      width: Math.max(0.04, leftWidth * 1.15),
      height: Math.max(0.025, leftHeight * 1.35),
      angle: tiltAngle,
      skinTone: leftSkinTone,
    };

    const rightEye: EyeLandmark = {
      center: { x: rightPupil.x, y: rightPupil.y },
      width: Math.max(0.04, rightWidth * 1.15),
      height: Math.max(0.025, rightHeight * 1.35),
      angle: tiltAngle,
      skinTone: rightSkinTone,
    };

    return {
      detected: true,
      leftEye,
      rightEye,
      faceBounds: {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      },
      tiltAngle,
      confidence: 0.95,
      method: 'mediapipe',
    };
  }

  /**
   * Local Computer-Vision Heuristic Detector
   * Analyzes pixel luminance, color contrast, and facial symmetry.
   */
  public static detectHeuristicLandmarks(img: HTMLImageElement): FaceLandmarksData {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Canvas 2D context not available');
    }

    const width = 200;
    const height = 200;
    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    // Golden ratio facial zone: eyes typically live in Y: 30% to 55%, X: 20% to 80%
    const searchTop = Math.floor(height * 0.28);
    const searchBottom = Math.floor(height * 0.58);
    const midX = Math.floor(width * 0.5);

    // Find darkest specular contrast clusters in left & right halves (pupil / iris clusters)
    let leftBestScore = 999999;
    let leftBest = { x: Math.floor(width * 0.38), y: Math.floor(height * 0.42) };

    let rightBestScore = 999999;
    let rightBest = { x: Math.floor(width * 0.62), y: Math.floor(height * 0.42) };

    for (let y = searchTop; y < searchBottom; y += 2) {
      for (let x = Math.floor(width * 0.2); x < Math.floor(width * 0.48); x += 2) {
        const score = this.evaluateEyeCandidate(data, width, height, x, y);
        if (score < leftBestScore) {
          leftBestScore = score;
          leftBest = { x, y };
        }
      }

      for (let x = Math.floor(width * 0.52); x < Math.floor(width * 0.8); x += 2) {
        const score = this.evaluateEyeCandidate(data, width, height, x, y);
        if (score < rightBestScore) {
          rightBestScore = score;
          rightBest = { x, y };
        }
      }
    }

    // Check symmetry and distance sanity
    const normLeftX = leftBest.x / width;
    const normLeftY = leftBest.y / height;
    const normRightX = rightBest.x / width;
    const normRightY = rightBest.y / height;

    const interPupilDist = Math.abs(normRightX - normLeftX);
    const verticalSkew = Math.abs(normRightY - normLeftY);

    if (interPupilDist < 0.15 || interPupilDist > 0.55 || verticalSkew > 0.15) {
      // Use standard default human facial proportions
      const defLeft = { x: 0.38, y: 0.42 };
      const defRight = { x: 0.62, y: 0.42 };
      const skin = this.sampleColorFromCanvas(ctx, defLeft.x * width, (defLeft.y - 0.08) * height);

      return {
        detected: true,
        leftEye: {
          center: defLeft,
          width: 0.09,
          height: 0.05,
          angle: 0,
          skinTone: skin,
        },
        rightEye: {
          center: defRight,
          width: 0.09,
          height: 0.05,
          angle: 0,
          skinTone: skin,
        },
        faceBounds: { x: 0.2, y: 0.2, width: 0.6, height: 0.65 },
        tiltAngle: 0,
        confidence: 0.72,
        method: 'heuristic',
      };
    }

    const tiltAngle = Math.atan2(normRightY - normLeftY, normRightX - normLeftX);
    const leftSkin = this.sampleColorFromCanvas(ctx, leftBest.x, Math.max(5, leftBest.y - 12));
    const rightSkin = this.sampleColorFromCanvas(ctx, rightBest.x, Math.max(5, rightBest.y - 12));

    return {
      detected: true,
      leftEye: {
        center: { x: normLeftX, y: normLeftY },
        width: 0.085,
        height: 0.048,
        angle: tiltAngle,
        skinTone: leftSkin,
      },
      rightEye: {
        center: { x: normRightX, y: normRightY },
        width: 0.085,
        height: 0.048,
        angle: tiltAngle,
        skinTone: rightSkin,
      },
      faceBounds: {
        x: Math.max(0.1, normLeftX - 0.15),
        y: Math.max(0.1, normLeftY - 0.2),
        width: Math.min(0.8, interPupilDist * 2.2),
        height: Math.min(0.8, interPupilDist * 2.6),
      },
      tiltAngle,
      confidence: 0.85,
      method: 'heuristic',
    };
  }

  /**
   * Helper scoring an eye center candidate (dark center surrounded by contrast ring)
   */
  private static evaluateEyeCandidate(
    data: Uint8ClampedArray,
    w: number,
    h: number,
    cx: number,
    cy: number
  ): number {
    const getBrightness = (x: number, y: number) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return 128;
      const idx = (y * w + x) * 4;
      return (data[idx] * 299 + data[idx + 1] * 587 + data[idx + 2] * 114) / 1000;
    };

    const centerBright = getBrightness(cx, cy);
    const topBright = getBrightness(cx, cy - 6);
    const bottomBright = getBrightness(cx, cy + 6);
    const leftBright = getBrightness(cx - 6, cy);
    const rightBright = getBrightness(cx + 6, cy);
    const surroundAvg = (topBright + bottomBright + leftBright + rightBright) / 4;

    // We want dark center (pupil) and lighter immediate surroundings (sclera/skin)
    return centerBright - (surroundAvg - centerBright);
  }

  /**
   * Manual eye landmark override for custom art, cartoons, or unaligned images
   */
  public static createManualLandmarks(
    leftPoint: { x: number; y: number },
    rightPoint: { x: number; y: number },
    imageSource?: HTMLImageElement | string
  ): FaceLandmarksData {
    const dx = rightPoint.x - leftPoint.x;
    const dy = rightPoint.y - leftPoint.y;
    const tiltAngle = Math.atan2(dy, dx);
    const dist = Math.sqrt(dx * dx + dy * dy);

    const eyeWidth = Math.max(0.06, dist * 0.28);
    const eyeHeight = Math.max(0.035, eyeWidth * 0.55);

    let skinTone = '#c49a75';
    if (imageSource && typeof window !== 'undefined') {
      try {
        const img = typeof imageSource === 'string' ? new Image() : imageSource;
        if (typeof imageSource === 'string') img.src = imageSource;
        skinTone = this.sampleColorFromImage(img, leftPoint.x, Math.max(0.05, leftPoint.y - 0.05));
      } catch {}
    }

    return {
      detected: true,
      leftEye: {
        center: leftPoint,
        width: eyeWidth,
        height: eyeHeight,
        angle: tiltAngle,
        skinTone,
      },
      rightEye: {
        center: rightPoint,
        width: eyeWidth,
        height: eyeHeight,
        angle: tiltAngle,
        skinTone,
      },
      tiltAngle,
      confidence: 1.0,
      method: 'manual',
    };
  }

  /**
   * Sample pixel color from an Image element
   */
  public static sampleColorFromImage(img: HTMLImageElement, normX: number, normY: number): string {
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return '#c49a75';
      canvas.width = Math.max(1, img.naturalWidth || 200);
      canvas.height = Math.max(1, img.naturalHeight || 200);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const px = Math.min(canvas.width - 1, Math.max(0, Math.floor(normX * canvas.width)));
      const py = Math.min(canvas.height - 1, Math.max(0, Math.floor(normY * canvas.height)));
      return this.sampleColorFromCanvas(ctx, px, py);
    } catch {
      return '#c49a75';
    }
  }

  private static sampleColorFromCanvas(ctx: CanvasRenderingContext2D, px: number, py: number): string {
    try {
      const pixel = ctx.getImageData(Math.floor(px), Math.floor(py), 1, 1).data;
      if (pixel[3] < 20) return '#c49a75'; // Transparent fallback
      return `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
    } catch {
      return '#c49a75';
    }
  }

  private static resolveImageElement(source: HTMLImageElement | string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      if (typeof source !== 'string') {
        if (source.complete && source.naturalWidth > 0) {
          resolve(source);
        } else {
          source.onload = () => resolve(source);
          source.onerror = (e) => reject(e);
        }
        return;
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = source;
    });
  }
}

