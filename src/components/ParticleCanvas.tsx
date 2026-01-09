'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { ParticleSystem, createParticleBurst } from '@/lib/particles';
import { GestureType, Point } from '@/lib/types';

interface ParticleCanvasProps {
  particlesRef: React.RefObject<ParticleSystem | null>;
  onGestureTrigger: (gesture: GestureType, position: Point) => void;
  isRunning?: boolean;
  particleCount?: number;
}

interface TrailPoint {
  x: number;
  y: number;
  timestamp: number;
  life: number;
}

interface ShapeParticle {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  hue: number;
}

export default function ParticleCanvas({
  particlesRef,
  onGestureTrigger,
  isRunning = true,
}: ParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const [fps, setFps] = useState(0);
  const lastTimeRef = useRef(performance.now());
  const frameCountRef = useRef(0);
  
  // Trail and shape particles
  const trailPointsRef = useRef<TrailPoint[]>([]);
  const shapeParticlesRef = useRef<ShapeParticle[]>([]);
  const lastHandPosRef = useRef<Point | null>(null);
  const isHandPresentRef = useRef(false);
  const hueRef = useRef(0);

  // Configuration
  const TRAIL_MAX_LENGTH = 100;
  const TRAIL_POINT_LIFETIME = 3000; // ms
  const PARTICLE_SPAWN_RATE = 3; // particles per frame when hand is present
  const MAX_SHAPE_PARTICLES = 500;

  const getCanvasPoint = useCallback((normalizedPoint: Point): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    return {
      x: (1 - normalizedPoint.x) * canvas.width, // Mirror X for natural feel
      y: normalizedPoint.y * canvas.height,
    };
  }, []);

  const getGestureColor = useCallback((gesture: GestureType): string[] => {
    const colorMap: Record<GestureType, string[]> = {
      open_palm: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'],
      fist: ['#E74C3C', '#9B59B6', '#3498DB', '#1ABC9C', '#F39C12'],
      pinch: ['#FFD700', '#FFA500', '#FF6347', '#FF4500', '#FFD700'],
      point: ['#00CED1', '#20B2AA', '#48D1CC', '#40E0D0', '#00FFFF'],
      peace: ['#2ECC71', '#27AE60', '#1ABC9C', '#16A085', '#3DDC97'],
      grab: ['#9B59B6', '#8E44AD', '#7D3C98', '#6C3483', '#5B2C6F'],
      swipe_left: ['#E91E63', '#F06292', '#EC407A', '#D81B60', '#C2185B'],
      swipe_right: ['#2196F3', '#64B5F6', '#42A5F5', '#1E88E5', '#1976D2'],
      swipe_up: ['#4CAF50', '#81C784', '#66BB6A', '#43A047', '#388E3C'],
      swipe_down: ['#FF5722', '#FF8A65', '#FF7043', '#F4511E', '#E64A19'],
      swipe_top_left: ['#FF1493', '#FF69B4', '#FF1493', '#DB7093', '#C71585'],
      swipe_top_right: ['#00BFFF', '#87CEFA', '#00BFFF', '#1E90FF', '#4169E1'],
      swipe_bottom_left: ['#FFD700', '#FFA500', '#FF8C00', '#FF7F50', '#FF6347'],
      swipe_bottom_right: ['#32CD32', '#90EE90', '#3CB371', '#2E8B57', '#228B22'],
      call: ['#673AB7', '#9575CD', '#7E57C2', '#5E35B1', '#512DA8'],
      wave: ['#009688', '#4DB6AC', '#26A69A', '#00897B', '#00796B'],
      thumbs_up: ['#FFC107', '#FFB300', '#FFD54F', '#FFC107', '#FFCA28'],
      release: ['#00BCD4', '#26C6DA', '#4DD0E1', '#80DEEA', '#B2EBF2'],
    };
    return colorMap[gesture] || ['#FFFFFF', '#AAAAAA', '#888888'];
  }, []);

  // Create particles that follow hand and form shapes
  const createShapeParticle = useCallback((targetX: number, targetY: number, hue: number): ShapeParticle => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return {
        x: 0, y: 0, targetX, targetY, vx: 0, vy: 0,
        size: 3, color: '#fff', life: 1, maxLife: 3, hue
      };
    }

    // Spawn from random edge of screen
    const edge = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    switch (edge) {
      case 0: x = Math.random() * canvas.width; y = 0; break; // top
      case 1: x = canvas.width; y = Math.random() * canvas.height; break; // right
      case 2: x = Math.random() * canvas.width; y = canvas.height; break; // bottom
      case 3: x = 0; y = Math.random() * canvas.height; break; // left
    }

    return {
      x,
      y,
      targetX,
      targetY,
      vx: 0,
      vy: 0,
      size: 2 + Math.random() * 4,
      color: `hsl(${hue}, 80%, 60%)`,
      life: 2 + Math.random() * 2,
      maxLife: 4,
      hue,
    };
  }, []);

  // Handle continuous hand position updates
  useEffect(() => {
    const handleHandPosition = (event: CustomEvent<{ position: Point; landmarks: Point[]; handedness: 'Left' | 'Right' }>) => {
      const { position } = event.detail;
      const canvasPoint = getCanvasPoint(position);
      
      isHandPresentRef.current = true;
      lastHandPosRef.current = position;

      // Add trail point
      const now = Date.now();
      trailPointsRef.current.push({
        x: canvasPoint.x,
        y: canvasPoint.y,
        timestamp: now,
        life: 1,
      });

      // Limit trail length
      if (trailPointsRef.current.length > TRAIL_MAX_LENGTH) {
        trailPointsRef.current.shift();
      }

      // Spawn new particles toward hand position
      if (shapeParticlesRef.current.length < MAX_SHAPE_PARTICLES) {
        for (let i = 0; i < PARTICLE_SPAWN_RATE; i++) {
          shapeParticlesRef.current.push(
            createShapeParticle(canvasPoint.x, canvasPoint.y, hueRef.current)
          );
        }
      }

      // Slowly shift hue for rainbow effect
      hueRef.current = (hueRef.current + 0.5) % 360;
    };

    const handleHandsLost = () => {
      isHandPresentRef.current = false;
      lastHandPosRef.current = null;
    };

    const handleGesture = (event: CustomEvent<{ gesture: GestureType; position: Point }>) => {
      const { gesture, position } = event.detail;
      const canvasPoint = getCanvasPoint(position);
      const colors = getGestureColor(gesture);

      // Create burst effect on gesture
      const burst = createParticleBurst(
        canvasPoint.x,
        canvasPoint.y,
        30,
        colors,
        gesture
      );
      particlesRef.current?.addBurst(burst);
      onGestureTrigger(gesture, position);
    };

    window.addEventListener('hand_position', handleHandPosition as EventListener);
    window.addEventListener('hands_lost', handleHandsLost as EventListener);
    window.addEventListener('gesture_detected', handleGesture as EventListener);

    return () => {
      window.removeEventListener('hand_position', handleHandPosition as EventListener);
      window.removeEventListener('hands_lost', handleHandsLost as EventListener);
      window.removeEventListener('gesture_detected', handleGesture as EventListener);
    };
  }, [getCanvasPoint, getGestureColor, createShapeParticle, particlesRef, onGestureTrigger]);

  // Canvas resize
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const updateCanvasSize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
      }

      particlesRef.current?.setBounds(rect.width, rect.height);
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);

    return () => window.removeEventListener('resize', updateCanvasSize);
  }, [particlesRef]);

  // Animation loop
  useEffect(() => {
    if (!isRunning) {
      cancelAnimationFrame(animationFrameRef.current);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const now = Date.now();

    const animate = (timestamp: number) => {
      frameCountRef.current++;

      if (timestamp - lastTimeRef.current >= 1000) {
        setFps(frameCountRef.current);
        frameCountRef.current = 0;
        lastTimeRef.current = timestamp;
      }

      // Clear with slight fade for trail effect
      ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
      ctx.fillRect(0, 0, rect.width, rect.height);

      const currentTime = Date.now();

      // Update and draw trail points
      trailPointsRef.current = trailPointsRef.current.filter(point => {
        const age = currentTime - point.timestamp;
        point.life = 1 - (age / TRAIL_POINT_LIFETIME);
        return point.life > 0;
      });

      // Draw trail as connected line
      if (trailPointsRef.current.length > 1) {
        ctx.beginPath();
        ctx.moveTo(trailPointsRef.current[0].x, trailPointsRef.current[0].y);
        
        for (let i = 1; i < trailPointsRef.current.length; i++) {
          const point = trailPointsRef.current[i];
          ctx.lineTo(point.x, point.y);
        }
        
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw glow points along trail
        for (const point of trailPointsRef.current) {
          const alpha = point.life * 0.5;
          const size = 3 + point.life * 5;
          
          ctx.beginPath();
          ctx.arc(point.x, point.y, size, 0, Math.PI * 2);
          ctx.fillStyle = `hsla(${(hueRef.current + point.life * 60) % 360}, 80%, 60%, ${alpha})`;
          ctx.fill();
        }
      }

      // Update and draw shape particles
      shapeParticlesRef.current = shapeParticlesRef.current.filter(p => {
        // Find nearest trail point as target
        let nearestDist = Infinity;
        let targetX = p.targetX;
        let targetY = p.targetY;

        if (trailPointsRef.current.length > 0) {
          for (const trail of trailPointsRef.current) {
            const dx = trail.x - p.x;
            const dy = trail.y - p.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < nearestDist) {
              nearestDist = dist;
              targetX = trail.x;
              targetY = trail.y;
            }
          }
        }

        // Move toward target with easing
        const dx = targetX - p.x;
        const dy = targetY - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 1) {
          const speed = Math.min(dist * 0.05, 8);
          p.vx = (dx / dist) * speed;
          p.vy = (dy / dist) * speed;
        } else {
          // Add slight random movement when close to target
          p.vx = (Math.random() - 0.5) * 2;
          p.vy = (Math.random() - 0.5) * 2;
        }

        p.x += p.vx;
        p.y += p.vy;

        // Decay life
        p.life -= 0.01;

        // Draw particle
        const alpha = Math.min(p.life / p.maxLife, 1) * 0.8;
        const size = p.size * (0.5 + p.life / p.maxLife * 0.5);

        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
        ctx.fillStyle = p.color.replace(')', `, ${alpha})`).replace('hsl', 'hsla');
        ctx.fill();

        // Add glow
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        return p.life > 0;
      });

      // Update and draw particle system particles
      particlesRef.current?.update();
      particlesRef.current?.draw(ctx);

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isRunning, particlesRef]);

  const totalParticles = (particlesRef.current?.getParticleCount() ?? 0) + shapeParticlesRef.current.length;

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none">
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
        style={{ width: '100%', height: '100%' }}
      />

      <div className="absolute top-4 right-4 bg-black/30 backdrop-blur-sm rounded-lg px-3 py-1.5">
        <p className="text-gray-300 text-xs font-mono">
          {fps} FPS | {totalParticles} particles | {trailPointsRef.current.length} trail
        </p>
      </div>
    </div>
  );
}
