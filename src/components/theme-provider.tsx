"use client";

import { useEffect } from "react";

import { refreshTheme } from "./theme-state";

/**
 * Le script du <head> a déjà appliqué le thème. On le réapplique ici car React
 * efface les attributs de <html> s'il reconstruit la page après une erreur
 * d'hydratation.
 */
export function ThemeProvider() {
  useEffect(() => {
    refreshTheme();
  }, []);

  return null;
}
