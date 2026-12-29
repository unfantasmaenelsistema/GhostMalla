export type Resource = 'fibra' | 'energia' | 'hardware' | 'software' | 'personal';
export type Hand = Record<Resource, number>;
export type Cost = Partial<Hand>;

export type MeasureId = 'mfa' | 'filtro' | 'copias' | 'sai' | 'parches';
/** El corte de fibra no se evita comprando nada: hace falta un anillo en la red */
export type Shield = MeasureId | 'anillo';
export type IncidentId = 'phishing' | 'ddos' | 'ransomware' | 'corte' | 'apagon' | 'vulnerabilidad';
export type EventId = 'pico' | 'auditoria' | 'solar' | 'rutas' | 'intercambio' | 'licencias' | 'renovacion' | 'practicas';
export type ContractId = 'hospital' | 'banco' | 'tienda' | 'ayuntamiento' | 'universidad' | 'videojuegos' | 'prensa' | 'logistica' | 'aguas' | 'aseguradora' | 'laboratorio' | 'emergencias';

export type Level = 'junior' | 'senior' | 'arquitecto';
export type Phase = 'node' | 'link' | 'roll' | 'pick' | 'main' | 'over';

export interface Zone {
  res: Resource;
  /** Del 1 al 6: produce cuando quien tira elige ese número */
  num: number;
}

export interface Player {
  name: string;
  cpu: boolean;
  hand: Hand;
  measures: MeasureId[];
  contracts: ContractId[];
  /** Tras un DDoS, la próxima producción se pierde */
  congested: boolean;
}

export interface Site {
  p: number;
  cpd: boolean;
  /** Comprometido: no produce hasta repararlo */
  down: boolean;
}

export interface LogEntry {
  id: number;
  round: number;
  p: number | null;
  text: string;
}

/** Aviso que se enseña a la clase y se cierra con «Continuar» */
export type Notice = { kind: 'incident'; id: IncidentId; lines: string[] } | { kind: 'event'; id: EventId; lines: string[] };

export interface Offer {
  from: number;
  to: number;
  give: Cost;
  want: Cost;
}

export interface GameConfig {
  players: { name: string; cpu: boolean }[];
  level: Level;
  target: number;
  events: boolean;
  quiz: boolean;
}

export interface GameState {
  version: 1;
  level: Level;
  target: number;
  events: boolean;
  quiz: boolean;
  zones: Zone[];
  players: Player[];
  sites: Record<number, Site>;
  links: Record<number, number>;
  phase: Phase;
  current: number;
  round: number;
  /** Paso de la colocación inicial: 0 a 2n-1 */
  setup: number;
  lastSite: number | null;
  dice: [number, number] | null;
  /** Número activado en esta tirada; null si aún no se ha elegido o hubo incidente */
  active: number | null;
  /** Lo cobrado en la última tirada, por jugador */
  gains: Hand[];
  notice: Notice | null;
  offer: Offer | null;
  /** La CPU propone como mucho un trato por turno */
  offered: boolean;
  market: ContractId[];
  deck: ContractId[];
  winner: number | null;
  asked: string[];
  right: number;
  incidents: number;
  blocked: number;
  trades: number;
  log: LogEntry[];
  nextLog: number;
}

export type Action =
  | { type: 'site'; v: number }
  | { type: 'link'; e: number }
  | { type: 'roll' }
  /** Quien tira elige qué número se activa para todos */
  | { type: 'pick'; num: number }
  | { type: 'ack' }
  | { type: 'cpd'; v: number }
  | { type: 'repair'; v: number }
  | { type: 'measure'; id: MeasureId }
  | { type: 'contract'; id: ContractId }
  | { type: 'swap'; give: Resource; want: Resource }
  | { type: 'offer'; to: number; give: Cost; want: Cost }
  | { type: 'answer'; ok: boolean }
  | { type: 'quiz'; id: string; ok: boolean; res: Resource }
  | { type: 'end' };
