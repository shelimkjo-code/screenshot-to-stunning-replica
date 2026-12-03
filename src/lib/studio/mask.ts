/** Reject empty or fragmented subject masks instead of producing an empty coloured print. */
export function maskHasSubject(data: ArrayLike<number>, channels: number): boolean {
  if (!Number.isInteger(channels) || channels < 1 || data.length === 0) return false;
  let solid = 0;
  for (let i = 0; i < data.length; i += channels) if ((data[i] ?? 0) > 128) solid++;
  return solid >= Math.ceil((data.length / channels) * 0.02);
}