/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Tooth, Force3D, Moment3D, Vector3D, BiomechanicsState } from "@/types";

const PDL_STIFFNESS = {
  axial: 0.98,
  shear: 0.45,
  rotational: 0.00024,
};

const BONE_RESISTANCE = 0.85;
const FORCE_DECAY_RATE = 0.95;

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

export function calculateToothDisplacement(
  tooth: Tooth,
  forceVector: Force3D,
  momentVector: Moment3D,
  timeInDays: number
): Displacement {
  const forceMagnitude = Math.sqrt(
    forceVector.fx ** 2 + forceVector.fy ** 2 + forceVector.fz ** 2
  );

  const momentMagnitude = Math.sqrt(
    momentVector.mx ** 2 + momentVector.my ** 2 + momentVector.mz ** 2
  );

  const decayFactor = Math.pow(FORCE_DECAY_RATE, timeInDays);

  const translationFactor = decayFactor / PDL_STIFFNESS.shear;
  const rotationFactor = decayFactor / PDL_STIFFNESS.rotational;

  const dailyMovementFactor = 0.033;
  const timeEffect = Math.min(timeInDays * dailyMovementFactor, 3);

  return {
    x: (forceVector.fx * translationFactor * timeEffect) / 100,
    y: (forceVector.fy * translationFactor * timeEffect) / 100,
    z: (forceVector.fz * translationFactor * timeEffect) / 100,
    pitch: (momentVector.my * rotationFactor * timeEffect) / 100,
    yaw: (momentVector.mz * rotationFactor * timeEffect) / 100,
    roll: (momentVector.mx * rotationFactor * timeEffect) / 100,
  };
}

export function calculatePDLStress(tooth: Tooth, forceVector: Force3D): number {
  const forceMagnitude = Math.sqrt(
    forceVector.fx ** 2 + forceVector.fy ** 2 + forceVector.fz ** 2
  );

  const { width, depth, rootLength } = tooth.size;
  const rootContactArea = width * rootLength * 0.8;

  const forceInNewtons = forceMagnitude / 102.04;
  const stressInMPa = (forceInNewtons * 1000) / rootContactArea;

  const optimalMinStress = 0.05;
  const optimalMaxStress = 0.2;

  const normalizedStress = (stressInMPa - optimalMinStress) / (optimalMaxStress - optimalMinStress);
  return Math.max(0, Math.min(1, normalizedStress));
}

export function calculateMomentToForceRatio(momentVector: Moment3D, forceVector: Force3D): number {
  const forceMagnitude = Math.sqrt(
    forceVector.fx ** 2 + forceVector.fy ** 2 + forceVector.fz ** 2
  );
  const momentMagnitude = Math.sqrt(
    momentVector.mx ** 2 + momentVector.my ** 2 + momentVector.mz ** 2
  );

  if (forceMagnitude === 0) return 0;

  return momentMagnitude / (forceMagnitude * 10);
}

export function calculateAnchorageLoss(
  anchorageTeeth: Tooth[],
  forceVector: Force3D,
  numAnchorageUnits: number
): number {
  if (numAnchorageUnits === 0) return 0;

  const forceMagnitude = Math.sqrt(
    forceVector.fx ** 2 + forceVector.fy ** 2 + forceVector.fz ** 2
  );

  const baseAnchorageLoss = forceMagnitude * 0.1;
  const anchorageReduction = 1 - (numAnchorageUnits - 1) * 0.2;

  return Math.max(0, baseAnchorageLoss * anchorageReduction);
}

export function convertOuncesToGrams(oz: number): number {
  return oz * 28.35;
}

export function convertGramsToNewtons(grams: number): number {
  return grams * 0.00981;
}

export function convertNewtonsToDynes(newtons: number): number {
  return newtons * 100000;
}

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

  const stressExposure = pdlStress * (simulationTime / 365);
  const rootResorption = Math.min(0.15, stressExposure * 0.05);

  return {
    displacement: {
      x: (tooth.displacement?.x || 0) + displacement.x,
      y: (tooth.displacement?.y || 0) + displacement.y,
      z: (tooth.displacement?.z || 0) + displacement.z,
      pitch: (tooth.displacement?.pitch || 0) + displacement.pitch,
      yaw: (tooth.displacement?.yaw || 0) + displacement.yaw,
      roll: (tooth.displacement?.roll || 0) + displacement.roll,
    },
    pdlStress,
    rootResorption,
  };
}

export function updateBiomechanicsState(
  state: BiomechanicsState,
  timeIncrement: number
): BiomechanicsState {
  const updatedTeeth = state.teeth.map((tooth) => {
    let totalForce: Force3D = { fx: 0, fy: 0, fz: 0 };
    let totalMoment: Moment3D = { mx: 0, my: 0, mz: 0 };

    state.elastics.forEach((elastic) => {
      if (elastic.toToothId === tooth.id) {
        const forceAmount = convertOuncesToGrams(elastic.force);
        totalForce.fx += forceAmount * 0.1;
        totalForce.fy += forceAmount * 0.5;
        totalForce.fz += forceAmount * 0.1;
      }
    });

    state.archwires.forEach((wire) => {
      if (tooth.arch === wire.arch && !tooth.isExtracted) {
        const wireForce = convertOuncesToGrams(wire.force || 100);
        if (tooth.bracket?.slotSize === wire.size) {
          totalForce.fx += wireForce * 0.05;
          totalForce.fy += wireForce * 0.02;
        }
      }
    });

    const movement = simulateToothMovement(tooth, totalForce, totalMoment, timeIncrement);

    return {
      ...tooth,
      ...movement,
      forces: totalForce,
      moments: totalMoment,
      centerOfResistance: calculateCenterOfResistance(tooth),
    } as Tooth;
  });

  return {
    ...state,
    teeth: updatedTeeth,
    simulationTime: state.simulationTime + timeIncrement,
  };
}

interface Displacement {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
}
