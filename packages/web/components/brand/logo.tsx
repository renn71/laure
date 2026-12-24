import { cn } from "@/lib/utils";

/** Paleta de marca Desa — usar estos valores en cualquier superficie que muestre el logo. */
export const BRAND = {
  blue: "#0066D6",
  ink: "#0A1F3D",
  coral: "#F0583A",
  coralLight: "#FF7354",
} as const;

/** `auto` sigue el modo claro/oscuro del panel; `dark` = para fondo claro; `light` = para fondo oscuro. */
type Tone = "auto" | "dark" | "light";

const INK: Record<Tone, string> = { auto: "text-[#0A1F3D] dark:text-white", dark: "text-[#0A1F3D]", light: "text-white" };

/** Una d de un solo trazo que termina en la colita del cerdo, en un solo color. La chica lleva el trazo más grueso. */
const FULL = {
  viewBox: "20 14 196 234",
  ratio: 0.838,
  stroke: 28,
  line: "M202 28V150A84 84 0 0 1 34 150A78 78 0 0 1 112 72A48 48 0 0 1 160 120A36 36 0 0 1 124 156",
  tip: { cx: 122, cy: 154, r: 22 },
};
const SMALL = {
  viewBox: "18 10 200 240",
  ratio: 0.833,
  stroke: 36,
  line: "M200 28V150A82 82 0 0 1 36 150A74 74 0 0 1 110 76A36 36 0 0 1 146 112A30 30 0 0 1 116 142",
  tip: { cx: 116, cy: 144, r: 26 },
};

/** Isotipo Desa. `size` es el alto en px; por debajo de 36 usa el dibujo simplificado. */
export function LogoMark({
  size = 32,
  tone = "auto",
  className,
  title = "Desa",
}: {
  size?: number;
  tone?: Tone;
  className?: string;
  title?: string;
}) {
  const art = size < 36 ? SMALL : FULL;
  return (
    <svg
      width={Math.round(size * art.ratio)}
      height={size}
      viewBox={art.viewBox}
      role="img"
      aria-label={title}
      className={cn("shrink-0", INK[tone], className)}
    >
      <path d={art.line} fill="none" stroke="currentColor" strokeWidth={art.stroke} strokeLinecap="round" />
      <circle {...art.tip} fill="currentColor" />
    </svg>
  );
}

/** Logotipo "desa". */
export function Wordmark({ size = 24, tone = "auto", className }: { size?: number; tone?: Tone; className?: string }) {
  return (
    <span className={cn("font-brand font-bold leading-none tracking-[-0.045em]", INK[tone], className)} style={{ fontSize: size }}>
      desa
    </span>
  );
}

/** Isotipo + logotipo. */
export function Logo({ size = 32, tone = "auto", className }: { size?: number; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} tone={tone} />
      <Wordmark size={size * 0.8} tone={tone} />
    </span>
  );
}
