import { MessageCircle, Download, FileArchive, FileImage, FileText, Loader2, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { isValidWaNumber, prepareWhatsAppShare, useWhatsApp } from "@/lib/studio/whatsapp";
import { FileShareError, type ShareOutcome } from "@/lib/studio/file-share";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildPsdFile } from "@/lib/studio/psd";
import { prepareFileShare } from "@/lib/studio/file-share";
import { useI18n } from "@/lib/i18n";
import { buildPagePng, buildPdf, buildZip, downloadBlob, photoFileName, printPdf, renderAll } from "@/lib/studio/export";
import { jpegWithDpi } from "@/lib/studio/imaging";
import { renderFinal } from "@/lib/studio/render-cache";
import { deleteJobFiles, scheduleSettingsSave } from "@/lib/studio/processor";
import { useDonePhotos, useLayout, usePreviewUrl } from "@/lib/studio/use-preview";
import { useStudio, type PhotoItem, photoAspect } from "@/lib/studio/store";
import { Panel } from "./common";
import { PrintNote } from "./PreviewPanel";

function stamp() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
}

function OneRow({ p, index }: { p: PhotoItem; index: number }) {
  const { t } = useI18n();
  const settings = useStudio((s) => s.settings);
  const url = usePreviewUrl(p, settings, "final", 60);
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="w-9 shrink-0 overflow-hidden rounded border" style={{ aspectRatio: photoAspect(p, settings) }}>
        {url && <img src={url} alt="" className="h-full w-full object-cover" />}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">{p.fileName}</span>
      <Button
        size="sm"
        variant="soft"
        onClick={async () => {
          const c = await renderFinal(p, settings, 300);
          if (c) downloadBlob(await jpegWithDpi(c), photoFileName(p, settings, index));
        }}
      >
        <Download />{t("downloadOne")}
      </Button>
    </li>
  );
}

export function DownloadPanel() {
  const { t } = useI18n();
  const settings = useStudio((s) => s.settings);
  const jobId = useStudio((s) => s.jobId);
  const filesDeleted = useStudio((s) => s.filesDeleted);
  const done = useDonePhotos();
  const layout = useLayout();
  const [busy, setBusy] = useState<string | null>(null);
  const [shareFormat, setShareFormat] = useState<"pdf" | "psd">("pdf");
  const [shareReady, setShareReady] = useState<{ name: string; number: string; send: () => Promise<ShareOutcome> } | null>(null);
  const disabled = !done.length || layout.pageCount === 0 || busy !== null;

  const wa = useWhatsApp();

  function shareError(error: unknown) {
    toast.error(error instanceof FileShareError
      ? t(error.reason === "update-apk" ? "waUpdateApk" : "waShareUnsupported")
      : t("waShareFailed"));
  }

  async function sharePrepared() {
    if (!shareReady || busy !== null) return;
    setBusy("wa");
    try {
      const result = await shareReady.send();
      if (result === "handoff") setShareReady(null);
    } catch (error) {
      shareError(error);
    } finally {
      setBusy(null);
    }
  }

  async function run(kind: "pdf" | "psd" | "png" | "zip" | "print" | "wa") {
    if (kind === "wa" && !wa.savedNumber) return void toast.error(t("waNeedNumber"));
    if (kind === "wa" && !isValidWaNumber(wa.savedNumber)) return void toast.error(t("waInvalid"));
    setBusy(kind);
    try {
      const canvases = await renderAll(done, settings);
      const name = `${settings.sizePreset}_A4_${stamp()}`;
      if (kind === "psd" || (kind === "wa" && shareFormat === "psd")) {
        const file = await buildPsdFile(layout, canvases, name);
        if (kind === "wa") {
          const send = await prepareWhatsAppShare(wa.savedNumber, file, t("waMessage"));
          setShareReady({ name: file.name, number: wa.savedNumber, send });
        } else {
          const { Capacitor } = await import("@capacitor/core");
          if (Capacitor.isNativePlatform()) {
            const send = await prepareFileShare(file, "");
            setShareReady({ name: file.name, number: "", send });
          } else {
            await downloadBlob(file, file.name);
          }
        }
      } else if (kind === "pdf" || kind === "print" || kind === "wa") {
        const pdf = await buildPdf(layout, canvases);
        if (kind === "print") printPdf(pdf);
        else if (kind === "wa") {
          const file = new File([pdf], `${name}.pdf`, { type: "application/pdf" });
          const send = await prepareWhatsAppShare(wa.savedNumber, file, t("waMessage"));
          setShareReady({ name: file.name, number: wa.savedNumber, send });
        }
        else {
          downloadBlob(pdf, `${name}.pdf`);
          if (settings.autoDelete && jobId && !filesDeleted) {
            await deleteJobFiles(jobId);
            useStudio.getState().setFilesDeleted(true);
            toast.success(t("filesDeleted"));
          }
        }
      } else if (kind === "png") {
        if (layout.pageCount === 1) {
          const page = layout.pages[0];
          if (page) downloadBlob(await buildPagePng(page, canvases), `${name}.png`);
        } else {
          const { default: JSZip } = await import("jszip");
          const zip = new JSZip();
          for (const [i, page] of layout.pages.entries()) zip.file(`${name}_page${i + 1}.png`, await buildPagePng(page, canvases));
          downloadBlob(await zip.generateAsync({ type: "blob" }), `${name}_pages.zip`);
        }
      } else {
        downloadBlob(await buildZip(done, canvases, settings), `${name}_photos.zip`);
      }
    } catch (e) {
      console.error(e);
      if (kind === "wa" || e instanceof FileShareError) shareError(e);
      else toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const icon = (k: string, I: typeof Download) => (busy === k ? <Loader2 className="animate-spin" /> : <I />);
  return (
    <Panel title={t("stepDownload")} icon={<Printer className="size-5" />}>
      <div className="grid gap-5">
        <PrintNote />
        <div className="grid gap-3 sm:grid-cols-2">
          <Button variant="hero" size="xl" disabled={disabled} onClick={() => run("pdf")}>{icon("pdf", FileText)}{busy === "pdf" ? t("preparing") : t("downloadPdf")}</Button>
          <Button variant="success" size="xl" disabled={disabled} onClick={() => run("print")}>{icon("print", Printer)}{t("print")}</Button>
          <Button variant="outline" size="lg" disabled={disabled} onClick={() => run("png")}>{icon("png", FileImage)}{t("downloadPng")}</Button>
          <Button variant="outline" size="lg" disabled={disabled} onClick={() => run("zip")}>{icon("zip", FileArchive)}{t("downloadZip")}</Button>
          <Button className="sm:col-span-2 whitespace-normal" variant="outline" size="lg" disabled={disabled} onClick={() => run("psd")}>{icon("psd", FileImage)}{busy === "psd" ? t("preparing") : t("downloadPsd")}</Button>
        </div>
        <div id="whatsapp-send" className="grid gap-2 border-t pt-3">
          {wa.savedNumber && <p className="text-sm font-semibold">{t("waNumber")}: +{wa.savedNumber}</p>}
          <Select value={shareFormat} onValueChange={(value) => { if (value === "pdf" || value === "psd") setShareFormat(value); }} disabled={busy !== null}>
            <SelectTrigger aria-label={t("shareFormat")}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pdf">PDF</SelectItem>
              <SelectItem value="psd">Photoshop (.psd)</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="success" disabled={disabled || !wa.savedNumber} onClick={() => run("wa")}>{icon("wa", MessageCircle)}{t("waSend")}</Button>
          <p className="text-xs text-muted-foreground">{t("waManual")}</p>
        </div>
        <label className="flex items-start gap-3 rounded-xl border p-3">
          <Switch
            checked={settings.autoDelete}
            onCheckedChange={(v) => {
              useStudio.getState().setSettings({ autoDelete: v });
              scheduleSettingsSave();
            }}
          />
          <span>
            <span className="block text-sm font-semibold">{t("autoDelete")}</span>
            <span className="text-xs text-muted-foreground">{t("autoDeleteDesc")}</span>
          </span>
        </label>
        {filesDeleted && <p className="text-sm font-medium text-success">{t("filesDeleted")}</p>}
        {done.length > 0 && (
          <div>
            <h3 className="mb-1 text-sm font-semibold">{t("individualPhotos")}</h3>
            <ul className="divide-y">{done.map((p, i) => <OneRow key={p.id} p={p} index={i + 1} />)}</ul>
          </div>
        )}
      </div>
      <Dialog open={shareReady !== null} onOpenChange={(open) => { if (!open && busy === null) setShareReady(null); }}>
        <DialogContent>
          <DialogTitle>{t("waFileReady")}</DialogTitle>
          <DialogDescription className="break-all">{shareReady?.name}</DialogDescription>
          {shareReady?.number && <p className="text-sm">{t("waNumber")}: +{shareReady.number}</p>}
          <Button variant="success" disabled={busy !== null} onClick={sharePrepared}>
            {icon("wa", MessageCircle)}{t("waShareFile")}
          </Button>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
