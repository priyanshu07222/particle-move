'use client';

import { useState, useCallback, useRef } from 'react';
import { DebugInfo, GestureType } from '@/lib/types';
import { ParticleMode } from '@/lib/particles';
import GestureVideo from '@/components/GestureVideo';
import GestureGuide from '@/components/GestureGuide';
import ParticleScene, { ParticleStats } from '@/components/ParticleScene';

export default function Home() {
  const [debugInfo, setDebugInfo] = useState<DebugInfo>({
    fps: 0,
    handsDetected: 0,
    currentGesture: null,
    particleCount: 0,
    cameraStatus: 'loading',
  });
  const [particleStats, setParticleStats] = useState<ParticleStats>({
    fps: 0,
    particleCount: 0,
    activeForces: 0,
    currentMode: 'FREE',
    handPresent: false,
  });
  const [showGuide, setShowGuide] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [isTracking, setIsTracking] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleDebugUpdate = useCallback((info: Partial<DebugInfo>) => {
    setDebugInfo(prev => ({ ...prev, ...info }));
  }, []);

  const handleParticleStats = useCallback((stats: ParticleStats) => {
    setParticleStats(stats);
  }, []);

  const getModeColor = (mode: ParticleMode): string => {
    switch (mode) {
      case 'FREE': return 'text-green-400';
      case 'FOLLOW': return 'text-cyan-400';
      case 'SWIRL': return 'text-purple-400';
      case 'WAVE': return 'text-blue-400';
      default: return 'text-gray-400';
    }
  };

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-black">
      {/* Video Layer (behind particles) */}
      <div className="absolute inset-0" style={{ zIndex: 1 }}>
        <GestureVideo
          videoRef={videoRef}
          currentGesture={debugInfo.currentGesture}
          isTracking={isTracking}
          onDebugUpdate={handleDebugUpdate}
        />
      </div>

      {/* Particle Effects Layer */}
      <ParticleScene
        isActive={isTracking}
        showDebug={showDebug}
        onStatsUpdate={handleParticleStats}
      />

      {/* UI Layer */}
      <div className="absolute top-4 left-4 z-20">
        <div className="rounded-xl bg-black/70 backdrop-blur-md p-4 text-white border border-white/10">
          <h1 className="text-xl font-bold mb-3 bg-gradient-to-r from-cyan-400 to-purple-400 bg-clip-text text-transparent">
            ✨ Particle Sculptor
          </h1>
          
          {/* Hand Tracking Stats */}
          <div className="text-sm space-y-1 mb-3">
            <p>Camera: <span className={
              debugInfo.cameraStatus === 'ready' ? 'text-green-400' :
              debugInfo.cameraStatus === 'error' ? 'text-red-400' : 'text-yellow-400'
            }>{debugInfo.cameraStatus}</span></p>
            <p>Hands: <span className={debugInfo.handsDetected ? 'text-green-400' : 'text-gray-500'}>{debugInfo.handsDetected || 0}</span></p>
            <p>Gesture: <span className="text-yellow-400 font-medium">{debugInfo.currentGesture?.replace('_', ' ') || 'None'}</span></p>
          </div>

          {/* Particle Stats */}
          {isTracking && (
            <div className="text-sm space-y-1 pt-3 border-t border-white/10">
              <p>Particles: <span className="text-purple-400 font-mono">{particleStats.particleCount.toLocaleString()}</span></p>
              <p>FPS: <span className="text-cyan-400 font-mono">{particleStats.fps}</span></p>
              <p>Mode: <span className={`font-medium ${getModeColor(particleStats.currentMode)}`}>{particleStats.currentMode}</span></p>
              <p>Forces: <span className="text-orange-400 font-mono">{particleStats.activeForces}</span></p>
            </div>
          )}

          {debugInfo.handsDetected === 0 && isTracking && debugInfo.cameraStatus === 'ready' && (
            <p className="text-xs text-orange-400 mt-3 animate-pulse">👋 Show your hand to sculpt particles</p>
          )}
        </div>
      </div>

      {/* Control Buttons */}
      <div className="absolute top-4 right-4 z-20 flex gap-2">
        {isTracking && (
          <button
            onClick={() => setShowDebug(!showDebug)}
            className={`rounded-lg backdrop-blur-sm px-4 py-2 text-white transition-all ${
              showDebug 
                ? 'bg-purple-500/80 hover:bg-purple-500' 
                : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            {showDebug ? 'Hide Debug' : 'Debug'}
          </button>
        )}
        <button
          onClick={() => setShowGuide(!showGuide)}
          className="rounded-lg bg-white/10 backdrop-blur-sm px-4 py-2 text-white hover:bg-white/20 transition-colors"
        >
          {showGuide ? 'Hide Guide' : 'Guide'}
        </button>
        {isTracking && (
          <button
            onClick={() => setIsTracking(false)}
            className="rounded-lg bg-red-500/80 backdrop-blur-sm px-4 py-2 text-white hover:bg-red-500 transition-colors"
          >
            Stop
          </button>
        )}
      </div>

      {/* Start Camera Button */}
      {!isTracking && (
        <div className="absolute inset-0 flex items-center justify-center z-20">
          <div className="text-center">
            <button
              onClick={() => setIsTracking(true)}
              className="rounded-full bg-gradient-to-r from-cyan-500 to-purple-500 px-10 py-5 text-white text-xl font-bold hover:from-cyan-400 hover:to-purple-400 transition-all shadow-2xl shadow-purple-500/30 hover:shadow-purple-500/50 hover:scale-105"
            >
              Start Sculpting
            </button>
            <p className="text-gray-400 mt-4 text-sm">Move your hands to control 5,000 particles</p>
          </div>
        </div>
      )}

      {/* Gesture Guide Modal */}
      {showGuide && (
        <GestureGuide onClose={() => setShowGuide(false)} />
      )}

      {/* Instructions */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
        <div className="rounded-xl bg-black/70 backdrop-blur-md px-6 py-4 text-white text-center border border-white/10 max-w-lg">
          <p className="text-sm font-medium mb-2">🎨 Sculpt particles with your hands</p>
          <div className="text-xs text-gray-400 space-y-1">
            <p><span className="text-cyan-400">Open palm</span> → Push particles away</p>
            <p><span className="text-purple-400">Closed fist</span> → Attract particles</p>
            <p><span className="text-yellow-400">Fast swipe</span> → Create turbulence</p>
            <p><span className="text-green-400">Circular motion</span> → Vortex effect</p>
          </div>
        </div>
      </div>
    </main>
  );
}
