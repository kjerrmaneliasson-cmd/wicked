/** Tolka HH:MM eller HH:MM:SS till minuter sedan midnatt. */
function parseTimeToMinutes(t: string): number | null {
  const m = t.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const sec = m[3] != null ? Number(m[3]) : 0;
  if (
    !Number.isFinite(h) ||
    !Number.isFinite(min) ||
    !Number.isFinite(sec) ||
    h > 23 ||
    min > 59 ||
    sec > 59
  ) {
    return null;
  }
  return h * 60 + min + sec / 60;
}

/** Räkna arbetade timmar från start, slut och rast (minuter). */
export function calcHoursFromTimeRange(
  startTime: string,
  endTime: string,
  breakMinutesRaw: string | number,
): number | null {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start == null || end == null) return null;

  const breakRaw =
    typeof breakMinutesRaw === "number"
      ? breakMinutesRaw
      : Number(String(breakMinutesRaw).trim().replace(",", "."));
  const breakMins = Number.isFinite(breakRaw) ? Math.max(0, breakRaw) : 0;

  let mins = end - start - breakMins;
  // Nattskift över midnatt
  if (mins < 0) mins += 24 * 60;
  if (mins < 0) return null;

  // Hundradels timme: 450 min → 7,5
  return Math.round((mins / 60) * 100) / 100;
}

export function formatHoursSv(hours: number): string {
  // Undvik "7.50" / float-brus → "7,5"
  const rounded = Math.round(hours * 100) / 100;
  return String(rounded).replace(".", ",");
}
