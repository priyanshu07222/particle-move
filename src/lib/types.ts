export interface Point {
  x: number;
  y: number;
  z?: number;
}

export type HandLandmarks = Point[];

export type ParticleType =
  | 'spark'
  | 'fire'
  | 'smoke'
  | 'star'
  | 'heart'
  | 'circle'
  | 'spiral'
  | 'explosion'
  | 'trail'
  | 'confetti'
  | 'magic'
  | 'bubble';

export interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  type: ParticleType;
}

export interface Emitter {
  x: number;
  y: number;
  rate: number;
  lastEmit?: number;
}

export interface GestureEvent {
  type: GestureType;
  position: Point;
  timestamp: number;
  handId: string;
}

export type GestureType =
  | 'pinch'
  | 'open_palm'
  | 'fist'
  | 'point'
  | 'peace'
  | 'thumbs_up'
  | 'wave'
  | 'swipe_left'
  | 'swipe_right'
  | 'swipe_up'
  | 'swipe_down'
  | 'swipe_top_left'
  | 'swipe_top_right'
  | 'swipe_bottom_left'
  | 'swipe_bottom_right'
  | 'grab'
  | 'release'
  | 'call';

export interface EmojiConfig {
  emoji: string;
  triggerGesture: GestureType;
  particleColor: string;
  spawnRate: number;
}

export interface DebugInfo {
  fps: number;
  handsDetected: number;
  currentGesture: GestureType | null;
  particleCount: number;
  cameraStatus: 'loading' | 'ready' | 'error';
}