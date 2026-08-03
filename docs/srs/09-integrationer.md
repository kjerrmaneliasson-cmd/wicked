# Kapitel 9 – Integrationer & Datautbyte

**Dokument:** Wicked Business – Software Requirements Specification (SRS)  
**Version:** 1.0  
**Status:** Grundspecifikation (integrationslag)  
**Projekt:** Wicked Business

**Bygger på:**  
- [Kapitel 3 – Systemarkitektur](./03-systemarkitektur.md)  
- [Kapitel 8 – Säkerhet](./08-sakerhet.md)

**Nästa (föreslagen):** Kapitel 10 – Roadmap & Utvecklingsplan

---

## 9.1 Syfte

Wicked Business ska kunna kommunicera med externa system på ett säkert, modulärt och kontrollerat sätt.

Integrationer ska: spara tid, minska dubbelarbete, förbättra datakvalitet — och vara **helt frivilliga**.

Systemet ska fungera fullt ut även utan externa integrationer.

## 9.2 Grundprincip

Ingen integration får vara ett krav för att använda Wicked Business.

Alla integrationer ska kunna: aktiveras, pausas, kopplas bort — utan att påverka företagets data.

## 9.3 Integrationsarkitektur

Alla externa kopplingar via en **separat integrationsmodul**.

Ingen modul får kommunicera direkt med externa system.

```
Modul → Internt API → Integrationsmodul → Externt system
```

Integrationer kan bytas ut utan att påverka resten.

## 9.4 HDH-integration

HDH och Wicked Business är fristående. Ingen är beroende av den andra.

Om båda finns: valfri synk av t.ex. kunder, projekt, dokument, offerter, företagsinformation.

Användaren väljer själv vilka delar som delas.

## 9.5 Importcenter

Version 1 bygger främst på manuella importer: CSV, Excel, Spiris-export, andra ekonomisystem.

Flöde: filkontroll → datavalidering → förhandsgranskning → godkännande → import.

**Ingen information får importeras automatiskt.**

## 9.6 Export

Exportera t.ex. kunder, projekt, fakturor, offerter, rapporter, fordon, lager.

Format: CSV, Excel, PDF (rapporter/dokument).

Endast data användaren har behörighet till.

## 9.7 API

API-first: interna funktioner ska kunna exponeras säkert i framtiden.

API: versioneras, autentiseras, dokumenteras, loggas.

## 9.8 Framtida integrationer

Separata moduler: Fortnox, Visma, banker, Skatteverket (om relevant), betalningar, e-post, kalender.

## 9.9 Synkronisering

Manuell · schemalagd · händelsestyrd (framtida).

Vid konflikter: användaren väljer. Ingen överskrivning utan tydlig information.

## 9.10 Konflikthantering

Visa: lokalt värde, externt värde, när respektive ändring gjordes, val av vad som behålls.

Systemet ska **aldrig gissa**.

## 9.11 Felhantering

Informera användaren, visa orsak om möjligt, inga dataförluster, möjlighet till ny synk.

Misslyckade importer/synkar får inte lämna databasen i ofullständigt tillstånd.

## 9.12 AI och integrationer

AI kan analysera importerad data (sammanfatta, flagga okopplade poster, granskningsbehov).

AI får **aldrig** ändra importerad data automatiskt.

## 9.13 Loggning

Logga: datum, tid, användare, integration, åtgärd, resultat — felsökbart i efterhand.

## 9.14 Säkerhet

Krypterad kommunikation, autentisering, följ behörigheter, återkallningsbar åtkomst.

API-nycklar och credentials lagras krypterat.

## 9.15 Framtida Marketplace

Ekosystem av tillägg (tid, GPS, materialleverantörer, serviceplanering, branschmoduler).

Installera/ta bort utan att påverka kärnsystemet.

## 9.16 Golden Rules för Cursor AI

1. Integrationer är alltid valfria.  
2. Ingen extern tjänst får bli beroendepunkt för kärnan.  
3. All kommunikation säker och loggad.  
4. Konflikter visas för användaren — löses inte automatiskt.  
5. Importer ska alltid kunna förhandsgranskas.  
6. API:er bakåtkompatibla när möjligt.  
7. Alla integrationer dokumenteras.  

## 9.17 Slutmål

> "Jag väljer själv vad som delas, jag ser vad som händer och jag har alltid kontroll över min information."

---

## Föreslagen nästa: Kapitel 10 – Roadmap & Utvecklingsplan
