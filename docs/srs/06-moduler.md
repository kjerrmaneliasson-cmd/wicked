# Kapitel 6 – Moduler

**Dokument:** Wicked Business – Software Requirements Specification (SRS)  
**Version:** 1.0  
**Status:** Grundspecifikation (modulritning)  
**Projekt:** Wicked Business

**Bygger på:**  
- [Kapitel 3 – Systemarkitektur](./03-systemarkitektur.md)  
- [Kapitel 4.5 – Affärsregler](./04.5-affarsregler.md)  
- [Kapitel 5 – Användarresa](./05-anvandarresa.md)

**Nästa (föreslagen):** Kapitel 7 – AI & Intelligenta funktioner

---

## 6.1 Syfte

Wicked Business ska byggas av fristående moduler.

Varje modul ska:

- ha ett tydligt ansvar
- kunna utvecklas separat
- kunna testas separat
- kommunicera via definierade API:er
- inte innehålla affärslogik från andra moduler

Alla moduler ska följa samma struktur.

## 6.2 Modulstandard

Varje modul ska innehålla:

1. Syfte  
2. Funktioner  
3. Datamodell  
4. Behörigheter  
5. Integrationer  
6. AI-stöd  
7. Pixelvärldskoppling  
8. Händelser  
9. Tester  
10. Dokumentation  

Ingen modul får avvika från denna struktur.

## 6.3 Dashboard

**Syfte:** Systemets startsida. Full överblick på &lt;10 sekunder.

**Funktioner:** Företagshälsa, kassaflöde, saldo, kommande betalningar, kommande fakturor, dagens projekt, AI-insikter, pixelvärlden.

**Pixelvärld:** Visas alltid.  
**AI:** Sammanfattar dagens viktigaste information.

## 6.4 Kundmodul

**Syfte:** Samla all information om företagets kunder.

**Funktioner:** Skapa/redigera/arkivera kund, kontaktpersoner, adresser, historik, anteckningar, dokument, projekt, offerter, fakturor.

**AI:** Sena betalningar, mest lönsamma kunder, kundhistorik, rekommendationer.  
**Pixelvärld:** Ingen direkt påverkan.

## 6.5 Projektmodul

**Syfte:** Hantera projekt från start till avslut.

**Funktioner:** Skapa projekt, status, budget, material, tidsplan, dokument, bilder, ansvariga, kundkoppling.

**AI:** Förseningar, budgetavvikelser, risker, resursbehov.  
**Pixelvärld:** Aktiva projekt kan visas som arbetsplatser.

## 6.6 Offertmodul

**Syfte:** Skapa och hantera offerter.

**Funktioner:** Skapa offert, PDF, skicka, versioner, godkänd/nekad, giltighetstid.

**AI:** Skriva offerttexter, föreslå priser, analysera vinstmarginal.

## 6.7 Fakturamodul

**Syfte:** Hantera fakturering.

**Funktioner:** Skapa faktura, kreditfaktura, betald, påminnelse, förfallodatum, PDF.

**AI:** Sena betalningar, kassaflödespåverkan, betalningsprognoser.

## 6.8 Ekonomimodul

**Syfte:** Samla företagets ekonomi.

**Funktioner:** Resultat, balans, kassaflöde, moms, rapporter, nyckeltal.

**AI:** Förklarar likviditet, resultat, kassaflöde, företagshälsa.  
**Pixelvärld:** Ingen direkt påverkan.

## 6.9 Personalmodul

**Syfte:** Hantera personal.

**Funktioner:** Anställda, roller, behörigheter, kontaktuppgifter, anställningsstatus, dokument.

**AI:** Beläggning, resursbehov, överbelastning.  
**Pixelvärld:** Antalet anställda visas visuellt.

## 6.10 Fordonsmodul

**Syfte:** Hantera företagets fordon.

**Funktioner:** Registreringsnummer, modell, service, besiktning, försäkring, dokument.

**AI:** Påminner om service, besiktning, försäkringar.  
**Pixelvärld:** Varje aktiv firmabil visas.

## 6.11 Lager

**Syfte:** Hantera material och lager.

**Funktioner:** Artiklar, antal, leverantörer, lagerplatser, inventering.

**AI:** Låg lagernivå, inköpsförslag, lageromsättning.  
**Pixelvärld:** Endast större lagerbyggnader — inte enskilda artiklar.

## 6.12 Dokumentmodul

**Syfte:** Hantera företagets dokument.

**Funktioner:** PDF, bilder, avtal, offerter, fakturor, kategorier, taggar.

Alla dokument ska kunna kopplas till: kund, projekt, fordon, personal.

## 6.13 Importcenter

**Syfte:** Importera data.

**Funktioner:** CSV, Excel, Spiris-export, framtida ekonomisystem.

Alla importer: analyseras → förhandsgranskas → godkänns.

## 6.14 Integrationer

**Syfte:** Hantera externa system.

| Version | Omfattning |
|---------|------------|
| v1 | HDH, manuella importer |
| v2 | API, banker, Fortnox, andra ekonomisystem |

Integrationer ska kunna aktiveras eller stängas av individuellt.

## 6.15 AI-modul

**Syfte:** Företagets intelligenta assistent.

**Får:** svara, analysera, simulera, förklara, sammanfatta, rekommendera.

**Får aldrig:** ändra data, skapa bokföring, skicka fakturor, fatta beslut.

## 6.16 Pixelvärlden

**Syfte:** Visualisera företagets verkliga struktur.

Visar: firmabilar, personal, kontor, verkstad, lager, parkering, logotyp, byggnader.

**Aldrig** primär datakälla — läser endast från övriga moduler.

## 6.17 Inställningar

**Syfte:** Företagets konfiguration.

**Funktioner:** Företagsuppgifter, användare, behörigheter, tema, språk, integrationer, säkerhet.

## 6.18 Behörigheter

Alla moduler använder samma rollsystem.

Exempelroller: Ägare, Administratör, Projektledare, Ekonomi, Medarbetare, Läsbehörighet.

Varje roll ska ha tydligt definierade rättigheter.

## 6.19 Gemensamma designprinciper

Alla moduler ska:

- följa samma design
- använda samma komponentbibliotek
- ha samma navigationsmönster
- stödja mörkt och ljust läge
- fungera på dator och surfplatta

## 6.20 Golden Rules för Cursor AI

1. En modul har ett ansvar.  
2. Ingen affärslogik dupliceras.  
3. Alla moduler dokumenteras.  
4. Alla moduler testas.  
5. Alla moduler använder gemensamma komponenter.  
6. Pixelvärlden får endast läsa data från modulerna.  
7. AI får endast analysera och rekommendera.  

## 6.21 Slutmål

Alla moduler ska tillsammans bilda ett sammanhängande system: enhetlig design, tydlig struktur, snabb åtkomst. Modulerna utvecklas oberoende men fungerar sömlöst tillsammans.

---

## Föreslagen nästa: Kapitel 7 – AI & Intelligenta funktioner

AI-assistentens ansvar, modeller, simuleringar, företagshälsa, hur AI resonerar och kommunicerar.
