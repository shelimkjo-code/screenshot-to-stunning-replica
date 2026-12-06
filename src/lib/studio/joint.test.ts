import { describe, expect, it } from "vitest";
import { mainFaces, type FaceBox } from "./face";
import { jointContainScale, jointPlacement, jointPortraitRegions } from "./joint-geometry";
import { DEFAULT_SETTINGS, newPhotoItem, photoSize } from "./store";
import { layoutFor, previewSizes } from "./use-preview";

const a: FaceBox = { x: 100, y: 120, w: 80, h: 100, score: 0.95 };
const b: FaceBox = { x: 600, y: 80, w: 120, h: 150, score: 0.96 };
const joint = newPhotoItem(new File([], "pair.jpg"), 2, 0, "joint");

describe("joint portrait safety and alignment", () => {
  it("keeps both people even when one detected face is much smaller", () => {
    expect(mainFaces([a, { ...b, h: 300 }], 2)).toHaveLength(2);
  });
  it("does not crop a joint photo around just one detected face", () => {
    expect(jointPortraitRegions([a], 1000, 1500)).toEqual([]);
  });
  it("creates two isolated crops containing both complete faces", () => {
    const regions = jointPortraitRegions([b, a], 1000, 1500);
    expect(regions).toHaveLength(2);
    for (const region of regions) {
      expect(region.face.x).toBeGreaterThanOrEqual(0);
      expect(region.face.y).toBeGreaterThanOrEqual(0);
      expect(region.face.x + region.face.w).toBeLessThanOrEqual(region.rect.w);
      expect(region.face.y + region.face.h).toBeLessThanOrEqual(region.rect.h);
    }
    expect(regions[0]?.rect.x).toBe(0);
    expect(regions[0]?.rect.w).toBeLessThanOrEqual(regions[1]?.rect.x ?? 0);
  });
  it("matches face sizes and vertical eye line for two separate portraits", () => {
    const [left, right] = jointPlacement({ face: a, leftShoulder: 100, rightShoulder: 100 }, { face: b, leftShoulder: 150, rightShoulder: 150 });
    expect(a.h * left.scale).toBeCloseTo(b.h * right.scale);
    expect(left.faceTop).toBe(right.faceTop);
    expect(left.faceTop).toBe(250);
  });
  it("places connected inner shoulders together without a gap", () => {
    const [left, right] = jointPlacement({ face: a, leftShoulder: 100, rightShoulder: 100 }, { face: b, leftShoulder: 150, rightShoulder: 150 });
    const innerLeft = left.center + 100 * left.scale;
    const innerRight = right.center - 150 * right.scale;
    expect(innerLeft - innerRight).toBeCloseTo(15);
  });
  it("contains an uncertain wide joint shot rather than cutting away the second person", () => {
    const scale = jointContainScale(2000, 1000, 1250, 1000);
    expect(scale).toBe(0.625);
    expect(2000 * scale).toBe(1250);
    expect(1000 * scale).toBeLessThanOrEqual(1000);
  });
  it("prints joint photos only at 50 by 40 mm regardless of single-photo settings", () => {
    expect(photoSize(joint, { ...DEFAULT_SETTINGS, widthMm: 20, heightMm: 25 })).toEqual({ widthMm: 50, heightMm: 40 });
    const layout = layoutFor([joint], DEFAULT_SETTINGS);
    expect(layout.columns).toBe(4);
    expect(layout.rows).toBe(7);
    expect(layout.placements.map((p) => [p.widthMm, p.heightMm])).toEqual([[50, 40], [50, 40]]);
    expect(previewSizes([joint], DEFAULT_SETTINGS)).toEqual([{ widthMm: 50, heightMm: 40 }]);
  });
  it("leaves the existing single portrait size and grid unchanged", () => {
    const single = newPhotoItem(new File([], "single.jpg"), 2, 0);
    expect(photoSize(single, DEFAULT_SETTINGS)).toEqual({ widthMm: 40, heightMm: 50 });
    expect(layoutFor([single], DEFAULT_SETTINGS).columns).toBe(5);
    expect(previewSizes([single, joint], DEFAULT_SETTINGS)).toEqual([{ widthMm: 40, heightMm: 50 }, { widthMm: 50, heightMm: 40 }]);
  });
});