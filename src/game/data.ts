import type { ContractId, Cost, EventId, IncidentId, Level, MeasureId, Resource, Shield } from './types';

export const RESOURCES: Resource[] = ['fibra', 'energia', 'hardware', 'software', 'personal'];

export const RES: Record<Resource, { name: string; color: string; fill: string; text: string }> = {
  fibra: { name: 'Fibra', color: '#4ade80', fill: '#14432c', text: 'El cable que une los nodos. Hace falta para tender enlaces.' },
  energia: { name: 'Energía', color: '#fde047', fill: '#54410f', text: 'Sin electricidad ni refrigeración no hay centro de datos.' },
  hardware: { name: 'Hardware', color: '#fb923c', fill: '#5a2a12', text: 'Servidores, discos y equipos de red.' },
  software: { name: 'Software', color: '#7dd3fc', fill: '#123c5c', text: 'Sistemas, aplicaciones y licencias.' },
  personal: { name: 'Personal', color: '#d8b4fe', fill: '#3b2560', text: 'Las personas que instalan, vigilan y reparan la red.' },
};

/** Cada empresa se distingue por color y por forma */
export const TEAMS = [
  { color: '#22d3ee', shape: 'círculo' },
  { color: '#fb7185', shape: 'cuadrado' },
  { color: '#facc15', shape: 'triángulo' },
  { color: '#e2e8f0', shape: 'rombo' },
] as const;

export const COST: Record<'link' | 'site' | 'cpd' | 'measure' | 'repair', Cost> = {
  link: { fibra: 1, personal: 1 },
  site: { hardware: 1, energia: 1, software: 1 },
  cpd: { hardware: 2, energia: 1, fibra: 1, personal: 1 },
  measure: { software: 2, personal: 1 },
  repair: { software: 1, personal: 1 },
};

export const LEVELS: Record<Level, string> = { junior: 'Júnior', senior: 'Sénior', arquitecto: 'Experta' };
export const TARGETS: { value: number; label: string }[] = [
  { value: 9, label: 'Corta' },
  { value: 13, label: 'Normal' },
  { value: 17, label: 'Larga' },
];

export const MEASURE_IDS: MeasureId[] = ['mfa', 'filtro', 'copias', 'sai', 'parches'];

export const MEASURES: Record<MeasureId, { name: string; text: string }> = {
  mfa: { name: 'Doble factor', text: 'Pide una segunda prueba al entrar. Una contraseña robada deja de ser suficiente.' },
  filtro: { name: 'Filtrado anti-DDoS', text: 'Desvía y descarta el tráfico de ataque antes de que sature la conexión.' },
  copias: { name: 'Copias 3-2-1', text: 'Tres copias, en dos soportes distintos y una fuera de la oficina.' },
  sai: { name: 'SAI y generador', text: 'La batería cubre los primeros minutos y el generador, el resto del apagón.' },
  parches: { name: 'Gestión de parches', text: 'Un calendario para probar e instalar las actualizaciones, con prioridad para las urgentes.' },
};

/** El número del doble decide el incidente */
export const INCIDENT_BY_DIE: IncidentId[] = ['phishing', 'ddos', 'ransomware', 'corte', 'apagon', 'vulnerabilidad'];

export const INCIDENTS: Record<IncidentId, { name: string; shield: Shield; effect: string; lesson: string }> = {
  phishing: { name: 'Phishing', shield: 'mfa', effect: 'Pierde 2 recursos al azar.', lesson: 'Un correo falso roba contraseñas. Con doble factor, quien las tiene no puede entrar solo con ellas.' },
  ddos: { name: 'Ataque DDoS', shield: 'filtro', effect: 'Pierde su próxima producción.', lesson: 'Miles de equipos piden a la vez hasta saturar el servicio. Se frena filtrando antes de que el tráfico llegue.' },
  ransomware: { name: 'Ransomware', shield: 'copias', effect: 'Pierde la mitad de sus recursos.', lesson: 'Cifra los datos y pide un rescate. Con una copia fuera de su alcance se recupera la actividad sin pagar.' },
  corte: { name: 'Corte de fibra', shield: 'anillo', effect: 'Gasta toda su Fibra en la reparación.', lesson: 'Una excavadora parte el cable. Si la red forma un anillo, el tráfico da la vuelta por el otro lado.' },
  apagon: { name: 'Apagón', shield: 'sai', effect: 'Pierde toda su Energía.', lesson: 'El SAI mantiene los equipos encendidos hasta que arranca el generador o se apagan con orden.' },
  vulnerabilidad: { name: 'Vulnerabilidad crítica', shield: 'parches', effect: 'Su mejor nodo queda comprometido y no produce hasta repararlo.', lesson: 'Cuando se publica un fallo grave, los ataques llegan en días o en horas. Gana quien ya sabe cómo actualizar.' },
};

export const SHIELD_NAME: Record<Shield, string> = { ...(Object.fromEntries(MEASURE_IDS.map((m) => [m, MEASURES[m].name])) as Record<MeasureId, string>), anillo: 'Anillo' };

export const CONTRACTS: Record<ContractId, { name: string; needs: Shield; cost: Cost; pv: number; why: string }> = {
  hospital: { name: 'Hospital', needs: 'copias', cost: { hardware: 2, software: 1, personal: 1 }, pv: 2, why: 'Las historias clínicas no se pueden perder.' },
  banco: { name: 'Banco', needs: 'mfa', cost: { software: 2, personal: 2 }, pv: 2, why: 'Una contraseña robada no debe bastar para mover dinero.' },
  tienda: { name: 'Tienda en línea', needs: 'filtro', cost: { software: 1, hardware: 1 }, pv: 1, why: 'Si la web cae en rebajas, se pierden las ventas.' },
  ayuntamiento: { name: 'Ayuntamiento', needs: 'parches', cost: { software: 1, personal: 1 }, pv: 1, why: 'Muchos trámites dependen de equipos antiguos que hay que mantener al día.' },
  universidad: { name: 'Universidad', needs: 'mfa', cost: { fibra: 2, personal: 1 }, pv: 1, why: 'Miles de cuentas de estudiantes son un objetivo fácil para el phishing.' },
  videojuegos: { name: 'Videojuego en línea', needs: 'filtro', cost: { fibra: 2, hardware: 2 }, pv: 2, why: 'Los servidores de juego reciben ataques DDoS a menudo.' },
  prensa: { name: 'Periódico', needs: 'filtro', cost: { software: 2, energia: 1 }, pv: 1, why: 'Hay quien intenta silenciar una noticia tirando la web.' },
  logistica: { name: 'Empresa de transporte', needs: 'copias', cost: { fibra: 1, energia: 2 }, pv: 1, why: 'Sin los datos de reparto, los camiones no saben adónde ir.' },
  aguas: { name: 'Compañía de aguas', needs: 'sai', cost: { energia: 2, hardware: 2 }, pv: 2, why: 'Las bombas y su control no pueden pararse por un apagón.' },
  aseguradora: { name: 'Aseguradora', needs: 'parches', cost: { software: 2, energia: 1, personal: 1 }, pv: 2, why: 'Guarda datos personales y un fallo sin corregir los expone.' },
  laboratorio: { name: 'Laboratorio', needs: 'sai', cost: { energia: 1, hardware: 1 }, pv: 1, why: 'Un corte de luz echa a perder un cálculo de semanas.' },
  emergencias: { name: 'Servicio de emergencias', needs: 'anillo', cost: { fibra: 2, personal: 2 }, pv: 2, why: 'Un solo cable cortado no puede dejar sin línea a quien pide ayuda.' },
};

export const EVENTS: Record<EventId, { name: string; text: string; lesson: string }> = {
  pico: { name: 'Pico de tráfico', text: 'Quien tenga un CPD recibe 1 Software.', lesson: 'Tener capacidad de sobra permite atender una subida repentina de visitas.' },
  auditoria: { name: 'Auditoría superada', text: 'Quien tenga 2 medidas de seguridad o más recibe 1 Personal.', lesson: 'Una auditoría busca los fallos antes de que los encuentre un atacante.' },
  solar: { name: 'Paneles solares', text: 'Todos reciben 1 Energía.', lesson: 'El PUE compara la energía total de un centro de datos con la que usan sus equipos. Cuanto más cerca de 1, mejor.' },
  rutas: { name: 'Rutas optimizadas', text: 'Quien tenga más enlaces recibe 1 Fibra. Si hay empate, todos los empatados.', lesson: 'BGP es el protocolo con el que las redes de Internet se anuncian qué caminos conocen.' },
  intercambio: { name: 'Nuevo acuerdo de tránsito', text: 'Quien tenga un nodo en un punto neutro recibe 1 Hardware.', lesson: 'En un punto neutro (IXP) las redes se conectan entre sí y se ahorran intermediarios.' },
  licencias: { name: 'Software libre', text: 'Todos reciben 1 Software.', lesson: 'Una licencia libre permite usar, estudiar, modificar y compartir el programa.' },
  renovacion: { name: 'Ayudas a la renovación', text: 'Quien tenga menos puntos recibe 1 Hardware. Si hay empate, todos los empatados.', lesson: 'Un equipo sin soporte del fabricante deja de recibir correcciones de seguridad.' },
  practicas: { name: 'Alumnado en prácticas', text: 'Todos reciben 1 Personal.', lesson: 'Un equipo formado detecta antes los problemas. La tecnología sola no basta.' },
};
