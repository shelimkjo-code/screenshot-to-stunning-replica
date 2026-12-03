/** Reject empty or fragmented subject masks instead of producing an empty coloured print. */
export function maskHasSubject(data: ArrayLike<number>, channels: number): boolean {
  if (!Number.isInteger(channels) || channels < 1 || data.length === 0) return false;
  let solid = 0;
  for (let i = 0; i < data.length; i += channels) if ((data[i] ?? 0) > 128) solid++;
  return solid >= Math.ceil((data.length / channels) * 0.02);
}

/** Remove detached matting debris, retaining significant people and their soft hair edges. */
export function cleanPortraitMask(data: ArrayLike<number>, width: number, height: number, channels = 1): Uint8Array {
  const count = width * height;
  if (width <= 0 || height <= 0 || channels < 1 || data.length < count * channels) return new Uint8Array();
  const labels = new Int32Array(count);
  const queue = new Int32Array(count);
  const sizes: number[] = [0];
  let label = 0;
  for (let start = 0; start < count; start++) {
    if (labels[start] || (data[start * channels] ?? 0) < 32) continue;
    label++;
    let head = 0;
    let tail = 1;
    queue[0] = start;
    labels[start] = label;
    while (head < tail) {
      const index = queue[head++];
      if (index === undefined) continue;
      const x = index % width;
      const neighbours = [index - width, index + width, ...(x > 0 ? [index - 1] : []), ...(x < width - 1 ? [index + 1] : [])];
      for (const n of neighbours) {
        if (n < 0 || n >= count || labels[n] || (data[n * channels] ?? 0) < 32) continue;
        labels[n] = label;
        queue[tail++] = n;
      }
    }
    sizes[label] = tail;
  }
  const largest = sizes.reduce((a, b) => Math.max(a, b), 0);
  const out = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const component = labels[i] ?? 0;
    if (!component || (sizes[component] ?? 0) < largest * 0.08) continue;
    // Suppress weak background haze without hard-thresholding natural hair edges.
    const alpha = data[i * channels] ?? 0;
    const t = Math.max(0, Math.min(1, (alpha - 24) / 207));
    out[i] = Math.round(255 * t * t * (3 - 2 * t));
  }
  return out;
}