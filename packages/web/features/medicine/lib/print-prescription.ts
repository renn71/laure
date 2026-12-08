import type { FarmProfile } from "@/features/compliance/lib/api";
import type { TreatmentPlan } from "./api";

const day = (iso: string) => new Date(iso).toLocaleDateString("es-BO");

/** Abre la receta en una ventana aparte para imprimirla. Se arma con textContent: nada se interpreta como HTML. */
export function printPrescription(plan: TreatmentPlan, farm: FarmProfile | undefined) {
  const win = window.open("", "_blank", "width=720,height=900");
  if (!win) return false;
  const doc = win.document;
  doc.title = "Receta veterinaria";
  doc.body.style.cssText = "font-family:system-ui,sans-serif;margin:32px;line-height:1.5;color:#111";
  const add = (tag: string, text: string, style = "") => {
    const el = doc.createElement(tag);
    el.textContent = text;
    el.style.cssText = style;
    doc.body.appendChild(el);
  };

  add("h2", "Receta veterinaria", "margin:0");
  if (farm) {
    add("p", [farm.name, farm.city, farm.department].filter(Boolean).join(" · "), "margin:0");
    if (farm.senasagCode) add("p", `Registro SENASAG: ${farm.senasagCode}`, "margin:0");
  }
  add("hr", "");
  const rows: [string, string | null | undefined][] = [
    ["Fecha", day(plan.createdAt)],
    ["Paciente", plan.animal ? `Cerdo arete ${plan.animal.earTag}` : plan.batch ? `Lote ${plan.batch.code} (${plan.batch.currentQuantity} cabezas)` : null],
    ["Diagnóstico", plan.diagnosis],
    ["Producto", plan.item.name],
    ["Dosis por aplicación", `${plan.dose} ${plan.item.unit}${plan.batch ? " (total para el lote)" : ""}`],
    ["Aplicaciones", `${plan.applications}, cada ${plan.intervalDays} día(s), desde el ${day(plan.startDate)}`],
    ["Retiro antes de faena", plan.item.withdrawalDays ? `${plan.item.withdrawalDays} días desde la última aplicación` : "Sin dato registrado"],
    ["Indicaciones", plan.notes],
  ];
  for (const [label, value] of rows) if (value) add("p", `${label}: ${value}`);
  add("p", "_______________________________", "margin-top:72px;margin-bottom:0");
  add("p", plan.prescribedBy || farm?.vetName || "Médico veterinario", "margin:0");
  if (farm?.vetAccreditation) add("p", `Acreditación: ${farm.vetAccreditation}`, "margin:0");
  win.focus();
  win.print();
  return true;
}
