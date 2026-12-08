export type DiagnosticResult = {
  title: string;
  causes: string[];
  check: string[];
  actions: string[];
};

export type DiagnosticNode =
  | { id: string; question: string; hint?: string; options: { label: string; next: string }[] }
  | { id: string; result: DiagnosticResult };

export type DiagnosticProblem = {
  id: string;
  title: string;
  description: string;
  /** Indicador de la granja que se resalta junto al problema (ver DiagnosticPage). */
  metric?: "RETURN_TO_HEAT" | "ABORTION" | "NOT_PREGNANT" | "preWeaningMortalityPct";
  root: string;
  nodes: Record<string, DiagnosticNode>;
};

const LAB = "Si se repite o afecta a varias madres, envía muestras (fetos, placenta, sangre) a un laboratorio veterinario.";

export const DIAGNOSTIC_PROBLEMS: DiagnosticProblem[] = [
  {
    id: "return-to-heat",
    title: "Madres que repiten celo o no quedan preñadas",
    description: "Servidas que vuelven a celo o no confirman la preñez.",
    metric: "RETURN_TO_HEAT",
    root: "q1",
    nodes: {
      q1: {
        id: "q1",
        question: "¿Cuándo vuelven a celo después del servicio?",
        options: [
          { label: "A los 18–24 días (regular)", next: "regular" },
          { label: "A los 25–35 días o de forma irregular", next: "irregular" },
          { label: "No muestran celo después del destete (más de 10 días)", next: "anestro" },
        ],
      },
      regular: {
        id: "regular",
        result: {
          title: "Falla de fecundación",
          causes: [
            "Servicio o inseminación fuera del momento óptimo del celo",
            "Semen o verraco con baja fertilidad",
            "Madre en mala condición corporal al servicio",
          ],
          check: [
            "Cuántas horas después de iniciado el celo se hizo el servicio",
            "Desempeño del verraco (ver reporte de verracos en Reportes)",
            "Si la falla se concentra en un verraco o en un grupo de servicio",
          ],
          actions: [
            "Servir a las 12 y 24 h del inicio del celo (doble servicio)",
            "Revisar libido y calidad del semen del verraco, descansarlo si abusa del servicio",
            "Servir solo madres con buena condición corporal",
          ],
        },
      },
      irregular: {
        id: "irregular",
        result: {
          title: "Mortalidad embrionaria tardía",
          causes: [
            "Estrés por calor en las 3 primeras semanas",
            "Estrés de manejo: mezclar o mover grupos entre los días 3 y 30",
            "Micotoxinas en el alimento (zearalenona)",
            "Infecciones reproductivas (parvovirus, leptospirosis)",
          ],
          check: [
            "Temperatura y ventilación de las jaulas de gestación",
            "Si hubo movimientos o peleas en el grupo tras el servicio",
            "Estado y almacenamiento del alimento (humedad, moho)",
            "Calendario de vacunación de reproductoras",
          ],
          actions: [
            "No mover ni mezclar madres durante el primer mes de gestación",
            "Mejorar sombra, ventilación y agua en época de calor",
            "Revisar el alimento y cambiarlo si hay moho",
            LAB,
          ],
        },
      },
      anestro: {
        id: "anestro",
        result: {
          title: "Anestro posdestete",
          causes: [
            "Pérdida de peso excesiva durante la lactancia",
            "Primerizas con poco desarrollo",
            "Calor intenso o lactancias muy largas",
            "Micotoxinas en el alimento",
          ],
          check: [
            "Condición corporal al destete y consumo de alimento en lactancia",
            "Edad y peso de las primerizas al primer servicio",
            "Si ocurre sobre todo en la época calurosa",
          ],
          actions: [
            "Aumentar el consumo de alimento en lactancia (varias comidas, agua fresca)",
            "Ofrecer alimento extra antes del servicio (flushing)",
            "Poner a la madre cerca del verraco para estimular el celo",
          ],
        },
      },
    },
  },
  {
    id: "abortions",
    title: "Abortos",
    description: "Madres que pierden la camada antes de parir.",
    metric: "ABORTION",
    root: "q1",
    nodes: {
      q1: {
        id: "q1",
        question: "¿Cuántas madres abortaron en las últimas semanas?",
        options: [
          { label: "Una sola madre, aislada", next: "single" },
          { label: "Varias madres en poco tiempo", next: "q2" },
        ],
      },
      single: {
        id: "single",
        result: {
          title: "Causa individual",
          causes: [
            "Fiebre o infección urinaria de la madre",
            "Golpes, peleas o resbalones",
            "Estrés fuerte puntual (calor, transporte)",
          ],
          check: [
            "Temperatura y estado general de la madre",
            "Secreción vaginal o infección urinaria",
            "Si hubo peleas o cambios de corral",
          ],
          actions: [
            "Tratar a la madre según indique el veterinario",
            "Registrar la pérdida como Aborto en su ciclo",
            "Vigilar a las demás madres del grupo por si aparecen más casos",
          ],
        },
      },
      q2: {
        id: "q2",
        question: "¿En qué momento de la gestación ocurren?",
        hint: "Usa los días de gestación del ciclo de cada madre.",
        options: [
          { label: "Antes de los 35 días", next: "early" },
          { label: "Entre los 35 y 90 días", next: "mid" },
          { label: "Después de los 90 días", next: "late" },
        ],
      },
      early: {
        id: "early",
        result: {
          title: "Brote de pérdida temprana",
          causes: ["Parvovirus", "Leptospirosis", "Calor o estrés generalizado", "Micotoxinas en el alimento"],
          check: ["Vacunación contra parvovirus y leptospira al día", "Alimento y condiciones de calor"],
          actions: ["Revisar y reforzar el calendario sanitario", "Cambiar el lote de alimento sospechoso", LAB],
        },
      },
      mid: {
        id: "mid",
        result: {
          title: "Brote de aborto a media gestación",
          causes: ["Leptospirosis", "PRRS", "Erisipela", "Micotoxinas"],
          check: [
            "Fiebre, falta de apetito o manchas en la piel en las madres",
            "Presencia de roedores o aguas estancadas (leptospira)",
            "Compra reciente de animales sin cuarentena",
          ],
          actions: ["Aislar a las madres afectadas", "Control de roedores y desinfección", "Consultar al veterinario para vacunar", LAB],
        },
      },
      late: {
        id: "late",
        result: {
          title: "Brote de aborto tardío",
          causes: ["PRRS", "Leptospirosis", "Erisipela", "Calor extremo o fiebre alta"],
          check: [
            "Nacidos muertos, momificados o lechones débiles junto con los abortos",
            "Fiebre en las madres antes del aborto",
            "Si coincide con un cambio de alimento o una ola de calor",
          ],
          actions: ["Aislar las madres afectadas y a las recién paridas", "Reforzar bioseguridad: botas, ropa y visitas", LAB],
        },
      },
    },
  },
  {
    id: "stillborn",
    title: "Muchos mortinatos o momias",
    description: "Partos con muchos lechones nacidos muertos o momificados.",
    root: "q1",
    nodes: {
      q1: {
        id: "q1",
        question: "¿Qué predomina en los partos afectados?",
        options: [
          { label: "Lechones recién muertos, de aspecto normal", next: "fresh" },
          { label: "Lechones momificados (secos, oscuros)", next: "mummies" },
        ],
      },
      fresh: {
        id: "fresh",
        result: {
          title: "Mortinatos frescos",
          causes: [
            "Parto largo por falta de fuerza o condición corporal inadecuada",
            "Madres muy viejas o muy gordas",
            "Falta de atención al parto",
          ],
          check: [
            "Duración del parto y número de lechones",
            "Edad y condición de las madres afectadas",
            "Si se asiste el parto y quién lo vigila",
          ],
          actions: [
            "Vigilar el parto y asistir si hay pausas largas, con el veterinario",
            "Manejar la condición corporal en la última etapa de gestación",
            "Descartar a las madres con muchos partos y camadas pequeñas",
          ],
        },
      },
      mummies: {
        id: "mummies",
        result: {
          title: "Momias",
          causes: [
            "Parvovirus (causa muy frecuente)",
            "PRRS u otras infecciones de la gestación",
            "En camadas muy grandes, algunas momias aisladas son normales",
          ],
          check: [
            "Si afecta sobre todo a primerizas",
            "Vacunación de parvovirus en reposición y madres",
            "Si hay también abortos o lechones débiles",
          ],
          actions: ["Vacunar a la reposición antes del primer servicio", "Registrar las momias en cada parto para ver la tendencia", LAB],
        },
      },
    },
  },
  {
    id: "preweaning-mortality",
    title: "Mortalidad alta de lechones antes del destete",
    description: "Se mueren muchos lechones durante la lactancia.",
    metric: "preWeaningMortalityPct",
    root: "q1",
    nodes: {
      q1: {
        id: "q1",
        question: "¿Cuándo se mueren los lechones?",
        options: [
          { label: "En los primeros 3 días", next: "early" },
          { label: "Entre el día 4 y el 14", next: "mid" },
          { label: "Cerca del destete", next: "late" },
        ],
      },
      early: {
        id: "early",
        result: {
          title: "Pérdidas por manejo al nacer",
          causes: [
            "Aplastamiento por la madre",
            "Frío (hipotermia) y bajo peso al nacer",
            "Falta de calostro en las primeras horas",
          ],
          check: [
            "Temperatura del nido o lámpara de los lechones",
            "Peso de los lechones al nacer",
            "Si los pequeños maman calostro en las primeras 6 horas",
          ],
          actions: [
            "Dar calor al nido y secar a los lechones",
            "Asegurar el calostro, ayudar a los débiles",
            "Igualar camadas o pasar lechones a una nodriza (función Nodriza)",
          ],
        },
      },
      mid: {
        id: "mid",
        result: {
          title: "Infecciones y diarreas de la primera quincena",
          causes: [
            "Diarrea por E. coli, rotavirus o coccidiosis",
            "Infección del ombligo o artritis",
            "Madre con poca leche o con fiebre después del parto",
          ],
          check: [
            "Color y olor de la diarrea y si afecta a toda la camada",
            "Limpieza y desinfección de las salas de parto",
            "Producción de leche y apetito de la madre",
          ],
          actions: [
            "Limpiar y desinfectar entre partos (todo dentro, todo fuera)",
            "Curar el ombligo al nacer",
            "Consultar al veterinario sobre tratamiento y vacunación de la madre",
          ],
        },
      },
      late: {
        id: "late",
        result: {
          title: "Pérdidas de la última etapa de lactancia",
          causes: [
            "Poca leche de la madre frente a camadas grandes",
            "Lechones sin acceso a alimento sólido",
            "Diarrea y estrés por manejo antes del destete",
          ],
          check: [
            "Peso de los lechones frente al número de lechones por madre",
            "Desde qué edad comen alimento sólido",
            "Si se mezclan camadas o se mueven corrales cerca del destete",
          ],
          actions: [
            "Ofrecer alimento sólido desde la segunda semana",
            "No sobrecargar la madre con más lechones de los que puede alimentar",
            "Evitar movimientos y mezclas en los días previos al destete",
          ],
        },
      },
    },
  },
  {
    id: "post-weaning",
    title: "Diarrea en lechones destetados",
    description: "Lotes con diarrea o mortalidad después del destete.",
    root: "q1",
    nodes: {
      q1: {
        id: "q1",
        question: "¿Cuánto tiempo después del destete aparece la diarrea?",
        options: [
          { label: "En la primera semana (días 3–7)", next: "stress" },
          { label: "Después de las 2 semanas", next: "later" },
        ],
      },
      stress: {
        id: "stress",
        result: {
          title: "Diarrea posdestete temprana",
          causes: [
            "Estrés del destete y cambio de alimento",
            "E. coli posdestete",
            "Poco consumo de agua o frío",
          ],
          check: [
            "Consumo de alimento y agua en los primeros días",
            "Temperatura del corral y corrientes de aire",
            "Si se mezclaron camadas",
          ],
          actions: [
            "Hacer el cambio de alimento de forma gradual",
            "Asegurar agua limpia y fresca, y calor suave",
            "No mezclar camadas ni sobrecargar corrales",
            "Consultar al veterinario sobre el tratamiento",
          ],
        },
      },
      later: {
        id: "later",
        result: {
          title: "Diarrea en la fase de recría",
          causes: [
            "Parásitos (coccidios, lombrices)",
            "Cambios de alimento o alimento contaminado",
            "Infecciones como salmonela o disentería",
          ],
          check: [
            "Si la diarrea tiene sangre o moco",
            "Plan de desparasitación del lote",
            "Estado del alimento y los bebederos",
          ],
          actions: ["Revisar la desparasitación en el calendario sanitario", "Limpiar bebederos y comederos", LAB],
        },
      },
    },
  },
];
