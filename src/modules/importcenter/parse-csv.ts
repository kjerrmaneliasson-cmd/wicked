/** Enkel CSV-parser (komma eller semikolon). */
export function parseCsv(text: string): Record<string, string>[] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const sep = lines[0].includes(";") ? ";" : ",";
  const headers = splitLine(lines[0], sep).map((h) => h.trim());

  return lines.slice(1).map((line) => {
    const cells = splitLine(line, sep);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = (cells[i] ?? "").trim();
    });
    return row;
  });
}

function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (ch === sep && !inQuotes) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

export function summarizeCustomerImport(rows: Record<string, string>[]): {
  valid: number;
  missingName: number;
  preview: { name: string; email?: string }[];
} {
  let valid = 0;
  let missingName = 0;
  const preview: { name: string; email?: string }[] = [];
  for (const row of rows) {
    const name = (row.name || row.namn || row.Name || "").trim();
    if (!name) {
      missingName += 1;
      continue;
    }
    valid += 1;
    if (preview.length < 8) {
      preview.push({
        name,
        email: row.email || row.epost || undefined,
      });
    }
  }
  return { valid, missingName, preview };
}
