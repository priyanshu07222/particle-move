'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { DebugInfo, GestureType, Point } from '@/lib/types';
import { ParticleSystem } from '@/lib/particles';
import GestureVideo from '@/components/GestureVideo';
import ParticleCanvas from '@/components/ParticleCanvas';
import EmojiOverlay from '@/components/EmojiOverlay';
import GestureGuide from '@/components/GestureGuide';
import ParticlePlayground from '@/components/ParticlePlayground';

export default function Home() {
  const [debugInfo, setDebugInfo] = useState<DebugInfo>({
    fps: 0,
    handsDetected: 0,
    currentGesture: null,
    particleCount: 0,
    cameraStatus: 'loading',
  });
  const [showGuide, setShowGuide] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const [showParticleDemo, setShowParticleDemo] = useState(false);
  const [particleCount, setParticleCount] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const particlesRef = useRef<ParticleSystem | null>(null);

  const handleDebugUpdate = useCallback((info: Partial<DebugInfo>) => {
    setDebugInfo(prev => ({ ...prev, ...info }));
  }, []);

  const handleGestureTrigger = useCallback((gesture: GestureType, position: Point) => {
    setDebugInfo(prev => ({ ...prev, currentGesture: gesture }));
  }, []);

  // Update particle count periodically
  useEffect(() => {
    const interval = setInterval(() => {
      if (particlesRef.current) {
        setParticleCount(particlesRef.current.getParticleCount());
      }
    }, 100);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    particlesRef.current = new ParticleSystem();
    return () => {
      particlesRef.current = null;
    };
  }, []);

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-zinc-950">
      {/* Video Layer */}
      <GestureVideo
        videoRef={videoRef}
        currentGesture={debugInfo.currentGesture}
        isTracking={isTracking}
        onDebugUpdate={handleDebugUpdate}
      />

      {/* Particle Effects Layer */}
      {particlesRef.current && (
        <ParticleCanvas
          particlesRef={particlesRef}
          onGestureTrigger={handleGestureTrigger}
        />
      )}

      {/* Emoji Overlay Layer */}
      <EmojiOverlay />

      {/* UI Layer */}
      <div className="absolute top-4 left-4 z-20">
        <div className="rounded-lg bg-black/60 backdrop-blur-sm p-4 text-white">
          <h1 className="text-xl font-bold mb-2">✋ Hand Tracking</h1>
          <div className="text-sm space-y-1">
            <p>FPS: <span className="text-cyan-400">{debugInfo.fps}</span></p>
            <p>Hands: <span className={debugInfo.handsDetected ? 'text-green-400' : 'text-gray-400'}>{debugInfo.handsDetected || 0}</span></p>
            <p>Gesture: <span className="text-yellow-400 font-medium">{debugInfo.currentGesture?.replace('_', ' ') || 'None'}</span></p>
            <p>Particles: <span className="text-purple-400">{particleCount}</span></p>
            <p>Camera: <span className={
              debugInfo.cameraStatus === 'ready' ? 'text-green-400' :
              debugInfo.cameraStatus === 'error' ? 'text-red-400' : 'text-yellow-400'
            }>{debugInfo.cameraStatus}</span></p>
          </div>
          {debugInfo.handsDetected === 0 && isTracking && debugInfo.cameraStatus === 'ready' && (
            <p className="text-xs text-orange-400 mt-2">👋 Show your hand to the camera</p>
          )}
        </div>
      </div>

      {/* Guide Button */}
      <button
        onClick={() => setShowGuide(!showGuide)}
        className="absolute top-4 right-4 z-20 rounded-lg bg-white/10 backdrop-blur-sm px-4 py-2 text-white hover:bg-white/20 transition-colors"
      >
        {showGuide ? 'Hide Guide' : 'Show Guide'}
      </button>

      {/* Particle Demo Button */}
      <button
        onClick={() => setShowParticleDemo(!showParticleDemo)}
        className="absolute top-4 right-36 z-20 rounded-lg bg-purple-500/80 backdrop-blur-sm px-4 py-2 text-white hover:bg-purple-500 transition-colors"
      >
        {showParticleDemo ? 'Exit Demo' : 'Particle Demo'}
      </button>

      {/* Camera Toggle Button */}
      {!isTracking && (
        <button
          onClick={() => setIsTracking(true)}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 rounded-full bg-green-500/80 backdrop-blur-sm px-8 py-4 text-white text-lg font-semibold hover:bg-green-500 transition-colors shadow-lg shadow-green-500/30"
        >
          Start Camera
        </button>
      )}

      {isTracking && (
        <button
          onClick={() => setIsTracking(false)}
          className="absolute top-4 right-52 z-20 rounded-lg bg-red-500/80 backdrop-blur-sm px-4 py-2 text-white hover:bg-red-500 transition-colors"
        >
          Stop Camera
        </button>
      )}

      {/* Particle Playground Demo */}
      {showParticleDemo && (
        <ParticlePlayground />
      )}

      {/* Gesture Guide Modal */}
      {showGuide && (
        <GestureGuide onClose={() => setShowGuide(false)} />
      )}

      {/* Instructions */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
        <div className="rounded-lg bg-black/60 backdrop-blur-sm px-6 py-3 text-white text-center">
          <p className="text-sm font-medium">🎨 Draw shapes with your hand!</p>
          <p className="text-xs text-gray-400 mt-1">Move your index finger to create particle trails • Make gestures for special effects</p>
          <p className="text-xs text-purple-400 mt-1">Supported: Open Palm, Fist, Pinch, Point, Peace, Wave, Swipes</p>
        </div>
      </div>
    </main>
  );
}