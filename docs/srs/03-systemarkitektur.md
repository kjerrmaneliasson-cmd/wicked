# Kapitel 3 – Systemarkitektur & Grundstruktur

**Dokument:** Wicked Business – Software Requirements Specification (SRS)  
**Version:** 1.0  
**Status:** Grundspecifikation (arkitekturlag)  
**Projekt:** Wicked Business

**Bygger på:**  
- [Kapitel 1 – Vision](./01-vision-produktfilosofi.md)  
- [Kapitel 2 – Designbibel](./02-designbibel.md)

**Nästa (föreslagen):** Kapitel 3.5 – Teknisk stack & kodstandard (innan databasen)

---

## 3.1 Syfte

Wicked Business ska byggas som ett modernt, modulärt och skalbart affärssystem.

Systemet ska kunna växa under många år utan att större delar behöver skrivas om.

All kod ska vara:

- modulär
- lättläst
- testbar
- dokumenterad
- återanvändbar

Ingen funktion får byggas på ett sätt som gör framtida utveckling svårare.

## 3.2 Arkitekturfilosofi

Systemet ska byggas enligt principen:

> **En funktion = En modul**

Varje modul ansvarar endast för sitt område.

| Modul | Ansvar |
|-------|--------|
| Ekonomi | Endast ekonomi |
| Personal | Endast personal |
| Fordon | Endast fordon |
| Projekt | Endast projekt |
| Pixelvärlden | Visar endast data — **äger aldrig data** |

## 3.3 Teknisk arkitektur

Projektet ska byggas som en modern webbapplikation.

### Frontend

Ansvarar för:

- användargränssnitt
- dashboard
- pixelvärlden
- menyer
- animationer

### Backend

Ansvarar för:

- affärslogik
- API
- AI
- ekonomi
- säkerhet

### Databas

Ansvarar för:

- lagring
- historik
- relationer
- versionshantering

### Integration Layer

Ett separat lager ansvarar för:

- HDH
- CSV-import
- framtida API
- banker
- Spiris
- Fortnox
- andra ekonomisystem

**Ingen integration får skrivas direkt mot databasen.**

## 3.4 Modulprincip

Varje modul ska kunna:

- installeras
- uppdateras
- utvecklas
- testas

utan att påverka övriga system.

Exempel: Personal utvecklas utan att påverka ekonomi. Ekonomi utvecklas utan att påverka pixelvärlden.

## 3.5 Huvudmoduler

Version 1 ska innehålla:

- Dashboard
- Ekonomi
- Kunder
- Projekt
- Offerter
- Fakturor
- Personal
- Fordon
- Lager
- Inställningar
- Importcenter
- Integrationer
- Pixelvärlden
- AI-assistent

## 3.6 Dashboard

Dashboarden är systemets hjärta.

Den ska kunna förstås på mindre än **10 sekunder**.

Den ska alltid visa:

- Företagshälsa
- Kassaflöde
- Kontosaldo
- Kommande betalningar
- Kommande fakturor
- Dagens projekt
- AI-insikter
- Pixelvärlden

## 3.7 Pixelvärlden

Pixelvärlden är en egen modul.

- Den får **aldrig** innehålla affärslogik.
- Den får **endast läsa** data.

Exempel: antal bilar / anställda / verkstad speglas från källmodulerna. Ingen verkstad → visa ingen verkstad.

## 3.8 Dataflöde

All data ska endast ha **en källa**.

Exempel:

1. Fordon registreras i Fordonsmodulen.
2. Pixelvärlden läser därifrån.
3. Dashboarden läser därifrån.
4. Rapporter läser därifrån.

**Ingen data får kopieras mellan moduler.**

## 3.9 Interna API:er

Alla moduler ska kommunicera via **interna API:er**.

Inte genom att läsa direkt ur varandras databaser.

```
Dashboard → API → Ekonomi
Dashboard → API → Projekt
Dashboard → API → Personal
```

Detta gör systemet framtidssäkert.

## 3.10 HDH-integration

- HDH är en fristående produkt.
- Wicked Business är en fristående produkt.
- Ingen av dem ska kräva den andra.

Om användaren har båda kan de kopplas samman. Användaren väljer själv vad som synkas, t.ex.:

- Kunder
- Projekt
- Offerter
- Dokument
- Företagsinformation

Pixelvärlden ska **aldrig** påverkas direkt av HDH — endast via vald synkad data.

## 3.11 Importcenter

Version 1 använder **ingen** direkt API-integration mot ekonomisystem.

Istället: **Importcenter**.

Användaren kan importera:

- CSV
- Excel
- Exporter från Spiris
- Exporter från Fortnox
- Exporter från andra ekonomisystem

All importerad data ska:

1. analyseras
2. valideras
3. visas i förhandsgranskning
4. godkännas innan import

**Ingen data får importeras automatiskt.**

## 3.12 Framtida API-struktur

När företaget växer ska riktiga API-integrationer kunna aktiveras.

Systemet ska därför redan nu byggas **API-first**.

Alla importer ska senare kunna ersättas med API utan omskrivning av resten.

## 3.13 AI-arkitektur

AI är en egen modul.

AI får **aldrig** ändra data själv.

AI får endast:

- analysera
- förklara
- föreslå
- simulera

Alla beslut tas av användaren.

## 3.14 Säkerhetsprincip

Alla moduler använder samma:

- autentisering
- behörigheter
- loggning
- kryptering

Ingen modul får skapa egna säkerhetslösningar.

## 3.15 Golden Rules för Cursor AI

**Regel 1** — Bygg aldrig genvägar.

**Regel 2** — Om en funktion påverkar flera moduler: skapa arkitekturplan innan kod.

**Regel 3** — All ny kod ska vara modulär.

**Regel 4** — Ingen modul får känna till hur en annan modul är byggd internt. Kommunikation endast via definierade API:er.

**Regel 5** — Under 95 % säkerhet → pausa och fråga innan arbetet fortsätter.

## 3.16 Slutmål

När Wicked Business når version 10 ska det fortfarande gå att utveckla en modul utan att resten av systemet behöver skrivas om.

Detta är den viktigaste arkitekturprincipen i hela projektet.

---

## Föreslagen förbättring innan kapitel 4

**Kapitel 3.5 – Teknisk stack & kodstandard** ska skrivas innan databasen, och täcka:

- Frontend (Next.js + React + TypeScript)
- Backend
- Databas
- AI
- Pixelmotor (PixiJS)
- Mappstruktur
- Namngivningsstandard
- Kodstandard
- Teststrategi
- Git-struktur
