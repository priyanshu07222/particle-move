/**
 * forces.ts - Hand → Physics Mapping System
 * 
 * Transforms hand tracking data into dynamic force fields that affect particles.
 * 
 * Features:
 * - Palm position → particle attractor
 * - Palm velocity → force strength
 * - Finger spread → force radius
 * - Motion analysis: speed, direction, acceleration
 * - Force types: attract, repel, vortex, turbulence, wave
 */

import * as THREE from 'three';
import { Point } from './types';
import { ParticleState, ParticleMode } from './particles';

// ============================================================================
// Types & Interfaces
// ============================================================================

export type ForceType = 'ATTRACT' | 'REPEL' | 'VORTEX' | 'TURBULENCE' | 'WAVE' | 'SCULPT';

export interface HandData {
  landmarks: Point[];
  handedness: 'Left' | 'Right';
  timestamp: number;
}

export interface HandPhysics {
  palmPosition: THREE.Vector3;
  palmVelocity: THREE.Vector3;
  palmAcceleration: THREE.Vector3;
  palmSpeed: number;
  direction: THREE.Vector3;
  fingerSpread: number;
  wristRotation: number;
  isPresent: boolean;
  forceRadius: number;
  forceStrength: number;
}

export interface ForceField {
  position: THREE.Vector3;
  type: ForceType;
  strength: number;
  radius: number;
  direction: THREE.Vector3;
  rotation: number;
  decay: number;
}

export interface ForceConfig {
  attractStrength: number;
  repelStrength: number;
  vortexStrength: number;
  turbulenceStrength: number;
  waveStrength: number;
  sculptStrength: number;
  baseRadius: number;
  velocityMultiplier: number;
  accelerationMultiplier: number;
  smoothingFactor: number;
}

// ============================================================================
// Default Configuration
// ============================================================================

export const DEFAULT_FORCE_CONFIG: ForceConfig = {
  attractStrength: 0.8,
  repelStrength: 1.2,
  vortexStrength: 0.6,
  turbulenceStrength: 0.4,
  waveStrength: 0.5,
  sculptStrength: 0.3,
  baseRadius: 4.0,
  velocityMultiplier: 2.5,
  accelerationMultiplier: 1.5,
  smoothingFactor: 0.15,
};

// ============================================================================
// Hand Physics Calculator
// ============================================================================

export class HandPhysicsCalculator {
  private config: ForceConfig;
  private history: HandData[] = [];
  private maxHistoryLength: number = 10;
  private smoothedPosition: THREE.Vector3 = new THREE.Vector3();
  private smoothedVelocity: THREE.Vector3 = new THREE.Vector3();
  private lastPhysics: HandPhysics | null = null;

  constructor(config: Partial<ForceConfig> = {}) {
    this.config = { ...DEFAULT_FORCE_CONFIG, ...config };
  }

  /**
   * Calculate physics data from hand landmarks
   */
  public calculate(handData: HandData): HandPhysics {
    // Add to history
    this.history.push(handData);
    if (this.history.length > this.maxHistoryLength) {
      this.history.shift();
    }

    const landmarks = handData.landmarks;
    
    // Calculate palm center (average of wrist and finger MCPs)
    const palmPosition = this.calculatePalmCenter(landmarks);
    
    // Smooth position
    this.smoothedPosition.lerp(palmPosition, this.config.smoothingFactor);
    
    // Calculate velocity from history
    const velocity = this.calculateVelocity();
    this.smoothedVelocity.lerp(velocity, this.config.smoothingFactor);
    
    // Calculate acceleration
    const acceleration = this.calculateAcceleration();
    
    // Calculate speed
    const speed = this.smoothedVelocity.length();
    
    // Calculate direction
    const direction = this.smoothedVelocity.clone().normalize();
    
    // Calculate finger spread (distance between index and pinky tips)
    const fingerSpread = this.calculateFingerSpread(landmarks);
    
    // Calculate wrist rotation
    const wristRotation = this.calculateWristRotation(landmarks);
    
    // Calculate dynamic force radius based on finger spread
    const forceRadius = this.config.baseRadius * (0.5 + fingerSpread * 1.5);
    
    // Calculate force strength based on speed and acceleration
    const forceStrength = Math.min(
      1.0,
      speed * this.config.velocityMultiplier + 
      acceleration.length() * this.config.accelerationMultiplier
    );

    const physics: HandPhysics = {
      palmPosition: this.smoothedPosition.clone(),
      palmVelocity: this.smoothedVelocity.clone(),
      palmAcceleration: acceleration,
      palmSpeed: speed,
      direction,
      fingerSpread,
      wristRotation,
      isPresent: true,
      forceRadius,
      forceStrength,
    };

    this.lastPhysics = physics;
    return physics;
  }

  /**
   * Get the last calculated physics (for when hand is lost)
   */
  public getLastPhysics(): HandPhysics | null {
    return this.lastPhysics;
  }

  /**
   * Clear history when hand is lost
   */
  public reset(): void {
    this.history = [];
    this.lastPhysics = null;
  }

  private calculatePalmCenter(landmarks: Point[]): THREE.Vector3 {
    // Palm center from wrist (0) and finger MCPs (5, 9, 13, 17)
    const wrist = landmarks[0];
    const indexMcp = landmarks[5];
    const middleMcp = landmarks[9];
    const ringMcp = landmarks[13];
    const pinkyMcp = landmarks[17];

    // Convert normalized coordinates to world space
    // MediaPipe gives 0-1 normalized coords, we map to our scene space
    const scaleX = 20; // Scene width
    const scaleY = 15; // Scene height
    const scaleZ = 10; // Scene depth

    const x = ((wrist.x + indexMcp.x + middleMcp.x + ringMcp.x + pinkyMcp.x) / 5 - 0.5) * scaleX;
    const y = -((wrist.y + indexMcp.y + middleMcp.y + ringMcp.y + pinkyMcp.y) / 5 - 0.5) * scaleY;
    const z = ((wrist.z || 0) + (indexMcp.z || 0) + (middleMcp.z || 0) + (ringMcp.z || 0) + (pinkyMcp.z || 0)) / 5 * scaleZ;

    return new THREE.Vector3(x, y, z);
  }

  private calculateVelocity(): THREE.Vector3 {
    if (this.history.length < 2) {
      return new THREE.Vector3();
    }

    const current = this.history[this.history.length - 1];
    const previous = this.history[this.history.length - 2];
    
    const dt = (current.timestamp - previous.timestamp) / 1000;
    if (dt <= 0) return new THREE.Vector3();

    const currentPos = this.calculatePalmCenter(current.landmarks);
    const previousPos = this.calculatePalmCenter(previous.landmarks);

    return currentPos.clone().sub(previousPos).divideScalar(dt);
  }

  private calculateAcceleration(): THREE.Vector3 {
    if (this.history.length < 3) {
      return new THREE.Vector3();
    }

    const velocities: THREE.Vector3[] = [];
    for (let i = 1; i < this.history.length; i++) {
      const current = this.history[i];
      const previous = this.history[i - 1];
      const dt = (current.timestamp - previous.timestamp) / 1000;
      if (dt <= 0) continue;

      const currentPos = this.calculatePalmCenter(current.landmarks);
      const previousPos = this.calculatePalmCenter(previous.landmarks);
      velocities.push(currentPos.clone().sub(previousPos).divideScalar(dt));
    }

    if (velocities.length < 2) return new THREE.Vector3();

    const currentVel = velocities[velocities.length - 1];
    const previousVel = velocities[velocities.length - 2];
    const dt = (this.history[this.history.length - 1].timestamp - this.history[this.history.length - 2].timestamp) / 1000;

    if (dt <= 0) return new THREE.Vector3();
    return currentVel.clone().sub(previousVel).divideScalar(dt);
  }

  private calculateFingerSpread(landmarks: Point[]): number {
    // Distance between index tip (8) and pinky tip (20)
    const indexTip = landmarks[8];
    const pinkyTip = landmarks[20];
    
    const dx = indexTip.x - pinkyTip.x;
    const dy = indexTip.y - pinkyTip.y;
    
    // Normalize to 0-1 range (typical spread is 0.1-0.4 in normalized coords)
    return Math.min(1, Math.sqrt(dx * dx + dy * dy) * 3);
  }

  private calculateWristRotation(landmarks: Point[]): number {
    // Calculate rotation from wrist to middle finger MCP
    const wrist = landmarks[0];
    const middleMcp = landmarks[9];
    
    const dx = middleMcp.x - wrist.x;
    const dy = middleMcp.y - wrist.y;
    
    return Math.atan2(dy, dx);
  }
}

// ============================================================================
// Force Field Generator
// ============================================================================

export class ForceFieldGenerator {
  private config: ForceConfig;

  constructor(config: Partial<ForceConfig> = {}) {
    this.config = { ...DEFAULT_FORCE_CONFIG, ...config };
  }

  /**
   * Generate force fields from hand physics
   */
  public generateForces(physics: HandPhysics): ForceField[] {
    const forces: ForceField[] = [];

    // Base attractor at palm
    forces.push({
      position: physics.palmPosition.clone(),
      type: this.determineForceType(physics),
      strength: physics.forceStrength * this.config.attractStrength,
      radius: physics.forceRadius,
      direction: physics.direction.clone(),
      rotation: physics.wristRotation,
      decay: 0.95,
    });

    // Add vortex if rotating
    if (Math.abs(physics.wristRotation) > 0.3) {
      forces.push({
        position: physics.palmPosition.clone(),
        type: 'VORTEX',
        strength: Math.abs(physics.wristRotation) * this.config.vortexStrength,
        radius: physics.forceRadius * 1.5,
        direction: physics.direction.clone(),
        rotation: physics.wristRotation,
        decay: 0.9,
      });
    }

    // Add turbulence if fast movement
    if (physics.palmSpeed > 0.5) {
      forces.push({
        position: physics.palmPosition.clone(),
        type: 'TURBULENCE',
        strength: physics.palmSpeed * this.config.turbulenceStrength,
        radius: physics.forceRadius * 0.8,
        direction: physics.direction.clone(),
        rotation: 0,
        decay: 0.85,
      });
    }

    // Add wave if accelerating
    if (physics.palmAcceleration.length() > 0.3) {
      forces.push({
        position: physics.palmPosition.clone(),
        type: 'WAVE',
        strength: physics.palmAcceleration.length() * this.config.waveStrength,
        radius: physics.forceRadius * 2,
        direction: physics.palmAcceleration.clone().normalize(),
        rotation: 0,
        decay: 0.8,
      });
    }

    return forces;
  }

  private determineForceType(physics: HandPhysics): ForceType {
    // Closed hand (low finger spread) = attract
    // Open hand (high finger spread) = repel
    // Fast movement = turbulence
    
    if (physics.fingerSpread < 0.3) {
      return 'ATTRACT';
    } else if (physics.fingerSpread > 0.7) {
      return 'REPEL';
    } else if (physics.palmSpeed > 0.8) {
      return 'TURBULENCE';
    }
    return 'SCULPT';
  }
}

// ============================================================================
// Main Force Application Function
// ============================================================================

/**
 * Apply hand forces to particle system
 * This is the core function that bridges hand tracking and particle physics
 */
export function applyHandForces(
  particleState: ParticleState,
  forces: ForceField[],
  deltaTime: number
): void {
  const { positions, velocities, accelerations } = particleState;
  const count = positions.length / 3;

  for (const force of forces) {
    const forcePos = force.position;
    const radiusSq = force.radius * force.radius;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;

      // Calculate distance to force center
      const dx = positions[i3] - forcePos.x;
      const dy = positions[i3 + 1] - forcePos.y;
      const dz = positions[i3 + 2] - forcePos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      // Skip if outside radius
      if (distSq > radiusSq) continue;

      const dist = Math.sqrt(distSq) + 0.01; // Avoid division by zero
      const falloff = 1 - (dist / force.radius);
      const strength = force.strength * falloff * falloff; // Quadratic falloff

      // Normalized direction from force to particle
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = dz / dist;

      switch (force.type) {
        case 'ATTRACT':
          // Pull particles toward hand
          accelerations[i3] -= nx * strength * 2;
          accelerations[i3 + 1] -= ny * strength * 2;
          accelerations[i3 + 2] -= nz * strength * 2;
          break;

        case 'REPEL':
          // Push particles away from hand
          accelerations[i3] += nx * strength * 3;
          accelerations[i3 + 1] += ny * strength * 3;
          accelerations[i3 + 2] += nz * strength * 3;
          break;

        case 'VORTEX':
          // Swirl particles around hand
          const vortexStrength = strength * force.rotation;
          accelerations[i3] += (-ny * vortexStrength);
          accelerations[i3 + 1] += (nx * vortexStrength);
          // Add slight inward pull
          accelerations[i3] -= nx * strength * 0.3;
          accelerations[i3 + 1] -= ny * strength * 0.3;
          break;

        case 'TURBULENCE':
          // Add chaotic movement based on direction
          const turbulence = strength * 2;
          accelerations[i3] += force.direction.x * turbulence + (Math.random() - 0.5) * turbulence;
          accelerations[i3 + 1] += force.direction.y * turbulence + (Math.random() - 0.5) * turbulence;
          accelerations[i3 + 2] += force.direction.z * turbulence * 0.5;
          break;

        case 'WAVE':
          // Create wave propagation
          const wavePhase = dist * 0.5;
          const waveAmp = Math.sin(wavePhase) * strength;
          accelerations[i3] += force.direction.x * waveAmp;
          accelerations[i3 + 1] += force.direction.y * waveAmp;
          break;

        case 'SCULPT':
          // Gentle guidance - particles follow hand movement
          const sculptStrength = strength * 0.5;
          accelerations[i3] += (force.direction.x - nx) * sculptStrength;
          accelerations[i3 + 1] += (force.direction.y - ny) * sculptStrength;
          accelerations[i3 + 2] += (force.direction.z - nz) * sculptStrength * 0.5;
          break;
      }
    }
  }
}

// ============================================================================
// Utility: Determine Particle Mode from Hand State
// ============================================================================

export function determineParticleMode(physics: HandPhysics): ParticleMode {
  // Fast circular motion = SWIRL
  if (Math.abs(physics.wristRotation) > 0.5 && physics.palmSpeed > 0.3) {
    return 'SWIRL';
  }
  
  // Fast horizontal movement = WAVE
  if (physics.palmSpeed > 0.6 && Math.abs(physics.direction.x) > 0.7) {
    return 'WAVE';
  }
  
  // Closed hand (pinch/grab) = FOLLOW
  if (physics.fingerSpread < 0.25) {
    return 'FOLLOW';
  }
  
  // Default = FREE
  return 'FREE';
}

// ============================================================================
// Debug Visualization Helper
// ============================================================================

export interface DebugVisualization {
  forceVectors: Array<{
    start: THREE.Vector3;
    end: THREE.Vector3;
    color: THREE.Color;
  }>;
  forceRadii: Array<{
    position: THREE.Vector3;
    radius: number;
    color: THREE.Color;
  }>;
}

export function generateDebugVisualization(
  physics: HandPhysics,
  forces: ForceField[]
): DebugVisualization {
  const forceVectors: DebugVisualization['forceVectors'] = [];
  const forceRadii: DebugVisualization['forceRadii'] = [];

  // Velocity vector
  forceVectors.push({
    start: physics.palmPosition.clone(),
    end: physics.palmPosition.clone().add(physics.palmVelocity.clone().multiplyScalar(2)),
    color: new THREE.Color(0x00ff00),
  });

  // Acceleration vector
  forceVectors.push({
    start: physics.palmPosition.clone(),
    end: physics.palmPosition.clone().add(physics.palmAcceleration.clone().multiplyScalar(0.5)),
    color: new THREE.Color(0xff0000),
  });

  // Force fields
  for (const force of forces) {
    const color = new THREE.Color();
    switch (force.type) {
      case 'ATTRACT': color.setHex(0x00ffff); break;
      case 'REPEL': color.setHex(0xff00ff); break;
      case 'VORTEX': color.setHex(0xffff00); break;
      case 'TURBULENCE': color.setHex(0xff8800); break;
      case 'WAVE': color.setHex(0x0088ff); break;
      case 'SCULPT': color.setHex(0x88ff00); break;
    }

    forceRadii.push({
      position: force.position.clone(),
      radius: force.radius,
      color,
    });

    forceVectors.push({
      start: force.position.clone(),
      end: force.position.clone().add(force.direction.clone().multiplyScalar(force.strength * 3)),
      color,
    });
  }

  return { forceVectors, forceRadii };
}
