import { format, parseISO, isValid } from "date-fns";
import { es } from "date-fns/locale";

/**
 * Formatea una fecha ISO (yyyy-MM-dd) para mostrar al usuario en formato dd/MM/yyyy.
 * @param dateStr - Fecha en formato ISO o null/undefined
 * @returns Fecha formateada o "—" si no hay valor
 */
export function formatDateDisplay(
  dateStr: string | null | undefined
): string {
  if (!dateStr) return "—";
  const date = parseISO(dateStr);
  if (!isValid(date)) return "—";
  return format(date, "dd/MM/yyyy", { locale: es });
}
