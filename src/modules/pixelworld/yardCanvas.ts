/**
 * @deprecated DEV PLACEHOLDER — inte produktionsgrafik.
 * Art Bible: världen ska byggas av handritade tiles/sprites i /public/pixelworld/.
 * Denna fil får bara användas tills PIXEL_ASSETS_READY.
 *
 * Fast värld 480×270. Ersätt med WorldRenderer + assets.
 */

import {
  WORKER_TOOL,
  WORKER_WALK,
  WORKER_WAVE,
  type PixelMap,
} from "./pixelArt";

export const WORLD_W = 480;
export const WORLD_H = 270;

const C = {
  skyDeep: "#3a4a62",
  skyMid: "#6a7a8e",
  skyWarm: "#c48a58",
  skyHorizon: "#e8a860",
  sun: "#ffe08a",
  sunCore: "#fff6c8",
  sunGlow: "#ffb040",
  lakeDeep: "#2a5570",
  lakeMid: "#3d6f8a",
  lakeHi: "#7eb8c8",
  lakeReflect: "#d49558",
  grass1: "#4a7a3e",
  grass2: "#3d6a34",
  grass3: "#5a8a48",
  grassDark: "#2f5230",
  dirt1: "#8a734f",
  dirt2: "#6e5a3c",
  dirt3: "#a0885c",
  woodWall: "#8b6239",
  woodWallHi: "#a87848",
  woodWallShade: "#6a4828",
  woodPlank: "#9a6e42",
  roof: "#3a322c",
  roofHi: "#4a423a",
  roofTile: "#2a2420",
  bay: "#1e1810",
  bayIn: "#3a2818",
  window: "#ffd090",
  windowDim: "#e0a868",
  windowPane: "#c88848",
  lamp: "#ffe4a0",
  falu: "#9b2d20",
  faluShade: "#7a2018",
  trim: "#f0ebe0",
  pine: "#1f4a32",
  pineHi: "#2d6b45",
  pineDark: "#163828",
  trunk: "#5c4030",
  van: "#f0eee8",
  vanShade: "#d4d0c8",
  vanDark: "#2a2a28",
  vanAccent: "#2a4034",
  outline: "#1a1814",
  signBoard: "#5c4030",
  signText: "#f5f0e6",
  lumber1: "#c4a06a",
  lumber2: "#a88450",
  lumber3: "#8a6a3e",
  smoke: "#c8c4bc",
  bird: "#1a1814",
  pollen: "#ffe6b0",
} as const;

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

/** Stegad “cirkel” — pixel, inte anti-alias. */
function disc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  const rr = r * r;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= rr) px(ctx, cx + x, cy + y, color);
    }
  }
}

function longShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 0.28,
) {
  ctx.fillStyle = `rgba(20,16,10,${alpha})`;
  // skugga åt nedre vänster (sol uppe till höger)
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - h * 0.9, y + h + h * 0.55);
  ctx.lineTo(x - h * 0.9, y + h + h * 0.55);
  ctx.closePath();
  ctx.fill();
}

function drawPixelMap(
  ctx: CanvasRenderingContext2D,
  map: PixelMap,
  ox: number,
  oy: number,
  flipX = false,
) {
  const colors: Record<string, string> = {
    o: C.outline,
    s: "#e6b89c",
    d: "#c99578",
    c: "#2a3d55",
    b: "#3d6ea8",
    n: "#2d5480",
    p: "#2c3548",
    f: "#1e1a16",
    w: "#c9a06a",
    m: "#a07c4a",
    h: "#e0c08a",
    t: "#6a6a70",
    W: "#f2f0ea",
  };
  const H = map.length;
  const W = Math.max(...map.map((r) => r.length));
  for (let y = 0; y < H; y++) {
    const row = map[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || !colors[ch]) continue;
      const dx = flipX ? W - 1 - x : x;
      px(ctx, ox + dx, oy + y, colors[ch]);
    }
  }
}

function pine(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  h: number,
  sway: number,
) {
  const topX = Math.round(baseX + sway);
  const topY = baseY - h;
  rect(ctx, baseX - 1, baseY - 8, 3, 10, C.trunk);
  // tre lager barr
  for (let layer = 0; layer < 3; layer++) {
    const ly = topY + 8 + layer * (h / 4);
    const half = 6 + layer * 4;
    for (let y = 0; y < 12; y++) {
      const width = Math.floor((y / 11) * half);
      for (let x = -width; x <= width; x++) {
        const col =
          x === -width || x === width
            ? C.pineDark
            : hash(baseX + x, ly + y) > 0.7
              ? C.pineHi
              : C.pine;
        px(ctx, topX + x, ly + y, col);
      }
    }
  }
}

function drawSky(ctx: CanvasRenderingContext2D) {
  const bands = [
    [0, 40, C.skyDeep],
    [40, 70, C.skyMid],
    [70, 100, C.skyWarm],
    [100, 125, C.skyHorizon],
  ] as const;
  for (const [y0, y1, col] of bands) {
    rect(ctx, 0, y0, WORLD_W, y1 - y0, col);
  }
  // mjuka övergångar med 2px dither
  for (let y = 38; y < 42; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      if ((x + y) % 2 === 0) px(ctx, x, y, C.skyMid);
    }
  }
  for (let y = 68; y < 74; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      if ((x + y) % 2 === 0) px(ctx, x, y, C.skyWarm);
    }
  }
}

function drawSun(ctx: CanvasRenderingContext2D, t: number) {
  const cx = 390;
  const cy = 52;
  const pulse = Math.sin(t * 0.8) * 1;
  disc(ctx, cx, cy, 18 + pulse, "rgba(255,176,64,0.25)");
  disc(ctx, cx, cy, 12, C.sunGlow);
  disc(ctx, cx, cy, 8, C.sun);
  disc(ctx, cx, cy, 4, C.sunCore);
}

function drawLake(ctx: CanvasRenderingContext2D, t: number) {
  const y0 = 108;
  const y1 = 148;
  for (let y = y0; y < y1; y++) {
    const u = (y - y0) / (y1 - y0);
    const col = u < 0.35 ? C.lakeReflect : u < 0.65 ? C.lakeMid : C.lakeDeep;
    rect(ctx, 0, y, WORLD_W, 1, col);
  }
  // animerade ripples
  for (let i = 0; i < 8; i++) {
    const yy = y0 + 6 + i * 4;
    for (let x = 0; x < WORLD_W; x++) {
      const wave = Math.sin(t * 2.2 + x * 0.08 + i) > 0.55;
      if (wave && (x + i) % 3 !== 0) {
        px(ctx, x, yy + Math.floor(Math.sin(t + x * 0.05) * 1), C.lakeHi);
      }
    }
  }
}

function drawFarShore(ctx: CanvasRenderingContext2D, t: number) {
  rect(ctx, 0, 100, WORLD_W, 12, C.grassDark);
  // faluröd stuga
  const hx = 350;
  const hy = 88;
  rect(ctx, hx, hy, 28, 18, C.falu);
  rect(ctx, hx, hy, 28, 3, C.faluShade);
  // tak
  for (let i = 0; i < 16; i++) {
    rect(ctx, hx - 2 + i, hy - i, 32 - i * 2, 1, C.roof);
  }
  rect(ctx, hx + 4, hy + 6, 5, 5, C.trim);
  rect(ctx, hx + 5, hy + 7, 3, 3, C.windowDim);
  rect(ctx, hx + 18, hy + 8, 6, 10, C.trim);
  // tallar
  const pines = [40, 70, 100, 140, 180, 220, 280, 320, 400, 440];
  pines.forEach((x, i) => {
    pine(ctx, x, 112, 28 + (i % 3) * 6, Math.sin(t * 1.1 + i) * 1.5);
  });
}

function drawGround(ctx: CanvasRenderingContext2D) {
  for (let y = 148; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const n = hash(x, y);
      let col: string = C.grass1;
      if (y > 210) col = n > 0.55 ? C.grass2 : C.grassDark;
      else if (n > 0.72) col = C.grass3;
      else if (n < 0.18) col = C.grass2;
      px(ctx, x, y, col);
    }
  }
  // grusstig
  for (let y = 168; y < WORLD_H; y++) {
    const t = (y - 168) / (WORLD_H - 168);
    const cx = 220 + t * 80;
    const half = 28 + t * 50;
    for (let x = cx - half; x < cx + half; x++) {
      if (x < 0 || x >= WORLD_W) continue;
      const edge = Math.abs(x - cx) / half;
      if (edge > 0.92) continue;
      const n = hash(x * 3, y * 2);
      const col = n > 0.6 ? C.dirt3 : n > 0.3 ? C.dirt1 : C.dirt2;
      px(ctx, x, y, col);
    }
  }
}

function drawWorkshop(ctx: CanvasRenderingContext2D, t: number) {
  const x = 48;
  const y = 118;
  const w = 168;
  const h = 78;

  longShadow(ctx, x + 8, y + 20, w - 10, h - 20, 0.32);

  // vägg
  rect(ctx, x, y + 18, w, h - 18, C.woodWall);
  // planklinjer
  for (let i = 0; i < w; i += 5) {
    rect(ctx, x + i, y + 18, 1, h - 18, C.woodWallShade);
  }
  // highlight-kant
  rect(ctx, x, y + 18, 2, h - 18, C.woodWallHi);
  rect(ctx, x, y + 18, w, 2, C.woodWallHi);

  // tak (sadeltak, stegad)
  for (let row = 0; row < 22; row++) {
    const tw = w + 16 - row * 2;
    const tx = x - 8 + row;
    const ty = y + 18 - row;
    rect(ctx, tx, ty, tw, 1, row % 3 === 0 ? C.roofTile : C.roof);
  }
  // takfönster
  rect(ctx, x + 50, y - 2, 16, 6, "#5a7a8a");
  rect(ctx, x + 90, y - 6, 16, 6, "#5a7a8a");
  rect(ctx, x + 52, y - 1, 12, 4, C.windowDim);
  rect(ctx, x + 92, y - 5, 12, 4, C.window);

  // port
  rect(ctx, x + 100, y + 36, 58, h - 36, C.bay);
  rect(ctx, x + 104, y + 40, 50, h - 44, C.bayIn);
  // innervaror (hylla)
  rect(ctx, x + 110, y + 50, 20, 3, C.lumber2);
  rect(ctx, x + 110, y + 56, 16, 3, C.lumber1);

  // fönster med glöd
  const flicker = 0.85 + Math.sin(t * 6) * 0.1;
  const win = flicker > 0.9 ? C.window : C.windowDim;
  rect(ctx, x + 16, y + 40, 22, 16, C.outline);
  rect(ctx, x + 18, y + 42, 18, 12, win);
  rect(ctx, x + 26, y + 42, 1, 12, C.windowPane);
  rect(ctx, x + 18, y + 48, 18, 1, C.windowPane);

  rect(ctx, x + 48, y + 40, 22, 16, C.outline);
  rect(ctx, x + 50, y + 42, 18, 12, win);
  rect(ctx, x + 58, y + 42, 1, 12, C.windowPane);
  rect(ctx, x + 50, y + 48, 18, 1, C.windowPane);

  // skylt
  rect(ctx, x + 12, y + 24, 82, 12, C.signBoard);
  rect(ctx, x + 12, y + 24, 82, 1, C.woodWallHi);
  ctx.fillStyle = C.signText;
  ctx.font = "bold 7px monospace";
  ctx.imageSmoothingEnabled = false;
  ctx.fillText("NORDIC BYGG & SNICKERI", x + 16, y + 33);

  // lampa
  const lampA = 0.7 + Math.sin(t * 9) * 0.2 + Math.sin(t * 23) * 0.05;
  disc(ctx, x + 98, y + 28, 3, C.lamp);
  ctx.fillStyle = `rgba(255,220,140,${0.2 * lampA})`;
  ctx.beginPath();
  ctx.arc(x + 98, y + 28, 10, 0, Math.PI * 2);
  ctx.fill();

  // skorstensrök
  for (let i = 0; i < 4; i++) {
    const sy = y - 10 - i * 5 - Math.floor(t * 8 + i) % 6;
    const sx = x + 140 + Math.sin(t + i) * 2;
    disc(ctx, sx, sy, 2 + (i % 2), `rgba(200,196,188,${0.35 - i * 0.06})`);
  }
}

function drawLumber(ctx: CanvasRenderingContext2D) {
  const x = 28;
  const y = 198;
  longShadow(ctx, x, y, 40, 12, 0.25);
  for (let row = 0; row < 5; row++) {
    const col = row % 2 ? C.lumber1 : C.lumber2;
    rect(ctx, x, y - row * 5, 42, 4, col);
    rect(ctx, x, y - row * 5, 42, 1, C.lumber3);
    // ändträ
    rect(ctx, x + 42, y - row * 5, 3, 4, C.lumber3);
  }
  // pall
  rect(ctx, x - 2, y + 4, 48, 3, C.trunk);
}

function drawVan(ctx: CanvasRenderingContext2D) {
  const x = 300;
  const y = 188;
  longShadow(ctx, x + 4, y + 10, 90, 28, 0.3);

  // kaross
  rect(ctx, x, y + 10, 96, 28, C.van);
  rect(ctx, x + 2, y + 12, 92, 8, C.vanShade);
  // hytt
  rect(ctx, x + 58, y, 38, 20, C.van);
  rect(ctx, x + 62, y + 4, 28, 12, "#6a8aaa");
  rect(ctx, x + 64, y + 6, 10, 8, "#8ab0c8");
  // takräcke
  rect(ctx, x + 8, y + 8, 50, 2, C.vanDark);
  rect(ctx, x + 12, y + 4, 2, 6, C.vanDark);
  rect(ctx, x + 50, y + 4, 2, 6, C.vanDark);
  // hjul
  disc(ctx, x + 22, y + 40, 7, C.vanDark);
  disc(ctx, x + 22, y + 40, 3, "#888");
  disc(ctx, x + 78, y + 40, 7, C.vanDark);
  disc(ctx, x + 78, y + 40, 3, "#888");
  // logo
  rect(ctx, x + 10, y + 18, 40, 10, C.vanAccent);
  ctx.fillStyle = C.signText;
  ctx.font = "bold 6px monospace";
  ctx.fillText("NORDIC", x + 14, y + 25);
  // lykta
  rect(ctx, x + 94, y + 18, 3, 4, C.lamp);
}

function drawYardSign(ctx: CanvasRenderingContext2D) {
  const x = 340;
  const y = 232;
  rect(ctx, x, y, 120, 28, C.signBoard);
  rect(ctx, x, y, 120, 1, C.woodWallHi);
  rect(ctx, x + 4, y + 28, 3, 8, C.trunk);
  rect(ctx, x + 112, y + 28, 3, 8, C.trunk);
  ctx.fillStyle = C.signText;
  ctx.font = "bold 7px monospace";
  ctx.fillText("BRA JOBBAT IDAG!", x + 12, y + 12);
  ctx.font = "6px monospace";
  ctx.fillText("MORGONDAGEN BYGGER", x + 10, y + 21);
  ctx.fillText("VI TILLSAMMANS", x + 18, y + 28);
}

function drawFence(ctx: CanvasRenderingContext2D) {
  for (let i = 0; i < 6; i++) {
    const x = 240 + i * 14;
    rect(ctx, x, 160, 2, 14, C.trunk);
  }
  rect(ctx, 240, 164, 72, 2, C.trunk);
}

function drawBirds(
  ctx: CanvasRenderingContext2D,
  t: number,
  birds: { x: number; y: number; speed: number; phase: number }[],
) {
  for (const b of birds) {
    const flap = Math.sin(t * 10 + b.phase) > 0 ? 2 : 0;
    ctx.strokeStyle = C.bird;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(b.x - 5, b.y - flap);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(b.x + 5, b.y - flap);
    ctx.stroke();
  }
}

function drawPollen(
  ctx: CanvasRenderingContext2D,
  motes: { x: number; y: number; a: number }[],
) {
  for (const m of motes) {
    ctx.fillStyle = `rgba(255,230,176,${m.a})`;
    ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
  }
}

export type YardAnimState = {
  t: number;
  birds: { x: number; y: number; speed: number; phase: number }[];
  motes: { x: number; y: number; vy: number; phase: number }[];
  walkers: {
    kind: "plank" | "tool" | "wave";
    x: number;
    y: number;
    dir: number;
    frame: number;
    timer: number;
    x0: number;
    x1: number;
    speed: number;
  }[];
};

export function createYardAnimState(): YardAnimState {
  return {
    t: 0,
    birds: Array.from({ length: 5 }, () => ({
      x: Math.random() * WORLD_W,
      y: 20 + Math.random() * 50,
      speed: 0.4 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
    })),
    motes: Array.from({ length: 24 }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      vy: 0.05 + Math.random() * 0.12,
      phase: Math.random() * Math.PI * 2,
    })),
    walkers: [
      {
        kind: "plank",
        x: 70,
        y: 210,
        dir: 1,
        frame: 0,
        timer: 0,
        x0: 55,
        x1: 175,
        speed: 0.35,
      },
      {
        kind: "wave",
        x: 168,
        y: 188,
        dir: 1,
        frame: 0,
        timer: 0,
        x0: 168,
        x1: 168,
        speed: 0,
      },
      {
        kind: "tool",
        x: 320,
        y: 205,
        dir: -1,
        frame: 0,
        timer: 0,
        x0: 280,
        x1: 390,
        speed: 0.3,
      },
    ],
  };
}

export function tickYard(
  state: YardAnimState,
  dt: number,
  reduced: boolean,
) {
  if (reduced) return;
  state.t += dt * 0.05;

  for (const b of state.birds) {
    b.x += b.speed * dt;
    if (b.x > WORLD_W + 10) {
      b.x = -10;
      b.y = 20 + Math.random() * 50;
    }
  }

  for (const m of state.motes) {
    m.y -= m.vy * dt;
    m.x += Math.sin(state.t * 1.5 + m.phase) * 0.15;
    if (m.y < 0) {
      m.y = WORLD_H;
      m.x = Math.random() * WORLD_W;
    }
  }

  for (const w of state.walkers) {
    w.timer += dt;
    const every = w.kind === "wave" ? 20 : 8;
    if (w.timer > every) {
      w.timer = 0;
      const len =
        w.kind === "wave"
          ? WORKER_WAVE.length
          : w.kind === "tool"
            ? WORKER_TOOL.length
            : WORKER_WALK.length;
      w.frame = (w.frame + 1) % len;
    }
    if (w.speed === 0) continue;
    w.x += w.dir * w.speed * dt;
    if (w.x > w.x1) {
      w.dir = -1;
      w.x = w.x1;
    } else if (w.x < w.x0) {
      w.dir = 1;
      w.x = w.x0;
    }
  }
}

export function drawYard(
  ctx: CanvasRenderingContext2D,
  state: YardAnimState,
  reduced: boolean,
) {
  ctx.imageSmoothingEnabled = false;
  rect(ctx, 0, 0, WORLD_W, WORLD_H, C.skyDeep);

  drawSky(ctx);
  drawSun(ctx, reduced ? 0 : state.t);
  drawFarShore(ctx, reduced ? 0 : state.t);
  drawLake(ctx, reduced ? 0 : state.t);
  drawGround(ctx);
  drawFence(ctx);
  drawWorkshop(ctx, reduced ? 0 : state.t);
  drawLumber(ctx);
  drawVan(ctx);
  drawYardSign(ctx);

  // gubbar (sorterade i y för enkel djupkänsla)
  const sorted = [...state.walkers].sort((a, b) => a.y - b.y);
  for (const w of sorted) {
    const maps =
      w.kind === "wave"
        ? WORKER_WAVE
        : w.kind === "tool"
          ? WORKER_TOOL
          : WORKER_WALK;
    const map = maps[w.frame % maps.length];
    const bob =
      reduced || w.kind === "wave"
        ? w.kind === "wave" && !reduced
          ? Math.sin(state.t * 2) * 1
          : 0
        : Math.sin(state.t * 8 + w.x0) * 1;
    // skugga under fötter
    ctx.fillStyle = "rgba(20,16,10,0.35)";
    ctx.fillRect(Math.round(w.x) - 4, Math.round(w.y) + 12, 12, 3);
    drawPixelMap(
      ctx,
      map,
      Math.round(w.x) - 7,
      Math.round(w.y + bob) - 12,
      w.dir < 0,
    );
  }

  if (!reduced) {
    drawBirds(
      ctx,
      state.t,
      state.birds.map((b) => ({
        ...b,
        y: b.y + Math.sin(state.t * 2.5 + b.phase) * 3,
      })),
    );
    drawPollen(
      ctx,
      state.motes.map((m) => ({
        x: m.x,
        y: m.y,
        a: 0.3 + Math.sin(state.t * 3 + m.phase) * 0.2,
      })),
    );
  }

  // lätt vinjett
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, "rgba(10,12,18,0.28)");
  g.addColorStop(0.35, "rgba(10,12,18,0)");
  g.addColorStop(0.75, "rgba(10,12,18,0)");
  g.addColorStop(1, "rgba(10,12,18,0.4)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
}
