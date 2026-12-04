import { describe, expect, it } from "vitest";
import { faceScanRegions, mainFaces, smartCropRect } from "./face";
import { PASSPORT_FRAME, STAMP_FRAME } from "./imaging";

const face = { x: 300, y: 150, w: 100, h: 100, score: 0.95 };
describe("smart crop", () => {
  it("crops a full length portrait around head and shoulders before processing", () => {
    expect(smartCropRect([face], 1000, 1500)).toEqual({ x: 160, y: 40, w: 380, h: 440 });
  });
  it("keeps both main faces in a joint photo", () => {
    const second = { ...face, x: 600 };
    const faces = mainFaces([face, second], 2);
    expect(faces).toHaveLength(2);
    expect(smartCropRect(faces, 1000, 1500)).toEqual({ x: 160, y: 40, w: 680, h: 440 });
  });
  it("leaves an undetected photo uncropped", () => expect(smartCropRect([], 1000, 1500)).toBeNull());
  it("crops a tiny off-centre face without retaining the full body", () => {
    expect(smartCropRect([{ x: 1700, y: 250, w: 20, h: 20, score: 0.9 }], 2000, 3000))
      .toEqual({ x: 1672, y: 228, w: 76, h: 88 });
  });
  it("scans distant faces outside the top centre using overlapping tiles", () => {
    const regions = faceScanRegions(2000, 3000);
    expect(regions.some((r) => r.x <= 1700 && r.x + r.w >= 1720 && r.y <= 2200 && r.y + r.h >= 2220)).toBe(true);
    expect(regions.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= 2000 && r.y + r.h <= 3000)).toBe(true);
  });
  it("chooses the main person even when tile results arrive out of order", () => {
    expect(mainFaces([{ ...face, w: 10, h: 10 }, face], 1)).toEqual([face]);
  });
  it("leaves space below the chin for shoulders in passport and stamp portraits", () => {
    expect(PASSPORT_FRAME.headFrac).toBe(0.52);
    expect(STAMP_FRAME.headFrac).toBe(0.52);
    expect(PASSPORT_FRAME.crownFrac).toBe(0.08);
    const shoulderY = face.y + face.h * 1.7;
    const crownY = face.y - face.h * 0.5;
    const headH = face.h * 1.42;
    for (const frame of [PASSPORT_FRAME, STAMP_FRAME]) {
      expect(frame.crownFrac + (shoulderY - crownY) * frame.headFrac / headH).toBeLessThan(1);
    }
  });
});