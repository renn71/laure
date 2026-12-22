import { cn } from "@/lib/utils";

/** Paleta de marca Piara — usar estos valores en cualquier superficie que muestre el logo. */
export const BRAND = {
  navy: "#12264F",
  coral: "#F0583A",
  coralLight: "#FF7354",
} as const;

/** `auto` sigue el modo claro/oscuro del panel; `dark` = tinta azul (fondo claro); `light` = tinta blanca (fondo oscuro). */
type Tone = "auto" | "dark" | "light";

const INK: Record<Tone, string> = { auto: "text-[#12264F] dark:text-white", dark: "text-[#12264F]", light: "text-white" };
const THREAD: Record<Tone, string> = { auto: "fill-[#F0583A] dark:fill-[#FF7354]", dark: "fill-[#F0583A]", light: "fill-[#FF7354]" };

/** P tejida: hilos verticales (azul) y hilos que dan la vuelta (coral). La chica lleva menos hilos para que no se junten. */
const FULL = {
  viewBox: "66 16 366 480",
  stem: "M96 24H118V39H96ZM96 79H118V101H96ZM96 141H118V231H96ZM96 271H118V293H96ZM96 333H118V488H96ZM127 24H149V70H127ZM127 110H149V132H127ZM127 172H149V200H127ZM127 240H149V262H127ZM127 302H149V488H127ZM158 24H180V39H158ZM158 79H180V101H158ZM158 141H180V231H158ZM158 271H180V293H158ZM158 333H180V488H158ZM189 24H211V70H189ZM189 110H211V132H189ZM189 172H211V200H189ZM189 240H211V262H189ZM189 302H211V488H189Z",
  bowl: "M74 48H118V70H74ZM158 48H180V70H158ZM74 79H87V101H74ZM127 79H149V101H127ZM74 110H118V132H74ZM158 110H180V132H158ZM74 141H87V163H74ZM127 141H149V163H127ZM74 302H118V324H74ZM158 302H180V324H158ZM74 271H87V293H74ZM127 271H149V293H127ZM74 240H118V262H74ZM158 240H180V262H158ZM74 209H87V231H74ZM127 209H149V231H127ZM220 48H286A138 138 0 0 1 286 324H220V302H286A116 116 0 0 0 286 70H220ZM189 79H286A107 107 0 0 1 286 293H189V271H286A85 85 0 0 0 286 101H189ZM220 110H286A76 76 0 0 1 286 262H220V240H286A54 54 0 0 0 286 132H220ZM189 141H286A45 45 0 0 1 286 231H189V209H286A23 23 0 0 0 286 163H189Z",
};
const SMALL = {
  viewBox: "66 16 362 480",
  stem: "M92 110H144V270H92ZM92 358H144V488H92ZM162 24H214V92H162ZM162 288H214V488H162Z",
  bowl: "M74 40H144V92H74ZM74 288H144V340H74ZM232 40H270A150 150 0 0 1 270 340H232V288H270A98 98 0 0 0 270 92H232ZM162 110H270A80 80 0 0 1 270 270H162V218H270A28 28 0 0 0 270 162H162Z",
};

/** Isotipo Piara. `size` es el alto en px; por debajo de 36 usa el dibujo simplificado. */
export function LogoMark({
  size = 32,
  tone = "auto",
  className,
  title = "Piara",
}: {
  size?: number;
  tone?: Tone;
  className?: string;
  title?: string;
}) {
  const art = size < 36 ? SMALL : FULL;
  return (
    <svg
      width={Math.round(size * 0.77)}
      height={size}
      viewBox={art.viewBox}
      role="img"
      aria-label={title}
      className={cn("shrink-0", INK[tone], className)}
    >
      <path d={art.stem} fill="currentColor" />
      <path d={art.bowl} className={THREAD[tone]} />
    </svg>
  );
}

/** Logotipo "piara". */
export function Wordmark({ size = 24, tone = "auto", className }: { size?: number; tone?: Tone; className?: string }) {
  return (
    <span className={cn("font-sans font-bold leading-none tracking-[-0.045em]", INK[tone], className)} style={{ fontSize: size }}>
      piara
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
