# Wicked Business – Software Requirements Specification (SRS)

**Produkt:** Wicked Business  
**Nuvarande arbetsapp i repo:** Elja Ekonomipilot (webb, Next.js)  
**Status:** **SRS 1.0 komplett** — kapitel 1–10 aktiva

## Grundlag

| # | Kapitel | Fil |
|---|---------|-----|
| 1 | Vision & Produktfilosofi | [01-vision-produktfilosofi.md](./01-vision-produktfilosofi.md) |
| 2 | Designbibel (UI/UX) | [02-designbibel.md](./02-designbibel.md) |
| 3 | Systemarkitektur | [03-systemarkitektur.md](./03-systemarkitektur.md) |
| 3.5 | Teknisk stack & kodstandard | [03.5-teknisk-stack.md](./03.5-teknisk-stack.md) |
| 4 | Databasmodell | [04-databasmodell.md](./04-databasmodell.md) |
| 4.5 | Affärsregler & Domänmodell | [04.5-affarsregler.md](./04.5-affarsregler.md) |
| 5 | Användarresa | [05-anvandarresa.md](./05-anvandarresa.md) |
| 6 | Moduler | [06-moduler.md](./06-moduler.md) |
| 7 | AI & Intelligenta funktioner | [07-ai.md](./07-ai.md) |
| 8 | Säkerhet, GDPR & Behörigheter | [08-sakerhet.md](./08-sakerhet.md) |
| 9 | Integrationer & Datautbyte | [09-integrationer.md](./09-integrationer.md) |
| 10 | Roadmap & Utvecklingsplan | [10-roadmap.md](./10-roadmap.md) |

Designreferenser: [../design/README.md](../design/README.md)  
**Art Bible (pixelvärld):** [../art/ART-BIBLE.md](../art/ART-BIBLE.md)

Cursor-regler (always-apply) i [`.cursor/rules/`](../../.cursor/rules/):  
`wicked-vision` · `wicked-design` · `wicked-art-bible` · `wicked-architecture` · `wicked-stack` · `wicked-data` · `wicked-domain` · `wicked-journey` · `wicked-modules` · `wicked-ai` · `wicked-security` · `wicked-integrations` · `wicked-roadmap`

## Protokoll att alltid följa

1. **Wicked Development Protocol** — designförslag innan kod (3.5).  
2. **95 %-regeln** — osäker → fråga.  
3. **Prioritering** — tid / stress / beslut / filosofi (10).  
4. **Definition of Done** — tester, docs, säkerhet, flöde (10).

## Nästa steg (efter SRS)

SRS 1.0 är komplett. **v1-implementation (fas A–F)** är påbörjad i kodbasen: modulmapp `src/modules/`, kontrollrum med företagshälsa + PixiJS, Importcenter, simulering, RBAC/HDH-flaggor. Se [v1-gap-checklist.md](./v1-gap-checklist.md).

## Plattform

Webb först · Next.js · PixiJS · PostgreSQL + Prisma (målbild) · Drift v1 inom EU.
