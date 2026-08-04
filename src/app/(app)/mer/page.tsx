"use client";

import Link from "next/link";
import { HdhPromo } from "@/components/hdh/HdhPromo";
import { PageHeader } from "@/components/ui/PageHeader";

const groups = [
  {
    label: "Pengar",
    links: [
      {
        href: "/overlevnad",
        title: "Överlevnad",
        text: "Plan 30 / 60 / 90 dagar",
      },
      {
        href: "/bank",
        title: "Bank",
        text: "Importera CSV, kostnader och råd",
      },
      {
        href: "/moms",
        title: "Moms & skattekonto",
        text: "Reserv, period och skattekonto",
      },
      {
        href: "/revisor",
        title: "Till revisorn",
        text: "Periodunderlag, CSV och PDF",
      },
      {
        href: "/kassaflode",
        title: "Kassaflöde",
        text: "Prognos 30–120 dagar",
      },
      {
        href: "/simulering",
        title: "Simulering",
        text: "Har jag råd? (sparar inte)",
      },
    ],
  },
  {
    label: "Jobb",
    links: [
      {
        href: "/kunder",
        title: "Kunder",
        text: "Kundregister och ursprung",
      },
      {
        href: "/projekt",
        title: "Projekt",
        text: "Status, budget och kundkoppling",
      },
      {
        href: "/offerter",
        title: "Offerter",
        text: "Skapa och följ offerter",
      },
      {
        href: "/byggdagbok",
        title: "Byggdagbok",
        text: "Timmar och veckosammanställning",
      },
    ],
  },
  {
    label: "Företag",
    links: [
      {
        href: "/anstallda",
        title: "Personal",
        text: "Löner, timmar och avgifter",
      },
      {
        href: "/fordon",
        title: "Fordon",
        text: "Firmabilar",
      },
      {
        href: "/lager",
        title: "Lager",
        text: "Artiklar och lager",
      },
      {
        href: "/dokument",
        title: "Dokument",
        text: "Metadata för PDF och bilder",
      },
      {
        href: "/import",
        title: "Importcenter",
        text: "CSV med förhandsgranskning",
      },
      {
        href: "/installningar",
        title: "Inställningar",
        text: "Satser, tema och roller",
      },
    ],
  },
];

export default function MorePage() {
  return (
    <div>
      <PageHeader
        title="Mer"
        description="Övriga moduler — samma gruppering som i sidomenyn."
      />
      <div className="mb-8">
        <HdhPromo variant="banner" />
      </div>
      <div className="space-y-8">
        {groups.map((group) => (
          <section key={group.label}>
            <p className="mb-2 text-[10px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
              {group.label}
            </p>
            <div className="space-y-3">
              {group.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="block rounded-[var(--radius)] border border-border bg-surface px-4 py-4 transition hover:border-gold/35"
                >
                  <p className="font-semibold text-ink">{link.title}</p>
                  <p className="mt-1 text-sm text-ink-muted">{link.text}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
