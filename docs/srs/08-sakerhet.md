# Kapitel 8 – Säkerhet, GDPR & Behörigheter

**Dokument:** Wicked Business – Software Requirements Specification (SRS)  
**Version:** 1.0  
**Status:** Grundspecifikation (säkerhetslag)  
**Projekt:** Wicked Business

**Bygger på:**  
- [Kapitel 3 – Systemarkitektur](./03-systemarkitektur.md)  
- [Kapitel 3.5 – Teknisk stack](./03.5-teknisk-stack.md)

**Nästa (föreslagen):** Kapitel 9 – Integrationer & Datautbyte

---

## 8.1 Syfte

Wicked Business ska skydda användarnas information med hög säkerhet och följa gällande dataskyddslagstiftning.

Principer: **Security by Design**, **Privacy by Design**, **Least Privilege**, **Zero Trust**.

Säkerhet är en integrerad del av systemet — inte ett tillägg.

## 8.2 Säkerhetsprinciper

- Minsta möjliga behörighet  
- Kryptering av känslig data  
- Säker autentisering  
- Spårbarhet  
- Automatisk loggning  
- Regelbunden säkerhetsgranskning  

## 8.3 Autentisering

**Version 1:** E-post och lösenord.

**Framtida:** BankID, Freja eID, Microsoft-konto, Google-konto.

Lösenord lagras **aldrig** i klartext — endast säkra hashfunktioner.

## 8.4 Tvåfaktorsautentisering

Förberett för 2FA: autentiseringsapp, WebAuthn/FIDO2, backup-koder.

2FA ska kunna aktiveras per användare.

## 8.5 Roller

Rollbaserad behörighetsstyrning (RBAC).

Standardroller: Företagsägare, Administratör, Ekonomi, Projektledare, Medarbetare, Läsbehörighet.

Företag ska kunna skapa egna roller med anpassade rättigheter.

## 8.6 Behörigheter

Styrs på **funktionsnivå**.

Exempel: projektledare kan se/skapa/uppdatera projekt — men inte ändra företagsinställningar, se all ekonomidata eller hantera användare.

## 8.7 Sessionshantering

- Logga ut efter längre inaktivitet  
- Avsluta aktiva sessioner  
- Visa aktiva inloggningar  
- Logga ut från alla enheter  

## 8.8 Loggning

Viktiga händelser loggas: inloggning, misslyckad inloggning, skapad faktura, ändrad kund, radering, import, export, behörighetsändringar.

Varje post: tidpunkt, användare, händelse, berört objekt.

## 8.9 Revisionsspår

Viktiga ändringar spårbara: vem, när, vad. Tidigare versioner ska kunna granskas.

## 8.10 Kryptering

Kryptera t.ex. personnummer, API-nycklar, åtkomsttoken, säkerhetsuppgifter.

Kommunikation klient↔server: **HTTPS** med modern TLS.

## 8.11 GDPR

Användaren ska kunna: begära radering/rättelse där lagen tillåter, se varför uppgifter behandlas.

Om lagkrav kräver bevarande (t.ex. bokföringslag) — informera tydligt.

## 8.12 Samtycke

När samtycke krävs: ge, återkalla, se historik.

## 8.13 Säkerhetskopiering

Automatiska backups: krypterade, testas regelbundet, återställningsbara. Återställning dokumenteras och verifieras.

## 8.14 Drift

Version 1: drift inom **EU**. Hög tillgänglighet — mål 99,9 %, övervakning, automatisk larmhantering.

## 8.15 API-säkerhet

Alla API-anrop: autentiseras, auktoriseras, loggas, rate limiting.

Ingen API-nyckel får exponeras i klientkod.

## 8.16 Import och export

Loggas, valideras, spårbara. Export endast data användaren har behörighet till.

## 8.17 AI och säkerhet

AI läser endast vad användaren får se.

AI får aldrig: kringgå behörigheter, exponera dold info, använda data från andra företag.

Varje företag är **fullständigt isolerat** (tenant isolation).

## 8.18 Incidenthantering

Logga, informera administratörer, begränsa påverkan, dokumentera åtgärder.

## 8.19 Golden Rules för Cursor AI

1. Säkerhet prioriteras framför bekvämlighet.  
2. All åtkomst ska kontrolleras.  
3. Ingen känslig information i loggar eller felmeddelanden.  
4. Skydda känslig data under lagring och överföring.  
5. Dokumentera och testa säkerhetsfunktioner.  
6. Osäker på säkerhetslösning → **stoppa** och begär förtydligande.  

## 8.20 Slutmål

Samma förtroende som ett modernt banksystem:

> "Jag vet att min företagsinformation är säker, att jag har kontroll över vem som ser den och att systemet skyddar mina uppgifter utan att göra arbetet krångligare."

---

## Föreslagen nästa: Kapitel 9 – Integrationer & Datautbyte
