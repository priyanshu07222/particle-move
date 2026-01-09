import { Point, ParticleType, GestureType } from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  type: ParticleType;
  color: string;
  rotation: number;
  rotationSpeed: number;
  hue: number;
  glow: number;
}

interface Emitter {
  x: number;
  y: number;
  type: ParticleType;
  rate: number;
  burst: boolean;
  count: number;
  color?: string;
  lastEmit?: number;
}

class ParticleSystem {
  private particles: Particle[] = [];
  private emitters: Map<string, Emitter> = new Map();
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private width: number = 0;
  private height: number = 0;
  private lastTime: number = 0;
  private fps: number = 60;
  private isRunning: boolean = false;
  private animationId: number | null = null;

  particleColors: Record<ParticleType, string[]> = {
    spark: ['#FFD700', '#FFA500', '#FF6347', '#FFFFFF'],
    fire: ['#FF4500', '#FF6347', '#FFA500', '#FFD700'],
    smoke: ['#808080', '#A9A9A9', '#696969', '#778899'],
    star: ['#FFD700', '#FFFF00', '#FFFFFF', '#FFA500'],
    heart: ['#FF69B4', '#FF1493', '#FFB6C1', '#DB7093'],
    circle: ['#00CED1', '#00FF7F', '#FF69B4', '#FFD700'],
    spiral: ['#9400D3', '#FF00FF', '#00BFFF', '#7FFF00'],
    explosion: ['#FF0000', '#FFA500', '#FFFF00', '#FFFFFF'],
    trail: ['#4169E1', '#00BFFF', '#87CEEB', '#1E90FF'],
    confetti: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD'],
    magic: ['#9932CC', '#8A2BE2', '#9370DB', '#BA55D3'],
    bubble: ['#E0FFFF', '#87CEEB', '#B0E0E6', '#ADD8E6'],
  };

  initialize(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    if (!this.canvas) return;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    if (this.ctx) {
      this.ctx.scale(dpr, dpr);
    }
  }

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.animate();
  }

  stop(): void {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  clear(): void {
    this.particles = [];
  }

  private animate(): void {
    if (!this.isRunning) return;

    const currentTime = performance.now();
    const deltaTime = (currentTime - this.lastTime) / 1000;
    this.lastTime = currentTime;
    this.fps = Math.round(1 / deltaTime);

    this.update(deltaTime, currentTime);
    this.render();

    this.animationId = requestAnimationFrame(() => this.animate());
  }

  update(deltaTime?: number, currentTime?: number): void {
    if (!deltaTime || !currentTime) {
      currentTime = performance.now();
      deltaTime = (currentTime - this.lastTime) / 1000;
      this.lastTime = currentTime;
      this.fps = Math.round(1 / deltaTime);
    }

    this.emitters.forEach((emitter, id) => {
      if (emitter.burst) {
        this.createBurst(emitter);
        emitter.burst = false;
      } else {
        const interval = 1 / emitter.rate;
        if (!emitter.lastEmit || currentTime - emitter.lastEmit > interval * 1000) {
          this.emitParticle(emitter);
          emitter.lastEmit = currentTime;
        }
      }
    });

    this.particles = this.particles.filter(p => {
      p.x += p.vx * deltaTime * 60;
      p.y += p.vy * deltaTime * 60;
      p.vy += 0.1 * deltaTime * 60;
      p.rotation += p.rotationSpeed * deltaTime * 60;
      p.life -= deltaTime;

      if (p.type === 'bubble') {
        p.vy -= 0.05 * deltaTime * 60;
        p.x += Math.sin(p.life * 5) * 0.5 * deltaTime * 60;
      }

      if (p.type === 'spiral') {
        const angle = Math.atan2(p.vy, p.vx) + 0.1;
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
      }

      return p.life > 0;
    });
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.clearRect(0, 0, this.width, this.height);

    this.particles.forEach(p => {
      const alpha = Math.min(p.life / 0.3, 1) * (1 - p.life / p.maxLife);
      const scale = 1 + (1 - p.life / p.maxLife) * 0.5;

      ctx.save();
      ctx.translate(p.x * this.width, p.y * this.height);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = alpha;

      if (p.glow > 0) {
        ctx.shadowBlur = p.glow;
        ctx.shadowColor = p.color;
      }

      ctx.fillStyle = p.color;
      ctx.beginPath();

      switch (p.type) {
        case 'spark':
        case 'star':
          this.drawStar(ctx, 0, 0, p.size * scale, p.size * scale / 2, 4);
          break;
        case 'heart':
          this.drawHeart(ctx, 0, 0, p.size * scale);
          break;
        case 'circle':
        case 'bubble':
          ctx.arc(0, 0, p.size * scale, 0, Math.PI * 2);
          break;
        case 'spiral':
          this.drawSpiral(ctx, 0, 0, p.size * scale, 3);
          break;
        case 'fire':
        case 'smoke':
        case 'explosion':
        case 'magic':
          ctx.arc(0, 0, p.size * scale * (1 + (1 - p.life / p.maxLife)), 0, Math.PI * 2);
          break;
        case 'trail':
          ctx.ellipse(0, 0, p.size * scale * 2, p.size * scale, 0, 0, Math.PI * 2);
          break;
        case 'confetti':
          ctx.fillRect(-p.size * scale / 2, -p.size * scale / 4, p.size * scale, p.size * scale / 2);
          break;
        default:
          ctx.arc(0, 0, p.size * scale, 0, Math.PI * 2);
      }

      ctx.fill();
      ctx.restore();
    });
  }

  setBounds(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  addBurst(burst: Particle[]): void {
    this.particles.push(...burst);
  }

  private updateParticles(deltaTime: number, currentTime: number): void {
    this.emitters.forEach((emitter, id) => {
      if (emitter.burst) {
        this.createBurst(emitter);
        emitter.burst = false;
      } else {
        const interval = 1 / emitter.rate;
        if (!emitter.lastEmit || currentTime - emitter.lastEmit > interval * 1000) {
          this.emitParticle(emitter);
          emitter.lastEmit = currentTime;
        }
      }
    });

    this.particles = this.particles.filter(p => {
      p.x += p.vx * deltaTime * 60;
      p.y += p.vy * deltaTime * 60;
      p.vy += 0.1 * deltaTime * 60;
      p.rotation += p.rotationSpeed * deltaTime * 60;
      p.life -= deltaTime;

      if (p.type === 'bubble') {
        p.vy -= 0.05 * deltaTime * 60;
        p.x += Math.sin(p.life * 5) * 0.5 * deltaTime * 60;
      }

      if (p.type === 'spiral') {
        const angle = Math.atan2(p.vy, p.vx) + 0.1;
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
      }

      return p.life > 0;
    });
  }

  private render(): void {
    if (!this.ctx) return;

    this.ctx.clearRect(0, 0, this.width, this.height);

    this.particles.forEach(p => {
      const alpha = Math.min(p.life / 0.3, 1) * (1 - p.life / p.maxLife);
      const scale = 1 + (1 - p.life / p.maxLife) * 0.5;

      this.ctx!.save();
      this.ctx!.translate(p.x * this.width, p.y * this.height);
      this.ctx!.rotate(p.rotation);
      this.ctx!.globalAlpha = alpha;

      if (p.glow > 0) {
        this.ctx!.shadowBlur = p.glow;
        this.ctx!.shadowColor = p.color;
      }

      this.ctx!.fillStyle = p.color;
      this.ctx!.beginPath();

      switch (p.type) {
        case 'spark':
        case 'star':
          this.drawStar(this.ctx!, 0, 0, p.size * scale, p.size * scale / 2, 4);
          break;
        case 'heart':
          this.drawHeart(this.ctx!, 0, 0, p.size * scale);
          break;
        case 'circle':
        case 'bubble':
          this.ctx!.arc(0, 0, p.size * scale, 0, Math.PI * 2);
          break;
        case 'spiral':
          this.drawSpiral(this.ctx!, 0, 0, p.size * scale, 3);
          break;
        case 'fire':
        case 'smoke':
        case 'explosion':
        case 'trail':
        case 'magic':
          this.ctx!.arc(0, 0, p.size * scale * (1 + (1 - p.life / p.maxLife)), 0, Math.PI * 2);
          break;
        case 'confetti':
          this.ctx!.fillRect(-p.size * scale / 2, -p.size * scale / 4, p.size * scale, p.size * scale / 2);
          break;
        default:
          this.ctx!.arc(0, 0, p.size * scale, 0, Math.PI * 2);
      }

      this.ctx!.fill();
      this.ctx!.restore();
    });
  }

  private drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerRadius: number, innerRadius: number, points: number): void {
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < points * 2; i++) {
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = (Math.PI / points) * i - Math.PI / 2;
      ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    }
    ctx.closePath();
  }

  private drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
    const s = size;
    ctx.moveTo(cx, cy + s * 0.3);
    ctx.bezierCurveTo(cx - s * 0.5, cy - s * 0.3, cx - s, cy + s * 0.3, cx, cy + s);
    ctx.bezierCurveTo(cx + s, cy + s * 0.3, cx + s * 0.5, cy - s * 0.3, cx, cy + s * 0.3);
  }

  private drawSpiral(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, turns: number): void {
    ctx.moveTo(cx, cy);
    for (let i = 0; i < turns * 20; i++) {
      const t = (i / (turns * 20)) * Math.PI * 2 * turns;
      const r = (size / (turns * 20)) * i;
      ctx.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r);
    }
  }

  private emitParticle(emitter: Emitter): void {
    const colors = this.particleColors[emitter.type];
    const color = emitter.color || colors[Math.floor(Math.random() * colors.length)];

    const angle = Math.random() * Math.PI * 2;
    const speed = 0.002 + Math.random() * 0.003;

    const baseSize = this.getBaseSize(emitter.type);

    this.particles.push({
      x: emitter.x + (Math.random() - 0.5) * 0.05,
      y: emitter.y + (Math.random() - 0.5) * 0.05,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.001,
      life: 0.5 + Math.random() * 1.5,
      maxLife: 1 + Math.random() * 1.5,
      size: baseSize * (0.5 + Math.random() * 0.5),
      type: emitter.type,
      color,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 2,
      hue: Math.random() * 360,
      glow: this.getGlow(emitter.type),
    });
  }

  private createBurst(emitter: Emitter): void {
    for (let i = 0; i < emitter.count; i++) {
      const colors = this.particleColors[emitter.type];
      const color = emitter.color || colors[Math.floor(Math.random() * colors.length)];

      const angle = (Math.PI * 2 / emitter.count) * i + Math.random() * 0.5;
      const speed = 0.004 + Math.random() * 0.006;

      const baseSize = this.getBaseSize(emitter.type);

      this.particles.push({
        x: emitter.x,
        y: emitter.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.8 + Math.random() * 1.2,
        maxLife: 1.5 + Math.random() * 1,
        size: baseSize * (0.8 + Math.random() * 0.6),
        type: emitter.type,
        color,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 3,
        hue: Math.random() * 360,
        glow: this.getGlow(emitter.type),
      });
    }
  }

  private getBaseSize(type: ParticleType): number {
    const sizes: Record<ParticleType, number> = {
      spark: 0.008,
      fire: 0.015,
      smoke: 0.025,
      star: 0.012,
      heart: 0.015,
      circle: 0.01,
      spiral: 0.008,
      explosion: 0.02,
      trail: 0.008,
      confetti: 0.012,
      magic: 0.01,
      bubble: 0.015,
    };
    return sizes[type] || 0.01;
  }

  private getGlow(type: ParticleType): number {
    const glowTypes: ParticleType[] = ['spark', 'star', 'magic', 'trail', 'bubble'];
    return glowTypes.includes(type) ? 15 : 0;
  }

  addEmitter(id: string, emitter: Emitter): void {
    this.emitters.set(id, emitter);
  }

  removeEmitter(id: string): void {
    this.emitters.delete(id);
  }

  triggerGesture(gesture: GestureType, position: Point): void {
    const x = position.x;
    const y = position.y;

    switch (gesture) {
      case 'open_palm':
        this.addEmitter('open_palm', {
          x, y, type: 'magic', rate: 15, burst: false, count: 0,
        });
        setTimeout(() => this.removeEmitter('open_palm'), 2000);
        break;

      case 'pinch':
        this.addEmitter('pinch', {
          x, y, type: 'spark', rate: 0, burst: true, count: 20,
        });
        break;

      case 'fist':
        this.addEmitter('fist', {
          x, y, type: 'fire', rate: 20, burst: false, count: 0,
        });
        break;

      case 'point':
        this.addEmitter('point', {
          x, y, type: 'trail', rate: 25, burst: false, count: 0,
        });
        break;

      case 'peace':
        this.addEmitter('peace', {
          x, y, type: 'star', rate: 0, burst: true, count: 15,
        });
        break;

      case 'thumbs_up':
        this.addEmitter('thumbs_up', {
          x, y, type: 'heart', rate: 0, burst: true, count: 10,
        });
        break;

      case 'wave':
        this.addEmitter('wave', {
          x, y, type: 'spiral', rate: 30, burst: false, count: 0,
        });
        setTimeout(() => this.removeEmitter('wave'), 1500);
        break;

      case 'swipe_left':
      case 'swipe_right':
      case 'swipe_up':
      case 'swipe_down':
        this.addEmitter('swipe', {
          x, y, type: 'explosion', rate: 0, burst: true, count: 30,
        });
        break;

      case 'grab':
        this.addEmitter('grab', {
          x, y, type: 'bubble', rate: 10, burst: false, count: 0,
        });
        break;

      case 'release':
        this.addEmitter('release', {
          x, y, type: 'confetti', rate: 0, burst: true, count: 25,
        });
        break;
    }
  }

  getParticleCount(): number {
    return this.particles.length;
  }

  getFPS(): number {
    return this.fps;
  }
}

const globalParticleSystem = new ParticleSystem();

export function useParticleSystem(): ParticleSystem {
  return globalParticleSystem;
}

export function createParticleBurst(
  x: number,
  y: number,
  count: number,
  colors: string[],
  gestureType?: string
): Particle[] {
  const burst: Particle[] = [];
  const width = globalParticleSystem['width'] || 1;
  const height = globalParticleSystem['height'] || 1;

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
    const speed = 0.004 + Math.random() * 0.008;
    const color = colors[Math.floor(Math.random() * colors.length)];

    // Normalize coordinates if they're in pixel space
    const normalizedX = x > 1 ? x / width : x;
    const normalizedY = y > 1 ? y / height : y;

    burst.push({
      x: normalizedX,
      y: normalizedY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1.0 + Math.random() * 1.5,
      maxLife: 2.0 + Math.random() * 1,
      size: 0.015 * (0.8 + Math.random() * 0.8),
      type: (gestureType as ParticleType) || 'spark',
      color,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 3,
      hue: Math.random() * 360,
      glow: 20,
    });
  }

  return burst;
}

export function createTrailParticle(
  x: number,
  y: number,
  hue: number
): Particle {
  const width = globalParticleSystem['width'] || 1;
  const height = globalParticleSystem['height'] || 1;

  // Normalize coordinates if they're in pixel space
  const normalizedX = x > 1 ? x / width : x;
  const normalizedY = y > 1 ? y / height : y;

  const angle = Math.random() * Math.PI * 2;
  const speed = 0.001 + Math.random() * 0.002;

  return {
    x: normalizedX + (Math.random() - 0.5) * 0.02,
    y: normalizedY + (Math.random() - 0.5) * 0.02,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed - 0.001,
    life: 0.5 + Math.random() * 1.0,
    maxLife: 1.5,
    size: 0.008 * (0.5 + Math.random() * 0.5),
    type: 'magic',
    color: `hsl(${hue}, 80%, 60%)`,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 2,
    hue,
    glow: 15,
  };
}

export function createContinuousFlow(
  x: number,
  y: number,
  rate: number,
  colors: string[],
  gestureType?: string
): Particle[] {
  const flow: Particle[] = [];
  const count = Math.floor(rate * 0.5);

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.002 + Math.random() * 0.003;
    const color = colors[Math.floor(Math.random() * colors.length)];

    flow.push({
      x: (x / globalParticleSystem['width'] || x) + (Math.random() - 0.5) * 0.05,
      y: (y / globalParticleSystem['height'] || y) + (Math.random() - 0.5) * 0.05,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.001,
      life: 0.5 + Math.random() * 1.5,
      maxLife: 1 + Math.random() * 1.5,
      size: 0.01 * (0.5 + Math.random() * 0.5),
      type: (gestureType as ParticleType) || 'magic',
      color,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 2,
      hue: Math.random() * 360,
      glow: 15,
    });
  }

  return flow;
}

export { ParticleSystem, type Particle, type Emitter };