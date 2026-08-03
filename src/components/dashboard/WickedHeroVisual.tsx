"use client";

import Link from "next/link";

type Props = {
  companyName?: string;
  imageSrc?: string;
  className?: string;
};

type Hotspot = {
  href: string;
  name: string;
  destination: string;
  /** Procent av bilden (0–100), kalibrerat mot front.png */
  left: number;
  top: number;
  width: number;
  height: number;
};

/**
 * Klickzoner mot public/brand/yard/front.png (1536×1024).
 * Byggnader först, bil/personal sist (ovanpå).
 */
const HOTSPOTS: Hotspot[] = [
  {
    href: "/projekt",
    name: "Verkstad",
    destination: "Projekt",
    left: 10,
    top: 20,
    width: 26,
    height: 44,
  },
  {
    href: "/kunder",
    name: "Kontor",
    destination: "Kunder",
    left: 40,
    top: 30,
    width: 15,
    height: 30,
  },
  {
    href: "/lager",
    name: "Bygghandel",
    destination: "Lager",
    left: 58,
    top: 24,
    width: 32,
    height: 42,
  },
  {
    href: "/fordon",
    name: "Firmabil",
    destination: "Fordon",
    left: 16,
    top: 68,
    width: 20,
    height: 13,
  },
  {
    href: "/anstallda",
    name: "Personal",
    destination: "Personal",
    left: 43,
    top: 62,
    width: 5,
    height: 16,
  },
  {
    href: "/anstallda",
    name: "Personal",
    destination: "Personal",
    left: 51,
    top: 62,
    width: 5,
    height: 16,
  },
];

/**
 * Stilla 2D-gård framifrån. Bilden styr storleken så klickzoner
 * ligger i samma koordinatsystem som pixlarna (ingen object-cover-beskärning).
 */
export function WickedHeroVisual({
  companyName,
  imageSrc = "/brand/yard/front.png",
  className = "",
}: Props) {
  return (
    <div
      className={`relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl ${className}`}
      aria-label={
        companyName
          ? `Pixelvärld för ${companyName}. Klicka på bil, personal eller byggnad för att navigera.`
          : "Pixelgård. Klicka på bil, personal eller byggnad för att navigera."
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${imageSrc}?v=4`}
        alt=""
        width={1536}
        height={1024}
        className="pointer-events-none block h-auto max-h-[min(640px,calc(100dvh-11rem))] w-auto max-w-full select-none"
        draggable={false}
      />

      {HOTSPOTS.map((zone, index) => {
        const label = `Öppna ${zone.destination}`;
        return (
          <Link
            key={`${zone.href}-${zone.name}-${zone.left}-${index}`}
            href={zone.href}
            aria-label={`${zone.name}: ${label}`}
            className="group absolute z-10 cursor-pointer rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            style={{
              left: `${zone.left}%`,
              top: `${zone.top}%`,
              width: `${zone.width}%`,
              height: `${zone.height}%`,
            }}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-sm border-2 border-transparent transition group-hover:border-gold group-hover:bg-gold/20 group-focus-visible:border-gold group-focus-visible:bg-gold/20"
            />
            <span
              role="tooltip"
              className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-20 w-max max-w-[10rem] -translate-x-1/2 rounded-lg border border-gold/40 bg-black/90 px-2.5 py-1.5 text-center opacity-0 shadow-lg backdrop-blur-sm transition duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              <span className="block text-[10px] font-medium uppercase tracking-wide text-ink-muted">
                {zone.name}
              </span>
              <span className="block text-sm font-semibold text-ink">
                {label}
              </span>
            </span>
          </Link>
        );
      })}

      <p className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-black/70 px-3 py-1.5 text-sm font-medium text-ink shadow-sm backdrop-blur-sm sm:bottom-4 sm:left-4 sm:text-base">
        Hovra och klicka för att navigera
      </p>
    </div>
  );
}
