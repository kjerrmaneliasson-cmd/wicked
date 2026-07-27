"use client";

import Link from "next/link";
import { ForecastDisclaimer } from "@/components/ui/ForecastDisclaimer";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";
import { calcFreeMoney } from "@/lib/free-money";

function Stat({
  label,
  amount,
  tone = "default",
  hint,
}: {
  label: string;
  amount: number;
  tone?: "default" | "ok" | "warn" | "danger";
  hint?: string;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-border bg-surface px-4 py-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <div className="mt-2">
        <Money amount={amount} size="lg" tone={tone} />
      </div>
      {hint ? <p className="mt-2 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export default function DashboardPage() {
  const { data } = useAppStore();
  const summary = calcFreeMoney(data);
  const freeTone =
    summary.freeMoney < 0 ? "danger" : summary.freeMoney < 50000 ? "warn" : "ok";

  return (
    <div>
      <PageHeader
        title="Översikt"
        description="Här ser du hur mycket pengar som faktiskt är fria — efter moms, personal och skulder."
      />

      <section className="rounded-[var(--radius)] border border-border bg-surface p-5 shadow-[var(--shadow)] md:p-7">
        <p className="text-sm font-medium text-ink-muted">
          Pengar fria att använda
        </p>
        <div className="mt-2">
          <Money amount={summary.freeMoney} size="xl" tone={freeTone} />
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">
          Det här är bankens saldo minus det du bör lägga undan och det som
          redan är förfallet eller reserverat till skulder.
        </p>
        <div className="mt-5">
          <ForecastDisclaimer />
        </div>
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="På banken nu" amount={summary.bankBalance} />
        <Stat
          label="Pengar kunder är skyldiga dig"
          amount={summary.customerReceivables}
          hint="Inklusive skickade och delbetalda fakturor"
        />
        <Stat
          label="Förfallna kundfakturor"
          amount={summary.overdueCustomerInvoices}
          tone={summary.overdueCustomerInvoices > 0 ? "danger" : "ok"}
        />
        <Stat
          label="Skulder till leverantörer"
          amount={summary.supplierDebtTotal}
          tone={summary.supplierDebtTotal > 0 ? "warn" : "default"}
        />
        <Stat
          label="Moms att lägga undan"
          amount={summary.vatToReserve}
          tone="warn"
        />
        <Stat
          label="Arbetsgivaravgifter & skatt att lägga undan"
          amount={summary.employerAndTaxToReserve}
          tone="warn"
        />
        <Stat
          label="Intjänad semesterlön"
          amount={summary.vacationProvision}
        />
        <Stat
          label="Betalningar kommande 30 dagar"
          amount={summary.paymentsNext30Days}
          tone="warn"
        />
      </section>

      <section className="mt-6">
        <h2 className="display text-2xl font-semibold text-ink">
          Prognos för saldot
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Utifrån förväntade in- och utbetalningar (scenario: Förväntat).
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Stat label="Om 30 dagar" amount={summary.forecast30} />
          <Stat label="Om 60 dagar" amount={summary.forecast60} />
          <Stat label="Om 90 dagar" amount={summary.forecast90} />
        </div>
        <ForecastDisclaimer
          details={[
            "Prognosen summerar kassaflödeshändelser i scenariot Förväntat.",
            "Ändra händelser under Kassaflöde för att se hur läget förändras.",
          ]}
        />
      </section>

      <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/fakturor", label: "Kundfakturor", text: "Se vem som är skyldig dig pengar" },
          { href: "/skulder", label: "Skulder", text: "Planera leverantörsbetalningar" },
          { href: "/kassaflode", label: "Kassaflöde", text: "Tidslinje 30–90 dagar" },
          { href: "/byggdagbok", label: "Byggdagbok", text: "Timmar inför fakturering" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-[var(--radius)] border border-border bg-surface px-4 py-4 transition hover:border-accent/40"
          >
            <p className="font-semibold text-ink">{item.label}</p>
            <p className="mt-1 text-sm text-ink-muted">{item.text}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
