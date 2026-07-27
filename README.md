# Elja Ekonomipilot

Svensk webbaserad ekonomitjänst för små byggföretag. Gör företagets ekonomi begriplig utan bokföringsspråk.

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

**Demo-inloggning:** `demo@elja.se` / `elja1234`

Data sparas i webbläsarens localStorage tills Supabase kopplas.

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
