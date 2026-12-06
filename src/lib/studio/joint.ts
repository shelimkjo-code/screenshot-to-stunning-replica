import { detectFaces, mainFaces, type FaceBox } from "./face";
import { canvasToBlob, makeCanvas } from "./imaging";
import { jointContainScale, jointPlacement, jointPortraitRegions, type JointPortraitGeometry } from "./joint-geometry";

type Source = CanvasImageSource & { width: number; height: number };
interface Portrait { source: Source; face: FaceBox }
const WIDTH = 1250;
const HEIGHT = 1000;

function context(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

/** Connected torso runs, not loose mask fragments, determine how close shoulders should sit. */
function geometry({ source, face }: Portrait): JointPortraitGeometry {
  const ratio = Math.min(1, 512 / Math.max(source.width, source.height));
  const c = makeCanvas(source.width * ratio, source.height * ratio);
  const ctx = context(c);
  ctx.drawImage(source, 0, 0, c.width, c.height);
  const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
  const cx = Math.max(0, Math.min(c.width - 1, Math.round((face.x + face.w / 2) * ratio)));
  const left: number[] = [];
  const right: number[] = [];
  for (let y = Math.max(0, Math.round((face.y + face.h * 1.4) * ratio)); y < Math.min(c.height, (face.y + face.h * 2.3) * ratio); y++) {
    if ((pixels[(y * c.width + cx) * 4 + 3] ?? 0) < 100) continue;
    let l = cx;
    let r = cx;
    while (l > 0 && (pixels[(y * c.width + l - 1) * 4 + 3] ?? 0) > 100) l--;
    while (r < c.width - 1 && (pixels[(y * c.width + r + 1) * 4 + 3] ?? 0) > 100) r++;
    left.push((cx - l) / ratio);
    right.push((r - cx) / ratio);
  }
  const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? face.h;
  return { face, leftShoulder: Math.max(face.w * 0.7, median(left)), rightShoulder: Math.max(face.w * 0.7, median(right)) };
}

function compose(a: Portrait, b: Portrait, opaque = false): HTMLCanvasElement {
  const c = makeCanvas(WIDTH, HEIGHT);
  const ctx = context(c);
  const placements = opaque
    ? [{ scale: HEIGHT * 0.27 / a.face.h, center: WIDTH * 0.25, faceTop: HEIGHT * 0.25 }, { scale: HEIGHT * 0.27 / b.face.h, center: WIDTH * 0.75, faceTop: HEIGHT * 0.25 }]
    : jointPlacement(geometry(a), geometry(b), WIDTH, HEIGHT);
  if (opaque) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  [a, b].forEach((portrait, i) => {
    const placement = placements[i];
    if (!placement) return;
    ctx.save();
    if (opaque) { ctx.beginPath(); ctx.rect(i * WIDTH / 2, 0, WIDTH / 2, HEIGHT); ctx.clip(); }
    ctx.drawImage(portrait.source,
      placement.center - (portrait.face.x + portrait.face.w / 2) * placement.scale,
      placement.faceTop - portrait.face.y * placement.scale,
      portrait.source.width * placement.scale, portrait.source.height * placement.scale);
    ctx.restore();
  });
  return c;
}

/** Initial intact pair, so enhancement still sees both people; final shoulder fitting follows matting. */
export async function combineJoint(a: File, b: File): Promise<File> {
  const [ia, ib] = await Promise.all([createImageBitmap(a), createImageBitmap(b)]);
  try {
    const [fa, fb] = await Promise.all([detectFaces(ia).catch(() => []), detectFaces(ib).catch(() => [])]);
    const A = mainFaces(fa, 1)[0];
    const B = mainFaces(fb, 1)[0];
    let c: HTMLCanvasElement;
    if (A && B) c = compose({ source: ia, face: A }, { source: ib, face: B }, true);
    else {
      c = makeCanvas(WIDTH, HEIGHT);
      const ctx = context(c);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      [ia, ib].forEach((img, i) => {
        const k = jointContainScale(img.width, img.height, WIDTH / 2, HEIGHT);
        ctx.drawImage(img, i * WIDTH / 2 + (WIDTH / 2 - img.width * k) / 2, (HEIGHT - img.height * k) / 2, img.width * k, img.height * k);
      });
    }
    return new File([await canvasToBlob(c, "image/jpeg", 0.95)], `joint_${Date.now()}.jpg`, { type: "image/jpeg" });
  } finally { ia.close(); ib.close(); }
}

/** Matte each person separately: a single-person matting model must not choose just one of a pair. */
export async function removeJointBackground(blob: Blob, remove: (portrait: Blob, index: number) => Promise<Blob>): Promise<Blob> {
  const intact = await createImageBitmap(blob);
  try {
    const faces = mainFaces(await detectFaces(intact, 2).catch(() => []), 2);
    const regions = jointPortraitRegions(faces, intact.width, intact.height);
    if (regions.length !== 2) {
      // Unknown faces: preserve positions, but matte overlapping halves so MODNet cannot choose just one person.
      const result = makeCanvas(intact.width, intact.height);
      const output = context(result);
      for (let index = 0; index < 2; index++) {
        const left = Math.round(intact.width * (index === 0 ? 0 : 0.4));
        const right = Math.round(intact.width * (index === 0 ? 0.6 : 1));
        const half = makeCanvas(right - left, intact.height);
        context(half).drawImage(intact, left, 0, half.width, half.height, 0, 0, half.width, half.height);
        const cut = await createImageBitmap(await remove(await canvasToBlob(half, "image/png"), index));
        try {
          output.save();
          output.beginPath();
          output.rect(index * intact.width / 2, 0, intact.width / 2, intact.height);
          output.clip();
          output.drawImage(cut, left, 0, half.width, half.height);
          output.restore();
        } finally { cut.close(); }
      }
      return await canvasToBlob(result, "image/png");
    }
    const portraits: Portrait[] = [];
    try {
      for (const [index, region] of regions.entries()) {
        const c = makeCanvas(region.rect.w, region.rect.h);
        context(c).drawImage(intact, region.rect.x, region.rect.y, region.rect.w, region.rect.h, 0, 0, c.width, c.height);
        const cut = await createImageBitmap(await remove(await canvasToBlob(c, "image/png"), index));
        portraits.push({ source: cut, face: { ...region.face, x: region.face.x * cut.width / c.width, y: region.face.y * cut.height / c.height,
          w: region.face.w * cut.width / c.width, h: region.face.h * cut.height / c.height } });
      }
      const [a, b] = portraits;
      if (!a || !b) throw new Error("Joint portraits unavailable");
      return await canvasToBlob(compose(a, b), "image/png");
    } finally { for (const p of portraits) if (p.source instanceof ImageBitmap) p.source.close(); }
  } finally { intact.close(); }
}