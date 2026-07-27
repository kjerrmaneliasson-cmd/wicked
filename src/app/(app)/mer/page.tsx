"use client";

import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";

const links = [
  { href: "/moms", title: "Moms", text: "Vad du bör lägga undan" },
  { href: "/anstallda", title: "Personal", text: "Löner och avgifter" },
  { href: "/kassaflode", title: "Kassaflöde", text: "Prognos 30–90 dagar" },
  { href: "/byggdagbok", title: "Byggdagbok", text: "Timmar och veckosammanställning" },
  { href: "/installningar", title: "Inställningar", text: "Satser, saldo och historik" },
];

export default function MorePage() {
  return (
    <div>
      <PageHeader
        title="Mer"
        description="Allt som inte får plats i den nedre menyn."
      />
      <div className="space-y-3">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="block rounded-[var(--radius)] border border-border bg-surface px-4 py-4"
          >
            <p className="font-semibold text-ink">{link.title}</p>
            <p className="mt-1 text-sm text-ink-muted">{link.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
