import { describe, expect, it } from "vitest";
import { fitShoulders } from "./shoulder-fit";

function mask(left: number, right: number) {
  const pixels = new Uint8ClampedArray(400 * 500 * 4);
  for (let y = 300; y < 500; y++) for (let x = left; x <= right; x++) pixels[(y * 400 + x) * 4 + 3] = 255;
  return pixels;
}
const frame = { width: 400, height: 500, scale: 1, anchorX: 200, crownY: 0, crownOffset: 40 };

describe("shoulder edge fitting", () => {
  it("fills a small one-sided torso gap without losing shoulder framing", () => {
    const fit = fitShoulders(mask(0, 380), 400, 500, frame);
    expect(fit.scale).toBeGreaterThan(1);
    expect(fit.center + fit.scale * (381 - 200)).toBeGreaterThanOrEqual(400);
    expect(fit.center + fit.scale * (0 - 200)).toBeLessThanOrEqual(0);
    expect(0.52 * fit.scale).toBeLessThanOrEqual(0.598);
    expect(Math.abs(fit.center - 200)).toBeLessThanOrEqual(16);
  });
  it("leaves an already full-width torso unchanged", () => {
    expect(fitShoulders(mask(0, 399), 400, 500, frame)).toEqual({ scale: 1, center: 200 });
  });
  it("does not tightly crop a narrow or missing torso", () => {
    expect(fitShoulders(mask(120, 280), 400, 500, frame)).toEqual({ scale: 1, center: 200 });
    expect(fitShoulders(mask(0, 0), 400, 500, frame)).toEqual({ scale: 1, center: 200 });
  });
  it("ignores detached background fragments", () => {
    const pixels = mask(0, 375);
    for (let y = 300; y < 500; y++) pixels[(y * 400 + 399) * 4 + 3] = 255;
    const fit = fitShoulders(pixels, 400, 500, frame);
    expect(fit.center + fit.scale * 176).toBeGreaterThanOrEqual(400);
    expect(fit.scale).toBeGreaterThan(1);
  });
  it("does not interpret an opaque original as a torso mask", () => {
    expect(fitShoulders(new Uint8ClampedArray(400 * 500 * 4).fill(255), 400, 500, frame)).toEqual({ scale: 1, center: 200 });
  });
});