# Pixelworld assets

Handritade (eller godkända) PNG-assets för PixiJS.  
Se **[Art Bible](../../docs/art/ART-BIBLE.md)**.

```
tiles/        grass, gravel, water, forest, stone_wall
buildings/    workshop, office, warehouse
vehicles/     van_white, van_blue, excavator
characters/   carpenter, electrician, painter (+ sheets)
animations/   smoke, birds, leaves
ui/           health_bubble, focus_sign
references/   stilmål — ej runtime-krav
```

**Nearest-neighbor only.** Inga JPEG. Namn: `snake_case.png`.

När en fil läggs här: registrera den i `src/modules/pixelworld/manifest.ts`.
