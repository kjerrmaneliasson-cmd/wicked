/**
 * Asset-baserad Pixi-värld (Art Bible §13).
 * Laddar tiles/sprites från manifest — ritar INTE byggnader med Graphics.rect.
 */

import { PIXEL_ASSETS_READY, PIXEL_MANIFEST } from "./manifest";

export type WorldRendererStatus =
  | { ready: true }
  | { ready: false; reason: "assets_missing"; missing: string[] };

const REQUIRED_URLS = [
  PIXEL_MANIFEST.tiles.grass,
  PIXEL_MANIFEST.buildings.workshop,
  PIXEL_MANIFEST.buildings.office,
  PIXEL_MANIFEST.vehicles.vanWhite,
  PIXEL_MANIFEST.characters.carpenter.url,
] as const;

/**
 * Inga nätverksanrop förrän PIXEL_ASSETS_READY = true
 * (undviker 404-spam medan assets saknas).
 */
export async function probePixelAssets(): Promise<WorldRendererStatus> {
  if (!PIXEL_ASSETS_READY) {
    return {
      ready: false,
      reason: "assets_missing",
      missing: [...REQUIRED_URLS],
    };
  }
  return { ready: true };
}

/**
 * När assets finns: bygg lager ground → buildings → vehicles → actors → vfx.
 * Sätt PIXEL_ASSETS_READY i manifest.ts efter att PNG:erna lagts in.
 */
export async function loadWorldTextures(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  PIXI: any,
) {
  const status = await probePixelAssets();
  if (!status.ready) return { status, textures: null as null };

  const textures = {
    grass: await PIXI.Assets.load(PIXEL_MANIFEST.tiles.grass),
    workshop: await PIXI.Assets.load(PIXEL_MANIFEST.buildings.workshop),
    office: await PIXI.Assets.load(PIXEL_MANIFEST.buildings.office),
    van: await PIXI.Assets.load(PIXEL_MANIFEST.vehicles.vanWhite),
    carpenter: await PIXI.Assets.load(PIXEL_MANIFEST.characters.carpenter.url),
  };

  for (const t of Object.values(textures)) {
    t.source.scaleMode = "nearest";
  }

  return { status, textures };
}
