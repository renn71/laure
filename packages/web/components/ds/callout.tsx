import * as React from "react";
import { cn } from "@/lib/utils";
import { TONE_CLASS, type Tone } from "./tones";

/** Aviso en línea (advertencia, error, información). Reemplaza los banners con colores sueltos. */
export function Callout({
  tone = "warning",
  icon,
  className,
  children,
}: {
  tone?: Tone;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-start gap-2 rounded-lg px-3 py-2.5 text-[13px]", TONE_CLASS[tone], className)}>
      {icon && <span className="mt-0.5 shrink-0 [&_svg]:size-3.5">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
