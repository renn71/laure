/**
 * Registro de errores del servidor: una línea JSON por error y, si se define `ERROR_WEBHOOK_URL`
 * (Slack, Discord o similar), un aviso. No incluye cuerpos de petición, cabeceras ni datos de usuarios.
 */
const SILENCE_MS = 10 * 60_000;
const lastSent = new Map<string, number>();

export function reportError(error: unknown, where: string): void {
  const err = error instanceof Error ? error : new Error(String(error));
  console.error(JSON.stringify({ level: "error", at: new Date().toISOString(), where, message: err.message, stack: err.stack }));

  const url = process.env.ERROR_WEBHOOK_URL;
  if (!url) return;
  // El mismo error repetido avisa una vez cada 10 minutos.
  const key = `${where}|${err.name}`;
  if (Date.now() - (lastSent.get(key) ?? 0) < SILENCE_MS) return;
  if (lastSent.size > 500) lastSent.clear();
  lastSent.set(key, Date.now());
  // Solo el nombre del error: el mensaje puede traer valores de la base y queda en el registro del servidor.
  const text = `Dehesa · error ${err.name} en ${where}. Detalle en el registro del servidor.`;
  void fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, content: text }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined);
}
