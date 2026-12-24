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
/** Poste del isotipo: azul de marca sobre claro, blanco sobre oscuro. */
const STEM: Record<Tone, string> = { auto: "fill-[#0066D6] dark:fill-white", dark: "fill-[#0066D6]", light: "fill-white" };
const THREAD: Record<Tone, string> = { auto: "fill-[#F0583A] dark:fill-[#FF7354]", dark: "fill-[#F0583A]", light: "fill-[#FF7354]" };

/** D de dos cintas: el poste (azul) y la vuelta (coral), que pasa por delante arriba y por detrás abajo. La chica lleva cortes más anchos. */
const FULL = {
  viewBox: "22 10 195 236",
  stem: "M62 10H100V33H62ZM62 91H100V246H62Z",
  bowl: "M22 43H126A91 91 0 0 1 126 225H110V187H126A53 53 0 0 0 126 81H22ZM22 187H52V225H22Z",
};
const SMALL = {
  viewBox: "18 4 197 246",
  stem: "M60 4H106V27H60ZM60 103H106V250H60Z",
  bowl: "M18 42H126A89 89 0 0 1 126 220H121V174H126A43 43 0 0 0 126 88H18ZM18 174H45V220H18Z",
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
      width={Math.round(size * 0.82)}
      height={size}
      viewBox={art.viewBox}
      role="img"
      aria-label={title}
      className={cn("shrink-0", className)}
    >
      <path d={art.stem} className={STEM[tone]} />
      <path d={art.bowl} className={THREAD[tone]} />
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
