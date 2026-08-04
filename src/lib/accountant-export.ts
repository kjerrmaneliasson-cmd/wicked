import type { AccountantPack } from "@/lib/accountant-pack";
import {
  formatDateSv,
  formatOrganizationNumber,
  formatSekExact,
} from "@/lib/format";

function escCsv(value: string | number | boolean): string {
  const s = String(value ?? "");
  if (/[;"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function csvLine(cells: Array<string | number | boolean>): string {
  return cells.map(escCsv).join(";");
}

function section(title: string): string {
  return `\n${csvLine([title])}\n`;
}

/** Excel-vänlig svensk CSV (semikolon) med alla sektioner. */
export function buildAccountantCsv(pack: AccountantPack): string {
  const lines: string[] = [];
  lines.push(csvLine(["Wicked Business — Underlag till revisor"]));
  lines.push(csvLine(["Företag", pack.organizationName]));
  lines.push(
    csvLine([
      "Org.nr",
      pack.organizationNumber
        ? formatOrganizationNumber(pack.organizationNumber)
        : "",
    ]),
  );
  lines.push(csvLine(["Period", pack.period.label]));
  lines.push(csvLine(["Från", pack.period.start]));
  lines.push(csvLine(["Till", pack.period.end]));
  lines.push(
    csvLine([
      "Skapad",
      new Date(pack.generatedAt).toLocaleString("sv-SE"),
    ]),
  );
  lines.push(
    csvLine([
      "Underlagskvalitet %",
      pack.completeness.score,
      pack.completeness.readyLabel,
    ]),
  );
  lines.push(
    csvLine([
      "OBS",
      "Detta är underlag från Wicked Business — inte en bokföringsfil eller momsdeklaration.",
    ]),
  );

  lines.push(section("MOMS — SAMMANFATTNING"));
  lines.push(csvLine(["Utgående moms", pack.moms.outgoing]));
  lines.push(csvLine(["Ingående moms", pack.moms.incoming]));
  lines.push(csvLine(["Netto att betala (preliminärt)", pack.moms.netToPay]));
  lines.push(
    csvLine([
      "Omvänd skattskyldighet underlag exkl. moms",
      pack.moms.reverseChargeBase,
    ]),
  );
  lines.push(
    csvLine(["Antal omvända fakturor", pack.moms.reverseChargeCount]),
  );
  lines.push(csvLine(["ROT fakturor totalt exkl. moms", pack.moms.rotBase]));
  lines.push(csvLine(["ROT arbetskostnad exkl. moms", pack.moms.rotLaborExVat]));
  lines.push(
    csvLine(["Eventuellt ROT ca 30 % av arbete", pack.moms.rotEstimate]),
  );
  lines.push(csvLine(["Antal ROT-fakturor", pack.moms.rotCount]));

  lines.push(section("MOMS — RADER"));
  lines.push(
    csvLine([
      "Datum",
      "Typ",
      "Beskrivning",
      "Motpart",
      "Fakturanr",
      "Underlag exkl. moms",
      "Moms",
      "Källa",
    ]),
  );
  for (const r of pack.moms.rows) {
    lines.push(
      csvLine([
        r.date,
        r.kind === "utgaende"
          ? "Utgående"
          : r.kind === "ingaende"
            ? "Ingående"
            : "Omvänd",
        r.description,
        r.counterparty,
        r.invoiceNumber,
        r.baseExVat,
        r.vatAmount,
        r.source === "vat_entry" ? "Momspost" : "Kundfaktura",
      ]),
    );
  }

  lines.push(section("KUNDFAKTUROR"));
  lines.push(
    csvLine([
      "Fakturadatum",
      "Förfallodatum",
      "Nummer",
      "Kund",
      "Projekt",
      "Exkl. moms",
      "Moms",
      "Inkl. moms",
      "Moms/ROT-läge",
      "ROT-status",
      "Arbete exkl.",
      "Eventuellt ROT 30%",
      "Status",
      "Betalt",
      "Kvar",
    ]),
  );
  for (const i of pack.customerInvoices) {
    lines.push(
      csvLine([
        i.date,
        i.dueDate,
        i.number,
        i.counterparty,
        i.project,
        i.amountExVat,
        i.vatAmount,
        i.amountIncVat,
        i.taxMode === "rot"
          ? "ROT"
          : i.taxMode === "rut"
            ? "RUT"
            : i.reverseCharge
              ? "Omvänd"
              : "Vanlig",
        i.rotLabel ?? "",
        i.rotLaborExVat ?? "",
        i.rotEstimate ?? "",
        i.status,
        i.paid,
        i.remaining,
      ]),
    );
  }

  lines.push(section("KUNDINBETALNINGAR"));
  lines.push(
    csvLine([
      "Betaldatum",
      "Fakturanr",
      "Kund",
      "Belopp",
      "Bankkopplad",
    ]),
  );
  for (const p of pack.customerPayments) {
    lines.push(
      csvLine([
        p.paidAt,
        p.invoiceNumber,
        p.counterparty,
        p.amount,
        p.bankLinked ? "Ja" : "Nej",
      ]),
    );
  }

  lines.push(section("LEVERANTÖRSSKULDER (perioden)"));
  lines.push(
    csvLine([
      "Förfallodatum",
      "Nummer",
      "Leverantör",
      "Ursprung",
      "Kvar",
      "Status",
      "Prioritet",
    ]),
  );
  for (const s of pack.supplierInvoices) {
    lines.push(
      csvLine([
        s.dueDate,
        s.number,
        s.supplier,
        s.original,
        s.remaining,
        s.status,
        s.priority,
      ]),
    );
  }

  lines.push(section("LEVERANTÖRSUTBETALNINGAR"));
  lines.push(
    csvLine([
      "Betaldatum",
      "Fakturanr",
      "Leverantör",
      "Belopp",
      "Bankkopplad",
    ]),
  );
  for (const p of pack.supplierPayments) {
    lines.push(
      csvLine([
        p.paidAt,
        p.invoiceNumber,
        p.counterparty,
        p.amount,
        p.bankLinked ? "Ja" : "Nej",
      ]),
    );
  }

  lines.push(section("BANK"));
  lines.push(
    csvLine([
      "Bokföringsdatum",
      "Text",
      "Kategori",
      "Belopp",
      "Kopplad",
      "Koppling",
      "Ignorerad",
    ]),
  );
  for (const b of pack.bank.rows) {
    lines.push(
      csvLine([
        b.date,
        b.label,
        b.category,
        b.amount,
        b.linked ? "Ja" : "Nej",
        b.linkLabel,
        b.ignored ? "Ja" : "Nej",
      ]),
    );
  }

  lines.push(section("SKATTEKONTO"));
  lines.push(
    csvLine([
      "Saldo (info)",
      pack.taxAccount.balanceInfo ?? "",
    ]),
  );
  lines.push(
    csvLine(["Datum", "Typ", "Beskrivning", "Belopp", "Kadens"]),
  );
  for (const t of pack.taxAccount.rows) {
    lines.push(
      csvLine([t.date, t.kind, t.description, t.amount, t.cadence]),
    );
  }

  lines.push(section("RESERVER (totalt i systemet)"));
  lines.push(csvLine(["Moms", pack.reserves.moms]));
  lines.push(csvLine(["AG", pack.reserves.arbetsgivaravgift]));
  lines.push(csvLine(["Personalskatt", pack.reserves.personalskatt]));
  lines.push(csvLine(["Semester", pack.reserves.semester]));

  return lines.join("\n");
}

export function downloadAccountantCsv(pack: AccountantPack): void {
  const csv = buildAccountantCsv(pack);
  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safe = pack.period.shortLabel.replace(/[^\w-]+/g, "_");
  a.href = url;
  a.download = `wicked-revisor-${safe}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(n: number): string {
  return formatSekExact(n);
}

function printViaIframe(title: string, html: string): void {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("title", title);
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

  const cleanup = () => iframe.remove();
  const triggerPrint = () => {
    try {
      frameWindow.focus();
      frameWindow.print();
    } finally {
      window.setTimeout(cleanup, 1000);
    }
  };

  if (frameDoc.readyState === "complete") {
    window.setTimeout(triggerPrint, 120);
  } else {
    iframe.onload = () => window.setTimeout(triggerPrint, 120);
  }
}

function table(
  headers: string[],
  rows: string[][],
  empty: string,
): string {
  if (rows.length === 0) {
    return `<p class="empty">${esc(empty)}</p>`;
  }
  return `<table><thead><tr>${headers
    .map((h) => `<th>${esc(h)}</th>`)
    .join("")}</tr></thead><tbody>${rows
    .map(
      (r) =>
        `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`,
    )
    .join("")}</tbody></table>`;
}

/** Professionell utskrift — välj “Spara som PDF” i dialogen. */
export function printAccountantPack(pack: AccountantPack): void {
  const orgNr = pack.organizationNumber
    ? formatOrganizationNumber(pack.organizationNumber)
    : "—";
  const printed = new Date().toLocaleString("sv-SE");

  const momsRows = pack.moms.rows.map((r) => [
    esc(formatDateSv(r.date)),
    esc(
      r.kind === "utgaende"
        ? "Utgående"
        : r.kind === "ingaende"
          ? "Ingående"
          : "Omvänd",
    ),
    esc(r.description),
    esc(r.counterparty),
    esc(r.invoiceNumber),
    esc(money(r.baseExVat)),
    esc(money(r.vatAmount)),
  ]);

  const invRows = pack.customerInvoices.map((i) => [
    esc(formatDateSv(i.date)),
    esc(i.number),
    esc(i.counterparty),
    esc(money(i.amountExVat)),
    esc(money(i.vatAmount)),
    esc(
      i.taxMode === "rot"
        ? (i.rotLabel ?? "ROT")
        : i.taxMode === "rut"
          ? (i.rotLabel ?? "RUT")
          : i.reverseCharge
            ? "Omvänd"
            : "Vanlig",
    ),
    esc(i.status),
    esc(money(i.remaining)),
  ]);

  const payIn = pack.customerPayments.map((p) => [
    esc(formatDateSv(p.paidAt)),
    esc(p.invoiceNumber),
    esc(p.counterparty),
    esc(money(p.amount)),
    esc(p.bankLinked ? "Ja" : "Nej"),
  ]);

  const payOut = pack.supplierPayments.map((p) => [
    esc(formatDateSv(p.paidAt)),
    esc(p.invoiceNumber),
    esc(p.counterparty),
    esc(money(p.amount)),
    esc(p.bankLinked ? "Ja" : "Nej"),
  ]);

  const bankRows = pack.bank.rows.map((b) => [
    esc(formatDateSv(b.date)),
    esc(b.label),
    esc(b.category),
    esc(money(b.amount)),
    esc(b.linked ? b.linkLabel : b.ignored ? "Ignorerad" : "Okopplad"),
  ]);

  const taxRows = pack.taxAccount.rows.map((t) => [
    esc(formatDateSv(t.date)),
    esc(t.kind),
    esc(t.description),
    esc(money(t.amount)),
    esc(t.cadence),
  ]);

  const checkRows = pack.completeness.items.map((item) => [
    item.ok ? "✓" : "!",
    esc(item.label),
    esc(item.detail),
  ]);

  const html = `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="utf-8" />
<title>Underlag till revisor — ${esc(pack.period.label)}</title>
<style>
  @page { margin: 14mm 12mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
    color: #1a1f1c;
    font-size: 10.5px;
    line-height: 1.35;
    margin: 0;
  }
  h1 { font-size: 20px; margin: 0 0 4px; font-weight: 700; letter-spacing: -0.02em; }
  h2 {
    font-size: 12px; margin: 18px 0 8px; padding-bottom: 4px;
    border-bottom: 1.5px solid #1a1f1c; text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .meta { color: #4a554e; margin-bottom: 12px; }
  .meta strong { color: #1a1f1c; }
  .banner {
    background: #f4f1ea; border: 1px solid #d8d2c6; padding: 10px 12px;
    margin: 10px 0 14px; border-radius: 4px;
  }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 12px 0; }
  .kpi { border: 1px solid #d8d2c6; padding: 8px 10px; border-radius: 4px; }
  .kpi .l { color: #5c6b63; font-size: 9px; text-transform: uppercase; letter-spacing: 0.04em; }
  .kpi .v { font-size: 13px; font-weight: 700; margin-top: 2px; font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  th, td { border-bottom: 1px solid #e4e0d8; padding: 5px 6px; text-align: left; vertical-align: top; }
  th { font-size: 9px; text-transform: uppercase; letter-spacing: 0.04em; color: #5c6b63; font-weight: 600; }
  td { font-variant-numeric: tabular-nums; }
  td:last-child, th:last-child { text-align: right; }
  .empty { color: #7a857e; font-style: italic; margin: 6px 0; }
  .foot { margin-top: 22px; font-size: 9px; color: #7a857e; border-top: 1px solid #d8d2c6; padding-top: 8px; }
  .score { font-weight: 700; }
</style>
</head>
<body>
  <h1>Underlag till revisor</h1>
  <div class="meta">
    <strong>${esc(pack.organizationName)}</strong>
    · Org.nr ${esc(orgNr)}<br/>
    Period: <strong>${esc(pack.period.label)}</strong>
    (${esc(pack.period.start)} – ${esc(pack.period.end)})<br/>
    Skapad: ${esc(printed)} · Wicked Business
  </div>

  <div class="banner">
    Underlagskvalitet: <span class="score">${pack.completeness.score}%</span>
    — ${esc(pack.completeness.readyLabel)}.
    Detta är <strong>inte</strong> bokföring, SIE eller en momsdeklaration.
    Belopp och poster speglar det som finns registrerat i Wicked Business.
  </div>

  <div class="kpis">
    <div class="kpi"><div class="l">Utgående moms</div><div class="v">${esc(money(pack.moms.outgoing))}</div></div>
    <div class="kpi"><div class="l">Ingående moms</div><div class="v">${esc(money(pack.moms.incoming))}</div></div>
    <div class="kpi"><div class="l">Netto moms</div><div class="v">${esc(money(pack.moms.netToPay))}</div></div>
    <div class="kpi"><div class="l">Omvänd underlag</div><div class="v">${esc(money(pack.moms.reverseChargeBase))}</div></div>
  </div>

  <h2>Kontrollista</h2>
  ${table(["", "Punkt", "Status"], checkRows, "—")}

  <h2>Momsrader</h2>
  ${table(
    ["Datum", "Typ", "Beskrivning", "Motpart", "Nr", "Underlag", "Moms"],
    momsRows,
    "Inga momsrader i perioden.",
  )}

  <h2>Kundfakturor</h2>
  ${table(
    ["Datum", "Nr", "Kund", "Exkl.", "Moms", "Omvänd", "Status", "Kvar"],
    invRows,
    "Inga kundfakturor i perioden.",
  )}

  <h2>Kundinbetalningar</h2>
  ${table(
    ["Datum", "Faktura", "Kund", "Belopp", "Bank"],
    payIn,
    "Inga kundinbetalningar i perioden.",
  )}

  <h2>Leverantörsutbetalningar</h2>
  ${table(
    ["Datum", "Faktura", "Leverantör", "Belopp", "Bank"],
    payOut,
    "Inga leverantörsutbetalningar i perioden.",
  )}

  <h2>Bank (${pack.bank.count} st · ${pack.bank.linkedCount} kopplade)</h2>
  ${table(
    ["Datum", "Text", "Kategori", "Belopp", "Koppling"],
    bankRows,
    "Ingen bankimport i perioden.",
  )}

  <h2>Skattekonto</h2>
  <p class="meta">Saldo (info): <strong>${
    pack.taxAccount.balanceInfo == null
      ? "—"
      : esc(money(pack.taxAccount.balanceInfo))
  }</strong></p>
  ${table(
    ["Datum", "Typ", "Beskrivning", "Belopp", "Kadens"],
    taxRows,
    "Inga skattekonto-poster i perioden.",
  )}

  <div class="foot">
    Genererat av Wicked Business · ${esc(pack.organizationName)} · ${esc(pack.period.label)}.
    Kontrollera alltid mot primärkällor (bank, fakturor, Skatteverket) innan deklaration eller bokslut.
  </div>
</body>
</html>`;

  printViaIframe(`Underlag ${pack.period.label}`, html);
}

export async function copyAccountantSummary(pack: AccountantPack): Promise<void> {
  const orgNr = pack.organizationNumber
    ? formatOrganizationNumber(pack.organizationNumber)
    : "saknas";
  const text = [
    `Underlag till revisor — ${pack.organizationName} (${orgNr})`,
    `Period: ${pack.period.label} (${pack.period.start} – ${pack.period.end})`,
    `Kvalitet: ${pack.completeness.score}% — ${pack.completeness.readyLabel}`,
    "",
    `Utgående moms: ${formatSekExact(pack.moms.outgoing)}`,
    `Ingående moms: ${formatSekExact(pack.moms.incoming)}`,
    `Netto moms: ${formatSekExact(pack.moms.netToPay)}`,
    `Omvänd underlag: ${formatSekExact(pack.moms.reverseChargeBase)} (${pack.moms.reverseChargeCount} fakturor)`,
    `ROT fakturor: ${formatSekExact(pack.moms.rotBase)} (${pack.moms.rotCount} st)`,
    `ROT arbete: ${formatSekExact(pack.moms.rotLaborExVat)} → eventuellt ROT ~30%: ${formatSekExact(pack.moms.rotEstimate)}`,
    `Fakturerat exkl. moms: ${formatSekExact(pack.totals.customerInvoicedExVat)}`,
    `Inbetalt från kunder: ${formatSekExact(pack.totals.customerPaidInPeriod)}`,
    `Betalt till leverantörer: ${formatSekExact(pack.totals.supplierPaidInPeriod)}`,
    `Bank: ${pack.bank.count} poster (${pack.bank.linkedCount} faktura-kopplade, ${pack.bank.unlinkedCount} fakturaliknande okopplade, ${pack.bank.otherCount} övriga)`,
    "",
    "Genererat i Wicked Business — underlag, inte bokföring.",
  ].join("\n");

  await navigator.clipboard.writeText(text);
}
