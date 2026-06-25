export interface PeriodWithDates {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

/**
 * Obtiene el período actual según la fecha dada.
 * Un período es "actual" si la fecha está dentro del rango [startDate, endDate].
 */
export function getCurrentPeriod(
  periods: PeriodWithDates[],
  date: Date = new Date()
): PeriodWithDates | null {
  const today = date.toISOString().slice(0, 10);
  return (
    periods.find(
      (b) =>
        today >= b.startDate.slice(0, 10) && today <= b.endDate.slice(0, 10)
    ) ?? null
  );
}
