# Kapitel 5 – Användarresa (User Journey)

**Dokument:** Wicked Business – Software Requirements Specification (SRS)  
**Version:** 1.0  
**Status:** Grundspecifikation (upplevelselag)  
**Projekt:** Wicked Business

**Bygger på:**  
- [Kapitel 1 – Vision](./01-vision-produktfilosofi.md)  
- [Kapitel 2 – Designbibel](./02-designbibel.md)  
- [Kapitel 4.5 – Affärsregler](./04.5-affarsregler.md)

**Nästa (föreslagen):** Kapitel 6 – Moduler

---

## 5.1 Syfte

Detta dokument beskriver användarens resa genom Wicked Business.

Målet är att varje steg ska kännas: enkelt, naturligt, lugnt, professionellt, inspirerande.

Användaren ska aldrig känna sig osäker på vad nästa steg är.

## 5.2 Första mötet

När användaren besöker Wicked Business för första gången möts hen av en ren och välkomnande startsida.

Bakgrunden visar en lugn pixelmiljö med en liten hantverksfirma.

Diskreta animationer: fåglar, träd i vinden, parkerad firmabil, anställd mellan byggnader.

Det ska kännas levande, men **inte** som ett spel.

## 5.3 Startsidan

Innehåller:

- Wicked Business-logotyp
- Kort beskrivning
- Logga in
- Skapa företag
- Information om funktioner
- Eventuella kundreferenser
- Länkar till support och villkor

Designen ska vara luftig och enkel.

## 5.4 Registrering

När användaren väljer **Skapa företag** startar en steg-för-steg-guide.

Ingen sida ska innehålla mer information än nödvändigt.

Användaren ska alltid veta:

- var i processen hen befinner sig
- hur många steg som återstår

## 5.5 Steg 1 – Konto

Användaren anger: namn, e-postadress, lösenord.

Systemet kontrollerar: giltig e-post, lösenordsstyrka, dubbletter.

## 5.6 Steg 2 – Företag

Användaren anger: företagsnamn, organisationsnummer, bransch.

Version 1 stödjer: bygg, el, VVS, måleri, markarbete, tak, snickeri, liknande hantverksföretag.

## 5.7 Steg 3 – Företagets storlek

Användaren anger ungefär:

- antal anställda
- antal firmabilar
- om företaget har: kontor, verkstad, lager

Denna information används för att skapa den **första pixelvärlden**.

## 5.8 Steg 4 – Import

Användaren får välja: Importera nu · Hoppa över · Jag gör detta senare.

Importer: CSV, Excel, Spiris-export, Fortnox-export (framtida), andra ekonomisystem.

Om HDH används erbjuds synkronisering.

## 5.9 Steg 5 – Företagsprofil

Användaren kan ladda upp: logotyp, företagsfärger.

Används på: dashboard, dokument, firmabilar, skyltar i pixelvärlden.

## 5.10 Första inloggningen

När registreringen är klar tonas guiden ut.

Kameran "zoomar" mjukt in mot företagets pixelvärld.

Dashboarden visas.

Det ska kännas som att användaren **kliver in i sitt eget företag**.

## 5.11 Dashboard

Dashboarden besvarar direkt fyra frågor:

1. Hur mår företaget?  
2. Vad behöver jag göra idag?  
3. Finns det några risker?  
4. Vad rekommenderar AI?  

Dashboarden ska kunna förstås på mindre än **10 sekunder**.

## 5.12 Första AI-hälsningen

AI hälsar användaren välkommen, t.ex.:

> Välkommen till Wicked Business.  
> Ditt företag är nu klart.  
> Jag hjälper dig att hålla koll på ekonomin, projekten och företagets utveckling.

AI ska alltid använda ett lugnt och professionellt språk.

## 5.13 Första uppgiften

Systemet guidar genom de viktigaste stegen:

- Lägg till första kunden  
- Skapa första projektet  
- Skapa första offerten  
- Skicka första fakturan  

När ett steg är klart markeras det tydligt.

## 5.14 Daglig användning

En vanlig arbetsdag visas: dagens datum, företagshälsa, dagens projekt, dagens fakturor, kommande betalningar, AI-insikter, pixelvärlden.

Användaren ska direkt känna **kontroll**.

## 5.15 Pixelvärlden

Pixelvärlden förändras över tid (fler anställda → fler personer; ny bil → ny bil; ny verkstad → byggnad).

Årstiderna förändras automatiskt.

## 5.16 Händelser

Viktiga händelser → diskret notis (faktura betald, ny kund, projekt avslutat).

Notiser ska **aldrig** störa användaren.

## 5.17 AI-insikter

Endast relevanta insikter. Aldrig överbelasta.

Exempel: förfallande fakturor, bättre kassaflöde, utrymme att investera utan negativ hälsoeffekt.

## 5.18 Simuleringar

När som helst: råd till ny bil / anställa / höja timpris / vänta med investering.

Resultat: siffror + tillfällig pixeländring.

**Ingen information sparas** förrän användaren fattar ett beslut.

## 5.19 Hjälp

Tydlig hjälpknapp på varje sida.

AI kan svara om ekonomi, funktioner, projekt, företagshälsa, rapporter — med företagets egen data som grund.

## 5.20 Avslut på arbetsdagen

Valfri kort sammanfattning: fakturor skickade, projekt uppdaterade, viktiga händelser, förändring i företagshälsa.

Känsla: arbetsdagen är avslutad och under kontroll.

## 5.21 Golden Rules för Cursor AI

1. Varje steg ska ha ett tydligt syfte.  
2. Användaren ska aldrig behöva gissa vad nästa steg är.  
3. Ingen vy får kännas överbelastad.  
4. AI ska guida – aldrig styra.  
5. Pixelvärlden ska förstärka upplevelsen, inte ta fokus från affärsdata.  
6. Alla viktiga funktioner ska kunna nås med **högst tre klick**.  

## 5.22 Slutmål

Efter några veckor ska känslan vara:

> "Jag behöver inte leta efter information längre. Jag öppnar Wicked Business och förstår direkt hur mitt företag mår, vad jag ska göra idag och vad jag bör planera för härnäst."

---

## Föreslagen nästa: Kapitel 6 – Moduler

Specificera varje modul (Kunder, Projekt, Offerter, Fakturor, Fordon, Personal, Lager, AI, Pixelvärlden m.fl.) med syfte, funktioner, flöden och krav — ritning för implementation.
