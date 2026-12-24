import {
  ArrowLeftRight, Banknote, BarChart3, BookOpen, BookOpenCheck, Boxes, Building2, CalendarClock, ClipboardCheck,
  ClipboardList, Factory, FileSpreadsheet, Heart, History, Landmark, LayoutDashboard, ListTodo, Monitor,
  Package, PiggyBank, Receipt, Scale, Settings, ShieldCheck, ShoppingCart, Smartphone, Stethoscope, Truck, Users,
  UsersRound, Wallet, Warehouse, Wheat, type LucideIcon,
} from "lucide-react";

/**
 * Contenido de la Ayuda. Una entrada por pantalla del menú, en palabras simples.
 * Los nombres entre comillas son los botones y pestañas tal como se ven: si cambia uno, cambiarlo aquí.
 */
export type HelpGroup = "general" | "produccion" | "sanidad" | "almacen" | "comercial" | "finanzas" | "config";

export type HelpTopic = {
  key: string;
  title: string;
  group: HelpGroup;
  icon: LucideIcon;
  /** Pantalla que explica. Decide quién la ve (permiso y función encendida) y a dónde lleva "Abrir". */
  url?: string;
  /** Otras rutas que abren este tema desde el botón "?" de la barra superior. */
  alsoFor?: string[];
  /** Una línea: qué es. */
  summary: string;
  /** Para qué sirve, en dos o tres frases. */
  about: string;
  tasks: { title: string; steps: string[] }[];
  /** Lo que el sistema hace por su cuenta o conviene saber. */
  notes?: string[];
  faq?: { q: string; a: string }[];
  related?: string[];
};

export const HELP_GROUPS: { id: HelpGroup; label: string }[] = [
  { id: "general", label: "El día a día" },
  { id: "produccion", label: "Producción" },
  { id: "sanidad", label: "Sanidad" },
  { id: "almacen", label: "Almacén" },
  { id: "comercial", label: "Ventas y compras" },
  { id: "finanzas", label: "Finanzas" },
  { id: "config", label: "Configuración y cuenta" },
];

export const HELP_TOPICS: HelpTopic[] = [
  // ── General ────────────────────────────────────────────────────────────────
  {
    key: "panel", title: "Panel", group: "general", icon: LayoutDashboard, url: "/dashboard",
    summary: "Cómo está la granja hoy, en una sola pantalla.",
    about: "Es lo primero que ves al entrar. Muestra cuántos animales tienes, qué necesita atención y qué tareas vienen.",
    tasks: [
      { title: "Empezar el día", steps: ["Mira “Requiere atención”: ahí está lo que conviene resolver hoy.", "Revisa “Próximas tareas”.", "Toca un aviso para ir directo a lo que hay que hacer."] },
    ],
    notes: ["Los avisos se van solos cuando resuelves lo que los causó.", "La campana de arriba muestra los mismos avisos desde cualquier pantalla."],
    related: ["tareas", "monitor"],
  },
  {
    key: "monitor", title: "Monitor", group: "general", icon: Monitor, url: "/monitor",
    summary: "El plano de la granja: qué hay en cada jaula.",
    about: "Muestra los galpones y sus jaulas con lo que hay adentro. Sirve para encontrar un animal o un lote por el lugar donde está.",
    tasks: [
      { title: "Ver qué hay en una jaula", steps: ["Elige el ambiente o el galpón.", "Toca la jaula.", "Se abre el detalle de la madre o del lote que está ahí."] },
      { title: "Crear un lote con lechones destetados", steps: ["Busca “Destetes pendientes de asignar a lote”.", "Elige el destete y crea el lote.", "Indica cuántos lechones van y en qué jaula."] },
    ],
    faq: [{ q: "No aparece ninguna jaula", a: "Primero hay que crearlas en Configuración → Infraestructura." }],
    related: ["infraestructura", "madres", "lotes"],
  },
  {
    key: "tareas", title: "Tareas", group: "general", icon: ListTodo, url: "/tareas",
    summary: "Lo que hay que hacer, quién lo hace y para cuándo.",
    about: "Aquí se reparte el trabajo. Algunas tareas las creas tú y otras las crea el sistema: preparar un parto, destetar, pesar un lote o vacunar.",
    tasks: [
      { title: "Dar una tarea a alguien", steps: ["Toca “Nueva tarea”.", "Escribe qué hay que hacer, elige a la persona y la fecha.", "Le aparece en su celular."] },
      { title: "Marcarla como hecha", steps: ["Busca la tarea. Con “Mis tareas” ves solo las tuyas.", "Toca “Completar”.", "Si es una vacunación, anota lo que se aplicó para que quede en el historial."] },
    ],
    notes: ["Las tareas del celular y de la computadora son las mismas."],
    related: ["calendario-sanitario", "app-movil"],
  },
  {
    key: "reportes", title: "Reportes", group: "general", icon: BarChart3, url: "/reportes",
    summary: "Los números que dicen si la granja va bien.",
    about: "Junta lo que ya registraste y lo convierte en resultados. No tienes que cargar nada aquí.",
    tasks: [
      { title: "Qué responde cada pestaña", steps: ["“Productividad de madres”: cuáles dan más lechones.", "“Mortalidad”: cuántos animales se pierden y por qué.", "“Verracos”: cómo rinde cada macho.", "“Comparativo”: qué lotes crecieron mejor.", "“Margen por lote”: cuánto ganaste con cada lote vendido."] },
    ],
    faq: [{ q: "Un reporte sale vacío", a: "Faltan datos de origen. Por ejemplo, el margen aparece recién cuando vendes un lote." }],
    related: ["lotes", "madres", "resumen-financiero"],
  },
  {
    key: "senasag", title: "SENASAG", group: "general", icon: FileSpreadsheet, url: "/reportes/senasag",
    summary: "Los libros sanitarios, armados con lo que ya cargaste.",
    about: "Reúne altas y bajas, el libro sanitario y el registro de servicios para tenerlos listos cuando los pidan.",
    tasks: [
      { title: "Sacar un reporte", steps: ["Elige el periodo.", "Elige el registro que necesitas.", "Revísalo. Con “CSV” lo bajas en una planilla."] },
    ],
    notes: ["El titular y el código SENASAG salen de Configuración → Granja. Complétalos primero."],
    related: ["tratamientos", "configuracion"],
  },

  // ── Producción ─────────────────────────────────────────────────────────────
  {
    key: "madres", title: "Madres", group: "produccion", icon: Heart, url: "/animales",
    summary: "Cada madre, con su historia: servicios, partos y destetes.",
    about: "Cada madre tiene una ficha. Lo más importante de la ficha es el ciclo, que va siempre en el mismo orden: servicio, parto y destete.",
    tasks: [
      { title: "Agregar madres", steps: ["Toca “Nuevo animal” para cargar una.", "Si tienes muchas, usa “Importar” y sube la planilla."] },
      { title: "Llevar el ciclo de una madre", steps: ["Abre la madre con el ícono del ojo y entra a “Ciclos”.", "Toca “Iniciar nuevo ciclo”.", "Cuando la sirvas, toca “Registrar servicio”. El sistema calcula la fecha de parto (114 días).", "Cuando para, toca “Registrar parto” y anota los nacidos vivos y muertos.", "Al separar los lechones, toca “Registrar destete”."] },
      { title: "Si perdió la preñez", steps: ["Abre el ciclo.", "Toca “Registrar pérdida”.", "Ya puedes iniciar otro ciclo."] },
    ],
    notes: ["El sistema avisa cuando se acerca un parto, cuando toca destetar y cuando una madre lleva días vacía.", "El destete no crea el lote solo: los lechones quedan pendientes hasta que los asignes a uno."],
    faq: [
      { q: "¿Cómo paso lechones a otra madre?", a: "En el ciclo de la madre que está lactando, usa “Pasar lechones”." },
      { q: "No me deja registrar el servicio", a: "Revisa si la madre está en una jaula de cuarentena o si no tiene un ciclo iniciado." },
    ],
    related: ["lotes", "verracos", "grupos"],
  },
  {
    key: "verracos", title: "Verracos", group: "produccion", icon: Heart, url: "/animales/verracos",
    summary: "Los machos reproductores y cómo rinden.",
    about: "Es la lista de tus machos. Al registrar un servicio eliges cuál se usó, y así sabes qué resultados da cada uno.",
    tasks: [
      { title: "Agregar un verraco", steps: ["Toca “Registrar verraco”.", "Anota su número de oreja y su raza.", "Ya lo puedes elegir al registrar un servicio."] },
    ],
    related: ["madres", "reportes"],
  },
  {
    key: "grupos", title: "Grupos de servicio", group: "produccion", icon: CalendarClock, url: "/animales/grupos",
    summary: "Las madres servidas la misma semana, juntas.",
    about: "Las madres de un grupo paren y se destetan casi al mismo tiempo. Sirve para saber cuántas jaulas de maternidad vas a necesitar y cuándo.",
    tasks: [
      { title: "Usar los grupos", steps: ["No hay que crearlos: el grupo se asigna al registrar el servicio.", "Abre un grupo para ver sus madres y en qué etapa están."] },
    ],
    related: ["madres"],
  },
  {
    key: "lotes", title: "Lotes", group: "produccion", icon: Package, url: "/lotes",
    summary: "Los grupos de cerdos que crecen juntos hasta la venta.",
    about: "Desde el destete ya no se sigue a cada cerdo, sino al grupo. El lote guarda cuántos son, cuánto pesan, qué comieron y cuánto costaron.",
    tasks: [
      { title: "Crear un lote", steps: ["Toca “Nuevo lote”.", "Indica si viene de un destete o de una compra.", "Pon la cantidad, el peso y la jaula."] },
      { title: "Seguir su crecimiento", steps: ["En la fila del lote, toca “Registrar peso”.", "Anota el peso promedio y cuántos pesaste. Puede ser solo una muestra.", "Abre el lote y mira “Rendimiento” y “Economía”."] },
      { title: "Pasarlo de etapa o separarlo", steps: ["Abre los tres puntos de la fila.", "Usa “Transferir de sección” cuando pasan de cría a recría o a engorde.", "Usa “Dividir lote” para separar pesados y livianos."] },
    ],
    notes: ["Al vender, las cabezas se descuentan solas. No hace falta cerrar el lote a mano.", "Al transferir, el costo que llevaba pasa al lote nuevo: no se pierde nada."],
    faq: [
      { q: "¿Pesar cambia la cantidad de cerdos?", a: "No. Si pesas 10 de 200, el lote sigue teniendo 200." },
      { q: "¿Cómo registro una muerte?", a: "Desde el celular: abre el lote y toca “Registrar baja”. En la computadora ves el total de bajas del lote." },
    ],
    related: ["madres", "alimento", "pedidos"],
  },
  {
    key: "observaciones", title: "Observaciones", group: "produccion", icon: ClipboardList, url: "/observaciones",
    summary: "Lo raro que alguien vio en un animal o en una jaula.",
    about: "Un cerdo que no come, una cojera o una puerta rota. Al anotarlo, el resto del equipo se entera y no se olvida.",
    tasks: [
      { title: "Anotar algo", steps: ["Toca “Nueva observación”.", "Elige el animal, el lote o la jaula.", "Cuenta qué viste y qué tan grave es."] },
    ],
    notes: ["Desde el celular es más rápido: se anota frente al animal."],
    related: ["tratamientos", "diagnostico"],
  },

  // ── Sanidad ────────────────────────────────────────────────────────────────
  {
    key: "medicamentos", title: "Medicamentos", group: "sanidad", icon: BookOpen, url: "/medicina",
    summary: "Qué remedios y vacunas tienes, y cuánto queda.",
    about: "Es la lista de medicamentos con su cantidad, vencimiento y días de retiro.",
    tasks: [
      { title: "Agregar un medicamento", steps: ["Toca “Nuevo insumo”.", "Pon el nombre, la unidad y la cantidad mínima.", "Anota los días de retiro que dice la etiqueta."] },
      { title: "Anotar una entrada o una salida", steps: ["En la fila, toca “Registrar movimiento”.", "Elige si entra o sale, y cuánto."] },
    ],
    notes: ["Al aplicar un tratamiento, la cantidad se descuenta sola.", "Si lo compras, regístralo en Compras: el stock sube solo y no se carga dos veces."],
    related: ["tratamientos", "existencias"],
  },
  {
    key: "tratamientos", title: "Tratamientos", group: "sanidad", icon: History, url: "/medicina/historial",
    summary: "Qué se aplicó, a quién, cuándo y por qué.",
    about: "Es el historial de medicamentos aplicados a animales y lotes. También sirve para programar los que llevan varias dosis.",
    tasks: [
      { title: "Ver lo que se aplicó", steps: ["Abre “Aplicados”.", "Elige las fechas o busca el animal o el lote."] },
      { title: "Anotar uno nuevo", steps: ["Hazlo desde el celular, frente al animal o al lote.", "Aparece aquí con el medicamento, la dosis y quién lo aplicó."] },
      { title: "Programar varias dosis", steps: ["Abre “Programados” y toca “Programar”.", "Elige el animal o lote, el medicamento y cada cuánto va.", "El sistema recuerda cada dosis. Con “Receta” la imprimes."] },
    ],
    notes: ["Después de un tratamiento, el animal queda en retiro: no se puede vender hasta que pasen esos días."],
    related: ["medicamentos", "calendario-sanitario"],
  },
  {
    key: "calendario-sanitario", title: "Calendario sanitario", group: "sanidad", icon: CalendarClock, url: "/medicina/calendario",
    summary: "Vacunas y desparasitaciones que se recuerdan solas.",
    about: "Defines una vez qué se aplica y cuándo. Después el sistema crea la tarea a tiempo.",
    tasks: [
      { title: "Crear un recordatorio de vacuna", steps: ["Toca “Nuevo protocolo”.", "Elige qué se aplica, a quiénes y a qué edad o cada cuánto.", "La tarea aparece hasta 7 días antes de la fecha."] },
    ],
    notes: ["Qué vacunas poner lo decide tu veterinario. El sistema solo las recuerda."],
    related: ["tareas", "tratamientos"],
  },
  {
    key: "diagnostico", title: "Guía de diagnóstico", group: "sanidad", icon: Stethoscope, url: "/medicina/diagnostico",
    summary: "Unas preguntas para orientarte cuando un cerdo está mal.",
    about: "Respondes lo que ves y la guía te dice causas probables, qué revisar y qué hacer mientras llega el veterinario.",
    tasks: [
      { title: "Usar la guía", steps: ["Elige el problema que ves.", "Responde las preguntas.", "Lee “Qué revisar” y “Qué hacer”."] },
    ],
    notes: ["Es una orientación, no un diagnóstico. Consulta al veterinario antes de medicar."],
    related: ["observaciones", "tratamientos"],
  },
  {
    key: "bioseguridad", title: "Bioseguridad", group: "sanidad", icon: ShieldCheck, url: "/bioseguridad",
    summary: "Quién entra a la granja y qué se limpia.",
    about: "Muchas enfermedades entran con personas y vehículos. Aquí queda anotado cada ingreso y cada limpieza.",
    tasks: [
      { title: "Anotar una visita", steps: ["En “Visitas y vehículos”, toca “Registrar ingreso”.", "Pon el nombre, de dónde viene y la placa si trae vehículo.", "Cuando se vaya, toca “Marcar salida”."] },
      { title: "Anotar una limpieza o desinfección", steps: ["Abre “Actividades” y toca “Registrar actividad”.", "Elige qué se hizo y dónde."] },
    ],
    related: ["observaciones", "senasag"],
  },

  // ── Almacén ────────────────────────────────────────────────────────────────
  {
    key: "existencias", title: "Existencias", group: "almacen", icon: Boxes, url: "/almacen/existencias",
    summary: "Todo lo que hay guardado y cuánto queda.",
    about: "Muestra la cantidad de cada insumo. También avisa qué se está acabando y qué está por vencer.",
    tasks: [
      { title: "Agregar un insumo", steps: ["Toca “Nuevo insumo”.", "Pon el nombre, la unidad (kg, frasco, bolsa) y la cantidad mínima."] },
      { title: "Anotar que entró o salió algo", steps: ["En la fila, toca “Registrar movimiento”.", "Elige entrada o salida y la cantidad."] },
      { title: "Saber qué pedir", steps: ["Abre “Conviene comprar”.", "Ahí está cuánto pedir de cada cosa, según lo que se gasta."] },
    ],
    notes: ["Las compras, los tratamientos y el alimento mueven el stock solos. Usa el movimiento manual solo para lo demás."],
    related: ["compras", "conteos", "alimento"],
  },
  {
    key: "alimento", title: "Alimento", group: "almacen", icon: Wheat, url: "/almacen",
    summary: "Las bolsas de alimento y lo que come cada lote.",
    about: "Anotas cuánto comieron y el sistema calcula para cuántos días alcanza lo que queda.",
    tasks: [
      { title: "Registrar lo que comieron", steps: ["En “Bolsas”, busca la bolsa abierta.", "Toca “Registrar consumo”.", "Pon los kilos y el lote o la jaula."] },
      { title: "Saber si alcanza", steps: ["Abre “Proyección de stock”.", "Mira cuántos días quedan."] },
      { title: "Ver si comen lo normal", steps: ["Abre “Ración esperada y real”.", "Compara. Si un lote come mucho menos, revísalo: puede estar enfermo."] },
    ],
    notes: ["La lista muestra solo las bolsas disponibles. Para ver las vacías, cambia el filtro.", "Lo que come un lote se suma a su costo."],
    related: ["lotes", "existencias"],
  },
  {
    key: "movimientos", title: "Movimientos", group: "almacen", icon: History, url: "/almacen/movimientos",
    summary: "La historia de todo lo que entró y salió.",
    about: "Cuando una cantidad no cuadra, aquí ves cada cambio, quién lo hizo y por qué.",
    tasks: [
      { title: "Buscar qué pasó con un insumo", steps: ["Busca el insumo.", "Elige las fechas.", "Con “Exportar” lo bajas en una planilla."] },
    ],
    related: ["existencias", "conteos"],
  },
  {
    key: "transferencias", title: "Transferencias", group: "almacen", icon: ArrowLeftRight, url: "/almacen/transferencias",
    summary: "Pasar insumos de un almacén a otro.",
    about: "Descuenta de un almacén y suma en el otro, sin perder el rastro en el camino.",
    tasks: [
      { title: "Mandar insumos", steps: ["Toca “Nueva transferencia”.", "Elige de dónde sale, a dónde va y las cantidades."] },
      { title: "Confirmar que llegó", steps: ["Si está en camino, toca “Recibir”.", "Anota lo que llegó de verdad."] },
    ],
    related: ["almacenes", "existencias"],
  },
  {
    key: "conteos", title: "Conteos", group: "almacen", icon: ClipboardCheck, url: "/almacen/conteos",
    summary: "Contar a mano y corregir las diferencias.",
    about: "De vez en cuando conviene contar lo que hay de verdad y compararlo con lo que dice el sistema.",
    tasks: [
      { title: "Hacer un conteo", steps: ["Toca “Nuevo conteo” y elige el almacén.", "Cuenta y escribe la cantidad de cada insumo.", "Revisa las diferencias.", "Toca “Aplicar ajustes” para corregir el stock."] },
    ],
    notes: ["Mientras no apliques los ajustes, el stock no cambia."],
    related: ["movimientos", "existencias"],
  },
  {
    key: "almacenes", title: "Almacenes", group: "almacen", icon: Warehouse, url: "/almacen/almacenes",
    summary: "Los lugares donde guardas las cosas.",
    about: "Si guardas alimento en un galpón y remedios en otro lado, crea un almacén para cada lugar.",
    tasks: [
      { title: "Crear un almacén", steps: ["Toca “Nuevo almacén”.", "Ponle un nombre que todos reconozcan."] },
    ],
    related: ["transferencias"],
  },

  // ── Comercial ──────────────────────────────────────────────────────────────
  {
    key: "venta-simple", title: "Venta simple", group: "comercial", icon: Banknote, url: "/ventas/simple",
    summary: "Vender en un solo paso.",
    about: "Para cuando te compran, pagan y se llevan los cerdos. Si vendes a matadero con guía y liquidación, usa Pedidos.",
    tasks: [
      { title: "Registrar una venta", steps: ["Toca “Nueva venta”.", "Elige el lote, cuántos cerdos y el precio.", "Indica si ya te pagaron.", "Toca “Registrar venta”."] },
    ],
    notes: ["Se descuentan los cerdos del lote. Si cobraste, el dinero entra a caja; si no, queda en Cobros."],
    faq: [
      { q: "Me equivoqué en una venta", a: "Usa “Anular venta”: los cerdos vuelven al lote y el dinero sale de caja." },
      { q: "Un lote no se puede elegir", a: "Puede estar en retiro por un tratamiento o en cuarentena. Ahí mismo dice hasta qué fecha." },
    ],
    related: ["pedidos", "cobros", "clientes"],
  },
  {
    key: "pedidos", title: "Pedidos", group: "comercial", icon: ShoppingCart, url: "/ventas/pedidos",
    summary: "Lo que acordaste con el cliente antes de entregar.",
    about: "Es el primer paso de una venta a matadero. Después siguen el despacho, la liquidación y el cobro.",
    tasks: [
      { title: "Crear un pedido", steps: ["Toca “Nuevo pedido”.", "Elige el cliente y cuántos cerdos.", "Pon el precio por kilo: el sistema te muestra cuánto ganarías.", "Define cómo te van a pagar y confirma."] },
    ],
    notes: ["Puedes dejar que el sistema elija los lotes más antiguos o elegirlos tú.", "Un pedido se puede cancelar mientras no haya salido ningún camión."],
    related: ["despachos", "clientes"],
  },
  {
    key: "despachos", title: "Despachos", group: "comercial", icon: Truck, url: "/ventas/despachos",
    summary: "La salida del camión, con su guía.",
    about: "Registra cuántos cerdos salieron, cuánto pesaban y los datos de la guía GMA.",
    tasks: [
      { title: "Registrar una salida", steps: ["Elige el pedido y toca “Despachar”.", "Pon la cantidad y el peso promedio.", "Completa la guía, la placa y el chofer.", "Toca “Registrar despacho”."] },
    ],
    notes: ["Al registrar, los cerdos se descuentan del lote. Hazlo cuando el camión salga de verdad."],
    related: ["pedidos", "liquidaciones"],
  },
  {
    key: "liquidaciones", title: "Liquidaciones", group: "comercial", icon: Scale, url: "/ventas/liquidaciones",
    summary: "El peso del matadero y lo que te van a pagar.",
    about: "El peso del matadero casi nunca es igual al de la granja. Con el peso oficial se calcula el monto final.",
    tasks: [
      { title: "Cerrar la venta", steps: ["Toca “Registrar peso matadero” y pon el peso y el precio.", "Revisa la diferencia con el peso de la granja.", "Toca “Confirmar liquidación”. Se crean los cobros."] },
    ],
    related: ["despachos", "cobros"],
  },
  {
    key: "cobros", title: "Cobros", group: "comercial", icon: Wallet, url: "/ventas/cobros",
    summary: "Lo que te deben por las ventas.",
    about: "Cada venta a crédito crea una o varias cuotas. Aquí anotas cuando te pagan.",
    tasks: [
      { title: "Anotar un pago", steps: ["Busca la cuota y toca “Registrar pago”.", "Pon el monto, la forma de pago y la cuenta donde entró."] },
    ],
    notes: ["Puedes anotar pagos parciales. El saldo queda pendiente."],
    related: ["por-cobrar", "caja"],
  },
  {
    key: "clientes", title: "Clientes", group: "comercial", icon: Users, url: "/clientes",
    summary: "A quién le vendes.",
    about: "Guarda el nombre, NIT y contacto de cada comprador, para no escribirlos en cada venta.",
    tasks: [
      { title: "Agregar un cliente", steps: ["Toca “Nuevo cliente”.", "Completa sus datos. Si es matadero, agrega su código SENASAG para la guía."] },
    ],
    notes: ["Al desactivar un cliente no se borran sus ventas."],
    related: ["pedidos", "venta-simple"],
  },
  {
    key: "compras", title: "Compras", group: "comercial", icon: Receipt, url: "/finanzas/compras",
    summary: "Alimento, remedios e insumos que compras.",
    about: "Una compra hace dos cosas a la vez: sube el stock y anota el dinero.",
    tasks: [
      { title: "Registrar una compra", steps: ["Toca “Nueva compra”.", "Elige el proveedor y agrega los productos con cantidad y precio.", "Indica si pagaste al contado o si es a crédito."] },
      { title: "Recibir un pedido", steps: ["Cuando llegue lo que pediste, toca “Recibir”.", "Anota lo que llegó de verdad."] },
    ],
    notes: ["Al contado, el dinero sale de caja. A crédito, la deuda aparece en Por pagar."],
    faq: [{ q: "¿Un sueldo o la luz van aquí?", a: "No, eso va en Gastos. Compras es solo para lo que entra al almacén." }],
    related: ["por-pagar", "gastos", "existencias"],
  },
  {
    key: "por-pagar", title: "Por pagar", group: "comercial", icon: Wallet, url: "/finanzas/por-pagar",
    summary: "Lo que le debes a tus proveedores.",
    about: "Ordena las deudas por fecha, para que sepas qué pagar primero.",
    tasks: [
      { title: "Pagar una deuda", steps: ["Busca la cuota y toca “Pagar”.", "Pon el monto y de qué cuenta sale."] },
    ],
    related: ["compras", "proveedores"],
  },
  {
    key: "proveedores", title: "Proveedores", group: "comercial", icon: Factory, url: "/finanzas/proveedores",
    summary: "A quién le compras.",
    about: "Guarda los datos de cada proveedor y te deja ver todo lo que le compraste y lo que le debes.",
    tasks: [
      { title: "Agregar uno", steps: ["Toca “Nuevo proveedor”.", "Completa el nombre, NIT y teléfono."] },
      { title: "Ver cuánto le debes", steps: ["En los tres puntos de la fila, toca “Ver estado de cuenta”."] },
    ],
    related: ["compras", "por-pagar"],
  },

  // ── Finanzas ───────────────────────────────────────────────────────────────
  {
    key: "resumen-financiero", title: "Resumen financiero", group: "finanzas", icon: PiggyBank, url: "/finanzas",
    summary: "Si la granja gana o pierde.",
    about: "Resta a tus ventas lo que gastaste en el periodo. También muestra cuánto entró y cuánto salió de caja.",
    tasks: [
      { title: "Leer el resumen", steps: ["Elige el periodo.", "Mira el resultado: es lo que ganaste o perdiste.", "Compáralo con la caja: puedes ganar y tener poco dinero si aún te deben."] },
    ],
    related: ["caja", "gastos", "reportes"],
  },
  {
    key: "caja", title: "Caja y bancos", group: "finanzas", icon: Landmark, url: "/finanzas/caja",
    summary: "Cuánto dinero hay y dónde está.",
    about: "Cada caja o cuenta de banco muestra su saldo y todos sus movimientos.",
    tasks: [
      { title: "Empezar", steps: ["Toca “Nueva cuenta” y crea tu caja o tu cuenta del banco.", "Marca una como predeterminada."] },
      { title: "Pasar dinero de una a otra", steps: ["Toca “Transferir”.", "Elige las cuentas y el monto."] },
      { title: "Corregir un saldo", steps: ["Cuenta el dinero.", "Si no cuadra, usa “Ajuste” y escribe el motivo."] },
    ],
    notes: ["Las ventas, compras y gastos pagados mueven la caja solos."],
    related: ["resumen-financiero", "gastos"],
  },
  {
    key: "gastos", title: "Gastos", group: "finanzas", icon: FileSpreadsheet, url: "/finanzas/gastos",
    summary: "Sueldos, luz, transporte y todo lo que no va al almacén.",
    about: "Anota lo que gastas para que la granja funcione. Sin esto, la ganancia sale más alta de lo que es.",
    tasks: [
      { title: "Anotar un gasto", steps: ["Toca “Nuevo gasto”.", "Elige el rubro y el monto.", "Si aún no lo pagaste, déjalo pendiente y luego toca “Marcar como pagado”."] },
    ],
    related: ["compras", "resumen-financiero"],
  },
  {
    key: "por-cobrar", title: "Cuentas por cobrar", group: "finanzas", icon: Banknote, url: "/finanzas/cobranzas",
    summary: "Qué clientes te deben y desde cuándo.",
    about: "Agrupa las deudas por atraso, para saber a quién llamar primero.",
    tasks: [
      { title: "Ver la deuda de un cliente", steps: ["Cambia a “Por cliente”.", "Toca “Ver estado de cuenta”."] },
    ],
    related: ["cobros", "clientes"],
  },
  {
    key: "contabilidad", title: "Contabilidad", group: "finanzas", icon: BookOpenCheck, url: "/finanzas/contabilidad",
    summary: "IVA, libros y cierre del mes.",
    about: "Ordena tus facturas para el contador. Desa no emite facturas: aquí registras las que ya hiciste.",
    tasks: [
      { title: "Qué hay en cada pestaña", steps: ["“IVA del mes”: cuánto IVA va a favor o en contra.", "“Libro de Compras” y “Libro de Ventas”: las facturas de cada mes.", "“Estado de situación”: lo que tienes y lo que debes.", "“Cierre de mes”: bloquea el mes para que nadie lo cambie."] },
      { title: "Anotar una factura de venta", steps: ["Abre “Libro de Ventas”.", "Toca “Registrar factura” y copia los datos."] },
    ],
    faq: [{ q: "Dice que el mes está cerrado", a: "Alguien ya lo cerró. Quien tenga permiso puede usar “Reabrir mes”, corregir y volver a cerrarlo." }],
    related: ["compras", "gastos"],
  },

  // ── Configuración ──────────────────────────────────────────────────────────
  {
    key: "configuracion", title: "Datos y funciones de la granja", group: "config", icon: Settings, url: "/configuracion/granja",
    alsoFor: ["/configuracion"],
    summary: "Los datos de tu granja y qué partes del sistema usas.",
    about: "Si tu granja es chica, apaga lo que no necesitas. El menú queda más corto y el sistema pide menos datos.",
    tasks: [
      { title: "Completar los datos", steps: ["Abre Configuración → “Granja”.", "Pon el titular, el departamento y el código SENASAG: salen en las guías y reportes."] },
      { title: "Prender o apagar funciones", steps: ["Abre “Funciones”.", "Usa “Solo lo básico” para algo simple o “Encender todo” para usarlo completo.", "También puedes cambiarlas una por una."] },
    ],
    notes: ["Apagar una función no borra nada. Si la enciendes de nuevo, los datos siguen ahí."],
    related: ["usuarios", "infraestructura"],
  },
  {
    key: "usuarios", title: "Personal y puestos", group: "config", icon: UsersRound, url: "/configuracion/usuarios",
    alsoFor: ["/configuracion/roles", "/users"],
    summary: "Quién entra al sistema y qué puede hacer.",
    about: "Cada persona entra con su propio correo. El puesto decide qué pantallas ve y qué puede hacer en cada una: el cuidador no ve el dinero, por ejemplo.",
    tasks: [
      { title: "Agregar a alguien", steps: ["Abre Configuración → “Personal” y toca “Nuevo”.", "Pon su nombre, correo y una contraseña.", "Elige su puesto."] },
      { title: "Si alguien ya no trabaja en la granja", steps: ["Búscalo en la lista.", "Toca “Dar de baja”. Ya no podrá entrar, pero lo que registró se conserva."] },
      { title: "Decidir qué puede ver y hacer un puesto", steps: ["Abre Configuración → “Puestos y permisos” y elige el puesto.", "En cada pantalla marca Ver, Crear, Editar o Eliminar. Abajo salen permisos propios, como “Pesar” o “Ver costos”.", "Con “Nada”, “Solo ver” y “Todo” cambias una sección completa de una vez.", "Toca “Guardar”. A quienes tienen ese puesto les cambia el menú solo."] },
      { title: "Crear un puesto nuevo", steps: ["Toca “Nuevo puesto”, elige un ejemplo o usa “Duplicar” para partir de uno que ya tienes.", "Ponle nombre, marca sus permisos y guarda.", "Asígnalo en “Personal” → “Cambiar puesto”."] },
    ],
    notes: ["No compartan una misma cuenta: así se sabe quién hizo cada cosa.", "Nadie puede cambiar su propio acceso. Lo tiene que hacer otro administrador.", "Nadie puede dar un permiso que no tiene."],
    related: ["configuracion", "cuenta"],
  },
  {
    key: "infraestructura", title: "Galpones y jaulas", group: "config", icon: Building2, url: "/configuracion/infraestructura",
    alsoFor: ["/infraestructura"],
    summary: "La forma de tu granja: ambientes, galpones y jaulas.",
    about: "Va de lo grande a lo chico: el ambiente (maternidad, engorde), dentro sus galpones y dentro sus jaulas.",
    tasks: [
      { title: "Armar tu granja", steps: ["Toca “Nuevo ambiente” y elige el tipo.", "Dentro del ambiente, toca “Nuevo galpón” y pon cuántas jaulas tiene.", "Míralo en “Ver mapa”."] },
    ],
    notes: ["Las jaulas se marcan ocupadas o vacías solas, según los animales que tengan.", "Marca una jaula en mantenimiento para que nadie ponga animales ahí."],
    related: ["monitor"],
  },
  // Mi plan está oculto por ahora (ver lib/settings-tabs.ts).
  // {
  //   key: "plan", title: "Mi plan", group: "config", icon: CreditCard, url: "/configuracion/plan",
  //   summary: "Tu suscripción y cómo pagarla.",
  //   about: "Muestra qué plan tienes, cuándo vence y el QR para pagar.",
  //   tasks: [
  //     { title: "Pagar", steps: ["Abre Configuración → “Mi plan”.", "Paga con el QR.", "Toca “Ya pagué” para avisarnos."] },
  //   ],
  //   faq: [{ q: "¿Pierdo mis datos si me atraso?", a: "No. Si pasa el plazo, puedes ver todo pero no registrar cosas nuevas hasta ponerte al día." }],
  //   related: ["configuracion"],
  // },
  {
    key: "cuenta", title: "Tu cuenta y contraseña", group: "config", icon: ShieldCheck, url: "/perfil",
    summary: "Cambiar tu clave y cuidar tu acceso.",
    about: "En tu perfil están tus datos, la granja en la que trabajas y el cambio de contraseña.",
    tasks: [
      { title: "Cambiar la contraseña", steps: ["Toca tu nombre, abajo en el menú, y entra a tu perfil.", "Escribe la contraseña actual y la nueva.", "Usa 8 caracteres o más. No valen solo números ni palabras muy comunes."] },
    ],
    notes: ["Nunca le des tu contraseña a nadie, ni siquiera a soporte.", "Si usas una computadora compartida, cierra sesión al terminar."],
    faq: [{ q: "Olvidé mi contraseña", a: "Usa el enlace para recuperarla en la pantalla de ingreso. Si no te llega el correo, habla con tu administrador." }, { q: "Dejé un formulario a medias", a: "Los formularios largos se guardan solos en ese navegador o celular durante 7 días. Vuelve a abrirlo y sigues donde quedaste, o toca “Empezar de cero”. Las fotos no se guardan." }],
    related: ["usuarios"],
  },
  {
    key: "app-movil", title: "La app del celular", group: "config", icon: Smartphone,
    summary: "Para registrar en el galpón, incluso sin señal.",
    about: "En el celular se anota el trabajo del campo: tareas, pesos, partos, alimento y tratamientos. En la computadora se administra. Los datos son los mismos.",
    tasks: [
      { title: "Usarla en el campo", steps: ["Entra con el mismo correo y contraseña.", "Escanea el QR del animal para abrir su ficha.", "Registra lo que hiciste."] },
      { title: "Trabajar sin señal", steps: ["Registra igual que siempre: queda guardado en el teléfono.", "Cuando vuelva la señal, se envía solo."] },
    ],
    notes: ["No cierres sesión ni borres la app si tienes registros sin enviar."],
    related: ["tareas", "cuenta"],
  },
];

/** El recorrido completo, de la madre a la venta. Cada paso lleva a su tema. */
export const FARM_FLOW: { title: string; text: string; topic: string }[] = [
  { title: "Madre", text: "Registras la madre y su servicio.", topic: "madres" },
  { title: "Parto y destete", text: "Anotas los nacidos y, después, los destetados.", topic: "madres" },
  { title: "Lote", text: "Los lechones destetados forman un lote.", topic: "lotes" },
  { title: "Crecimiento", text: "Alimento, pesos y tratamientos del lote.", topic: "alimento" },
  { title: "Venta", text: "Eliges el lote y lo vendes.", topic: "venta-simple" },
  { title: "Ganancia", text: "Ves cuánto dejó cada lote.", topic: "reportes" },
];

export const GLOSSARY: { term: string; meaning: string }[] = [
  { term: "Ciclo", meaning: "La vuelta completa de una madre: servicio, parto y destete." },
  { term: "Servicio", meaning: "Cuando la madre se cruza con un verraco o se insemina." },
  { term: "Destete", meaning: "Cuando los lechones se separan de la madre." },
  { term: "Lote", meaning: "Un grupo de cerdos que crece junto y se maneja como uno solo." },
  { term: "Cría, recría y engorde", meaning: "Las etapas del cerdo después del destete, hasta llegar al peso de venta." },
  { term: "Primeriza", meaning: "Una hembra que todavía no tuvo su primer servicio." },
  { term: "Baja", meaning: "Un animal que sale de la granja por muerte o descarte." },
  { term: "Ganancia diaria", meaning: "Cuántos gramos sube de peso cada cerdo por día." },
  { term: "Conversión alimenticia", meaning: "Kilos de alimento para que el cerdo suba un kilo. Mientras más baja, mejor." },
  { term: "Retiro", meaning: "Días que hay que esperar para vender un animal después de medicarlo." },
  { term: "Cuarentena", meaning: "Tiempo que un animal nuevo pasa separado, por si trae una enfermedad." },
  { term: "Insumo", meaning: "Todo lo que se guarda y se gasta: alimento, remedios, herramientas." },
  { term: "Stock", meaning: "La cantidad que queda de algo en el almacén." },
  { term: "GMA", meaning: "La guía de movimiento animal: el papel que pide SENASAG para trasladar cerdos." },
  { term: "Merma", meaning: "El peso que se pierde en el viaje o en el matadero." },
  { term: "Liquidación", meaning: "El cálculo final de lo que paga el matadero, con su propio peso." },
  { term: "Margen", meaning: "Lo que queda de una venta después de restar los costos." },
];

export function helpTopic(key: string): HelpTopic | undefined {
  return HELP_TOPICS.find((t) => t.key === key);
}

/** Tema que explica la pantalla actual: gana la ruta más larga que coincida. */
export function helpTopicForPath(pathname: string): HelpTopic | undefined {
  let best: { topic: HelpTopic; length: number } | undefined;
  for (const topic of HELP_TOPICS) {
    for (const url of [topic.url, ...(topic.alsoFor ?? [])]) {
      if (!url || !(pathname === url || pathname.startsWith(url + "/"))) continue;
      if (!best || url.length > best.length) best = { topic, length: url.length };
    }
  }
  return best?.topic;
}
