'use client';

/**
 * ParticleScene.tsx - Three.js Particle Rendering Component
 * 
 * Features:
 * - Full-screen Three.js canvas overlay
 * - Post-processing with bloom effect
 * - Real-time hand tracking integration
 * - Debug visualization toggles
 * - Smooth 60 FPS rendering
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Point, GestureType } from '@/lib/types';
import { ParticleEngine, ParticleMode } from '@/lib/particles';
import {
  HandPhysicsCalculator,
  ForceFieldGenerator,
  HandData,
  applyHandForces,
  determineParticleMode,
  generateDebugVisualization,
  ForceField,
  HandPhysics,
} from '@/lib/forces';

// ============================================================================
// Types
// ============================================================================

interface ParticleSceneProps {
  isActive: boolean;
  showDebug?: boolean;
  onStatsUpdate?: (stats: ParticleStats) => void;
}

export interface ParticleStats {
  fps: number;
  particleCount: number;
  activeForces: number;
  currentMode: ParticleMode;
  handPresent: boolean;
}

// ============================================================================
// Component
// ============================================================================

export default function ParticleScene({
  isActive,
  showDebug = false,
  onStatsUpdate,
}: ParticleSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const particleEngineRef = useRef<ParticleEngine | null>(null);
  const handPhysicsRef = useRef<HandPhysicsCalculator | null>(null);
  const forceGeneratorRef = useRef<ForceFieldGenerator | null>(null);
  const animationFrameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const fpsCounterRef = useRef<{ frames: number; lastTime: number }>({ frames: 0, lastTime: 0 });
  const debugGroupRef = useRef<THREE.Group | null>(null);
  const activeForcesRef = useRef<ForceField[]>([]);
  const handPresentRef = useRef<boolean>(false);

  // -------------------------------------------------------------------------
  // Initialize Three.js Scene
  // -------------------------------------------------------------------------

  const initScene = useCallback(() => {
    if (!containerRef.current) return;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.fog = new THREE.FogExp2(0x000000, 0.015);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    camera.position.set(0, 0, 25);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Post-processing
    const composer = new EffectComposer(renderer);
    
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.3,  // strength - reduced for subtle glow
      0.2,  // radius
      0.9   // threshold - higher = less bloom
    );
    composer.addPass(bloomPass);
    composerRef.current = composer;

    // Particle Engine
    const particleEngine = new ParticleEngine({
      count: 10000,
      size: 0.6,
      color: new THREE.Color(0x888888),
      colorVariation: 0.05,
      damping: 0.985,
      noiseStrength: 0.08,
      maxSpeed: 1.5,
      bloomIntensity: 0.2,
    });
    scene.add(particleEngine.getMesh());
    particleEngineRef.current = particleEngine;

    // Hand Physics
    handPhysicsRef.current = new HandPhysicsCalculator({
      smoothingFactor: 0.2,
      velocityMultiplier: 3.0,
    });
    forceGeneratorRef.current = new ForceFieldGenerator();

    // Debug visualization group
    const debugGroup = new THREE.Group();
    debugGroup.visible = showDebug;
    scene.add(debugGroup);
    debugGroupRef.current = debugGroup;

    // Ambient particles glow
    const ambientLight = new THREE.AmbientLight(0x111122, 0.5);
    scene.add(ambientLight);

  }, [showDebug]);

  // -------------------------------------------------------------------------
  // Handle Window Resize
  // -------------------------------------------------------------------------

  const handleResize = useCallback(() => {
    if (!cameraRef.current || !rendererRef.current || !composerRef.current) return;

    const width = window.innerWidth;
    const height = window.innerHeight;

    cameraRef.current.aspect = width / height;
    cameraRef.current.updateProjectionMatrix();

    rendererRef.current.setSize(width, height);
    composerRef.current.setSize(width, height);
  }, []);

  // -------------------------------------------------------------------------
  // Hand Tracking Event Handlers
  // -------------------------------------------------------------------------

  const handleHandPosition = useCallback((event: CustomEvent<{
    position: Point;
    landmarks: Point[];
    handedness: 'Left' | 'Right';
  }>) => {
    if (!handPhysicsRef.current || !forceGeneratorRef.current || !particleEngineRef.current) return;

    const { landmarks, handedness } = event.detail;
    
    const handData: HandData = {
      landmarks,
      handedness,
      timestamp: performance.now(),
    };

    // Calculate hand physics
    const physics = handPhysicsRef.current.calculate(handData);
    handPresentRef.current = true;
    
    // Tell particle engine that hand is present
    particleEngineRef.current.setHandPresent(true);

    // Generate force fields
    const forces = forceGeneratorRef.current.generateForces(physics);
    activeForcesRef.current = forces;

    // Determine and set particle mode
    const mode = determineParticleMode(physics);
    particleEngineRef.current.setMode(mode);

    // Update debug visualization
    if (showDebug && debugGroupRef.current) {
      updateDebugVisualization(physics, forces);
    }
  }, [showDebug]);

  const handleHandsLost = useCallback(() => {
    handPresentRef.current = false;
    activeForcesRef.current = [];
    
    if (handPhysicsRef.current) {
      handPhysicsRef.current.reset();
    }
    
    if (particleEngineRef.current) {
      particleEngineRef.current.setMode('FREE');
      particleEngineRef.current.setHandPresent(false);
    }

    // Clear debug visualization
    if (debugGroupRef.current) {
      debugGroupRef.current.clear();
    }
  }, []);

  const handleGestureDetected = useCallback((event: CustomEvent<{
    gesture: GestureType;
    position: Point;
  }>) => {
    if (!particleEngineRef.current) return;

    const { gesture } = event.detail;

    // Map gestures to particle modes
    switch (gesture) {
      case 'open_palm':
        particleEngineRef.current.setMode('FREE');
        break;
      case 'fist':
      case 'grab':
        particleEngineRef.current.setMode('FOLLOW');
        break;
      case 'wave':
        particleEngineRef.current.setMode('WAVE');
        break;
      case 'pinch':
        particleEngineRef.current.setMode('SWIRL');
        break;
    }
  }, []);

  // -------------------------------------------------------------------------
  // Debug Visualization
  // -------------------------------------------------------------------------

  const updateDebugVisualization = useCallback((physics: HandPhysics, forces: ForceField[]) => {
    if (!debugGroupRef.current) return;

    // Clear previous debug objects
    debugGroupRef.current.clear();

    const debug = generateDebugVisualization(physics, forces);

    // Draw force vectors
    for (const vec of debug.forceVectors) {
      const geometry = new THREE.BufferGeometry().setFromPoints([vec.start, vec.end]);
      const material = new THREE.LineBasicMaterial({ color: vec.color });
      const line = new THREE.Line(geometry, material);
      debugGroupRef.current.add(line);
    }

    // Draw force radii
    for (const radius of debug.forceRadii) {
      const geometry = new THREE.RingGeometry(radius.radius - 0.1, radius.radius, 32);
      const material = new THREE.MeshBasicMaterial({
        color: radius.color,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(radius.position);
      debugGroupRef.current.add(mesh);
    }

    // Palm position indicator
    const palmGeometry = new THREE.SphereGeometry(0.3, 16, 16);
    const palmMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
    });
    const palmMesh = new THREE.Mesh(palmGeometry, palmMaterial);
    palmMesh.position.copy(physics.palmPosition);
    debugGroupRef.current.add(palmMesh);
  }, []);

  // -------------------------------------------------------------------------
  // Animation Loop
  // -------------------------------------------------------------------------

  const animate = useCallback(() => {
    if (!isActive) return;

    animationFrameRef.current = requestAnimationFrame(animate);

    const currentTime = performance.now();
    const deltaTime = Math.min((currentTime - lastTimeRef.current) / 1000, 0.1);
    lastTimeRef.current = currentTime;

    // FPS counter
    fpsCounterRef.current.frames++;
    if (currentTime - fpsCounterRef.current.lastTime >= 1000) {
      const fps = fpsCounterRef.current.frames;
      fpsCounterRef.current.frames = 0;
      fpsCounterRef.current.lastTime = currentTime;

      // Report stats
      if (onStatsUpdate && particleEngineRef.current) {
        onStatsUpdate({
          fps,
          particleCount: particleEngineRef.current.getParticleCount(),
          activeForces: activeForcesRef.current.length,
          currentMode: particleEngineRef.current.getMode(),
          handPresent: handPresentRef.current,
        });
      }
    }

    // Apply hand forces to particles
    if (particleEngineRef.current && activeForcesRef.current.length > 0) {
      applyHandForces(
        particleEngineRef.current.getState(),
        activeForcesRef.current,
        deltaTime
      );
    }

    // Update particle engine
    if (particleEngineRef.current) {
      particleEngineRef.current.update(deltaTime);
    }

    // Render
    if (composerRef.current) {
      composerRef.current.render();
    }
  }, [isActive, onStatsUpdate]);

  // -------------------------------------------------------------------------
  // Effects
  // -------------------------------------------------------------------------

  // Initialize scene
  useEffect(() => {
    if (!isActive) return;

    initScene();

    // Event listeners
    window.addEventListener('resize', handleResize);
    window.addEventListener('hand_position', handleHandPosition as EventListener);
    window.addEventListener('hands_lost', handleHandsLost as EventListener);
    window.addEventListener('gesture_detected', handleGestureDetected as EventListener);

    // Start animation
    lastTimeRef.current = performance.now();
    fpsCounterRef.current.lastTime = performance.now();
    animate();

    return () => {
      // Cleanup
      cancelAnimationFrame(animationFrameRef.current);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('hand_position', handleHandPosition as EventListener);
      window.removeEventListener('hands_lost', handleHandsLost as EventListener);
      window.removeEventListener('gesture_detected', handleGestureDetected as EventListener);

      if (particleEngineRef.current) {
        particleEngineRef.current.dispose();
      }
      if (rendererRef.current) {
        rendererRef.current.dispose();
        if (containerRef.current && rendererRef.current.domElement) {
          containerRef.current.removeChild(rendererRef.current.domElement);
        }
      }
      if (composerRef.current) {
        composerRef.current.dispose();
      }
    };
  }, [isActive, initScene, handleResize, handleHandPosition, handleHandsLost, handleGestureDetected, animate]);

  // Update debug visibility
  useEffect(() => {
    if (debugGroupRef.current) {
      debugGroupRef.current.visible = showDebug;
    }
  }, [showDebug]);

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 pointer-events-none"
      style={{ zIndex: 5 }}
    />
  );
}
