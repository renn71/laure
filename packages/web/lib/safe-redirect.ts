/**
 * Solo rutas internas: evita que `?redirect=` mande al usuario a otro sitio tras el login
 * (`//evil.com`, `/\evil.com` y esquemas como `javascript:` se descartan).
 */
export function safeRedirect(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (/[\u0000-\u001f]/.test(value)) return null;
  return value;
}
