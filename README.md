# Elja Ekonomipilot

Svensk webbaserad ekonomitjänst för små byggföretag. Gör företagets ekonomi begriplig utan bokföringsspråk.

**Produktvision:** [Wicked Business SRS 1.0](docs/srs/README.md) (kapitel 1–10) — affärssystemets kontrollrum för svenska hantverkare. Elja i detta repo är den webbaserade arbetsytan. Start: [vision](docs/srs/01-vision-produktfilosofi.md) · [roadmap](docs/srs/10-roadmap.md) · [designreferenser](docs/design/).

## Stack

- Next.js (App Router) + TypeScript strict
- Tailwind CSS
- Supabase (migrationer + klient redo)
- Demoläge med lokal lagring så appen går att använda direkt

## Kom igång

```bash
npm install
npm run dev
```

Öppna [http://localhost:3000](http://localhost:3000).

Logga in med din e-post, fyll i företaget i onboarding — appen startar tom utan fejkdata. Data sparas i webbläsarens localStorage tills Supabase kopplas.

### Fota faktura

På **Ny kundfaktura** och **Ny leverantörsskuld** kan du fota eller ladda upp en faktura. Appen fyller i det den kan och markerar fält som saknas.

Fungerar direkt med lokal OCR. För bättre träffsäkerhet: lägg `OPENAI_API_KEY` i `.env.local` (se `.env.example`) och starta om `npm run dev`.

## Supabase

1. Skapa projekt i Supabase
2. Kör `supabase/migrations/001_initial.sql`
3. Kopiera `.env.example` till `.env.local` och fyll i nycklar

## Script

- `npm run dev` — utvecklingsserver
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript
- `npm run build` — produktionsbuild

## Moduler

1. Översikt (fria pengar + prognos)
2. Kundfakturor
3. Leverantörsskulder
4. Personal
5. Moms
6. Kassaflöde (tre scenarier)
7. Byggdagbok
8. Inställningar + historik
