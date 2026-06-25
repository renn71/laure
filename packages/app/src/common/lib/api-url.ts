const DEFAULT_LOCAL = 'http://localhost:3001';

/** Base URL sin barra final. */
export function getApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  const base = fromEnv?.length ? fromEnv : DEFAULT_LOCAL;
  return base.endsWith('/') ? base.slice(0, -1) : base;
}
