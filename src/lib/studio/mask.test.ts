import { describe, expect, it } from "vitest";
import { maskHasSubject } from "./mask";

describe("subject mask validation", () => {
  it("rejects fully empty masks", () => expect(maskHasSubject(new Uint8Array(100), 1)).toBe(false));
  it("rejects tiny fragments", () => expect(maskHasSubject(Uint8Array.from({ length: 100 }, (_, i) => i === 0 ? 255 : 0), 1)).toBe(false));
  it("accepts a visible subject", () => expect(maskHasSubject(Uint8Array.from({ length: 100 }, (_, i) => i < 40 ? 255 : 0), 1)).toBe(true));
});