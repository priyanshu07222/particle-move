import { Point, GestureType } from './types';
import { distance, angle } from './utils';

const FINGER_TIPS = [8, 12, 16, 20]; // Index, Middle, Ring, Pinky tips
const FINGER_MCPS = [5, 9, 13, 17]; // Index, Middle, Ring, Pinky MCP joints
const THUMB_TIP = 4;
const THUMB_MCP = 2;
const INDEX_TIP = 8;
const WRIST = 0;

interface GestureState {
  lastGesture: GestureType | null;
  lastGestureTime: number;
  gestureCooldown: number;
  handHistory: Point[][];
  maxHistoryLength: number;
}

function createGestureState(): GestureState {
  return {
    lastGesture: null,
    lastGestureTime: 0,
    gestureCooldown: 300,
    handHistory: [],
    maxHistoryLength: 10,
  };
}

export class GestureDetector {
  private state: GestureState;
  private onGesture: (gesture: GestureType, position: Point) => void;

  constructor(onGesture: (gesture: GestureType, position: Point) => void) {
    this.state = createGestureState();
    this.onGesture = onGesture;
  }

  detect(landmarks: Point[], handedness: 'Left' | 'Right'): GestureType | null {
    // Validate landmarks - MediaPipe hands returns 21 landmarks
    if (!landmarks || landmarks.length < 21) {
      return null;
    }

    const now = Date.now();
    const isRightHand = handedness === 'Right';

    if (now - this.state.lastGestureTime < this.state.gestureCooldown) {
      return null;
    }

    this.state.handHistory.push([...landmarks]);
    if (this.state.handHistory.length > this.state.maxHistoryLength) {
      this.state.handHistory.shift();
    }

    const gesture = this.recognizeGesture(landmarks, isRightHand);

    if (gesture && gesture !== this.state.lastGesture) {
      this.state.lastGesture = gesture;
      this.state.lastGestureTime = now;
      const palmCenter = this.getPalmCenter(landmarks);
      this.onGesture(gesture, palmCenter);
    }

    return gesture;
  }

  private recognizeGesture(landmarks: Point[], isRightHand: boolean): GestureType | null {
    if (this.isPinch(landmarks, isRightHand)) return 'pinch';
    if (this.isRelease(landmarks)) return 'release';
    if (this.isOpenPalm(landmarks)) return 'open_palm';
    if (this.isFist(landmarks)) return 'fist';
    if (this.isPoint(landmarks, isRightHand)) return 'point';
    if (this.isPeace(landmarks)) return 'peace';
    if (this.isThumbsUp(landmarks)) return 'thumbs_up';
    if (this.isWave(landmarks)) return 'wave';
    if (this.isSwipe(landmarks)) return this.detectSwipeDirection(landmarks);
    if (this.isGrab(landmarks)) return 'grab';
    if (this.isCall(landmarks)) return 'call';

    return null;
  }

  private isPinch(landmarks: Point[], isRightHand: boolean): boolean {
    const thumbTip = landmarks[THUMB_TIP];
    const indexTip = landmarks[INDEX_TIP];
    const pinchDistance = distance(thumbTip, indexTip);
    const palmWidth = distance(landmarks[5], landmarks[17]);

    const isClose = pinchDistance < palmWidth * 0.25;
    // Check middle (1), ring (2), pinky (3) fingers are curled (indices into FINGER_TIPS array)
    const otherFingersCurled = this.areFingersCurled(landmarks, [1, 2, 3]);

    return isClose && otherFingersCurled;
  }

  private isOpenPalm(landmarks: Point[]): boolean {
    const extendedFingers = this.countExtendedFingers(landmarks);
    return extendedFingers >= 4;
  }

  private isFist(landmarks: Point[]): boolean {
    const extendedFingers = this.countExtendedFingers(landmarks);
    const thumbExtended = this.isThumbExtended(landmarks);
    return extendedFingers <= 1 && !thumbExtended;
  }

  private isPoint(landmarks: Point[], isRightHand: boolean): boolean {
    const indexExtended = this.isFingerExtended(landmarks, 'index');
    const otherFingersCurled =
      !this.isFingerExtended(landmarks, 'middle') &&
      !this.isFingerExtended(landmarks, 'ring') &&
      !this.isFingerExtended(landmarks, 'pinky');

    return indexExtended && otherFingersCurled;
  }

  private isPeace(landmarks: Point[]): boolean {
    const indexExtended = this.isFingerExtended(landmarks, 'index');
    const middleExtended = this.isFingerExtended(landmarks, 'middle');
    const ringCurled = !this.isFingerExtended(landmarks, 'ring');
    const pinkyCurled = !this.isFingerExtended(landmarks, 'pinky');

    return indexExtended && middleExtended && ringCurled && pinkyCurled;
  }

  private isThumbsUp(landmarks: Point[]): boolean {
    const thumbExtended = this.isThumbExtended(landmarks);
    const allFingersCurled =
      !this.isFingerExtended(landmarks, 'index') &&
      !this.isFingerExtended(landmarks, 'middle') &&
      !this.isFingerExtended(landmarks, 'ring') &&
      !this.isFingerExtended(landmarks, 'pinky');

    return thumbExtended && allFingersCurled;
  }

  private isWave(landmarks: Point[]): boolean {
    if (this.state.handHistory.length < 5) return false;

    const recentPositions = this.state.handHistory.map(h => h[INDEX_TIP]);
    const xPositions = recentPositions.map(p => p.x);
    const xRange = Math.max(...xPositions) - Math.min(...xPositions);
    const yPositions = recentPositions.map(p => p.y);
    const yRange = Math.max(...yPositions) - Math.min(...yPositions);

    const isMovingHorizontally = xRange > 0.08 && yRange < 0.05;
    const hasSufficientMovement = xRange > 0.03;

    return isMovingHorizontally && hasSufficientMovement;
  }

  private isSwipe(landmarks: Point[]): boolean {
    if (this.state.handHistory.length < 3) return false;

    const wrist = landmarks[WRIST];
    const indexTip = landmarks[INDEX_TIP];

    const wristHistory = this.state.handHistory.map(h => h[WRIST]);
    const wristXRange = Math.max(...wristHistory.map(p => p.x)) - Math.min(...wristHistory.map(p => p.x));
    const wristYRange = Math.max(...wristHistory.map(p => p.y)) - Math.min(...wristHistory.map(p => p.y));

    const indexHistory = this.state.handHistory.map(h => h[INDEX_TIP]);
    const indexXRange = Math.max(...indexHistory.map(p => p.x)) - Math.min(...indexHistory.map(p => p.x));
    const indexYRange = Math.max(...indexHistory.map(p => p.y)) - Math.min(...indexHistory.map(p => p.y));

    const totalXRange = Math.max(wristXRange, indexXRange);
    const totalYRange = Math.max(wristYRange, indexYRange);

    const isHorizontalSwipe = totalXRange > 0.12 && totalYRange < 0.05;
    const isVerticalSwipe = totalYRange > 0.12 && totalXRange < 0.05;

    return isHorizontalSwipe || isVerticalSwipe;
  }

  private detectSwipeDirection(landmarks: Point[]): GestureType {
    const wrist = landmarks[WRIST];
    const indexTip = landmarks[INDEX_TIP];

    if (this.state.handHistory.length < 3) return 'swipe_right';

    const wristHistory = this.state.handHistory.map(h => h[WRIST]);
    const currentWristX = wrist.x;
    const oldWristX = wristHistory[0].x;

    const indexHistory = this.state.handHistory.map(h => h[INDEX_TIP]);
    const currentIndexX = indexTip.x;
    const oldIndexX = indexHistory[0].x;

    const deltaX = (currentWristX + currentIndexX) / 2 - (oldWristX + oldIndexX) / 2;
    const deltaY = wrist.y - wristHistory[0].y;

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      return deltaX > 0 ? 'swipe_right' : 'swipe_left';
    } else {
      return deltaY > 0 ? 'swipe_down' : 'swipe_up';
    }
  }

  private isGrab(landmarks: Point[]): boolean {
    const allFingersCurled = this.countExtendedFingers(landmarks) === 0;
    const thumbNearIndex = distance(landmarks[THUMB_TIP], landmarks[INDEX_TIP]) <
      distance(landmarks[THUMB_MCP], landmarks[INDEX_TIP]);

    return allFingersCurled && thumbNearIndex;
  }

  private isRelease(landmarks: Point[]): boolean {
    const extendedFingers = this.countExtendedFingers(landmarks);
    const wasGrab = this.state.lastGesture === 'grab';

    return wasGrab && extendedFingers >= 3;
  }

  private isCall(landmarks: Point[]): boolean {
    const thumbExtended = this.isThumbExtended(landmarks);
    const pinkyExtended = this.isFingerExtended(landmarks, 'pinky');
    const indexCurled = !this.isFingerExtended(landmarks, 'index');
    const middleCurled = !this.isFingerExtended(landmarks, 'middle');
    const ringCurled = !this.isFingerExtended(landmarks, 'ring');

    return thumbExtended && pinkyExtended && indexCurled && middleCurled && ringCurled;
  }

  private countExtendedFingers(landmarks: Point[]): number {
    let count = 0;

    for (let i = 0; i < FINGER_TIPS.length; i++) {
      const tip = FINGER_TIPS[i];
      const mcp = FINGER_MCPS[i];
      if (!landmarks[tip] || !landmarks[mcp]) continue;
      if (landmarks[tip].y < landmarks[mcp].y) {
        count++;
      }
    }

    return count;
  }

  private isFingerExtended(landmarks: Point[], finger: string): boolean {
    const fingerMap: Record<string, { tip: number; mcp: number }> = {
      index: { tip: 8, mcp: 5 },
      middle: { tip: 12, mcp: 9 },
      ring: { tip: 16, mcp: 13 },
      pinky: { tip: 20, mcp: 17 },
    };

    const fingerData = fingerMap[finger];
    if (!fingerData) return false;
    const { tip, mcp } = fingerData;
    if (!landmarks[tip] || !landmarks[mcp]) return false;
    return landmarks[tip].y < landmarks[mcp].y;
  }

  private isThumbExtended(landmarks: Point[]): boolean {
    if (!landmarks[THUMB_TIP] || !landmarks[THUMB_MCP]) return false;
    return landmarks[THUMB_TIP].y < landmarks[THUMB_MCP].y;
  }

  private areFingersCurled(landmarks: Point[], fingerIndices: number[]): boolean {
    for (const index of fingerIndices) {
      if (index < 0 || index >= FINGER_TIPS.length) continue;
      const tip = FINGER_TIPS[index];
      const mcp = FINGER_MCPS[index];
      if (!landmarks[tip] || !landmarks[mcp]) continue;
      if (landmarks[tip].y < landmarks[mcp].y) {
        return false;
      }
    }
    return true;
  }

  private getPalmCenter(landmarks: Point[]): Point {
    if (!landmarks[0] || !landmarks[5] || !landmarks[17]) {
      return { x: 0.5, y: 0.5 };
    }
    const x = (landmarks[0].x + landmarks[5].x + landmarks[17].x) / 3;
    const y = (landmarks[0].y + landmarks[5].y + landmarks[17].y) / 3;
    return { x, y };
  }

  reset(): void {
    this.state = createGestureState();
  }
}

export function detectGesture(landmarks: Point[], handedness: 'Left' | 'Right'): GestureType | null {
  const detector = new GestureDetector(() => {});
  return detector.detect(landmarks, handedness);
}