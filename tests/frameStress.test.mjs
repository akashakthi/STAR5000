import test from "node:test";
import assert from "node:assert/strict";
import { peakRatio, ratioColor } from "../src/utils/frameStress.ts";

test("Color bins preserve the specified boundaries including exactly Fy", () => {
  assert.deepEqual([0.49, 0.5, 0.699, 0.7, 1, 1.001, null].map(ratioColor),
    ["#2563eb", "#16a34a", "#16a34a", "#f59e0b", "#f59e0b", "#ef233c", "#94a3b8"]);
});
test("Extreme compression controls even when the tensile peak is elsewhere", () => {
  const r = {stations:[{s11_min_mpa:-275, s11_max_mpa:10}, {s11_min_mpa:50, s11_max_mpa:200}]};
  assert.equal(peakRatio(r,250e6), 1.1);
  assert.equal(peakRatio(r,0), null);
  r.stations[1].s11_min_mpa=null;
  assert.equal(peakRatio(r,250e6), null);
});
