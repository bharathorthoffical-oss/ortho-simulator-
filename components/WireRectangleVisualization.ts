/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Tooth, Archwire } from '@/types';
import { getMBTPrescription, getSlotEngagement } from '@/utils/mbtSystem';

/**
 * Visualize bracket position on tooth
 * Shows where the wire slot is located
 */
export function createBracketVisualization(
  tooth: Tooth,
  scene: THREE.Scene
): THREE.Group {
  const bracketGroup = new THREE.Group();
  bracketGroup.name = `bracket-${tooth.id}`;

  if (!tooth.bracket?.enabled) return bracketGroup;

  const { width, height, depth } = tooth.size;
  const isUpper = tooth.arch === 'upper';
  const sign = isUpper ? -1 : 1;

  // MBT BRACKET BASE (metal base cemented to tooth)
  const baseMaterial = new THREE.MeshStandardMaterial({
    color: '#9ca3af', // Metal gray
    metalness: 0.9,
    roughness: 0.1,
  });

  const baseGeometry = new THREE.BoxGeometry(2.5, 2.3, 0.4);
  const baseMesh = new THREE.Mesh(baseGeometry, baseMaterial);
  bracketGroup.add(baseMesh);

  // SLOT VISUALIZATION (where wire goes)
  const slotMaterial = new THREE.MeshStandardMaterial({
    color: '#1e293b', // Dark shadow for slot
    metalness: 0.2,
    roughness: 0.5,
  });

  const slotGeometry = new THREE.BoxGeometry(2.1, 0.6, 0.3);
  const slotMesh = new THREE.Mesh(slotGeometry, slotMaterial);
  slotMesh.position.z = 0.05; // Slot is indented
  bracketGroup.add(slotMesh);

  // WINGS (holds ligature)
  const wingMaterial = new THREE.MeshStandardMaterial({
    color: '#7c3aed', // Purple accent
    metalness: 0.85,
    roughness: 0.15,
  });

  const upperWingGeo = new THREE.BoxGeometry(2.1, 0.7, 0.8);
  const upperWing = new THREE.Mesh(upperWingGeo, wingMaterial);
  upperWing.position.y = 0.8;
  bracketGroup.add(upperWing);

  const lowerWingGeo = new THREE.BoxGeometry(2.1, 0.7, 0.8);
  const lowerWing = new THREE.Mesh(lowerWingGeo, wingMaterial);
  lowerWing.position.y = -0.8;
  bracketGroup.add(lowerWing);

  // Position bracket on tooth crown
  bracketGroup.position.set(
    tooth.bracket.mesioDistalOffset || 0,
    (height * 0.45 + (tooth.bracket.heightOffset || 0)) * sign,
    depth / 2 + 0.2 // In front of tooth
  );

  return bracketGroup;
}

/**
 * Visualize ARCHWIRE as it engages with brackets
 * Shows wire path and deflection
 */
export function createArchwireVisualization(
  teeth: Tooth[],
  wire: Archwire,
  scene: THREE.Scene
): THREE.Group {
  const wireGroup = new THREE.Group();
  wireGroup.name = `archwire-${wire.arch}`;

  // Filter teeth on this arch
  const archTeeth = teeth
    .filter((t) => t.arch === wire.arch && !t.isExtracted && t.bracket?.enabled)
    .sort((a, b) => a.archPosition - b.archPosition);

  if (archTeeth.length < 3) return wireGroup;

  // Collect bracket positions (slot centers)
  const bracketPositions: THREE.Vector3[] = [];

  archTeeth.forEach((tooth) => {
    const { width, height, depth } = tooth.size;
    const isUpper = tooth.arch === 'upper';
    const sign = isUpper ? -1 : 1;

    // Slot position relative to tooth
    const curvatureRadius = isUpper ? 22 : 19.5;
    const archDepth = isUpper ? 23 : 21.0;
    const theta = (tooth.archPosition - 0.5) * Math.PI * 0.82;

    const baseX = Math.sin(theta) * curvatureRadius;
    const baseZ = (Math.cos(theta) - 1.0) * archDepth + 8;
    const baseY = isUpper ? 4.5 : -4.5;

    // Apply current displacement
    const posX =
      baseX +
      (tooth.displacement?.x || 0) +
      (tooth.treatmentOffset?.x || 0);
    const posY =
      baseY +
      (tooth.displacement?.y || 0) +
      (tooth.treatmentOffset?.y || 0);
    const posZ =
      baseZ +
      (tooth.displacement?.z || 0) +
      (tooth.treatmentOffset?.z || 0);

    const slotPos = new THREE.Vector3(
      posX + (tooth.bracket?.mesioDistalOffset || 0),
      posY + (height * 0.45 + (tooth.bracket?.heightOffset || 0)) * sign,
      posZ + depth / 2 + 0.2
    );

    bracketPositions.push(slotPos);
  });

  if (bracketPositions.length < 3) return wireGroup;

  // Create smooth curve through bracket slots
  const wireCurve = new THREE.CatmullRomCurve3(bracketPositions);

  // Wire visualization
  const wireGeometry = new THREE.TubeGeometry(wireCurve, 100, 0.25, 8, false);

  let wireColor = '#cbd5e1';
  let metalness = 0.9;
  let roughness = 0.12;

  if (wire.material === 'NiTi') {
    wireColor = '#06b6d4'; // Cyan for NiTi
    metalness = 0.7;
    roughness = 0.2;
  } else if (wire.material === 'TMA') {
    wireColor = '#6366f1'; // Indigo for TMA
    metalness = 0.75;
    roughness = 0.18;
  } else if (wire.material === 'CopperNiTi') {
    wireColor = '#ea580c'; // Orange for CopperNiTi
    metalness = 0.8;
    roughness = 0.15;
  }

  const wireMaterial = new THREE.MeshStandardMaterial({
    color: wireColor,
    metalness,
    roughness,
    emissive: wireColor,
    emissiveIntensity: 0.2,
  });

  const wireMesh = new THREE.Mesh(wireGeometry, wireMaterial);
  wireGroup.add(wireMesh);

  // VISUAL FEEDBACK: Show engagement level
  archTeeth.forEach((tooth, index) => {
    if (index === 0 || index === archTeeth.length - 1) return; // Skip anchors

    const engagement = getSlotEngagement(tooth.bracket?.slotSize || '0.022', wire.size);
    const slotPos = bracketPositions[index];

    // Color indicator
    let indicatorColor = '#ef4444'; // Free play - red
    if (engagement === 'snug') indicatorColor = '#f59e0b'; // Snug - yellow
    if (engagement === 'full') indicatorColor = '#10b981'; // Full - green

    const indicatorGeo = new THREE.SphereGeometry(0.4, 8, 8);
    const indicatorMat = new THREE.MeshStandardMaterial({
      color: indicatorColor,
      emissive: indicatorColor,
      emissiveIntensity: 0.6,
    });
    const indicator = new THREE.Mesh(indicatorGeo, indicatorMat);
    indicator.position.copy(slotPos);
    indicator.position.z += 1; // Offset for visibility

    // Add tooltip
    indicator.userData = {
      engagement,
      toothId: tooth.id,
    };

    wireGroup.add(indicator);
  });

  return wireGroup;
}

/**
 * Visualize FORCE VECTORS from wire to tooth
 */
export function createForceVectorVisualization(
  tooth: Tooth,
  wireMaterial: string,
  wireSize: string,
  bracketSlot: string,
  scene: THREE.Scene
): THREE.Group {
  const vectorGroup = new THREE.Group();
  vectorGroup.name = `forces-${tooth.id}`;

  const { width, height, depth } = tooth.size;
  const isUpper = tooth.arch === 'upper';
  const sign = isUpper ? -1 : 1;

  // Calculate bracket position
  const curvatureRadius = isUpper ? 22 : 19.5;
  const archDepth = isUpper ? 23 : 21.0;
  const theta = (tooth.archPosition - 0.5) * Math.PI * 0.82;

  const baseX = Math.sin(theta) * curvatureRadius;
  const baseZ = (Math.cos(theta) - 1.0) * archDepth + 8;
  const baseY = isUpper ? 4.5 : -4.5;

  const posX = baseX + (tooth.displacement?.x || 0) + (tooth.treatmentOffset?.x || 0);
  const posY = baseY + (tooth.displacement?.y || 0) + (tooth.treatmentOffset?.y || 0);
  const posZ = baseZ + (tooth.displacement?.z || 0) + (tooth.treatmentOffset?.z || 0);

  const bracketPos = new THREE.Vector3(
    posX + (tooth.bracket?.mesioDistalOffset || 0),
    posY + (height * 0.45 + (tooth.bracket?.heightOffset || 0)) * sign,
    posZ + depth / 2 + 0.2
  );

  // FORCE FROM WIRE
  // Direction: from bracket toward wire slot center
  const forceDirection = new THREE.Vector3(0, -0.5 * sign, -0.2).normalize();

  const arrowLength = 3; // mm
  const arrowColor = 0xff6b6b; // Red for tension

  const arrowHelper = new THREE.ArrowHelper(
    forceDirection,
    bracketPos,
    arrowLength,
    arrowColor,
    0.3,
    0.2
  );

  vectorGroup.add(arrowHelper);

  // MOMENT (TORQUE) VISUALIZATION
  // Show as a curved arrow
  const momentGeometry = new THREE.TorusGeometry(1.5, 0.15, 8, 16);
  const momentMaterial = new THREE.MeshStandardMaterial({
    color: 0x4f46e5,
    emissive: 0x4f46e5,
    emissiveIntensity: 0.3,
  });
  const momentMesh = new THREE.Mesh(momentGeometry, momentMaterial);
  momentMesh.position.copy(bracketPos);
  momentMesh.rotation.x = Math.PI / 4;

  vectorGroup.add(momentMesh);

  return vectorGroup;
}

/**
 * Visualize tooth movement progression
 */
export function createMovementPathVisualization(
  tooth: Tooth,
  targetDisplacement: any,
  scene: THREE.Scene
): THREE.Group {
  const pathGroup = new THREE.Group();
  pathGroup.name = `path-${tooth.id}`;

  const { width, height, depth } = tooth.size;
  const isUpper = tooth.arch === 'upper';
  const sign = isUpper ? -1 : 1;

  const curvatureRadius = isUpper ? 22 : 19.5;
  const archDepth = isUpper ? 23 : 21.0;
  const theta = (tooth.archPosition - 0.5) * Math.PI * 0.82;

  const baseX = Math.sin(theta) * curvatureRadius;
  const baseZ = (Math.cos(theta) - 1.0) * archDepth + 8;
  const baseY = isUpper ? 4.5 : -4.5;

  // Current position
  const currentPos = new THREE.Vector3(
    baseX + (tooth.displacement?.x || 0),
    baseY + (tooth.displacement?.y || 0),
    baseZ + (tooth.displacement?.z || 0)
  );

  // Target position
  const targetPos = new THREE.Vector3(
    baseX + targetDisplacement.x,
    baseY + targetDisplacement.y,
    baseZ + targetDisplacement.z
  );

  // Draw path line
  const pathGeometry = new THREE.BufferGeometry();
  pathGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([currentPos.x, currentPos.y, currentPos.z, targetPos.x, targetPos.y, targetPos.z]),
      3
    )
  );

  const pathMaterial = new THREE.LineBasicMaterial({
    color: 0x6ee7b7,
    linewidth: 2,
    transparent: true,
    opacity: 0.6,
    dashSize: 0.5,
    gapSize: 0.3,
  });

  const pathLine = new THREE.Line(pathGeometry, pathMaterial);
  pathGroup.add(pathLine);

  // Target position marker
  const targetGeo = new THREE.SphereGeometry(0.5, 8, 8);
  const targetMat = new THREE.MeshStandardMaterial({
    color: 0xa78bfa,
    emissive: 0xa78bfa,
    emissiveIntensity: 0.5,
  });
  const targetMarker = new THREE.Mesh(targetGeo, targetMat);
  targetMarker.position.copy(targetPos);

  pathGroup.add(targetMarker);

  return pathGroup;
}
