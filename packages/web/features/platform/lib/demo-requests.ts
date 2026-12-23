import { apiFetch, readJson as json } from "@/lib/api";
import type { Tone } from "@/components/ds";

export type DemoRequestStatus = "NEW" | "CONTACTED" | "SCHEDULED" | "WON" | "DISCARDED";

export const DEMO_STATUS: Record<DemoRequestStatus, { label: string; tone: Tone }> = {
  NEW: { label: "Nueva", tone: "info" },
  CONTACTED: { label: "Contactada", tone: "warning" },
  SCHEDULED: { label: "Demo agendada", tone: "accent" },
  WON: { label: "Cliente", tone: "success" },
  DISCARDED: { label: "Descartada", tone: "neutral" },
};

export const DEMO_STATUS_ORDER = Object.keys(DEMO_STATUS) as DemoRequestStatus[];

export const HERD_SIZE_LABELS: Record<string, string> = {
  "1-50": "1 a 50 madres",
  "51-200": "51 a 200 madres",
  "201-500": "201 a 500 madres",
  "500+": "Más de 500 madres",
};

export type DemoRequest = {
  id: string;
  name: string;
  email: string;
  phone: string;
  farmName: string;
  city: string | null;
  herdSize: string | null;
  message: string | null;
  status: DemoRequestStatus;
  notes: string | null;
  contactedAt: string | null;
  createdAt: string;
};

export type DemoRequestPayload = {
  name: string;
  email: string;
  phone: string;
  farmName: string;
  city?: string;
  herdSize?: string;
  message?: string;
  website?: string;
};


/** Formulario público de la landing (no requiere sesión). */
export async function submitDemoRequest(body: DemoRequestPayload): Promise<{ ok: true }> {
  return json(await apiFetch("/public/demo-requests", { method: "POST", json: body }));
}

export async function listDemoRequests(): Promise<{ items: DemoRequest[]; counts: Partial<Record<DemoRequestStatus, number>> }> {
  return json(await apiFetch("/admin/demo-requests"));
}

export async function updateDemoRequest(
  id: string,
  body: { status?: DemoRequestStatus; notes?: string | null },
): Promise<DemoRequest> {
  return json(await apiFetch(`/admin/demo-requests/${id}`, { method: "PATCH", json: body }));
}

/** Enlace a WhatsApp con un saludo listo, para contactar al interesado. */
export function whatsappLink(phone: string, name: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 8) digits = `591${digits}`; // celular boliviano sin código de país
  const text = `Hola ${name.split(" ")[0]}, te escribimos de Dehesa por tu solicitud de demo.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
