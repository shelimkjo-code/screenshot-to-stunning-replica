import { Check, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { isValidWaNumber, useWhatsApp } from "@/lib/studio/whatsapp";

export function WhatsAppRecipient() {
  const { t } = useI18n();
  const wa = useWhatsApp();
  const saved = !!wa.savedNumber && wa.number === wa.savedNumber;
  async function save() {
    if (wa.number.trim() && !isValidWaNumber(wa.number)) return void toast.error(t("waInvalid"));
    try {
      await wa.save();
      toast.success(t("waSaved"));
    } catch {
      toast.error(t("waSaveError"));
    }
  }
  return (
    <div className="mb-4 grid gap-2 border-b pb-4">
      <label htmlFor="wa-number" className="text-sm font-semibold">{t("waNumber")}</label>
      <div className="flex flex-wrap gap-2">
        <Input id="wa-number" className="min-w-0 flex-1 basis-36" type="tel" inputMode="tel" placeholder="01XXXXXXXXX" value={wa.number} disabled={wa.loading || wa.saving} onChange={(e) => wa.setNumber(e.target.value)} />
        <Button variant="outline" disabled={wa.loading || wa.saving || saved} onClick={save}>
          {wa.saving || wa.loading ? <Loader2 className="animate-spin" /> : saved ? <Check /> : <Save />}
          {saved ? t("waSaved") : t("waSave")}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{t("waNumberHint")}</p>
    </div>
  );
}
