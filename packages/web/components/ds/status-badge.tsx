import * as React from "react";
import { cn } from "@/lib/utils";
import { TONE_CLASS, type Tone } from "./tones";

/** Etiqueta de estado: tono apagado, sin borde. Sustituye a los badges ad-hoc por módulo. */
export function StatusBadge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap",
        TONE_CLASS[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
