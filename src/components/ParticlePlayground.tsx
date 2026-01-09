'use client';

import { useEffect, useRef, useCallback, useState, useMemo } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  hue: number;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
}

type EffectType = 'fireworks' | 'flow' | 'gravity' | 'swirl' | 'explosion' | 'rain' | 'snow' | 'nebula' | 'matrix' | 'bubbles';

const EFFECTS: { id: EffectType; name: string; description: string }[] = [
  { id: 'fireworks', name: 'Fireworks', description: 'Exploding colorful shells' },
  { id: 'flow', name: 'Flow Field', description: 'Particles following a flow field' },
  { id: 'gravity', name: 'Gravity Well', description: 'Particles attracted to mouse' },
  { id: 'swirl', name: 'Swirl', description: 'Spiraling vortex patterns' },
  { id: 'explosion', name: 'Explosion', description: 'Burst of particles from center' },
  { id: 'rain', name: 'Digital Rain', description: 'Matrix-style falling code' },
  { id: 'snow', name: 'Snow', description: 'Gentle falling snowflakes' },
  { id: 'nebula', name: 'Nebula', description: 'Cosmic cloud formations' },
  { id: 'matrix', name: 'Matrix', description: 'Green code rain effect' },
  { id: 'bubbles', name: 'Bubbles', description: 'Rising soap bubbles' },
];

const COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
  '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
];

export default function ParticlePlayground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const trailRef = useRef<TrailPoint[]>([]);
  const animationRef = useRef<number>(0);
  const mouseRef = useRef({ x: 0, y: 0, isDown: false });
  const timeRef = useRef(0);

  const [selectedEffect, setSelectedEffect] = useState<EffectType>('fireworks');
  const [particleCount, setParticleCount] = useState(150);
  const [speed, setSpeed] = useState(1);
  const [size, setSize] = useState(4);
  const [hueShift, setHueShift] = useState(0);
  const [trail, setTrail] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);

  const createParticle = useCallback((x: number, y: number, effect: EffectType): Particle => {
    const angle = Math.random() * Math.PI * 2;
    const speedMult = Math.random() * 2 + 1;
    const baseHue = (timeRef.current * 0.5 + hueShift) % 360;

    switch (effect) {
      case 'fireworks': {
        const vel = Math.random() * 8 + 4;
        return {
          x, y,
          vx: Math.cos(angle) * vel,
          vy: Math.sin(angle) * vel - Math.random() * 3,
          life: 1,
          maxLife: Math.random() * 60 + 40,
          size: Math.random() * 3 + 2,
          color: '',
          hue: Math.random() * 360,
        };
      }
      case 'flow': {
        return {
          x: Math.random() * (canvasRef.current?.width || 800),
          y: Math.random() * (canvasRef.current?.height || 600),
          vx: Math.cos(angle) * 2,
          vy: Math.sin(angle) * 2,
          life: 1,
          maxLife: 200,
          size: Math.random() * 2 + 1,
          color: '',
          hue: baseHue + Math.random() * 60,
        };
      }
      case 'gravity': {
        return {
          x: Math.random() * (canvasRef.current?.width || 800),
          y: Math.random() * (canvasRef.current?.height || 600),
          vx: (Math.random() - 0.5) * 2,
          vy: (Math.random() - 0.5) * 2,
          life: 1,
          maxLife: 300,
          size: Math.random() * size + 2,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          hue: baseHue,
        };
      }
      case 'swirl': {
        const dist = Math.random() * 200 + 50;
        return {
          x: (canvasRef.current?.width || 800) / 2,
          y: (canvasRef.current?.height || 600) / 2,
          vx: Math.cos(angle) * speedMult,
          vy: Math.sin(angle) * speedMult,
          life: 1,
          maxLife: 150,
          size: Math.random() * 3 + 1,
          color: '',
          hue: baseHue + Math.random() * 90,
        };
      }
      case 'explosion': {
        const vel = Math.random() * 15 + 8;
        return {
          x, y,
          vx: Math.cos(angle) * vel,
          vy: Math.sin(angle) * vel,
          life: 1,
          maxLife: Math.random() * 40 + 20,
          size: Math.random() * size * 2 + 3,
          color: '',
          hue: baseHue + Math.random() * 30,
        };
      }
      case 'rain': {
        return {
          x: Math.random() * (canvasRef.current?.width || 800),
          y: Math.random() * (canvasRef.current?.height || 600),
          vx: 0,
          vy: Math.random() * 8 + 6,
          life: 1,
          maxLife: 60,
          size: Math.random() * 2 + 1,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          hue: 0,
        };
      }
      case 'snow': {
        return {
          x: Math.random() * (canvasRef.current?.width || 800),
          y: Math.random() * (canvasRef.current?.height || 600),
          vx: (Math.random() - 0.5) * speed,
          vy: Math.random() * 2 + 1,
          life: 1,
          maxLife: 200,
          size: Math.random() * size + 2,
          color: '',
          hue: 0,
        };
      }
      case 'nebula': {
        return {
          x: Math.random() * (canvasRef.current?.width || 800),
          y: Math.random() * (canvasRef.current?.height || 600),
          vx: (Math.random() - 0.5) * 0.5,
          vy: (Math.random() - 0.5) * 0.5,
          life: 1,
          maxLife: 500,
          size: Math.random() * 20 + 10,
          color: '',
          hue: baseHue + Math.random() * 180,
        };
      }
      case 'matrix': {
        return {
          x: Math.random() * (canvasRef.current?.width || 800),
          y: Math.random() * (canvasRef.current?.height || 600) - (canvasRef.current?.height || 600),
          vx: 0,
          vy: Math.random() * 10 + 5,
          life: 1,
          maxLife: 80,
          size: Math.random() * 2 + 1,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          hue: 120,
        };
      }
      case 'bubbles': {
        return {
          x: Math.random() * (canvasRef.current?.width || 800),
          y: (canvasRef.current?.height || 600) + Math.random() * 100,
          vx: (Math.random() - 0.5) * speed,
          vy: -(Math.random() * 2 + 1),
          life: 1,
          maxLife: 200,
          size: Math.random() * size * 3 + 5,
          color: '',
          hue: 180 + Math.random() * 60,
        };
      }
      default:
        return {
          x, y,
          vx: Math.cos(angle) * 2,
          vy: Math.sin(angle) * 2,
          life: 1,
          maxLife: 100,
          size: 3,
          color: '',
          hue: 0,
        };
    }
  }, [size, hueShift]);

  const updateParticles = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;

    // Clear with trail effect
    if (trail) {
      ctx.fillStyle = 'rgba(10, 10, 20, 0.1)';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.fillStyle = 'rgb(10, 10, 20)';
      ctx.fillRect(0, 0, width, height);
    }

    // Add new particles based on effect
    if (selectedEffect === 'fireworks' && particlesRef.current.length < particleCount / 2) {
      const x = Math.random() * width;
      const y = height;
      for (let i = 0; i < 30; i++) {
        particlesRef.current.push(createParticle(x, y, 'fireworks'));
      }
    }

    if (selectedEffect === 'explosion' && particlesRef.current.length < particleCount) {
      for (let i = 0; i < 50; i++) {
        particlesRef.current.push(createParticle(centerX, centerY, 'explosion'));
      }
    }

    // Auto-add particles for continuous effects
    if (['flow', 'gravity', 'swirl', 'rain', 'snow', 'nebula', 'matrix', 'bubbles'].includes(selectedEffect)) {
      if (particlesRef.current.length < particleCount) {
        const p = createParticle(0, 0, selectedEffect);
        particlesRef.current.push(p);
      }
    }

    // Update and draw particles
    particlesRef.current = particlesRef.current.filter(p => {
      p.life -= 0.01;

      switch (selectedEffect) {
        case 'fireworks':
          p.vy += 0.1;
          p.vx *= 0.98;
          p.vy *= 0.98;
          break;
        case 'flow': {
          const noise = Math.sin(p.x * 0.01 + timeRef.current * 0.02) * Math.cos(p.y * 0.01);
          const angle = noise * Math.PI * 4;
          p.vx = Math.cos(angle) * speed * 2;
          p.vy = Math.sin(angle) * speed * 2;
          break;
        }
        case 'gravity': {
          const dx = mouseRef.current.x - p.x;
          const dy = mouseRef.current.y - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > 10) {
            const force = 500 / (dist * dist);
            p.vx += (dx / dist) * force * speed;
            p.vy += (dy / dist) * force * speed;
          }
          p.vx *= 0.98;
          p.vy *= 0.98;
          break;
        }
        case 'swirl': {
          const dx = p.x - centerX;
          const dy = p.y - centerY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const angle = Math.atan2(dy, dx);
          const newAngle = angle + 0.02 * speed;
          const targetDist = Math.min(dist, 300);
          p.vx = Math.cos(newAngle) * speed * 2 - (dx / dist) * 0.5;
          p.vy = Math.sin(newAngle) * speed * 2 - (dy / dist) * 0.5;
          break;
        }
        case 'explosion':
          p.vx *= 0.95;
          p.vy *= 0.95;
          p.vy += 0.2;
          break;
        case 'rain':
          p.vy += 0.1;
          break;
        case 'snow':
          p.vx += Math.sin(timeRef.current * 0.01 + p.y * 0.01) * 0.1;
          break;
        case 'nebula':
          p.vx += (Math.random() - 0.5) * 0.1;
          p.vy += (Math.random() - 0.5) * 0.1;
          break;
        case 'matrix':
          break;
        case 'bubbles':
          p.vx += Math.sin(timeRef.current * 0.02 + p.y * 0.01) * 0.05;
          break;
      }

      p.x += p.vx * speed;
      p.y += p.vy * speed;

      // Wrap around edges for continuous effects
      if (['flow', 'gravity', 'swirl', 'nebula'].includes(selectedEffect)) {
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;
      }

      // Reset particles that go off screen
      if (selectedEffect === 'rain' && p.y > height) {
        p.y = -10;
        p.x = Math.random() * width;
        p.vy = Math.random() * 8 + 6;
        p.life = 1;
      }
      if (selectedEffect === 'snow' && p.y > height) {
        p.y = -10;
        p.x = Math.random() * width;
        p.life = 1;
      }
      if (selectedEffect === 'matrix' && p.y > height) {
        p.y = -20;
        p.x = Math.random() * width;
        p.life = 1;
      }
      if (selectedEffect === 'bubbles' && p.y < -50) {
        p.y = height + 50;
        p.x = Math.random() * width;
        p.life = 1;
      }

      // Draw particle
      if (p.life > 0) {
        ctx.beginPath();
        const alpha = p.life;

        if (selectedEffect === 'matrix') {
          ctx.fillStyle = `rgba(0, ${Math.floor(200 + Math.random() * 55)}, 0, ${alpha})`;
          ctx.font = `${p.size * 8}px monospace`;
          const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
          ctx.fillText(chars[Math.floor(Math.random() * chars.length)], p.x, p.y);
        } else if (selectedEffect === 'nebula') {
          const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          gradient.addColorStop(0, `hsla(${p.hue}, 70%, 60%, ${alpha * 0.5})`);
          gradient.addColorStop(1, `hsla(${p.hue}, 70%, 60%, 0)`);
          ctx.fillStyle = gradient;
          ctx.arc(p.x, p.y, p.size * 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (selectedEffect === 'bubbles') {
          ctx.strokeStyle = `hsla(${p.hue}, 70%, 70%, ${alpha * 0.6})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `hsla(${p.hue}, 70%, 80%, ${alpha * 0.1})`;
          ctx.fill();
        } else {
          ctx.fillStyle = p.color || `hsla(${p.hue}, 80%, 60%, ${alpha})`;
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      return p.life > 0;
    });

    // Draw mouse trail
    if (mouseRef.current.isDown && trailRef.current.length > 0) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 2;
      ctx.moveTo(trailRef.current[0].x, trailRef.current[0].y);
      for (let i = 1; i < trailRef.current.length; i++) {
        ctx.lineTo(trailRef.current[i].x, trailRef.current[i].y);
      }
      ctx.stroke();
    }

    timeRef.current++;
  }, [selectedEffect, particleCount, speed, size, trail, createParticle]);

  const animate = useCallback(() => {
    if (!isPlaying) return;
    updateParticles();
    animationRef.current = requestAnimationFrame(animate);
  }, [updateParticles, isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resize();
    window.addEventListener('resize', resize);

    return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    if (isPlaying) {
      animate();
    }
    return () => cancelAnimationFrame(animationRef.current);
  }, [animate, isPlaying]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    mouseRef.current.isDown = true;
    mouseRef.current.x = e.clientX;
    mouseRef.current.y = e.clientY;
    trailRef.current = [];

    // Create explosion on click
    for (let i = 0; i < 30; i++) {
      particlesRef.current.push(createParticle(e.clientX, e.clientY, 'explosion'));
    }
  }, [createParticle]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    mouseRef.current.x = e.clientX;
    mouseRef.current.y = e.clientY;

    if (mouseRef.current.isDown) {
      trailRef.current.push({ x: e.clientX, y: e.clientY, life: 1 });
      if (trailRef.current.length > 20) {
        trailRef.current.shift();
      }
    }
  }, []);

  const handleMouseUp = useCallback(() => {
    mouseRef.current.isDown = false;
  }, []);

  const handleTouch = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    const touch = e.touches[0];
    mouseRef.current.x = touch.clientX;
    mouseRef.current.y = touch.clientY;

    if (e.type === 'touchstart') {
      mouseRef.current.isDown = true;
      for (let i = 0; i < 30; i++) {
        particlesRef.current.push(createParticle(touch.clientX, touch.clientY, 'explosion'));
      }
    } else if (e.type === 'touchend') {
      mouseRef.current.isDown = false;
    }
  }, [createParticle]);

  const resetParticles = useCallback(() => {
    particlesRef.current = [];
    trailRef.current = [];
  }, []);

  const currentEffect = useMemo(() => EFFECTS.find(e => e.id === selectedEffect), [selectedEffect]);

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'linear-gradient(135deg, #0a0a14 0%, #1a1a2e 50%, #0f0f1a 100%)',
      overflow: 'hidden',
    }}>
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouch}
        onTouchMove={handleTouch}
        onTouchEnd={handleTouch}
        style={{
          position: 'absolute',
          inset: 0,
          cursor: 'crosshair',
        }}
      />

      {/* Control Panel */}
      <div style={{
        position: 'absolute',
        top: 20,
        left: 20,
        background: 'rgba(20, 20, 35, 0.9)',
        backdropFilter: 'blur(10px)',
        borderRadius: 16,
        padding: 20,
        width: 280,
        maxHeight: 'calc(100vh - 40px)',
        overflowY: 'auto',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
      }}>
        <h1 style={{
          fontSize: 20,
          fontWeight: 600,
          color: '#fff',
          margin: '0 0 20px 0',
          letterSpacing: '-0.5px',
        }}>
          Particle Playground
        </h1>

        {/* Effect Selector */}
        <div style={{ marginBottom: 20 }}>
          <label style={{
            display: 'block',
            fontSize: 11,
            fontWeight: 600,
            color: 'rgba(255, 255, 255, 0.6)',
            marginBottom: 8,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}>
            Effect
          </label>
          <select
            value={selectedEffect}
            onChange={(e) => {
              setSelectedEffect(e.target.value as EffectType);
              resetParticles();
            }}
            style={{
              width: '100%',
              padding: '10px 12px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: 8,
              color: '#fff',
              fontSize: 14,
              cursor: 'pointer',
              outline: 'none',
              transition: 'all 0.2s',
            }}
          >
            {EFFECTS.map(effect => (
              <option key={effect.id} value={effect.id} style={{ background: '#1a1a2e' }}>
                {effect.name}
              </option>
            ))}
          </select>
          {currentEffect && (
            <p style={{
              fontSize: 12,
              color: 'rgba(255, 255, 255, 0.4)',
              margin: '6px 0 0 0',
            }}>
              {currentEffect.description}
            </p>
          )}
        </div>

        {/* Sliders */}
        <div style={{ marginBottom: 16 }}>
          <label style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11,
            fontWeight: 600,
            color: 'rgba(255, 255, 255, 0.6)',
            marginBottom: 8,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}>
            Particles <span style={{ color: 'rgba(255, 255, 255, 0.4)' }}>{particleCount}</span>
          </label>
          <input
            type="range"
            min="50"
            max="500"
            value={particleCount}
            onChange={(e) => setParticleCount(Number(e.target.value))}
            style={{
              width: '100%',
              height: 4,
              borderRadius: 2,
              appearance: 'none',
              background: 'rgba(255, 255, 255, 0.1)',
              cursor: 'pointer',
            }}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11,
            fontWeight: 600,
            color: 'rgba(255, 255, 255, 0.6)',
            marginBottom: 8,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}>
            Speed <span style={{ color: 'rgba(255, 255, 255, 0.4)' }}>{speed.toFixed(1)}x</span>
          </label>
          <input
            type="range"
            min="0.1"
            max="3"
            step="0.1"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            style={{
              width: '100%',
              height: 4,
              borderRadius: 2,
              appearance: 'none',
              background: 'rgba(255, 255, 255, 0.1)',
              cursor: 'pointer',
            }}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11,
            fontWeight: 600,
            color: 'rgba(255, 255, 255, 0.6)',
            marginBottom: 8,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}>
            Size <span style={{ color: 'rgba(255, 255, 255, 0.4)' }}>{size}px</span>
          </label>
          <input
            type="range"
            min="1"
            max="10"
            step="0.5"
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            style={{
              width: '100%',
              height: 4,
              borderRadius: 2,
              appearance: 'none',
              background: 'rgba(255, 255, 255, 0.1)',
              cursor: 'pointer',
            }}
          />
        </div>

        <div style={{ marginBottom: 20 }}>
          <label style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11,
            fontWeight: 600,
            color: 'rgba(255, 255, 255, 0.6)',
            marginBottom: 8,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}>
            Hue Shift <span style={{ color: 'rgba(255, 255, 255, 0.4)' }}>{hueShift}°</span>
          </label>
          <input
            type="range"
            min="0"
            max="360"
            value={hueShift}
            onChange={(e) => setHueShift(Number(e.target.value))}
            style={{
              width: '100%',
              height: 4,
              borderRadius: 2,
              appearance: 'none',
              background: 'linear-gradient(to right, #FF6B6B, #4ECDC4, #45B7D1, #96CEB4, #FFEAA7, #DDA0DD)',
              cursor: 'pointer',
            }}
          />
        </div>

        {/* Toggles */}
        <div style={{
          display: 'flex',
          gap: 12,
          marginBottom: 20,
        }}>
          <button
            onClick={() => setTrail(!trail)}
            style={{
              flex: 1,
              padding: '10px 12px',
              background: trail ? 'rgba(78, 205, 196, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${trail ? 'rgba(78, 205, 196, 0.4)' : 'rgba(255, 255, 255, 0.1)'}`,
              borderRadius: 8,
              color: trail ? '#4ECDC4' : 'rgba(255, 255, 255, 0.6)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            Trail
          </button>
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            style={{
              flex: 1,
              padding: '10px 12px',
              background: isPlaying ? 'rgba(255, 107, 107, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${isPlaying ? 'rgba(255, 107, 107, 0.4)' : 'rgba(255, 255, 255, 0.1)'}`,
              borderRadius: 8,
              color: isPlaying ? '#FF6B6B' : 'rgba(255, 255, 255, 0.6)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            {isPlaying ? 'Pause' : 'Play'}
          </button>
        </div>

        <button
          onClick={resetParticles}
          style={{
            width: '100%',
            padding: '12px 16px',
            background: 'linear-gradient(135deg, rgba(147, 112, 219, 0.2), rgba(72, 209, 204, 0.2))',
            border: '1px solid rgba(147, 112, 219, 0.3)',
            borderRadius: 8,
            color: '#fff',
            fontSize: 13,
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          Clear Particles
        </button>

        {/* Instructions */}
        <div style={{
          marginTop: 20,
          padding: 12,
          background: 'rgba(255, 255, 255, 0.02)',
          borderRadius: 8,
          border: '1px solid rgba(255, 255, 255, 0.05)',
        }}>
          <p style={{
            fontSize: 11,
            color: 'rgba(255, 255, 255, 0.4)',
            margin: 0,
            lineHeight: 1.6,
          }}>
            <strong style={{ color: 'rgba(255, 255, 255, 0.6)' }}>Click</strong> anywhere to create an explosion<br />
            <strong style={{ color: 'rgba(255, 255, 255, 0.6)' }}>Move mouse</strong> to interact with gravity effect<br />
            <strong style={{ color: 'rgba(255, 255, 255, 0.6)' }}>Touch</strong> supported on mobile devices
          </p>
        </div>
      </div>

      {/* Stats */}
      <div style={{
        position: 'absolute',
        bottom: 20,
        right: 20,
        background: 'rgba(20, 20, 35, 0.8)',
        backdropFilter: 'blur(10px)',
        borderRadius: 8,
        padding: '10px 14px',
        border: '1px solid rgba(255, 255, 255, 0.1)',
      }}>
        <span style={{
          fontSize: 12,
          color: 'rgba(255, 255, 255, 0.5)',
          fontFamily: 'monospace',
        }}>
          {particlesRef.current.length} particles
        </span>
      </div>
    </div>
  );
}