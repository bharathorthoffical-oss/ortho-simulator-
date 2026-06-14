/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * MBT BRACKET PRESCRIPTION DATABASE
 * Based on Andrews' original MBT system
 * Values: Torque (°), Tip (°), In-Out (mm)
 */

export const MBT_PRESCRIPTIONS = {
  // MAXILLARY (UPPER) TEETH
  upper: {
    incisors: {
      central: { torque: 17, tip: 5, inOut: 6.5 },  // UR1, UL1
      lateral: { torque: 12, tip: 8, inOut: 5 },    // UR2, UL2
    },
    canine: {
      torque: 8, tip: 13, inOut: 7,                 // UR3, UL3
    },
    premolars: {
      first: { torque: 4, tip: 6, inOut: 8 },       // UR4, UL4
      second: { torque: -2, tip: 9, inOut: 8 },     // UR5, UL5
    },
    molars: {
      first: { torque: -14, tip: -9, inOut: 8 },    // UR6, UL6
      second: { torque: -14, tip: -9, inOut: 8 },   // UR7, UL7
    },
  },
  // MANDIBULAR (LOWER) TEETH
  lower: {
    incisors: {
      central: { torque: -6, tip: -5, inOut: -7 },  // LR1, LL1
      lateral: { torque: -11, tip: -7, inOut: -8 }, // LR2, LL2
    },
    canine: {
      torque: -13, tip: -13, inOut: -7.5,           // LR3, LL3
    },
    premolars: {
      first: { torque: -7, tip: -6, inOut: -8 },    // LR4, LL4
      second: { torque: -8, tip: -2, inOut: -8 },   // LR5, LL5
    },
    molars: {
      first: { torque: -20, tip: -9, inOut: -8 },   // LR6, LL6
      second: { torque: -20, tip: -9, inOut: -8 },  // LR7, LL7
    },
  },
};

/**
 * Get MBT prescription for a specific tooth
 */
export function getMBTPrescription(
  toothId: string
): { torque: number; tip: number; inOut: number } {
  const arch = toothId.startsWith('U') ? 'upper' : 'lower';
  const side = toothId[1]; // R or L
  const position = parseInt(toothId[2]);

  const prescriptions = MBT_PRESCRIPTIONS[arch as 'upper' | 'lower'];

  if (position === 1) return prescriptions.incisors.central;
  if (position === 2) return prescriptions.incisors.lateral;
  if (position === 3) return prescriptions.canine;
  if (position === 4) return prescriptions.premolars.first;
  if (position === 5) return prescriptions.premolars.second;
  if (position === 6) return prescriptions.molars.first;
  if (position === 7) return prescriptions.molars.second;
  if (position === 8) return prescriptions.molars.second;

  return { torque: 0, tip: 0, inOut: 0 };
}

/**
 * BRACKET SLOT CONFIGURATION
 */
export const BRACKET_SLOTS = {
  '0.018': {
    width: 0.018, // inches = 0.457 mm
    depth: 0.025, // inches = 0.635 mm
    tolerance: 0.002, // inches = 0.051 mm
  },
  '0.022': {
    width: 0.022,  // inches = 0.559 mm
    depth: 0.028,  // inches = 0.711 mm
    tolerance: 0.003, // inches = 0.076 mm
  },
};

/**
 * WIRE SPECIFICATIONS
 * Stiffness values in grams per mm deflection
 */
export const WIRE_SPECS = {
  NiTi: {
    '0.012': { stiffness: 0.3, superelastic: true, transitions: [27, 35] }, // °C
    '0.014': { stiffness: 0.5, superelastic: true, transitions: [27, 35] },
    '0.016': { stiffness: 0.8, superelastic: true, transitions: [27, 35] },
    '0.018': { stiffness: 1.2, superelastic: true, transitions: [27, 35] },
    '0.016x0.022': { stiffness: 1.5, superelastic: true, transitions: [27, 35] },
    '0.017x0.025': { stiffness: 2.0, superelastic: true, transitions: [27, 35] },
  },
  StainlessSteel: {
    '0.012': { stiffness: 0.8, superelastic: false, transitions: [] },
    '0.014': { stiffness: 1.5, superelastic: false, transitions: [] },
    '0.016': { stiffness: 2.5, superelastic: false, transitions: [] },
    '0.018': { stiffness: 4.0, superelastic: false, transitions: [] },
    '0.019x0.025': { stiffness: 8.0, superelastic: false, transitions: [] },
  },
  TMA: {
    '0.016': { stiffness: 1.2, superelastic: false, transitions: [] },
    '0.017x0.025': { stiffness: 2.8, superelastic: false, transitions: [] },
  },
  CopperNiTi: {
    '0.016': { stiffness: 0.6, superelastic: true, transitions: [35, 45] },
    '0.017x0.025': { stiffness: 1.6, superelastic: true, transitions: [35, 45] },
  },
};

/**
 * BINDING AND FRICTION PARAMETERS
 */
export const BINDING_FRICTION = {
  metalBracket: {
    static: 0.15,  // Static friction coefficient
    kinetic: 0.1,  // Kinetic friction coefficient
    bindingResistance: 50, // grams
  },
  ceramicBracket: {
    static: 0.2,
    kinetic: 0.12,
    bindingResistance: 75, // grams
  },
  ligature: {
    elastic: {
      resistance: 30,  // grams
      lossFactor: 0.05, // 5% force loss per day
    },
    wire: {
      resistance: 20,
      lossFactor: 0.02,
    },
  },
};

/**
 * TOOTH MOVEMENT RATES (mm/month)
 * Based on clinical observations
 */
export const MOVEMENT_RATES = {
  translation: {
    optimal: { rate: 1.0, minForce: 50, maxForce: 150 }, // grams
    alveolarBone: { rate: 0.5, minForce: 20, maxForce: 200 },
  },
  rotation: {
    optimal: { rate: 5, minMoment: 50, maxMoment: 200 }, // degrees/month
    slow: { rate: 2, minMoment: 200, maxMoment: 500 },
  },
  intrusion: {
    rate: 0.3, // Very slow due to PDL compression
    minForce: 25,
    maxForce: 75,
  },
  extrusion: {
    rate: 0.8,
    minForce: 50,
    maxForce: 200,
  },
};

/**
 * SLOT PLAY AND CLEARANCE
 * Determines when tooth movement occurs
 */
export const SLOT_CLEARANCES = {
  '0.018': {
    roundWire: {
      '0.012': { clearance: 0.006, plays: 'free' },    // 0.457 - 0.305 = 0.152
      '0.014': { clearance: 0.004, plays: 'free' },
      '0.016': { clearance: 0.002, plays: 'snug' },    // Getting tight
      '0.018': { clearance: 0.0, plays: 'full' },      // Full engagement
    },
    rectangularWire: {
      '0.016x0.022': { clearance: 0.002, plays: 'snug' },
      '0.017x0.025': { clearance: 0.0, plays: 'full' },
    },
  },
  '0.022': {
    roundWire: {
      '0.012': { clearance: 0.01, plays: 'free' },
      '0.014': { clearance: 0.008, plays: 'free' },
      '0.016': { clearance: 0.006, plays: 'free' },
      '0.018': { clearance: 0.004, plays: 'free' },
      '0.020': { clearance: 0.002, plays: 'snug' },
      '0.022': { clearance: 0.0, plays: 'full' },
    },
    rectangularWire: {
      '0.016x0.022': { clearance: 0.0, plays: 'full' },
      '0.017x0.025': { clearance: 0.0, plays: 'full' },
    },
  },
};

/**
 * Calculate wire stiffness
 */
export function getWireStiffness(
  material: string,
  size: string
): number {
  const specs = WIRE_SPECS[material as keyof typeof WIRE_SPECS];
  if (!specs || !specs[size as keyof typeof specs]) {
    return 1.0; // Default stiffness
  }
  return specs[size as keyof typeof specs].stiffness;
}

/**
 * Calculate slot engagement
 */
export function getSlotEngagement(
  bracketSlot: string,
  wireSize: string
): 'free' | 'snug' | 'full' {
  const clearances = SLOT_CLEARANCES[bracketSlot as keyof typeof SLOT_CLEARANCES];
  if (!clearances) return 'free';

  // Check rectangular wires first
  if (wireSize.includes('x')) {
    const rect = clearances.rectangularWire as Record<string, any>;
    if (rect[wireSize]) return rect[wireSize].plays;
  }

  // Check round wires
  const round = clearances.roundWire as Record<string, any>;
  if (round[wireSize]) return round[wireSize].plays;

  return 'free';
}
