import type { Psd, Layer } from "ag-psd";
import { makeCanvas } from "./imaging";
import { A4, mmToPx, PRINT_DPI, type LayoutResult, type PlacedPhoto } from "./layout";

export const PSD_MIME = "image/vnd.adobe.photoshop";

/** One real PSD per sheet; copies are independent, movable raster layers. */
export function createPsdDocument(page: PlacedPhoto[], canvases: Map<string, HTMLCanvasElement>): Psd {
  const width = mmToPx(A4.widthMm);
  const height = mmToPx(A4.heightMm);
  const background = makeCanvas(width, height);
  const bg = background.getContext("2d");
  if (!bg) throw new Error("Canvas unavailable");
  // Paper white is print data, not a UI theme colour.
  bg.fillStyle = "#ffffff";
  bg.fillRect(0, 0, width, height);
  const composite = makeCanvas(width, height);
  const ctx = composite.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(background, 0, 0);
  const children: Layer[] = [{ name: "Paper", canvas: background }];
  for (const placement of page) {
    const source = canvases.get(placement.id);
    if (!source) throw new Error("A photo could not be rendered");
    const canvas = makeCanvas(mmToPx(placement.widthMm), mmToPx(placement.heightMm));
    const layerCtx = canvas.getContext("2d");
    if (!layerCtx) throw new Error("Canvas unavailable");
    layerCtx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const left = mmToPx(placement.xMm);
    const top = mmToPx(placement.yMm);
    children.push({ name: `Photo ${placement.id} - copy ${placement.copyIndex + 1}`, left, top, canvas });
    ctx.drawImage(canvas, left, top);
  }
  return {
    width, height, canvas: composite, children,
    imageResources: {
      resolutionInfo: {
        horizontalResolution: PRINT_DPI, horizontalResolutionUnit: "PPI", widthUnit: "Centimeters",
        verticalResolution: PRINT_DPI, verticalResolutionUnit: "PPI", heightUnit: "Centimeters",
      },
    },
  };
}

export async function buildPsdFile(layout: LayoutResult, canvases: Map<string, HTMLCanvasElement>, name: string): Promise<File> {
  const { writePsd } = await import("ag-psd");
  const first = layout.pages[0];
  if (!first) throw new Error("No printable pages");
  if (layout.pages.length === 1) {
    return new File([writePsd(createPsdDocument(first, canvases))], `${name}.psd`, { type: PSD_MIME });
  }
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const [index, page] of layout.pages.entries()) {
    zip.file(`${name}_page${index + 1}.psd`, writePsd(createPsdDocument(page, canvases)));
  }
  return new File([await zip.generateAsync({ type: "blob" })], `${name}_PSD_pages.zip`, { type: "application/zip" });
}