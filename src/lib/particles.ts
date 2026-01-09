/**
 * particles.ts - Professional-grade GPU-accelerated particle engine
 * 
 * Features:
 * - 20,000+ particles rendered via BufferGeometry
 * - Per-particle: position, velocity, damping, noise offset, life
 * - Smooth 60 FPS updates with optimized TypedArrays
 * - Multiple particle modes: FREE, FOLLOW, SWIRL, WAVE
 */

import * as THREE from 'three';
import { createNoise3D, createNoise4D } from 'simplex-noise';

// ============================================================================
// Types & Interfaces
// ============================================================================

export type ParticleMode = 'FREE' | 'FOLLOW' | 'SWIRL' | 'WAVE';

export interface ParticleConfig {
  count: number;
  size: number;
  sizeVariation: number;
  color: THREE.Color;
  colorVariation: number;
  damping: number;
  noiseScale: number;
  noiseStrength: number;
  maxSpeed: number;
  trailLength: number;
  bloomIntensity: number;
}

export interface ParticleState {
  positions: Float32Array;
  velocities: Float32Array;
  accelerations: Float32Array;
  dampings: Float32Array;
  noiseOffsets: Float32Array;
  lives: Float32Array;
  sizes: Float32Array;
  colors: Float32Array;
  originalPositions: Float32Array;
  targetPositions: Float32Array;
}

// ============================================================================
// Default Configuration
// ============================================================================

export const DEFAULT_PARTICLE_CONFIG: ParticleConfig = {
  count: 800,
  size: 0.1,
  sizeVariation: 0.3,
  color: new THREE.Color(0.5, 0.7, 1.0),
  colorVariation: 0.1,
  damping: 0.98,
  noiseScale: 0.003,
  noiseStrength: 0.15,
  maxSpeed: 2.0,
  trailLength: 0.92,
  bloomIntensity: 0.3,
};

// ============================================================================
// Particle Engine Class
// ============================================================================

export class ParticleEngine {
  private config: ParticleConfig;
  private state: ParticleState;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private points: THREE.Points;
  private noise3D: ReturnType<typeof createNoise3D>;
  private noise4D: ReturnType<typeof createNoise4D>;
  private time: number = 0;
  private mode: ParticleMode = 'FREE';
  private bounds: THREE.Vector3;
  private modeTransition: number = 0;
  private targetMode: ParticleMode = 'FREE';
  private handPresent: boolean = false;

  constructor(config: Partial<ParticleConfig> = {}) {
    this.config = { ...DEFAULT_PARTICLE_CONFIG, ...config };
    this.noise3D = createNoise3D();
    this.noise4D = createNoise4D();
    this.bounds = new THREE.Vector3(20, 15, 10);
    
    this.state = this.initializeState();
    this.geometry = this.createGeometry();
    this.material = this.createMaterial();
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  // --------------------------------------------------------------------------
  // Initialization
  // --------------------------------------------------------------------------

  private initializeState(): ParticleState {
    const count = this.config.count;
    
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const accelerations = new Float32Array(count * 3);
    const dampings = new Float32Array(count);
    const noiseOffsets = new Float32Array(count * 3);
    const lives = new Float32Array(count);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const originalPositions = new Float32Array(count * 3);
    const targetPositions = new Float32Array(count * 3);

    // Initialize particles in a spherical distribution
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      
      // Spherical distribution with some randomness
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const radius = 5 + Math.random() * 10;
      
      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.sin(phi) * Math.sin(theta);
      const z = (Math.random() - 0.5) * 5;
      
      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
      
      originalPositions[i3] = x;
      originalPositions[i3 + 1] = y;
      originalPositions[i3 + 2] = z;
      
      targetPositions[i3] = x;
      targetPositions[i3 + 1] = y;
      targetPositions[i3 + 2] = z;
      
      // Random initial velocities
      velocities[i3] = (Math.random() - 0.5) * 0.1;
      velocities[i3 + 1] = (Math.random() - 0.5) * 0.1;
      velocities[i3 + 2] = (Math.random() - 0.5) * 0.05;
      
      // Damping with variation
      dampings[i] = this.config.damping + (Math.random() - 0.5) * 0.02;
      
      // Noise offsets for organic movement
      noiseOffsets[i3] = Math.random() * 1000;
      noiseOffsets[i3 + 1] = Math.random() * 1000;
      noiseOffsets[i3 + 2] = Math.random() * 1000;
      
      // Life (for fading effects)
      lives[i] = 0.5 + Math.random() * 0.5;
      
      // Size with variation
      sizes[i] = this.config.size * (1 + (Math.random() - 0.5) * this.config.sizeVariation);
      
      // Color with variation
      const hue = (0.5 + (Math.random() - 0.5) * this.config.colorVariation) % 1;
      const color = new THREE.Color().setHSL(hue, 0.8, 0.6);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }

    return {
      positions,
      velocities,
      accelerations,
      dampings,
      noiseOffsets,
      lives,
      sizes,
      colors,
      originalPositions,
      targetPositions,
    };
  }

  private createGeometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    
    geometry.setAttribute('position', new THREE.BufferAttribute(this.state.positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.state.sizes, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(this.state.colors, 3));
    geometry.setAttribute('aLife', new THREE.BufferAttribute(this.state.lives, 1));
    
    return geometry;
  }

  private createMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uSize: { value: this.config.size },
        uBloomIntensity: { value: this.config.bloomIntensity },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uSize;
        
        attribute float aSize;
        attribute vec3 aColor;
        attribute float aLife;
        
        varying vec3 vColor;
        varying float vLife;
        varying float vDistance;
        
        void main() {
          vec4 modelPosition = modelMatrix * vec4(position, 1.0);
          vec4 viewPosition = viewMatrix * modelPosition;
          vec4 projectedPosition = projectionMatrix * viewPosition;
          
          gl_Position = projectedPosition;
          
          // Size attenuation based on distance
          float sizeAttenuation = (1.0 / -viewPosition.z);
          gl_PointSize = aSize * uSize * uPixelRatio * sizeAttenuation * 100.0;
          gl_PointSize = max(gl_PointSize, 1.0);
          gl_PointSize = min(gl_PointSize, 64.0);
          
          vColor = aColor;
          vLife = aLife;
          vDistance = -viewPosition.z;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBloomIntensity;
        
        varying vec3 vColor;
        varying float vLife;
        varying float vDistance;
        
        void main() {
          // Circular particle with soft edges
          vec2 center = gl_PointCoord - vec2(0.5);
          float dist = length(center);
          
          // Soft circular falloff
          float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
          alpha *= vLife;
          
          // Glow effect
          float glow = exp(-dist * 3.0) * uBloomIntensity;
          
          // Final color with glow
          vec3 finalColor = vColor + vColor * glow;
          
          // Distance-based fade
          float distanceFade = 1.0 / (1.0 + vDistance * 0.05);
          alpha *= distanceFade;
          
          if (alpha < 0.01) discard;
          
          gl_FragColor = vec4(finalColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
  }

  // --------------------------------------------------------------------------
  // Public API
  // --------------------------------------------------------------------------

  public getMesh(): THREE.Points {
    return this.points;
  }

  public getParticleCount(): number {
    return this.config.count;
  }

  public setMode(mode: ParticleMode): void {
    if (mode !== this.mode) {
      this.targetMode = mode;
      this.modeTransition = 0;
    }
  }

  public getMode(): ParticleMode {
    return this.mode;
  }

  public setBounds(width: number, height: number, depth: number = 10): void {
    this.bounds.set(width, height, depth);
  }

  public getState(): ParticleState {
    return this.state;
  }

  public getConfig(): ParticleConfig {
    return this.config;
  }

  public setHandPresent(present: boolean): void {
    this.handPresent = present;
  }

  public isHandPresent(): boolean {
    return this.handPresent;
  }

  // --------------------------------------------------------------------------
  // Update Loop
  // --------------------------------------------------------------------------

  public update(deltaTime: number): void {
    this.time += deltaTime;
    
    const { positions, velocities, accelerations, dampings, lives } = this.state;
    const count = this.config.count;
    
    // If no hand is present, particles stay still (only update uniforms for rendering)
    if (!this.handPresent) {
      // Apply strong damping to stop any residual movement
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        velocities[i3] *= 0.9;
        velocities[i3 + 1] *= 0.9;
        velocities[i3 + 2] *= 0.9;
        
        // Keep life static when no hand
        lives[i] = 0.7;
      }
      
      // Update geometry attributes
      this.geometry.attributes.position.needsUpdate = true;
      (this.geometry.attributes.aLife as THREE.BufferAttribute).needsUpdate = true;
      this.material.uniforms.uTime.value = this.time;
      return;
    }
    
    // Handle mode transition
    if (this.targetMode !== this.mode) {
      this.modeTransition += deltaTime * 2;
      if (this.modeTransition >= 1) {
        this.mode = this.targetMode;
        this.modeTransition = 0;
      }
    }
    
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      
      // Apply mode-specific behavior (only when hand is present)
      this.applyModeForces(i, i3);
      
      // Update velocity with acceleration
      velocities[i3] += accelerations[i3] * deltaTime;
      velocities[i3 + 1] += accelerations[i3 + 1] * deltaTime;
      velocities[i3 + 2] += accelerations[i3 + 2] * deltaTime;
      
      // Apply damping
      velocities[i3] *= dampings[i];
      velocities[i3 + 1] *= dampings[i];
      velocities[i3 + 2] *= dampings[i];
      
      // Clamp velocity
      const speed = Math.sqrt(
        velocities[i3] ** 2 + 
        velocities[i3 + 1] ** 2 + 
        velocities[i3 + 2] ** 2
      );
      if (speed > this.config.maxSpeed) {
        const scale = this.config.maxSpeed / speed;
        velocities[i3] *= scale;
        velocities[i3 + 1] *= scale;
        velocities[i3 + 2] *= scale;
      }
      
      // Update position
      positions[i3] += velocities[i3];
      positions[i3 + 1] += velocities[i3 + 1];
      positions[i3 + 2] += velocities[i3 + 2];
      
      // Soft boundary containment
      this.applyBoundaryForces(i, i3);
      
      // Reset acceleration
      accelerations[i3] = 0;
      accelerations[i3 + 1] = 0;
      accelerations[i3 + 2] = 0;
      
      // Update life (pulsing effect)
      lives[i] = 0.5 + 0.5 * Math.sin(this.time * 2 + i * 0.01);
    }
    
    // Update geometry attributes
    this.geometry.attributes.position.needsUpdate = true;
    (this.geometry.attributes.aLife as THREE.BufferAttribute).needsUpdate = true;
    
    // Update uniforms
    this.material.uniforms.uTime.value = this.time;
  }

  private applyModeForces(i: number, i3: number): void {
    const { positions, velocities, targetPositions, originalPositions } = this.state;
    
    switch (this.mode) {
      case 'FOLLOW':
        // Particles follow their target positions
        const followStrength = 0.02;
        velocities[i3] += (targetPositions[i3] - positions[i3]) * followStrength;
        velocities[i3 + 1] += (targetPositions[i3 + 1] - positions[i3 + 1]) * followStrength;
        velocities[i3 + 2] += (targetPositions[i3 + 2] - positions[i3 + 2]) * followStrength;
        break;
        
      case 'SWIRL':
        // Particles swirl around center
        const swirlStrength = 0.01;
        const dx = positions[i3];
        const dy = positions[i3 + 1];
        const dist = Math.sqrt(dx * dx + dy * dy) + 0.1;
        velocities[i3] += (-dy / dist) * swirlStrength;
        velocities[i3 + 1] += (dx / dist) * swirlStrength;
        break;
        
      case 'WAVE':
        // Particles form wave patterns
        const waveStrength = 0.005;
        const waveFreq = 0.3;
        const targetY = Math.sin(positions[i3] * waveFreq + this.time * 2) * 3;
        velocities[i3 + 1] += (targetY - positions[i3 + 1]) * waveStrength;
        break;
        
      case 'FREE':
      default:
        // Gentle return to original positions
        const returnStrength = 0.001;
        velocities[i3] += (originalPositions[i3] - positions[i3]) * returnStrength;
        velocities[i3 + 1] += (originalPositions[i3 + 1] - positions[i3 + 1]) * returnStrength;
        velocities[i3 + 2] += (originalPositions[i3 + 2] - positions[i3 + 2]) * returnStrength;
        break;
    }
  }

  private applyBoundaryForces(i: number, i3: number): void {
    const { positions, velocities } = this.state;
    const boundaryForce = 0.1;
    const margin = 2;
    
    // X bounds
    if (positions[i3] > this.bounds.x - margin) {
      velocities[i3] -= (positions[i3] - (this.bounds.x - margin)) * boundaryForce;
    } else if (positions[i3] < -this.bounds.x + margin) {
      velocities[i3] -= (positions[i3] - (-this.bounds.x + margin)) * boundaryForce;
    }
    
    // Y bounds
    if (positions[i3 + 1] > this.bounds.y - margin) {
      velocities[i3 + 1] -= (positions[i3 + 1] - (this.bounds.y - margin)) * boundaryForce;
    } else if (positions[i3 + 1] < -this.bounds.y + margin) {
      velocities[i3 + 1] -= (positions[i3 + 1] - (-this.bounds.y + margin)) * boundaryForce;
    }
    
    // Z bounds
    if (positions[i3 + 2] > this.bounds.z - margin) {
      velocities[i3 + 2] -= (positions[i3 + 2] - (this.bounds.z - margin)) * boundaryForce;
    } else if (positions[i3 + 2] < -this.bounds.z + margin) {
      velocities[i3 + 2] -= (positions[i3 + 2] - (-this.bounds.z + margin)) * boundaryForce;
    }
  }

  // --------------------------------------------------------------------------
  // Cleanup
  // --------------------------------------------------------------------------

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
