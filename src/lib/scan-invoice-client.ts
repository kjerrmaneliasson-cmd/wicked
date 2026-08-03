"use client";

import type { InvoiceScanKind, InvoiceScanResult } from "@/lib/invoice-scan";
import { parseInvoiceText } from "@/lib/parse-invoice-text";

const MAX_OCR_WIDTH = 1600;

function isHeicFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    type.includes("heic") ||
    type.includes("heif") ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

async function convertHeicToJpeg(file: File): Promise<Blob> {
  const heic2any = (await import("heic2any")).default;
  const result = await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality: 0.92,
  });
  const blob = Array.isArray(result) ? result[0] : result;
  if (!(blob instanceof Blob)) {
    throw new Error("Kunde inte konvertera HEIC-bilden.");
  }
  return blob;
}

async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          "Kunde inte öppna bilden. Prova att exportera den som JPG från Fotos.",
        ),
      );
    img.src = src;
  });
}

async function fileToDecodableBlob(file: File): Promise<Blob> {
  if (isHeicFile(file)) {
    return convertHeicToJpeg(file);
  }

  // Vissa iPhone-uppladdningar har fel/tom mime — prova vanlig väg först
  try {
    await createImageBitmap(file).then((b) => b.close());
    return file;
  } catch {
    // Sista chansen: behandla som HEIC
    try {
      return await convertHeicToJpeg(file);
    } catch {
      throw new Error(
        "Kunde inte läsa bilden (HEIC/okänt format). Spara som JPG och försök igen.",
      );
    }
  }
}

/** Gör en canvas som både preview och Tesseract kan använda. */
async function normalizeImageForOcr(file: File): Promise<{
  previewUrl: string;
  canvas: HTMLCanvasElement;
}> {
  const decodable = await fileToDecodableBlob(file);
  const objectUrl = URL.createObjectURL(decodable);

  try {
    const img = await loadImageElement(objectUrl);
    const scale =
      img.naturalWidth > MAX_OCR_WIDTH
        ? MAX_OCR_WIDTH / img.naturalWidth
        : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Kunde inte behandla bilden.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const previewUrl = canvas.toDataURL("image/jpeg", 0.9);
    return { previewUrl, canvas };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function scanWithLocalOcr(
  canvas: HTMLCanvasElement,
  kind: InvoiceScanKind,
): Promise<InvoiceScanResult> {
  const Tesseract = (await import("tesseract.js")).default;
  // Skicka canvas direkt — undviker filformatsproblem i worker
  const { data } = await Tesseract.recognize(canvas, "swe+eng", {
    logger: () => undefined,
  });

  return parseInvoiceText(data.text || "", kind, [
    "Läste fakturan lokalt i webbläsaren. Kontrollera alla fält noga.",
  ]);
}

export async function scanInvoiceFile(
  file: File,
  kind: InvoiceScanKind,
  onStatus?: (message: string) => void,
  onPreview?: (previewUrl: string) => void,
): Promise<{ previewUrl: string; result: InvoiceScanResult }> {
  onStatus?.(
    isHeicFile(file)
      ? "Konverterar HEIC-bild…"
      : "Förbereder bilden…",
  );

  const { previewUrl, canvas } = await normalizeImageForOcr(file);
  onPreview?.(previewUrl);

  onStatus?.("Läser texten i bilden… (kan ta 10–30 sek)");
  try {
    const result = await scanWithLocalOcr(canvas, kind);
    return { previewUrl, result };
  } catch (error) {
    if (error instanceof Error && /HEIC|format|image/i.test(error.message)) {
      throw error;
    }
    throw new Error(
      "Kunde inte läsa texten i bilden. Prova en rakare JPG/PNG utan skuggor.",
    );
  }
}
