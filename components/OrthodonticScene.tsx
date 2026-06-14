/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Tooth, TAD, ForceElastic, Archwire } from "../types";

interface OrthodonticSceneProps {
  teeth: Tooth[];
  tads: TAD[];
  elastics: ForceElastic[];
  upperWire: Archwire;
  lowerWire: Archwire;
  displayMode: "3d" | "transparency" | "stress" | "root-only";
  overlayVectors: boolean;
  selectedToothId: string | null;
  onSelectTooth: (id: string | null) => void;
}

/**
 * THREE.JS CLEANUP UTILITIES
 */
function disposeObject(obj: THREE.Object3D): void {
  if (obj instanceof THREE.Mesh) {
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((mat) => mat.dispose());
      } else {
        obj.material.dispose();
      }
    }
  }
  obj.children.forEach(disposeObject);
}

function disposeScene(scene: THREE.Scene): void {
  scene.children.forEach((child) => {
    disposeObject(child);
  });
}

export default function OrthodonticScene({
  teeth,
  tads,
  elastics,
  upperWire,
  lowerWire,
  displayMode,
  overlayVectors,
  selectedToothId,
  onSelectTooth,
}: OrthodonticSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hoveredTooth, setHoveredTooth] = useState<string | null>(null);

  // THREE.JS Scene References
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const teethGroupRef = useRef<THREE.Group | null>(null);
  const linesGroupRef = useRef<THREE.Group | null>(null);
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
  const mouseRef = useRef<THREE.Vector2>(new THREE.Vector2());
  const meshesByToothIdRef = useRef<{ [id: string]: THREE.Group }>({});
  const animationIdRef = useRef<number>();
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const resizeAnimationFrameRef = useRef<number | null>(null);

  /**
   * BUILD TOOTH MESH
   */
  const buildToothMesh = useCallback(
    (tooth: Tooth, currentMode: typeof displayMode): THREE.Group => {
      const g = new THREE.Group();
      g.name = tooth.id;

      const isUpper = tooth.arch === "upper";
      const sign = isUpper ? -1 : 1;

      let crownColor = "#fbfcfd";
      let crownOpacity = 1.0;
      let rootColor = "#fda4af";
      let rootOpacity = 0.5;

      const isSelected = tooth.id === selectedToothId;

      if (currentMode === "transparency") {
        crownOpacity = 0.35;
        rootOpacity = 0.15;
      } else if (currentMode === "stress") {
        const stressVal = Math.min(1.0, tooth.pdlStress || 0);
        if (stressVal > 0.7) {
          crownColor = "#f43f5e"; // High stress
        } else if (stressVal > 0.3) {
          crownColor = "#eab308"; // Medium stress
        } else {
          crownColor = "#22d3ee"; // Low stress
        }
      } else if (currentMode === "root-only") {
        crownOpacity = 0.05;
        rootOpacity = 1.0;
      }

      // CROWN MATERIALS
      const crownMat = new THREE.MeshStandardMaterial({
        color: isSelected ? "#22d3ee" : crownColor,
        roughness: 0.12,
        metalness: 0.08,
        transparent: crownOpacity < 1.0 || isSelected,
        opacity: isSelected ? 0.75 : crownOpacity,
      });

      const rootMat = new THREE.MeshStandardMaterial({
        color: isSelected ? "#a5f3fc" : rootColor,
        roughness: 0.45,
        transparent: true,
        opacity: isSelected ? 0.55 : rootOpacity,
      });

      const pdlMat = new THREE.MeshBasicMaterial({
        color: "#fb7185",
        wireframe: true,
        transparent: true,
        opacity: 0.14,
      });

      const { width, height, depth, rootLength } = tooth.size;

      // BUILD CROWN BASED ON TOOTH TYPE
      let crownMesh: THREE.Object3D;

      if (tooth.type === "molar") {
        const molarGroup = new THREE.Group();
        const bodyGeo = new THREE.BoxGeometry(width, height * 0.82, depth);
        const body = new THREE.Mesh(bodyGeo, crownMat);
        body.position.y = (height * 0.09) * sign;
        molarGroup.add(body);

        const cuspRadius = width * 0.16;
        const cuspPositions = [
          [width * 0.24, (height * 0.45) * sign, depth * 0.24],
          [-width * 0.24, (height * 0.45) * sign, depth * 0.24],
          [width * 0.24, (height * 0.45) * sign, -depth * 0.24],
          [-width * 0.24, (height * 0.45) * sign, -depth * 0.24],
        ];

        cuspPositions.forEach((pos) => {
          const cusp = new THREE.Mesh(
            new THREE.SphereGeometry(cuspRadius, 10, 10),
            crownMat
          );
          cusp.position.set(pos[0], pos[1], pos[2]);
          cusp.scale.set(1, 0.7, 1);
          molarGroup.add(cusp);
        });

        crownMesh = molarGroup;
      } else if (tooth.type === "premolar") {
        const premolarGroup = new THREE.Group();
        const bodyGeo = new THREE.CylinderGeometry(
          width * 0.46,
          width * 0.42,
          height * 0.8,
          16
        );
        const body = new THREE.Mesh(bodyGeo, crownMat);
        body.position.y = (height * 0.08) * sign;
        premolarGroup.add(body);

        const cuspRadius = width * 0.16;
        const c1 = new THREE.Mesh(
          new THREE.SphereGeometry(cuspRadius, 10, 10),
          crownMat
        );
        c1.position.set(0, (height * 0.44) * sign, depth * 0.22);
        c1.scale.set(1.1, 0.7, 1.1);

        const c2 = new THREE.Mesh(
          new THREE.SphereGeometry(cuspRadius * 0.85, 10, 10),
          crownMat
        );
        c2.position.set(0, (height * 0.44) * sign, -depth * 0.22);
        c2.scale.set(1.1, 0.7, 1.1);

        premolarGroup.add(c1, c2);
        crownMesh = premolarGroup;
      } else if (tooth.type === "canine") {
        const canineGroup = new THREE.Group();
        const bodyGeo = new THREE.SphereGeometry(width * 0.46, 16, 16);
        const body = new THREE.Mesh(bodyGeo, crownMat);
        body.position.y = -(height * 0.08) * sign;
        body.scale.set(1, 1, 0.82);
        canineGroup.add(body);

        const cuspGeo = new THREE.ConeGeometry(width * 0.42, height * 0.84, 16);
        const cusp = new THREE.Mesh(cuspGeo, crownMat);
        cusp.rotation.x = sign === -1 ? Math.PI : 0;
        cusp.position.y = (height * 0.2) * sign;
        canineGroup.add(cusp);

        crownMesh = canineGroup;
      } else {
        const incisorGroup = new THREE.Group();
        const bodyGeo = new THREE.BoxGeometry(width, height * 0.82, depth * 0.48);
        const body = new THREE.Mesh(bodyGeo, crownMat);
        body.position.y = 0;
        incisorGroup.add(body);

        const edgeGeo = new THREE.CylinderGeometry(
          depth * 0.2,
          depth * 0.2,
          width * 0.94,
          16
        );
        const edge = new THREE.Mesh(edgeGeo, crownMat);
        edge.rotation.z = Math.PI / 2;
        edge.scale.set(1, 1, 0.4);
        edge.position.y = (height * 0.41) * sign;
        incisorGroup.add(edge);

        crownMesh = incisorGroup;
      }

      crownMesh.name = "crown";
      g.add(crownMesh);

      // BUILD ROOT
      let rootMesh: THREE.Object3D;

      if (tooth.type === "molar") {
        const rootGroup = new THREE.Group();
        const root1 = new THREE.Mesh(
          new THREE.CylinderGeometry(width * 0.22, width * 0.08, rootLength, 12),
          rootMat
        );
        root1.position.set(width * 0.18, -(rootLength / 2) * sign, 0);
        root1.rotation.z = 0.08 * sign;

        const root2 = new THREE.Mesh(
          new THREE.CylinderGeometry(width * 0.22, width * 0.08, rootLength, 12),
          rootMat
        );
        root2.position.set(-width * 0.18, -(rootLength / 2) * sign, 0);
        root2.rotation.z = -0.08 * sign;

        rootGroup.add(root1, root2);
        rootMesh = rootGroup;
      } else {
        const singleRootGeo = new THREE.CylinderGeometry(
          width * 0.36,
          width * 0.06,
          rootLength,
          12
        );
        const singleRoot = new THREE.Mesh(singleRootGeo, rootMat);
        singleRoot.position.y = -(rootLength / 2) * sign;
        rootMesh = singleRoot;
      }

      rootMesh.name = "root";
      g.add(rootMesh);

      // PDL VISUALIZATION
      const pdlGeo = new THREE.CylinderGeometry(
        width * 0.42,
        width * 0.12,
        rootLength + 0.3,
        10
      );
      const pdlMesh = new THREE.Mesh(pdlGeo, pdlMat);
      pdlMesh.position.y = -(rootLength / 2) * sign;
      g.add(pdlMesh);

      // BRACKETS
      if (tooth.bracket && tooth.bracket.enabled) {
        let bracketColor = "#9ca3af";
        if (tooth.bracket.type === "lingual") bracketColor = "#cbd5e1";
        else if (tooth.bracket.type === "aligner-attachment")
          bracketColor = "#e2e8f0";

        const bracketMat = new THREE.MeshStandardMaterial({
          color: bracketColor,
          metalness: 0.88,
          roughness: 0.12,
          transparent: crownOpacity < 1.0,
          opacity: crownOpacity,
        });

        const bGroup = new THREE.Group();
        bGroup.name = "bracket";

        const basePad = new THREE.Mesh(
          new THREE.BoxGeometry(2.3, 2.3, 0.38),
          bracketMat
        );
        bGroup.add(basePad);

        const upperWing = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.65, 0.85),
          bracketMat
        );
        upperWing.position.set(0, 0.65, 0.35);

        const lowerWing = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.65, 0.85),
          bracketMat
        );
        lowerWing.position.set(0, -0.65, 0.35);

        bGroup.add(upperWing, lowerWing);

        bGroup.position.set(
          tooth.bracket.mesioDistalOffset,
          (height * 0.45 + tooth.bracket.heightOffset) * sign,
          depth / 2 + 0.18
        );

        g.add(bGroup);
      }

      // SELECTION WIREFRAME
      if (isSelected) {
        const borderGeo = new THREE.BoxGeometry(
          width + 1.25,
          height + rootLength + 0.8,
          depth + 1.25
        );
        const borderMat = new THREE.MeshBasicMaterial({
          color: "#22d3ee",
          wireframe: true,
          transparent: true,
          opacity: 0.44,
        });
        const border = new THREE.Mesh(borderGeo, borderMat);
        border.position.y = -(rootLength / 4) * sign;
        g.add(border);
      }

      return g;
    },
    [selectedToothId]
  );

  /**
   * RENDER APPLIANCE LAYERS
   */
  const renderApplianceLayers = useCallback(() => {
    if (
      !sceneRef.current ||
      !teethGroupRef.current ||
      !linesGroupRef.current
    ) {
      return;
    }

    const scene = sceneRef.current;
    const teethGroup = teethGroupRef.current;
    const linesGroup = linesGroupRef.current;

    // CLEAR OLD OBJECTS
    teethGroup.children.forEach((child) => disposeObject(child));
    teethGroup.clear();

    linesGroup.children.forEach((child) => disposeObject(child));
    linesGroup.clear();

    meshesByToothIdRef.current = {};

    // 1. RENDER TEETH
    teeth.forEach((t) => {
      if (t.isExtracted) return;

      const toothGeoGroup = buildToothMesh(t, displayMode);

      const curvatureRadius = t.arch === "upper" ? 22 : 19.5;
      const archDepth = t.arch === "upper" ? 23 : 21.0;

      const theta = (t.archPosition - 0.5) * Math.PI * 0.82;

      const baseX = Math.sin(theta) * curvatureRadius;
      const baseZ = (Math.cos(theta) - 1.0) * archDepth + 8;
      const baseY = t.arch === "upper" ? 4.5 : -4.5;

      const posX = baseX + (t.displacement?.x || 0) + (t.treatmentOffset?.x || 0);
      const posY =
        baseY + (t.displacement?.y || 0) + (t.treatmentOffset?.y || 0);
      const posZ = baseZ + (t.displacement?.z || 0) + (t.treatmentOffset?.z || 0);

      toothGeoGroup.position.set(posX, posY, posZ);

      const pitchRad = THREE.MathUtils.degToRad(
        (t.displacement?.pitch || 0) + (t.treatmentOffset?.pitch || 0)
      );
      const yawRad = THREE.MathUtils.degToRad(
        (t.displacement?.yaw || 0) + (t.treatmentOffset?.yaw || 0)
      );
      const rollRad = THREE.MathUtils.degToRad(
        (t.displacement?.roll || 0) + (t.treatmentOffset?.roll || 0)
      );

      const baseTangentRad = theta;
      toothGeoGroup.rotation.set(pitchRad, baseTangentRad + yawRad, rollRad);

      teethGroup.add(toothGeoGroup);
      meshesByToothIdRef.current[t.id] = toothGeoGroup;

      // 2. FORCE VECTORS
      if (overlayVectors) {
        const fx = t.forces?.fx || 0;
        const fy = t.forces?.fy || 0;
        const fz = t.forces?.fz || 0;

        const fMagnitude = Math.sqrt(fx * fx + fy * fy + fz * fz);
        if (fMagnitude > 0.05) {
          const dir = new THREE.Vector3(fx, fy, fz).normalize();
          const worldCres = new THREE.Vector3(
            0,
            ((t.size.height / 2 + t.size.rootLength * 0.4) *
              (t.arch === "upper" ? 1 : -1)) ||
              0,
            0
          );
          worldCres.applyMatrix4(toothGeoGroup.matrixWorld);

          const arrowColor =
            fMagnitude > 1.2 ? "#ef4444" : "#10b981";
          const arrowLength = Math.min(10, fMagnitude * 4);

          const arrowHelper = new THREE.ArrowHelper(
            dir,
            worldCres,
            arrowLength,
            arrowColor,
            1.2,
            0.8
          );
          linesGroup.add(arrowHelper);
        }
      }
    });

    scene.updateMatrixWorld(true);

    // 3. ARCHWIRES
    const arches: ("upper" | "lower")[] = ["upper", "lower"];
    arches.forEach((arch) => {
      const wireSpec = arch === "upper" ? upperWire : lowerWire;
      if (!wireSpec.enabled) return;

      const orderedTeeth = teeth
        .filter((t) => t.arch === arch && !t.isExtracted)
        .sort((a, b) => a.archPosition - b.archPosition);

      if (orderedTeeth.length < 3) return;

      const wireControlPoints: THREE.Vector3[] = [];
      orderedTeeth.forEach((ot) => {
        const groupMesh = meshesByToothIdRef.current[ot.id];
        if (!groupMesh) return;

        const bMesh = groupMesh.children.find((c) => c.name === "bracket");
        const slotPos = new THREE.Vector3();
        if (bMesh) {
          bMesh.getWorldPosition(slotPos);
        } else {
          groupMesh.getWorldPosition(slotPos);
        }
        wireControlPoints.push(slotPos);
      });

      const uniqueControlPoints: THREE.Vector3[] = [];
      wireControlPoints.forEach((pt) => {
        if (uniqueControlPoints.length === 0) {
          uniqueControlPoints.push(pt);
        } else {
          const lastPt =
            uniqueControlPoints[uniqueControlPoints.length - 1];
          if (pt.distanceTo(lastPt) > 0.05) {
            uniqueControlPoints.push(pt);
          }
        }
      });

      if (uniqueControlPoints.length < 3) return;

      const wireCurve = new THREE.CatmullRomCurve3(uniqueControlPoints);
      const thicknessFactor =
        parseFloat(wireSpec.size.split("x")[0]) || 0.014;
      const tubeRadius = Math.max(0.2, thicknessFactor * 22);

      let wireColor = "#cbd5e1";
      let metalness = 0.9;
      let roughness = 0.12;

      if (wireSpec.material === "NiTi") {
        wireColor = "#4b5563";
        metalness = 0.65;
        roughness = 0.25;
      } else if (wireSpec.material === "TMA") {
        wireColor = "#334155";
        metalness = 0.8;
        roughness = 0.2;
      } else if (wireSpec.material === "CopperNiTi") {
        wireColor = "#ca8a04";
        metalness = 0.85;
        roughness = 0.15;
      }

      const tubeGeo = new THREE.TubeGeometry(wireCurve, 84, tubeRadius, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: wireColor,
        metalness: metalness,
        roughness: roughness,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      linesGroup.add(tubeMesh);
    });

    // 4. ELASTICS
    elastics.forEach((el) => {
      const sourceGroup = meshesByToothIdRef.current[el.fromToothId];
      const targetGroup = el.toToothId
        ? meshesByToothIdRef.current[el.toToothId]
        : null;
      if (!sourceGroup || !targetGroup) return;

      const fromPos = new THREE.Vector3();
      const toPos = new THREE.Vector3();
      sourceGroup.getWorldPosition(fromPos);
      targetGroup.getWorldPosition(toPos);

      const pathCurve = new THREE.LineCurve3(fromPos, toPos);
      const tubeGeo = new THREE.TubeGeometry(pathCurve, 8, 0.22, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: el.color || "#eab308",
      });
      const elasticMesh = new THREE.Mesh(tubeGeo, tubeMat);
      linesGroup.add(elasticMesh);
    });

    // 5. TADs
    tads.forEach((tad) => {
      const screwGroup = new THREE.Group();
      screwGroup.position.set(tad.x, tad.y, tad.z);

      const threadGeo = new THREE.CylinderGeometry(0.5, 0.1, 4.0, 8);
      const threadMat = new THREE.MeshStandardMaterial({
        color: "#2563eb",
        metalness: 0.9,
        roughness: 0.2,
      });
      const thread = new THREE.Mesh(threadGeo, threadMat);
      thread.rotation.x = Math.PI / 2;
      screwGroup.add(thread);

      const headGeo = new THREE.SphereGeometry(0.7, 8, 8);
      const head = new THREE.Mesh(headGeo, threadMat);
      head.position.z = 2;
      screwGroup.add(head);

      linesGroup.add(screwGroup);
    });
  }, [
    teeth,
    tads,
    elastics,
    upperWire,
    lowerWire,
    displayMode,
    overlayVectors,
    selectedToothId,
    buildToothMesh,
  ]);

  /**
   * INITIALIZE THREE.JS SCENE
   */
  useEffect(() => {
    if (!mountRef.current) return;

    const width = mountRef.current.clientWidth || 800;
    const height = mountRef.current.clientHeight || 550;

    // SCENE SETUP
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#090d16");
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 1000);
    camera.position.set(0, 2, 54);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    rendererRef.current = renderer;
    mountRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 150;
    controls.minDistance = 15;
    controlsRef.current = controls;

    // LIGHTING
    const ambientLight = new THREE.AmbientLight("#1e293b", 1.4);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight("#ffffff", "#1e293b", 1.8);
    scene.add(hemiLight);

    const mainLight = new THREE.DirectionalLight("#ffffff", 2.2);
    mainLight.position.set(10, 40, 50);
    scene.add(mainLight);

    const backLight = new THREE.DirectionalLight("#22d3ee", 1.5);
    backLight.position.set(-20, -10, -30);
    scene.add(backLight);

    // GINGIVAL ARCHES
    const upperGumPoints: THREE.Vector3[] = [];
    const lowerGumPoints: THREE.Vector3[] = [];

    for (let i = 0; i <= 32; i++) {
      const archPos = 0.02 + (i / 32) * 0.96;
      const theta = (archPos - 0.5) * Math.PI * 0.82;

      const ux = Math.sin(theta) * 22;
      const uz = (Math.cos(theta) - 1.0) * 23 + 8;
      const uy = 4.5 + 4.5;
      upperGumPoints.push(new THREE.Vector3(ux, uy, uz));

      const lx = Math.sin(theta) * 19.5;
      const lz = (Math.cos(theta) - 1.0) * 21.0 + 8;
      const ly = -4.5 - 4.5;
      lowerGumPoints.push(new THREE.Vector3(lx, ly, lz));
    }

    const upperGumCurve = new THREE.CatmullRomCurve3(upperGumPoints);
    const lowerGumCurve = new THREE.CatmullRomCurve3(lowerGumPoints);

    const upperBoneGeo = new THREE.TubeGeometry(upperGumCurve, 64, 4.0, 16, false);
    const upperBoneMat = new THREE.MeshStandardMaterial({
      color: "#e11d48",
      roughness: 0.2,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    });
    const upperBone = new THREE.Mesh(upperBoneGeo, upperBoneMat);
    scene.add(upperBone);

    const lowerBoneGeo = new THREE.TubeGeometry(lowerGumCurve, 64, 3.8, 16, false);
    const lowerBoneMat = new THREE.MeshStandardMaterial({
      color: "#fda4af",
      roughness: 0.2,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    });
    const lowerBone = new THREE.Mesh(lowerBoneGeo, lowerBoneMat);
    scene.add(lowerBone);

    const grid = new THREE.GridHelper(80, 40, "#1e293b", "#0f172a");
    grid.position.y = -8;
    scene.add(grid);

    const teethGroup = new THREE.Group();
    scene.add(teethGroup);
    teethGroupRef.current = teethGroup;

    const linesGroup = new THREE.Group();
    scene.add(linesGroup);
    linesGroupRef.current = linesGroup;

    // RAYCASTER & MOUSE EVENTS
    const handleCanvasClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y =
        -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycasterRef.current.setFromCamera(mouseRef.current, camera);
      const intersects = raycasterRef.current.intersectObjects(
        teethGroup.children,
        true
      );

      if (intersects.length > 0) {
        let parent: THREE.Object3D | null = intersects[0].object;
        while (
          parent &&
          parent !== scene &&
          !parent.name.match(/^[U|L][R|L|D][1-8]$/)
        ) {
          parent = parent.parent;
        }

        if (parent && parent.name) {
          onSelectTooth(parent.name);
          return;
        }
      }
      onSelectTooth(null);
    };

    const handleCanvasMouseMove = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y =
        -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycasterRef.current.setFromCamera(mouseRef.current, camera);
      const intersects = raycasterRef.current.intersectObjects(
        teethGroup.children,
        true
      );

      if (intersects.length > 0) {
        let parent: THREE.Object3D | null = intersects[0].object;
        while (
          parent &&
          parent !== scene &&
          !parent.name.match(/^[U|L][R|L|D][1-8]$/)
        ) {
          parent = parent.parent;
        }
        if (parent && parent.name && parent.name !== hoveredTooth) {
          setHoveredTooth(parent.name);
          mountRef.current!.style.cursor = "pointer";
          return;
        }
      } else {
        if (hoveredTooth) {
          setHoveredTooth(null);
          mountRef.current!.style.cursor = "default";
        }
      }
    };

    renderer.domElement.addEventListener("click", handleCanvasClick);
    renderer.domElement.addEventListener("mousemove", handleCanvasMouseMove);

    // ANIMATION LOOP
    const animate = () => {
      animationIdRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // RESIZE OBSERVER
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;

      const resizeWidth = entry.contentRect.width;
      const resizeHeight = entry.contentRect.height || 550;

      if (resizeAnimationFrameRef.current !== null) {
        cancelAnimationFrame(resizeAnimationFrameRef.current);
      }

      resizeAnimationFrameRef.current = requestAnimationFrame(() => {
        renderer.setSize(resizeWidth, resizeHeight, false);
        camera.aspect = resizeWidth / resizeHeight;
        camera.updateProjectionMatrix();
      });
    });
    resizeObserver.observe(mountRef.current);
    resizeObserverRef.current = resizeObserver;

    // CLEANUP
    return () => {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
      if (resizeAnimationFrameRef.current !== null) {
        cancelAnimationFrame(resizeAnimationFrameRef.current);
      }
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
      }
      renderer.domElement.removeEventListener("click", handleCanvasClick);
      renderer.domElement.removeEventListener(
        "mousemove",
        handleCanvasMouseMove
      );
      if (
        renderer.domElement &&
        mountRef.current &&
        mountRef.current.contains(renderer.domElement)
      ) {
        mountRef.current.removeChild(renderer.domElement);
      }
      disposeScene(scene);
      renderer.dispose();
    };
  }, []);

  /**
   * RENDER WHEN PROPS CHANGE
   */
  useEffect(() => {
    renderApplianceLayers();
  }, [
    JSON.stringify(teeth),
    JSON.stringify(tads),
    JSON.stringify(elastics),
    JSON.stringify(upperWire),
    JSON.stringify(lowerWire),
    displayMode,
    overlayVectors,
    selectedToothId,
    renderApplianceLayers,
  ]);

  // FDI region tags
  const activeSelectedTooth = teeth.find((t) => t.id === selectedToothId);

  return (
    <div className="relative w-full h-full min-h-[460px] bg-slate-950 font-sans text-slate-200 rounded-xl overflow-hidden border border-slate-800">
      <div
        id="orthodontic-canvas-stage"
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
      />

      <div className="absolute top-4 left-4 pointer-events-none z-10 space-y-1.5">
        <div className="px-3 py-1.5 bg-slate-900/90 border border-slate-800 rounded-lg text-xs font-semibold tracking-wider uppercase text-cyan-400 flex items-center space-x-2">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
          <span>Three.JS Active Biomechanical View</span>
        </div>
        <div className="px-2.5 py-1 bg-slate-950/80 rounded border border-slate-800 text-[10px] text-slate-400 font-mono">
          Drag: Rotate | Scroll: Zoom | Click: Select
        </div>
      </div>

      {hoveredTooth && (
        <div className="absolute bottom-4 left-4 px-3 py-1 bg-slate-900/90 border border-slate-800 rounded text-xs text-slate-200 font-medium whitespace-nowrap z-10 pointer-events-none">
          🔍 Tooth: <span className="font-semibold text-cyan-400">{hoveredTooth}</span> (
          {teeth.find((t) => t.id === hoveredTooth)?.name})
        </div>
      )}

      {activeSelectedTooth && (
        <div className="absolute top-4 right-4 max-w-[280px] bg-slate-900/95 border border-slate-800 rounded-xl p-3 shadow-2xl z-10 space-y-2 font-sans">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <span className="text-xs font-mono font-bold text-cyan-400">
              FDI No. {activeSelectedTooth.fdi}
            </span>
            <button
              onClick={() => onSelectTooth(null)}
              className="text-slate-400 hover:text-white text-xs px-1 hover:bg-slate-700 rounded transition-all pointer-events-auto"
            >
              ✕
            </button>
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-100">
              {activeSelectedTooth.name}
            </h4>
            <p className="text-[10px] text-slate-400 capitalize">
              Classification: {activeSelectedTooth.type}
            </p>
          </div>

          <div className="space-y-1 text-xs">
            <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
              MBT Bracket Specs
            </div>
            <div className="grid grid-cols-3 gap-1 text-[11px] font-mono text-slate-300 bg-slate-950 p-1.5 rounded border border-slate-800">
              <div>Torque: {activeSelectedTooth.bracket?.torque}°</div>
              <div>Tip: {activeSelectedTooth.bracket?.tip}°</div>
              <div>In/Out: {activeSelectedTooth.bracket?.inOut}mm</div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs pt-1">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Total Force Load:</span>
              <span className="font-mono font-medium text-cyan-400">
                {
                  (Math.sqrt(
                    (activeSelectedTooth.forces?.fx || 0) ** 2 +
                      (activeSelectedTooth.forces?.fy || 0) ** 2 +
                      (activeSelectedTooth.forces?.fz || 0) ** 2
                  ) || 0)
                    .toFixed(2)
                }
                {" "}N
              </span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">PDL Max Stress:</span>
              <span className="font-mono text-cyan-400">
                {((activeSelectedTooth.pdlStress || 0) * 100).toFixed(0)}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
