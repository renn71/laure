# Laurë (Greeet): pendientes, norma y referencias (2026-12-08)

Rama de trabajo: `laure` (parte de la foto de `D:\greeet` al 2026-11-06). Commits locales, sin `push`. Las secciones 1 a 3 describen lo que se encontró al revisar; el estado actual es este.

## Estado al 2026-12-08

**Hecho**
- N1 ficha de la granja (código SENASAG, NIT, titular, ubicación, veterinario, categoría) y precarga en la GMA.
- N2, N7, N8 bioseguridad: visitas y vehículos (web y app), limpieza, plagas, mortalidad, sospecha de enfermedad con aviso.
- N3 procedencia y guía de ingreso en compras, con aviso al traer cerdos de otro departamento a Santa Cruz.
- N4, N5, N6 altas y bajas mensuales, libro sanitario y registro de servicios en CSV; retiro también en reproductores.
- Parámetros y metas por granja, fase de crecimiento, vencimientos de insumos.
- P1 Dockerfile, compose de producción, CI, `eas.json` (ver `DEPLOY.md`). P2 migraciones desde cero. P4 recuperar contraseña. P7 límites del plan. P11 importar reproductores desde CSV.

**Almacén y medicina**
- Completo: varios almacenes, kardex, transferencias, conteos, mínimos, valorización, compras al stock; ficha y edición de medicamentos; lotes con cantidad y vencimiento (compra, entrada, descuento del que vence primero, bloqueo de vencidos, baja); tratamiento de animal y de lote; historial y libro sanitario con el envase usado.
- Limitación: los lotes se llevan por granja, no por almacén.
- Falta: registrar entradas, salidas y conteos desde la app (hoy el almacén del teléfono es de consulta), orden de compra antes de recibir, receta del veterinario y tratamientos de varias dosis programadas, sugerencia de reposición.

**Sin probar**
- La imagen de Docker no se construyó (Docker estaba apagado), el CI no corrió (no hay `push`) y no se hizo ninguna compilación EAS.
- El correo de recuperación no se probó contra un servidor SMTP real.
- La pantalla de visitas de la app solo se verificó por tipos; falta probarla en un teléfono.

**Falta**
- Necesita decisión o cuenta externa: pasarela de cobro (P8), almacenamiento de fotos (P9), monitoreo de errores (P3), términos y privacidad (P12), dominio y servidor.
- Desarrollo: curvas de alimentación, cerda primeriza, eventos de lechones en maternidad (hierro, castración), cuarentena de lotes comprados, elegir qué fases usa cada granja, aviso en protocolos con vacuna de peste porcina clásica en Santa Cruz, token web fuera de `localStorage` y limitador compartido (P10), más pruebas de dinero y permisos (P5), pasar `middleware.ts` a `proxy.ts`.
- Corregir las cifras de `FLUJO_ESTANDAR_BOLIVIA_COMPLETO.md`.

**Para una base que ya existe**: respaldo, y seguir `DEPLOY.md` (marcar la línea base y `migrate deploy`).

## 1. Cumplimiento SENASAG (REGENSA, producción porcina)

| # | Exige la norma | Hoy | Falta |
|---|---|---|---|
| N1 | Registro RUNSA con código único, categoría, ubicación y veterinario acreditado | `Farm` solo tiene nombre, ciudad y país | Código SENASAG, NIT, titular, coordenadas, categoría, veterinario. La GMA no precarga el código de origen |
| N2 | Registro de visitantes y vehículos | No existe en `D:\greeet` | Bitácora de ingresos (existe en `greet`) |
| N3 | Registro de ingreso y egreso de animales | Egresos con GMA; la compra de lechones no guarda GMA ni granja de origen | GMA de entrada, proveedor, cuarentena del lote |
| N4 | Actualización **mensual** de altas y bajas (declaración jurada, Anexo 40) | No existe | Reporte mensual: existencias iniciales, nacimientos, compras, muertes, ventas, finales |
| N5 | Registro de vacunación, tratamiento y tiempo de retiro (todas las categorías) | Retiro solo en lotes | Retiro también en madres y verracos (la venta de descarte no lo controla); libro sanitario exportable |
| N6 | Registro foliado de servicios por inseminación artificial | `CycleService` | Exportable numerado |
| N7 | Plan de vacunación, bioseguridad, control de plagas, manejo de residuos y formato de registro productivo | Solo calendario sanitario | Registro de limpieza/desinfección, control de plagas, disposición de cadáveres |
| N8 | Notificar sospechas de enfermedades de notificación obligatoria | Alerta genérica de enfermedad | Marcar la sospecha y recordar el aviso a SENASAG |
| N9 | Prohibido alimentar con residuos de comida humana | Sin control | Nada que desarrollar; incluirlo en el checklist de bioseguridad |

Categorías: 1 (más de 500 vientres), 2 (100 a 499), 3 (6 a 99), 4 familiar (1 a 5).

Advertencia: el texto de REGENSA leído es una copia en un sitio de terceros y su numeración difiere de la web de SENASAG (que rechaza lecturas automáticas). Confirmar la versión vigente con el veterinario.

Peste porcina clásica: según el informe OMSA (noviembre 2025), la vacunación está prohibida en la zona propuesta de Santa Cruz desde marzo de 2024 y no se permite ingresar animales vivos desde el resto del país. La prensa informa la certificación de zona libre en 2026. El sistema debería guardar el departamento de la granja y avisar en compras de otro departamento y en protocolos con esa vacuna.

La GMA dura 7 días: el sistema ya lo cumple.

## 2. Flujo productivo

El flujo madre → parto → destete → lote → venta es correcto y está completo. Los problemas están en los parámetros.

- [ ] `FLUJO_ESTANDAR_BOLIVIA_COMPLETO.md` no cuadra: engorde de 35–45 a 110–130 kg en 40 días exige 1,6 a 2,4 kg/día; y de 1,5 a 120 kg en 160 días son unos 740 g/día, no 400.
- [ ] Rangos orientativos del sector (conocimiento general, a validar con datos de la granja): precebo 21–70 días (6 a 25–30 kg), crecimiento 70–115 (a 55–60 kg), engorde 115–170 (a 100–120 kg).
- [ ] Parámetros fijos en código (destete 28 d, estancia 35/60/90 d, venta 100 kg, gestación 114 d): hacerlos configurables por granja, con las fases que usa cada una (incluida `GROWING`).
- [ ] Metas por indicador con semáforo (tabla de abajo).
- [ ] Reemplazo: no hay categoría de cerda primeriza (edad al primer servicio, adaptación).
- [ ] Manejo de lechones en maternidad (hierro, castración) como eventos.

### Referencia Agriness 2025 (18ª edición)

| Indicador | Bolivia (41 granjas, 22.703 madres) | Brasil, rango por tamaño |
|---|---|---|
| Destetados/hembra/año | 27,45 | 28,0 – 31,5 |
| Partos/hembra/año | 2,36 | 2,25 – 2,41 |
| Tasa de parición % | 84,1 | 82,8 – 89,7 |
| Nacidos vivos/parto | 12,74 | 13,7 – 14,7 |
| Mortalidad en maternidad % | 8,6 | 7,8 – 11,2 |
| Destetados/parto | 11,59 | 12,4 – 13,3 |
| Días destete–cubrición | 7,0 | 5,4 – 8,3 |
| Días no productivos | 16,1 | 11,3 – 22,3 |
| Mortalidad de madres % | 6,9 | 7,6 – 9,2 |
| Edad al primer servicio (días) | 237 | 227 – 238 |

Son granjas que usan Agriness (tecnificadas); una granja pequeña puede estar por debajo. El informe no cubre precebo ni engorde (GDP, conversión).

## 3. Producto SaaS y operación

| # | Falta |
|---|---|
| P1 | Despliegue: no hay Dockerfile, CI ni `eas.json` |
| P2 | Migraciones que funcionen en una base vacía (hoy `migrate deploy` falla) |
| P3 | Respaldos automáticos y monitoreo de errores |
| P4 | Recuperar contraseña y envío de correo |
| P5 | Pruebas: un solo archivo de test; nada cubre dinero ni permisos |
| P6 | Probar la app en un teléfono (sin conexión, push) |
| P7 | Límites del plan (usuarios, animales, galpones): se informan pero no se aplican |
| P8 | Cobro de suscripciones: manual |
| P9 | Fotos en observaciones y tratamientos |
| P10 | Seguridad pendiente: token web en `localStorage`; limitador en memoria |
| P11 | Importar datos desde Excel al dar de alta una granja |
| P12 | Términos de uso y política de privacidad |

## 4. Preguntas para el dueño o el veterinario

1. ¿Departamento y número de madres de las primeras granjas cliente?
2. ¿Fases y pesos reales que usan?
3. ¿Tienen el Anexo 40 y el formato de registro productivo que pide la oficina local?
4. ¿Régimen tributario: general (IVA) o RAU? La contabilidad actual asume IVA.
5. ¿Pesan alimento por jaula o solo por bolsa?

## Fuentes

- REGENSA, copia consultada: https://ampeid.org/static/e37ce1728420216c7fee95b629723a88/bol210867..pdf
- SENASAG, capítulo porcino (no se pudo leer): https://www.senasag.gob.bo/index.php/tramites-y-servicios/convocatorias/regensa-en-linea/471-capitulo-3-8-requisitos-especificos-para-el-registro-de-establecimientos-de-produccion-porcina
- OMSA, grupo ad hoc PPC: https://www.woah.org/app/uploads/2026/03/es-report-ahg-csf--public.pdf
- La Razón, zona libre: https://larazon.bo/economia-y-empresa/2026/06/12/certifican-a-santa-cruz-como-zona-libre-de-peste-porcina/
- Agriness, informe anual: https://storage.googleapis.com/agriness-comunicacao-production/Relatorio_melhores_da_suinocultura_18ed_PT.pdf
- RAU: https://yo-facturo.com/blog/rau-regimen-agropecuario-bolivia/
