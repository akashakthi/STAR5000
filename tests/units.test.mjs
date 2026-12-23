import test from "node:test";
import assert from "node:assert/strict";
import {
  UNIT_SYSTEMS,
  convertForce,
  convertLength,
  convertLineLoad,
  convertMoment,
  convertStressMpa,
  convertStressPa,
  convertUnitWeight,
  forceToSi,
  formatDisp,
  formatForce,
  formatLineLoad,
  formatMoment,
  formatStressPa,
  isUnitSystem,
  lengthToSi,
  lineLoadToSi,
  momentToSi,
  stressToSi,
  stressUnitLabel,
  unitLabel,
  unitWeightToSi,
} from "../src/utils/units.ts";

const EXPECTED_SAP2000_LABELS = [
  "lb, in, F",
  "lb, ft, F",
  "Kip, in, F",
  "Kip, ft, F",
  "kN, mm, C",
  "kN, m, C",
  "kN, cm, C",
  "N, mm, C",
  "N, m, C",
  "N, cm, C",
  "kgf, mm, C",
  "kgf, m, C",
  "kgf, cm, C",
  "Tonf, mm, C",
  "Tonf, m, C",
  "Tonf, cm, C",
];

test("UNIT_SYSTEMS matches all 16 SAP2000 unit labels in exact order", () => {
  assert.equal(UNIT_SYSTEMS.length, 16);
  assert.deepEqual(
    UNIT_SYSTEMS.map((u) => u.label),
    EXPECTED_SAP2000_LABELS,
  );
  for (const spec of UNIT_SYSTEMS) {
    assert.equal(isUnitSystem(spec.id), true);
    assert.equal(unitLabel(spec.id), spec.label);
  }
  assert.equal(isUnitSystem("invalid_unit"), false);
});

test("SI <-> display round-trips stay exact across all 16 unit systems", () => {
  for (const { id } of UNIT_SYSTEMS) {
    assert.ok(Math.abs(lengthToSi(convertLength(4.2, id), id) - 4.2) < 1e-12);
    assert.ok(Math.abs(forceToSi(convertForce(6817500, id), id) - 6817500) < 1e-6);
    assert.ok(Math.abs(momentToSi(convertMoment(175380, id), id) - 175380) < 1e-8);
    assert.ok(Math.abs(lineLoadToSi(convertLineLoad(-12000, id), id) - -12000) < 1e-9);
    assert.ok(Math.abs(stressToSi(convertStressPa(250e6, id), id) - 250e6) < 1e-4);
    assert.ok(Math.abs(unitWeightToSi(convertUnitWeight(78500, id), id) - 78500) < 1e-7);
  }
});

test("Engineering reference values convert accurately for SNI, PPIUG, and Imperial systems", () => {
  // 12 kN/m distributed load
  assert.equal(formatLineLoad(-12000, "kn_m"), "-12.00 kN/m");
  assert.equal(formatLineLoad(-12000, "n_mm"), "-12.00 N/mm");
  assert.ok(Math.abs(convertLineLoad(-9806.65, "kgf_m") - -1000) < 1e-9);
  assert.ok(Math.abs(convertLineLoad(-9806.65, "tonf_m") - -1) < 1e-9);

  // 250 MPa yield stress
  assert.equal(stressUnitLabel("n_mm"), "MPa");
  assert.equal(formatStressPa(250e6, "n_mm"), "250.00 MPa");
  assert.ok(Math.abs(convertStressMpa(250, "kn_m") - 250000) < 1e-6);
  assert.ok(Math.abs(convertStressMpa(250, "kgf_cm") - 2549.290532443291) < 1e-6);
  assert.ok(Math.abs(convertStressMpa(250, "kip_in") - 36.2594344278) < 1e-4);

  // Forces, moments, and displacements
  assert.equal(formatForce(9806.65, "tonf_m"), "1.00 Tonf");
  assert.equal(formatMoment(9806.65, "tonf_m"), "1.00 Tonf·m");
  assert.equal(formatDisp(0.00687, "kn_mm"), "6.87 mm");
  assert.equal(formatDisp(0.00687, "kn_cm"), "0.687 cm");
  assert.equal(formatDisp(0.00687, "kn_m"), "0.0069 m");
  assert.equal(formatDisp(0.0254, "lb_in"), "1.000 in");
});
