import type { Tone } from "@/components/ds";

/**
 * Colores SVG a partir de los tonos del sistema de diseño (variables CSS de globals.css),
 * para que el plano también cambie con la paleta y el modo oscuro.
 */
const SOFT: Record<Tone, string> = {
  neutral: "var(--muted)",
  success: "var(--success-soft)",
  warning: "var(--warning-soft)",
  danger: "var(--danger-soft)",
  info: "var(--info-soft)",
  accent: "var(--accent-soft)",
};

const FG: Record<Tone, string> = {
  neutral: "var(--muted-foreground)",
  success: "var(--success-soft-foreground)",
  warning: "var(--warning-soft-foreground)",
  danger: "var(--danger-soft-foreground)",
  info: "var(--info-soft-foreground)",
  accent: "var(--accent-soft-foreground)",
};

const mix = (a: string, b: string, pctOfA: number) => `color-mix(in oklch, ${a} ${pctOfA}%, ${b})`;

/** Relleno de una cara (top = tapa, left/right = laterales más oscuras). */
export function toneFill(tone: Tone, face: "top" | "left" | "right" = "top", strength = 14): string {
  const k = face === "top" ? strength : face === "left" ? strength + 14 : strength + 28;
  return mix(FG[tone], SOFT[tone], k);
}

export const toneStroke = (tone: Tone) => mix(FG[tone], "transparent", 55);
export const toneText = (tone: Tone) => FG[tone];
