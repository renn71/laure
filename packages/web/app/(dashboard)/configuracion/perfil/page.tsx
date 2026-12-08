import { redirect } from "next/navigation";

/** El perfil salió de Configuración: ahora se abre desde el menú del usuario. */
export default function Page() {
  redirect("/perfil");
}
