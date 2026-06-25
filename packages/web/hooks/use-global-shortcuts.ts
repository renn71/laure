"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function useGlobalShortcuts() {
  const router = useRouter();

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      // Solo si no hay input/textarea enfocado
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case "g": e.preventDefault(); router.push("/grades"); break;
          case "a": e.preventDefault(); router.push("/attendance"); break;
          case "n": e.preventDefault(); router.push("/activities"); break;
          case "k": e.preventDefault(); router.push("/calendar"); break;
        }
      }
      // ? para mostrar ayuda (dispara un evento custom)
      if (e.key === "?" && !e.ctrlKey && !e.metaKey) {
        window.dispatchEvent(new CustomEvent("show-shortcuts-help"));
      }
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [router]);
}
