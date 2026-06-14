/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Tooth, Force3D, Moment3D, Displacement } from '@/types';
import {
  getMBTPrescription,
  getWireStiffness,
  getSlotEngagement,
  BINDING_FRICTION,
  MOVEMENT_RATES,
} from './mbtSystem';

/**
 * BRACKET-WIRE INTERACTION MECHANICS
 * Calculates forces and moments based on wire-bracket engagement
 */

interface BracketWireInteraction {
  slotEngagement: 'free' | 'snug' | 'full';
  bindingForce: number; // grams
  frictionForce: number; // grams
  totalResistance: number; // grams
  wireStiffness: number;
  deflectionLimit: number; // mm
}

interface ToothMovementVector {
  type: 'translation' | 'rotation' | 'tipping' | 'combined';
  magnitude: number;
  direction: Force3D;
  angularComponent: Moment3D;
  isOptimalZone: boolean;
  movementRate: number; // mm/month
}

/**
 * Calculate bracket-wire interaction
 */
export function calculateBracketWireInteraction(
  tooth: Tooth,
  wireSize: string,
  wireMaterial: string,
  bracketSlot: string,
  appliedForce: Force3D,
  appliedMoment: Moment3D
): BracketWireInteraction {
  // Slot engagement determines movement type
  const slotEngagement = getSlotEngagement(bracketSlot, wireSize);

  // Wire stiffness
  const wireStiffness = getWireStiffness(wireMaterial, wireSize);

  // Calculate binding force (wire pressing against bracket slot)
  let bindingForce = 0;
  let deflectionLimit = 0;

  if (slotEngagement === 'free') {
    // Free play - tooth can move without resistance
    bindingForce = 0;
    deflectionLimit = 2.0; // mm
  } else if (slotEngagement === 'snug') {
    // Some engagement but still loose
    bindingForce = BINDING_FRICTION.metalBracket.bindingResistance * 0.4;
    deflectionLimit = 1.0;
  } else if (slotEngagement === 'full') {
    // Full engagement - wire fully seated
    bindingForce = BINDING_FRICTION.metalBracket.bindingResistance;
    deflectionLimit = 0.2;
  }

  // Calculate friction force
  // Friction = Normal Force × Friction Coefficient
  const normalForce = bindingForce;
  const kinetic = BINDING_FRICTION.metalBracket.kinetic;
  const frictionForce = normalForce * kinetic;

  // Total resistance to movement
  const totalResistance = bindingForce + frictionForce;

  return {
    slotEngagement,
    bindingForce,
    frictionForce,
    totalResistance,
    wireStiffness,
    deflectionLimit,
  };
}

/**
 * Calculate tooth movement based on wire mechanics
 * Simulates realistic orthodontic tooth movement
 */
export function calculateToothMovementFromWire(
  tooth: Tooth,
  wireSize: string,
  wireMaterial: string,
  bracketSlot: string,
  appliedForce: Force3D,
  appliedMoment: Moment3D,
  timeInDays: number
): ToothMovementVector {
  // Get bracket-wire interaction
  const interaction = calculateBracketWireInteraction(
    tooth,
    wireSize,
    wireMaterial,
    bracketSlot,
    appliedForce,
    appliedMoment
  );

  // Calculate net force (applied force - resistance)
  const forceMagnitude = Math.sqrt(
    appliedForce.fx ** 2 + appliedForce.fy ** 2 + appliedForce.fz ** 2
  );
  const momentMagnitude = Math.sqrt(
    appliedMoment.mx ** 2 + appliedMoment.my ** 2 + appliedMoment.mz ** 2
  );

  // Net force after overcoming resistance
  const netForce = Math.max(0, forceMagnitude - interaction.totalResistance);

  // Determine movement type and rate
  let movementType: 'translation' | 'rotation' | 'tipping' | 'combined' =
    'translation';
  let movementRate = 0;
  let isOptimalZone = false;

  const { translation, rotation, tipping } = MOVEMENT_RATES;

  // TRANSLATION (Bodily Movement)
  if (netForce > 0 && interaction.slotEngagement !== 'free') {
    if (
      netForce >= translation.optimal.minForce &&
      netForce <= translation.optimal.maxForce
    ) {
      movementRate = translation.optimal.rate;
      isOptimalZone = true;
      movementType = 'translation';
    } else if (netForce > translation.alveolarBone.maxForce) {
      // Excessive force - slower movement
      movementRate = translation.alveolarBone.rate * 0.5;
      isOptimalZone = false;
    } else {
      movementRate = translation.alveolarBone.rate;
      isOptimalZone = false;
    }
  }

  // ROTATION (Moment-driven movement)
  if (momentMagnitude > 0) {
    if (
      momentMagnitude >= rotation.optimal.minMoment &&
      momentMagnitude <= rotation.optimal.maxMoment
    ) {
      movementRate = rotation.optimal.rate;
      isOptimalZone = true;
      movementType = 'rotation';
    } else if (momentMagnitude > rotation.slow.maxMoment) {
      movementRate = rotation.slow.rate;
      isOptimalZone = false;
      movementType = 'rotation';
    }
  }

  // COMBINED (Tooth tipping + translation)
  if (netForce > 0 && momentMagnitude > 0) {
    movementType = 'combined';
    movementRate = (translation.optimal.rate + rotation.optimal.rate) * 0.5;
  }

  // Calculate actual displacement
  // Movement rate is in mm/month, convert to per day
  const dailyMovementFactor = movementRate / 30;
  const totalMovement = dailyMovementFactor * timeInDays;

  return {
    type: movementType,
    magnitude: totalMovement,
    direction: appliedForce,
    angularComponent: appliedMoment,
    isOptimalZone,
    movementRate,
  };
}

/**
 * Get MBT TARGET POSITION for a tooth
 * This is where the tooth SHOULD be positioned according to MBT
 */
export function getMBTTargetPosition(
  tooth: Tooth
): { displacement: Displacement; targetRotation: Moment3D } {
  const prescription = getMBTPrescription(tooth.id);

  // Current bracket position vs MBT target
  const currentTorque = tooth.bracket?.torque || 0;
  const currentTip = tooth.bracket?.tip || 0;
  const currentInOut = tooth.bracket?.inOut || 0;

  // Calculate what needs to change to reach MBT prescription
  const torqueDifference = prescription.torque - currentTorque;
  const tipDifference = prescription.tip - currentTip;
  const inOutDifference = prescription.inOut - currentInOut;

  return {
    displacement: {
      x: inOutDifference,      // In-out (mesiodistal)
      y: 0,                     // Vertical (controlled by archwire)
      z: 0,
      pitch: tipDifference,     // Tipping (pitch)
      yaw: 0,
      roll: torqueDifference,   // Torque (roll)
    },
    targetRotation: {
      mx: torqueDifference,
      my: tipDifference,
      mz: 0,
    },
  };
}

/**
 * Calculate FORCE DELIVERY by archwire
 * Based on wire stiffness and tooth deflection
 */
export function calculateWireForceDelivery(
  wireSize: string,
  wireMaterial: string,
  toothDeflection: number // mm of bracket deflection from wire slot
): Force3D {
  const wireStiffness = getWireStiffness(wireMaterial, wireSize);

  // Force = Stiffness × Deflection
  // Stiffness in grams/mm, deflection in mm = Force in grams
  const deliveredForce = wireStiffness * toothDeflection * 100; // Scale factor for realistic values

  return {
    fx: deliveredForce,
    fy: 0, // Assuming deflection is in x-direction
    fz: 0,
  };
}

/**
 * Simulate INCREMENTAL tooth movement
 * Called each day/iteration
 */
export function simulateIncrementalToothMovement(
  tooth: Tooth,
  wireSize: string,
  wireMaterial: string,
  bracketSlot: string,
  targetDisplacement: Displacement,
  currentDisplacement: Displacement,
  daysElapsed: number
): Partial<Tooth> {
  // Calculate how far tooth needs to move
  const remainingX = targetDisplacement.x - (currentDisplacement.x || 0);
  const remainingY = targetDisplacement.y - (currentDisplacement.y || 0);
  const remainingZ = targetDisplacement.z - (currentDisplacement.z || 0);
  const remainingPitch = targetDisplacement.pitch - (currentDisplacement.pitch || 0);
  const remainingYaw = targetDisplacement.yaw - (currentDisplacement.yaw || 0);
  const remainingRoll = targetDisplacement.roll - (currentDisplacement.roll || 0);

  // If tooth already at target, no movement
  if (
    Math.abs(remainingX) < 0.01 &&
    Math.abs(remainingY) < 0.01 &&
    Math.abs(remainingZ) < 0.01 &&
    Math.abs(remainingPitch) < 0.1 &&
    Math.abs(remainingYaw) < 0.1 &&
    Math.abs(remainingRoll) < 0.1
  ) {
    return {};
  }

  // Create directional force based on remaining displacement
  const appliedForce: Force3D = {
    fx: remainingX * 50, // Scale to force magnitude
    fy: remainingY * 50,
    fz: remainingZ * 50,
  };

  const appliedMoment: Moment3D = {
    mx: remainingRoll * 10,
    my: remainingPitch * 10,
    mz: remainingYaw * 10,
  };

  // Calculate movement
  const movement = calculateToothMovementFromWire(
    tooth,
    wireSize,
    wireMaterial,
    bracketSlot,
    appliedForce,
    appliedMoment,
    1 // 1 day increment
  );

  // Apply movement (0.03-0.05mm per day typical)
  const dailyMovement = movement.magnitude / 30; // Convert monthly to daily

  return {
    displacement: {
      x: (currentDisplacement.x || 0) + (remainingX > 0 ? 1 : -1) * Math.min(Math.abs(remainingX), 0.05),
      y: (currentDisplacement.y || 0) + (remainingY > 0 ? 1 : -1) * Math.min(Math.abs(remainingY), 0.05),
      z: (currentDisplacement.z || 0) + (remainingZ > 0 ? 1 : -1) * Math.min(Math.abs(remainingZ), 0.05),
      pitch: (currentDisplacement.pitch || 0) + (remainingPitch > 0 ? 1 : -1) * Math.min(Math.abs(remainingPitch), 0.3),
      yaw: (currentDisplacement.yaw || 0) + (remainingYaw > 0 ? 1 : -1) * Math.min(Math.abs(remainingYaw), 0.3),
      roll: (currentDisplacement.roll || 0) + (remainingRoll > 0 ? 1 : -1) * Math.min(Math.abs(remainingRoll), 0.3),
    },
  };
}
