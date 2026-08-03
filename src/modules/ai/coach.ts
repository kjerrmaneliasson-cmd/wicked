import { calcCompanyHealth } from "@/modules/health";
import { calcFreeMoney } from "@/lib/free-money";
import type { AppData } from "@/types";

export interface AiInsight {
  id: string;
  priority: "high" | "medium" | "low";
  title: string;
  body: string;
  href?: string;
}

export interface SimulationInput {
  kind: "vehicle" | "employee" | "other";
  amount: number;
  label: string;
}

export interface SimulationResult {
  label: string;
  amount: number;
  healthBefore: number;
  healthAfter: number;
  freeMoneyBefore: number;
  freeMoneyAfter: number;
  explanation: string;
  /** Tillfällig pixeländring — sparas inte */
  pixelPreview: { extraVehicles: number; extraEmployees: number };
}

/** Regelbaserad AI-coach v0 (SRS kap 7) — ändrar aldrig data. */
export function buildAiInsights(data: AppData): AiInsight[] {
  const health = calcCompanyHealth(data);
  const fm = calcFreeMoney(data);
  const insights: AiInsight[] = [];

  insights.push({
    id: "health",
    priority: health.band === "critical" || health.band === "risk" ? "high" : "medium",
    title: `Företagshälsa ${health.score}`,
    body: health.explanation,
    href: "/kassaflode",
  });

  for (const action of health.todayActions.slice(0, 2)) {
    insights.push({
      id: `action-${action.slice(0, 12)}`,
      priority: "high",
      title: "Gör idag",
      body: action,
      href: "/fakturor",
    });
  }

  for (const risk of health.risks.slice(0, 2)) {
    insights.push({
      id: `risk-${risk.slice(0, 12)}`,
      priority: "high",
      title: "Risk",
      body: risk,
    });
  }

  if (fm.forecast30 < 0) {
    insights.push({
      id: "cf30",
      priority: "high",
      title: "Kassaflöde 30 dagar",
      body: `Prognosen pekar mot ${Math.round(fm.forecast30).toLocaleString("sv-SE")} kr. Prioritera inbetalningar och skjut på det som inte är akut.`,
      href: "/kassaflode",
    });
  }

  if (insights.length < 3) {
    insights.push({
      id: "improve",
      priority: "low",
      title: "Förbättring",
      body: health.improvements[0] ?? "Håll koll på fakturor och moms varje vecka.",
    });
  }

  return insights.slice(0, 6);
}

/**
 * Simulering utan sparning. Visar konsekvenser — aldrig bara ja/nej.
 */
export function simulatePurchase(
  data: AppData,
  input: SimulationInput,
): SimulationResult {
  const healthBefore = calcCompanyHealth(data);
  const fm = calcFreeMoney(data);
  const freeAfter = fm.freeMoney - input.amount;
  const healthDrop = Math.min(25, Math.round(input.amount / 20000) * 3);
  const healthAfter = Math.max(0, healthBefore.score - healthDrop);

  return {
    label: input.label,
    amount: input.amount,
    healthBefore: healthBefore.score,
    healthAfter,
    freeMoneyBefore: fm.freeMoney,
    freeMoneyAfter: freeAfter,
    explanation: [
      `Investeringen kostar ca ${Math.round(input.amount).toLocaleString("sv-SE")} kr.`,
      `Fria pengar skulle gå från ${Math.round(fm.freeMoney).toLocaleString("sv-SE")} till ${Math.round(freeAfter).toLocaleString("sv-SE")} kr.`,
      `Företagshälsan uppskattas sjunka från ${healthBefore.score} till ${healthAfter}.`,
      freeAfter < 0
        ? "Det skulle pressa likviditeten under noll — överväg att vänta eller dela upp köpet."
        : "Likviditeten tål köpet i denna förenklade modell, men kolla moms och kommande löner innan du beslutar.",
      "Inget sparas — det är bara en simulering.",
    ].join(" "),
    pixelPreview: {
      extraVehicles: input.kind === "vehicle" ? 1 : 0,
      extraEmployees: input.kind === "employee" ? 1 : 0,
    },
  };
}

export function welcomeMessage(companyName: string): string {
  const name = companyName.trim() || "ditt företag";
  return `Välkommen till Wicked Business. ${name} är redo. Jag hjälper dig att hålla koll på ekonomin, projekten och företagets utveckling — du fattar besluten.`;
}
