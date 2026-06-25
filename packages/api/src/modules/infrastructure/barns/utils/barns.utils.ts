export function penCode(barnId: string, row: number, col: number): string {
  return `PEN-${barnId.slice(1, 7).toUpperCase()}-R${String(row).padStart(2, "0")}C${String(col).padStart(2, "0")}`;
}
