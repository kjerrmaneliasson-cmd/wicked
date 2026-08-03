"use client";

import { useEffect } from "react";

/** Mörkt Wicked-tema som default (enligt mockups). */
export function ThemeBoot() {
  useEffect(() => {
    const saved = localStorage.getItem("wicked-theme");
    if (saved === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
      if (!saved) localStorage.setItem("wicked-theme", "dark");
    }
  }, []);
  return null;
}
