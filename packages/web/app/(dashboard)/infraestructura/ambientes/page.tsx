import { redirect } from "next/navigation";

/** Ruta antigua: la infraestructura vive en Configuración. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) if (typeof v === "string") sp.set(k, v);
  const q = sp.toString();
  redirect(`/configuracion/infraestructura/ambientes${q ? `?${q}` : ""}`);
}
