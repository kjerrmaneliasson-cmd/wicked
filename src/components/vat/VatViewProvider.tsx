"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  VAT_VIEW_STORAGE_KEY,
  type VatView,
  vatLabel,
} from "@/lib/vat-view";

type VatViewContextValue = {
  vatView: VatView;
  setVatView: (view: VatView) => void;
  vatLabel: string;
  showInc: boolean;
};

const VatViewContext = createContext<VatViewContextValue | null>(null);

function readStoredVatView(): VatView {
  if (typeof window === "undefined") return "ex";
  try {
    const raw = localStorage.getItem(VAT_VIEW_STORAGE_KEY);
    if (raw === "inc" || raw === "ex") return raw;
  } catch {
    // ignore
  }
  return "ex";
}

export function VatViewProvider({ children }: { children: ReactNode }) {
  const [vatView, setVatViewState] = useState<VatView>(readStoredVatView);

  function setVatView(view: VatView) {
    setVatViewState(view);
    try {
      localStorage.setItem(VAT_VIEW_STORAGE_KEY, view);
    } catch {
      // ignore
    }
  }

  const value = useMemo(
    () => ({
      vatView,
      setVatView,
      vatLabel: vatLabel(vatView),
      showInc: vatView === "inc",
    }),
    [vatView],
  );

  return (
    <VatViewContext.Provider value={value}>{children}</VatViewContext.Provider>
  );
}

export function useVatView() {
  const ctx = useContext(VatViewContext);
  if (!ctx) {
    throw new Error("useVatView måste användas inom VatViewProvider");
  }
  return ctx;
}
