'use client';

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Tooth, Archwire } from '@/types';
import {
  createBracketVisualization,
  createArchwireVisualization,
  createForceVectorVisualization,
  createMovementPathVisualization,
} from '@/components/WireRectangleVisualization';
import { getMBTTargetPosition } from '@/utils/wireRectangleMechanics';

interface MBTBracketWireSceneProps {
  teeth: Tooth[];
  upperWire: Archwire;
  lowerWire: Archwire;
  selectedToothId: string | null;
  onSelectTooth: (id: string | null) => void;
  showForceVectors: boolean;
  showMovementPaths: boolean;
  showEngagementLevel: boolean;
}

function disposeObject(obj: THREE.Object3D): void {
  if (obj instanceof THREE.Mesh) {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  }
  obj.children.forEach(disposeObject);
}

export default function MBTBracketWireScene({
  teeth,
  upperWire,
  lowerWire,
  selectedToothId,
  onSelectTooth,
  showForceVectors,
  showMovementPaths,
  showEngagementLevel,
}: MBTBracketWireSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const bracketsGroupRef = useRef<THREE.Group | null>(null);
  const wiresGroupRef = useRef<THREE.Group | null>(null);
  const forcesGroupRef = useRef<THREE.Group | null>(null);
  const pathsGroupRef = useRef<THREE.Group | null>(null);
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
  const mouseRef = useRef<THREE.Vector2>(new THREE.Vector2());
  const animationIdRef = useRef<number>();
  const selectedBracketRef = useRef<THREE.Group | null>(null);

  const renderBrackets = useCallback(() => {
    if (!bracketsGroupRef.current || !sceneRef.current) return;

    const bracketsGroup = bracketsGroupRef.current;
    bracketsGroup.children.forEach((child) => disposeObject(child));
    bracketsGroup.clear();

    teeth.forEach((tooth) => {
      if (tooth.isExtracted || !tooth.bracket?.enabled) return;

      const bracketViz = createBracketVisualization(tooth, sceneRef.current!);
      bracketsGroup.add(bracketViz);
    });
  }, [teeth]);

  const renderWires = useCallback(() => {
    if (!wiresGroupRef.current || !sceneRef.current) return;

    const wiresGroup = wiresGroupRef.current;
    wiresGroup.children.forEach((child) => disposeObject(child));
    wiresGroup.clear();

    if (upperWire.enabled) {
      const upperWireViz = createArchwireVisualization(teeth, upperWire, sceneRef.current);
      wiresGroup.add(upperWireViz);
    }

    if (lowerWire.enabled) {
      const lowerWireViz = createArchwireVisualization(teeth, lowerWire, sceneRef.current);
      wiresGroup.add(lowerWireViz);
    }
  }, [teeth, upperWire, lowerWire]);

  const renderForces = useCallback(() => {
    if (!forcesGroupRef.current || !sceneRef.current) return;

    const forcesGroup = forcesGroupRef.current;
    forcesGroup.children.forEach((child) => disposeObject(child));
    forcesGroup.clear();

    if (!showForceVectors) return;

    teeth.forEach((tooth) => {
      if (tooth.isExtracted || !tooth.bracket?.enabled) return;

      const wire = tooth.arch === 'upper' ? upperWire : lowerWire;
      const forceViz = createForceVectorVisualization(
        tooth,
        wire.material,
        wire.size,
        tooth.bracket.slotSize,
        sceneRef.current!
      );
      forcesGroup.add(forceViz);
    });
  }, [teeth, upperWire, lowerWire, showForceVectors]);

  const renderMovementPaths = useCallback(() => {
    if (!pathsGroupRef.current || !sceneRef.current) return;

    const pathsGroup = pathsGroupRef.current;
    pathsGroup.children.forEach((child) => disposeObject(child));
    pathsGroup.clear();

    if (!showMovementPaths) return;

    teeth.forEach((tooth) => {
      if (tooth.isExtracted) return;

      const targetPos = getMBTTargetPosition(tooth);
      const pathViz = createMovementPathVisualization(tooth, targetPos.displacement, sceneRef.current!);
      pathsGroup.add(pathViz);
    });
  }, [teeth, showMovementPaths]);

  useEffect(() => {
    if (!mountRef.current) return;

    const width = mountRef.current.clientWidth || 1000;
    const height = mountRef.current.clientHeight || 700;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f172a');
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 10, 80);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    rendererRef.current = renderer;
    mountRef.current.appendChild(renderer.domElement);

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 2;

    // Lighting
    const ambientLight = new THREE.AmbientLight('#ffffff', 0.8);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight('#ffffff', 1.2);
    directionalLight.position.set(20, 50, 50);
    scene.add(directionalLight);

    // Groups
    const bracketsGroup = new THREE.Group();
    scene.add(bracketsGroup);
    bracketsGroupRef.current = bracketsGroup;

    const wiresGroup = new THREE.Group();
    scene.add(wiresGroup);
    wiresGroupRef.current = wiresGroup;

    const forcesGroup = new THREE.Group();
    scene.add(forcesGroup);
    forcesGroupRef.current = forcesGroup;

    const pathsGroup = new THREE.Group();
    scene.add(pathsGroup);
    pathsGroupRef.current = pathsGroup;

    // Teeth visualization (basic)
    const teethGroup = new THREE.Group();
    scene.add(teethGroup);

    teeth.forEach((tooth) => {
      if (tooth.isExtracted) return;

      const { width, height, depth } = tooth.size;
      const isUpper = tooth.arch === 'upper';
      const sign = isUpper ? -1 : 1;

      const curvatureRadius = isUpper ? 22 : 19.5;
      const archDepth = isUpper ? 23 : 21.0;
      const theta = (tooth.archPosition - 0.5) * Math.PI * 0.82;

      const baseX = Math.sin(theta) * curvatureRadius;
      const baseZ = (Math.cos(theta) - 1.0) * archDepth + 8;
      const baseY = isUpper ? 4.5 : -4.5;

      const posX = baseX + (tooth.displacement?.x || 0) + (tooth.treatmentOffset?.x || 0);
      const posY = baseY + (tooth.displacement?.y || 0) + (tooth.treatmentOffset?.y || 0);
      const posZ = baseZ + (tooth.displacement?.z || 0) + (tooth.treatmentOffset?.z || 0);

      // Crown
      const crownGeo = new THREE.BoxGeometry(width * 0.8, height * 0.8, depth * 0.8);
      const crownMat = new THREE.MeshStandardMaterial({
        color: selectedToothId === tooth.id ? '#22d3ee' : '#f5f5f5',
        roughness: 0.1,
        metalness: 0.05,
      });
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.set(posX, posY, posZ);
      crown.userData = { toothId: tooth.id };
      teethGroup.add(crown);
    });

    // Animation loop
    const animate = () => {
      animationIdRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Click handler
    const handleClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycasterRef.current.setFromCamera(mouseRef.current, camera);
      const intersects = raycasterRef.current.intersectObjects(teethGroup.children);

      if (intersects.length > 0) {
        const toothId = intersects[0].object.userData.toothId;
        onSelectTooth(toothId);
      } else {
        onSelectTooth(null);
      }
    };
    renderer.domElement.addEventListener('click', handleClick);

    return () => {
      renderer.domElement.removeEventListener('click', handleClick);
      cancelAnimationFrame(animationIdRef.current!);
      if (mountRef.current?.contains(renderer.domElement)) {
        mountRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    renderBrackets();
    renderWires();
    renderForces();
    renderMovementPaths();
  }, [renderBrackets, renderWires, renderForces, renderMovementPaths]);

  return (
    <div className="w-full h-full bg-slate-950 rounded-lg border border-slate-800 overflow-hidden relative">
      <div
        ref={mountRef}
        className="w-full h-full"
      />
      
      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-slate-900/90 border border-slate-800 rounded-lg p-3 text-xs space-y-1">
        <div className="text-cyan-400 font-bold">MBT Bracket System</div>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#06b6d4' }} />
          <span>NiTi Wire (Superelastic)</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#6366f1' }} />
          <span>TMA Wire (Titanium)</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#10b981' }} />
          <span>Full Engagement</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#f59e0b' }} />
          <span>Snug Engagement</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 rounded" style={{ backgroundColor: '#ef4444' }} />
          <span>Free Play</span>
        </div>
      </div>
    </div>
  );
}
