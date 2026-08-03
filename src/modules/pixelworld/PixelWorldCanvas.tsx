"use client";

import { useEffect, useRef } from "react";
import type { PixelHotspot, PixelWorldSnapshot } from "./types";

type Props = {
  snapshot: PixelWorldSnapshot;
  onNavigate?: (hotspot: PixelHotspot) => void;
  className?: string;
};

const FRONT_YARD_SRC = "/brand/yard/front.png?v=1";

type HotspotRect = {
  id: PixelHotspot;
  /** Andelar av canvas (0–1) */
  x: number;
  y: number;
  w: number;
  h: number;
};

/** Klickzoner på 2D-framifrånbilden (ungefärliga regioner). */
function hotspotLayout(snapshot: PixelWorldSnapshot): HotspotRect[] {
  const zones: HotspotRect[] = [];
  if (snapshot.hasWorkshop) {
    zones.push({ id: "workshop", x: 0.04, y: 0.22, w: 0.28, h: 0.48 });
  }
  if (snapshot.hasOffice) {
    zones.push({ id: "office", x: 0.36, y: 0.28, w: 0.22, h: 0.42 });
  }
  if (snapshot.hasWarehouse) {
    zones.push({ id: "warehouse", x: 0.62, y: 0.24, w: 0.32, h: 0.46 });
  }
  zones.push({ id: "vehicles", x: 0.12, y: 0.68, w: 0.55, h: 0.26 });
  zones.push({ id: "employees", x: 0.42, y: 0.58, w: 0.22, h: 0.22 });
  return zones;
}

/**
 * Read-only PixiJS-värld ovanpå stilla 2D-framifrångård.
 * Affärslogik finns inte här (SRS kap 3.7).
 */
export function PixelWorldCanvas({ snapshot, onNavigate, className }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const navRef = useRef(onNavigate);

  useEffect(() => {
    navRef.current = onNavigate;
  }, [onNavigate]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let destroyed = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let app: any = null;
    let onResize: (() => void) | null = null;

    async function boot() {
      const PIXI = await import("pixi.js");
      if (destroyed || !host) return;

      const width = host.clientWidth || 640;
      const height = Math.max(220, Math.round(width * (9 / 21)));

      const application = new PIXI.Application();
      await application.init({
        width,
        height,
        background: 0x1a2430,
        antialias: false,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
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
        imageRendering: "auto",
      });

      const world = new PIXI.Container();
      application.stage.addChild(world);

      let texture: InstanceType<typeof PIXI.Texture>;
      try {
        texture = await PIXI.Assets.load(FRONT_YARD_SRC);
      } catch {
        texture = PIXI.Texture.EMPTY;
      }
      if (destroyed) return;

      const bg = new PIXI.Sprite(texture);
      world.addChild(bg);

      const label = new PIXI.Text({
        text: snapshot.companyName || "Företag",
        style: {
          fill: 0xf0ebe3,
          fontSize: 15,
          fontFamily: "Manrope, system-ui, sans-serif",
          fontWeight: "600",
          dropShadow: {
            color: 0x000000,
            alpha: 0.55,
            blur: 3,
            distance: 1,
          },
        },
      });
      label.x = 16;
      label.y = 12;
      application.stage.addChild(label);

      const vehicles =
        snapshot.vehicleCount + (snapshot.previewExtraVehicles ?? 0);
      const people =
        snapshot.employeeCount + (snapshot.previewExtraEmployees ?? 0);

      const hint = new PIXI.Text({
        text: `${vehicles} bil(ar) · ${people} anställd(a) · klicka för navigering`,
        style: {
          fill: 0xd8ddd6,
          fontSize: 11,
          fontFamily: "Manrope, system-ui, sans-serif",
          dropShadow: {
            color: 0x000000,
            alpha: 0.5,
            blur: 2,
            distance: 1,
          },
        },
      });
      hint.x = 16;
      hint.y = 34;
      application.stage.addChild(hint);

      const hits = new PIXI.Container();
      application.stage.addChild(hits);

      const layout = (nw: number, nh: number) => {
        const tw = Math.max(1, texture.width || 1600);
        const th = Math.max(1, texture.height || 900);
        const scale = Math.max(nw / tw, nh / th);
        bg.scale.set(scale);
        bg.x = Math.round((nw - tw * scale) / 2);
        bg.y = Math.round((nh - th * scale) / 2);

        hits.removeChildren();
        for (const zone of hotspotLayout(snapshot)) {
          const hit = new PIXI.Graphics();
          hit.rect(zone.x * nw, zone.y * nh, zone.w * nw, zone.h * nh);
          hit.fill({ color: 0xffffff, alpha: 0.001 });
          hit.eventMode = "static";
          hit.cursor = "pointer";
          hit.on("pointertap", () => navRef.current?.(zone.id));
          hits.addChild(hit);
        }
      };

      layout(width, height);

      onResize = () => {
        if (!app || !host) return;
        const nw = host.clientWidth || width;
        const nh = Math.max(220, Math.round(nw * (9 / 21)));
        app.renderer.resize(nw, nh);
        layout(nw, nh);
      };
      window.addEventListener("resize", onResize);
    }

    void boot();

    return () => {
      destroyed = true;
      if (onResize) window.removeEventListener("resize", onResize);
      if (app) {
        app.destroy(true, { children: true });
        app = null;
      }
      if (host) host.innerHTML = "";
    };
  }, [snapshot]);

  return (
    <div
      ref={hostRef}
      className={
        className ??
        "overflow-hidden rounded-[var(--radius)] border border-border bg-[#1a2430]"
      }
      style={{ minHeight: 220, aspectRatio: "21 / 9" }}
      role="img"
      aria-label={`Pixelvärld för ${snapshot.companyName}: ${snapshot.vehicleCount} fordon, ${snapshot.employeeCount} anställda`}
    />
  );
}
