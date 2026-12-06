import type { FaceBox, Rect } from "./face";

/** Only two confirmed faces may drive a joint crop; one detection must never discard the other person. */
export function jointPortraitRegions(faces: FaceBox[], width: number, height: number): { rect: Rect; face: FaceBox }[] {
  const ordered = [...faces].sort((a, b) => a.x - b.x);
  const [a, b] = ordered;
  if (ordered.length !== 2 || !a || !b) return [];
  const divider = (a.x + a.w / 2 + b.x + b.w / 2) / 2;
  if (a.x + a.w > divider || b.x < divider) return []; // overlapping faces: keep the original composition
  return ordered.map((face, i) => {
    const minX = i === 0 ? 0 : divider;
    const maxX = i === 0 ? divider : width;
    const x = Math.max(minX, face.x - face.h * 1.7);
    const y = Math.max(0, face.y - face.h * 0.9);
    const right = Math.min(maxX, face.x + face.w + face.h * 1.7);
    const bottom = Math.min(height, face.y + face.h * 3.5);
    const rect = { x: Math.floor(x), y: Math.floor(y), w: Math.ceil(right) - Math.floor(x), h: Math.ceil(bottom) - Math.floor(y) };
    return { rect, face: { ...face, x: face.x - rect.x, y: face.y - rect.y } };
  });
}

export interface JointPortraitGeometry {
  face: FaceBox;
  /** Connected torso edges relative to face centre in source pixels. */
  leftShoulder: number;
  rightShoulder: number;
}

/** One shared face scale / eye line, with touching inner shoulders and bounded head separation. */
export function jointPlacement(a: JointPortraitGeometry, b: JointPortraitGeometry, width = 1250, height = 1000) {
  const targetFace = height * 0.27;
  let scaleA = targetFace / a.face.h;
  let scaleB = targetFace / b.face.h;
  const inner = a.rightShoulder * scaleA + b.leftShoulder * scaleB;
  let separation = Math.max(width * 0.32, Math.min(width * 0.5, inner - width * 0.012));
  const total = a.leftShoulder * scaleA + separation + b.rightShoulder * scaleB;
  const fit = Math.min(1, width / total);
  scaleA *= fit;
  scaleB *= fit;
  separation *= fit;
  const leftWidth = a.leftShoulder * scaleA;
  const rightWidth = b.rightShoulder * scaleB;
  const start = (width - leftWidth - separation - rightWidth) / 2;
  const faceTop = height * 0.25;
  return [
    { scale: scaleA, center: start + leftWidth, faceTop },
    { scale: scaleB, center: start + leftWidth + separation, faceTop },
  ] as const;
}

/** Safe joint fallback uses contain, never cover-crops an undetected second person. */
export function jointContainScale(sourceWidth: number, sourceHeight: number, width: number, height: number) {
  return Math.min(width / sourceWidth, height / sourceHeight);
}