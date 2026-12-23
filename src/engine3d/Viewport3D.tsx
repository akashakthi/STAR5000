import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useModelStore } from "../stores/useModelStore";
import { useResultsStore } from "../stores/useResultsStore";
import { useUiStore } from "../stores/useUiStore";
import { useViewportStore } from "../stores/useViewportStore";
import type { CameraPreset, MemberRole } from "../types/structural";
import { dcrColor } from "../features/results/DesignDcrPanel";
import { peakRatio, ratioColor } from "../utils/frameStress";
import { formatForceValue, formatMomentValue, formatStressValueMpa } from "../utils/units";
import { AxisGizmo } from "./AxisGizmo";
import { buildExtrudedMemberGeometry, computeLocalAxes, memberRotation } from "./extrudeSection";

interface HoverTip {
  x: number;
  y: number;
  text: string;
}

const ROLE_COLOR: Record<MemberRole, number> = {
  column: 0x22c55e,
  primary_beam: 0x2563eb,
  secondary_beam: 0xf59e0b,
  brace: 0x64748b,
};

function makeLabelSprite(text: string, bgColor = "#FFFFFF", fgColor = "#0F172A"): THREE.Sprite {
  const canvas = document.createElement("canvas");
  const width = Math.max(86, text.length * 19 + 44);
  canvas.width = width;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(10, 10, width - 20, 44, 22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = fgColor;
  ctx.font = "700 28px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, width / 2, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 10;
  sprite.userData.aspect = width / 64;
  return sprite;
}

function releaseGraphics(root: THREE.Object3D) {
  root.traverse((child) => {
    const object = child as THREE.Mesh;
    object.geometry?.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (material instanceof THREE.SpriteMaterial) material.map?.dispose();
      material?.dispose();
    }
  });
  root.clear();
}

function getBounds(joints: { x: number; y: number; z: number }[]) {
  if (joints.length === 0) {
    return { center: new THREE.Vector3(3, 2.5, 2), radius: 7, size: new THREE.Vector3(6, 5, 4) };
  }
  const box = new THREE.Box3();
  for (const j of joints) box.expandByPoint(new THREE.Vector3(j.x, j.y, j.z));
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.length() * 0.5, 3);
  return { center, radius, size };
}

function presetOffset(preset: CameraPreset, dist: number): THREE.Vector3 {
  switch (preset) {
    case "back_x": return new THREE.Vector3(-dist, 0, 0);
    case "bottom": return new THREE.Vector3(0, -0.001, -dist);
    case "top":
      return new THREE.Vector3(0, -0.001, dist);
    case "side_x":
      return new THREE.Vector3(dist, 0, 0);
    case "side_y":
      return new THREE.Vector3(0, dist, 0);
    case "front":
      return new THREE.Vector3(0, -dist, 0);
    case "iso":
    default:
      return new THREE.Vector3(dist * 0.72, -dist * 0.78, dist * 0.52);
  }
}

export function Viewport3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const model = useModelStore((s) => s.model);
  const selectedMemberId = useModelStore((s) => s.selectedMemberId);
  const selectedJointId = useModelStore((s) => s.selectedJointId);
  const selectMember = useModelStore((s) => s.selectMember);
  const selectJoint = useModelStore((s) => s.selectJoint);
  const clearSelection = useModelStore((s) => s.clearSelection);

  const analysis = useResultsStore((s) => s.analysis);
  const design = useResultsStore((s) => s.design);


  const cameraPreset = useViewportStore((s) => s.cameraPreset);
  const cameraPresetSeq = useViewportStore((s) => s.cameraPresetSeq);
  const projection = useViewportStore((s) => s.projection);
  const showExtruded = useViewportStore((s) => s.showExtruded);
  const showSupports = useViewportStore((s) => s.showSupports);
  const showLoads = useViewportStore((s) => s.showLoads);
  const showLabels = useViewportStore((s) => s.showLabels);
  const showDeformed = useViewportStore((s) => s.showDeformed);
  const fillDiagram = useViewportStore((s) => s.fillDiagram);
  const showPeaks = useViewportStore((s) => s.showPeaks);
  const left = useViewportStore((s) => s.leftPanelOpen);
  const right = useViewportStore((s) => s.rightPanelOpen);
  const activeDiagram = useViewportStore((s) => s.activeDiagram);
  const diagramScale = useViewportStore((s) => s.diagramScale);
  const deformScale = useViewportStore((s) => s.deformScale);
  const animateDeform = useViewportStore((s) => s.animateDeform);
  const activeComboIndex = useViewportStore((s) => s.activeComboIndex);
  const setCameraPreset = useViewportStore((s) => s.setCameraPreset);
  const toggleProjection = useViewportStore((s) => s.toggleProjection);
  const unitSystem = useUiStore((s) => s.unitSystem);

  const [hoverTip, setHoverTip] = useState<HoverTip | null>(null);
  const [basis, setBasis] = useState({
    right: { x: 1, y: 0, z: 0 },
    up: { x: 0, y: 0, z: 1 },
    forward: { x: 0, y: -1, z: 0 },
  });

  // Imperative Three.js refs kept outside React render loop for 60 FPS performance.
  const sceneRef = useRef<THREE.Scene | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const deformGroupRef = useRef<THREE.Group | null>(null);
  const diagramGroupRef = useRef<THREE.Group | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const perspCamRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orthoCamRef = useRef<THREE.OrthographicCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const activeCamRef = useRef<"perspective" | "orthographic">("perspective");
  const pickablesRef = useRef<THREE.Object3D[]>([]);
  const animRef = useRef<{
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
    active: boolean;
    startMs: number;
    startPos: THREE.Vector3;
    startLook: THREE.Vector3;
  }>({
    targetPos: new THREE.Vector3(),
    targetLook: new THREE.Vector3(),
    active: false,
    startMs: 0,
    startPos: new THREE.Vector3(),
    startLook: new THREE.Vector3(),
  });
  const deformStateRef = useRef({ showDeformed: false, animateDeform: false, scale: 24 });
  deformStateRef.current = { showDeformed, animateDeform, scale: deformScale };

  // Preserve the user's orbit through selection, load and section edits.
  const geometryKey = useMemo(() => JSON.stringify(model?.joints.map(j => [j.x, j.y, j.z])), [model]);
  const reveal = useRef<{ start: number; items: { material: THREE.MeshStandardMaterial; delay: number }[] }>({ start: 0, items: [] });

  const activeCombo = analysis?.combos[activeComboIndex] ?? null;
  const ratioCombo = activeDiagram === "ratio" ? activeCombo : null;
  const dcrReport = activeDiagram === "dcr" ? design : null;

  // Initialize Three.js WebGL2 engine once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    // Use +Z UP matching SAP2000 and STAR5000 Rust solver coordinates 1:1.
    const perspCam = new THREE.PerspectiveCamera(40, width / height, 0.1, 600);
    perspCam.up.set(0, 0, 1);
    perspCam.position.set(22, -24, 16);
    perspCamRef.current = perspCam;

    const aspect = width / height;
    const frustum = 18;
    const orthoCam = new THREE.OrthographicCamera(
      (-frustum * aspect) / 2,
      (frustum * aspect) / 2,
      frustum / 2,
      -frustum / 2,
      0.1,
      600,
    );
    orthoCam.up.set(0, 0, 1);
    orthoCam.position.copy(perspCam.position);
    orthoCamRef.current = orthoCam;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(perspCam, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2;
    controls.maxDistance = 180;
    controls.target.set(7, 5, 6);
    controls.update();
    controlsRef.current = controls;

    // Studio Daylight Lighting (High-Key Clean Technical Look)
    scene.add(new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 1.05));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.25);
    dirLight.position.set(28, -22, 42);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 140;
    const sExt = 28;
    dirLight.shadow.camera.left = -sExt;
    dirLight.shadow.camera.right = sExt;
    dirLight.shadow.camera.top = sExt;
    dirLight.shadow.camera.bottom = -sExt;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.45);
    fillLight.position.set(-24, 24, 16);
    scene.add(fillLight);

    // Subtle ground receiver shadow plane at Z = -0.02
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.ShadowMaterial({ opacity: 0.08 }),
    );
    shadowPlane.position.set(0, 0, -0.02);
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const modelGroup = new THREE.Group();
    const deformGroup = new THREE.Group();
    const diagramGroup = new THREE.Group();
    scene.add(modelGroup);
    scene.add(deformGroup);
    scene.add(diagramGroup);
    modelGroupRef.current = modelGroup;
    deformGroupRef.current = deformGroup;
    diagramGroupRef.current = diagramGroup;

    // Pointer raycasting for hover tooltip & selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    raycaster.params.Line.threshold = 0.12;
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
      animRef.current.active = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const cam = activeCamRef.current === "perspective" ? perspCam : orthoCam;
      raycaster.setFromCamera(pointer, cam);
      const hits = raycaster.intersectObjects(pickablesRef.current, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData as { label?: string };
        renderer.domElement.style.cursor = "pointer";
        setHoverTip({ x: e.clientX - rect.left + 12, y: e.clientY - rect.top - 10, text: meta.label ?? "" });
      } else {
        renderer.domElement.style.cursor = "grab";
        setHoverTip(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const cam = activeCamRef.current === "perspective" ? perspCam : orthoCam;
      raycaster.setFromCamera(pointer, cam);
      const hits = raycaster.intersectObjects(pickablesRef.current, false);
      if (hits.length > 0) {
        const meta = hits[0].object.userData as { kind?: string; id?: string };
        if (meta.kind === "member" && meta.id) selectMember(meta.id);
        else if (meta.kind === "joint" && meta.id) selectJoint(meta.id);
      } else {
        clearSelection();
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      const asp = w / h;
      perspCam.aspect = asp;
      perspCam.updateProjectionMatrix();
      const fh = orthoCam.top - orthoCam.bottom;
      orthoCam.left = (-fh * asp) / 2;
      orthoCam.right = (fh * asp) / 2;
      orthoCam.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastFactor = 1;
    let rafId = 0;
    let lastBasisTick = 0;
    const xAxis = new THREE.Vector3();
    const yAxis = new THREE.Vector3();
    const zAxis = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const cam = activeCamRef.current === "perspective" ? perspCam : orthoCam;

      if (animRef.current.active) {
        const t = reduced.matches ? 1 : THREE.MathUtils.clamp((now - animRef.current.startMs) / 280, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        cam.position.lerpVectors(animRef.current.startPos, animRef.current.targetPos, ease);
        controls.target.lerpVectors(animRef.current.startLook, animRef.current.targetLook, ease);
        if (t >= 1) animRef.current.active = false;
      }

      controls.update();

      const sweep = reveal.current;
      if (sweep.items.length) {
        const elapsed = reduced.matches ? 500 : now - sweep.start;
        for (const item of sweep.items) {
          const t = THREE.MathUtils.clamp((elapsed - item.delay) / 240, 0, 1);
          item.material.emissiveIntensity = 0.42 * Math.sin(t * Math.PI);
        }
        if (elapsed >= 480) sweep.items = [];
      }

      const state = deformStateRef.current;
      const factor = state.animateDeform && !reduced.matches ? 0.5 + 0.5 * Math.cos(now * 0.0038) : 1;
      if (state.showDeformed && (factor !== 1 || lastFactor !== 1)) {
        lastFactor = factor;
        deformGroup.children.forEach((child) => {
          const line = child as THREE.Line;
          const base = line.userData.basePts as THREE.Vector3[] | undefined;
          const def = line.userData.defOffsets as THREE.Vector3[] | undefined;
          if (!base || !def) return;
          const posAttr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
          const s = deformStateRef.current.scale * factor;
          for (let i = 0; i < base.length; i++) {
            posAttr.setXYZ(
              i,
              base[i].x + def[i].x * s,
              base[i].y + def[i].y * s,
              base[i].z + def[i].z * s,
            );
          }
          posAttr.needsUpdate = true;
        });
      }

      // Size billboards in CSS pixels so stresses stay legible across models and zoom levels.
      const px = 2 / (cam.projectionMatrix.elements[5] * Math.max(1, container.clientHeight));
      const view = new THREE.Vector3();
      for (const group of [modelGroup, diagramGroup]) {
        for (const child of group.children) {
          if (!(child instanceof THREE.Sprite)) continue;
          const depth = cam === orthoCam ? 1 : -view.copy(child.position).applyMatrix4(cam.matrixWorldInverse).z;
          const height = (child.userData.memberLabel ? 22 : 27) * px * depth;
          child.scale.set(height * child.userData.aspect, height, 1);
        }
      }
      renderer.render(scene, cam);

      // Update Gizmo basis throttled (~30 Hz) to keep React light.
      if (now - lastBasisTick > 32) {
        lastBasisTick = now;
        cam.matrixWorld.extractBasis(xAxis, yAxis, zAxis);
        setBasis({
          right: { x: xAxis.x, y: xAxis.y, z: xAxis.z },
          up: { x: yAxis.x, y: yAxis.y, z: yAxis.z },
          forward: { x: zAxis.x, y: zAxis.y, z: zAxis.z },
        });
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      releaseGraphics(scene);
      dirLight.shadow.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, [clearSelection, selectJoint, selectMember]);

  // Switch active camera when projection toggles.
  useEffect(() => {
    const persp = perspCamRef.current;
    const ortho = orthoCamRef.current;
    const controls = controlsRef.current;
    const container = containerRef.current;
    if (!persp || !ortho || !controls || !container) return;

    const prevCam = activeCamRef.current === "perspective" ? persp : ortho;
    const nextCam = projection === "perspective" ? persp : ortho;
    if (prevCam !== nextCam) {
      nextCam.position.copy(prevCam.position);
      nextCam.quaternion.copy(prevCam.quaternion);
      if (projection === "orthographic") {
        const dist = prevCam.position.distanceTo(controls.target);
        const h = 2 * Math.tan(THREE.MathUtils.degToRad(persp.fov / 2)) * dist;
        const asp = (container.clientWidth || 800) / (container.clientHeight || 600);
        ortho.top = h / 2;
        ortho.bottom = -h / 2;
        ortho.left = (-h * asp) / 2;
        ortho.right = (h * asp) / 2;
        ortho.zoom = 1;
        ortho.updateProjectionMatrix();
      }
      controls.object = nextCam;
      activeCamRef.current = projection;
      controls.update();
    }
  }, [projection]);

  useEffect(() => {
    reveal.current.start = performance.now();
  }, [geometryKey]);

  // Rebuild 3D structural frame geometry whenever model/view options change.
  useEffect(() => {
    const modelGroup = modelGroupRef.current;
    if (!modelGroup || !model) return;

    releaseGraphics(modelGroup);
    pickablesRef.current = [];
    reveal.current.items = [];

    const bounds = getBounds(model.joints);
    const jointMap = new Map(model.joints.map((j) => [j.id, j]));
    const sectionMap = new Map(model.sections.map((s) => [s.id, s]));

    const resultById = new Map(ratioCombo?.members.map(m => [m.member_id, m]));
    const dcrById = new Map(dcrReport?.members.map(m => [m.member_id, m]));
    const fy = new Map(model.materials.map(m => [m.id, m.fy_pa]));
    // Ground CAD grid at Z = 0
    const gridMax = Math.max(bounds.size.x, bounds.size.y, 12) + 8;
    const grid = new THREE.GridHelper(gridMax, Math.round(gridMax), 0xcbd5e1, 0xe2e8f0);
    grid.rotation.x = Math.PI / 2;
    grid.position.set(bounds.center.x, bounds.center.y, -0.01);
    modelGroup.add(grid);

    // Axis grid bubbles (X: 1,2,3... | Y: A,B,C...)
    const yBubblePos = (model.grid.y[0]?.ordinate_m ?? 0) - 1.7;
    for (const gx of model.grid.x) {
      const sp = makeLabelSprite(gx.label);
      sp.position.set(gx.ordinate_m, yBubblePos, 0);
      modelGroup.add(sp);
    }
    const xBubblePos = (model.grid.x[0]?.ordinate_m ?? 0) - 1.7;
    for (const gy of model.grid.y) {
      const sp = makeLabelSprite(gy.label);
      sp.position.set(xBubblePos, gy.ordinate_m, 0);
      modelGroup.add(sp);
    }

    // Small global XYZ origin triad
    const originAxes = new THREE.AxesHelper(2.2);
    originAxes.position.set(xBubblePos + 0.6, yBubblePos + 0.6, 0.02);
    modelGroup.add(originAxes);

    // Structural members (Extruded 3D Steel Profiles or Wireframe)
    for (const member of model.members) {
      const ja = jointMap.get(member.start_joint_id);
      const jb = jointMap.get(member.end_joint_id);
      const sec = sectionMap.get(member.section_id);
      if (!ja || !jb || !sec) continue;

      const pA = new THREE.Vector3(ja.x, ja.y, ja.z);
      const pB = new THREE.Vector3(jb.x, jb.y, jb.z);
      const { e1, e2, e3, length } = computeLocalAxes(pA, pB, member.beta_rad);
      const isSelected = member.id === selectedMemberId;
      const ratio = ratioCombo ? peakRatio(resultById.get(member.id), fy.get(member.material_id)) : null;
      const dcrCheck = dcrById.get(member.id);
      const isColorOverlay = Boolean(ratioCombo || dcrCheck);
      const hexColor = dcrCheck
        ? dcrColor(dcrCheck.governing_dcr)
        : ratioCombo
          ? ratioColor(ratio)
          : isSelected
            ? 0x0ea5e9
            : ROLE_COLOR[member.role];
      const label =
        member.id +
        " · " +
        sec.name +
        (dcrCheck
          ? ` · DCR ${dcrCheck.governing_dcr.toFixed(3)} (${dcrCheck.status})`
          : ratioCombo
            ? " · |S11| / Fy " + (ratio?.toFixed(3) ?? "N/A")
            : "");

      if (showExtruded) {
        const geom = buildExtrudedMemberGeometry(sec.shape, length);
        const mat = new THREE.MeshStandardMaterial({
          color: hexColor,
          roughness: 0.36,
          metalness: 0.25,
          transparent: showDeformed,
          opacity: showDeformed ? 0.26 : 1.0,
          emissive: isSelected && !isColorOverlay ? new THREE.Color(0x0284c7) : new THREE.Color(hexColor),
          emissiveIntensity: isColorOverlay ? 0.22 : isSelected ? 0.35 : 0,
        });
        const mesh = new THREE.Mesh(geom, mat);
        if (!isColorOverlay && !isSelected && performance.now() - reveal.current.start < 480) {
          const fraction = (Math.max(ja.z, jb.z) - bounds.center.z) / Math.max(bounds.size.z, 1) + 0.5;
          reveal.current.items.push({ material: mat, delay: fraction * 220 });
        }
        mesh.castShadow = !showDeformed;
        mesh.receiveShadow = true;

        mesh.quaternion.copy(memberRotation(e1, e2, e3));
        mesh.position.copy(pA);
        mesh.userData = { kind: "member", id: member.id, label };
        modelGroup.add(mesh);
        pickablesRef.current.push(mesh);

        // Crisp CAD edge outlines on extruded steel sections
        if (!showDeformed) {
          const edges = new THREE.EdgesGeometry(geom, 32);
          const lineMat = new THREE.LineBasicMaterial({
            color: isSelected ? 0x0f172a : 0x1e293b,
            transparent: true,
            opacity: isSelected ? 0.9 : 0.28,
          });
          const edgeLines = new THREE.LineSegments(edges, lineMat);
          edgeLines.quaternion.copy(mesh.quaternion);
          edgeLines.position.copy(mesh.position);
          modelGroup.add(edgeLines);
        }
      } else {
        const geom = new THREE.BufferGeometry().setFromPoints([pA, pB]);
        const mat = new THREE.LineBasicMaterial({
          color: hexColor,
          transparent: showDeformed,
          opacity: showDeformed ? 0.3 : 1,
        });
        const line = new THREE.Line(geom, mat);
        line.userData = { kind: "member", id: member.id, label };
        modelGroup.add(line);
        pickablesRef.current.push(line);
      }

      if (showLabels) {
        const mid = pA.clone().lerp(pB, 0.5);
        const sp = makeLabelSprite(member.id, "#0F172A", "#FFFFFF");
        sp.userData.memberLabel = true;
        sp.position.copy(mid);
        modelGroup.add(sp);
      }
    }

    // Joints & Supports
    if (showSupports) {
      for (const j of model.joints) {
        const r = j.restraint;
        const count =
          Number(r.ux) + Number(r.uy) + Number(r.uz) + Number(r.rx) + Number(r.ry) + Number(r.rz);
        if (count === 0) continue;

        const isFixed = r.ux && r.uy && r.uz && r.rx && r.ry && r.rz;
        const isSel = j.id === selectedJointId;
        const mesh = isFixed
          ? new THREE.Mesh(
              new THREE.BoxGeometry(0.62, 0.62, 0.22),
              new THREE.MeshStandardMaterial({
                color: isSel ? 0x2563eb : 0x0f172a,
                roughness: 0.45,
                metalness: 0.3,
              }),
            )
          : new THREE.Mesh(
              new THREE.ConeGeometry(0.36, 0.5, 4),
              new THREE.MeshStandardMaterial({
                color: isSel ? 0x2563eb : 0x15803d,
                roughness: 0.4,
              }),
            );
        if (!isFixed) {
          mesh.rotation.x = Math.PI / 2;
          mesh.position.set(j.x, j.y, j.z - 0.25);
        } else {
          mesh.position.set(j.x, j.y, j.z - 0.11);
        }
        mesh.userData = {
          kind: "joint",
          id: j.id,
          label: `${j.id} · ${isFixed ? "Fixed Support" : "Pinned / Custom"}`,
        };
        modelGroup.add(mesh);
        pickablesRef.current.push(mesh);
      }
    }

    // Load indicator arrows (DEAD/LIVE gravity + Wind lateral)
    if (showLoads) {

      const arrowLen = Math.max(0.9, bounds.radius * 0.085);
      const memberMap = new Map(model.members.map((m) => [m.id, m]));

      // Preview the signed applied intensities before combination factors.
      for (const ml of model.member_loads) {
        const mem = memberMap.get(ml.member_id);
        if (!mem) continue;
        const ja = jointMap.get(mem.start_joint_id);
        const jb = jointMap.get(mem.end_joint_id);
        if (!ja || !jb) continue;
        const pA = new THREE.Vector3(ja.x, ja.y, ja.z);
        const pB = new THREE.Vector3(jb.x, jb.y, jb.z);
        const { e1, e2, e3 } = computeLocalAxes(pA, pB, mem.beta_rad);
        const axis = {
          global_x: new THREE.Vector3(1, 0, 0), global_y: new THREE.Vector3(0, 1, 0),
          global_z: new THREE.Vector3(0, 0, 1), local1: e1, local2: e2, local3: e3,
        }[ml.direction];
        const pts = ml.stations;
        const peak = Math.max(...pts.map(p => Math.abs(p.load_n_m)));
        if (!axis || !(peak > 0) || pts.length < 2) continue;
        const start = pts[0].rel_dist, span = pts[pts.length-1].rel_dist - start;
        for (const fraction of [0.2, 0.5, 0.8]) {
          const t = start + span * fraction;
          const i = pts.findIndex(p => p.rel_dist >= t);
          if (i < 1) continue;
          const a = pts[i-1], b = pts[i];
          const q = THREE.MathUtils.lerp(a.load_n_m, b.load_n_m, (t-a.rel_dist)/(b.rel_dist-a.rel_dist));
          if (!q) continue;
          const dir = axis.clone().multiplyScalar(Math.sign(q));
          const len = arrowLen * (0.3 + 0.7 * Math.abs(q) / peak);
          const origin = pA.clone().lerp(pB, t).addScaledVector(dir, -len - 0.16);
          modelGroup.add(new THREE.ArrowHelper(dir, origin, len, 0xdc2626, len * 0.34, len * 0.2));
        }
      }

      // Wind/lateral joint arrows
      for (const jl of model.joint_loads) {
        const j = jointMap.get(jl.joint_id);
        if (!j) continue;
        const fv = new THREE.Vector3(jl.fx, jl.fy, jl.fz);
        if (fv.lengthSq() < 1) continue;
        const dir = fv.clone().normalize();
        const origin = new THREE.Vector3(j.x, j.y, j.z).addScaledVector(dir, -arrowLen * 1.45);
        const arrow = new THREE.ArrowHelper(
          dir,
          origin,
          arrowLen * 1.35,
          0xea580c,
          arrowLen * 0.38,
          arrowLen * 0.24,
        );
        modelGroup.add(arrow);
      }

    }
  }, [model, selectedMemberId, selectedJointId, showExtruded, showSupports, showLoads, showLabels, showDeformed, geometryKey, ratioCombo, dcrReport]);

  // Rebuild Deformed Shape curves whenever combo/scale/flag changes.
  useEffect(() => {
    const deformGroup = deformGroupRef.current;
    if (!deformGroup) return;

    releaseGraphics(deformGroup);

    if (!showDeformed || !model || !activeCombo) return;

    const jointMap = new Map(model.joints.map((j) => [j.id, j]));
    for (let mi = 0; mi < model.members.length; mi++) {
      const member = model.members[mi];
      const ja = jointMap.get(member.start_joint_id);
      const jb = jointMap.get(member.end_joint_id);
      const mr = activeCombo.members[mi];
      if (!ja || !jb || !mr) continue;

      const pA = new THREE.Vector3(ja.x, ja.y, ja.z);
      const pB = new THREE.Vector3(jb.x, jb.y, jb.z);

      const basePts: THREE.Vector3[] = [];
      const defOffsets: THREE.Vector3[] = [];
      const drawnPts: THREE.Vector3[] = [];

      for (const st of mr.stations) {
        const bp = pA.clone().lerp(pB, st.rel_x);
        const df = new THREE.Vector3(st.disp_global[0], st.disp_global[1], st.disp_global[2]);
        basePts.push(bp);
        defOffsets.push(df);
        drawnPts.push(bp.clone().addScaledVector(df, deformScale));
      }

      const geom = new THREE.BufferGeometry().setFromPoints(drawnPts);
      const mat = new THREE.LineBasicMaterial({ color: 0x2563eb, linewidth: 2 });
      const line = new THREE.Line(geom, mat);
      line.userData = { basePts, defOffsets };
      deformGroup.add(line);
    }
  }, [model, activeCombo, showDeformed, deformScale]);

  // Rebuild 3D filled internal force ribbon diagrams (M3, M2, V2, V3, N, T).
  useEffect(() => {
    const diagramGroup = diagramGroupRef.current;
    if (!diagramGroup) return;

    releaseGraphics(diagramGroup);

    if (activeDiagram === "none" || activeDiagram === "ratio" || activeDiagram === "dcr" || !model || !activeCombo) return;

    const bounds = getBounds(model.joints);
    const jointMap = new Map(model.joints.map((j) => [j.id, j]));
    const isMoment = activeDiagram === "m3" || activeDiagram === "m2" || activeDiagram === "t";
    const fieldMap = {
      m3: "moment_m3",
      m2: "moment_m2",
      v2: "shear_v2",
      v3: "shear_v3",
      n: "axial_n",
      t: "torsion_t",
      axial_mpa: "axial_mpa",
      s11_min_mpa: "s11_min_mpa",
      s11_max_mpa: "s11_max_mpa",
    } as const;
    const field = fieldMap[activeDiagram];

    let globalMax = 0;
    for (const mr of activeCombo.members) {
      for (const st of mr.stations) {
        globalMax = Math.max(globalMax, Math.abs(st[field] ?? 0));
      }
    }
    if (globalMax <= 1e-6) return;

    const maxVisualH = Math.max(0.8, bounds.radius * 0.145) * diagramScale;
    const memberPeaks: { pos: THREE.Vector3; val: number; abs: number }[] = [];

    for (let mi = 0; mi < model.members.length; mi++) {
      const member = model.members[mi];
      const ja = jointMap.get(member.start_joint_id);
      const jb = jointMap.get(member.end_joint_id);
      const mr = activeCombo.members[mi];
      if (!ja || !jb || !mr || mr.stations.length < 2 || mr.stations.some(st => st[field] == null)) continue;

      const pA = new THREE.Vector3(ja.x, ja.y, ja.z);
      const pB = new THREE.Vector3(jb.x, jb.y, jb.z);
      const { e2, e3 } = computeLocalAxes(pA, pB, member.beta_rad);
      const offsetDir = activeDiagram === "m2" || activeDiagram === "v3" ? e3 : e2;
      const sign = activeDiagram === "m3" ? -1 : 1;

      const borderPts: THREE.Vector3[] = [];
      let peakVal = 0;
      let peakPos = pA.clone();

      const posPositions: number[] = [];
      const negPositions: number[] = [];

      for (let i = 0; i < mr.stations.length; i++) {
        const st = mr.stations[i];
        const val = st[field]!;
        const base = pA.clone().lerp(pB, st.rel_x);
        const tip = base.clone().addScaledVector(offsetDir, sign * (val / globalMax) * maxVisualH);
        borderPts.push(tip);

        if (Math.abs(val) > Math.abs(peakVal)) {
          peakVal = val;
          peakPos = tip.clone();
        }

        if (i > 0) {
          const prevSt = mr.stations[i - 1];
          const prevVal = prevSt[field]!;
          const prevBase = pA.clone().lerp(pB, prevSt.rel_x);
          const prevTip = prevBase.clone().addScaledVector(offsetDir, sign * (prevVal / globalMax) * maxVisualH);
          if (prevVal * val < 0) {
            const zero = prevBase.clone().lerp(base, prevVal / (prevVal - val));
            (prevVal > 0 ? posPositions : negPositions).push(...prevBase.toArray(), ...prevTip.toArray(), ...zero.toArray());
            (val > 0 ? posPositions : negPositions).push(...zero.toArray(), ...tip.toArray(), ...base.toArray());
            continue;
          }
          const target = prevVal + val >= 0 ? posPositions : negPositions;
          // Two triangles forming quad strip
          target.push(
            prevBase.x, prevBase.y, prevBase.z,
            base.x, base.y, base.z,
            tip.x, tip.y, tip.z,
            prevBase.x, prevBase.y, prevBase.z,
            tip.x, tip.y, tip.z,
            prevTip.x, prevTip.y, prevTip.z,
          );
        }
      }

      if (fillDiagram && posPositions.length > 0) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(posPositions, 3));
        const mat = new THREE.MeshBasicMaterial({
          color: 0x2563eb,
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        diagramGroup.add(new THREE.Mesh(g, mat));
      }
      if (fillDiagram && negPositions.length > 0) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(negPositions, 3));
        const mat = new THREE.MeshBasicMaterial({
          color: 0xea580c,
          transparent: true,
          opacity: 0.26,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        diagramGroup.add(new THREE.Mesh(g, mat));
      }

      const bGeom = new THREE.BufferGeometry().setFromPoints([pA, ...borderPts, pB]);
      const bMat = new THREE.LineBasicMaterial({ color: peakVal >= 0 ? 0x1d4ed8 : 0xc2410c });
      diagramGroup.add(new THREE.Line(bGeom, bMat));

      if (Math.abs(peakVal) > globalMax * 0.15) {
        memberPeaks.push({ pos: peakPos, val: peakVal, abs: Math.abs(peakVal) });
      }
    }

    // Billboard peak value callouts on top five highest-magnitude members
    if (showPeaks) memberPeaks
      .sort((a, b) => b.abs - a.abs)
      .slice(0, 5)
      .forEach((pk) => {
        const txt = activeDiagram.endsWith("_mpa")
          ? formatStressValueMpa(pk.val, unitSystem)
          : isMoment
            ? formatMomentValue(pk.val, unitSystem)
            : formatForceValue(pk.val, unitSystem);
        const sp = makeLabelSprite(txt, pk.val >= 0 ? "#EFF6FF" : "#FFF7ED", pk.val >= 0 ? "#1D4ED8" : "#C2410C");
        sp.renderOrder = 11;
        sp.position.copy(pk.pos);
        diagramGroup.add(sp);
      });
  }, [model, activeCombo, activeDiagram, diagramScale, unitSystem, fillDiagram, showPeaks]);

  // Smooth camera transition when switching preset or loading a model.
  useEffect(() => {
    const persp = perspCamRef.current;
    const ortho = orthoCamRef.current;
    const controls = controlsRef.current;
    const container = containerRef.current;
    if (!persp || !ortho || !controls || !container || !model) return;

    const bounds = getBounds(model.joints);
    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    const dist = bounds.radius * 2.85 / Math.min(1, aspect);
    const offset = presetOffset(cameraPreset, dist);
    const targetLook = bounds.center.clone();
    const targetPos = targetLook.clone().add(offset);

    if (cameraPreset !== "iso") {
      const h = bounds.radius * 2.35 / Math.min(1, aspect);
      const asp = (container.clientWidth || 800) / (container.clientHeight || 600);
      ortho.top = h / 2;
      ortho.bottom = -h / 2;
      ortho.left = (-h * asp) / 2;
      ortho.right = (h * asp) / 2;
      ortho.zoom = 1;
      ortho.updateProjectionMatrix();
    }

    const activeCam = activeCamRef.current === "perspective" ? persp : ortho;
    animRef.current = {
      active: true,
      startMs: performance.now(),
      startPos: activeCam.position.clone(),
      startLook: controls.target.clone(),
      targetPos,
      targetLook,
    };
  }, [geometryKey, cameraPreset, cameraPresetSeq]);

  const handleDragOrbit = useCallback((dx: number, dy: number) => {
    const controls = controlsRef.current;
    const cam = activeCamRef.current === "perspective" ? perspCamRef.current : orthoCamRef.current;
    if (!controls || !cam) return;
    animRef.current.active = false;
    const offset = cam.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    // Rotate about +Z up cleanly.
    const yUpVec = new THREE.Vector3(offset.x, offset.z, -offset.y);
    spherical.setFromVector3(yUpVec);
    spherical.theta -= dx * 0.011;
    spherical.phi = THREE.MathUtils.clamp(spherical.phi - dy * 0.011, 0.05, Math.PI - 0.05);
    yUpVec.setFromSpherical(spherical);
    offset.set(yUpVec.x, -yUpVec.z, yUpVec.y);
    cam.position.copy(controls.target).add(offset);
    controls.update();
  }, []);

  return (
    <div className="relative h-full w-full viewport-backdrop overflow-hidden">
      {/* Subtle blueprint grid backing */}
      <div className="pointer-events-none absolute inset-0 cad-grid-bg opacity-45" />

      {/* Three.js WebGL2 Canvas */}
      <div ref={containerRef} className="absolute inset-0" style={{ left: left ? 260 : 0, right: right ? 314 : 0, top: 58, bottom: 72 }} />

      {/* Top-Right Unity/Roblox-Style Corner 3D Axis Gizmo */}
      <div className="absolute top-16 z-20 origin-top-right scale-[0.76] 2xl:scale-90" style={{ right: right ? 320 : 16 }}>
        <AxisGizmo
          right={basis.right}
          up={basis.up}
          forward={basis.forward}
          projection={projection}
          onSelectPreset={setCameraPreset}
          onToggleProjection={toggleProjection}
          onDragOrbit={handleDragOrbit}
        />
      </div>

      {/* Member/Joint hover tooltip */}
      {hoverTip && hoverTip.text && (
        <div
          className="pointer-events-none absolute z-30 rounded-lg bg-slate-900/92 px-2.5 py-1 text-[11px] font-mono font-medium text-white shadow-lg border border-slate-700/60"
          style={{ left: hoverTip.x + (left ? 260 : 0), top: hoverTip.y + 58 }}
        >
          {hoverTip.text}
        </div>
      )}
    </div>
  );
}
