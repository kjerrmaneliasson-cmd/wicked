/**
 * Stardew-lik pixelkonst helpers — ritad i fast grid, uppskalad med nearest-neighbor.
 */

export type PixelMap = string[];

/** Palett inspirerad av golden-hour / svensk bygggård (SRS 2.3–2.4). */
export const PALETTE = {
  outline: "#1a1814",
  skin: "#e6b89c",
  skinShade: "#c99578",
  cap: "#2a3d55",
  shirt: "#3d6ea8",
  shirtShade: "#2d5480",
  pants: "#2c3548",
  boot: "#1e1a16",
  wood: "#c9a06a",
  woodShade: "#a07c4a",
  woodHi: "#e0c08a",
  tool: "#6a6a70",
  white: "#f2f0ea",
  vanBlue: "#2a4034",
} as const;

const COLOR_KEY: Record<string, string> = {
  ".": "transparent",
  o: PALETTE.outline,
  s: PALETTE.skin,
  d: PALETTE.skinShade,
  c: PALETTE.cap,
  b: PALETTE.shirt,
  n: PALETTE.shirtShade,
  p: PALETTE.pants,
  f: PALETTE.boot,
  w: PALETTE.wood,
  m: PALETTE.woodShade,
  h: PALETTE.woodHi,
  t: PALETTE.tool,
  W: PALETTE.white,
};

/** Walk-cycle: hantverkare med planka (Stardew-proportioner ~16×24). */
export const WORKER_WALK: PixelMap[] = [
  [
    "..oooooo......",
    ".occcccco.....",
    ".ossdssso.....",
    "..osssso......",
    "..obbbbbo.....",
    ".obnnnnnbo....",
    ".obbbbbbbo....",
    "..obbbbo......",
    "...opppo.hhm..",
    "...opppo.hmmw.",
    "...of.of.mmw..",
    "...of.of.mw...",
    "..............",
  ],
  [
    "..oooooo......",
    ".occcccco.....",
    ".ossdssso.....",
    "..osssso......",
    "..obbbbbo.....",
    ".obnnnnnbo....",
    ".obbbbbbbo....",
    "..obbbbo......",
    "..oppppo.hh...",
    "..op..po.hmw..",
    "..of..fo.mw...",
    "..of..fo.w....",
    "..............",
  ],
  [
    "..oooooo......",
    ".occcccco.....",
    ".ossdssso.....",
    "..osssso......",
    "..obbbbbo.....",
    ".obnnnnnbo....",
    ".obbbbbbbo....",
    "..obbbbo......",
    "...opppo..hh..",
    "...opppo.hmw..",
    "...of.of.mw...",
    "...of.of.w....",
    "..............",
  ],
  [
    "..oooooo......",
    ".occcccco.....",
    ".ossdssso.....",
    "..osssso......",
    "..obbbbbo.....",
    ".obnnnnnbo....",
    ".obbbbbbbo....",
    "..obbbbo......",
    "..oppppo.hh...",
    ".op....po.hmw.",
    ".of....fo.mw..",
    ".of....fo.w...",
    "..............",
  ],
];

/** Idle / vinkar i porten. */
export const WORKER_WAVE: PixelMap[] = [
  [
    "..oooooo......",
    ".occcccco.....",
    ".ossdssso.....",
    "..osssso......",
    "..obbbbbo.oo..",
    ".obnnnnnbsso..",
    ".obbbbbbbo....",
    "..obbbbo......",
    "...opppo......",
    "...opppo......",
    "...of.of......",
    "...of.of......",
    "..............",
  ],
  [
    "..oooooo......",
    ".occcccco.....",
    ".ossdssso.....",
    "..osssso..o...",
    "..obbbbbo.s...",
    ".obnnnnnbo....",
    ".obbbbbbbo....",
    "..obbbbo......",
    "...opppo......",
    "...opppo......",
    "...of.of......",
    "...of.of......",
    "..............",
  ],
];

/** Verktygskille (låda). */
export const WORKER_TOOL: PixelMap[] = [
  [
    "..oooooo......",
    ".occcccco.....",
    ".ossdssso.....",
    "..osssso......",
    "..obbbbbo.....",
    ".obnnnnnbo....",
    ".obbbbttto....",
    "..obbttto.....",
    "...opppo......",
    "...opppo......",
    "...of.of......",
    "...of.of......",
    "..............",
  ],
  [
    "..oooooo......",
    ".occcccco.....",
    ".ossdssso.....",
    "..osssso......",
    "..obbbbbo.....",
    ".obnnnnnbo....",
    ".obbbbttto....",
    "..obbttto.....",
    "..oppppo......",
    "..op..po......",
    "..of..fo......",
    "..of..fo......",
    "..............",
  ],
];

export function pixelMapToCanvas(map: PixelMap, scale = 1): HTMLCanvasElement {
  const h = map.length;
  const w = Math.max(...map.map((r) => r.length));
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = map[y];
    for (let x = 0; x < row.length; x++) {
      const hex = COLOR_KEY[row[x]] ?? "transparent";
      if (hex === "transparent") continue;
      ctx.fillStyle = hex;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas;
}
