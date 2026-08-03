# Pixelvärld (PixiJS)

**Art Bible:** [docs/art/ART-BIBLE.md](../../../docs/art/ART-BIBLE.md)  
**Assets:** [public/pixelworld/](../../../public/pixelworld/)

## Strategi

| Rätt (v1 premium) | Fel |
|------|-----|
| Stilla yard-bild på login/dashboard (`public/brand/yard/`) | Pixi walk-cycles på kontrollrummet |
| Tilesets/sprites för *senare* lager | CSS-divar / `Graphics.rect` som “byggnad” |
| `WorldRenderer` + `manifest.ts` när PNG finns | “Måla” premium i runtime |

## Moduler

- `LivingYardScene` — login-host (asset-värld eller DEV-placeholder)
- `WorldRenderer` — laddar tiles/sprites
- `manifest.ts` — URL:er + sheet-metadata
- `yardCanvas.ts` — **DEV placeholder only**
- `PixelWorldCanvas` — dashboard (data-driven hotspots)

## Nästa steg för premium-look

1. Leverera PNG enligt Art Bible §15  
2. Sätt `PIXEL_ASSETS_READY = true` när QA mot stilmål är OK  
3. Kartor i `maps/`, walk-cycles, rök/löv  
