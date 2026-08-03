# Designreferenser – Wicked Business

**UI-lag (SRS):** [../srs/02-designbibel.md](../srs/02-designbibel.md)  
**Vision:** [../srs/01-vision-produktfilosofi.md](../srs/01-vision-produktfilosofi.md)  
**Pixelgrafik:** [../art/ART-BIBLE.md](../art/ART-BIBLE.md) — tilesets/sprites, inte procedur-Paint

Mockups är riktning för känsla och layout. Bygg inte hela sidomenyn från bilderna förrän modul-scope (senare kapitel) säger så.

## Referensbilder

| Fil | Vy | Vad den låser |
|-----|-----|----------------|
| [references/01-login.png](./references/01-login.png) | Login | Pixelgård/verkstad, glass-kort, guldaccent, lugn tagline |
| [references/02-overview.png](./references/02-overview.png) | Översikt | Kontrollrum: pixelvärld + KPI + aktivitet (&lt;10 s) |
| [references/03-personnel.png](./references/03-personnel.png) | Personal | Värld → tabell → högerpanel |

## Ledord (från kapitel 2 + mockups)

- **Mörkt UI som default**, guldaccent (~#C2A371), glass/blur
- Stardew Valley möter Apple — pixelvärlden är hero, inte lek
- Login: **levande** Pixi-värld av tiles/sprites (Art Bible); stilmål `docs/art/references/02-login-premium-target.png`. Glass-kort = HTML ovanpå.
- Översikt/kontrollrum (mörkt): mockup `docs/art/references/04-dashboard-controlroom.png` — KPI-rad, stilla yard, widget-grid (AI, uppgifter, idag, händelser, snabbåtgärder, kassaflöde). Ekonomi under “Visa mer”.
- Affärsdata &gt; grafik; dubbel navigation (pixel + meny)
- Light-läge finns som val; reduced motion; WCAG 2.2 AA
- Känsla: "Det där är mitt företag"

## Plattform

**Webb först** (Next.js i detta repo).
