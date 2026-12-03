import { describe, expect, it } from "vitest";
import { isValidWaNumber, normalizeWaNumber } from "./whatsapp";

describe("normalizeWaNumber", () => {
  it("adds 88 to a local Bangladeshi number", () => expect(normalizeWaNumber("01712-345678")).toBe("8801712345678"));
  it("keeps an international number", () => expect(normalizeWaNumber("+8801712345678")).toBe("8801712345678"));
  it("accepts Bangla numerals", () => expect(normalizeWaNumber("০১৭১২৩৪৫৬৭৮")).toBe("8801712345678"));
  it("rejects a short recipient", () => expect(isValidWaNumber("123")).toBe(false));
});
