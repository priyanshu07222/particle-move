'use client';

import { GestureType } from '@/lib/types';

interface GestureGuideProps {
  onClose: () => void;
}

const GESTURE_LIST: { gesture: GestureType; emoji: string; description: string }[] = [
  { gesture: 'open_palm', emoji: '✋', description: 'Open Palm - Reset/Start' },
  { gesture: 'fist', emoji: '✊', description: 'Fist - Grab/Hold' },
  { gesture: 'pinch', emoji: '🤏', description: 'Pinch - Select/Confirm' },
  { gesture: 'point', emoji: '👆', description: 'Point - Navigate' },
  { gesture: 'peace', emoji: '✌️', description: 'Peace - Toggle Mode' },
  { gesture: 'thumbs_up', emoji: '👍', description: 'Thumbs Up - Like/OK' },
  { gesture: 'wave', emoji: '👋', description: 'Wave - Hello/Attention' },
  { gesture: 'swipe_left', emoji: '👈', description: 'Swipe Left - Previous' },
  { gesture: 'swipe_right', emoji: '👉', description: 'Swipe Right - Next' },
  { gesture: 'swipe_up', emoji: '⬆️', description: 'Swipe Up - Zoom In' },
  { gesture: 'swipe_down', emoji: '⬇️', description: 'Swipe Down - Zoom Out' },
  { gesture: 'grab', emoji: '🤲', description: 'Grab - Collect' },
  { gesture: 'release', emoji: '👐', description: 'Release - Drop' },
];

export default function GestureGuide({ onClose }: GestureGuideProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="relative max-w-2xl w-full max-h-[80vh] overflow-y-auto rounded-2xl bg-zinc-900 border border-zinc-700">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between p-6 border-b border-zinc-700 bg-zinc-900/95 backdrop-blur">
          <h2 className="text-2xl font-bold text-white">Gesture Guide</h2>
          <button
            onClick={onClose}
            className="rounded-full bg-zinc-800 p-2 text-white hover:bg-zinc-700 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <p className="text-zinc-400 mb-6">
            Make these gestures in front of your camera to interact with the application.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {GESTURE_LIST.map(({ gesture, emoji, description }) => (
              <div
                key={gesture}
                className="flex items-center gap-4 rounded-xl bg-zinc-800/50 p-4 border border-zinc-700/50 hover:border-zinc-600 transition-colors"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-700 text-2xl">
                  {emoji}
                </div>
                <div>
                  <p className="font-medium text-white">{gesture.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</p>
                  <p className="text-sm text-zinc-400">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 border-t border-zinc-700 bg-zinc-900/95 backdrop-blur p-4">
          <p className="text-center text-sm text-zinc-500">
            Position your hand clearly in front of the camera for best results
          </p>
        </div>
      </div>
    </div>
  );
}