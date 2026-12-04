export type ShareOutcome = "handoff" | "cancelled";
export class FileShareError extends Error {
  constructor(public readonly reason: "unsupported" | "update-apk") {
    super(reason);
  }
}

function cancelled(error: unknown) {
  if (typeof error !== "object" || error === null) return false;
  if ("name" in error && error.name === "AbortError") return true;
  return "message" in error && typeof error.message === "string" && /share cancel(?:ed|led)/i.test(error.message);
}

/** Prepare before showing the confirmation; invoke the result directly from a user tap. */
export async function prepareFileShare(file: File, text: string): Promise<() => Promise<ShareOutcome>> {
  const { Capacitor } = await import("@capacitor/core");
  if (Capacitor.isNativePlatform()) {
    if (!Capacitor.isPluginAvailable("Filesystem") || !Capacitor.isPluginAvailable("Share")) {
      throw new FileShareError("update-apk");
    }
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import("@capacitor/filesystem"), import("@capacitor/share"),
    ]);
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error ?? new Error("File read failed"));
      reader.onload = () => {
        if (typeof reader.result !== "string") return reject(new Error("File read failed"));
        resolve(reader.result.slice(reader.result.indexOf(",") + 1));
      };
      reader.readAsDataURL(file);
    });
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `studio-share/${crypto.randomUUID()}/${safeName}`;
    // Cache is private to the app; Share grants the chosen recipient read access.
    // Do not delete on chooser close: WhatsApp may still be reading the attachment.
    const { uri } = await Filesystem.writeFile({ path, data, directory: Directory.Cache, recursive: true });
    return async () => {
      try {
        await Share.share({ title: file.name, text, files: [uri] });
        return "handoff";
      } catch (error) {
        if (cancelled(error)) return "cancelled";
        throw error;
      }
    };
  }
  const payload: ShareData = { files: [file], text, title: file.name };
  if (typeof navigator.share !== "function" || !navigator.canShare?.({ files: [file] })) {
    throw new FileShareError("unsupported");
  }
  return async () => {
    try {
      await navigator.share(payload);
      return "handoff";
    } catch (error) {
      if (cancelled(error)) return "cancelled";
      throw error;
    }
  };
}