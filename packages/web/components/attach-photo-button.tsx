"use client";

import { useAccess } from "@/features/access/hooks/use-access";
import { useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { apiFetch, readJson } from "@/lib/api";
import { fileToPhoto } from "@/lib/photo";

type Props = { farmId: string; movementId: string; onUploaded: () => void };

export function AttachPhotoButton({ farmId, movementId, onUploaded }: Props) {
  const featureOn = useAccess().isOn("photos");
  const input = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: async (file: File) =>
      readJson(await apiFetch(`/farms/${farmId}/photos`, { method: "POST", json: { movementId, ...(await fileToPhoto(file)) } })),
    onSuccess: () => {
      toast.success("Foto guardada");
      onUploaded();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!featureOn) return null;
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload.mutate(file);
          e.target.value = "";
        }}
      />
      <Button size="icon" variant="ghost" aria-label="Agregar foto" disabled={upload.isPending} onClick={() => input.current?.click()}>
        <Camera className="size-4" />
      </Button>
    </>
  );
}
