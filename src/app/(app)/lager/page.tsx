"use client";

import { useState, type FormEvent } from "react";
import {
  Field,
  PrimaryButton,
  TextInput,
} from "@/components/ui/FormField";
import { Money } from "@/components/ui/Money";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/data/store";

export default function InventoryPage() {
  const { data, addInventoryItem, updateOrganization } = useAppStore();
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [error, setError] = useState("");

  const items = (data.inventoryItems ?? []).filter((i) => !i.archivedAt);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = Number(qty.replace(",", "."));
    if (!name.trim() || Number.isNaN(q)) {
      setError("Ange artikel och antal.");
      return;
    }
    addInventoryItem({ name: name.trim(), quantity: q, unit: "st" });
    if (!data.organization.hasWarehouse) {
      updateOrganization({ hasWarehouse: true });
    }
    setName("");
    setQty("1");
    setError("");
  }

  return (
    <div>
      <PageHeader
        title="Lager"
        description="Artiklar i ekonomin. Större lagerbyggnad syns i pixelvärlden — inte enskilda prylar."
      />

      <label className="mb-6 flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={Boolean(data.organization.hasWarehouse)}
          onChange={(e) =>
            updateOrganization({ hasWarehouse: e.target.checked })
          }
        />
        Visa lagerbyggnad i pixelvärlden
      </label>

      <form
        onSubmit={onSubmit}
        className="mb-8 space-y-3 rounded-[var(--radius)] border border-border bg-surface p-5"
      >
        <h2 className="display text-xl font-semibold">Ny artikel</h2>
        <Field label="Namn">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Antal">
          <TextInput
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            inputMode="decimal"
          />
        </Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <PrimaryButton type="submit">Spara artikel</PrimaryButton>
      </form>

      <ul className="divide-y divide-border rounded-[var(--radius)] border border-border bg-surface">
        {items.length === 0 ? (
          <li className="px-4 py-6 text-sm text-ink-muted">Inga artiklar ännu.</li>
        ) : (
          items.map((i) => (
            <li key={i.id} className="flex justify-between px-4 py-3">
              <div>
                <p className="font-medium text-ink">{i.name}</p>
                <p className="text-sm text-ink-muted">
                  {i.quantity} {i.unit ?? "st"}
                </p>
              </div>
              {i.unitPrice != null ? <Money amount={i.unitPrice} /> : null}
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
