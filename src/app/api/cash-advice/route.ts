import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildLocalCashTips,
  type CashAdvicePayload,
  type CashTip,
} from "@/lib/cash-tips";
import type { FreeMoneyBreakdown } from "@/lib/free-money";

export const runtime = "nodejs";
export const maxDuration = 60;

const summarySchema = z.object({
  bankBalance: z.number(),
  hasCreditFacility: z.boolean(),
  creditLimit: z.number(),
  creditAvailable: z.number(),
  creditUsed: z.number(),
  vatToReserve: z.number(),
  wagesNetToPay: z.number().optional(),
  wagesGross: z.number().optional(),
  staffPayrollToCover: z.number().optional(),
  employerAndTaxToReserve: z.number(),
  vacationProvision: z.number(),
  overdueSupplierDebt: z.number(),
  reservedDebtPayments: z.number(),
  obligations: z.number(),
  freeMoney: z.number(),
  freeMoneyIfCustomersPay: z.number().optional(),
  roomToAct: z.number(),
  customerReceivables: z.number(),
  overdueCustomerInvoices: z.number(),
  supplierDebtTotal: z.number(),
  paymentsNext30Days: z.number(),
  forecast30: z.number(),
  forecast60: z.number(),
  forecast90: z.number(),
  forecast120: z.number().optional(),
});

const bodySchema = z.object({
  summary: summarySchema,
  openInvoiceCount: z.number().int().nonnegative(),
  draftInvoiceCount: z.number().int().nonnegative(),
  unpaidDiaryHint: z.boolean(),
  lastBankImportAt: z.string().nullable().optional(),
  bankTransactionCount: z.number().int().nonnegative().optional(),
  question: z.string().max(400).optional(),
});

const tipSchema = z.object({
  id: z.string(),
  priority: z.enum(["high", "medium", "low"]),
  title: z.string(),
  body: z.string(),
  href: z.string().optional(),
  hrefLabel: z.string().optional(),
});

const ALLOWED_HREFS = new Set([
  "/fakturor",
  "/skulder",
  "/bank",
  "/overlevnad",
  "/moms",
  "/anstallda",
  "/kassaflode",
  "/byggdagbok",
  "/installningar",
]);

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1]?.trim() ?? trimmed;
  return JSON.parse(raw);
}

function sanitizeTips(tips: CashTip[]): CashTip[] {
  return tips
    .map((t) => ({
      ...t,
      href: t.href && ALLOWED_HREFS.has(t.href) ? t.href : undefined,
      hrefLabel: t.href && ALLOWED_HREFS.has(t.href) ? t.hrefLabel : undefined,
    }))
    .slice(0, 6);
}

async function askOpenAi(
  payload: CashAdvicePayload,
  question: string | undefined,
  localTips: CashTip[],
): Promise<CashTip[] | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.OPENAI_ADVICE_MODEL || "gpt-4o-mini";
  const system = `Du är en praktisk ekonomirådgivare för svenska små byggföretag i appen Wicked Business.
Du ger korta, konkreta råd på svenska för att förbättra "fria pengar" och likviditet.
Du är INTE en revisor och ger inga bokföringsbesked. Hitta inte på siffror — använd bara det som finns i datan.
Max 5 tips. Prioritet: high|medium|low.
Tillåtna länkar (href): /fakturor /skulder /moms /anstallda /kassaflode /byggdagbok /installningar
Svara ENDAST med JSON: { "tips": CashTip[] }
CashTip = { id, priority, title, body, href?, hrefLabel? }`;

  const user = {
    siffror: payload.summary,
    openInvoiceCount: payload.openInvoiceCount,
    draftInvoiceCount: payload.draftInvoiceCount,
    unpaidDiaryHint: payload.unpaidDiaryHint,
    lokalaTipsSomUtgangspunkt: localTips,
    fragaFranAnvandaren: question || null,
    notering:
      "customerReceivables och overdueCustomerInvoices är exklusive moms. freeMoney = kontosaldo − moms − nettolön − AG/skatt/semester − hela leverantörsskulden (utan outnyttjad kredit). staffPayrollToCover = lön+AG+semester. freeMoneyIfCustomersPay inkluderar kvarvarande kundfakturabelopp.",
  };

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(user) },
      ],
    }),
  });

  if (!response.ok) return null;

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) return null;

  const parsed = extractJson(content) as { tips?: unknown };
  const tips = z.array(tipSchema).safeParse(parsed.tips);
  if (!tips.success || tips.data.length === 0) return null;
  return sanitizeTips(tips.data);
}

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Ogiltig förfrågan." },
        { status: 400 },
      );
    }

    const payload: CashAdvicePayload = {
      summary: parsed.data.summary as FreeMoneyBreakdown,
      openInvoiceCount: parsed.data.openInvoiceCount,
      draftInvoiceCount: parsed.data.draftInvoiceCount,
      unpaidDiaryHint: parsed.data.unpaidDiaryHint,
    };

    const localTips = buildLocalCashTips(payload);
    let tips = localTips;
    let source: "ai" | "local" = "local";

    try {
      const aiTips = await askOpenAi(payload, parsed.data.question, localTips);
      if (aiTips && aiTips.length > 0) {
        tips = aiTips;
        source = "ai";
      }
    } catch {
      // behåll lokala tips
    }

    return NextResponse.json({ tips, source });
  } catch {
    return NextResponse.json(
      { error: "Kunde inte skapa råd just nu." },
      { status: 500 },
    );
  }
}
