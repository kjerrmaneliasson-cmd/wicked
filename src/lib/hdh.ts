/** HDH — Hitta din hantverkare (systerplattform till Wicked Business). */

export const HDH_NAME = "Hitta din hantverkare";
export const HDH_SHORT = "HDH";

/** Företagssida — fler kunder via plattformen. */
export const HDH_FORETAG_URL =
  process.env.NEXT_PUBLIC_HDH_FORETAG_URL?.trim() ||
  "https://hdh.eljadesignverkstad.se/";

export const HDH_HOME_URL =
  process.env.NEXT_PUBLIC_HDH_HOME_URL?.trim() ||
  "https://hdh.eljadesignverkstad.se/";

export const HDH_PITCH =
  "Hitta fler kunder i ditt område. Verifierade hantverksföretag får uppdrag, skickar offerter med ROT/RUT — fast månadsavgift, ingen provision.";

export const HDH_POINTS = [
  "Uppdrag i kommuner där ni är aktiva",
  "Offertgenerator med ROT/RUT",
  "Verifiering bygger förtroende hos kunder",
  "Ingen provision — fast månadsavgift",
] as const;

export const HDH_DISMISS_KEY = "wicked-hdh-promo-dismissed-v1";
