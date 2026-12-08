import type { PropsWithChildren } from "react";
import { ConfigShell } from "./_components/config-shell";

export default function ConfiguracionLayout({ children }: PropsWithChildren) {
  return <ConfigShell>{children}</ConfigShell>;
}
