"use client";

import { useEffect } from "react";

/** Guarda el alto real de la pantalla en la variable CSS --alto (ver globals.css). */
export function AltoPantalla() {
  useEffect(() => {
    const medir = () => document.documentElement.style.setProperty("--alto", `${window.innerHeight}px`);
    medir();
    window.addEventListener("resize", medir);
    window.addEventListener("orientationchange", medir);
    return () => {
      window.removeEventListener("resize", medir);
      window.removeEventListener("orientationchange", medir);
    };
  }, []);
  return null;
}
