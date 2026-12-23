import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { computeLocalAxes, memberRotation, buildExtrudedMemberGeometry } from "../src/engine3d/extrudeSection.ts";

for (const delta of [[7,0,0],[0,5,0],[0,0,4.2],[0,0,-4],[-2,3,1],[2,-3,0],[0.001,0.003,4.2]]) {
  test("Extrusion and frame ends agree for " + delta, () => {
    const start = new Vector3(3, 4, 5);
    const end = start.clone().add(new Vector3(...delta));
    for (const beta of [0, Math.PI/2, -0.37]) {
      const { e1, e2, e3, length } = computeLocalAxes(start, end, beta);
      const q = memberRotation(e1, e2, e3);
      assert.ok(new Vector3(0,0,length).applyQuaternion(q).add(start).distanceTo(end) < 1e-9);
      assert.ok(new Vector3(0,1,0).applyQuaternion(q).distanceTo(e2) < 1e-9);
      const geom = buildExtrudedMemberGeometry({kind:"wide_flange",d:0.3,bf:0.15,tw:0.0065,tf:0.009,r:0.013},length);
      geom.applyQuaternion(q);
      const pos = geom.getAttribute("position");
      const depths = Array.from({ length: pos.count }, (_,i) => new Vector3().fromBufferAttribute(pos,i).dot(e1));
      assert.ok(Math.abs(Math.min(...depths)) < 1e-5);
      assert.ok(Math.abs(Math.max(...depths) - length) < 1e-5);
      geom.dispose();
    }
  });
}
