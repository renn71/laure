"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/** Sin sesión: manda al login (en un efecto, no durante el render) y vuelve a esta página después. */
export function LoginRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    router.replace(`/?open=login&redirect=${encodeURIComponent(pathname || "/dashboard")}`);
  }, [router, pathname]);
  return null;
}
