import type { InvoiceScanKind, InvoiceScanResult } from "@/lib/invoice-scan";

function parseSwedishAmount(raw: string): number | null {
  const cleaned = raw
    .replace(/\s/g, "")
    .replace(/kr/gi, "")
    .replace(/sek/gi, "")
    .replace(/\.(?=\d{3}(?:[.,]|$))/g, "")
    .replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function toIsoDate(raw: string): string | null {
  const m = raw.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
    const [, y, mo, d] = m;
    return `${y}-${mo!.padStart(2, "0")}-${d!.padStart(2, "0")}`;
  }
  const m2 = raw.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m2) {
    const [, d, mo, y] = m2;
    return `${y}-${mo!.padStart(2, "0")}-${d!.padStart(2, "0")}`;
  }
  return null;
}

function pickAmount(text: string, labels: RegExp[]): number | null {
  for (const label of labels) {
    // Tillåt t.ex. "ATT BETALA SEK 42 000,00" eller "Exkl. moms: 33 600,00"
    const re = new RegExp(
      `${label.source}[^\\d\\n]{0,24}([\\d\\s]+[.,]\\d{2})`,
      "i",
    );
    const match = text.match(re);
    if (match?.[1]) {
      const amount = parseSwedishAmount(match[1]);
      if (amount != null) return amount;
    }
  }
  return null;
}

function pickDate(text: string, labels: RegExp[]): string | null {
  for (const label of labels) {
    const re = new RegExp(
      `${label.source}\\s*[:]?\\s*(\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/.]\\d{1,2}[-/.]\\d{4})`,
      "i",
    );
    const match = text.match(re);
    if (match?.[1]) {
      const iso = toIsoDate(match[1]);
      if (iso) return iso;
    }
  }
  return null;
}

function pickInvoiceNumber(text: string): string | null {
  const patterns = [
    /fakturan(?:ummer|r\.?)\s*[:#]?\s*([A-Za-z0-9\-\/]+)/i,
    /fakturanr\.?\s*[:#]?\s*([A-Za-z0-9\-\/]+)/i,
    /invoice\s*(?:no|number|#)?\s*[:#]?\s*([A-Za-z0-9\-\/]+)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}

function guessPartyName(text: string, kind: InvoiceScanKind): string | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3 && l.length <= 80);

  if (kind === "supplier") {
    const labeled = text.match(
      /(?:leverantör|avsändare|från)\s*[:]\s*(.+)/i,
    );
    if (labeled?.[1]) return labeled[1].trim();

    // Företagsnamn nära org.nr / bankgiro = oftast avsändaren (sidfot)
    const nearFooter = text.match(
      /([A-ZÅÄÖ][A-Za-zÅÄÖåäö0-9 &.\-]{2,50}\sAB)\s*(?:\n|\r|.).{0,160}?(?:org\.?\s*nr|bankgiro|iban)/i,
    );
    if (nearFooter?.[1]) return nearFooter[1].trim();

    // Annars första raden (logotyp/namn högst upp), inte ordet Faktura
    const header = lines.find(
      (l) =>
        !/^faktura$/i.test(l) &&
        !/org\.?nr|moms|telefon|www\.|@|bankgiro|iban|att betala|förfall/i.test(
          l,
        ) &&
        /[A-Za-zÅÄÖåäö]{3,}/.test(l),
    );
    return header ?? null;
  }

  const labeled = text.match(
    /(?:kund|faktureras|mottagare|till)\s*[:]\s*(.+)/i,
  );
  if (labeled?.[1]) return labeled[1].trim();

  // Mottagare står ofta direkt under rubriken Faktura
  const afterTitle = text.match(
    /faktura\s*\n+\s*([A-ZÅÄÖ][A-Za-zÅÄÖåäö0-9 &.\-]{2,60})/i,
  );
  if (afterTitle?.[1]) return afterTitle[1].trim();

  const candidate = lines.find(
    (l) =>
      !/faktura|org\.?nr|moms|telefon|www\.|@|bankgiro|iban|att betala/i.test(
        l,
      ) && /[A-Za-zÅÄÖåäö]{3,}/.test(l),
  );
  return candidate ?? null;
}

export function parseInvoiceText(
  text: string,
  kind: InvoiceScanKind,
  extraWarnings: string[] = [],
): InvoiceScanResult {
  const invoiceNumber = pickInvoiceNumber(text);
  const invoiceDate = pickDate(text, [
    /fakturadatum/,
    /invoice\s*date/,
  ]);
  const dueDate = pickDate(text, [
    /förfallodatum/,
    /forfallodatum/,
    /due\s*date/,
    /betalningsdatum/,
  ]);
  const amountIncVat = pickAmount(text, [
    /att\s*betala/,
    /totalsumma/,
    /summa\s*inkl/,
    /belopp\s*inkl/,
    /total/,
  ]);
  const amountExVat = pickAmount(text, [
    /exkl\.?\s*moms/,
    /belopp\s*exkl/,
    /summa\s*exkl/,
    /netto/,
  ]);
  const vatAmount = pickAmount(text, [
    /moms\s*\(?25%?\)?/,
    /momsbelopp/,
    /moms\s*25/,
  ]);
  const party = guessPartyName(text, kind);

  const missingFields: string[] = [];
  const warnings = [...extraWarnings];

  if (kind === "customer" && !party) missingFields.push("customerName");
  if (kind === "supplier" && !party) missingFields.push("supplierName");
  if (!invoiceNumber) missingFields.push("invoiceNumber");
  if (!invoiceDate) missingFields.push("invoiceDate");
  if (!dueDate) missingFields.push("dueDate");
  if (amountExVat == null && amountIncVat == null) {
    missingFields.push("amountExVat");
  }

  let confidence: InvoiceScanResult["confidence"] = "low";
  const found =
    Number(Boolean(party)) +
    Number(Boolean(invoiceNumber)) +
    Number(Boolean(invoiceDate || dueDate)) +
    Number(amountExVat != null || amountIncVat != null);
  if (found >= 3) confidence = "medium";
  if (found >= 4 && missingFields.length <= 1) confidence = "high";

  if (!text.trim()) {
    warnings.push("Kunde knappt läsa någon text — ta en skarpare bild.");
  }

  // Inkommande leverantörsfaktura på kundfaktura-sidan?
  if (
    kind === "customer" &&
    /att\s*betala/i.test(text) &&
    /bankgiro|ocr|förfallodatum/i.test(text)
  ) {
    warnings.push(
      "Det här ser ut som en leverantörsfaktura till er. Lägg den hellre under Skulder.",
    );
  }

  return {
    customerName: kind === "customer" ? party : null,
    supplierName: kind === "supplier" ? party : null,
    projectName: null,
    invoiceNumber,
    invoiceDate,
    dueDate,
    amountExVat,
    amountIncVat,
    vatAmount,
    notes: null,
    missingFields,
    warnings,
    confidence,
  };
}
