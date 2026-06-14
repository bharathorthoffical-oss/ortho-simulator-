/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Tooth, Force3D, Moment3D, Vector3D, BiomechanicsState } from "../types";

/**
 * PDL (Periodontal Ligament) Stiffness Constants
 * Based on clinical orthodontic literature
 */
const PDL_STIFFNESS = {
  axial: 0.98, // N/mm (intrusion/extrusion)
  shear: 0.45, // N/mm (translation)
  rotational: 0.00024, // N*mm/degree (rotation)
};

const BONE_RESISTANCE = 0.85; // Resistance factor 0-1
const FORCE_DECAY_RATE = 0.95; // Force effectiveness decay per day

/**
 * Calculate Center of Resistance (CRes)
 * For a single-rooted tooth:
 * CRes ≈ 1/3 distance from apex along root length
 */
export function calculateCenterOfResistance(tooth: Tooth): Vector3D {
  const { size } = tooth;
  const isUpper = tooth.arch === "upper";
  const sign = isUpper ? 1 : -1;

  return {
    x: 0,
    y: (size.height / 2 - size.rootLength / 3) * sign,
    z: 0,
  };
}

/**
 * Calculate expected tooth displacement based on applied forces
 * Using simplified linear elasticity model
 */
export function calculateToothDisplacement(
  tooth: Tooth,
  forceVector: Force3D,
  momentVector: Moment3D,
  timeInDays: number
): Displacement {
  // Force magnitude
  const forceMagnitude = Math.sqrt(
    forceVector.fx ** 2 + forceVector.fy ** 2 + forceVector.fz ** 2
  );

  // Moment magnitude
  const momentMagnitude = Math.sqrt(
    momentVector.mx ** 2 + momentVector.my ** 2 + momentVector.mz ** 2
  );

  // Apply force decay over time (biological response)
  const decayFactor = Math.pow(FORCE_DECAY_RATE, timeInDays);

  // Displacement calculation (simplified finite element approach)
  // Displacement = Force / Stiffness * Time Factor
  const translationFactor = decayFactor / PDL_STIFFNESS.shear;
  const rotationFactor = decayFactor / PDL_STIFFNESS.rotational;

  // Time-based movement (approximately 1mm per month = 0.033mm per day)
  const dailyMovementFactor = 0.033;
  const timeEffect = Math.min(timeInDays * dailyMovementFactor, 3); // Max 3mm per force application

  return {
    x: (forceVector.fx * translationFactor * timeEffect) / 100, // Convert to mm
    y: (forceVector.fy * translationFactor * timeEffect) / 100,
    z: (forceVector.fz * translationFactor * timeEffect) / 100,
    pitch: (momentVector.my * rotationFactor * timeEffect) / 100, // degrees
    yaw: (momentVector.mz * rotationFactor * timeEffect) / 100,
    roll: (momentVector.mx * rotationFactor * timeEffect) / 100,
  };
}

/**
 * Calculate PDL Stress (Periodontal Ligament Stress)
 * Normalized to 0-1 scale
 * Optimal orthodontic force: 0.05-0.1 MPa for incisors, 0.1-0.15 MPa for molars
 */
export function calculatePDLStress(tooth: Tooth, forceVector: Force3D): number {
  const forceMagnitude = Math.sqrt(
    forceVector.fx ** 2 + forceVector.fy ** 2 + forceVector.fz ** 2
  );

  // Approximate contact area (mm²)
  const { width, depth, rootLength } = tooth.size;
  const rootContactArea = width * rootLength * 0.8; // ~80% of root surface in contact

  // Stress = Force / Area (in MPa)
  // Convert grams to Newtons: 1N = 102.04 grams
  const forceInNewtons = forceMagnitude / 102.04;
  const stressInMPa = (forceInNewtons * 1000) / rootContactArea; // Convert to MPa

  // Normalize to 0-1 scale
  // 0.05 MPa = 0, 0.2 MPa = 1 (normalized range)
  const optimalMinStress = 0.05;
  const optimalMaxStress = 0.2;

  const normalizedStress = (stressInMPa - optimalMinStress) / (optimalMaxStress - optimalMinStress);
  return Math.max(0, Math.min(1, normalizedStress));
}

/**
 * Apply Moment-to-Force Ratio (M:F ratio)
 * Determines type of tooth movement
 * M:F = 0: Pure translation
 * M:F = 1: Uncontrolled tipping
 * M:F = 0.5: Controlled tipping
 * M:F > 1: Root movement
 */
export function calculateMomentToForceRatio(momentVector: Moment3D, forceVector: Force3D): number {
  const forceMagnitude = Math.sqrt(
    forceVector.fx ** 2 + forceVector.fy ** 2 + forceVector.fz ** 2
  );
  const momentMagnitude = Math.sqrt(
    momentVector.mx ** 2 + momentVector.my ** 2 + momentVector.mz ** 2
  );

  if (forceMagnitude === 0) return 0;

  // M:F ratio (normalized)
  return momentMagnitude / (forceMagnitude * 10); // 10 is CRes distance factor
}

/**
 * Calculate Anchorage Loss
 * When reciprocal forces are applied, anchorage teeth move
 */
export function calculateAnchorageLoss(
  anchorageTeeth: Tooth[],
  forceVector: Force3D,
  numAnchorageUnits: number
): number {
  if (numAnchorageUnits === 0) return 0;

  const forceMagnitude = Math.sqrt(
    forceVector.fx ** 2 + forceVector.fy ** 2 + forceVector.fz ** 2
  );

  // Simplified anchorage loss calculation
  // Each additional anchorage unit reduces loss by ~20%
  const baseAnchorageLoss = forceMagnitude * 0.1; // 10% of force
  const anchorageReduction = 1 - (numAnchorageUnits - 1) * 0.2;

  return Math.max(0, baseAnchorageLoss * anchorageReduction);
}

/**
 * Convert Orthodontic Force Units
 * 1 ounce (oz) = 28.35 grams (g) = 0.278 Newtons (N)
 */
export function convertOuncesToGrams(oz: number): number {
  return oz * 28.35;
}

export function convertGramsToNewtons(grams: number): number {
  return grams * 0.00981; // 1 gram = 0.00981 N
}

export function convertNewtonsToDynes(newtons: number): number {
  return newtons * 100000; // 1 N = 100,000 dynes
}

/**
 * Simulate tooth movement over time
 * Main biomechanics engine
 */
export function simulateToothMovement(
  tooth: Tooth,
  forceVector: Force3D,
  momentVector: Moment3D,
  simulationTime: number
): Partial<Tooth> {
  const displacement = calculateToothDisplacement(
    tooth,
    forceVector,
    momentVector,
    simulationTime
  );

  const pdlStress = calculatePDLStress(tooth, forceVector);
  const mFRatio = calculateMomentToForceRatio(momentVector, forceVector);

  // Root resorption increases with prolonged high stress
  const stressExposure = pdlStress * (simulationTime / 365); // Normalized by year
  const rootResorption = Math.min(0.15, stressExposure * 0.05); // Max 15% resorption

  return {
    displacement: {
      x: (tooth.displacement.x || 0) + displacement.x,
      y: (tooth.displacement.y || 0) + displacement.y,
      z: (tooth.displacement.z || 0) + displacement.z,
      pitch: (tooth.displacement.pitch || 0) + displacement.pitch,
      yaw: (tooth.displacement.yaw || 0) + displacement.yaw,
      roll: (tooth.displacement.roll || 0) + displacement.roll,
    },
    pdlStress,
    rootResorption,
  };
}

/**
 * Calculate total biomechanical state
 */
export function updateBiomechanicsState(
  state: BiomechanicsState,
  timeIncrement: number // days
): BiomechanicsState {
  const updatedTeeth = state.teeth.map((tooth) => {
    // Sum all forces acting on this tooth
    let totalForce: Force3D = { fx: 0, fy: 0, fz: 0 };
    let totalMoment: Moment3D = { mx: 0, my: 0, mz: 0 };

    // Forces from elastics
    state.elastics.forEach((elastic) => {
      if (elastic.toToothId === tooth.id) {
        const forceAmount = convertOuncesToGrams(elastic.force);
        // Simplified: distribute force equally among attachment points
        totalForce.fx += forceAmount * 0.1;
        totalForce.fy += forceAmount * 0.5;
        totalForce.fz += forceAmount * 0.1;
      }
    });

    // Forces from archwires
    state.archwires.forEach((wire) => {
      if (tooth.arch === wire.arch && !tooth.isExtracted) {
        const wireForce = convertOuncesToGrams(wire.force || 100);
        if (tooth.bracket?.slotSize === wire.size) {
          // Full engagement
          totalForce.fx += wireForce * 0.05;
          totalForce.fy += wireForce * 0.02;
        }
      }
    });

    // Calculate movement
    const movement = simulateToothMovement(tooth, totalForce, totalMoment, timeIncrement);

    return {
      ...tooth,
      ...movement,
      forces: totalForce,
      moments: totalMoment,
      centerOfResistance: calculateCenterOfResistance(tooth),
    };
  });

  return {
    ...state,
    teeth: updatedTeeth,
    simulationTime: state.simulationTime + timeIncrement,
  };
}
