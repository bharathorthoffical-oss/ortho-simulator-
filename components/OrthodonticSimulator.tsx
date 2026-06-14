/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useEffect } from "react";
import OrthodonticScene from "./OrthodonticScene";
import { Tooth, TAD, ForceElastic, Archwire, BiomechanicsState } from "../types";
import { updateBiomechanicsState } from "../utils/biomechanics";

interface OrthodonticSimulatorProps {
  initialState?: BiomechanicsState;
}

export default function OrthodonticSimulator({
  initialState,
}: OrthodonticSimulatorProps) {
  const [state, setState] = useState<BiomechanicsState>(
    initialState || getDefaultState()
  );
  const [displayMode, setDisplayMode] = useState<"3d" | "transparency" | "stress" | "root-only">("3d");
  const [overlayVectors, setOverlayVectors] = useState(false);
  const [selectedToothId, setSelectedToothId] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationSpeed, setSimulationSpeed] = useState(1); // 1x, 2x, 4x, etc.

  /**
   * SIMULATION LOOP
   */
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      setState((prevState) => {
        const newState = updateBiomechanicsState(prevState, simulationSpeed);
        return newState;
      });
    }, 1000); // Update every second

    return () => clearInterval(interval);
  }, [isSimulating, simulationSpeed]);

  const handleAddElastic = useCallback(
    (elastic: ForceElastic) => {
      setState((prev) => ({
        ...prev,
        elastics: [...prev.elastics, elastic],
      }));
    },
    []
  );

  const handleRemoveElastic = useCallback((elasticId: string) => {
    setState((prev) => ({
      ...prev,
      elastics: prev.elastics.filter((e) => e.id !== elasticId),
    }));
  }, []);

  const handleAddTAD = useCallback((tad: TAD) => {
    setState((prev) => ({
      ...prev,
      tads: [...prev.tads, tad],
    }));
  }, []);

  const handleRemoveTAD = useCallback((tadId: string) => {
    setState((prev) => ({
      ...prev,
      tads: prev.tads.filter((t) => t.id !== tadId),
    }));
  }, []);

  const handleResetSimulation = useCallback(() => {
    setState(getDefaultState());
    setIsSimulating(false);
  }, []);

  const handleExtractTooth = useCallback((toothId: string) => {
    setState((prev) => ({
      ...prev,
      teeth: prev.teeth.map((t) =>
        t.id === toothId ? { ...t, isExtracted: true } : t
      ),
    }));
  }, []);

  const handleRestoreTooth = useCallback((toothId: string) => {
    setState((prev) => ({
      ...prev,
      teeth: prev.teeth.map((t) =>
        t.id === toothId ? { ...t, isExtracted: false } : t
      ),
    }));
  }, []);

  const formatTime = (days: number): string => {
    const months = Math.floor(days / 30);
    const weeks = Math.floor((days % 30) / 7);
    return `${months}m ${weeks}w`;
  };

  const selectedTooth = state.teeth.find((t) => t.id === selectedToothId);

  return (
    <div className="w-full h-full min-h-screen bg-slate-950 text-slate-200 p-4">
      {/* HEADER */}
      <div className="mb-4 space-y-2">
        <h1 className="text-3xl font-bold text-cyan-400">Orthodontic Biomechanics Simulator</h1>
        <p className="text-slate-400 text-sm">
          Professional 3D simulation of orthodontic tooth movement and treatment planning
        </p>
      </div>

      {/* MAIN GRID */}
      <div className="grid grid-cols-12 gap-4 h-[calc(100vh-200px)]">
        {/* LEFT PANEL - CONTROLS */}
        <div className="col-span-2 bg-slate-900 rounded-lg border border-slate-800 p-4 overflow-y-auto space-y-4">
          {/* DISPLAY MODES */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase text-cyan-400 tracking-widest">
              Display Mode
            </h3>
            <div className="space-y-1">
              {[
                { value: "3d", label: "3D" },
                { value: "transparency", label: "Transparency" },
                { value: "stress", label: "Stress Map" },
                { value: "root-only", label: "Root Only" },
              ].map((mode) => (
                <button
                  key={mode.value}
                  onClick={() =>
                    setDisplayMode(mode.value as typeof displayMode)
                  }
                  className={`w-full px-2 py-1.5 rounded text-xs font-medium transition-all ${
                    displayMode === mode.value
                      ? "bg-cyan-600 text-white"
                      : "bg-slate-800 hover:bg-slate-700"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* VECTOR OVERLAY */}
          <div className="space-y-2">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={overlayVectors}
                onChange={(e) => setOverlayVectors(e.target.checked)}
                className="rounded"
              />
              <span className="text-xs font-medium">Show Force Vectors</span>
            </label>
          </div>

          {/* SIMULATION CONTROLS */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <h3 className="text-xs font-bold uppercase text-cyan-400 tracking-widest">
              Simulation
            </h3>
            <div className="space-y-2">
              <button
                onClick={() => setIsSimulating(!isSimulating)}
                className={`w-full px-2 py-2 rounded text-xs font-bold transition-all ${
                  isSimulating
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-green-600 hover:bg-green-700"
                }`}
              >
                {isSimulating ? "⏸ Pause" : "▶ Start"}
              </button>
              <button
                onClick={handleResetSimulation}
                className="w-full px-2 py-1.5 rounded text-xs font-medium bg-slate-800 hover:bg-slate-700 transition-all"
              >
                Reset
              </button>
            </div>
            <div className="text-[10px] text-slate-400">
              <div>Time: {formatTime(state.simulationTime)}</div>
              <div>Days: {state.simulationTime}</div>
            </div>
          </div>

          {/* SPEED CONTROL */}
          <div className="space-y-2">
            <label className="text-xs font-medium">Speed: {simulationSpeed}x</label>
            <input
              type="range"
              min="1"
              max="10"
              value={simulationSpeed}
              onChange={(e) => setSimulationSpeed(parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          {/* TOOTH SELECTION INFO */}
          {selectedTooth && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <h3 className="text-xs font-bold uppercase text-cyan-400 tracking-widest">
                Selected Tooth
              </h3>
              <div className="text-[11px] space-y-1">
                <div>
                  <span className="text-slate-400">ID:</span>
                  <span className="font-mono ml-1">{selectedTooth.id}</span>
                </div>
                <div>
                  <span className="text-slate-400">Name:</span>
                  <span className="font-mono ml-1 text-xs">
                    {selectedTooth.name}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Type:</span>
                  <span className="font-mono ml-1 capitalize">
                    {selectedTooth.type}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Displacement:</span>
                  <div className="font-mono text-[10px] mt-1 space-y-0.5">
                    <div>
                      X: {(selectedTooth.displacement?.x || 0).toFixed(2)}mm
                    </div>
                    <div>
                      Y: {(selectedTooth.displacement?.y || 0).toFixed(2)}mm
                    </div>
                    <div>
                      Z: {(selectedTooth.displacement?.z || 0).toFixed(2)}mm
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* CENTER - 3D VISUALIZATION */}
        <div className="col-span-8 bg-slate-900 rounded-lg border border-slate-800 overflow-hidden">
          <OrthodonticScene
            teeth={state.teeth}
            tads={state.tads}
            elastics={state.elastics}
            upperWire={state.archwires[0] || getDefaultArchwire("upper")}
            lowerWire={state.archwires[1] || getDefaultArchwire("lower")}
            displayMode={displayMode}
            overlayVectors={overlayVectors}
            selectedToothId={selectedToothId}
            onSelectTooth={setSelectedToothId}
          />
        </div>

        {/* RIGHT PANEL - BIOMECHANICS DATA */}
        <div className="col-span-2 bg-slate-900 rounded-lg border border-slate-800 p-4 overflow-y-auto space-y-4">
          <h3 className="text-xs font-bold uppercase text-cyan-400 tracking-widest">
            Biomechanics
          </h3>

          {selectedTooth && (
            <div className="space-y-2 text-[10px]">
              <div className="bg-slate-950 p-2 rounded border border-slate-700">
                <div className="font-bold text-cyan-400 mb-1">Forces (N)</div>
                <div className="space-y-0.5 font-mono">
                  <div>Fx: {(selectedTooth.forces?.fx || 0).toFixed(2)}</div>
                  <div>Fy: {(selectedTooth.forces?.fy || 0).toFixed(2)}</div>
                  <div>Fz: {(selectedTooth.forces?.fz || 0).toFixed(2)}</div>
                </div>
              </div>

              <div className="bg-slate-950 p-2 rounded border border-slate-700">
                <div className="font-bold text-cyan-400 mb-1">Moments (N·mm)</div>
                <div className="space-y-0.5 font-mono">
                  <div>Mx: {(selectedTooth.moments?.mx || 0).toFixed(2)}</div>
                  <div>My: {(selectedTooth.moments?.my || 0).toFixed(2)}</div>
                  <div>Mz: {(selectedTooth.moments?.mz || 0).toFixed(2)}</div>
                </div>
              </div>

              <div className="bg-slate-950 p-2 rounded border border-slate-700">
                <div className="font-bold text-cyan-400 mb-1">PDL Stress</div>
                <div className="w-full bg-slate-800 rounded overflow-hidden h-2">
                  <div
                    className={`h-full transition-all ${
                      (selectedTooth.pdlStress || 0) > 0.7
                        ? "bg-red-600"
                        : (selectedTooth.pdlStress || 0) > 0.3
                          ? "bg-yellow-600"
                          : "bg-green-600"
                    }`}
                    style={{
                      width: `${((selectedTooth.pdlStress || 0) * 100).toFixed(0)}%`,
                    }}
                  />
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {((selectedTooth.pdlStress || 0) * 100).toFixed(0)}%
                </div>
              </div>
            </div>
          )}

          {/* ELASTICS LIST */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <h4 className="text-xs font-bold uppercase text-slate-400">
              Elastics ({state.elastics.length})
            </h4>
            <div className="space-y-1 max-h-[150px] overflow-y-auto">
              {state.elastics.map((elastic) => (
                <div
                  key={elastic.id}
                  className="bg-slate-950 p-1.5 rounded text-[9px] flex justify-between items-center"
                >
                  <div>
                    <div className="font-mono">
                      {elastic.fromToothId} → {elastic.toToothId}
                    </div>
                    <div className="text-slate-400">{elastic.force} oz</div>
                  </div>
                  <button
                    onClick={() => handleRemoveElastic(elastic.id)}
                    className="text-red-400 hover:text-red-300"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* TADS LIST */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <h4 className="text-xs font-bold uppercase text-slate-400">
              TADs ({state.tads.length})
            </h4>
            <div className="space-y-1 max-h-[150px] overflow-y-auto">
              {state.tads.map((tad) => (
                <div
                  key={tad.id}
                  className="bg-slate-950 p-1.5 rounded text-[9px] flex justify-between items-center"
                >
                  <div>
                    <div className="font-mono">{tad.location}</div>
                    <div className="text-slate-400">{tad.arch}</div>
                  </div>
                  <button
                    onClick={() => handleRemoveTAD(tad.id)}
                    className="text-red-400 hover:text-red-300"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * DEFAULT STATE FACTORY
 */
function getDefaultState(): BiomechanicsState {
  const teeth = generateDefaultTeeth();
  return {
    teeth,
    tads: [],
    elastics: [],
    archwires: [
      getDefaultArchwire("upper"),
      getDefaultArchwire("lower"),
    ],
    simulationTime: 0,
    totalForce: 0,
  };
}

function generateDefaultTeeth(): Tooth[] {
  const teeth: Tooth[] = [];
  const toothData = [
    // UPPER RIGHT
    { id: "UR8", fdi: 18, name: "Upper Right 3rd Molar", type: "molar" as const, pos: 0 },
    { id: "UR7", fdi: 17, name: "Upper Right 2nd Molar", type: "molar" as const, pos: 0.1 },
    { id: "UR6", fdi: 16, name: "Upper Right 1st Molar", type: "molar" as const, pos: 0.2 },
    { id: "UR5", fdi: 15, name: "Upper Right 2nd Premolar", type: "premolar" as const, pos: 0.3 },
    { id: "UR4", fdi: 14, name: "Upper Right 1st Premolar", type: "premolar" as const, pos: 0.4 },
    { id: "UR3", fdi: 13, name: "Upper Right Canine", type: "canine" as const, pos: 0.5 },
    { id: "UR2", fdi: 12, name: "Upper Right Lateral Incisor", type: "incisor" as const, pos: 0.6 },
    { id: "UR1", fdi: 11, name: "Upper Right Central Incisor", type: "incisor" as const, pos: 0.7 },

    // UPPER LEFT
    { id: "UL1", fdi: 21, name: "Upper Left Central Incisor", type: "incisor" as const, pos: 0.7 },
    { id: "UL2", fdi: 22, name: "Upper Left Lateral Incisor", type: "incisor" as const, pos: 0.6 },
    { id: "UL3", fdi: 23, name: "Upper Left Canine", type: "canine" as const, pos: 0.5 },
    { id: "UL4", fdi: 24, name: "Upper Left 1st Premolar", type: "premolar" as const, pos: 0.4 },
    { id: "UL5", fdi: 25, name: "Upper Left 2nd Premolar", type: "premolar" as const, pos: 0.3 },
    { id: "UL6", fdi: 26, name: "Upper Left 1st Molar", type: "molar" as const, pos: 0.2 },
    { id: "UL7", fdi: 27, name: "Upper Left 2nd Molar", type: "molar" as const, pos: 0.1 },
    { id: "UL8", fdi: 28, name: "Upper Left 3rd Molar", type: "molar" as const, pos: 0 },

    // LOWER LEFT
    { id: "LL8", fdi: 38, name: "Lower Left 3rd Molar", type: "molar" as const, pos: 0 },
    { id: "LL7", fdi: 37, name: "Lower Left 2nd Molar", type: "molar" as const, pos: 0.1 },
    { id: "LL6", fdi: 36, name: "Lower Left 1st Molar", type: "molar" as const, pos: 0.2 },
    { id: "LL5", fdi: 35, name: "Lower Left 2nd Premolar", type: "premolar" as const, pos: 0.3 },
    { id: "LL4", fdi: 34, name: "Lower Left 1st Premolar", type: "premolar" as const, pos: 0.4 },
    { id: "LL3", fdi: 33, name: "Lower Left Canine", type: "canine" as const, pos: 0.5 },
    { id: "LL2", fdi: 32, name: "Lower Left Lateral Incisor", type: "incisor" as const, pos: 0.6 },
    { id: "LL1", fdi: 31, name: "Lower Left Central Incisor", type: "incisor" as const, pos: 0.7 },

    // LOWER RIGHT
    { id: "LR1", fdi: 41, name: "Lower Right Central Incisor", type: "incisor" as const, pos: 0.7 },
    { id: "LR2", fdi: 42, name: "Lower Right Lateral Incisor", type: "incisor" as const, pos: 0.6 },
    { id: "LR3", fdi: 43, name: "Lower Right Canine", type: "canine" as const, pos: 0.5 },
    { id: "LR4", fdi: 44, name: "Lower Right 1st Premolar", type: "premolar" as const, pos: 0.4 },
    { id: "LR5", fdi: 45, name: "Lower Right 2nd Premolar", type: "premolar" as const, pos: 0.3 },
    { id: "LR6", fdi: 46, name: "Lower Right 1st Molar", type: "molar" as const, pos: 0.2 },
    { id: "LR7", fdi: 47, name: "Lower Right 2nd Molar", type: "molar" as const, pos: 0.1 },
    { id: "LR8", fdi: 48, name: "Lower Right 3rd Molar", type: "molar" as const, pos: 0 },
  ];

  toothData.forEach((data) => {
    const isUpper = data.id.startsWith("U");
    let size = {
      width: 7,
      height: 7,
      depth: 6,
      rootLength: 12,
    };

    if (data.type === "incisor") {
      size = { width: 8, height: 9, depth: 6, rootLength: 13 };
    } else if (data.type === "canine") {
      size = { width: 7, height: 10, depth: 7, rootLength: 16 };
    } else if (data.type === "premolar") {
      size = { width: 7, height: 8, depth: 8, rootLength: 14 };
    } else if (data.type === "molar") {
      size = { width: 10, height: 7, depth: 9, rootLength: 12 };
    }

    teeth.push({
      id: data.id,
      fdi: data.fdi,
      name: data.name,
      type: data.type,
      arch: isUpper ? "upper" : "lower",
      archPosition: data.pos,
      size,
      bracket: {
        enabled: true,
        type: "conventional",
        torque: 0,
        tip: 0,
        inOut: 0,
        heightOffset: 0,
        mesioDistalOffset: 0,
        slotSize: "0.022",
      },
      displacement: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
      treatmentOffset: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 },
      forces: { fx: 0, fy: 0, fz: 0 },
      moments: { mx: 0, my: 0, mz: 0 },
      centerOfResistance: { x: 0, y: 0, z: 0 },
      pdlStress: 0,
      isExtracted: false,
      rootResorption: 0,
    });
  });

  return teeth;
}

function getDefaultArchwire(arch: "upper" | "lower"): Archwire {
  return {
    id: `wire-${arch}`,
    enabled: true,
    arch,
    material: "NiTi",
    size: "0.014",
    engagement: "full",
    force: 100,
  };
}
