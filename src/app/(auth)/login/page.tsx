"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/data/store";

const REMEMBER_KEY = "wicked-remember-email";

function readRememberedEmail(): string {
  try {
    return localStorage.getItem(REMEMBER_KEY) ?? "";
  } catch {
    return "";
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { login, data } = useAppStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const remembered = readRememberedEmail();
    if (remembered) {
      setEmail(remembered);
      setRemember(true);
    }
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const result = login(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    try {
      if (remember) {
        localStorage.setItem(REMEMBER_KEY, email.trim().toLowerCase());
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }
    } catch {
      /* ignore */
    }
    if (!data.settings.onboardingCompleted) {
      router.push("/onboarding");
      return;
    }
    router.push("/dashboard");
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      {/*
        Bakgrund: källfilerna från ChatGPT via Cursor är oftast 1024×576.
        Suddighet = uppskalning till skärmstorlek (särskilt retina), inte glass-menyn.
        Byt till riktig 4K-fil i public/brand/login-scene.jpg när du har den.
      */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/login-scene.jpg?v=9"
        alt=""
        aria-hidden
        width={3840}
        height={2160}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
        style={{
          // Undvik onödig mjukskalning när bilden redan är nära skärmstorlek
          imageRendering: "auto",
        }}
        draggable={false}
      />
      <form
        onSubmit={onSubmit}
        className="relative z-10 w-full max-w-md space-y-5 rounded-2xl border border-white/25 px-6 py-7 text-ink shadow-[0_8px_32px_rgba(0,0,0,0.25)] sm:px-8 [text-shadow:0_1px_2px_rgba(0,0,0,0.65)]"
        style={{
          background: "rgba(18, 22, 20, 0.15)",
          backdropFilter: "blur(8px) saturate(1.2)",
          WebkitBackdropFilter: "blur(8px) saturate(1.2)",
        }}
      >
        <div className="flex items-center gap-3">
          <span className="wicked-mark">W</span>
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">
              Wicked Business
            </p>
            <p className="text-xs text-ink-muted">
              För hantverkare. Av hantverkare.
            </p>
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Logga in</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Välkommen tillbaka. Logga in för att fortsätta bygga ditt företag.
          </p>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm text-ink-muted">E-postadress</span>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="namn@exempel.se"
            required
            className="min-h-12 w-full rounded-xl border border-white/10 bg-black/35 px-3 text-ink outline-none placeholder:text-ink-muted/70 focus:border-gold"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-ink-muted">Lösenord</span>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="min-h-12 w-full rounded-xl border border-white/10 bg-black/35 px-3 pr-12 text-ink outline-none focus:border-gold"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 px-3 text-xs text-ink-muted hover:text-ink"
            >
              {showPassword ? "Dölj" : "Visa"}
            </button>
          </div>
        </label>

        <label className="flex items-center gap-2 text-sm text-ink-muted">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="accent-[var(--gold)]"
          />
          Kom ihåg e-post
        </label>

        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          className="min-h-12 w-full rounded-xl bg-gold text-base font-semibold tracking-wide text-[#141716] uppercase transition hover:brightness-105"
        >
          Logga in
        </button>

        <p className="text-center text-sm leading-relaxed text-ink-muted">
          Första gången? Skriv e-post och lösenord (minst 6 tecken) — datan
          sparas lokalt i din webbläsare.
        </p>
      </form>
    </div>
  );
}
