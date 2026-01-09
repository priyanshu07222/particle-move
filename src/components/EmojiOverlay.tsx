'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { GestureType, Point } from '@/lib/types';

interface FloatingEmoji {
  id: string;
  emoji: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
  life: number;
  maxLife: number;
}

interface EmojiOverlayProps {
  isRunning?: boolean;
}

const GESTURE_EMOJIS: Partial<Record<GestureType, string[]>> = {
  open_palm: ['✋', '🖐️', '🙌', '👏', '💫'],
  fist: ['✊', '👊', '💪', '👐'],
  pinch: ['🤏', '👌', '👍', '✌️'],
  point: ['👆', '👉', '☝️', '🎯'],
  peace: ['✌️', '✌️', '✌️', '✌️', '✌️'],
  grab: ['🤲', '👐', '📦', '🎁'],
  swipe_left: ['👈', '⬅️', '🖐️', '💨'],
  swipe_right: ['👉', '➡️', '🖐️', '💨'],
  swipe_up: ['☝️', '⬆️', '🚀', '💨'],
  swipe_down: ['👇', '⬇️', '📉', '💨'],
  thumbs_up: ['👍', '👍', '👍', '💪'],
  wave: ['👋', '👋', '👋', '💫'],
  call: ['📞', '📱', '🤙', '☎️', '💬'],
  release: ['👐', '🙌', '🎉', '✨', '💫'],
};

export default function EmojiOverlay({ isRunning = true }: EmojiOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const emojisRef = useRef<FloatingEmoji[]>([]);
  const animationFrameRef = useRef<number>(0);
  const [activeEmoji, setActiveEmoji] = useState<string | null>(null);

  const createEmoji = useCallback((gesture: GestureType, position: Point): FloatingEmoji => {
    const emojis = GESTURE_EMOJIS[gesture] || ['✨'];
    const emoji = emojis[Math.floor(Math.random() * emojis.length)];

    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 2;
    const size = 24 + Math.random() * 24;

    return {
      id: `${Date.now()}-${Math.random()}`,
      emoji,
      x: position.x * (containerRef.current?.clientWidth || window.innerWidth),
      y: position.y * (containerRef.current?.clientHeight || window.innerHeight),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      scale: size / 24,
      rotation: Math.random() * 360,
      rotationSpeed: (Math.random() - 0.5) * 4,
      opacity: 1,
      life: 0,
      maxLife: 60 + Math.random() * 60,
    };
  }, []);

  const handleGesture = useCallback((event: CustomEvent<{ gesture: GestureType; position: Point }>) => {
    const { gesture, position } = event.detail;
    const emojis = GESTURE_EMOJIS[gesture] || ['✨'];
    const emoji = emojis[Math.floor(Math.random() * emojis.length)];
    setActiveEmoji(emoji);

    const newEmojis: FloatingEmoji[] = [];
    const count = 5;

    for (let i = 0; i < count; i++) {
      newEmojis.push(createEmoji(gesture, position));
    }

    emojisRef.current = [...emojisRef.current, ...newEmojis];

    setTimeout(() => setActiveEmoji(null), 500);
  }, [createEmoji]);

  useEffect(() => {
    window.addEventListener('gesture_detected', handleGesture as EventListener);
    return () => window.removeEventListener('gesture_detected', handleGesture as EventListener);
  }, [handleGesture]);

  useEffect(() => {
    if (!isRunning) {
      cancelAnimationFrame(animationFrameRef.current);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const animate = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;

      emojisRef.current = emojisRef.current.filter((emoji) => {
        emoji.x += emoji.vx;
        emoji.y += emoji.vy;
        emoji.vy += 0.05;
        emoji.rotation += emoji.rotationSpeed;
        emoji.life++;
        emoji.opacity = 1 - (emoji.life / emoji.maxLife) ** 2;

        return emoji.life < emoji.maxLife && emoji.opacity > 0;
      });

      if (emojisRef.current.length > 0 || activeEmoji) {
        setActiveEmoji(emojisRef.current.length > 0 ? emojisRef.current[emojisRef.current.length - 1].emoji : activeEmoji);
      }

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isRunning, activeEmoji]);

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none overflow-hidden">
      {emojisRef.current.map((emoji) => (
        <div
          key={emoji.id}
          className="absolute flex items-center justify-center"
          style={{
            left: emoji.x,
            top: emoji.y,
            fontSize: `${24 * emoji.scale}px`,
            transform: `translate(-50%, -50%) rotate(${emoji.rotation}deg)`,
            opacity: emoji.opacity,
            filter: `blur(${Math.max(0, (emoji.life - 60) / 30)}px)`,
          }}
        >
          {emoji.emoji}
        </div>
      ))}

      {activeEmoji && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="animate-bounce text-6xl filter drop-shadow-lg">
            {activeEmoji}
          </div>
        </div>
      )}
    </div>
  );
}