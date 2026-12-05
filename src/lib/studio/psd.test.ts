import { describe, expect, it, vi, afterEach } from "vitest";
import { createPsdDocument } from "./psd";
import { computeLayout } from "./layout";

afterEach(() => vi.restoreAllMocks());

describe("Photoshop print geometry", () => {
  it("keeps A4 at 300 DPI with one independently placed layer per copy", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    const layout = computeLayout({ photoWidthMm: 40, photoHeightMm: 50, marginMm: 3, gapMm: 1, items: [{ id: "a", copies: 2 }] });
    const page = layout.pages[0];
    if (!page) throw new Error("Missing page");
    const doc = createPsdDocument(page, new Map([["a", document.createElement("canvas")]]));
    expect([doc.width, doc.height]).toEqual([2480, 3508]);
    expect(doc.imageResources?.resolutionInfo?.horizontalResolution).toBe(300);
    expect(doc.imageResources?.resolutionInfo?.verticalResolution).toBe(300);
    expect(doc.children).toHaveLength(3);
    expect(doc.children?.[1]?.canvas?.width).toBe(472);
    expect(doc.children?.[1]?.canvas?.height).toBe(591);
    expect(doc.children?.[1]?.left).toBe(35);
    expect(doc.children?.[2]?.left).toBe(520);
    expect(doc.children?.[1]?.top).toBe(35);
  });
  it("never exports a sheet with silently missing photos", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ fillRect: vi.fn(), drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    const layout = computeLayout({ photoWidthMm: 40, photoHeightMm: 50, marginMm: 3, gapMm: 1, items: [{ id: "missing", copies: 1 }] });
    expect(() => createPsdDocument(layout.pages[0] ?? [], new Map())).toThrow("A photo could not be rendered");
  });
});