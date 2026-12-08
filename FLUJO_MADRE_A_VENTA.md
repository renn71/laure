# Flujo completo: llegada de la madre → venta

> Revisión del código real (API, web y app) al 2026-10-18. Describe **lo que hoy existe**, quién lo hace (web vs app) y los huecos detectados. Los huecos están al final, priorizados, para decidir qué atacar.

**Convención:** app móvil = operación de campo; web = administración. Roles de la app: `FARM_ADMIN`, `CARETAKER`, `VETERINARIAN`, `SECURITY`, `WAREHOUSE` (`features/auth/lib/role-permissions.ts`).

---

## 0. Vista general

```
 MADRE                              LOTE                                   VENTA
 ─────                              ────                                   ─────
 1 Alta      →  2 Ciclo OPEN                                            
                 3 Servicio (GESTATING, +114d)
                 4 Parto    (LACTATING)
                 5 Destete  (WEANED) ──► 6 Lote (WEANING, sin jaula/con jaula)
                 └─ vuelve a 2 (ciclo N+1)   7 Pesajes / alimento / tratamientos / bajas
                                             8 Transferencia de sección (NURSERY→REARING→FINISHING)
                                             9 División / cierre
                                                 │
                                                 ▼
                          10 Cliente → 11 Pedido (DRAFT→CONFIRMED) → 12 Despacho + GMA
                          → 13 Liquidación (matadero) → 14 Plan de cobro → 15 Cobros → Caja
                                                 └→ 16 Margen por lote (snapshot de costos)
```

Ambientes (`EnvironmentType`): `REPRODUCTION, QUARANTINE, MATERNITY, NURSERY, REARING, FINISHING, OTHER`.
Estados del ciclo: `OPEN → GESTATING → LACTATING → WEANED` (o `FAILED`).
Estados del pedido: `DRAFT → CONFIRMED → PARTIALLY_DISPATCHED → DISPATCHED → SETTLED` (o `CANCELLED`).

---

## 1. Alta de la madre

| | Detalle |
|---|---|
| **App** | Monitor → botón "Nueva madre" (`new-mother-sheet.tsx`). Captura arete, raza, nacimiento, peso, notas. Envía `type: MOTHER`. Permiso `create_mother` (admin, cuidador). |
| **Web** | Animales → "Crear animal" (`create-animal-dialog.tsx`) y editar (`edit-animal-dialog.tsx`). Verracos tienen vista propia (`/animales/verracos`). Además: QR del animal, historial de pesos y de ubicación. |
| **API** | `POST /farms/:id/animals` — valida jaula (de la granja, no en mantenimiento), crea historial de ubicación, marca jaula `occupied`, registra actividad `REGISTERED`. Arete único por granja (409). |

**Qué pasa después:** nada automático. La madre queda sin ciclo. El usuario debe abrir su ficha y pulsar "Iniciar nuevo ciclo".

## 2. Ciclo reproductivo

| Paso | App (`mother-detail`) | Web (`cycles-tab.tsx`) | API (`PATCH /animals/:id/cycles/:cycleId`) |
|---|---|---|---|
| Abrir ciclo | "Iniciar nuevo ciclo" | Botón en pestaña Ciclos | `POST …/cycles` → `OPEN`, `cycleNumber` correlativo. Falla si ya hay uno activo. |
| Servicio | "Registrar servicio": tipo (natural/IA), fecha, verraco, y opcionalmente **traslada a jaula de reproducción** | Formulario del ciclo | Al recibir `serviceDate` en `OPEN` → `GESTATING` y `expectedFarrowDate = +114 d` |
| Parto | "Nacimiento": fecha, hora, vivos, muertos, peso medio | Formulario del ciclo | Al recibir `actualFarrowDate` en `GESTATING` → `LACTATING` |
| Destete | "Destete": fecha, cantidad, peso medio | Formulario del ciclo | Al recibir `weaningDate` en `LACTATING` → `WEANED` |
| Fallo | — (no existe en app) | "Marcar fallido" (solo en OPEN/GESTATING) | `status: FAILED` |

**Alertas automáticas** (`alerts.service.ts`, se calculan al consultar `/alerts`): `PARTO_INMINENTE` (≤5 días o retrasado), `DESTETE_URGENTE` (>28 días de lactancia), `STOCK_LOW`. Se auto-resuelven cuando la condición desaparece. En app se ven en la tarjeta de Home y en la hoja de alertas del Monitor.

## 3. Destete → creación del lote

El destete **no crea lotes**; solo deja el ciclo en `WEANED` con `weanedCount`. Los lechones aparecen como **"destetes pendientes"** (`GET /batches/pending-weanings`, ventana de 45 días, `remainingCount > 0`).

| | Detalle |
|---|---|
| **App** | En Monitor, sección **NURSERY**: banner `PendingWeaningsBanner` → "Nuevo lote" (`new-batch-sheet.tsx`, usa `createWeaningBatch`). Campos: código, ambiente/galpón/jaula, cantidad, peso medio, **clasificación de peso** (HEAVY/MEDIUM/LIGHT). La app **solo** crea lotes por destete. |
| **Web** | Monitor y Lotes: `pending-weanings-banner` + `monitor-new-batch-dialog` (destete) y en Lotes "Crear lote" con origen `WEANING / EXTERNAL / TRANSFER`. |
| **API** | `POST /batches/weaning`. Valida que la cantidad no supere lo pendiente. Si el ciclo estaba en `LACTATING`, lo pasa a `WEANED`. Crea `BatchCycleLink` (trazabilidad lote↔ciclo, un ciclo puede dividirse en varios lotes: pesados/medianos/livianos). Ocupa la jaula si se asigna. |

## 4. Vida del lote (engorde)

Acciones disponibles:

| Acción | App (lote) | Web (Lotes) | API |
|---|---|---|---|
| Peso (promedio + muestra) | ✅ `weight` | ✅ diálogo + pestaña Pesos (con borrar) | `POST /batches/:id/weights` — **también sobrescribe `currentQuantity`** con la muestra |
| Alimento | ✅ | ✅ (pestaña) | `FoodConsumption` por jaula/lote |
| Tratamiento | ✅ | — (desde Medicina) | `BATCH_TREATMENT` descuenta inventario, exige `batchId` |
| Observación | ✅ | ✅ | `Observation` |
| Bajas (mortalidad) | ✅ `baja` (admin/vet) | ✅ | `POST /batches/:id/events` MORTALITY; si llega a 0 → `CLOSED` y libera jaula |
| Mover de jaula / sección | ✅ "Mover lote" → `transfer` | ✅ "Transferir sección" | `POST /batches/:id/transfer`: **cierra el lote origen (`TRANSFERRED`) y crea un lote nuevo** con código `<código>-T` y `sourceBatchId` |
| Dividir | ❌ | ✅ | `POST /batches/:id/split` (nuevo lote hijo) |
| Cerrar (vendido/cerrado) | ❌ | ✅ | `POST /batches/:id/close` |
| Pestañas informativas | resumen/pesos/alimento | actividad, básico, pesos, alimento, observaciones, derivados, **economía** | `GET /batches/:id/economics` |

Infraestructura relacionada: jaulas pasan `occupied/empty` automáticamente según lotes activos; hay mapa de planta en app (`floor-plan`) y web (`map-view`).

## 5. Venta (todo en la web; la app no vende)

### 5.1 Cliente
`/clientes` — alta/edición de clientes (frigoríficos, mataderos, etc.) con NIT, código SENASAG, dueño, contacto. Borrado = desactivar.

### 5.2 Pedido (`/ventas/pedidos`, asistente de 4 pasos)
1. Cliente, destino, **sección (ambiente) de origen**, cabezas.
2. **Referencia de costos** (`cost-reference`: alimento + medicina promedio por lote) y precio por kg → margen estimado.
3. Condiciones de pago: disparador (al despacho / peso matadero / entrega / personalizado) y estructura (única / cuotas).
4. Confirmación → `POST /sales-orders` + `POST …/confirm`.

En `confirm` la API asigna lotes por **FIFO** dentro del ambiente (por antigüedad, filtrando tier/peso mínimo) y crea las líneas del pedido.

### 5.3 Despacho (`/ventas/despachos`)
Para pedidos `CONFIRMED / PARTIALLY_DISPATCHED`: fecha, cabezas, peso promedio de granja, merma %, **guía GMA SENASAG** (prefill desde granja y cliente destino, vigencia 7 días), placa, chofer. La API (`POST …/dispatch`) en una transacción: crea ejecución + GMA + líneas, **descuenta cabezas del lote** (si vende todo → lote `SOLD` y libera jaula; si parcial → baja `currentQuantity`), crea **snapshot de costos** por línea y actualiza el estado del pedido.

### 5.4 Liquidación (`/ventas/liquidaciones`)
Se registra el peso del matadero (bruto, merma, precio oficial) → monto final y diferencia contra el peso de granja. "Confirmar" genera el **plan de cobro** (1 cuota o N cuotas cada 30 días / fechas elegidas) y pasa el pedido a `SETTLED` cuando todas las ejecuciones están liquidadas.

### 5.5 Cobros (`/ventas/cobros`)
Listado de cuentas por cobrar y diálogo para registrar pago (método, referencia, cuota). El pago genera un **movimiento de caja** (`SALE_PAYMENT`, entrada) en la cuenta elegida o la predeterminada. Aparece en Finanzas → Caja / Cobranzas.

### 5.6 Margen
`/reportes` + pestaña Economía del lote + `reports/batch-margin`: ingreso vs. costo (alimento + medicina) por lote vendido.

---

## 6. Huecos y mejoras detectadas

### 🔴 Prioridad alta (errores de lógica o datos que se pierden)

| # | Hallazgo | Dónde | Efecto |
|---|---|---|---|
| A1 | **Pedido pasa a `SETTLED` aunque no se haya despachado todo.** `confirmSettlement` revisa solo las ejecuciones existentes (`every`), no si `dispatchedHeads >= plannedHeadCount`. | `sales.service.ts` `confirmSettlement` | Un despacho parcial liquidado cierra el pedido y ya no se puede despachar el resto. |
| A2 | **Se puede cancelar un pedido ya despachado** (solo bloquea `SETTLED` y `CANCELLED`). Los animales ya salieron del lote y no se revierte nada. | `cancelSalesOrder` | Estados incoherentes. (Además la web **no tiene botón de cancelar**: `cancelSalesOrder` está en `lib/api.ts` pero nadie lo usa.) |
| A3 | **Cobros sin validación:** acepta monto mayor al saldo, cuota que no pertenece a la ejecución, y cobros antes de liquidar. | `recordPayment` | Sobrepagos y caja inflada. |
| A4 | **Modo `ON_DISPATCH`: la cuota se crea con el monto *estimado* y la liquidación posterior no la corrige** (`existingInstallments > 0` salta la generación). | `dispatchSalesOrder` / `confirmSettlement` | El monto cobrable no refleja el peso real del matadero. |
| A5 | **`manualLines` se descarta** al crear/editar pedido y `confirm` reasigna por FIFO. | `createSalesOrder`, `confirmSalesOrder` | El modo de asignación manual no funciona. |
| A6 | **Pesar un lote sobrescribe `currentQuantity`** con la cantidad de la muestra. | `addBatchWeight` | Si el operario pesa una muestra de 10 en un lote de 200, el lote queda con 10 animales. Debería ser campo separado (`sampleSize`). |
| A7 | **Dar de baja o vender una madre no cierra su ciclo activo** ni limpia alertas de parto/destete. | `transitionStatus` | Alertas y ciclos huérfanos. Vender una madre solo cambia el estado: sin registro de ingreso ni caja. |

### 🟠 Prioridad media (flujo incompleto)

| # | Hallazgo | Detalle |
|---|---|---|
| B1 | **La app no tiene nada de ventas.** No hay forma de ver "lotes listos", registrar peso de salida o apoyar el despacho desde el campo. | Solo web. Definir si el despacho/pesaje de salida debe ser móvil. |
| B2 | **Sin alerta "lote listo para venta"** (peso objetivo o días en engorde) ni de tiempos por sección (NURSERY ~4 sem, REARING ~7-8, FINISHING ~8-10 según el flujo estándar). | Hoy solo hay alertas de parto/destete/stock. |
| B3 | **Sin cuarentena/adaptación al ingresar la madre.** El documento de flujo estándar define 14–21 + 7–10 días, pero el alta deja la madre lista para ciclo. | `FLUJO_ESTANDAR_BOLIVIA_COMPLETO.md` §2. |
| B4 | **Parto no registra mortinatos/momificados, ni lechones adoptados, ni muertes en lactancia.** Destete usa solo `weanedCount` ingresado a mano. | Pérdida de trazabilidad nacidos→destetados. |
| B5 | **El ciclo `WEANED` nunca se cierra automáticamente al crear el siguiente**; no hay alerta de "madre sin ciclo/vacía" (días no productivos). | Falta KPI de intervalo destete-servicio. |
| B6 | **La app permite crear lote solo por destete** (no externo/compra), y no puede dividir ni cerrar lote. | Compras de lechones externos solo desde web. |
| B7 | **Cada transferencia crea un lote nuevo con código `-T`.** Tras NURSERY→REARING→FINISHING el código se vuelve `LOTE-T-T`. Costos y pesos históricos viven en lotes distintos; el margen de la venta puede ignorar lo gastado en etapas previas. | Revisar `computeBatchCosts` para que sume la cadena `sourceBatchId`. |
| B8 | **El cálculo de costo solo incluye alimento y medicina.** Los gastos (`Expense.batchId`), compras, mano de obra, costo de la madre y reposición no entran al margen. | Finanzas y ventas no están conectadas en el margen real. |
| B9 | **Permisos de la app:** el cuidador no puede registrar bajas (`discard_animal` solo admin/vet), aunque es quien detecta las muertes. Las acciones de ciclo (servicio/parto/destete) no se validan por rol. | Ajustar `role-permissions.ts`. |
| B10 | **Servicio + traslado no son atómicos:** la app hace `PATCH` del ciclo y luego `move` por separado; si falla el segundo queda en gestación sin traslado. | `handleService`. |
| B11 | **Sin edición/anulación de eventos del ciclo** (corregir fecha de parto o cantidad destetada mal digitada) ni validación de transiciones: `PATCH` acepta cualquier `status`. | `patchCycle`. |
| B12 | **Pedido sin vista de detalle** en web: no se ve líneas, ejecuciones, GMA ni plan de cobro desde un solo lugar; no se imprime la GMA. | `sales-orders-page.tsx` solo lista y enlaza a Despachar. |

### 🟡 Prioridad baja / pulido

- C1 Alertas se generan solo al consultar `/alerts` (sin cron); sin alerta si nadie abre la app. Considerar job + push (ya existe capa de push en tareas).
- C2 `listPendingWeanings` oculta destetes de más de 45 días aunque queden lechones sin lote.
- C3 Cuotas por defecto cada 30 días y montos iguales; sin interés ni mora (`OVERDUE` existe pero no se calcula).
- C4 Verificar que el lote vendido/`SOLD` no pueda recibir pesos ni tratamientos (`addBatchWeight` no valida estado activo).
- C5 El operario no recibe tareas automáticas del flujo (ej. "pesar lote", "destete en 3 días"); la capa de tareas existe pero no se alimenta del ciclo ni de los lotes.
- C6 Sin reporte de productividad de madre (lechones destetados/año, partos/año, mortalidad predestete).

---

## 7. Sugerencia de orden de trabajo

1. **Corregir lógica de ventas** (A1–A5) — afectan dinero y estados.
2. **A6** (peso vs cantidad) y **A7** (cierre de ciclo al dar de baja/vender madre) — afectan integridad de datos.
3. **B7/B8** margen real (cadena de lotes + gastos) — para que el reporte de margen sea confiable.
4. **B2/C1** alerta "lote listo para venta" y alertas por cron/push.
5. **B1/B6/B9** ajustes de app (permisos, lote externo, ventas livianas si se decide).
6. B3–B5, B10–B12 y pulidos.

> Siguiente paso: decidme cuáles de estos entran al sprint y los voy implementando por bloque.

---

## 8. Estado de correcciones (2026-10-18)

| # | Estado | Cambio |
|---|---|---|
| A1 | ✅ | El pedido solo pasa a `SETTLED` si todo lo planificado fue despachado y liquidado. |
| A2 | ✅ | No se cancela un pedido con despachos; botón "Cancelar" en la tabla de pedidos (web). |
| A3 | ✅ | Cobros validan cuota de la venta, saldo y liquidación confirmada. |
| A4 | ✅ | Al confirmar la liquidación se ajustan las cuotas creadas al despachar al monto real. |
| A5 | ✅ | `MANUAL_BATCHES` guarda las líneas, valida suma y las respeta al confirmar (solo API; el asistente web aún no ofrece este modo). |
| A6 | ✅ | El pesaje ya no cambia la cantidad del lote; `quantity` es el tamaño de muestra (opcional). Solo lotes activos. |
| A7 | ✅ | Baja/venta de una madre marca como `FAILED` su ciclo abierto y resuelve sus alertas. No crea ingreso en caja. |
| B2 | ✅ | Nueva alerta `LOTE_LISTO` (engorde, ≥100 kg promedio). **Requiere aplicar migración `20261018120000_add_alert_lote_listo`.** |
| B7/B8 | ✅ | El costo suma la cadena de lotes (transferencias) y los gastos asignados al lote. |
| B9 | ✅ | El cuidador puede registrar bajas en la app. |
| B11 | ✅ | `PATCH` de ciclo valida etapa, orden de fechas, `bornAlive` en parto y `weanedCount` en destete; solo `FAILED` es manual. Crear ciclo exige madre viva. |
| A5 (web) | ✅ | El asistente de pedidos permite elegir lotes y cantidades a mano; el costo de referencia usa esa selección. |
| B1 | ✅ | App: pantalla **Ventas y cobros** (solo administrador, de consulta). El despacho con GMA, la liquidación y el registro de cobros siguen en la web. |
| B3 | ✅ | No se registra servicio mientras la madre esté en una jaula de **cuarentena** (error `MOTHER_IN_QUARANTINE`). |
| B4 | ✅ | Ciclo con momificados, adoptados, cedidos y muertos en lactancia; el destete valida que no supere los lechones disponibles. Formularios en app y web. |
| B5 | ✅ | Alerta `MADRE_VACIA` (≥7 días sin servicio tras destete, fallo o alta; no aplica en cuarentena). |
| B6 | ✅ | App: lote por **compra externa**, **dividir lote** y **cerrar lote** (cierre solo administrador). |
| B10 | ✅ | El servicio y el traslado de jaula van en una sola petición (`penId` en el PATCH del ciclo). |
| B12 | ✅ | Web: botón **Ver** en pedidos con detalle (lotes, despachos, GMA imprimible, liquidación, cuotas y saldo). |
| C1 | ✅ | Programador cada 30 min (todas las granjas): alertas + tareas + push Expo a administradores (alertas altas y lote listo). `AUTOMATION_DISABLED=1` lo apaga. |
| C2 | ✅ | Destetes pendientes: ventana de 45 a 180 días. |
| C3 | ✅ | Cuotas sin pago y vencidas pasan a `OVERDUE` al listar cobros. (Sin intereses ni mora.) |
| C4 | ✅ | Pesar solo lotes activos (hecho en A6). |
| C5 | ✅ | Tareas automáticas: preparar parto (≤3 días), destetar (≥21 días de lactancia), pesar lote (14 días sin pesaje). |
| C6 | ✅ | `GET /stats/mother-productivity` y sección "Productividad de madres" en Reportes (web). |
| B2+ | ✅ | Nueva alerta `LOTE_ESTANCIA` (NURSERY 35 d, REARING 60 d, FINISHING 90 d). |

**Migración pendiente de aplicar:** `20261018120000_add_alert_lote_listo` (3 valores de enum + 4 columnas de ciclo; idempotente).

---

## 9. Funciones tomadas del análisis de sistemas comerciales (PigCHAMP / PigVision / Porcitec)

| Función | Estado | Detalle |
|---|---|---|
| Comparativo entre granjas | ✅ | `GET /stats/benchmark` y tarjeta en Reportes. Solo promedios anónimos de las demás granjas; no se muestra si hay menos de 3 granjas comparables o si la granja tiene menos de 5 partos. Posición (1° = mejor) por indicador. Caché de 1 h. |
| Genética | ✅ | Animal con línea, padre (verraco) y madre; validación de que el padre sea verraco y la madre sea madre. Edición en la web. Reporte **Rendimiento por verraco** (servicios, % parición, vivos/muertos por parto, destetados, crías registradas). |
| Calendario sanitario | ✅ | Protocolos por madres / verracos / lotes con hito (días tras servicio, antes del parto, tras parto, tras destete, edad del lote, cada N días) y producto de almacén opcional. El programador crea la tarea de vacunación hasta 7 días antes y no la repite. Página **Medicina → Calendario sanitario**. Los protocolos los define el veterinario; el sistema no trae calendarios precargados. |
| Trabajo sin internet | ✅ | App: toda escritura del monitor que falla por red se guarda en una cola y se reenvía sola (al abrir, al volver a primer plano y cada minuto); lo ya consultado queda en copia local. Reintentos seguros con `Idempotency-Key` (el servidor ignora un duplicado). Avisos: banner de sin conexión / pendientes y lista de acciones que el servidor rechazó. |

**Límites conocidos del modo sin conexión**
- Solo se ve sin internet lo que se abrió antes con conexión.
- La memoria de duplicados del servidor se pierde al reiniciar la API (cubre el reintento por mala señal, no un reinicio entre medias).
- Si dos personas modifican lo mismo sin conexión, gana la última que sincroniza.
- Las observaciones siguen con su cola propia (anterior).

**Migraciones pendientes de aplicar:** `20261018120000_add_alert_lote_listo` y `20261018130000_add_genetics_health_protocols`.

---

## 10. Verificación (2026-10-18)

| Comprobación | Resultado |
|---|---|
| Compilación `tsc` limpia (sin caché incremental) en API, app y web | ✅ |
| `next build` de la web (43 páginas, incluye `/medicina/calendario`) | ✅ — se corrigieron 3 errores de tipos previos y un `Suspense` faltante en `/ventas/despachos` |
| Migraciones nuevas aplicadas a la base local (`prisma db execute`) | ✅ |
| API en ejecución: estadísticas, protocolos, alertas, `Idempotency-Key` (el 2.º envío devuelve `duplicate`), reglas de ciclo y de ventas (400/409 esperados) | ✅ |
| Automatización completa sobre una base temporal con datos de ejemplo: alertas, tareas de parto/destete/pesaje y vacunación; sin duplicados al repetirla; registro de push | ✅ |
| Lint | ⚠️ web/app tienen errores `react-hooks/set-state-in-effect` que ya existían en todo el código (por ejemplo `users-page`, `tasks.tsx`); no se tocaron |
| App en dispositivo/emulador (modo sin conexión, formularios nuevos) | ❌ No probado: solo compilación |
| Notificaciones push con un teléfono real | ❌ No probado |

**Base local alineada (2026-10-18):** la base `greeet` seguía otra versión del esquema; se alineó con `schema.prisma` (`prisma migrate diff` = sin diferencias) y el historial `_prisma_migrations` se rehízo con las 12 migraciones del repositorio. Antes se hizo un respaldo completo en `backups/` (carpeta ignorada por git; se restaura con `pg_restore`). Se eliminaron 20 tablas ajenas a este esquema (almacenes, planes de salud, curvas de alimentación, inventario por lotes, auditoría, etc.; ~50 filas de prueba), 4 tablas de finanzas con otra forma (`expenses`, `purchases`, `purchase_lines`, `suppliers`; ~9 filas), 2 movimientos de almacén tipo `TRANSFER` y se limpiaron referencias huérfanas en `cash_movements`.

---

## 11. Funciones tomadas de Agriness S4 (2026-10-18)

Se implementó lo que Agriness tiene y a Greeet le faltaba **y** conviene a una granja de este tamaño. Quedaron fuera a propósito: venta/transferencia entre granjas, vista para cooperativas o integradores y árbol de diagnóstico.

| Función | Estado | Detalle |
|---|---|---|
| Madres nodrizas | ✅ | `POST …/cycles/:cycleId/foster`: pasa lechones de una camada a otra madre en lactancia; actualiza cedidos/adoptados de ambos ciclos y deja el historial (`FosterTransfer`). Web (pestaña Ciclos) y app («Pasar lechones a una nodriza»). Los campos manuales de adoptados/cedidos se quitaron de los formularios. |
| Tipos de pérdida reproductiva | ✅ | Repetición de celo, aborto, no preñada, muerte de la madre u otra, con fecha. **Obligatoria** al marcar un ciclo como fallido. Los días vacía cuentan desde la fecha de la pérdida; baja o muerte de la madre registra la causa sola. Reporte con pérdidas por causa y % de parición. |
| Calidad de datos | ✅ | Se rechazan valores imposibles (por ejemplo 40 nacidos vivos, 900 kg, gestación de 80 días o fechas futuras). Registros con fecha de hace más de 30 días (configurable en Configuración → Registros) solo los carga un administrador. Aplica a ciclos, pesos, bajas y lotes. Además se corrigió que las acciones de lotes y ventas no guardaban el usuario que las hizo. |
| Costo por lechón destetado | ✅ | `GET …/cycles/:cycleId/cost`: alimento y medicinas de la madre durante el ciclo ÷ destetados (y por kg). Ese costo entra a cada lote de destete como «costo de la cría», así el margen de venta es real. Visible en el ciclo, en la economía del lote, en el asistente de pedidos y en Reportes. |
| Early weaning | ✅ | Aviso en el formulario de destete de la app y marca «temprano (<21 días)» en la web; se cuenta en el reporte. |
| Grupos de servicio semanales | ✅ | Al registrar un servicio se asigna solo el grupo de esa semana (`2026-S42`); los servicios anteriores se asignan al consultar. `GET /service-groups` y página **Animales → Grupos de servicio** (servidas, gestando, lactando, pérdidas, % parición, vivos y destetados por parto). |

**Hallazgos corregidos durante la verificación**
- Sumar a un contador vacío (`fosteredIn/Out`) dejaba el valor vacío; ahora se calcula explícitamente.
- Las acciones de lotes y ventas leían un `userId` que nunca se asignaba (quedaban sin usuario en el historial).

**Migración** `20261018140000_add_agriness_parity` aplicada a la base local (la base y `schema.prisma` coinciden).

**Verificado en ejecución:** rangos y fechas imposibles (400), pérdida sin causa (400), nodriza (solo lactando, no más de los disponibles), contadores de ambas madres, bloqueo de fecha antigua para el cuidador (403) y permitido para el administrador, costo del ciclo en el lote, grupos de servicio, reportes y alertas. **No probado:** la app en teléfono (solo compila).

### 11.x Guía de diagnóstico (web)
Añadida a petición del usuario: Medicina → Guía de diagnóstico (`/medicina/diagnostico`). Árbol de preguntas estático (`features/health/lib/diagnostic-tree.ts`) con 5 problemas: repetición de celo, abortos, mortinatos/momias, mortalidad pre-destete y diarrea posdestete. Muestra causas probables, qué revisar y qué hacer, y resalta los indicadores de la granja (pérdidas, mortalidad). Es orientativa; el contenido conviene que lo revise un veterinario. No existe en la app móvil.

### 11.y Vista 3D del galpón (web y app)
Monitor → galpón → selector **Plano / Vista 3D**. El plano de botones queda igual; la vista 3D es isométrica (SVG, sin librerías nuevas): cada jaula es un bloque cuyo color y altura dependen del estado (madre gestando/lactando/destetar, lote, vacía, mantenimiento), con giro de 90° y zoom; tocar una jaula abre el mismo detalle que el plano. Geometría compartida en `iso.ts` (web: `features/animals/lib/`, app: `features/monitor/lib/`; mantener ambos iguales). Probada solo con `tsc` y una verificación numérica de la escena; falta verla en navegador y en el teléfono.

## 12. Superadmin: módulos por empresa, roles y permisos (2026-10-19)

**Módulos personalizables por empresa.** El catálogo vive en `packages/api/src/core/modules.ts` (módulo → permisos). El superadmin elige los módulos al crear la empresa (Plataforma → Empresas → Nueva empresa; puede partir de un plan) y los cambia después (Configurar → Módulos). `Farm.enabledModules` guarda la lista; null = los `defaultEnabled` del catálogo. Los módulos núcleo (panel, configuración) no se quitan y las dependencias se activan solas. Quitar un módulo no borra datos.

**Para agregar un módulo nuevo:** (1) entrada en `MODULES` con sus permisos, (2) reglas de ruta en `core/route-permissions.ts`, (3) prefijo en `web/lib/route-access.ts` y su ítem del menú. Las empresas con lista explícita no lo reciben hasta que el superadmin lo active; los roles con "acceso total" ganan sus permisos solos. El formulario de empresa, el de planes y el editor de roles se arman desde el catálogo.

**Roles propios por empresa, uno o varios por usuario.** Tablas `roles` y `membership_roles` (migración `20261019100000_add_roles_modules`). Cada empresa recibe 5 roles base editables (Administrador, Cuidador, Veterinario, Seguridad, Almacén) y puede crear los suyos (Configuración → Roles; hay plantillas como Encargado de ventas y Contador). Un usuario puede tener varios roles: sus permisos son la unión. El enum `FarmMembership.role` se mantiene sincronizado solo por compatibilidad.

**Cómo se aplica.** Un hook global de la API (`plugins/access-guard.ts` + `core/route-permissions.ts`) valida en cada ruta `/farms/:farmId/...` que el módulo esté activo (`MODULE_DISABLED`) y que los roles den el permiso (`PERMISSION_DENIED`); lo que no está en la tabla se deniega salvo para administradores. `assertAdmin` ahora solo valida pertenencia. `/auth/me` devuelve `access` (módulos, permisos, roles) y de ahí se guían la web (menú, bloqueo de pantallas por URL, botones) y la app (`canPerform`, tarjetas de inicio, monitor). Salvaguardas: no se puede dejar la empresa sin administrador, un rol con usuarios no se borra, y quien no es administrador no puede conceder acceso total ni permisos que no tiene.

Verificado en una API real: cuidador bloqueado en finanzas, ventas, usuarios y reportes; empresa nueva solo con Ganado y Tareas (Finanzas devuelve MODULE_DISABLED hasta que el superadmin la activa, y el cambio rige al instante); usuario con dos roles recibe la unión; intentos de escalada devuelven 403. La app no se probó en dispositivo.

## 13. Seguridad y rendimiento (2026-10-19)

**Corregido**
- **Tareas con referencias ajenas:** `assignedToId`, jaula, lote y animal de una tarea no se validaban; se podía asignar a un usuario de otra empresa. Ahora deben ser de la granja (`INVALID_REFERENCE`).
- **Idempotencia entre usuarios:** la clave `Idempotency-Key` era global; ahora se liga a usuario + método, así nadie puede anular la operación de otro.
- **Fuerza bruta en el login:** 8 fallos por correo o 40 por IP en 15 min bloquean con 429; el éxito reinicia el contador. Tope general de 600 peticiones/min por IP (`RATE_LIMIT_PER_MINUTE`).
- **Enumeración de correos:** el login compara siempre un hash, aunque el usuario no exista (mismo tiempo de respuesta).
- **Secreto JWT y CORS en producción:** con `NODE_ENV=production` la API no arranca con el secreto de desarrollo o uno corto, y CORS solo acepta `WEB_ORIGIN`/`CORS_EXTRA_ORIGINS` (sin localhost ni redes privadas).
- **Cabeceras:** API (`nosniff`, `X-Frame-Options`, `Cache-Control: no-store`, HSTS en producción…) y web (CSP `frame-ancestors 'none'`, HSTS, `Permissions-Policy`, sin `X-Powered-By`).
- **Contraseñas:** mínimo 8 al crear usuarios/administradores; nuevo `POST /auth/me/password` y tarjeta "Contraseña" en Configuración → Perfil.
- **Dependencias:** `next` 16.3.8 (había críticas), `fastify` 5.12.7, y overrides de `fast-uri` y `find-my-way`.

**Rendimiento**
- La comprobación de pertenencia a la granja usa el caché de accesos (antes eran 2 consultas por petición).
- Índices nuevos (`20261019110000_add_perf_indexes`): movimientos de inventario y pesajes por fecha, alertas por tipo, tareas por responsable y vencimiento.

**Revisado y sin cambios:** el aislamiento entre granjas (todas las búsquedas por id filtran por `farmId`), `.env` fuera de git, token de la app en SecureStore y caché sin conexión borrada al cerrar sesión.

**Pendiente / decisiones:** el token web vive en localStorage y una cookie no HttpOnly (riesgo ante XSS; la salida correcta es un BFF con cookie HttpOnly); un cambio de contraseña no invalida los tokens ya emitidos (dura hasta 7 días); el limitador es en memoria (con varias instancias hay que moverlo a Redis); quedan avisos en dependencias de desarrollo de Expo (shell-quote, xmldom…) que no viajan en la app; `prisma/seed.ts` crea usuarios con contraseñas de ejemplo y no debe ejecutarse en producción.

## 14. Auditoría integral (2026-10-27 → 2026-11-06)

Revisión módulo por módulo de API, base de datos, web y app. Estado de cada grupo de hallazgos:

### Seguridad y permisos — resuelto
- Permisos por patrón de ruta + `params.farmId` (antes `%63…` en la URL los saltaba); falla cerrado. Lotes con chequeo de granja.
- Sesiones revocables (`tokenVersion`, `isActive`): cambio de contraseña, "cerrar en todos los dispositivos", desactivar usuario.
- Idempotencia persistente (tabla `idempotency_keys`), suscripción suspendida = solo lectura, límites de login, CSV sin fórmulas.
- Web: redirect del login solo a rutas internas (`lib/safe-redirect.ts`), `/plataforma` solo superadmin, botones de crear/editar/cobrar/anular ocultos sin permiso (`<Can>`).

### Dinero — resuelto
- Costo de lote por costo promedio (`inheritedCost` + `allocatedCostBob`): ventas parciales suman 100 %; transferir/dividir pasa el costo al lote nuevo; lote comprado entra con su costo de origen.
- Alimento en Bs/kg real (bolsas, quintales, libras). Total fijo prorrateado por despacho. Cobros FIFO, cuotas que suman exacto.
- Reserva de cabezas entre pedidos confirmados, límite de crédito al confirmar, validación al editar pedidos.
- Anular despacho (devuelve cabezas y costo), anular compra (revierte caja por cuenta y retira bolsas).
- Venta de descarte de madres/verracos (`AnimalSale`): ingreso en el P&L (`revenue.cullSalesBob`) y en caja.

### Integridad — resuelto
- Decrementos atómicos (stock, cabezas de lote, mortalidad, caja); un solo ciclo activo por madre (índice único parcial).
- Cantidad de lote solo cambia por eventos; cierre con motivo; destete no se repite aunque el lote se haya vendido.
- Borrar con historial bloqueado (animal con ciclos/pesajes, insumo con movimientos): FK `Restrict` + mensaje claro.
- Bolsas de alimento: no se consume más de lo que queda, se vacían solas. Alertas de stock bajo sin duplicados.

### Funciones nuevas
- Reproducción: varios servicios por celo (`CycleService`, IA repetida hasta 7 días) y diagnóstico de preñez (negativo = ciclo fallido "no preñada").
- Mortalidad con causa (reproductores y lotes) y registro unificado (`GET /stats/mortality`, tarjeta en Reportes). El KPI del panel cuenta ambos.
- Rendimiento de lote (`GET /batches/:id/performance`): GDP, conversión alimenticia, costo por kg producido.
- Días de retiro en medicamentos: el lote tratado no se despacha antes.
- Tareas de vacunación del protocolo llevan el producto; al completarlas se registra el tratamiento y se descuenta stock.
- Animales comprados (origen, fecha de ingreso, costo) y salida con fecha y motivo.

### App móvil
- Cola sin conexión con candado (no se pierden registros), separada por usuario, reintentos limitados ante errores del servidor.
- Pantallas: Sincronización, Almacén (existencias y bolsas), Guía sanitaria. Sesión sin señal con la última sesión guardada; token solo en almacén seguro.
- Baja con causa; venta de descarte solo desde la web (registra dinero). Pestañas según permisos; escáner reutilizable.

### Contabilidad (Bolivia) — `Finanzas → Contabilidad`
- Módulo propio `accounting` (depende de Finanzas): el superadmin lo activa o desactiva por empresa en Plataforma; permisos `accounting.view` / `accounting.manage`.
- **Libro de Compras**: compras y gastos con número de factura (NIT, código de autorización/CUF, importes no sujetos). Crédito fiscal = 13 % de la base. Marca las facturas sin NIT o sin código.
- **Libro de Ventas**: facturas emitidas (en el SIAT o talonario) que se registran en `SalesInvoice`, ligadas opcionalmente a un despacho o venta de descarte; las anuladas quedan con estado A e importes en cero. Laurë no emite facturas.
- **IVA del mes**: débito − crédito fiscal (sin arrastre de saldo a favor ni IT). Exportación CSV con las columnas del RCV del SIN (`/finance/tax-books/{compras|ventas}.csv`).
- **Estado de situación** simplificado: caja y bancos, por cobrar, inventario de insumos a costo promedio, cerdos en producción a costo acumulado; contra por pagar y gastos pendientes. No incluye activos fijos ni préstamos.
- **Cierre de mes** (`AccountingPeriod`): solo meses terminados y en orden; guarda la foto del resultado, IVA y saldos. Con el mes cerrado se bloquean (`PERIOD_CLOSED`) compras, gastos, movimientos de caja, despachos, liquidaciones, anulaciones, descartes y facturas con fecha en ese mes. Se reabre con motivo (primero el mes más reciente). Los consumos de alimento y tratamientos siguen el límite retroactivo de la granja; la foto del cierre conserva las cifras.

### Montos exactos
- Las 52 columnas de dinero son `numeric`: totales `(14,2)`, precios unitarios (Bs/kg, Bs/unidad, Bs/cabeza) `(14,4)`. Migración `20261106110000_money_numeric`.
- El cliente Prisma (`packages/database/src/index.ts`) convierte cada `Decimal` leído a `number`, así la API, la web y la app siguen trabajando con números; los tipos generados dicen `Decimal`, por eso el código usa `Number(...)` antes de operar.

### Sesión
- Ventana deslizante: `POST /auth/refresh` cambia un token vigente por uno nuevo de 7 días; la web y la app lo renuevan solas cuando tiene más de un día. Revocar sigue cortando todo por `tokenVersion`.

### Indicadores reproductivos
- Intervalo entre partos, tasa de reemplazo (salidas de madres en 12 meses / madres activas), ingresos y salidas de madres. Las tasas anuales de una madre dada de baja se calculan hasta su salida.

### Decisiones
- Sin selector de granja ni ventas entre granjas (decisión previa del negocio).
- Despacho y liquidación siguen solo en la web.
- La contabilidad es de apoyo (libros y cierre), no un plan de cuentas con asientos de doble partida.
