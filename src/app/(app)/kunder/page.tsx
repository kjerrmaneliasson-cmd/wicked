"use client";

import { useState, type FormEvent } from "react";
import {
  Field,
  PrimaryButton,
  TextInput,
} from "@/components/ui/FormField";
import { EmptyState } from "@/components/ui/EmptyState";
import { DivideList, ModuleCard, SummaryStrip } from "@/components/ui/ListSurface";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";

export default function CustomersPage() {
  const { data, addCustomer } = useAppStore();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const customers = data.customers.filter((c) => !c.archivedAt);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Ange kundnamn.");
      return;
    }
    addCustomer(name.trim());
    setName("");
    setError("");
    setShowForm(false);
  }

  return (
    <div>
      <PageHeader
        title="Kunder"
        description="Kundregister. Ursprung (manual/import/HDH) visas när det finns."
        action={
          <PrimaryButton type="button" onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Dölj formulär" : "Ny kund"}
          </PrimaryButton>
        }
      />

      {showForm ? (
        <ModuleCard className="mb-6" title="Ny kund">
          <form onSubmit={onSubmit} className="space-y-3">
            <Field label="Kundnamn">
              <TextInput
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </Field>
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <PrimaryButton type="submit">Lägg till kund</PrimaryButton>
          </form>
        </ModuleCard>
      ) : null}

      {customers.length === 0 ? (
        <EmptyState
          title="Inga kunder ännu"
          description="Lägg till första kunden manuellt, eller importera en CSV under Import."
          action={
            <PrimaryButton type="button" onClick={() => setShowForm(true)}>
              Lägg till första kunden
            </PrimaryButton>
          }
        />
      ) : (
        <>
          <SummaryStrip>
            <span>
              <span className="font-semibold text-ink">{customers.length}</span>{" "}
              kunder
            </span>
          </SummaryStrip>
          <DivideList>
            {customers.map((c) => (
              <li key={c.id} className="px-4 py-3">
                <p className="font-medium text-ink">{c.name}</p>
                <p className="text-sm text-ink-muted">
                  {c.origin === "hdh"
                    ? "Synkad från HDH"
                    : c.origin === "import"
                      ? "Importerad"
                      : "Manuell"}
                </p>
              </li>
            ))}
          </DivideList>
        </>
      )}
    </div>
  );
}
