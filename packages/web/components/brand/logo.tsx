import { useId } from "react";

import { cn } from "@/lib/utils";

/** Paleta de marca Laurë — usar estos valores en cualquier superficie que muestre el logo. */
export const BRAND = {
  forest: "#123026",
  forestLight: "#22543F",
  gold: "#E0A63A",
  goldLight: "#FADB8C",
  silver: "#C9D9CE",
  cream: "#F4EBD6",
} as const;

/**
 * Isotipo Laurë: una L dorada (la luz de Laurelin) con una hoja plateada (Telperion) brotando en su ángulo.
 * `tile` dibuja el fondo redondeado (app icon); sin él queda solo el símbolo.
 */
export function LogoMark({
  size = 32,
  tile = true,
  className,
  title = "Laurë",
}: {
  size?: number;
  tile?: boolean;
  className?: string;
  title?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const id = (k: string) => `laure-${k}-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={title}
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id={id("gold")} x1="16" y1="50" x2="46" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#B9761A" />
          <stop offset=".45" stopColor="#E6AC3C" />
          <stop offset="1" stopColor={BRAND.goldLight} />
        </linearGradient>
        <linearGradient id={id("silver")} x1="34" y1="34" x2="52" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#A9C0B1" />
          <stop offset="1" stopColor="#EEF4EF" />
        </linearGradient>
        <linearGradient id={id("bg")} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={BRAND.forestLight} />
          <stop offset="1" stopColor={BRAND.forest} />
        </linearGradient>
      </defs>
      {tile && <rect width="64" height="64" rx="18" fill={`url(#${id("bg")})`} />}
      <g transform="translate(-2.75 0.5)">
        {/* L dorada con brillo superior y pliegue en la esquina */}
        <path
          d="M18 14.5 Q18 12 20.5 12 H25.5 Q28 12 28 14.5 V41 H47.5 Q50 41 50 43.5 V48.5 Q50 51 47.5 51 H20.5 Q18 51 18 48.5 Z"
          fill={`url(#${id("gold")})`}
        />
        <path d="M20.5 13.2 H25.5" stroke="#FFF1C4" strokeWidth="1" strokeLinecap="round" opacity=".7" />
        <path d="M28 41 L18.6 50.4" stroke="#7A4A0C" strokeWidth="1" opacity=".22" />
        {/* Hoja plateada con nervaduras */}
        <path d="M33 35.5 C33.5 24.5 40.5 17.5 51.5 16.5 C51 27.5 44 34.5 33 35.5 Z" fill={`url(#${id("silver")})`} />
        <path
          d="M35 33.5 C39.5 28.5 44.5 23.5 49.5 18.5 M39.5 29 L39 25.6 M43.3 25.2 L43 22.2 M39.5 29 L42.6 29.4 M43.3 25.2 L46.2 25.4"
          stroke="#7E9A88"
          strokeWidth=".85"
          fill="none"
          strokeLinecap="round"
          opacity=".75"
        />
      </g>
    </svg>
  );
}

/**
 * Logotipo "laurë": la diéresis se dibuja aparte en dorado, como la L del isotipo.
 * `tone` controla el color del texto según el fondo.
 */
export function Wordmark({ size = 24, tone = "dark", className }: { size?: number; tone?: "dark" | "light"; className?: string }) {
  return (
    <span
      className={cn("font-brand inline-flex items-baseline font-bold leading-none tracking-[-0.045em]", className)}
      style={{ fontSize: size, color: tone === "light" ? BRAND.cream : BRAND.forest }}
      aria-label="Laurë"
    >
      <span aria-hidden>laur</span>
      <span aria-hidden className="relative">
        e
        <span className="absolute left-1/2 top-[0.1em] flex -translate-x-1/2 gap-[0.08em]">
          <span className="size-[0.14em] rounded-full" style={{ background: BRAND.gold }} />
          <span className="size-[0.14em] rounded-full" style={{ background: BRAND.gold }} />
        </span>
      </span>
    </span>
  );
}

/** Isotipo + logotipo. */
export function Logo({
  size = 32,
  tone = "dark",
  className,
}: {
  size?: number;
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      <Wordmark size={size * 0.74} tone={tone} />
    </span>
  );
}
