import { CONTRACTS, EVENTS, INCIDENTS, LEVELS, MEASURES, RESOURCES, TARGETS } from './data';
import { canPay, EDGES, linkSpots, MARKET, MAX_ROUNDS, total, VERTICES, ZONE_CAP, zoneLoad } from './engine';
import { QUESTIONS } from './quiz';
import type { GameState, Hand } from './types';

const SAVE_KEY = 'ghostmalla_save_v1';
const MUTE_KEY = 'ghostmalla_muted_v1';

const int = (v: unknown, min: number, max: number): boolean => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isHand = (h: Hand): boolean => RESOURCES.every((r) => int(h[r], 0, 9999)) && Object.keys(h).length === RESOURCES.length;
const isCost = (c: object): boolean => Object.entries(c).every(([r, n]) => (RESOURCES as string[]).includes(r) && int(n, 0, 9999));
const allIn = (ids: unknown[], table: object): boolean => ids.every((id) => typeof id === 'string' && Object.hasOwn(table, id)) && new Set(ids).size === ids.length;

/** Comprueba la partida entera: una dañada se descarta en vez de romper la pantalla */
export function isValidSave(v: unknown): v is GameState {
  try {
    const s = v as GameState;
    const n = s.players.length;
    if (s.version !== 1 || !int(n, 2, 4) || !Object.hasOwn(LEVELS, s.level) || !TARGETS.some((t) => t.value === s.target)) return false;
    if (![s.events, s.quiz, s.offered].every((b) => typeof b === 'boolean') || !['node', 'link', 'roll', 'pick', 'main'].includes(s.phase)) return false;
    if (!int(s.current, 0, n - 1) || !int(s.round, 1, MAX_ROUNDS) || !int(s.setup, 0, 2 * n) || s.winner !== null || !int(s.nextLog, 1, 1e6)) return false;
    if (s.zones.length !== 24 || !s.zones.every((z) => RESOURCES.includes(z.res)) || [1, 2, 3, 4, 5, 6].some((k) => s.zones.filter((z) => z.num === k).length !== 4)) return false;
    if (!s.players.every((p) => typeof p.name === 'string' && typeof p.cpu === 'boolean' && typeof p.congested === 'boolean' && isHand(p.hand) && allIn(p.measures, MEASURES))) return false;
    // Ningún contrato puede faltar ni estar repetido
    const contracts = [...s.market, ...s.deck, ...s.players.flatMap((p) => p.contracts)];
    if (s.market.length > MARKET || contracts.length !== Object.keys(CONTRACTS).length || !allIn(contracts, CONTRACTS)) return false;
    if (!Object.entries(s.sites).every(([k, t]) => int(+k, 0, VERTICES.length - 1) && int(t.p, 0, n - 1) && typeof t.cpd === 'boolean' && typeof t.down === 'boolean')) return false;
    if (!s.zones.every((_, z) => zoneLoad(s, z) <= ZONE_CAP) || !Object.entries(s.links).every(([k, p]) => int(+k, 0, EDGES.length - 1) && int(p, 0, n - 1))) return false;
    const setting = s.phase === 'node' || s.phase === 'link';
    if (setting !== s.setup < 2 * n || (s.phase === 'link') !== (s.lastSite !== null) || (s.lastSite !== null && (s.sites[s.lastSite]?.p !== s.current || !linkSpots(s).length))) return false;
    if (s.dice !== null && (s.dice.length !== 2 || !s.dice.every((d) => int(d, 1, 6)))) return false;
    if ((s.phase === 'pick' && (!s.dice || s.dice[0] === s.dice[1])) || !(s.active === null || int(s.active, 1, 6)) || s.gains.length !== n || !s.gains.every(isHand)) return false;
    if (s.notice && (!Object.hasOwn(s.notice.kind === 'event' ? EVENTS : INCIDENTS, s.notice.id) || !s.notice.lines.every((l) => typeof l === 'string'))) return false;
    if (s.offer) {
      const { from, to, give, want } = s.offer;
      if (from !== s.current || s.phase !== 'main' || !int(to, 0, n - 1) || to === from || !isCost(give) || !isCost(want) || !total(give) || !total(want) || !canPay(s.players[from].hand, give) || !canPay(s.players[to].hand, want)) return false;
    }
    if (!s.asked.every((id) => QUESTIONS.some((q) => q.id === id)) || ![s.right, s.incidents, s.blocked, s.trades].every((k) => int(k, 0, 9999))) return false;
    return s.log.every((l) => typeof l.text === 'string' && int(l.id, 1, 1e6) && int(l.round, 1, MAX_ROUNDS) && (l.p === null || int(l.p, 0, n - 1)));
  } catch {
    return false;
  }
}

/** Guarda la partida en curso; al terminar, la borra */
export function saveGame(s: GameState): void {
  try {
    if (s.phase === 'over') localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    // Sin almacenamiento se puede jugar igual, pero la partida no se conserva
  }
}

export function loadGame(): GameState | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    return isValidSave(v) ? v : null;
  } catch {
    return null;
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, String(muted));
  } catch {
    // La preferencia dura hasta cerrar la página
  }
}
