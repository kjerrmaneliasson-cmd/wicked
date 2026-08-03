# Kapitel 10 – Roadmap & Utvecklingsplan

**Dokument:** Wicked Business – Software Requirements Specification (SRS)  
**Version:** 1.0  
**Status:** Grundspecifikation (strategisk kompass)  
**Projekt:** Wicked Business

**Bygger på:** hela SRS:en (kapitel 1–9)

---

## 10.1 Syfte

Roadmapen beskriver hur Wicked Business ska utvecklas steg för steg.

Mål: leverera värde tidigt · minska teknisk skuld · bygga stabila grunder innan avancerade funktioner · hög kvalitet i varje version.

Varje version ska vara användbar i verkliga företag.

## 10.2 Utvecklingsprinciper

1. Bygg grunden först.  
2. Leverera små, stabila förbättringar.  
3. Testa varje version i verklig användning.  
4. Prioritera kvalitet framför antal funktioner.  
5. Dokumentation uppdateras i varje release.  

## 10.3 Version 1.0 – Kärnsystem

**Mål:** Komplett system för svenska hantverksföretag.

**Funktioner:** Inloggning, Företag, Dashboard, Företagshälsa, Kunder, Projekt, Offerter, Fakturor, Personal, Fordon, Lager, Dokument, AI-assistent, Pixelvärlden, CSV/Excel-import, HDH-integration, grundläggande rapporter, roller och behörigheter.

**Målgrupp:** Snickare, elektriker, VVS, målare, takläggare, markentreprenörer.

## 10.4 Version 1.1

Fokus: **förbättringar** (snabbare dashboard, fler AI-insikter/rapporter, bättre import, fler inställningar).  
Ingen större ny funktion.

## 10.5 Version 1.2

Fokus: **användarupplevelse** (fler animationer, förbättrad pixelvärld, smartare dashboard, mobilanpassning, fler genvägar).

## 10.6 Version 2.0

Fokus: **automation** — API-integrationer, bankkoppling, Fortnox, Visma, automatisk synk, OCR, smart dokumenthantering, avancerade rapporter.

## 10.7 Version 3.0

Fokus: **fler branscher** — restauranger, IT-konsulter, fastighetsbolag, butiker, serviceföretag.  
Databasen ska redan vara förberedd.

## 10.8 Version 4.0

Fokus: **AI** — bättre prognoser, smart planering, prediktiv analys, resursoptimering, fler simuleringar.  
AI ger fortfarande endast rekommendationer.

## 10.9 Version 5.0

Fokus: **ekosystem** — Marketplace, partnerappar, tillägg, branschmoduler, öppet API.

## 10.10 Prioriteringsmodell

Nya funktioner bedöms utifrån:

1. Sparar den tid?  
2. Minskar den stress?  
3. Ger den bättre beslutsunderlag?  
4. Passar den Wicked Business filosofi?  

Nej på flera → prioritera inte.

## 10.11 Definition of Done

En funktion är klar först när:

- utvecklingen är klar  
- testerna passerar  
- dokumentationen är uppdaterad  
- säkerheten är verifierad  
- AI fungerar korrekt (där relevant)  
- användarflödet är granskat  

Först därefter i release.

## 10.12 Teststrategi

Varje version: enhetstester, integrationstester, UI-tester, säkerhetstester, manuella tester, användartester med riktiga företag.

Feedback innan nästa version planeras.

## 10.13 Versionshantering

Semantisk versionering: `1.0.0` · `1.1.0` · `1.1.1` · `2.0.0` …

## 10.14 Teknisk skuld

Hantera löpande. Avdela tid varje cykel till: kodförbättringar, prestanda, tester, dokumentation, refaktorering.

Bygg aldrig ny funktionalitet ovanpå olösta kritiska problem.

## 10.15 Produktvision på lång sikt

Komplett affärssystem: förstå ekonomi, planera framtiden, följa projekt, hantera kunder, fatta bättre beslut.

Pixelvärlden fortsätter som visuellt stöd.

## 10.16 Golden Rules för Cursor AI

1. Bygg aldrig funktioner i fel ordning.  
2. Stabilitet går före nya funktioner.  
3. Dokumentation uppdateras samtidigt som koden.  
4. Större förändringar ska kunna motiveras.  
5. Ökad komplexitet utan tydligt värde → ompröva.  
6. Under 95 % säker → pausa och begär förtydligande.  

## 10.17 Slutmål

Mer än ett ekonomisystem: förstå verksamhet, planera framtid, fatta bättre beslut — lugn, professionell, intuitiv upplevelse där affärsdata står i centrum och pixelvärlden gör komplex information enklare att överblicka.

---

## Slutord (SRS 1.0)

Med kapitel 1–10 finns en sammanhängande specifikation som täcker vision, design, arkitektur, stack, databas, affärslogik, användarresa, moduler, AI, säkerhet, integrationer och utvecklingsplan.

Det är grunden för implementation i Cursor och ett levande dokument som utvecklas med produkten.
