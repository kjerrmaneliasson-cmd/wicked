# Wicked Business — Art Bible

**Status:** v0.1 (grunddokument)  
**Ägare:** Grafik / produkt  
**Relaterat:** [SRS Designbibel](../srs/02-designbibel.md) (UI & produktkänsla) · denna bibel styr **endast pixelvärlden**

> **Stardew Valley möter Apple.**  
> Pixelvärlden byggs som ett **2D-spel** (tilesets + sprite sheets + PixiJS) — aldrig som CSS-divar, aldrig som stora procedur-rektanglar.

---

## 0. Syfte

Art Bibeln är den grafiska sanningen för Wicked Business pixelvärld.

Den ska svara på:

- hur stor en tile / sprite är
- vilken palett och ljussättning som gäller
- hur svenska bygg- och hantverksmiljöer ser ut
- hur animationer får röra sig
- hur PixiJS sätter ihop världen från assets

**Cursor/AI får bygga pipeline, layout och logik.**  
**Cursor/AI får inte “hitta på” premium-pixelkonst med `Graphics.rect`.**  
Konst levereras som **handritade (eller godkända) PNG-assets**.

---

## 1. Visuell nordstjärna

### 1.1 Referenser (mål)

| Fil | Användning |
|-----|------------|
| [references/02-login-premium-target.png](./references/02-login-premium-target.png) | **Primär stilmål** — detaljnivå, morgonljus, verkstad/kontor, van, overlay |
| `docs/design/references/01-login.png` | Tidigare login-känsla (gård / golden hour) — komposition, inte teknik |
| Stardew Valley | Detaljnivå, tiles, walk-cycles, lugn livskänsla |
| Graveyard Keeper / Sun Haven | Sekundär: saturering, byggnadsdetalj |

### 1.2 Vad vi *inte* är

- Minecraft-block
- CSS-div-scen
- “Paint”-rektanglar genererade i runtime
- Neon / cyberpunk / purple glow
- Kaotisk cartoon

### 1.3 Känsla

Lugn morgon på en svensk hantverksgård. Professionell, varm, kontrollerad.  
Användaren ska tänka: *“Det där är mitt företag.”*

---

## 2. Teknisk konstpipeline

### 2.1 Motor

- **PixiJS** renderar världen
- Världen = **tilemap + props + actors + VFX**
- UI (login-kort, paneler) = **HTML/CSS ovanpå** — aldrig inbakat i tileset

### 2.2 Assetrot

```
public/pixelworld/
  tiles/          # gräs, grus, vatten, skog, stenmur
  buildings/      # verkstad, kontor, lager …
  vehicles/       # firmabilar, grävmaskin …
  characters/     # yrkesroller, sprite sheets
  animations/     # rök, fåglar, löv, vatten-frames
  ui/             # in-world skyltar, health-bubble (pixel)
  references/     # stilmål (ej runtime-krav)
```

Källfiler (Aseprite/PSD) kan senare ligga under `art-src/` — inte i `public/`.

### 2.3 Filregler

| Regel | Värde |
|-------|--------|
| Format | PNG, RGBA |
| Skalning i motor | **Nearest-neighbor only** |
| Max färgbrus | Inget JPEG-artefakt på sprites |
| Namngivning | `snake_case`, t.ex. `van_white.png`, `carpenter_walk.png` |
| Trim | Tom transparent marginal max 1 px om sheet kräver alignment |

### 2.4 Forbidden (runtime)

```
❌ new Graphics().rect(...) som “byggnad” / “premium-gård”
❌ Upscale med linear/bilinear på *sprite*-assets (tiles/sheets)
❌ Generera tiles varje frame med canvas-fyllningar som ersätter art
❌ Pixi walk-cycles på dashboard “för att det ska leva” (v1 = stilla)
```

Tillåtet: godkänd **stillbild** som login-/dashboard-värld (`public/brand/…`).  
Tillåtna undantag: debug-grid, hitbox-overlay i DEV.

---

## 3. Pixelstorlek & perspektiv

### 3.1 Basenheter

| Enhet | Storlek | Kommentar |
|-------|---------|-----------|
| Tile | **16×16** bas (kan atlasas som 32×32 @2× art) | Mark, vatten, väg |
| Prop / dekor | 16–48 px | Tunna, skyltar, virke |
| Karaktär | **32×32** idle footprint, **48×48** sheet-cell rekommenderas | Stardew-lik läsbarhet |
| Byggnad | Multi-tile (t.ex. verkstad 128×96 eller större) | En sprite eller tile-slice |
| Fordon | ~64×48 – 96×64 | Hantverkarbil i ¾-vy |

**Art-skala i fil:** rita gärna @1× logisk pixel. Motor skalar med heltal (2×, 3×).

### 3.2 Perspektiv

- **¾-vy / mild isometri** (som premium-referensen)
- Kameran är **låst** i v1 (ingen fri orbit)
- Skuggor kastas **nedåt-vänster eller nedåt** beroende på tid på dygn (se §10)
- Sortering: Y-sort (actors/props med `zIndex`/`y`)

### 3.3 Kamera (login / dashboard)

| Vy | Beteende |
|----|----------|
| Login | Fast komposition: gård i bild, UI till höger eller centrerat glass |
| Dashboard | Samma värld, mer data-overlays; mjuk zoom vid onboarding |
| Reduced motion | Ingen walk/rök — idle frame 0 |

---

## 4. Färgpalett (pixelvärld)

UI-guld (#C2A371) är **produktaccent**, inte himmelfärg.

### 4.1 Natur

| Roll | Exempelhex (riktning) |
|------|------------------------|
| Gräs ljus | `#6B9B4E` |
| Gräs mid | `#4F7F3C` |
| Gräs skugga | `#2F5230` |
| Barrgran | `#1F4A32` → `#3D7A52` (minst 3 nyanser) |
| Björkstam | `#E8E0D0` + mörka streck `#3A342C` |
| Sjö djup | `#2A5570` |
| Sjö highlight | `#8EC8E0` |
| Grus | `#8A734F` / `#6E5A3C` / `#A0885C` |
| Stenmur | `#7A756C` / `#4A463E` |

### 4.2 Bygg / fordon

| Roll | Riktning |
|------|----------|
| Faluröd | `#9B2D20` + vit trim `#F0EBE0` |
| Verkstad gråpanel | `#6E6A62` / `#8A867C` / `#4A4840` |
| Trävirke | `#C4A06A` / `#A88450` / `#6A4828` |
| Plåttak | `#4A4E52` med ljusa falsar |
| Firmabil vit | `#F0EEE8` + mörk accent `#2A4034` |
| Fönsterglöd (kväll) | `#FFD090` |

### 4.3 Ljus

- **Morgon (default login-mål):** klar himmel, mjuka skyar, svalt–varmt ljus
- Undvik hård neon. Highlights = 1–2 px ljusare kant, inte bloom-filter

---

## 5. Tilesets

### 5.1 Obligatoriska tiles (v1)

| ID | Fil (mål) | Beskrivning |
|----|-----------|-------------|
| `grass` | `tiles/grass.png` | Minst 4 varianter i atlas |
| `grass_edge` | `tiles/grass_edge.png` | Övergång mot grus/vatten |
| `gravel` | `tiles/gravel.png` | Grusgång / plan |
| `water` | `tiles/water.png` | 2–4 anim-frames |
| `forest_floor` | `tiles/forest.png` | Barrförna |
| `stone_wall` | `tiles/stone_wall.png` | Svensk stenmur |

### 5.2 Autotile

v1 får använda manuellt lagda edges.  
v1.1: blob/bitmask autotile för gräs–grus–vatten.

### 5.3 Karta

Kartor lagras som data (JSON/TS), t.ex.:

```ts
// src/modules/pixelworld/maps/login_yard.ts
export const LOGIN_YARD = {
  tileSize: 16,
  width: 30,
  height: 17,
  layers: { ground: [...], decor: [...], buildings: [...] }
}
```

Pixi ritar lager i ordning: ground → water FX → buildings → actors → overlays.

---

## 6. Byggnader (svensk hantverksstil)

### 6.1 Verkstad

- Grå/träpanel, synliga brädor
- Plåt- eller tegeltak med falsdetalj
- Öppen port med **inredningsdjup** (hyllor, sågbänk)
- Skylt: `VERKSTAD` eller företagsnamn
- Skorsten med rök-animation (separat sheet)

### 6.2 Kontor

- Faluröd stuga, vita knutar/foder
- Skylt: `KONTOR`
- Mindre volym än verkstad

### 6.3 Lager (senare)

- Enklare volym, portar, pallar

Varje byggnad: **egna PNG** (+ ev. lit variant kväll).

---

## 7. Fordon

| Asset | Krav |
|-------|------|
| `van_white.png` | Svensk hantverkarbil (Transporter-typ), takräcke, diskret logo-yta |
| `van_blue.png` | Variant |
| `excavator.png` | Liten gul grävmaskin (som i stilmål) |

Animationer (senare): idle-vibration, sakta inkörning (SRS 2.8).

---

## 8. Karaktärer

### 8.1 Roller

| Sheet | Yrke |
|-------|------|
| `carpenter.png` | Snickare |
| `electrician.png` | Elektriker |
| `painter.png` | Målare |

### 8.2 Sprite sheet-layout (rekommenderad)

- Cell: **48×48**
- Rader: `idle` · `walk` · `carry` · `work`
- Walk: minst **4 frames**
- Outline: mörk 1 px där det behövs för läsbarhet
- Färgblock med **mjuka steg** (3+ nyanser per material)

### 8.3 Beteende

Diskret: gå mellan bil ↔ verkstad, bära virke, arbeta vid bock.  
Ingen “party-emote”. Respektera `prefers-reduced-motion`.

---

## 9. Animationer & VFX

### 9.0 Premium-default (v1): stilla värld

Login och dashboard ska kännas som **Apple + detaljerad pixelmålning**, inte som ett spel.

| Yta | Default |
|-----|---------|
| Login-bakgrund | Stillbild (högupplöst JPEG/PNG) |
| Dashboard-pixelvärld | Stillbild `public/brand/yard/base.jpg` (och senare varianter) |
| Pixi walk-cycles / rök-loop | **Inte krav** för premium-v1; undvik på dashboard |

När företaget ändras (ny bil, fler anställda, lager) byts **komposition/asset vid nästa vy** — utan runtime-animation.

### 9.1 Valfria VFX (senare / opt-in)

| Asset | Frames | Tempo |
|-------|--------|-------|
| `smoke.png` | 4–6 | Långsam loop |
| `birds.png` | 2–3 | Sällan, bakgrund |
| `leaves.png` | 3–4 | Vindpust |
| `water` tiles | 2–4 | Mycket lugn |

**Regel (SRS 2.8):** om animation finns — diskret, aldrig störande, aldrig blinkigt. Respektera `prefers-reduced-motion`.

---

## 10. Tid, väder, årstid

Följ SRS 2.9–2.10. Art-mässigt:

| Tillstånd | Grafik |
|-----------|--------|
| Morgon | Klar himmel, mjuka skyar (stilmål) |
| Eftermiddag | Varmare fill light |
| Kväll | Fönster/lyktor tända |
| Natt | Mörkare scen |
| Vår / Sommar / Höst / Vinter | Egna stillbilder (säsongspaket) |
| Regn | Separat stillbild eller overlay |

**v1:** en stark bas-stillbild (`public/brand/yard/base.jpg`).  
**Nästa art-leverans:** `yard/{season}_{tod}.jpg` (t.ex. `summer_morning.jpg`) — byts utan animation.

---

## 11. In-world UI (pixel)

Tillåtet i världen (pixelstil):

- Företagshälsa-bubble (`FÖRETAGSHÄLSA 82`)
- Skylt `DAGENS FOKUS` med checklist
- Skyltar på byggnader

**Inte** i tileset: login-formulär, BankID, app-navigation — det är Apple-lagret (HTML).

---

## 12. Skuggor & djup

- Karaktär/fordon: mjuk kontakt-skugga (ellipse eller baked i sprite)
- Byggnad: baked skugga i asset *eller* separat shadow sprite
- Ingen real-time raytracing

---

## 13. PixiJS-scengraph (målarkitektur)

```
Stage
 └─ WorldContainer (scale = integer)
     ├─ LayerGround      (tilemap)
     ├─ LayerWaterFX
     ├─ LayerBuildings
     ├─ LayerVehicles
     ├─ LayerActors      (Y-sorted)
     ├─ LayerVFX         (rök, löv, fåglar)
     └─ LayerWorldUI     (hälsa, fokus-skylt)
 └─ (HTML overlay: login / app shell)
```

Modul: `src/modules/pixelworld/`

| Fil | Ansvar |
|-----|--------|
| `WorldRenderer.ts` | Ladda atlas/tiles, rita karta |
| `maps/*.ts` | Kartor |
| `sprites/*.ts` | Sheet-metadata (frame rects) |
| `LivingYardScene.tsx` | Login-host |
| `PixelWorldCanvas.tsx` | Dashboard-host |

`yardCanvas.ts` = **tillfällig DEV-placeholder** tills tiles/sprites finns. Får inte kallas “färdig grafik”.

---

## 14. Leveransprocess för assets

1. Konstnär ritar i Aseprite (eller liknande) enligt denna bibel  
2. Exportera PNG → rätt mapp under `public/pixelworld/`  
3. Registrera i `src/modules/pixelworld/manifest.ts`  
4. Visuell QA mot stilmål `02-login-premium-target.png`  
5. Först därefter: koppla animationer / data-hotspots  

### 14.1 Definition of Done (en scen)

- [ ] Inga stora runtime-fyrkanter som ersätter byggnader  
- [ ] Tileset + minst verkstad, kontor, van, 1 karaktär med walk  
- [ ] Rök eller vatten-loop  
- [ ] Nearest-neighbor, integer scale  
- [ ] Reduced motion OK  
- [ ] Ser ut som stilmål i känsla (inte nödvändigtvis pixel-perfekt kopia)

---

## 15. Asset-checklist (v1 login-gård)

**Tiles:** grass, gravel, water (+ frames), forest, stone_wall  
**Buildings:** workshop, office  
**Vehicles:** van_white, excavator (valfri v1)  
**Characters:** carpenter (idle+walk+carry)  
**FX:** smoke, birds, leaves  
**World UI:** health_bubble, focus_sign  

---

## 16. Relaterade dokument

- SRS kap 2 (designbibel) — produkt/UI  
- SRS kap 2.8–2.10 — animation, dygn, årstid  
- SRS kap 5.2 — första mötet / login  
- `public/pixelworld/README.md` — mappkontrakt  
- `.cursor/rules/wicked-art-bible.mdc` — agentregler  

---

## 17. Ändringslogg

| Version | Datum | Ändring |
|---------|-------|---------|
| 0.1 | 2026-07-28 | Första Art Bible: pipeline, storlekar, palett, förbjud procedur-Paint, stilmål från premium-login |
| 0.2 | 2026-07-29 | Premium-default = stilla pixelmålning (login/dashboard); säsong/dygn som stillbildspaket; Pixi-loopar ej krav v1 |
