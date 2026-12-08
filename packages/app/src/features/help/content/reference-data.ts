// Cifras tomadas de FLUJO_ESTANDAR_BOLIVIA_COMPLETO.md (raíz del repo) — no modificar sin
// actualizar ese documento primero.

export type PhaseReferenceRow = {
  phase: string;
  ageRange?: string;
  weightRange?: string;
  duration?: string;
  dailyGainG?: number;
};

export const PHASE_REFERENCE: PhaseReferenceRow[] = [
  { phase: 'Reproducción', duration: 'Ciclo sexual 18-21 d + inseminación' },
  { phase: 'Preñez', duration: '114 días (±3)' },
  {
    phase: 'Maternidad (lechón)',
    ageRange: 'Nacimiento → 21-28 días',
    weightRange: '1.5 kg → 6-8 kg',
    duration: '21-28 días',
    dailyGainG: 250,
  },
  {
    phase: 'Cría',
    ageRange: '21-49 días',
    weightRange: '6-8 kg → 12-18 kg',
    duration: '28 días',
    dailyGainG: 250,
  },
  {
    phase: 'Recría',
    ageRange: '49-120 días',
    weightRange: '12-18 kg → 35-45 kg',
    duration: '51 días',
    dailyGainG: 450,
  },
  {
    phase: 'Engorde',
    ageRange: '120-160+ días',
    weightRange: '35-45 kg → 110-130 kg',
    duration: '40 días',
    dailyGainG: 650,
  },
];

export const TOTAL_CYCLE_REFERENCE = {
  label: 'Nacimiento → Venta',
  duration: '160 días (~5.3 meses)',
  avgDailyGainG: 400,
  saleWeightRange: '110-130 kg',
};

export type AlertThresholdGroup = {
  title: string;
  items: string[];
};

export const ALERT_THRESHOLDS = {
  mortality: {
    title: 'Mortalidad',
    items: [
      'Maternidad: 1+ muerte en un día (normal 0-1 por semana)',
      'Cría: 2+ muertes en un día',
      'Recría: 1+ muerte en un día (poco común)',
      'Engorde: 1+ muerte en un día',
    ],
  },
  consumption: {
    title: 'Consumo',
    items: [
      'Consumo del grupo baja 20%+ vs. promedio',
      'Sin registro de consumo en 48 horas',
    ],
  },
  weight: {
    title: 'Peso / Crecimiento',
    items: [
      'Peso individual 30%+ por debajo del esperado para la edad',
      'Grupo con crecimiento 50%+ más lento que el estándar',
    ],
  },
  health: {
    title: 'Salud',
    items: [
      'Síntomas visibles: tos, diarrea, letargo, cojera',
      'Temperatura anormal (si hay sensor)',
    ],
  },
  operational: {
    title: 'Operacionales',
    items: [
      'Falta de agua o alimento registrada',
      'Animal escapó',
      'Acceso de predador',
    ],
  },
} satisfies Record<string, AlertThresholdGroup>;

export const FARM_PARAMETERS_REFERENCE: { label: string; value: string }[] = [
  { label: 'Maternidad', value: '28 días (21-28 típico)' },
  { label: 'Edad de destete', value: '21 días (19-28 típico)' },
  { label: 'Cría', value: '28 días desde el destete' },
  { label: 'Edad de salida de recría', value: '120 días' },
  { label: 'Engorde', value: '40 días (35-50 típico)' },
  { label: 'Edad de venta', value: '160 días (155-180 típico)' },
  { label: 'Peso al destete', value: '7 kg (5-9 típico)' },
  { label: 'Peso de salida de recría', value: '40 kg (35-50 típico)' },
  { label: 'Peso de venta', value: '120 kg (110-140 típico)' },
  { label: 'Ganancia diaria — cría', value: '250 g/día (200-300 típico)' },
  { label: 'Ganancia diaria — recría', value: '450 g/día (400-500 típico)' },
  { label: 'Ganancia diaria — engorde', value: '650 g/día (600-800 típico)' },
  { label: 'Conversión alimenticia', value: '2.8 kg alimento / kg ganancia' },
  { label: 'Mortalidad esperada', value: '3.0% promedio' },
];

export const HEALTH_SYMPTOMS = ['Tos', 'Diarrea', 'Letargo', 'Cojera'];

export const SECURITY_CRITICAL_EVENTS: string[] = [
  'Muertes nocturnas',
  'Animal escapado',
  'Acceso de predador',
  'Cualquier evento fuera de lo normal durante la noche — reportar al gerente al amanecer',
];

export type StockMovementTypeRow = { type: string; label: string };

export const STOCK_MOVEMENT_TYPES: StockMovementTypeRow[] = [
  { type: 'ENTRY', label: 'Entrada' },
  { type: 'EXIT', label: 'Salida' },
  { type: 'ANIMAL_TREATMENT', label: 'Tratamiento individual' },
  { type: 'BATCH_TREATMENT', label: 'Tratamiento de lote' },
  { type: 'ADJUSTMENT', label: 'Ajuste' },
  { type: 'DISCARD', label: 'Descarte' },
  { type: 'TRANSFER', label: 'Transferencia entre almacenes' },
];

export const LOW_STOCK_CRITERIA =
  'Un ítem está en stock bajo cuando su cantidad actual es menor o igual al stock mínimo configurado para ese ítem.';
