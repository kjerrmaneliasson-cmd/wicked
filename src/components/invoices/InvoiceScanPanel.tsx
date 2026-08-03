"use client";

import { useRef, useState } from "react";
import { SecondaryButton } from "@/components/ui/FormField";
import {
  labelFields,
  type InvoiceScanKind,
  type InvoiceScanResult,
} from "@/lib/invoice-scan";
import { scanInvoiceFile } from "@/lib/scan-invoice-client";

export function InvoiceScanPanel({
  kind,
  onParsed,
}: {
  kind: InvoiceScanKind;
  onParsed: (result: InvoiceScanResult) => void;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<string | null>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setSummary(null);
    setStatus("Förbereder bilden…");
    setLoading(true);

    try {
      const { previewUrl, result } = await scanInvoiceFile(
        file,
        kind,
        setStatus,
        setPreview,
      );
      setPreview(previewUrl);
      onParsed(result);

      const missing = labelFields(result.missingFields);
      if (missing.length === 0) {
        setSummary(
          "Jag läste fakturan och fyllde i fälten. Dubbelkolla innan du sparar.",
        );
      } else {
        setSummary(
          `Jag fyllde i det jag kunde. Fyll i själv: ${missing.join(", ")}.`,
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Kunde inte läsa fakturan.";
      setError(message);
    } finally {
      setLoading(false);
      setStatus("");
      if (cameraRef.current) cameraRef.current.value = "";
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <section className="rounded-[var(--radius)] border border-dashed border-accent/35 bg-accent-soft/30 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-semibold text-ink">Fota fakturan</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            Ta en bild eller ladda upp. Jag fyller i det jag kan — resten får du
            komplettera.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SecondaryButton
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={loading}
          >
            Öppna kamera
          </SecondaryButton>
          <SecondaryButton
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={loading}
          >
            Ladda upp bild
          </SecondaryButton>
        </div>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*,.heic,.heif,image/heic,image/heif"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.heic,.heif,image/heic,image/heif"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview}
          alt="Förhandsvisning av faktura"
          className="mt-4 max-h-48 w-full rounded-[var(--radius)] border border-border object-contain bg-surface"
        />
      ) : null}

      {loading ? (
        <p className="mt-3 text-sm font-medium text-accent" aria-live="polite">
          {status || "Läser fakturan…"}
        </p>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {summary ? (
        <p
          className="mt-3 rounded-[var(--radius)] border border-border bg-surface px-3 py-2 text-sm text-ink"
          role="status"
        >
          {summary}
        </p>
      ) : null}
    </section>
  );
}

export function fieldNeedsAttention(
  field: string,
  missingFields: string[],
): boolean {
  return missingFields.includes(field);
}
