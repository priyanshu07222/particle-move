'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { Hands, Results } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';
import { drawLandmarks, drawConnectors } from '@mediapipe/drawing_utils';
import { GestureType, Point, HandLandmarks } from '@/lib/types';
import { detectGesture } from '@/lib/gestures';

interface CameraFeedProps {
  onGestureDetected: (gesture: GestureType, position: Point) => void;
  onHandDetected: (hasHands: boolean) => void;
  showLandmarks?: boolean;
  isRunning?: boolean;
}

export default function CameraFeed({
  onGestureDetected,
  onHandDetected,
  showLandmarks = false,
  isRunning = true,
}: CameraFeedProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handsRef = useRef<Hands | null>(null);
  const cameraRef = useRef<Camera | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const lastGestureRef = useRef<GestureType | null>(null);
  const gestureCooldownRef = useRef<Map<GestureType, number>>(new Map());
  const lastResultsRef = useRef<Results | null>(null);

  const getHandCenter = useCallback((landmarks: HandLandmarks): Point => {
    const wrist = landmarks[0];
    const middleFingerMCP = landmarks[9];
    return {
      x: (wrist.x + middleFingerMCP.x) / 2,
      y: (wrist.y + middleFingerMCP.y) / 2,
    };
  }, []);

  const processResults = useCallback(
    (results: Results) => {
      lastResultsRef.current = results;

      if (!canvasRef.current || !videoRef.current) return;

      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        onHandDetected(true);

        for (let i = 0; i < results.multiHandLandmarks.length; i++) {
          const landmarks = results.multiHandLandmarks[i];
          const handedness = results.multiHandedness?.[i]?.label as 'Left' | 'Right' | undefined;

          if (!handedness) continue;

          if (showLandmarks) {
            drawConnectors(ctx, landmarks, [[0, 1], [1, 2], [2, 3], [3, 4]], { color: '#00FF00', lineWidth: 2 });
            drawConnectors(ctx, landmarks, [[0, 5], [5, 6], [6, 7], [7, 8]], { color: '#00FF00', lineWidth: 2 });
            drawConnectors(ctx, landmarks, [[0, 9], [9, 10], [10, 11], [11, 12]], { color: '#00FF00', lineWidth: 2 });
            drawConnectors(ctx, landmarks, [[0, 13], [13, 14], [14, 15], [15, 16]], { color: '#00FF00', lineWidth: 2 });
            drawConnectors(ctx, landmarks, [[0, 17], [17, 18], [18, 19], [19, 20]], { color: '#00FF00', lineWidth: 2 });
            drawLandmarks(ctx, landmarks, { color: '#FF0000', lineWidth: 1, radius: 3 });
          }

          const gesture = detectGesture(landmarks, handedness);

          if (gesture) {
            const now = Date.now();
            const lastGestureTime = gestureCooldownRef.current.get(gesture) || 0;
            const cooldown = gesture === 'pinch' || gesture === 'grab' ? 500 : 1000;

            if (now - lastGestureTime > cooldown) {
              const center = getHandCenter(landmarks);
              onGestureDetected(gesture, center);
              gestureCooldownRef.current.set(gesture, now);
              lastGestureRef.current = gesture;
            }
          }
        }
      } else {
        onHandDetected(false);
        lastGestureRef.current = null;
      }

      ctx.restore();
    },
    [onGestureDetected, onHandDetected, showLandmarks, getHandCenter]
  );

  useEffect(() => {
    if (!isRunning || !videoRef.current) return;

    const initializeCamera = async () => {
      try {
        setIsLoading(true);
        setError(null);

        handsRef.current = new Hands({
          locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
          },
        });

        handsRef.current.setOptions({
          maxNumHands: 2,
          modelComplexity: 1,
          minDetectionConfidence: 0.7,
          minTrackingConfidence: 0.5,
        });

        handsRef.current.onResults(processResults);

        if (!videoRef.current) {
          throw new Error('Video element not found');
        }

        cameraRef.current = new Camera(videoRef.current, {
          onFrame: async () => {
            if (handsRef.current && videoRef.current) {
              await handsRef.current.send({ image: videoRef.current });
            }
          },
          width: 1280,
          height: 720,
        });

        await cameraRef.current.start();
        setIsLoading(false);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to initialize camera';
        setError(errorMessage);
        setIsLoading(false);
        console.error('Camera initialization error:', err);
      }
    };

    initializeCamera();

    return () => {
      if (cameraRef.current) {
        cameraRef.current.stop();
      }
      if (handsRef.current) {
        handsRef.current.close();
      }
    };
  }, [isRunning, processResults]);

  useEffect(() => {
    const updateCanvasSize = () => {
      if (containerRef.current && canvasRef.current && videoRef.current) {
        const container = containerRef.current;
        const aspectRatio = 16 / 9;
        let width = container.clientWidth;
        let height = width / aspectRatio;

        if (height > container.clientHeight) {
          height = container.clientHeight;
          width = height * aspectRatio;
        }

        canvasRef.current.width = 1280;
        canvasRef.current.height = 720;
        canvasRef.current.style.width = `${width}px`;
        canvasRef.current.style.height = `${height}px`;
        canvasRef.current.style.transform = 'translate(-50%, -50%)';
        canvasRef.current.style.position = 'absolute';
        canvasRef.current.style.left = '50%';
        canvasRef.current.style.top = '50%';

        videoRef.current.style.width = `${width}px`;
        videoRef.current.style.height = `${height}px`;
        videoRef.current.style.transform = 'translate(-50%, -50%)';
        videoRef.current.style.position = 'absolute';
        videoRef.current.style.left = '50%';
        videoRef.current.style.top = '50%';
        videoRef.current.style.objectFit = 'cover';
        videoRef.current.style.opacity = '0';
      }
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);

    return () => window.removeEventListener('resize', updateCanvasSize);
  }, []);

  if (error) {
    return (
      <div
        ref={containerRef}
        className="relative w-full aspect-video bg-gray-900 rounded-lg overflow-hidden flex items-center justify-center"
      >
        <div className="text-center p-4">
          <p className="text-red-400 mb-2">Camera Error</p>
          <p className="text-gray-400 text-sm">{error}</p>
          <p className="text-gray-500 text-xs mt-2">
            Please ensure camera access is allowed and try again.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full aspect-video bg-gray-900 rounded-lg overflow-hidden"
    >
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80 z-10">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-300 text-sm">Initializing camera...</p>
          </div>
        </div>
      )}

      <video
        ref={videoRef}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full object-cover"
        playsInline
        muted
        style={{ transform: 'translate(-50%, -50%)' }}
      />

      <canvas
        ref={canvasRef}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
      />

      <div className="absolute bottom-4 left-4 right-4 flex justify-between items-center pointer-events-none">
        <div className="bg-black/50 backdrop-blur-sm rounded-lg px-3 py-1.5">
          <p className="text-gray-300 text-xs">
            {isLoading ? 'Initializing...' : 'Camera Active'}
          </p>
        </div>
        {lastGestureRef.current && (
          <div className="bg-purple-600/80 backdrop-blur-sm rounded-lg px-3 py-1.5">
            <p className="text-white text-xs font-medium capitalize">
              {lastGestureRef.current.replace('_', ' ')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}