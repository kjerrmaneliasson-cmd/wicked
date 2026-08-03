import type { FullCoverageScenario } from "@/lib/free-money";
import { formatSek } from "@/lib/format";

export interface FullCoveragePrintInput {
  organizationName: string;
  horizonDays: number;
  workers: number;
  hourlyRate: number;
  hoursPerDay: number;
  carCount: number;
  ratePerCar: number;
  fuelPerWeek: number;
  insurancePerMonth: number;
  vehicleTaxPerYear: number;
  freeMoneyNow: number;
  roomToActNow: number;
  coverage: FullCoverageScenario;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function row(label: string, value: string, strong = false): string {
  return `<tr>
    <td style="padding:6px 0;color:#5c6560;${strong ? "font-weight:600;color:#1a1f1c;" : ""}">${esc(label)}</td>
    <td style="padding:6px 0;text-align:right;font-variant-numeric:tabular-nums;${strong ? "font-weight:700;color:#1a1f1c;" : "color:#1a1f1c;"}">${esc(value)}</td>
  </tr>`;
}

/** Öppnar utskriftsvänligt måldokument — välj "Spara som PDF" i dialogrutan. */
export function printFullCoverageGoal(input: FullCoveragePrintInput): void {
  const { coverage: c } = input;
  const today = new Date().toLocaleDateString("sv-SE", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const months = Math.round((input.horizonDays / 30) * 10) / 10;

  const debtRows =
    c.supplierDebtTotal > 0 || c.debtsInPeriod > 0
      ? row(
          `− Skulder i perioden${c.debtsInPeriodCount > 0 ? ` (${c.debtsInPeriodCount} st)` : ""}`,
          formatSek(c.debtsInPeriod),
        ) +
        (c.supplierDebtTotal > 0
          ? row("  varav totalt kvar", formatSek(c.supplierDebtTotal))
          : "")
      : "";

  const wageNote = [
    c.paidStaffNames.length > 0 ? c.paidStaffNames.join(", ") : null,
    c.zeroWageStaffNames.length > 0
      ? `${c.zeroWageStaffNames.join(", ")} tar ut 0 kr`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const creditBlock = c.hasCreditFacility
    ? `
    <h2>Byggkredit</h2>
    <table>
      ${row("Limit", formatSek(c.creditLimit))}
      ${row("Utnyttjat nu", formatSek(c.creditUsedNow))}
      ${row("Kvar nu", formatSek(c.creditAvailableNow))}
      ${row("Utnyttjat efter målet", formatSek(c.creditUsedAfter), true)}
      ${row("Kvar efter målet", formatSek(c.creditAvailableAfter), true)}
      ${
        c.creditSurplusAfter > 0
          ? row(
              "Över efter att krediten är betald",
              formatSek(c.creditSurplusAfter),
              true,
            )
          : ""
      }
    </table>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="sv">
<head>
  <meta charset="utf-8" />
  <title>Mål — Full täckning ${input.horizonDays} dagar</title>
  <style>
    @page { margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
      color: #1a1f1c;
      line-height: 1.45;
      max-width: 720px;
      margin: 0 auto;
      padding: 24px;
    }
    h1 { font-size: 1.75rem; margin: 0 0 0.25rem; }
    h2 {
      font-size: 1.05rem;
      margin: 1.5rem 0 0.5rem;
      padding-bottom: 0.35rem;
      border-bottom: 1px solid #d5dbd6;
    }
    .eyebrow {
      text-transform: uppercase;
      letter-spacing: 0.06em;
      font-size: 0.7rem;
      font-weight: 700;
      color: #2f6b4f;
      margin: 0 0 0.35rem;
    }
    .muted { color: #5c6560; font-size: 0.9rem; }
    .hero {
      margin: 1.25rem 0;
      padding: 1rem 1.1rem;
      border: 2px solid #2f6b4f;
      border-radius: 8px;
      background: #e4f1e8;
    }
    .hero .label { font-size: 0.85rem; color: #5c6560; margin: 0; }
    .hero .value {
      font-size: 1.85rem;
      font-weight: 700;
      margin: 0.2rem 0 0;
      font-variant-numeric: tabular-nums;
    }
    table { width: 100%; border-collapse: collapse; font-size: 0.92rem; }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 0.75rem;
    }
    .card {
      border: 1px solid #d5dbd6;
      border-radius: 8px;
      padding: 0.75rem 0.9rem;
    }
    .card .k { font-size: 0.8rem; color: #5c6560; }
    .card .v {
      font-size: 1.2rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      margin-top: 0.15rem;
    }
    .note {
      margin-top: 1.5rem;
      padding: 0.75rem 0.9rem;
      background: #f4f6f4;
      border-radius: 8px;
      font-size: 0.85rem;
      color: #5c6560;
    }
    .actions {
      margin: 1.25rem 0 0;
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .actions button {
      min-height: 44px;
      padding: 0.55rem 1rem;
      border-radius: 8px;
      border: 1px solid #2f6b4f;
      background: #2f6b4f;
      color: #fff;
      font-weight: 600;
      cursor: pointer;
      font-size: 0.95rem;
    }
    .actions button.secondary {
      background: #fff;
      color: #1a1f1c;
      border-color: #d5dbd6;
    }
    @media print {
      .actions { display: none !important; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <p class="eyebrow">Måldokument — hypotes</p>
  <h1>Full täckning ${input.horizonDays} dagar${months ? ` (ca ${months} mån)` : ""}</h1>
  <p class="muted">${esc(input.organizationName)} · Skapat ${esc(today)}</p>
  <p class="muted">Detta är ett mål utifrån full beläggning — inte ett bokföringsbesked.</p>

  <div class="hero">
    <p class="label">Summa efter allt (målnetto i perioden)</p>
    <p class="value">${esc(formatSek(c.netAfterCosts))}</p>
  </div>

  <div class="grid">
    <div class="card">
      <div class="k">Fria pengar — nu → mål</div>
      <div class="v">${esc(formatSek(input.freeMoneyNow))} → ${esc(formatSek(c.freeMoneyWithCoverage))}</div>
    </div>
    <div class="card">
      <div class="k">Handlingsutrymme — nu → mål</div>
      <div class="v">${esc(formatSek(input.roomToActNow))} → ${esc(formatSek(c.roomToActWithCoverage))}</div>
    </div>
    <div class="card">
      <div class="k">Likviditet om ${input.horizonDays} dagar</div>
      <div class="v">${esc(formatSek(c.forecastWithout))} → ${esc(formatSek(c.forecastWith))}</div>
    </div>
    ${
      c.creditSurplusAfter > 0
        ? `<div class="card">
      <div class="k">Över efter betald byggkredit</div>
      <div class="v">${esc(formatSek(c.creditSurplusAfter))}</div>
    </div>`
        : c.hasCreditFacility
          ? `<div class="card">
      <div class="k">Byggkredit utnyttjat — nu → mål</div>
      <div class="v">${esc(formatSek(c.creditUsedNow))} → ${esc(formatSek(c.creditUsedAfter))}</div>
    </div>`
          : ""
    }
  </div>

  <h2>Förutsättningar</h2>
  <table>
    ${row("Antal gubbar", String(input.workers))}
    ${row("Timpeng mot kund", `${formatSek(input.hourlyRate)} / tim`)}
    ${row("Fakturerbara timmar per dag", String(input.hoursPerDay))}
    ${row("Vardagar i perioden", String(c.workDays))}
    ${row("Antal bilar per dag", String(input.carCount))}
    ${row("Belopp per bil och dag", formatSek(input.ratePerCar))}
    ${row("Bensin/diesel per vecka", formatSek(input.fuelPerWeek))}
    ${row("Försäkring per månad", formatSek(input.insurancePerMonth))}
    ${row("Fordonsskatt per år", formatSek(input.vehicleTaxPerYear))}
  </table>

  <h2>Intäkt</h2>
  <table>
    ${row("Arbete", formatSek(c.laborTotal))}
    ${row("Bil fakturerat", formatSek(c.travelTotal))}
    ${row("Totalt", formatSek(c.revenueTotal))}
    ${row("Förväntat (85 %)", formatSek(c.revenueExpected), true)}
  </table>

  <h2>Efter alla poster</h2>
  <table>
    ${row("+ Förväntad inbetalning", formatSek(c.revenueExpected))}
    ${row("− Arbetsgivaravgift & skatt", formatSek(c.estimatedEmployerAndTax))}
    ${row("− Semesteravsättning", formatSek(c.estimatedVacation))}
    ${row("− Bil (fakturerat)", formatSek(c.travelTotal))}
    ${row("− Bensin/diesel", formatSek(c.fuelTotal))}
    ${row("− Försäkring", formatSek(c.insuranceTotal))}
    ${row("− Fordonsskatt", formatSek(c.vehicleTaxTotal))}
    ${row("Utgående moms (omvänd)", formatSek(c.estimatedVatReserve))}
    ${row(
      `− Uppskattad lön${wageNote ? ` (${wageNote})` : ""}`,
      formatSek(c.estimatedWageGross),
    )}
    ${debtRows}
    ${row("Summa efter allt", formatSek(c.netAfterCosts), true)}
  </table>

  ${creditBlock}

  <div class="note">
    Antaganden: full fakturerbar beläggning mån–fre, förväntad inbetalning ca 85 %,
    omvänd moms på intäkt, lön bara för anställda med timlön &gt; 0 kr.
    Spara som PDF via utskriftsdialogen (Destination: Spara som PDF).
  </div>
</body>
</html>`;

  // Skriv ut via dold iframe (ingen popup — blockeras inte av webbläsaren).
  const iframe = document.createElement("iframe");
  iframe.setAttribute("title", "Utskrift mål");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDoc = frameWindow?.document;
  if (!frameWindow || !frameDoc) {
    iframe.remove();
    window.alert("Kunde inte starta utskrift. Försök igen.");
    return;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();

  const cleanup = () => {
    iframe.remove();
  };

  const triggerPrint = () => {
    try {
      frameWindow.focus();
      frameWindow.print();
    } finally {
      // Ge dialogen tid att öppnas innan iframe tas bort.
      window.setTimeout(cleanup, 1000);
    }
  };

  if (frameDoc.readyState === "complete") {
    window.setTimeout(triggerPrint, 100);
  } else {
    iframe.onload = () => window.setTimeout(triggerPrint, 100);
  }
}
