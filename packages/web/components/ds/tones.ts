/**
 * Tonos de estado del sistema de diseño.
 * Los colores viven como variables CSS en app/globals.css (--*-soft), así que
 * cambiar la paleta ahí repinta todos los módulos.
 */
export type Tone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  success: "bg-success-soft text-success-soft-foreground",
  warning: "bg-warning-soft text-warning-soft-foreground",
  danger: "bg-danger-soft text-danger-soft-foreground",
  info: "bg-info-soft text-info-soft-foreground",
  accent: "bg-accent-soft text-accent-soft-foreground",
};

/** Solo el color del texto, para cifras o iconos que insinúan un estado. */
export const TONE_TEXT: Record<Tone, string> = {
  neutral: "text-muted-foreground",
  success: "text-success-soft-foreground",
  warning: "text-warning-soft-foreground",
  danger: "text-danger-soft-foreground",
  info: "text-info-soft-foreground",
  accent: "text-accent-soft-foreground",
};
