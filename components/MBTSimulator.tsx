'use client';

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback } from 'react';
import MBTBracketWireScene from '@/components/MBTBracketWireScene';
import { Tooth, Archwire, BiomechanicsState } from '@/types';
import {
  getMBTPrescription,
  getMBTTargetPosition,
} from '@/utils/wireRectangleMechanics';
import { getMBTPrescription as getMBTPrescriptionFromDB } from '@/utils/mbtSystem';

interface MBTSimulatorProps {
  initialState?: BiomechanicsState;
}

export default function MBTSimulator({ initialState }: MBTSimulatorProps) {
  const [teeth, setTeeth] = useState<Tooth[]>(
    initialState?.teeth || generateDefaultTeethWithMBT()
  );
  const [upperWire, setUpperWire] = useState<Archwire>({
    id: 'wire-upper',
    enabled: true,
    arch: 'upper',
    material: 'NiTi',
    size: '0.014',
    engagement: 'full',
    force: 100,
  });
  const [lowerWire, setLowerWire] = useState<Archwire>({
    id: 'wire-lower',
    enabled: true,
    arch: 'lower',
    material: 'NiTi',
    size: '0.014',
    engagement: 'full',
    force: 100,
  });
  const [selectedToothId, setSelectedToothId] = useState<string | null>(null);
  const [showForceVectors, setShowForceVectors] = useState(true);
  const [showMovementPaths, setShowMovementPaths] = useState(true);
  const [showEngagementLevel, setShowEngagementLevel] = useState(true);
  const [simulationSpeed, setSimulationSpeed] = useState(1);
  const [isSimulating, setIsSimulating] = useState(false);

  const selectedTooth = teeth.find((t) => t.id === selectedToothId);

  const handleApplyMBT = useCallback(() => {
    // Apply MBT prescription to all teeth
    const updatedTeeth = teeth.map((tooth) => {
      const prescription = getMBTPrescriptionFromDB(tooth.id);
      return {
        ...tooth,
        bracket: {
          ...tooth.bracket,
          enabled: true,
          torque: prescription.torque,
          tip: prescription.tip,
          inOut: prescription.inOut,
        } as any,
      };
    });

    setTeeth(updatedTeeth);
  }, [teeth]);

  const handleApplyWire = useCallback(
    (arch: 'upper' | 'lower', material: string, size: string) => {
      const wire: Archwire = {
        id: `wire-${arch}`,
        enabled: true,
        arch,
        material: material as any,
        size,
        engagement: 'full',
        force: 100,
      };

      if (arch === 'upper') {
        setUpperWire(wire);
      } else {
        setLowerWire(wire);
      }
    },
    []
  );

  const handleSimulateMovement = useCallback(() => {
    if (!selectedTooth) return;

    // Simulate tooth movement toward MBT target
    const targetPos = getMBTTargetPosition(selectedTooth);

    setTeeth((prevTeeth) =>
      prevTeeth.map((tooth) => {
        if (tooth.id !== selectedToothId) return tooth;

        // Move tooth incrementally toward target
        const newDisplacement = {
          x: (tooth.displacement?.x || 0) + (targetPos.displacement.x - (tooth.displacement?.x || 0)) * 0.1,
          y: (tooth.displacement?.y || 0) + (targetPos.displacement.y - (tooth.displacement?.y || 0)) * 0.1,
          z: (tooth.displacement?.z || 0) + (targetPos.displacement.z - (tooth.displacement?.z || 0)) * 0.1,
          pitch: (tooth.displacement?.pitch || 0) + (targetPos.displacement.pitch - (tooth.displacement?.pitch || 0)) * 0.1,
          yaw: (tooth.displacement?.yaw || 0) + (targetPos.displacement.yaw - (tooth.displacement?.yaw || 0)) * 0.1,
          roll: (tooth.displacement?.roll || 0) + (targetPos.displacement.roll - (tooth.displacement?.roll || 0)) * 0.1,
        };

        return {
          ...tooth,
          displacement: newDisplacement,
        };
      })
    );
  }, [selectedTooth, selectedToothId]);

  const handleResetTooth = useCallback(() => {
    if (!selectedTooth) return;

    setTeeth((prevTeeth) =>
      prevTeeth.map((tooth) => {
        if (tooth.id !== selectedToothId) return tooth;

        return {
          ...tooth,
          displacement: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
        };
      })
    );
  }, [selectedTooth, selectedToothId]);

  return (
    <div className="w-full h-full bg-slate-950 text-slate-200 p-4 space-y-4">
      {/* HEADER */}
      <div className="space-y-2">
        <h1 className="text-4xl font-bold text-cyan-400">MBT Bracket & Wire System</h1>
        <p className="text-slate-400">Interactive 3D visualization of tooth movement with MBT prescription</p>
      </div>

      {/* MAIN GRID */}
      <div className="grid grid-cols-4 gap-4 h-[calc(100vh-180px)]">
        {/* LEFT PANEL - CONTROLS */}
        <div className="col-span-1 bg-slate-900 rounded-lg border border-slate-800 p-4 overflow-y-auto space-y-4">
          {/* WIRE SELECTION */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase text-cyan-400">Archwire Selection</h3>

            <div className="space-y-2">
              <label className="text-xs font-semibold">Upper Arch</label>
              <select
                value={upperWire.material}
                onChange={(e) => handleApplyWire('upper', e.target.value, upperWire.size)}
                className="w-full px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs"
              >
                <option value="NiTi">NiTi (Superelastic)</option>
                <option value="StainlessSteel">Stainless Steel</option>
                <option value="TMA">TMA</option>
                <option value="CopperNiTi">Copper NiTi</option>
              </select>

              <select
                value={upperWire.size}
                onChange={(e) => handleApplyWire('upper', upperWire.material, e.target.value)}
                className="w-full px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs"
              >
                <option value="0.012">0.012"</option>
                <option value="0.014">0.014"</option>
                <option value="0.016">0.016"</option>
                <option value="0.018">0.018"</option>
                <option value="0.019x0.025">0.019x0.025"</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold">Lower Arch</label>
              <select
                value={lowerWire.material}
                onChange={(e) => handleApplyWire('lower', e.target.value, lowerWire.size)}
                className="w-full px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs"
              >
                <option value="NiTi">NiTi (Superelastic)</option>
                <option value="StainlessSteel">Stainless Steel</option>
                <option value="TMA">TMA</option>
                <option value="CopperNiTi">Copper NiTi</option>
              </select>

              <select
                value={lowerWire.size}
                onChange={(e) => handleApplyWire('lower', lowerWire.material, e.target.value)}
                className="w-full px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs"
              >
                <option value="0.012">0.012"</option>
                <option value="0.014">0.014"</option>
                <option value="0.016">0.016"</option>
                <option value="0.018">0.018"</option>
                <option value="0.019x0.025">0.019x0.025"</option>
              </select>
            </div>
          </div>

          {/* VISUALIZATION CONTROLS */}
          <div className="space-y-2 pt-4 border-t border-slate-800">
            <h3 className="text-sm font-bold uppercase text-cyan-400">Visualization</h3>
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showForceVectors}
                onChange={(e) => setShowForceVectors(e.target.checked)}
                className="rounded"
              />
              <span className="text-xs">Show Force Vectors</span>
            </label>
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showMovementPaths}
                onChange={(e) => setShowMovementPaths(e.target.checked)}
                className="rounded"
              />
              <span className="text-xs">Show Movement Paths</span>
            </label>
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showEngagementLevel}
                onChange={(e) => setShowEngagementLevel(e.target.checked)}
                className="rounded"
              />
              <span className="text-xs">Show Engagement Level</span>
            </label>
          </div>

          {/* TOOTH CONTROLS */}
          {selectedTooth && (
            <div className="space-y-2 pt-4 border-t border-slate-800">
              <h3 className="text-sm font-bold uppercase text-cyan-400">Selected Tooth</h3>
              <div className="bg-slate-950 p-2 rounded border border-slate-700 space-y-1 text-[10px]">
                <div>
                  <span className="text-slate-400">ID:</span>
                  <span className="font-mono ml-1">{selectedTooth.id}</span>
                </div>
                <div>
                  <span className="text-slate-400">Name:</span>
                  <span className="font-mono ml-1 text-[9px]">{selectedTooth.name}</span>
                </div>
                <div>
                  <span className="text-slate-400">Type:</span>
                  <span className="font-mono ml-1 capitalize">{selectedTooth.type}</span>
                </div>
              </div>

              <button
                onClick={handleSimulateMovement}
                className="w-full px-2 py-2 bg-blue-600 hover:bg-blue-700 rounded text-xs font-semibold transition-all"
              >
                Move to MBT Target
              </button>
              <button
                onClick={handleResetTooth}
                className="w-full px-2 py-2 bg-slate-700 hover:bg-slate-600 rounded text-xs font-semibold transition-all"
              >
                Reset Position
              </button>
            </div>
          )}

          {/* APPLY MBT */}
          <button
            onClick={handleApplyMBT}
            className="w-full px-2 py-3 bg-cyan-600 hover:bg-cyan-700 rounded text-xs font-bold uppercase transition-all mt-4"
          >
            Apply MBT Prescription
          </button>
        </div>

        {/* CENTER - 3D VISUALIZATION */}
        <div className="col-span-3">
          <MBTBracketWireScene
            teeth={teeth}
            upperWire={upperWire}
            lowerWire={lowerWire}
            selectedToothId={selectedToothId}
            onSelectTooth={setSelectedToothId}
            showForceVectors={showForceVectors}
            showMovementPaths={showMovementPaths}
            showEngagementLevel={showEngagementLevel}
          />
        </div>
      </div>
    </div>
  );
}

function generateDefaultTeethWithMBT(): Tooth[] {
  const toothData = [
    { id: 'UR1', fdi: 11, name: 'Upper Right Central', type: 'incisor', pos: 0.7 },
    { id: 'UR2', fdi: 12, name: 'Upper Right Lateral', type: 'incisor', pos: 0.6 },
    { id: 'UR3', fdi: 13, name: 'Upper Right Canine', type: 'canine', pos: 0.5 },
    { id: 'UR4', fdi: 14, name: 'Upper Right P1', type: 'premolar', pos: 0.4 },
    { id: 'UR5', fdi: 15, name: 'Upper Right P2', type: 'premolar', pos: 0.3 },
    { id: 'UR6', fdi: 16, name: 'Upper Right M1', type: 'molar', pos: 0.2 },
    { id: 'UL1', fdi: 21, name: 'Upper Left Central', type: 'incisor', pos: 0.7 },
    { id: 'UL2', fdi: 22, name: 'Upper Left Lateral', type: 'incisor', pos: 0.6 },
    { id: 'UL3', fdi: 23, name: 'Upper Left Canine', type: 'canine', pos: 0.5 },
    { id: 'UL4', fdi: 24, name: 'Upper Left P1', type: 'premolar', pos: 0.4 },
    { id: 'UL5', fdi: 25, name: 'Upper Left P2', type: 'premolar', pos: 0.3 },
    { id: 'UL6', fdi: 26, name: 'Upper Left M1', type: 'molar', pos: 0.2 },
    { id: 'LR1', fdi: 41, name: 'Lower Right Central', type: 'incisor', pos: 0.7 },
    { id: 'LR2', fdi: 42, name: 'Lower Right Lateral', type: 'incisor', pos: 0.6 },
    { id: 'LR3', fdi: 43, name: 'Lower Right Canine', type: 'canine', pos: 0.5 },
    { id: 'LR4', fdi: 44, name: 'Lower Right P1', type: 'premolar', pos: 0.4 },
    { id: 'LR5', fdi: 45, name: 'Lower Right P2', type: 'premolar', pos: 0.3 },
    { id: 'LR6', fdi: 46, name: 'Lower Right M1', type: 'molar', pos: 0.2 },
    { id: 'LL1', fdi: 31, name: 'Lower Left Central', type: 'incisor', pos: 0.7 },
    { id: 'LL2', fdi: 32, name: 'Lower Left Lateral', type: 'incisor', pos: 0.6 },
    { id: 'LL3', fdi: 33, name: 'Lower Left Canine', type: 'canine', pos: 0.5 },
    { id: 'LL4', fdi: 34, name: 'Lower Left P1', type: 'premolar', pos: 0.4 },
    { id: 'LL5', fdi: 35, name: 'Lower Left P2', type: 'premolar', pos: 0.3 },
    { id: 'LL6', fdi: 36, name: 'Lower Left M1', type: 'molar', pos: 0.2 },
  ];

  return toothData.map((data) => {
    const isUpper = data.id.startsWith('U');
    const prescription = getMBTPrescriptionFromDB(data.id);

    const sizeMap = {
      incisor: { width: 8, height: 9, depth: 6, rootLength: 13 },
      canine: { width: 7, height: 10, depth: 7, rootLength: 16 },
      premolar: { width: 7, height: 8, depth: 8, rootLength: 14 },
      molar: { width: 10, height: 7, depth: 9, rootLength: 12 },
    };

    return {
      id: data.id,
      fdi: data.fdi,
      name: data.name,
      type: data.type as any,
      arch: isUpper ? 'upper' : 'lower',
      archPosition: data.pos,
      size: sizeMap[data.type as keyof typeof sizeMap],
      bracket: {
        enabled: true,
        type: 'conventional',
        torque: prescription.torque,
        tip: prescription.tip,
        inOut: prescription.inOut,
        heightOffset: 0,
        mesioDistalOffset: 0,
        slotSize: '0.022',
      },
      displacement: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
      treatmentOffset: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
      forces: { fx: 0, fy: 0, fz: 0 },
      moments: { mx: 0, my: 0, mz: 0 },
      centerOfResistance: { x: 0, y: 0, z: 0 },
      pdlStress: 0,
      isExtracted: false,
      rootResorption: 0,
    };
  });
}
