"use client";

import * as React from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<typeof Button>, "onClick"> & {
  /** Título del diálogo, en forma de pregunta. */
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  /** Acción irreversible o que mueve dinero: botón de confirmación en rojo. */
  destructive?: boolean;
  onConfirm: () => void;
};

/**
 * Botón que pide confirmación antes de ejecutar una acción destructiva o financiera.
 * Mientras `disabled` (p. ej. `mutation.isPending`) no se puede volver a disparar.
 */
export function ConfirmButton({
  title,
  description,
  confirmLabel = "Confirmar",
  destructive = false,
  onConfirm,
  children,
  disabled,
  ...buttonProps
}: Props) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button disabled={disabled} {...buttonProps}>
          {children}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className={cn(destructive && buttonVariants({ variant: "destructive" }))}
            disabled={disabled}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
