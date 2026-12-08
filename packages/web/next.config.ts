import type { NextConfig } from "next";

/**
 * Cabeceras de seguridad. No se fija `script-src`: Next inyecta scripts en línea y exigiría nonces por petición;
 * lo que sí se bloquea es el embebido en otros sitios (clickjacking), plugins y envíos de formularios a otros dominios.
 */
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Paquete del monorepo en TS sin compilar (plano de la granja, estados de jaula), compartido con la app.
  transpilePackages: ["@greeet/shared"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
