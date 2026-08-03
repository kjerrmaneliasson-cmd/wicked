# Designförslag – Fas A Fundament

**Status:** Godkänd via implementationsplan (SRS kap 3 / 3.5 / 8)

## Syfte
Lägga modulgränser, design tokens och auth/företag-skelett utan att riva Elja.

## Användarflöde
Befintlig login/onboarding behålls. Roll `owner` sätts vid login. Företag får utökade fält (org.nr, bransch, byggnader, HDH).

## Datamodell
Se `src/types` + `src/modules/*/README.md`.

## Påverkade moduler
auth, company, shared/ui tokens.

## Säkerhet
Session localStorage (v1 bridge). Roller i profil. Ingen API-nyckel i klient.

## Framtida konsekvenser
Postgres/Prisma senare; samma modul-API.
