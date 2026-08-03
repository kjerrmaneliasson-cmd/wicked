import { NextResponse } from "next/server";
import {
  invoiceScanKindSchema,
  invoiceScanResultSchema,
  type InvoiceScanResult,
} from "@/lib/invoice-scan";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM_PROMPT = `Du läser svenska fakturabilder och extraherar data till ett ekonomiverktyg för byggföretag.
Svara ENDAST med giltig JSON enligt schemat. Använd null när något saknas eller är otydligt.
Datum ska vara YYYY-MM-DD. Belopp ska vara tal utan valutatecken (svenska mellanslag borttagna, decimalpunkt).
Om du är osäker: sätt fältet till null och lägg till fältnamnet i missingFields samt en kort svensk varning i warnings.
Hitta inte på värden.`;

function buildUserPrompt(kind: "customer" | "supplier") {
  if (kind === "customer") {
    return `Detta är en kundfaktura (utgående). Extrahera:
- customerName: mottagarens/kundens namn
- projectName: projekt om det syns
- invoiceNumber, invoiceDate, dueDate
- amountExVat, vatAmount, amountIncVat
- notes: kort sammanfattning av vad fakturan gäller om det syns

JSON-schema:
{
  "customerName": string|null,
  "supplierName": null,
  "projectName": string|null,
  "invoiceNumber": string|null,
  "invoiceDate": "YYYY-MM-DD"|null,
  "dueDate": "YYYY-MM-DD"|null,
  "amountExVat": number|null,
  "amountIncVat": number|null,
  "vatAmount": number|null,
  "notes": string|null,
  "missingFields": string[],
  "warnings": string[],
  "confidence": "high"|"medium"|"low"
}`;
  }

  return `Detta är en leverantörsfaktura (inkommande). Extrahera:
- supplierName: avsändarens/leverantörens namn
- invoiceNumber, invoiceDate, dueDate
- amountExVat om möjligt, annars amountIncVat
- notes: kort vad fakturan gäller

JSON-schema:
{
  "customerName": null,
  "supplierName": string|null,
  "projectName": string|null,
  "invoiceNumber": string|null,
  "invoiceDate": "YYYY-MM-DD"|null,
  "dueDate": "YYYY-MM-DD"|null,
  "amountExVat": number|null,
  "amountIncVat": number|null,
  "vatAmount": number|null,
  "notes": string|null,
  "missingFields": string[],
  "warnings": string[],
  "confidence": "high"|"medium"|"low"
}`;
}

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1]?.trim() ?? trimmed;
  return JSON.parse(raw);
}

function finalizeResult(
  parsed: InvoiceScanResult,
  kind: "customer" | "supplier",
) {
  const missing = new Set(parsed.missingFields);
  const warnings = [...parsed.warnings];

  if (kind === "customer" && !parsed.customerName) missing.add("customerName");
  if (kind === "supplier" && !parsed.supplierName) missing.add("supplierName");
  if (!parsed.invoiceNumber) missing.add("invoiceNumber");
  if (!parsed.invoiceDate) missing.add("invoiceDate");
  if (!parsed.dueDate) missing.add("dueDate");

  let amountExVat = parsed.amountExVat;
  if (
    amountExVat == null &&
    parsed.amountIncVat != null &&
    parsed.vatAmount != null
  ) {
    amountExVat = parsed.amountIncVat - parsed.vatAmount;
  }
  if (amountExVat == null && parsed.amountIncVat != null) {
    amountExVat = Math.round((parsed.amountIncVat / 1.25) * 100) / 100;
    warnings.push(
      "Belopp exklusive moms saknades — uppskattat från inkl. moms med 25 %.",
    );
    missing.add("amountExVat");
  }
  if (amountExVat == null) missing.add("amountExVat");

  return invoiceScanResultSchema.parse({
    ...parsed,
    amountExVat,
    missingFields: [...missing],
    warnings,
  });
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        useLocalOcr: true,
        error: "Ingen OpenAI-nyckel — använd lokal OCR i webbläsaren.",
      },
      { status: 503 },
    );
  }

  try {
    const form = await request.formData();
    const kindRaw = String(form.get("kind") ?? "customer");
    const kindParsed = invoiceScanKindSchema.safeParse(kindRaw);
    if (!kindParsed.success) {
      return NextResponse.json({ error: "Ogiltig fakturatyp." }, { status: 400 });
    }
    const kind = kindParsed.data;

    const file = form.get("image");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Ingen bild bifogad. Ta ett foto eller ladda upp en fil." },
        { status: 400 },
      );
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Bilden är för stor (max 10 MB)." },
        { status: 400 },
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const mime = file.type || "image/jpeg";
    const dataUrl = `data:${mime};base64,${bytes.toString("base64")}`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_VISION_MODEL || "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: buildUserPrompt(kind) },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("OpenAI invoice parse failed", detail);
      return NextResponse.json(
        {
          useLocalOcr: true,
          error: "OpenAI misslyckades — prova lokal OCR.",
        },
        { status: 502 },
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json(
        { useLocalOcr: true, error: "Tomt AI-svar." },
        { status: 502 },
      );
    }

    const json = extractJson(content);
    const parsed = invoiceScanResultSchema.parse(json);
    const result = finalizeResult(parsed, kind);
    return NextResponse.json({ result });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      {
        useLocalOcr: true,
        error: "Kunde inte tolka via AI — prova lokal OCR.",
      },
      { status: 500 },
    );
  }
}
