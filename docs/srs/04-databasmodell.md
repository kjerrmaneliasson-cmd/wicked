# Kapitel 4 – Databasmodell & Informationsstruktur

**Dokument:** Wicked Business – Software Requirements Specification (SRS)  
**Version:** 1.0  
**Status:** Grundspecifikation (datalag)  
**Projekt:** Wicked Business

**Bygger på:**  
- [Kapitel 3 – Systemarkitektur](./03-systemarkitektur.md)  
- [Kapitel 3.5 – Teknisk stack](./03.5-teknisk-stack.md) (PostgreSQL + Prisma)

**Nästa (föreslagen):** Kapitel 4.5 – Affärsregler & Domänmodell

---

## 4.1 Syfte

Databasen ska vara byggd för att kunna användas under många år.

Den ska vara: snabb, säker, modulär, skalbar, enkel att underhålla.

Ingen information ska sparas på flera ställen.

All information ska ha en enda källa.

## 4.2 Grundprincip

Varje verkligt objekt i företaget motsvarar ett objekt i databasen.

| Verklighet | Entitet |
|------------|---------|
| Företag | `Company` |
| Kund | `Customer` |
| Projekt | `Project` |
| Fordon | `Vehicle` |
| Anställd | `Employee` |
| Faktura | `Invoice` |
| Offert | `Quote` |
| Lagerartikel | `InventoryItem` |
| Användare | `User` |

## 4.3 Databasens huvudobjekt

Version 1 ska innehålla följande huvudtabeller / entiteter:

### Company (Företag)

- Organisationsnummer
- Företagsnamn
- Företagsform
- Adress
- Momsregistrering
- F-skatt
- Företagsinställningar

### User (Användare)

- Namn
- E-post
- Lösenord
- Roll
- Behörigheter
- Senaste inloggning

### Employee (Personal)

- Namn
- Personnummer (krypterat)
- Telefonnummer
- Roll
- Anställningsdatum
- Status

### Customer (Kund)

Varje kund ska ha ett komplett kundkort:

- Kontaktperson
- Telefonnummer
- E-post
- Adress
- Historik
- Projekt
- Offerter
- Fakturor
- Anteckningar

Om kunden kommer från HDH ska detta tydligt markeras.

### Project (Projekt)

- Kund
- Adress
- Status
- Startdatum
- Slutdatum
- Budget
- Material
- Bilder
- Dokument
- Ansvariga

### Quote (Offert)

- Kund
- Projekt
- Material
- Arbete
- Pris
- Status

### Invoice (Faktura)

- Kund
- Projekt
- Belopp
- Moms
- Betald
- Förfallodatum

### Vehicle (Fordon)

- Registreringsnummer
- Modell
- Service
- Besiktning
- Försäkring
- Status

### Inventory (Lager)

- Artikel
- Antal
- Leverantör
- Pris
- Lagerplats

### Document (Dokument)

- Filnamn
- Typ
- Ägare
- Datum
- Taggar
- Relaterade objekt

## 4.4 Relationer

Databasen ska byggas med tydliga relationer.

Exempel:

- Ett företag → har många kunder  
- En kund → har många projekt  
- Ett projekt → har många offerter  
- Ett projekt → har många fakturor  
- En anställd → kan vara kopplad till många projekt  
- Ett fordon → kan vara kopplat till flera projekt över tid  

## 4.5 Informationsprincip

Information får endast registreras **en gång**.

Exempel: Om företagets adress ändras ska den automatiskt uppdateras överallt.

Ingen dubbellagring får förekomma.

## 4.6 Historik

Alla viktiga förändringar ska sparas.

Exempel: kund byter adress, projekt avslutas, företaget köper ny bil → historik sparas.

Historiken ska **aldrig** kunna raderas permanent av användaren.

## 4.7 Versionshantering

Viktiga objekt ska kunna versionshanteras: offerter, projekt, dokument, inställningar.

Det ska alltid gå att se: **vem** ändrade, **när**, **vad** som ändrades.

## 4.8 Datavalidering

Ingen information får sparas utan kontroll.

Exempel: organisationsnummer, registreringsnummer, e-post, datum, CSV-import — valideras innan lagring/import.

## 4.9 Importcenter

Version 1 använder importer istället för direkta API-kopplingar.

Stöd: CSV, Excel, export från Spiris, Fortnox, framtida format.

Alla importer visas först som förhandsgranskning. Användaren måste godkänna innan något sparas.

## 4.10 Pixelvärlden

Pixelvärlden äger **aldrig** någon information.

Den läser endast databasen (via API / källmoduler).

Exempel: antal bilar = 3 → tre bilar. Ingen verkstad → ingen verkstad.

## 4.11 AI

AI får endast **läsa** information.

AI får: analysera, simulera, ge råd, sammanfatta.

AI får aldrig: ändra databasen, bokföra, skapa fakturor automatiskt, ta ekonomiska beslut.

## 4.12 Säkerhet

All känslig information ska krypteras.

Exempel: personnummer, lösenord, API-nycklar, tokens, företagsinformation.

Behörigheter styrs med roller.

## 4.13 HDH-integration

Om användaren använder HDH ska databasen kunna markera vilka objekt som är synkroniserade.

Exempel: kund/projekt/offerter importerade eller synkade från HDH.

Användaren ska alltid kunna se **ursprunget** för informationen.

## 4.14 Framtida utbyggnad

Databasen ska redan från början byggas så att nya branscher kan läggas till utan att befintliga tabeller behöver skrivas om.

Exempel progression: hantverkare → restauranger → IT-konsulter → butiker.

Samma databas ska kunna stödja samtliga.

## 4.15 Golden Rules för Cursor AI

När databasen utvecklas gäller:

1. Normalisera databasen.  
2. Ingen dubbellagring.  
3. All data har en ägare.  
4. Alla relationer dokumenteras.  
5. Historik sparas.  
6. Validera innan lagring.  
7. Bygg för framtiden – aldrig bara för version 1.  

## 4.16 Slutmål

Databasen ska vara så välstrukturerad att en ny utvecklare kan förstå hela informationsmodellen på **mindre än en timme**.

Den ska vara grunden som hela Wicked Business står på under många år framöver.

---

## Föreslagen förbättring – Kapitel 4.5

**Affärsregler & Domänmodell** ska beskriva hur företaget fungerar — inte bara hur tabellerna ser ut.

Exempelfrågor för 4.5:

- Vad innebär ett projekt? När räknas det som avslutat?  
- Hur påverkar en ny firmabil företagshälsan?  
- Hur beräknas företagshälsan?  
- När ska pixelvärlden uppdateras?  
- Hur fungerar simuleringar (t.ex. "Har jag råd att köpa en ny bil?")?
