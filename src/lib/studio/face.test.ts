import { describe, expect, it } from "vitest";
import { mainFaces, smartCropRect } from "./face";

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
});