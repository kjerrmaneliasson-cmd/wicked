"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Field,
  PrimaryButton,
  TextInput,
} from "@/components/ui/FormField";
import { DEMO_EMAIL, DEMO_PASSWORD, useAppStore } from "@/data/store";

export default function LoginPage() {
  const router = useRouter();
  const { login, data } = useAppStore();
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const result = login(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (!data.settings.onboardingCompleted) {
      router.push("/onboarding");
      return;
    }
    router.push("/dashboard");
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-4 py-10">
      <div className="mb-8">
        <p className="display text-4xl font-semibold text-ink">Elja</p>
        <p className="mt-1 text-lg text-ink-muted">Ekonomipilot</p>
        <h1 className="display mt-6 text-3xl font-semibold text-ink">
          Se hur företaget mår — utan bokföringskaos
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Logga in för att se fria pengar, fakturor och vad som kommer in och ut
          de närmaste månaderna.
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-[var(--radius)] border border-border bg-surface p-5 shadow-[var(--shadow)]"
      >
        <Field label="E-post" error={error && !email ? error : undefined}>
          <TextInput
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Field label="Lösenord">
          <TextInput
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <PrimaryButton type="submit" className="w-full">
          Logga in
        </PrimaryButton>
        <p className="text-xs leading-relaxed text-ink-muted">
          Demoläge: använd {DEMO_EMAIL} / {DEMO_PASSWORD}. Data sparas lokalt i
          webbläsaren tills du kopplar Supabase.
        </p>
      </form>
    </div>
  );
}
