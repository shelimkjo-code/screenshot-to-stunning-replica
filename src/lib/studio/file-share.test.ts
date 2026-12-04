import { beforeEach, describe, expect, it, vi } from "vitest";
import { FileShareError, prepareFileShare } from "./file-share";
import { prepareWhatsAppShare } from "./whatsapp";

const native = vi.hoisted(() => ({
  isNativePlatform: vi.fn(() => false),
  isPluginAvailable: vi.fn(() => true),
  writeFile: vi.fn(async () => ({ uri: "file:///cache/studio-share/A4.pdf" })),
  share: vi.fn(async () => ({})),
}));
vi.mock("@capacitor/core", () => ({ Capacitor: native }));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: native, Directory: { Cache: "CACHE" } }));
vi.mock("@capacitor/share", () => ({ Share: native }));

const file = new File(["%PDF-1.4\n"], "A4.pdf", { type: "application/pdf" });
beforeEach(() => {
  vi.clearAllMocks();
  native.isNativePlatform.mockReturnValue(false);
  native.isPluginAvailable.mockReturnValue(true);
  native.share.mockResolvedValue({});
  Object.defineProperty(navigator, "canShare", { configurable: true, value: vi.fn(() => true) });
  Object.defineProperty(navigator, "share", { configurable: true, value: vi.fn(async () => undefined) });
});

describe("WhatsApp file handoff", () => {
  it("attaches the actual A4 PDF and saved recipient, not just a message", async () => {
    const send = await prepareWhatsAppShare("01712-345678", file, "Ready");
    expect(navigator.share).not.toHaveBeenCalled();
    await expect(send()).resolves.toBe("handoff");
    expect(navigator.share).toHaveBeenCalledWith({ files: [file], text: "Ready\n+8801712345678", title: "A4.pdf" });
  });

  it("writes the PDF bytes privately and passes its native file URI to Android Share", async () => {
    native.isNativePlatform.mockReturnValue(true);
    const send = await prepareFileShare(file, "Ready");
    expect(native.writeFile).toHaveBeenCalledWith({
      path: expect.stringMatching(/^studio-share\/[^/]+\/A4\.pdf$/),
      data: "JVBERi0xLjQK", directory: "CACHE", recursive: true,
    });
    expect(native.share).not.toHaveBeenCalled();
    await expect(send()).resolves.toBe("handoff");
    expect(native.share).toHaveBeenCalledWith({ title: "A4.pdf", text: "Ready", files: ["file:///cache/studio-share/A4.pdf"] });
    expect(navigator.share).not.toHaveBeenCalled();
  });

  it("rejects old APKs without the required plugins instead of opening text-only WhatsApp", async () => {
    native.isNativePlatform.mockReturnValue(true);
    native.isPluginAvailable.mockReturnValue(false);
    await expect(prepareWhatsAppShare("01712345678", file, "Ready")).rejects.toMatchObject({ reason: "update-apk" });
    expect(native.writeFile).not.toHaveBeenCalled();
    expect(navigator.share).not.toHaveBeenCalled();
  });

  it("reports unsupported file sharing without falling back to text or a blob download", async () => {
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => false });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click");
    await expect(prepareWhatsAppShare("01712345678", file, "Ready")).rejects.toBeInstanceOf(FileShareError);
    expect(click).not.toHaveBeenCalled();
    click.mockRestore();
  });

  it("does not report browser cancellation as delivery", async () => {
    Object.defineProperty(navigator, "share", { configurable: true, value: vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError")) });
    const send = await prepareFileShare(file, "Ready");
    await expect(send()).resolves.toBe("cancelled");
  });

  it("does not report Android chooser cancellation as delivery", async () => {
    native.isNativePlatform.mockReturnValue(true);
    native.share.mockRejectedValue(new Error("Share canceled"));
    const send = await prepareFileShare(file, "Ready");
    await expect(send()).resolves.toBe("cancelled");
  });
});