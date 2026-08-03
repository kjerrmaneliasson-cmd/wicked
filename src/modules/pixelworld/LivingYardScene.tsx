"use client";

import { useEffect, useRef } from "react";
import { loadWorldTextures } from "./WorldRenderer";
import {
  WORLD_H,
  WORLD_W,
  createYardAnimState,
  drawYard,
  tickYard,
} from "./yardCanvas";

type Props = {
  className?: string;
};

/**
 * Login-värld (SRS 5.2 / Art Bible).
 *
 * Målarkitektur: PixiJS + tilesets/sprites från /public/pixelworld/.
 * DEV-fallback: yardCanvas (primitiv) — ENDAST tills handritade assets finns.
 * Använd aldrig login-bg.png / stilmål-PNG som “världen”.
 */
export function LivingYardScene({ className }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let destroyed = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let app: any = null;
    let onResize: (() => void) | null = null;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    async function boot() {
      const PIXI = await import("pixi.js");
      if (destroyed || !host) return;

      const sw = host.clientWidth || window.innerWidth;
      const sh = host.clientHeight || window.innerHeight;

      const application = new PIXI.Application();
      await application.init({
        width: sw,
        height: sh,
        background: 0x1a2430,
        antialias: false,
        resolution: 1,
        autoDensity: false,
        preference: "webgl",
      });
      if (destroyed) {
        application.destroy(true, { children: true });
        return;
      }
      app = application;
      host.innerHTML = "";
      host.appendChild(application.canvas);
      Object.assign(application.canvas.style, {
        width: "100%",
        height: "100%",
        display: "block",
        imageRendering: "pixelated",
      });

      const loaded = await loadWorldTextures(PIXI);
      if (destroyed) return;

      if (loaded.status.ready && loaded.textures) {
        // —— Riktig 2D-värld (när assets finns) ——
        const world = new PIXI.Container();
        application.stage.addChild(world);

        const ground = new PIXI.TilingSprite({
          texture: loaded.textures.grass,
          width: WORLD_W,
          height: WORLD_H,
        });
        world.addChild(ground);

        const workshop = new PIXI.Sprite(loaded.textures.workshop);
        workshop.x = 40;
        workshop.y = 70;
        world.addChild(workshop);

        const office = new PIXI.Sprite(loaded.textures.office);
        office.x = 220;
        office.y = 90;
        world.addChild(office);

        const van = new PIXI.Sprite(loaded.textures.van);
        van.x = 280;
        van.y = 160;
        world.addChild(van);

        const layout = (nw: number, nh: number) => {
          const scale = Math.max(nw / WORLD_W, nh / WORLD_H);
          world.scale.set(scale);
          world.x = Math.round((nw - WORLD_W * scale) / 2);
          world.y = Math.round((nh - WORLD_H * scale) / 2);
        };
        layout(sw, sh);
        onResize = () => {
          if (!app || !host) return;
          const nw = host.clientWidth;
          const nh = host.clientHeight;
          app.renderer.resize(nw, nh);
          layout(nw, nh);
        };
        window.addEventListener("resize", onResize);
        return;
      }

      // —— DEV PLACEHOLDER tills public/pixelworld/*.png finns ——
      const buffer = document.createElement("canvas");
      buffer.width = WORLD_W;
      buffer.height = WORLD_H;
      const bctx = buffer.getContext("2d")!;
      bctx.imageSmoothingEnabled = false;

      const state = createYardAnimState();
      drawYard(bctx, state, reduced);

      const texture = PIXI.Texture.from(buffer);
      texture.source.scaleMode = "nearest";
      const sprite = new PIXI.Sprite(texture);
      application.stage.addChild(sprite);

      // DEV-etikett i hörnet
      const label = new PIXI.Text({
        text: "DEV ART PLACEHOLDER — väntar på tiles/sprites",
        style: {
          fill: 0xffcc66,
          fontSize: 10,
          fontFamily: "monospace",
        },
      });
      label.x = 8;
      label.y = 8;
      application.stage.addChild(label);

      const layout = (nw: number, nh: number) => {
        const scale = Math.max(nw / WORLD_W, nh / WORLD_H);
        sprite.scale.set(scale);
        sprite.x = Math.round((nw - WORLD_W * scale) / 2);
        sprite.y = Math.round((nh - WORLD_H * scale) / 2);
      };
      layout(sw, sh);

      onResize = () => {
        if (!app || !host) return;
        const nw = host.clientWidth;
        const nh = host.clientHeight;
        app.renderer.resize(nw, nh);
        layout(nw, nh);
      };
      window.addEventListener("resize", onResize);

      if (!reduced) {
        application.ticker.add((ticker) => {
          if (destroyed) return;
          tickYard(state, ticker.deltaTime, false);
          drawYard(bctx, state, false);
          texture.source.update();
        });
      }
    }

    void boot();

    return () => {
      destroyed = true;
      if (onResize) window.removeEventListener("resize", onResize);
      if (app) {
        app.ticker?.stop?.();
        app.destroy(true, { children: true });
      }
      app = null;
      if (host) host.innerHTML = "";
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={className ?? "absolute inset-0"}
      aria-hidden
      style={{ width: "100%", height: "100%", imageRendering: "pixelated" }}
    />
  );
}
