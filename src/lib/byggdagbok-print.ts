import { formatDateSv, formatOrganizationNumber, formatSek } from "@/lib/format";
import type { WorkLog } from "@/types";

export interface DiaryPrintInput {
  organizationName: string;
  organizationNumber?: string;
  customerName: string;
  projectName: string;
  projectAddress?: string;
  logs: WorkLog[];
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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

  const cleanup = () => {
    iframe.remove();
  };

  const triggerPrint = () => {
    try {
      frameWindow.focus();
      frameWindow.print();
    } finally {
      window.setTimeout(cleanup, 1000);
    }
  };

  if (frameDoc.readyState === "complete") {
    window.setTimeout(triggerPrint, 100);
  } else {
    iframe.onload = () => window.setTimeout(triggerPrint, 100);
  }
}

/** Utskriftsvänlig byggdagbok för vald kund/projekt — välj "Spara som PDF" i dialogen. */
export function printByggdagbok(input: DiaryPrintInput): void {
  const logs = [...input.logs]
    .filter((l) => !l.archivedAt)
    .sort((a, b) => {
      const byDate = a.date.localeCompare(b.date);
      return byDate !== 0 ? byDate : a.id.localeCompare(b.id);
    });

  if (logs.length === 0) {
    window.alert("Inga dagboksposter att skriva ut för detta projekt.");
    return;
  }

  const printedAt = new Date().toLocaleDateString("sv-SE", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const dateFrom = logs[0].date;
  const dateTo = logs[logs.length - 1].date;
  const period =
    dateFrom === dateTo
      ? formatDateSv(dateFrom)
      : `${formatDateSv(dateFrom)} – ${formatDateSv(dateTo)}`;

  const totalHours = logs.reduce((s, l) => s + (l.billableHours || 0), 0);
  const totalMaterials = logs.reduce(
    (s, l) => s + (l.materialsCostExVat || 0),
    0,
  );
  const totalMileage = logs.reduce((s, l) => s + (l.mileageFee || 0), 0);
  const totalLabor = logs.reduce(
    (s, l) => s + (l.billableHours || 0) * (l.hourlyRateExVat || 0),
    0,
  );

  const orgNr = input.organizationNumber
    ? formatOrganizationNumber(input.organizationNumber)
    : "";

  const rows = logs
    .map((log) => {
      const time =
        log.startTime && log.endTime
          ? `${esc(log.startTime)}–${esc(log.endTime)}`
          : "—";
      const materials = [
        log.materials?.trim(),
        log.materialsCostExVat > 0 ? formatSek(log.materialsCostExVat) : "",
      ]
        .filter(Boolean)
        .join(" · ");
      return `<tr>
        <td>${esc(formatDateSv(log.date))}</td>
        <td>${time}${log.breakMinutes ? `<div class="muted">Rast ${log.breakMinutes} min</div>` : ""}</td>
        <td class="num">${esc(String(log.billableHours.toLocaleString("sv-SE")))}</td>
        <td>${esc(log.workDescription || "—")}${
          materials
            ? `<div class="muted">Material: ${esc(materials)}</div>`
            : ""
        }${
          log.mileageFee > 0
            ? `<div class="muted">Bilersättning: ${esc(formatSek(log.mileageFee))}</div>`
            : ""
        }</td>
      </tr>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="sv">
<head>
  <meta charset="utf-8" />
  <title>Byggdagbok — ${esc(input.customerName)} — ${esc(input.projectName)}</title>
  <style>
    @page { margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
      color: #1a1f1c;
      line-height: 1.45;
      max-width: 820px;
      margin: 0 auto;
      padding: 8px 4px 24px;
    }
    h1 {
      font-size: 22px;
      margin: 0 0 4px;
      letter-spacing: 0.01em;
    }
    .sub { color: #5c6560; font-size: 13px; margin: 0 0 18px; }
    .meta {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 24px;
      margin: 0 0 20px;
      font-size: 14px;
    }
    .meta strong { display: block; color: #5c6560; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th {
      text-align: left;
      border-bottom: 1.5px solid #1a1f1c;
      padding: 8px 6px;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #5c6560;
    }
    td {
      border-bottom: 1px solid #d8ddd6;
      padding: 10px 6px;
      vertical-align: top;
    }
    td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
    .muted { color: #5c6560; font-size: 12px; margin-top: 4px; }
    .totals {
      margin-top: 18px;
      border-top: 1.5px solid #1a1f1c;
      padding-top: 12px;
      font-size: 14px;
    }
    .totals table { max-width: 360px; margin-left: auto; }
    .totals td { border: 0; padding: 4px 0; }
    .totals td:last-child { text-align: right; font-variant-numeric: tabular-nums; }
    .sign {
      margin-top: 36px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 32px;
      font-size: 13px;
      color: #5c6560;
    }
    .sign .line {
      margin-top: 40px;
      border-top: 1px solid #1a1f1c;
      padding-top: 6px;
    }
    .note {
      margin-top: 28px;
      font-size: 11px;
      color: #7a847c;
    }
    @media print {
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <h1>Byggdagbok</h1>
  <p class="sub">${esc(input.organizationName || "Företag")}${
    orgNr ? ` · Org.nr ${esc(orgNr)}` : ""
  } · Utskriven ${esc(printedAt)}</p>

  <div class="meta">
    <div><strong>Kund</strong>${esc(input.customerName)}</div>
    <div><strong>Projekt</strong>${esc(input.projectName)}</div>
    <div><strong>Period</strong>${esc(period)}</div>
    <div><strong>Antal poster</strong>${logs.length}</div>
    ${
      input.projectAddress
        ? `<div style="grid-column:1/-1"><strong>Adress</strong>${esc(input.projectAddress)}</div>`
        : ""
    }
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:18%">Datum</th>
        <th style="width:16%">Tid</th>
        <th class="num" style="width:10%">Tim</th>
        <th>Utfört arbete</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <div class="totals">
    <table>
      <tr><td>Totalt fakturerbara timmar</td><td><strong>${esc(totalHours.toLocaleString("sv-SE"))} tim</strong></td></tr>
      ${
        totalLabor > 0
          ? `<tr><td>Arbete (exkl. moms)</td><td>${esc(formatSek(totalLabor))}</td></tr>`
          : ""
      }
      ${
        totalMaterials > 0
          ? `<tr><td>Material (exkl. moms)</td><td>${esc(formatSek(totalMaterials))}</td></tr>`
          : ""
      }
      ${
        totalMileage > 0
          ? `<tr><td>Bilersättning</td><td>${esc(formatSek(totalMileage))}</td></tr>`
          : ""
      }
      ${
        totalLabor + totalMaterials + totalMileage > 0
          ? `<tr><td><strong>Summa (exkl. moms)</strong></td><td><strong>${esc(
              formatSek(totalLabor + totalMaterials + totalMileage),
            )}</strong></td></tr>`
          : ""
      }
    </table>
  </div>

  <div class="sign">
    <div>
      <div class="line">Utförare / datum</div>
    </div>
    <div>
      <div class="line">Kund / datum</div>
    </div>
  </div>

  <p class="note">
    Dokumentet är en sammanställning av byggdagboken. Spara som PDF via utskriftsdialogen
    (Destination: Spara som PDF) om kunden vill ha en fil.
  </p>
</body>
</html>`;

  printViaIframe("Utskrift byggdagbok", html);
}
