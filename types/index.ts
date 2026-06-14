/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface Force3D {
  fx: number;
  fy: number;
  fz: number;
}

export interface Moment3D {
  mx: number;
  my: number;
  mz: number;
}

export interface ToothSize {
  width: number;
  height: number;
  depth: number;
  rootLength: number;
}

export interface BracketSpec {
  enabled: boolean;
  type: "conventional" | "self-ligating" | "lingual" | "aligner-attachment";
  torque: number; // degrees
  tip: number; // degrees
  inOut: number; // mm
  heightOffset: number; // mm
  mesioDistalOffset: number; // mm
  slotSize: "0.018" | "0.022";
}

export interface Displacement {
  x: number; // mm
  y: number; // mm
  z: number; // mm
  pitch: number; // degrees (tipping bucco-lingually)
  yaw: number; // degrees (rotation around vertical axis)
  roll: number; // degrees (torque)
}

export interface Tooth {
  id: string; // e.g., "UR1", "LL8"
  fdi: number; // FDI notation (11-18 upper right, 21-28 upper left, etc.)
  name: string; // e.g., "Upper Right Central Incisor"
  type: "incisor" | "canine" | "premolar" | "molar";
  arch: "upper" | "lower";
  archPosition: number; // 0-1 along arch curve
  size: ToothSize;
  bracket?: BracketSpec;
  displacement: Displacement; // Current movement
  treatmentOffset: Displacement; // Planned movement
  forces: Force3D; // Applied forces (grams converted to Newtons)
  moments: Moment3D; // Applied moments
  centerOfResistance: Vector3D; // Calculated position
  pdlStress: number; // 0-1 normalized stress
  isExtracted: boolean;
  rootResorption: number; // 0-1
}

export interface TAD {
  id: string;
  x: number;
  y: number;
  z: number;
  arch: "upper" | "lower";
  location: "buccal" | "palatal" | "infrazygomatic" | "mandibular-buccal" | "interradicular";
  diameter: number; // mm
  length: number; // mm
  attachedToothIds: string[]; // Teeth this TAD applies force to
}

export interface ForceElastic {
  id: string;
  fromToothId: string;
  toToothId?: string; // Optional: for tooth-to-tooth elastics
  fromTadId?: string; // Optional: for TAD elastics
  type: "class-ii" | "class-iii" | "vertical" | "crossbite" | "box" | "triangular";
  force: number; // ounces (oz)
  color: string; // hex color
}

export interface Archwire {
  id: string;
  enabled: boolean;
  arch: "upper" | "lower";
  material: "NiTi" | "CopperNiTi" | "TMA" | "StainlessSteel";
  size: string; // e.g., "0.014", "0.019x0.025"
  engagement: "full" | "partial" | "bypass"; // Engagement level
  force: number; // grams-force
}

export interface BiomechanicsState {
  teeth: Tooth[];
  tads: TAD[];
  elastics: ForceElastic[];
  archwires: Archwire[];
  simulationTime: number; // days
  totalForce: number; // Total force applied
}

export interface Treatment {
  id: string;
  name: string;
  description: string;
  extractionSites: string[]; // Tooth IDs to extract
  appliances: {
    brackets: BracketSpec[];
    archwires: Archwire[];
    elastics: ForceElastic[];
    tads: TAD[];
  };
  timeline: number; // months
}

export interface MaloclusionPreset {
  id: string;
  name: string;
  category: "class-i" | "class-ii" | "class-iii" | "open-bite" | "deep-bite" | "crossbite" | "other";
  severity: "mild" | "moderate" | "severe";
  initialTeethState: Tooth[];
  description: string;
}
