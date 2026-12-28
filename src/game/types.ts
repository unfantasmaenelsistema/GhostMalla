export type ResourceType = 'fibra' | 'silicio' | 'ancho' | 'energia' | 'cripto';
export type TerrainType = ResourceType | 'blackhole';

export type PlayerColorId = 'rojo' | 'azul' | 'naranja' | 'blanco';

export type DevCardType =
  | 'firewall'     // Caballero (14)
  | 'iso'          // Punto de Victoria (5)
  | 'tendido'      // Construcción de Carreteras (2)
  | 'overclock'    // Año de la Abundancia (2)
  | 'monopolio';   // Monopolio (2)

export type BuildingType = 'nodo' | 'cluster';

export type PortType = 'generic' | ResourceType;

export type GamePhase =
  | 'setup_node'
  | 'setup_road'
  | 'roll'
  | 'discard'
  | 'move_robber'
  | 'steal'
  | 'main'
  | 'road_building'
  | 'gameover';

export type BuildMode = 'none' | 'road' | 'node' | 'cluster';

export interface HexTile {
  id: number;
  q: number;
  r: number;
  x: number;
  y: number;
  terrain: TerrainType;
  numberToken: number | null;
  vertexIds: number[];
  edgeIds: number[];
}

export interface Vertex {
  id: number;
  x: number;
  y: number;
  hexIds: number[];
  edgeIds: number[];
  adjacentVertexIds: number[];
  portId: number | null;
}

export interface Edge {
  id: number;
  v1: number;
  v2: number;
  hexIds: number[];
  midX: number;
  midY: number;
  isCoastal: boolean;
}

export interface Port {
  id: number;
  type: PortType;
  edgeId: number;
  v1: number;
  v2: number;
  x: number;
  y: number;
  normalX: number;
  normalY: number;
}

export interface Board {
  hexes: HexTile[];
  vertices: Vertex[];
  edges: Edge[];
  ports: Port[];
  hexSize: number;
}

export type ResourceHand = Record<ResourceType, number>;

export interface DevCardInstance {
  id: string;
  type: DevCardType;
  boughtOnTurn: number;
  played: boolean;
}

export interface Player {
  id: number;
  name: string;
  color: PlayerColorId;
  isBot: boolean;
  resources: ResourceHand;
  devCards: DevCardInstance[];
  firewallsPlayed: number;
  longestRoadLength: number;
  remainingRoads: number;
  remainingNodes: number;
  remainingClusters: number;
}

export interface Building {
  playerId: number;
  type: BuildingType;
}

export interface LogEntry {
  id: number;
  turn: number;
  text: string;
  kind: 'info' | 'dice' | 'build' | 'trade' | 'ddos' | 'dev' | 'bonus' | 'win';
  playerColor?: PlayerColorId;
}

export interface FloatingGain {
  id: number;
  x: number;
  y: number;
  resource: ResourceType;
  amount: number;
  playerColor: PlayerColorId;
}

export interface TradeOffer {
  fromPlayerId: number;
  give: ResourceHand;
  want: ResourceHand;
}

export type BotDifficulty = 'junior' | 'senior' | 'arquitecto';

export type ConceptId =
  | 'nodo'
  | 'cluster'
  | 'enlace'
  | 'ddos'
  | 'firewall'
  | 'iso'
  | 'tendido'
  | 'overclock'
  | 'monopolio'
  | 'backbone'
  | 'soc'
  | 'puerto'
  | 'fibra'
  | 'silicio'
  | 'ancho'
  | 'energia'
  | 'cripto'
  | 'blackhole';

export interface GameOptions {
  botDifficulty: BotDifficulty;
  academyMode: boolean;
  cloudEvents: boolean;
  botExplanations: boolean;
  colorblindMode: boolean;
  tutorialMode: boolean;
}

export const DEFAULT_GAME_OPTIONS: GameOptions = {
  botDifficulty: 'senior',
  academyMode: true,
  cloudEvents: true,
  botExplanations: true,
  colorblindMode: false,
  tutorialMode: true,
};

export interface GameConfigPlayer {
  name: string;
  color: PlayerColorId;
  isBot: boolean;
}

export interface GameConfig {
  players: GameConfigPlayer[];
  options?: Partial<GameOptions>;
}

export interface GameState {
  version: number;
  board: Board;
  players: Player[];
  buildings: Record<number, Building>; // vertexId -> Building
  roads: Record<number, number>;       // edgeId -> playerId
  robberHexId: number;
  devDeck: DevCardType[];
  currentPlayerIndex: number;
  setupSequence: number[];
  setupStep: number;
  lastSetupNodeId: number | null;
  phase: GamePhase;
  previousPhaseBeforeRobber: GamePhase | null;
  turnNumber: number;
  dice: [number, number] | null;
  hasRolled: boolean;
  playedDevThisTurn: boolean;
  roadBuildingRemaining: number;
  discardQueue: number[]; // playerIds that still must discard >7 cards
  stealCandidates: number[]; // playerIds adjacent to robber hex with >=1 card
  longestRoadOwnerId: number | null;
  longestRoadLength: number;
  largestArmyOwnerId: number | null;
  largestArmyCount: number;
  winnerId: number | null;
  logs: LogEntry[];
  nextLogId: number;
  nextDevCardId: number;
  options: GameOptions;
  unlockedConcepts: ConceptId[];
  stats: {
    rollsCount: number;
    ddosCount: number;
    tradesCount: number;
    portTradesCount: number;
    robberBlocksCount: number;
    diceHistogram: Record<number, number>;
    quizCorrect: number;
    quizTotal: number;
    eventsTriggered: number;
  };
}

export const RESOURCE_TYPES: ResourceType[] = ['fibra', 'silicio', 'ancho', 'energia', 'cripto'];

export const RESOURCE_META: Record<
  ResourceType,
  { label: string; short: string; color: string; bg: string; border: string; hexFill: string; hexStroke: string; accent: string }
> = {
  fibra: {
    label: 'Fibra',
    short: 'Fib',
    color: '#86efac',
    bg: 'rgba(20, 83, 45, 0.72)',
    border: '#22c55e',
    hexFill: '#14532d',
    hexStroke: '#22c55e',
    accent: '#4ade80',
  },
  silicio: {
    label: 'Silicio',
    short: 'Sil',
    color: '#fdba74',
    bg: 'rgba(154, 52, 18, 0.72)',
    border: '#ea580c',
    hexFill: '#9a3412',
    hexStroke: '#f97316',
    accent: '#fb923c',
  },
  ancho: {
    label: 'Ancho Banda',
    short: 'Ban',
    color: '#67e8f9',
    bg: 'rgba(14, 116, 144, 0.72)',
    border: '#06b6d4',
    hexFill: '#0e7490',
    hexStroke: '#22d3ee',
    accent: '#2dd4bf',
  },
  energia: {
    label: 'Energía',
    short: 'Ene',
    color: '#fde047',
    bg: 'rgba(161, 98, 7, 0.72)',
    border: '#eab308',
    hexFill: '#854d0e',
    hexStroke: '#facc15',
    accent: '#fbbf24',
  },
  cripto: {
    label: 'Cripto/GPU',
    short: 'GPU',
    color: '#cbd5e1',
    bg: 'rgba(51, 65, 85, 0.78)',
    border: '#94a3b8',
    hexFill: '#334155',
    hexStroke: '#94a3b8',
    accent: '#cbd5e1',
  },
};

export const PLAYER_COLOR_META: Record<
  PlayerColorId,
  { label: string; fill: string; stroke: string; light: string; textOnFill: string }
> = {
  rojo: {
    label: 'Rojo',
    fill: '#ef4444',
    stroke: '#7f1d1d',
    light: '#fca5a5',
    textOnFill: '#ffffff',
  },
  azul: {
    label: 'Azul',
    fill: '#3b82f6',
    stroke: '#1e3a8a',
    light: '#93c5fd',
    textOnFill: '#ffffff',
  },
  naranja: {
    label: 'Naranja',
    fill: '#f97316',
    stroke: '#7c2d12',
    light: '#fdba74',
    textOnFill: '#0f172a',
  },
  blanco: {
    label: 'Blanco',
    fill: '#f1f5f9',
    stroke: '#334155',
    light: '#ffffff',
    textOnFill: '#0f172a',
  },
};

export const BUILD_COSTS: Record<'road' | 'node' | 'cluster' | 'dev', Partial<ResourceHand>> = {
  road: { fibra: 1, silicio: 1 },
  node: { fibra: 1, silicio: 1, ancho: 1, energia: 1 },
  cluster: { energia: 2, cripto: 3 },
  dev: { ancho: 1, energia: 1, cripto: 1 },
};

export const DEV_CARD_META: Record<
  DevCardType,
  { label: string; description: string; count: number; color: string }
> = {
  firewall: {
    label: 'Firewall Activo',
    description: 'Mueve el Bot DDoS a otro hexágono y roba 1 carta a un rival adyacente.',
    count: 14,
    color: '#38bdf8',
  },
  iso: {
    label: 'Certificación ISO',
    description: '+1 Punto de Victoria oculto hasta alcanzar 10 PV y ganar.',
    count: 5,
    color: '#facc15',
  },
  tendido: {
    label: 'Tendido Rápido',
    description: 'Construye 2 Enlaces de Fibra gratis de forma inmediata.',
    count: 2,
    color: '#4ade80',
  },
  overclock: {
    label: 'Overclocking',
    description: 'Obtén 2 recursos cualesquiera de la banca al instante.',
    count: 2,
    color: '#fb923c',
  },
  monopolio: {
    label: 'Monopolio Cloud',
    description: 'Elige 1 recurso y todos los rivales te entregan sus cartas de ese tipo.',
    count: 2,
    color: '#c084fc',
  },
};

export const TERRAIN_COUNTS: TerrainType[] = [
  'fibra', 'fibra', 'fibra', 'fibra',
  'silicio', 'silicio', 'silicio',
  'ancho', 'ancho', 'ancho', 'ancho',
  'energia', 'energia', 'energia', 'energia',
  'cripto', 'cripto', 'cripto',
  'blackhole',
];

export const NUMBER_TOKENS: number[] = [
  2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
];

export const PORT_POOL: PortType[] = [
  'generic', 'generic', 'generic', 'generic',
  'fibra', 'silicio', 'ancho', 'energia', 'cripto',
];

export const NUMBER_PIPS: Record<number, number> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
};

export const EMPTY_HAND = (): ResourceHand => ({
  fibra: 0,
  silicio: 0,
  ancho: 0,
  energia: 0,
  cripto: 0,
});

export const MAX_ROADS = 15;
export const MAX_NODES = 5;
export const MAX_CLUSTERS = 4;
export const VICTORY_POINTS_TO_WIN = 10;
export const MIN_LONGEST_ROAD = 5;
export const MIN_LARGEST_ARMY = 3;
export const GAME_SAVE_VERSION = 1;
