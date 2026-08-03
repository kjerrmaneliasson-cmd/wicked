/**
 * Asset-manifest för pixelvärlden (Art Bible §2 / §15).
 * Tom/null = saknas → WorldRenderer visar inte den prop:en (ingen Paint-fallback).
 */

export type SpriteSheetMeta = {
  url: string;
  frameW: number;
  frameH: number;
  animations: Record<string, number[]>; // frame indices
};

export const PIXEL_MANIFEST = {
  tiles: {
    grass: "/pixelworld/tiles/grass.png",
    gravel: "/pixelworld/tiles/gravel.png",
    water: "/pixelworld/tiles/water.png",
    forest: "/pixelworld/tiles/forest.png",
    stoneWall: "/pixelworld/tiles/stone_wall.png",
  },
  buildings: {
    workshop: "/pixelworld/buildings/workshop.png",
    office: "/pixelworld/buildings/office.png",
  },
  vehicles: {
    vanWhite: "/pixelworld/vehicles/van_white.png",
    excavator: "/pixelworld/vehicles/excavator.png",
  },
  characters: {
    carpenter: {
      url: "/pixelworld/characters/carpenter.png",
      frameW: 48,
      frameH: 48,
      animations: {
        idle: [0],
        walk: [0, 1, 2, 3],
        carry: [4, 5, 6, 7],
      },
    } satisfies SpriteSheetMeta,
  },
  animations: {
    smoke: "/pixelworld/animations/smoke.png",
    birds: "/pixelworld/animations/birds.png",
    leaves: "/pixelworld/animations/leaves.png",
  },
  worldUi: {
    healthBubble: "/pixelworld/ui/health_bubble.png",
    focusSign: "/pixelworld/ui/focus_sign.png",
  },
  /** Stilmål — används inte som runtime-bakgrund. */
  references: {
    loginPremiumTarget: "/pixelworld/references/login-premium-target.png",
  },
} as const;

/**
 * Sätt till `true` först när v1-PNG:erna finns under public/pixelworld/
 * (annars används DEV-placeholder — inga fetch/404).
 */
export const PIXEL_ASSETS_READY = false;
