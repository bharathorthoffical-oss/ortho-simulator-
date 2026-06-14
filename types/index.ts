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
  torque: number;
  tip: number;
  inOut: number;
  heightOffset: number;
  mesioDistalOffset: number;
  slotSize: "0.018" | "0.022";
}

export interface Displacement {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
}

export interface Tooth {
  id: string;
  fdi: number;
  name: string;
  type: "incisor" | "canine" | "premolar" | "molar";
  arch: "upper" | "lower";
  archPosition: number;
  size: ToothSize;
  bracket?: BracketSpec;
  displacement: Displacement;
  treatmentOffset: Displacement;
  forces: Force3D;
  moments: Moment3D;
  centerOfResistance: Vector3D;
  pdlStress: number;
  isExtracted: boolean;
  rootResorption: number;
}

export interface TAD {
  id: string;
  x: number;
  y: number;
  z: number;
  arch: "upper" | "lower";
  location: "buccal" | "palatal" | "infrazygomatic" | "mandibular-buccal" | "interradicular";
  diameter: number;
  length: number;
  attachedToothIds: string[];
}

export interface ForceElastic {
  id: string;
  fromToothId: string;
  toToothId?: string;
  fromTadId?: string;
  type: "class-ii" | "class-iii" | "vertical" | "crossbite" | "box" | "triangular";
  force: number;
  color: string;
}

export interface Archwire {
  id: string;
  enabled: boolean;
  arch: "upper" | "lower";
  material: "NiTi" | "CopperNiTi" | "TMA" | "StainlessSteel";
  size: string;
  engagement: "full" | "partial" | "bypass";
  force: number;
}

export interface BiomechanicsState {
  teeth: Tooth[];
  tads: TAD[];
  elastics: ForceElastic[];
  archwires: Archwire[];
  simulationTime: number;
  totalForce: number;
}

export interface Treatment {
  id: string;
  name: string;
  description: string;
  extractionSites: string[];
  appliances: {
    brackets: BracketSpec[];
    archwires: Archwire[];
    elastics: ForceElastic[];
    tads: TAD[];
  };
  timeline: number;
}

export interface MaloclusionPreset {
  id: string;
  name: string;
  category: "class-i" | "class-ii" | "class-iii" | "open-bite" | "deep-bite" | "crossbite" | "other";
  severity: "mild" | "moderate" | "severe";
  initialTeethState: Tooth[];
  description: string;
}
