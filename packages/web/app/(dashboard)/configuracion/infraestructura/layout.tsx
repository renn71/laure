import type { PropsWithChildren } from "react";
import { InfraNav } from "./_components/infra-nav";

export default function InfraLayout({ children }: PropsWithChildren) {
  return (
    <div>
      <InfraNav />
      {children}
    </div>
  );
}
