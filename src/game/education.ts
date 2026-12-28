import {
  ConceptId,
  GameState,
  NUMBER_PIPS,
  RESOURCE_META,
  RESOURCE_TYPES,
  ResourceType,
  TerrainType,
} from './types';

export interface ConceptEntry {
  id: ConceptId;
  title: string;
  category: 'Ciberseguridad' | 'Infraestructura' | 'Arquitectura';
  summary: string;
  tip: string;
}

export const CONCEPTS: Record<ConceptId, ConceptEntry> = {
  nodo: {
    id: 'nodo',
    title: 'Nodo de Red',
    category: 'Infraestructura',
    summary: 'Un punto de presencia o servidor que recibe y distribuye recursos de los hexágonos adyacentes.',
    tip: 'Distribuir Nodos entre varios números reduce el riesgo de quedarte sin producción.',
  },
  cluster: {
    id: 'cluster',
    title: 'Clúster de Alta Disponibilidad',
    category: 'Arquitectura',
    summary: 'Agrupación de servidores que duplica la capacidad de producción y tolerancia a fallos (+2 PV).',
    tip: 'Escalar vertical/horizontalmente los nodos mejor ubicados maximiza el retorno.',
  },
  enlace: {
    id: 'enlace',
    title: 'Enlace de Fibra Óptica',
    category: 'Infraestructura',
    summary: 'Conexión física o lógica que interconecta tus nodos y abre rutas hacia puertos o nuevos sectores.',
    tip: 'Mantener redundancia en tus rutas evita que un rival corte tu Backbone.',
  },
  ddos: {
    id: 'ddos',
    title: 'Ataque DDoS',
    category: 'Ciberseguridad',
    summary: 'Denegación de servicio distribuida: satura un nodo o servicio hasta bloquear su operación.',
    tip: 'No acumules >7 cartas sin protección; limita el impacto de incidentes masivos.',
  },
  firewall: {
    id: 'firewall',
    title: 'Firewall Activo',
    category: 'Ciberseguridad',
    summary: 'Sistema de filtrado y defensa perimetral que mitiga tráfico malicioso y te permite responder.',
    tip: 'Jugar 3 Firewalls te otorga el Mayor SOC (+2 PV).',
  },
  iso: {
    id: 'iso',
    title: 'Certificación ISO 27001 / Zero-Trust',
    category: 'Ciberseguridad',
    summary: 'Estándar de gestión de seguridad y principio de "nunca confíes, siempre verifica".',
    tip: 'Las certificaciones valen +1 PV oculto hasta alcanzar la victoria.',
  },
  tendido: {
    id: 'tendido',
    title: 'Tendido Rápido (IaC)',
    category: 'Arquitectura',
    summary: 'Despliegue ágil de infraestructura como código que levanta dos enlaces de forma inmediata.',
    tip: 'Úsalo para asegurar un puerto o disputar el Backbone Más Largo.',
  },
  overclock: {
    id: 'overclock',
    title: 'Overclocking / Auto-Scaling',
    category: 'Infraestructura',
    summary: 'Incremento temporal de capacidad para cubrir picos puntuales de demanda.',
    tip: 'Ideal para conseguir exactamente los recursos que te faltan para un Clúster.',
  },
  monopolio: {
    id: 'monopolio',
    title: 'Monopolio Cloud (Vendor Lock-in)',
    category: 'Arquitectura',
    summary: 'Concentración de un recurso clave en un único proveedor, afectando a todo el ecosistema.',
    tip: 'Observa los recursos que acaban de cobrar los rivales antes de jugarlo.',
  },
  backbone: {
    id: 'backbone',
    title: 'Backbone de Red',
    category: 'Infraestructura',
    summary: 'La troncal principal de alta capacidad que transporta el tráfico entre nodos (+2 PV con 5+ enlaces).',
    tip: 'Un nodo rival sobre tu ruta divide tu Backbone en dos tramos.',
  },
  soc: {
    id: 'soc',
    title: 'SOC (Centro de Operaciones de Seguridad)',
    category: 'Ciberseguridad',
    summary: 'Equipo y procesos dedicados a monitorear, detectar y responder ante amenazas (+2 PV con 3+ Firewalls).',
    tip: 'La defensa activa también desbloquea ventaja estratégica.',
  },
  puerto: {
    id: 'puerto',
    title: 'Punto de Intercambio (IXP / Puerto)',
    category: 'Infraestructura',
    summary: 'Infraestructura donde las redes intercambian tráfico a mejores tasas (3:1 o 2:1).',
    tip: 'Conectar un puerto 2:1 de un recurso abundante reduce tu dependencia del comercio.',
  },
  fibra: {
    id: 'fibra',
    title: 'Fibra Óptica',
    category: 'Infraestructura',
    summary: 'Medio de transmisión de baja latencia esencial para enlaces y nuevos nodos.',
    tip: 'Fundamental durante la expansión temprana.',
  },
  silicio: {
    id: 'silicio',
    title: 'Silicio y Microchips',
    category: 'Infraestructura',
    summary: 'Base de procesadores, switches y controladores de red.',
    tip: 'Combinado con Fibra permite desplegar Enlaces rápidamente.',
  },
  ancho: {
    id: 'ancho',
    title: 'Ancho de Banda',
    category: 'Infraestructura',
    summary: 'Capacidad máxima de transferencia de datos en un periodo de tiempo.',
    tip: 'Requerido para Nodos y Cartas de Desarrollo.',
  },
  energia: {
    id: 'energia',
    title: 'Energía y Refrigeración',
    category: 'Infraestructura',
    summary: 'El soporte vital de todo centro de datos: alimentación eléctrica continua.',
    tip: 'Es el recurso más versátil: se usa en Nodos, Clústeres y Desarrollo.',
  },
  cripto: {
    id: 'cripto',
    title: 'Cripto / GPU',
    category: 'Infraestructura',
    summary: 'Potencia de cómputo especializada para cifrado, IA y cargas intensivas.',
    tip: 'Necesitarás 3 unidades por cada mejora a Clúster.',
  },
  blackhole: {
    id: 'blackhole',
    title: 'Blackhole (Null Route)',
    category: 'Ciberseguridad',
    summary: 'Ruta donde se descarta el tráfico sospechoso para proteger el resto de la red.',
    tip: 'El Bot DDoS inicia aquí y bloquea el hexágono al que se mueva.',
  },
};

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanation: string;
  conceptId: ConceptId;
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q-ddos',
    question: '¿Cuál es la medida más efectiva para mitigar un ataque DDoS volumétrico?',
    options: [
      'Aumentar el brillo del monitor del servidor',
      'Filtrado en el borde (CDN/WAF) y límite de tasa (rate limiting)',
      'Desactivar los registros (logs) del sistema',
    ],
    correctIndex: 1,
    explanation: 'El rate limiting y el filtrado distribuido en el borde absorben el tráfico malicioso antes de saturar el origen.',
    conceptId: 'ddos',
  },
  {
    id: 'q-zerotrust',
    question: '¿Qué principio define el modelo de seguridad Zero-Trust?',
    options: [
      'Confiar automáticamente en toda la red interna',
      'No confiar por defecto y verificar siempre identidad y contexto',
      'Eliminar todas las contraseñas de la organización',
    ],
    correctIndex: 1,
    explanation: 'Zero-Trust exige autenticación, autorización y mínimo privilegio en cada petición, dentro o fuera de la red.',
    conceptId: 'iso',
  },
  {
    id: 'q-backup',
    question: 'En la regla de copias de seguridad 3-2-1 contra ransomware, ¿qué significa el "1"?',
    options: [
      '1 copia almacenada fuera de línea o en otra ubicación (offsite)',
      '1 solo administrador con la clave maestra',
      '1 copia guardada en la misma carpeta del servidor',
    ],
    correctIndex: 0,
    explanation: 'Tener 3 copias, en 2 medios distintos y 1 offsite/inmutable protege frente a cifrado o desastres físicos.',
    conceptId: 'firewall',
  },
  {
    id: 'q-soc',
    question: '¿Cuál es la función principal de un SOC (Security Operations Center)?',
    options: [
      'Diseñar campañas de marketing digital',
      'Monitorear, detectar, analizar y responder a incidentes de seguridad',
      'Comprar dominios web más baratos',
    ],
    correctIndex: 1,
    explanation: 'Un SOC centraliza la visibilidad (SIEM/EDR) para acortar el tiempo de detección y contención de ataques.',
    conceptId: 'soc',
  },
  {
    id: 'q-least-priv',
    question: '¿Por qué es clave el principio de "mínimo privilegio" (PoLP)?',
    options: [
      'Hace que los servidores consuman menos electricidad',
      'Reduce el radio de impacto si una cuenta o servicio es comprometido',
      'Evita tener que actualizar el sistema operativo',
    ],
    correctIndex: 1,
    explanation: 'Si un atacante roba credenciales con permisos mínimos, no podrá escalar fácilmente ni acceder a toda la infraestructura.',
    conceptId: 'iso',
  },
  {
    id: 'q-tls',
    question: '¿Qué protege principalmente el protocolo TLS/HTTPS?',
    options: [
      'La confidencialidad e integridad de los datos en tránsito',
      'Evita el desgaste físico del disco duro',
      'Bloquea correos de spam antes de redactarlos',
    ],
    correctIndex: 0,
    explanation: 'TLS cifra las comunicaciones y autentica al servidor, impidiendo ataques Man-in-the-Middle.',
    conceptId: 'enlace',
  },
  {
    id: 'q-cluster',
    question: '¿Qué ventaja clave aporta desplegar un servicio en un clúster multi-zona?',
    options: [
      'Elimina la necesidad de hacer pruebas de software',
      'Alta disponibilidad y tolerancia a fallos si cae un datacenter',
      'Duplica la latencia de los usuarios locales',
    ],
    correctIndex: 1,
    explanation: 'Replicar nodos en distintas zonas de disponibilidad evita puntos únicos de fallo (SPOF).',
    conceptId: 'cluster',
  },
  {
    id: 'q-blackhole',
    question: '¿Para qué se usa una ruta "Blackhole" (null route) en redes?',
    options: [
      'Acelerar la descarga de vídeos en 4K',
      'Descartar tráfico malicioso sin afectar a otros servicios legítimos',
      'Guardar contraseñas en texto plano',
    ],
    correctIndex: 1,
    explanation: 'El enrutamiento blackhole desvía paquetes de un ataque para evitar que saturen enlaces críticos.',
    conceptId: 'blackhole',
  },
  {
    id: 'q-iac',
    question: '¿Qué beneficio ofrece la Infraestructura como Código (IaC)?',
    options: [
      'Despliegues reproducibles, auditables y rápidos mediante plantillas',
      'Impedir cualquier tipo de automatización',
      'Sustituir los backups por hojas de cálculo',
    ],
    correctIndex: 0,
    explanation: 'Definir redes y servidores en código reduce errores humanos y facilita recuperar entornos ante fallos.',
    conceptId: 'tendido',
  },
  {
    id: 'q-lockin',
    question: '¿Qué riesgo describe el término "Vendor Lock-in" en la nube?',
    options: [
      'Que el proveedor actualice sus servidores de madrugada',
      'Dificultad y alto coste para migrar a otro proveedor por dependencia tecnológica',
      'Tener demasiados usuarios simultáneos en la web',
    ],
    correctIndex: 1,
    explanation: 'Usar estándares abiertos y arquitectura desacoplada mitiga la dependencia excesiva de un solo proveedor.',
    conceptId: 'monopolio',
  },
];

export type CloudEventId =
  | 'pico_trafico'
  | 'auditoria_iso'
  | 'eficiencia_solar'
  | 'actualizacion_bgp'
  | 'edge_cdn'
  | 'parche_zero_day'
  | 'reciclaje_silicio'
  | 'adopcion_ipv6';

export interface CloudEventDef {
  id: CloudEventId;
  title: string;
  description: string;
  lesson: string;
  effectLabel: string;
  conceptId: ConceptId;
}

export const CLOUD_EVENTS: CloudEventDef[] = [
  {
    id: 'pico_trafico',
    title: 'Pico de Tráfico Global',
    description: 'La demanda se dispara en todo el ecosistema. Cada arquitecto con al menos 1 Clúster recibe +1 Ancho de Banda.',
    lesson: 'La elasticidad permite absorber picos repentinos sin degradar el servicio.',
    effectLabel: '+1 Ancho Banda (por tener Clúster)',
    conceptId: 'ancho',
  },
  {
    id: 'auditoria_iso',
    title: 'Auditoría ISO 27001 Superada',
    description: 'Los equipos con al menos 1 Firewall Activo jugado reciben +1 Cripto/GPU por buenas prácticas.',
    lesson: 'Las auditorías periódicas detectan brechas antes que los atacantes.',
    effectLabel: '+1 Cripto/GPU (con 1+ Firewall)',
    conceptId: 'iso',
  },
  {
    id: 'eficiencia_solar',
    title: 'Eficiencia en Granja Solar',
    description: 'Mejora energética global: todos los jugadores obtienen +1 Energía.',
    lesson: 'Optimizar el PUE (eficiencia eléctrica) reduce costes y huella de carbono del datacenter.',
    effectLabel: '+1 Energía (todos)',
    conceptId: 'energia',
  },
  {
    id: 'actualizacion_bgp',
    title: 'Optimización de Rutas BGP',
    description: 'Quien tenga la ruta más larga (3+ enlaces) recibe +1 Fibra para reforzar su troncal.',
    lesson: 'Un enrutamiento BGP limpio previene bucles, secuestros de prefijos y latencia innecesaria.',
    effectLabel: '+1 Fibra (con 3+ enlaces)',
    conceptId: 'backbone',
  },
  {
    id: 'edge_cdn',
    title: 'Expansión de Puntos de Intercambio',
    description: 'Todos los jugadores conectados a un Puerto reciben +1 recurso aleatorio.',
    lesson: 'El peering directo en IXP mejora la velocidad y abarata el tránsito de datos.',
    effectLabel: '+1 recurso aleatorio (con Puerto)',
    conceptId: 'puerto',
  },
  {
    id: 'parche_zero_day',
    title: 'Parche Crítico Zero-Day',
    description: 'Alerta preventiva: todos los jugadores ganan +1 Silicio para actualizar controladores.',
    lesson: 'La gestión ágil de parches es una de las defensas con mejor relación coste-impacto.',
    effectLabel: '+1 Silicio (todos)',
    conceptId: 'silicio',
  },
  {
    id: 'reciclaje_silicio',
    title: 'Renovación de Racks GPU',
    description: 'El jugador con menos Puntos de Victoria (empate incluido) recibe +1 Cripto/GPU de impulso.',
    lesson: 'El acceso equitativo a cómputo evita que las redes pequeñas queden obsoletas.',
    effectLabel: '+1 Cripto/GPU (rezagados)',
    conceptId: 'cripto',
  },
  {
    id: 'adopcion_ipv6',
    title: 'Adopción Masiva de IPv6',
    description: 'Nuevo espacio de direcciones disponible: todos reciben +1 Ancho de Banda.',
    lesson: 'IPv6 resuelve el agotamiento de IPv4 y simplifica el enrutamiento extremo a extremo.',
    effectLabel: '+1 Ancho Banda (todos)',
    conceptId: 'fibra',
  },
];

export const TERRAIN_COLORBLIND_CODE: Record<TerrainType, string> = {
  fibra: 'F',
  silicio: 'S',
  ancho: 'B',
  energia: 'E',
  cripto: 'G',
  blackhole: 'Ø',
};

/**
 * Exact 2d6 theoretical probability table (out of 36 outcomes).
 */
export const DICE_THEORETICAL_COUNT: Record<number, number> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  7: 6,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
};

export function diceProbabilityPct(num: number): number {
  const ways = DICE_THEORETICAL_COUNT[num] ?? 0;
  return Number(((ways / 36) * 100).toFixed(1));
}

export interface VertexAnalysis {
  vertexId: number;
  totalPips: number;
  chanceAnyPct: number; // % chance of producing on any single roll (unique numbers!)
  expectedCardsPerTurn: number;
  resourcesCovered: ResourceType[];
  missingResourcesForPlayer: ResourceType[];
  portLabel: string | null;
}

/**
 * Computes exact live probability analysis for placing a Nodo on a given vertex.
 */
export function calculateVertexProbabilityAnalysis(
  state: GameState,
  playerId: number,
  vertexId: number
): VertexAnalysis {
  const v = state.board.vertices[vertexId];
  let totalPips = 0;
  const uniqueTokens = new Set<number>();
  const resourcesSet = new Set<ResourceType>();

  v.hexIds.forEach((hId) => {
    const h = state.board.hexes[hId];
    if (h.terrain === 'blackhole' || h.numberToken === null) return;
    const pips = NUMBER_PIPS[h.numberToken] ?? 0;
    totalPips += pips;
    uniqueTokens.add(h.numberToken);
    resourcesSet.add(h.terrain);
  });

  // Exact chance of producing at least 1 resource on a single 2d6 roll (sum of distinct token ways / 36)
  let waysAny = 0;
  uniqueTokens.forEach((tok) => {
    waysAny += DICE_THEORETICAL_COUNT[tok] ?? 0;
  });

  // What resources the player already covers (including this candidate vertex)
  const coveredAfter = new Set<ResourceType>(resourcesSet);
  Object.entries(state.buildings).forEach(([vStr, b]) => {
    if (b.playerId !== playerId) return;
    state.board.vertices[Number(vStr)].hexIds.forEach((hId) => {
      const h = state.board.hexes[hId];
      if (h.terrain !== 'blackhole') coveredAfter.add(h.terrain);
    });
  });

  const missingResourcesForPlayer = RESOURCE_TYPES.filter((r) => !coveredAfter.has(r));

  let portLabel: string | null = null;
  if (v.portId !== null) {
    const port = state.board.ports[v.portId];
    portLabel =
      port.type === 'generic'
        ? 'Puerto 3:1 Genérico'
        : `Puerto 2:1 ${RESOURCE_META[port.type].label}`;
  }

  return {
    vertexId,
    totalPips,
    chanceAnyPct: Number(((waysAny / 36) * 100).toFixed(1)),
    expectedCardsPerTurn: Number((totalPips / 36).toFixed(2)),
    resourcesCovered: Array.from(resourcesSet),
    missingResourcesForPlayer,
    portLabel,
  };
}
