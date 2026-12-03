import { describe, expect, it } from "vitest";
import { cleanPortraitMask, maskHasSubject } from "./mask";

describe("subject mask validation", () => {
  it("rejects fully empty masks", () => expect(maskHasSubject(new Uint8Array(100), 1)).toBe(false));
  it("rejects tiny fragments", () => expect(maskHasSubject(Uint8Array.from({ length: 100 }, (_, i) => i === 0 ? 255 : 0), 1)).toBe(false));
  it("accepts a visible subject", () => expect(maskHasSubject(Uint8Array.from({ length: 100 }, (_, i) => i < 40 ? 255 : 0), 1)).toBe(true));
  it("removes a detached background fragment but preserves the main portrait", () => {
    const mask = new Uint8Array(100);
    for (let y = 2; y < 9; y++) for (let x = 3; x < 7; x++) mask[y * 10 + x] = 255;
    mask[10] = 180;
    const result = cleanPortraitMask(mask, 10, 10);
    expect(result[10]).toBe(0);
    expect(result[54]).toBe(255);
  });
  it("keeps both people in a joint portrait and soft connected hair", () => {
    const mask = new Uint8Array(200);
    for (let y = 2; y < 9; y++) for (const x of [3, 4, 5, 13, 14, 15]) mask[y * 20 + x] = 255;
    mask[23] = 120;
    const result = cleanPortraitMask(mask, 20, 10);
    expect(result[103]).toBe(255);
    expect(result[113]).toBe(255);
    expect(result[23]).toBeGreaterThan(0);
    expect(result[23]).toBeLessThan(255);
  });
});