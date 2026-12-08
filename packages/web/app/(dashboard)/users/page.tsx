import { redirect } from "next/navigation";

/** Ruta antigua: los usuarios se administran en Configuración. */
export default function Page() {
  redirect("/configuracion/usuarios");
}
