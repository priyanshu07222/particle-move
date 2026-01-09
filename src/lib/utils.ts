import { Point } from './types';

export function distance(p1: Point, p2: Point): number {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
}

export function normalizePoint(point: Point, canvasWidth: number, canvasHeight: number): Point {
  return {
    x: point.x * canvasWidth,
    y: point.y * canvasHeight,
    z: point.z,
  };
}

export function angle(p1: Point, p2: Point): number {
  return Math.atan2(p2.y - p1.y, p2.x - p1.x);
}

export function magnitude(vx: number, vy: number): number {
  return Math.sqrt(vx * vx + vy * vy);
}

export function randomRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export function randomColor(): string {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

export function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function easeOutQuad(t: number): number {
  return t * (2 - t);
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

export function getParticleColorForGesture(gesture: string): string {
  const gestureColors: Record<string, string> = {
    pinch: '#FF6B6B',
    open_palm: '#4ECDC4',
    fist: '#45B7D1',
    point: '#FFEAA7',
    peace: '#DDA0DD',
    thumbs_up: '#85C1E9',
    wave: '#F7DC6F',
    swipe_left: '#FF6B6B',
    swipe_right: '#4ECDC4',
    swipe_up: '#45B7D1',
    swipe_down: '#96CEB4',
    grab: '#BB8FCE',
    release: '#98D8C8',
  };
  return gestureColors[gesture] || randomColor();
}

export function getEmojiForGesture(gesture: string): string {
  const gestureEmojis: Record<string, string> = {
    pinch: '✨',
    open_palm: '🌟',
    fist: '💪',
    point: '👉',
    peace: '✌️',
    thumbs_up: '👍',
    wave: '👋',
    swipe_left: '⬅️',
    swipe_right: '➡️',
    swipe_up: '⬆️',
    swipe_down: '⬇️',
    grab: '✋',
    release: '🤚',
  };
  return gestureEmojis[gesture] || '✨';
}

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

export function throttle<T extends (...args: unknown[]) => unknown>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}