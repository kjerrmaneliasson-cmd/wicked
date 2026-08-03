# Kapitel 2 – Designbibel (UI/UX)

**Dokument:** Wicked Business – Software Requirements Specification (SRS)  
**Version:** 1.0  
**Status:** Grundspecifikation (UI-lag)  
**Projekt:** Wicked Business

**Bygger på:** [Kapitel 1 – Vision & Produktfilosofi](./01-vision-produktfilosofi.md)  
**Referensmockups:** [../design/references/](../design/references/)

---

## 2.1 Syfte

Wicked Business ska ha ett användargränssnitt som skiljer sig från alla traditionella ekonomisystem.

Systemet ska upplevas som:

- lugnt
- modernt
- inspirerande
- professionellt
- tryggt
- enkelt

Användaren ska aldrig känna stress när programmet öppnas.

Systemet ska istället ge känslan:

> "Jag har kontroll."

## 2.2 Designfilosofi

Pixelvärlden är **inte** ett spel.

Pixelvärlden är företagets **visuella tvilling**.

- Den visar företagets verkliga status.
- Den hjälper användaren att förstå ekonomin snabbare.

All verklig data visas fortfarande i traditionella paneler.

Pixelvärlden är endast ett visuellt stöd.

## 2.3 Inspirationskällor

Designspråket hämtar inspiration från:

- Stardew Valley
- klassisk 16-bitars pixelgrafik
- svensk natur
- skandinavisk minimalism
- moderna SaaS-applikationer
- Apple Human Interface Guidelines
- Linear.app
- Notion
- Raycast

Resultatet ska kännas:

> **Stardew Valley möter Apple.**

Inte:

> Stardew Valley möter Minecraft.

## 2.4 Färgpalett

Programmet ska använda lugna färger.

### Primära färger

- Vitt
- Ljusgrå
- Mörkgrå
- Skogsgrön
- Svenskt faluröd
- Träfärger
- Himmelsblå

### Accentfärger (semantik)

| Färg | Betydelse |
|------|-----------|
| Grön | positiv |
| Orange | uppmärksamhet |
| Röd | kritiskt |
| Blå | information |

## 2.5 Typografi

Typsnitt ska vara moderna.

Exempel: Inter, SF Pro, Manrope.

Stor vikt läggs vid läsbarhet.

Siffror ska alltid vara enkla att läsa.

## 2.6 Layout

Layouten ska vara ren.

Ingen sida får kännas överbelastad.

Dashboarden ska kunna förstås på under **10 sekunder**.

Alla moduler ska följa samma struktur.

Exempel:

```
Sidhuvud
  ↓
Pixelvärld
  ↓
Nyckeltal
  ↓
Detaljer
  ↓
Historik
  ↓
AI-insikter
```

## 2.7 Pixelvärlden

Pixelvärlden ska alltid vara:

- varm
- levande
- lugn
- professionell

Den får aldrig kännas:

- barnslig
- överdriven
- blinkande
- stressande

## 2.8 Animationer

Animationer ska vara diskreta.

Exempel:

- En firmabil kör sakta in.
- En anställd går mellan bilen och kontoret.
- Ett träd rör sig i vinden.
- Fåglar flyger förbi.
- Snö faller vintertid.
- Regn under regniga dagar.

Inga animationer får störa användaren.

## 2.9 Tid på dygnet

Pixelvärlden följer användarens lokala tid.

| Tid | Uttryck |
|-----|---------|
| Morgon | Morgonljus |
| Förmiddag | Klar himmel |
| Eftermiddag | Varmare ljus |
| Kväll | Lampor tänds |
| Natt | Mörkt men fortfarande levande |

## 2.10 Årstider

Pixelvärlden följer årstiderna.

| Årstid | Uttryck |
|--------|---------|
| Vår | Blommor, ljusgrönt |
| Sommar | Grönt, sol |
| Höst | Orange löv, regn |
| Vinter | Snö, is |

Företaget förändras aldrig.

Miljön förändras.

## 2.11 Företagsvärlden

Pixelvärlden ska endast visa sådant företaget faktiskt äger.

| Verklighet | Visning |
|------------|---------|
| En firmabil | Visa en bil |
| Tre firmabilar | Visa tre bilar |
| Ingen verkstad | Visa ingen verkstad |
| Hyrd verkstad | Visa hyrd verkstad |
| Egen verkstad | Visa egen verkstad |
| Två anställda | Visa två personer |
| Fem anställda | Visa fem personer |

Små inköp (datorer, skrivbord, kaffemaskiner, verktyg) ska **inte** visas i pixelvärlden — endast i ekonomin.

## 2.12 Klickbar värld

Varje objekt i pixelvärlden ska kunna klickas.

| Objekt | Navigerar till |
|--------|----------------|
| Firmabil | Fordonsmodulen |
| Verkstad | Lager |
| Kontor | Ekonomi |
| Personal | Personalmodulen |
| Projekt | Projektöversikt |

Användaren ska kunna använda pixelvärlden som navigation.

## 2.13 Dubbel navigation

All funktionalitet ska alltid kunna nås på två sätt.

1. Pixelvärlden  
2. Vanliga menyer  

Ingen funktion får endast finnas i pixelvärlden.

Ingen funktion får endast finnas i menyerna.

## 2.14 Anpassning

Varje företag ska kännas personligt.

Användaren kan välja:

- företagslogotyp
- företagsfärg
- firmabilens färg
- byggnadstyp
- arbetskläder

Logotypen visas på:

- skylt
- firmabilar
- dokument
- arbetskläder

## 2.15 Tillgänglighet

Systemet ska stödja:

- Dark Mode
- Light Mode
- Reduced Motion
- Skalbar text
- Tangentbordsnavigation
- WCAG 2.2 AA

## 2.16 Golden Rules

Cursor AI ska alltid följa dessa regler.

**Regel 1** — Affärsdata är alltid viktigare än grafik.

**Regel 2** — Grafiken ska hjälpa. Inte distrahera.

**Regel 3** — Varje sida ska kunna förstås på under 10 sekunder.

**Regel 4** — Om en designidé gör systemet mer komplicerat ska en enklare lösning föreslås.

**Regel 5** — När användaren öppnar Wicked Business ska känslan vara:

> "Det där är mitt företag."

Inte:

> "Det där är ett spel."

---

## Referens

Detta kapitel är **UI-lagen**. Kapitel 3 (Systemarkitektur) och kapitel 4 (Databasmodell) ska luta sig mot dessa designprinciper.
