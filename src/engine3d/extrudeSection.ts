import * as THREE from "three";
import type { SectionShape } from "../types/structural";

/** Computes right-handed SAP2000 `+Z`-up local frame axes `(e1, e2, e3)`. */
export function computeLocalAxes(
  start: THREE.Vector3,
  end: THREE.Vector3,
  betaRad = 0,
): { e1: THREE.Vector3; e2: THREE.Vector3; e3: THREE.Vector3; length: number } {
  const diff = new THREE.Vector3().subVectors(end, start);
  const length = diff.length();
  const e1 = diff.clone().divideScalar(Math.max(length, 1e-9));

  let e2_0: THREE.Vector3;
  let e3_0: THREE.Vector3;
  if (Math.abs(e1.z) >= 1.0 - 1e-6) {
    e3_0 = new THREE.Vector3(0, 1, 0);
    e2_0 = new THREE.Vector3().crossVectors(e3_0, e1).normalize();
    e3_0.crossVectors(e1, e2_0).normalize();
  } else {
    const zUp = new THREE.Vector3(0, 0, 1);
    e3_0 = new THREE.Vector3().crossVectors(e1, zUp).normalize();
    e2_0 = new THREE.Vector3().crossVectors(e3_0, e1).normalize();
  }

  const sb = Math.sin(betaRad);
  const cb = Math.cos(betaRad);
  const e2 = e2_0.clone().multiplyScalar(cb).addScaledVector(e3_0, sb).normalize();
  const e3 = e2_0.clone().multiplyScalar(-sb).addScaledVector(e3_0, cb).normalize();
  return { e1, e2, e3, length };
}

/** Local shape X is -e3. This makes X × Y = e1, the extrusion axis.
 * A reflected basis cannot be converted to a rotation quaternion. */
export function memberRotation(e1: THREE.Vector3, e2: THREE.Vector3, e3: THREE.Vector3) {
  const basis = new THREE.Matrix4().makeBasis(e3.clone().negate(), e2, e1);
  return new THREE.Quaternion().setFromRotationMatrix(basis).normalize();
}

export function createSectionShape(shape: SectionShape): THREE.Shape {
  const s = new THREE.Shape();
  switch (shape.kind) {
    case "wide_flange": {
      const { d, bf, tw, tf } = shape;
      const hd = d / 2;
      const hb = bf / 2;
      const hw = tw / 2;
      s.moveTo(-hb, -hd);
      s.lineTo(hb, -hd);
      s.lineTo(hb, -hd + tf);
      s.lineTo(hw, -hd + tf);
      s.lineTo(hw, hd - tf);
      s.lineTo(hb, hd - tf);
      s.lineTo(hb, hd);
      s.lineTo(-hb, hd);
      s.lineTo(-hb, hd - tf);
      s.lineTo(-hw, hd - tf);
      s.lineTo(-hw, -hd + tf);
      s.lineTo(-hb, -hd + tf);
      s.closePath();
      return s;
    }
    case "hollow_rect": {
      const { d, b, t } = shape;
      const hd = d / 2;
      const hb = b / 2;
      s.moveTo(-hb, -hd);
      s.lineTo(hb, -hd);
      s.lineTo(hb, hd);
      s.lineTo(-hb, hd);
      s.closePath();
      const hole = new THREE.Path();
      const hbi = Math.max(0.002, hb - t);
      const hdi = Math.max(0.002, hd - t);
      hole.moveTo(-hbi, -hdi);
      hole.lineTo(hbi, -hdi);
      hole.lineTo(hbi, hdi);
      hole.lineTo(-hbi, hdi);
      hole.closePath();
      s.holes.push(hole);
      return s;
    }
    case "pipe": {
      const rOut = shape.d / 2;
      const rIn = Math.max(0.002, rOut - shape.t);
      s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
      s.holes.push(hole);
      return s;
    }
    case "channel": {
      const { d, bf, tw, tf } = shape;
      const hd = d / 2;
      const hb = bf / 2;
      s.moveTo(-hb, -hd);
      s.lineTo(hb, -hd);
      s.lineTo(hb, -hd + tf);
      s.lineTo(-hb + tw, -hd + tf);
      s.lineTo(-hb + tw, hd - tf);
      s.lineTo(hb, hd - tf);
      s.lineTo(hb, hd);
      s.lineTo(-hb, hd);
      s.closePath();
      return s;
    }
    case "angle": {
      const { d, b, t } = shape;
      const hd = d / 2;
      const hb = b / 2;
      s.moveTo(-hb, -hd);
      s.lineTo(hb, -hd);
      s.lineTo(hb, -hd + t);
      s.lineTo(-hb + t, -hd + t);
      s.lineTo(-hb + t, hd);
      s.lineTo(-hb, hd);
      s.closePath();
      return s;
    }
  }
}

export function buildExtrudedMemberGeometry(
  shape: SectionShape,
  length: number,
): THREE.ExtrudeGeometry {
  const secShape = createSectionShape(shape);
  const geom = new THREE.ExtrudeGeometry(secShape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 16,
  });
  return geom;
}
