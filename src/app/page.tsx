"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/data/store";

export default function HomePage() {
  const router = useRouter();
  const { ready, session, data } = useAppStore();

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      router.replace("/login");
      return;
    }
    if (!data.settings.onboardingCompleted) {
      router.replace("/onboarding");
      return;
    }
    router.replace("/dashboard");
  }, [ready, session, data.settings.onboardingCompleted, router]);

  return (
    <div className="flex min-h-screen items-center justify-center text-ink-muted">
      Laddar Wicked…
    </div>
  );
}
