'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { GestureType, Point } from '@/lib/types';
import { GestureDetector } from '@/lib/gestures';

export interface DebugInfo {
  fps?: number;
  handDetected?: boolean;
  landmarks?: unknown;
  gesture?: GestureType | null;
  timestamp?: number;
  cameraStatus?: 'loading' | 'ready' | 'error';
  handsDetected?: number;
  currentGesture?: GestureType | null;
  particleCount?: number;
}

interface GestureVideoProps {
  currentGesture: GestureType | null;
  isTracking: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onDebugUpdate?: (info: Partial<DebugInfo>) => void;
}

// Custom event types for hand tracking
declare global {
  interface WindowEventMap {
    'hand_position': CustomEvent<{ position: Point; landmarks: Point[]; handedness: 'Left' | 'Right' }>;
    'gesture_detected': CustomEvent<{ gesture: GestureType; position: Point }>;
    'hands_lost': CustomEvent<void>;
  }
}

// MediaPipe types
interface HandsResults {
  multiHandLandmarks?: Array<Array<{ x: number; y: number; z?: number }>>;
  multiHandedness?: Array<{ label: string }>;
}

export default function GestureVideo({ currentGesture, isTracking, videoRef, onDebugUpdate }: GestureVideoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handsRef = useRef<unknown>(null);
  const cameraRef = useRef<unknown>(null);
  const gestureDetectorRef = useRef<GestureDetector | null>(null);
  const lastFrameTimeRef = useRef<number>(performance.now());
  const frameCountRef = useRef<number>(0);
  const [isInitialized, setIsInitialized] = useState(false);

  // Handle gesture detection callback
  const handleGestureDetected = useCallback((gesture: GestureType, position: Point) => {
    // Dispatch gesture event for particle system
    window.dispatchEvent(new CustomEvent('gesture_detected', {
      detail: { gesture, position }
    }));

    if (onDebugUpdate) {
      onDebugUpdate({ currentGesture: gesture });
    }
  }, [onDebugUpdate]);

  // Draw hand landmarks
  const drawHandLandmarks = useCallback((
    ctx: CanvasRenderingContext2D,
    landmarks: { x: number; y: number; z?: number }[],
    width: number,
    height: number
  ) => {
    // Mirror x coordinate for display
    const mirrorX = (x: number) => width - (x * width);

    // Draw connections
    const connections = [
      // Thumb
      [0, 1], [1, 2], [2, 3], [3, 4],
      // Index
      [0, 5], [5, 6], [6, 7], [7, 8],
      // Middle
      [0, 9], [9, 10], [10, 11], [11, 12],
      // Ring
      [0, 13], [13, 14], [14, 15], [15, 16],
      // Pinky
      [0, 17], [17, 18], [18, 19], [19, 20],
      // Palm
      [5, 9], [9, 13], [13, 17]
    ];

    ctx.strokeStyle = '#00FF00';
    ctx.lineWidth = 2;

    for (const [start, end] of connections) {
      const startPoint = landmarks[start];
      const endPoint = landmarks[end];
      
      ctx.beginPath();
      ctx.moveTo(mirrorX(startPoint.x), startPoint.y * height);
      ctx.lineTo(mirrorX(endPoint.x), endPoint.y * height);
      ctx.stroke();
    }

    // Draw landmarks
    for (let i = 0; i < landmarks.length; i++) {
      const lm = landmarks[i];
      const x = mirrorX(lm.x);
      const y = lm.y * height;

      // Different colors for fingertips
      if ([4, 8, 12, 16, 20].includes(i)) {
        ctx.fillStyle = '#FF0000';
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#00FF00';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw index finger trail indicator
    const indexTip = landmarks[8];
    ctx.fillStyle = 'rgba(255, 255, 0, 0.5)';
    ctx.beginPath();
    ctx.arc(mirrorX(indexTip.x), indexTip.y * height, 15, 0, Math.PI * 2);
    ctx.fill();
  }, []);

  // Process MediaPipe results
  const processResults = useCallback((results: HandsResults) => {
    // Calculate FPS
    frameCountRef.current++;
    const now = performance.now();
    if (now - lastFrameTimeRef.current >= 1000) {
      if (onDebugUpdate) {
        onDebugUpdate({ fps: frameCountRef.current });
      }
      frameCountRef.current = 0;
      lastFrameTimeRef.current = now;
    }

    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size to match video
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    // Clear and draw video frame (mirrored)
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, -canvas.width, 0, canvas.width, canvas.height);
    ctx.restore();

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      if (onDebugUpdate) {
        onDebugUpdate({ handsDetected: results.multiHandLandmarks.length });
      }

      for (let i = 0; i < results.multiHandLandmarks.length; i++) {
        const landmarks = results.multiHandLandmarks[i];
        const handedness = results.multiHandedness?.[i]?.label as 'Left' | 'Right' || 'Right';

        // Convert landmarks to Point array
        const points: Point[] = landmarks.map(lm => ({
          x: lm.x,
          y: lm.y,
          z: lm.z
        }));

        // Get index finger tip position (landmark 8) for continuous tracking
        const indexTip = points[8];
        
        // Dispatch continuous hand position event
        window.dispatchEvent(new CustomEvent('hand_position', {
          detail: {
            position: indexTip,
            landmarks: points,
            handedness
          }
        }));

        // Draw hand landmarks on canvas
        drawHandLandmarks(ctx, landmarks, canvas.width, canvas.height);

        // Detect gestures
        if (gestureDetectorRef.current) {
          gestureDetectorRef.current.detect(points, handedness);
        }
      }
    } else {
      // No hands detected
      if (onDebugUpdate) {
        onDebugUpdate({ handsDetected: 0, currentGesture: null });
      }
      window.dispatchEvent(new CustomEvent('hands_lost'));
    }
  }, [videoRef, onDebugUpdate, drawHandLandmarks]);

  // Initialize MediaPipe Hands
  useEffect(() => {
    if (!isTracking) {
      // Cleanup when tracking stops
      if (cameraRef.current) {
        (cameraRef.current as { stop: () => void }).stop();
        cameraRef.current = null;
      }
      if (handsRef.current) {
        (handsRef.current as { close: () => void }).close();
        handsRef.current = null;
      }
      setIsInitialized(false);
      return;
    }

    const initializeMediaPipe = async () => {
      try {
        if (onDebugUpdate) {
          onDebugUpdate({ cameraStatus: 'loading' });
        }

        // Initialize gesture detector
        gestureDetectorRef.current = new GestureDetector(handleGestureDetected);

        // Dynamically import MediaPipe modules
        const [handsModule, cameraModule] = await Promise.all([
          import('@mediapipe/hands'),
          import('@mediapipe/camera_utils')
        ]);

        // Access the Hands class - it might be default export or named export
        const Hands = handsModule.Hands || handsModule.default?.Hands || (handsModule as unknown as { default: new (config: unknown) => unknown }).default;
        const Camera = cameraModule.Camera || cameraModule.default?.Camera || (cameraModule as unknown as { default: new (video: HTMLVideoElement, config: unknown) => unknown }).default;

        if (!Hands || !Camera) {
          throw new Error('Failed to load MediaPipe modules');
        }

        // Initialize MediaPipe Hands
        const hands = new Hands({
          locateFile: (file: string) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
          },
        });

        hands.setOptions({
          maxNumHands: 2,
          modelComplexity: 1,
          minDetectionConfidence: 0.7,
          minTrackingConfidence: 0.5,
        });

        hands.onResults(processResults);
        handsRef.current = hands;

        // Wait for video element
        if (!videoRef.current) {
          throw new Error('Video element not found');
        }

        // Initialize camera
        const camera = new Camera(videoRef.current, {
          onFrame: async () => {
            if (handsRef.current && videoRef.current) {
              await (handsRef.current as { send: (config: { image: HTMLVideoElement }) => Promise<void> }).send({ image: videoRef.current });
            }
          },
          width: 640,
          height: 480,
        });

        cameraRef.current = camera;
        await camera.start();
        setIsInitialized(true);

        if (onDebugUpdate) {
          onDebugUpdate({ cameraStatus: 'ready' });
        }
      } catch (err) {
        console.error('Failed to initialize MediaPipe:', err);
        if (onDebugUpdate) {
          onDebugUpdate({ cameraStatus: 'error' });
        }
      }
    };

    initializeMediaPipe();

    return () => {
      if (cameraRef.current) {
        (cameraRef.current as { stop: () => void }).stop();
      }
      if (handsRef.current) {
        (handsRef.current as { close: () => void }).close();
      }
    };
  }, [isTracking, processResults, handleGestureDetected, videoRef, onDebugUpdate]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Hidden video element for camera feed */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="hidden"
      />
      
      {/* Canvas for displaying video with hand landmarks */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover"
        style={{ transform: 'scaleX(1)' }}
      />

      {/* Overlay when not tracking */}
      {!isTracking && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80">
          <div className="text-center">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gray-800 flex items-center justify-center">
              <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-gray-300 text-lg">Camera Off</p>
            <p className="text-gray-500 text-sm mt-2">Click &quot;Start Camera&quot; to begin tracking</p>
          </div>
        </div>
      )}

      {/* Loading indicator */}
      {isTracking && !isInitialized && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-300">Initializing hand tracking...</p>
          </div>
        </div>
      )}

      {/* Current gesture indicator */}
      {currentGesture && isInitialized && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2">
          <div className="bg-purple-600/80 backdrop-blur-sm rounded-full px-6 py-2">
            <span className="text-white font-medium capitalize text-lg">
              {currentGesture.replace('_', ' ')}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
