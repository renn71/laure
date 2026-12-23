"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HelpCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { helpTopicForPath } from "../content";

/** "?" de la barra superior: abre la ayuda de la pantalla en la que está la persona. */
export function HelpButton() {
  const pathname = usePathname();
  const topic = pathname.startsWith("/ayuda") ? undefined : helpTopicForPath(pathname);
  const label = topic ? `Ayuda: ${topic.title}` : "Ayuda";
  return (
    <Button asChild variant="ghost" size="icon" className="size-8" title={label}>
      <Link href={topic ? `/ayuda/${topic.key}` : "/ayuda"} aria-label={label}><HelpCircle className="size-4" /></Link>
    </Button>
  );
}
