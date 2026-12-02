import { create } from "zustand";
import { supabase } from "@/integrations/supabase/client";

interface WhatsAppState {
  number: string;
  savedNumber: string;
  userId: string | null;
  loading: boolean;
  saving: boolean;
  setNumber: (number: string) => void;
  load: (userId: string) => Promise<void>;
  save: () => Promise<void>;
  reset: () => void;
}

const empty = { number: "", savedNumber: "", userId: null, loading: false, saving: false };
export const useWhatsApp = create<WhatsAppState>((set, get) => ({
  ...empty,
  setNumber: (number) => set({ number }),
  reset: () => set(empty),
  load: async (userId) => {
    set({ ...empty, userId, loading: true });
    try {
      const { data, error } = await supabase.from("user_settings").select("whatsapp_number").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      if (get().userId !== userId) return;
      const number = data?.whatsapp_number ?? "";
      set({ number, savedNumber: number });
    } finally {
      if (get().userId === userId) set({ loading: false });
    }
  },
  save: async () => {
    const { userId, number } = get();
    if (!userId) throw new Error("Not signed in");
    const normalized = normalizeWaNumber(number);
    if (number.trim() && !isValidWaNumber(number)) throw new Error("Invalid WhatsApp number");
    set({ saving: true });
    try {
      const { error } = await supabase.from("user_settings").upsert({ user_id: userId, whatsapp_number: normalized, updated_at: new Date().toISOString() });
      if (error) throw error;
      if (get().userId === userId) set({ number: normalized, savedNumber: normalized });
    } finally {
      if (get().userId === userId) set({ saving: false });
    }
  },
}));

/** Bangladeshi local numbers become E.164 digits. Supports Bangla numerals too. */
export function normalizeWaNumber(raw: string): string {
  let d = raw.replace(/[০-৯]/g, (n) => String("০১২৩৪৫৬৭৮৯".indexOf(n))).replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("01") && d.length === 11) d = "88" + d;
  return d;
}

export function isValidWaNumber(raw: string): boolean {
  const d = normalizeWaNumber(raw);
  return /^[1-9]\d{7,14}$/.test(d);
}

/** Manual handoff only: the user must select WhatsApp and the recipient, or attach the downloaded PDF. */
export async function sendToWhatsApp(number: string, file: File, message: string, download: (b: Blob, n: string) => void) {
  if (!isValidWaNumber(number)) throw new Error("Invalid WhatsApp number");
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text: `${message}\n+${normalizeWaNumber(number)}` });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  download(file, file.name);
  const a = document.createElement("a");
  a.href = `https://wa.me/${normalizeWaNumber(number)}?text=${encodeURIComponent(message)}`;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.click();
}
