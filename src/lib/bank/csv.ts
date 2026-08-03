/** Minimal CSV-radparser som hanterar citattecken. */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const pushCell = () => {
    row.push(cell);
    cell = "";
  };
  const pushRow = () => {
    // Skippa helt tomma rader
    if (row.length === 1 && row[0] === "" && cell === "") {
      row = [];
      return;
    }
    pushCell();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      pushCell();
      continue;
    }
    if (ch === "\n") {
      pushRow();
      continue;
    }
    if (ch === "\r") {
      continue;
    }
    cell += ch;
  }

  if (cell.length > 0 || row.length > 0) {
    pushRow();
  }

  return rows;
}

export async function readCsvFileText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(buf);
  const latin = new TextDecoder("windows-1252").decode(buf);
  const score = (t: string) =>
    (t.includes("Bokfdag") ? 2 : 0) +
    (t.includes("Belopp") ? 1 : 0) +
    (t.includes("Transaktionsrapport") ? 1 : 0) -
    (t.includes("\uFFFD") ? 3 : 0);
  return score(latin) > score(utf8) ? latin : utf8;
}

export function parseAmount(raw: string): number {
  const cleaned = raw
    .trim()
    .replace(/\s/g, "")
    .replace(/−/g, "-")
    .replace(",", ".");
  const n = Number(cleaned);
  if (Number.isNaN(n)) {
    throw new Error(`Ogiltigt belopp: ${raw}`);
  }
  return n;
}
