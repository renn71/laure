"use client";

import { useAccess } from "@/features/access/hooks/use-access";
import { getApiBase } from "@/lib/api";

/** Miniaturas de las fotos de un registro; al tocarlas se abren completas. La cookie de sesión autoriza la imagen. */
export function PhotoThumbs({ farmId, photos }: { farmId: string; photos?: { id: string }[] }) {
  const featureOn = useAccess().isOn("photos");
  if (!featureOn) return null;
  if (!photos?.length) return null;
  return (
    <span className="flex gap-1">
      {photos.map((p) => {
        const src = `${getApiBase()}/farms/${farmId}/photos/${p.id}`;
        return (
          <a key={p.id} href={src} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="Foto del registro" className="size-10 rounded-md border object-cover" loading="lazy" />
          </a>
        );
      })}
    </span>
  );
}
