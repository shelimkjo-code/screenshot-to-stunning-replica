/** Conservative fit of the connected torso, never an invented extension of clothing. */
export interface ShoulderFit {
  scale: number;
  center: number;
}

export function fitShoulders(
  pixels: Uint8ClampedArray, width: number, height: number,
  frame: { width: number; height: number; scale: number; anchorX: number; crownY: number; crownOffset: number },
): ShoulderFit {
  const original = { scale: frame.scale, center: frame.width / 2 };
  if (width <= 0 || height <= 0 || frame.scale <= 0) return original;
  // Opaque originals contain no trustworthy cut-out boundary.
  let transparent = 0;
  for (let i = 3; i < pixels.length; i += 4) if ((pixels[i] ?? 255) < 20) transparent++;
  if (transparent < width * height * 0.01) return original;
  const anchor = Math.round(frame.anchorX);
  if (anchor < 0 || anchor >= width) return original;
  // Keep at least the existing shoulder framing: at most 15% more zoom,
  // and a face shift no larger than 4% of the print width.
  for (let step = 0; step <= 30; step++) {
    const scale = frame.scale * (1 + step * 0.005);
    let lower = original.center - frame.width * 0.04;
    let upper = original.center + frame.width * 0.04;
    let valid = true;
    for (const fraction of [0.93, 0.96, 0.99]) {
      const y = Math.floor(frame.crownY + (fraction * frame.height - frame.crownOffset) / scale);
      const solid = (x: number) => (pixels[(y * width + x) * 4 + 3] ?? 0) >= 128;
      if (y < 0 || y >= height || !solid(anchor)) { valid = false; break; }
      let left = anchor;
      let right = anchor;
      while (left > 0 && solid(left - 1)) left--;
      while (right + 1 < width && solid(right + 1)) right++;
      // Detached debris is deliberately excluded by the connected run.
      lower = Math.max(lower, frame.width - scale * (right + 1 - frame.anchorX));
      upper = Math.min(upper, scale * (frame.anchorX - left));
    }
    if (valid && lower <= upper) {
      return { scale, center: Math.min(upper, Math.max(lower, original.center)) };
    }
  }
  // A missing/narrow shoulder must not trigger an extreme crop or fake pixels.
  return original;
}