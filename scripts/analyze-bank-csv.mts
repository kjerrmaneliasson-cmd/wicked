import { readFileSync } from "fs";

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Ange CSV-filer som argument.");
  process.exit(1);
}

function parseAmount(s: string): number {
  return Number(
    String(s)
      .replace(/\s/g, "")
      .replace(",", ".")
      .replace(/"/g, ""),
  );
}

function splitCsvLine(line: string, sep: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let q = false;
  for (const ch of line) {
    if (ch === '"') {
      q = !q;
      continue;
    }
    if (ch === sep && !q) {
      cols.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  cols.push(cur);
  return cols.map((c) => c.trim());
}

function analyze(path: string) {
  const text = readFileSync(path, "utf8");
  const lines = text.split(/\r?\n/);
  const headerIdx = lines.findIndex(
    (l) => /Bokfdag/i.test(l) && /Belopp/i.test(l),
  );
  if (headerIdx < 0) {
    console.log(`\n=== ${path} ===\nIngen header`);
    return;
  }

  const sep = lines[headerIdx]!.includes(";") ? ";" : ",";
  const header = splitCsvLine(lines[headerIdx]!, sep);
  const iBook = header.findIndex((c) => /Bokfdag|Bokföringsdag/i.test(c));
  const iAmount = header.findIndex((c) => /^Belopp$/i.test(c));
  const iText = header.findIndex((c) => /^Text$/i.test(c));
  const iRef = header.findIndex((c) => /^Referens$/i.test(c));
  const iSaldo = header.findIndex((c) => /^Saldo$/i.test(c));

  type Row = { date: string; amount: number; text: string; saldo: number };
  const rows: Row[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line?.trim()) continue;
    const cols = splitCsvLine(line, sep);
    const amount = parseAmount(cols[iAmount] ?? "");
    if (!Number.isFinite(amount)) continue;
    const text = [cols[iRef] ?? "", cols[iText] ?? ""]
      .filter(Boolean)
      .join(" · ");
    rows.push({
      date: (cols[iBook] ?? "").slice(0, 10),
      amount,
      text,
      saldo: parseAmount(cols[iSaldo] ?? "NaN"),
    });
  }

  const income = rows
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const expense = rows.filter((r) => r.amount < 0);
  const sumIn = income.reduce((s, r) => s + r.amount, 0);
  const sumOut = expense.reduce((s, r) => s + r.amount, 0);
  const dates = rows.map((r) => r.date).filter(Boolean).sort();
  const newest = [...rows].sort((a, b) => b.date.localeCompare(a.date))[0];

  console.log(`\n=== ${path.split("/").pop()} ===`);
  console.log(
    `Rader: ${rows.length} | Period: ${dates[0] ?? "—"} → ${dates[dates.length - 1] ?? "—"}`,
  );
  console.log(
    `IN:  ${Math.round(sumIn).toLocaleString("sv-SE")} kr (${income.length} st)`,
  );
  console.log(
    `UT:  ${Math.round(sumOut).toLocaleString("sv-SE")} kr (${expense.length} st)`,
  );
  console.log(
    `Netto: ${Math.round(sumIn + sumOut).toLocaleString("sv-SE")} kr`,
  );
  if (newest && Number.isFinite(newest.saldo)) {
    console.log(
      `Saldo (nyaste rad): ${Math.round(newest.saldo).toLocaleString("sv-SE")} kr`,
    );
  }
  console.log("Intäkter / inbetalningar:");
  if (income.length === 0) {
    console.log("  (inga)");
  } else {
    for (const r of income.slice(0, 25)) {
      console.log(
        `  ${r.date}  ${Math.round(r.amount).toLocaleString("sv-SE").padStart(10)} kr  ${r.text.slice(0, 80)}`,
      );
    }
    if (income.length > 25) {
      console.log(`  … +${income.length - 25} till`);
    }
  }
}

for (const f of files) analyze(f);
