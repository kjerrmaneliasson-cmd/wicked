# Wicked modules

Varje mapp är en modul med eget ansvar (SRS kap 3 & 6).

Kommunikation sker via exporterade funktioner/API-kontrakt — inte genom att läsa andra modulers interna lagring.

| Modul | Ansvar |
|-------|--------|
| `auth` | Session, roller, behörigheter |
| `company` | Företag & inställningar |
| `health` | Företagshälsa 0–100 |
| `ai` | Förklaringar, rekommendationer, simulering (read-only på data) |
| `pixelworld` | Read-only PixiJS-visualisering |
| `importcenter` | CSV-import med förhandsgranskning |
| `customers` | Kundkort (adapter mot store) |
| `projects` | Projekt |
| `quotes` | Offerter |
| `vehicles` | Fordon |
| `inventory` | Lager |
| `documents` | Dokumentmetadata |
