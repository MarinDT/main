"use client";

import { useEffect } from "react";

// Guarda el alto real de la pantalla en la variable CSS --alto (ver globals.css)
// y arregla un error del iPhone con la app instalada: la primera vez que se
// abre el teclado, la pantalla se achica ~59 px y no vuelve hasta cerrar la app.
// Queda una franja negra abajo y la barra flotando. Al cerrarse el teclado, si
// el alto quedó más chico que el máximo visto, se esconde y se vuelve a mostrar
// el <body> en el mismo instante: eso obliga al iPhone a medir de nuevo.

function esAppInstalada() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function AltoPantalla() {
  useEffect(() => {
    let maximo = window.innerHeight;
    const medir = () => {
      maximo = Math.max(maximo, window.innerHeight);
      document.documentElement.style.setProperty("--alto", `${window.innerHeight}px`);
    };
    const alGirar = () => {
      maximo = 0;
      setTimeout(medir, 300);
    };

    const curar = () => {
      if (!esAppInstalada() || window.innerHeight >= maximo - 4) return;
      const y = window.scrollY;
      const b = document.body;
      b.style.display = "none";
      void b.offsetHeight; // fuerza al navegador a recalcular ya
      b.style.display = "";
      window.scrollTo(0, y);
      medir();
    };
    let espera: ReturnType<typeof setTimeout> | undefined;
    const alSoltarCampo = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      clearTimeout(espera);
      // Si el foco pasa a otro campo, el teclado sigue abierto: no hay que curar.
      espera = setTimeout(() => {
        const activo = document.activeElement?.tagName ?? "";
        if (!/^(INPUT|TEXTAREA|SELECT)$/.test(activo)) curar();
      }, 160);
    };
    const alVolver = () => {
      if (document.visibilityState === "visible") setTimeout(curar, 160);
    };

    medir();
    window.addEventListener("resize", medir);
    window.addEventListener("orientationchange", alGirar);
    document.addEventListener("focusout", alSoltarCampo);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearTimeout(espera);
      window.removeEventListener("resize", medir);
      window.removeEventListener("orientationchange", alGirar);
      document.removeEventListener("focusout", alSoltarCampo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);
  return null;
}
