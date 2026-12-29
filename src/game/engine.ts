import { CONTRACTS, COST, EVENTS, INCIDENT_BY_DIE, INCIDENTS, MEASURES, RES, RESOURCES, SHIELD_NAME } from './data';
import type { Action, ContractId, Cost, EventId, GameConfig, GameState, Hand, IncidentId, Phase, Player, Resource, Shield, Zone } from './types';

export type Rng = () => number;

// ---------- Mapa: 6 × 4 distritos, con los nodos en los cruces ----------

export const COLS = 6;
export const ROWS = 4;
/** Nodos que admite un distrito entre todas las empresas */
export const ZONE_CAP = 2;
/** Puntos neutros: con un nodo aquí, la banca cambia 2 por 1 */
export const IXPS = [2, 13, 21, 32];
export const MARKET = 3;
/** La partida acaba aquí aunque nadie llegue a la meta */
export const MAX_ROUNDS = 20;

const W = COLS + 1;
export const VERTICES = Array.from({ length: W * (ROWS + 1) }, (_, i) => i);
export const EDGES: [number, number][] = VERTICES.flatMap((v) => {
  const out: [number, number][] = [];
  if (v % W < COLS) out.push([v, v + 1]);
  if (v + W < W * (ROWS + 1)) out.push([v, v + W]);
  return out;
});
export const EDGES_AT: number[][] = VERTICES.map((v) => EDGES.flatMap(([a, b], e) => (a === v || b === v ? [e] : [])));
/** Esquinas de cada distrito, en orden */
export const CORNERS: number[][] = Array.from({ length: COLS * ROWS }, (_, z) => {
  const v = Math.floor(z / COLS) * W + (z % COLS);
  return [v, v + 1, v + W + 1, v + W];
});
export const ZONES_AT: number[][] = VERTICES.map((v) => CORNERS.flatMap((c, z) => (c.includes(v) ? [z] : [])));
/** Los cuatro enlaces que rodean cada distrito */
export const SIDES: number[][] = CORNERS.map((c) => c.map((a, i) => EDGES.findIndex(([x, y]) => (x === a && y === c[(i + 1) % 4]) || (y === a && x === c[(i + 1) % 4]))));
export const otherEnd = (e: number, v: number): number => (EDGES[e][0] === v ? EDGES[e][1] : EDGES[e][0]);

// ---------- Utilidades ----------

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const hand = (c: Cost = {}): Hand => ({ fibra: 0, energia: 0, hardware: 0, software: 0, personal: 0, ...c });
export const total = (h: Cost): number => RESOURCES.reduce((n, r) => n + (h[r] ?? 0), 0);
export const canPay = (h: Hand, c: Cost): boolean => RESOURCES.every((r) => h[r] >= (c[r] ?? 0));
const plus = (h: Hand, c: Cost, k = 1): Hand => Object.fromEntries(RESOURCES.map((r) => [r, h[r] + k * (c[r] ?? 0)])) as Hand;
export const listCost = (c: Cost): string => {
  const parts = RESOURCES.filter((r) => c[r]).map((r) => `${c[r]} ${RES[r].name}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : (parts[0] ?? 'nada');
};

export function randomZones(rng: Rng): Zone[] {
  // Dos distritos vecinos nunca comparten número
  let nums: number[];
  do nums = shuffle([1, 2, 3, 4, 5, 6].flatMap((n) => [n, n, n, n]), rng);
  while (nums.some((n, z) => (z % COLS < COLS - 1 && nums[z + 1] === n) || nums[z + COLS] === n));
  // Cada número da cuatro recursos distintos; falta uno, repartido entre los números
  const missing = shuffle([...RESOURCES, RESOURCES[Math.floor(rng() * 5)]], rng);
  const pools = missing.map((m) => shuffle(RESOURCES.filter((r) => r !== m), rng));
  return nums.map((num) => ({ num, res: pools[num - 1].pop()! }));
}

export function createGame(cfg: GameConfig, rng: Rng = Math.random): GameState {
  const deck = shuffle(Object.keys(CONTRACTS) as ContractId[], rng);
  const players: Player[] = cfg.players.map((p, i) => ({ name: p.name.trim() || `Empresa ${i + 1}`, cpu: p.cpu, hand: hand({ fibra: 1, energia: 1, hardware: 1, software: 1, personal: 1 }), measures: [], contracts: [], congested: false }));
  return {
    version: 1,
    level: cfg.level,
    target: cfg.target,
    events: cfg.events,
    quiz: cfg.quiz,
    zones: randomZones(rng),
    players,
    sites: {},
    links: {},
    phase: 'node',
    current: 0,
    round: 1,
    setup: 0,
    lastSite: null,
    dice: null,
    active: null,
    gains: players.map(() => hand()),
    notice: null,
    offer: null,
    offered: false,
    market: deck.slice(0, MARKET),
    deck: deck.slice(MARKET),
    winner: null,
    asked: [],
    right: 0,
    incidents: 0,
    blocked: 0,
    trades: 0,
    log: [{ id: 1, round: 1, p: 0, text: 'Empieza la partida: cada empresa coloca dos nodos con su enlace.' }],
    nextLog: 2,
  };
}

// ---------- Consultas ----------

export const linksOf = (s: GameState, p: number): number[] => Object.keys(s.links).map(Number).filter((e) => s.links[e] === p);
export const sitesOf = (s: GameState, p: number): number[] => Object.keys(s.sites).map(Number).filter((v) => s.sites[v].p === p);

/** Hay anillo si algún enlace une dos puntos que ya estaban conectados */
export function hasRing(s: GameState, p: number): boolean {
  const root = new Map<number, number>();
  const find = (v: number): number => {
    let r = v;
    while (root.has(r)) r = root.get(r)!;
    return r;
  };
  for (const e of linksOf(s, p)) {
    const [a, b] = EDGES[e].map(find);
    if (a === b) return true;
    root.set(a, b);
  }
  return false;
}

export const protectedBy = (s: GameState, p: number, shield: Shield): boolean => (shield === 'anillo' ? hasRing(s, p) : s.players[p].measures.includes(shield));

export function score(s: GameState, p: number) {
  const mine = sitesOf(s, p);
  const cpds = mine.filter((v) => s.sites[v].cpd).length;
  const n = s.players[p].measures.length;
  const parts = { nodes: mine.length - cpds, cpds: cpds * 2, ring: hasRing(s, p) ? 2 : 0, defence: n >= 5 ? 2 : n >= 3 ? 1 : 0, contracts: s.players[p].contracts.reduce((t, c) => t + CONTRACTS[c].pv, 0) };
  return { ...parts, total: parts.nodes + parts.cpds + parts.ring + parts.defence + parts.contracts };
}

/** Alguien ha llegado a la meta: se juega hasta completar la ronda */
export const lastRound = (s: GameState): boolean => s.players.some((_, i) => score(s, i).total >= s.target);

/** Clasificación: puntos, después recursos y, si persiste el empate, quien jugó más tarde */
export const ranking = (s: GameState): number[] => s.players.map((_, i) => i).sort((a, b) => score(s, b).total - score(s, a).total || total(s.players[b].hand) - total(s.players[a].hand) || b - a);

export const zoneLoad = (s: GameState, z: number): number => CORNERS[z].filter((v) => s.sites[v]).length;
export const freeSite = (s: GameState, v: number): boolean => !s.sites[v] && ZONES_AT[v].every((z) => zoneLoad(s, z) < ZONE_CAP);
/** La red propia llega a este cruce, con un nodo o con un enlace */
export const reaches = (s: GameState, p: number, v: number): boolean => s.sites[v]?.p === p || EDGES_AT[v].some((e) => s.links[e] === p);

export function siteSpots(s: GameState): number[] {
  if (s.phase === 'node') return VERTICES.filter((v) => freeSite(s, v));
  return s.phase === 'main' ? VERTICES.filter((v) => freeSite(s, v) && reaches(s, s.current, v)) : [];
}

export function linkSpots(s: GameState): number[] {
  if (s.phase === 'link') return EDGES_AT[s.lastSite!].filter((e) => s.links[e] === undefined);
  return s.phase === 'main' ? EDGES.flatMap(([a, b], e) => (s.links[e] === undefined && (reaches(s, s.current, a) || reaches(s, s.current, b)) ? [e] : [])) : [];
}

export const cpdSpots = (s: GameState): number[] => (s.phase === 'main' ? sitesOf(s, s.current).filter((v) => !s.sites[v].cpd && !s.sites[v].down) : []);
export const downSites = (s: GameState, p: number): number[] => sitesOf(s, p).filter((v) => s.sites[v].down);
export const bankRate = (s: GameState, p: number): number => (IXPS.some((v) => s.sites[v]?.p === p) ? 2 : 3);
export const setupTurns = (n: number): number[] => [...Array(n).keys(), ...[...Array(n).keys()].reverse()];

/** Probabilidad de que en una tirada salga alguno de los números de un cruce */
export function chanceAt(s: GameState, v: number): number {
  const set = new Set(ZONES_AT[v].map((z) => s.zones[z].num));
  let hits = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a !== b && (set.has(a) || set.has(b))) hits++;
  return hits / 36;
}

export const quizLeft = (s: GameState, id: string): boolean => !s.asked.includes(id);

// ---------- Acciones ----------

const note = (s: GameState, text: string, p: number | null = s.current): void => {
  s.log = [{ id: s.nextLog++, round: s.round, p, text }, ...s.log].slice(0, 60);
};

function pay(s: GameState, cost: Cost): boolean {
  const me = s.players[s.current];
  if (!canPay(me.hand, cost)) return false;
  me.hand = plus(me.hand, cost, -1);
  return true;
}

/** Lo que cobraría cada empresa si se activa un número */
export function yieldOf(s: GameState, num: number): Hand[] {
  const out = s.players.map(() => hand());
  for (const [key, site] of Object.entries(s.sites)) {
    if (site.down || s.players[site.p].congested) continue;
    for (const z of ZONES_AT[Number(key)]) if (s.zones[z].num === num) out[site.p][s.zones[z].res] += site.cpd ? 2 : 1;
  }
  return out;
}

function produce(s: GameState, num: number): void {
  s.active = num;
  s.gains = yieldOf(s, num);
  s.players.forEach((p, i) => {
    p.hand = plus(p.hand, s.gains[i]);
    if (p.congested) note(s, `${p.name} no cobra: su conexión sigue saturada por el DDoS.`, i);
    p.congested = false;
  });
  const cobros = s.players.flatMap((p, i) => (total(s.gains[i]) ? [`${p.name} +${total(s.gains[i])}`] : []));
  note(s, `${s.players[s.current].name} activa el ${num}. ${cobros.length ? `Cobran: ${cobros.join(', ')}.` : 'Nadie cobra.'}`);
}

function strike(s: GameState, id: IncidentId, rng: Rng): void {
  const inc = INCIDENTS[id];
  s.incidents++;
  const lines = s.players.map((p, i) => {
    if (protectedBy(s, i, inc.shield)) {
      s.blocked++;
      return `${p.name}: a salvo gracias a ${SHIELD_NAME[inc.shield]}.`;
    }
    const lose = (c: Cost): string => {
      p.hand = plus(p.hand, c, -1);
      return total(c) ? `${p.name}: pierde ${listCost(c)}.` : `${p.name}: no tenía nada que perder.`;
    };
    const random = (n: number): Cost => {
      const cards = shuffle(RESOURCES.flatMap((r) => Array<Resource>(p.hand[r]).fill(r)), rng).slice(0, n);
      return Object.fromEntries(RESOURCES.map((r) => [r, cards.filter((c) => c === r).length]));
    };
    if (id === 'phishing') return lose(random(2));
    if (id === 'ransomware') return lose(random(Math.floor(total(p.hand) / 2)));
    if (id === 'corte') return lose({ fibra: p.hand.fibra });
    if (id === 'apagon') return lose({ energia: p.hand.energia });
    if (id === 'ddos') {
      p.congested = true;
      return `${p.name}: no cobrará en la próxima producción.`;
    }
    const worth = (v: number): number => ZONES_AT[v].length * (s.sites[v].cpd ? 2 : 1);
    const target = sitesOf(s, i).filter((v) => !s.sites[v].down).sort((a, b) => worth(b) - worth(a))[0];
    if (target === undefined) return `${p.name}: todos sus nodos ya estaban comprometidos.`;
    s.sites[target].down = true;
    return `${p.name}: su mejor nodo queda comprometido.`;
  });
  s.notice = { kind: 'incident', id, lines };
  note(s, `Doble ${s.dice![0]}: ${inc.name}.`, null);
}

function worldEvent(s: GameState, rng: Rng): void {
  const ids = Object.keys(EVENTS) as EventId[];
  const id = ids[Math.floor(rng() * ids.length)];
  const pts = s.players.map((_, i) => score(s, i).total);
  const nets = s.players.map((_, i) => linksOf(s, i).length);
  const rules: Record<EventId, [Resource, (i: number) => boolean]> = {
    pico: ['software', (i) => sitesOf(s, i).some((v) => s.sites[v].cpd)],
    auditoria: ['personal', (i) => s.players[i].measures.length >= 2],
    solar: ['energia', () => true],
    rutas: ['fibra', (i) => nets[i] === Math.max(...nets)],
    intercambio: ['hardware', (i) => bankRate(s, i) === 2],
    licencias: ['software', () => true],
    renovacion: ['hardware', (i) => pts[i] === Math.min(...pts)],
    practicas: ['personal', () => true],
  };
  const [res, who] = rules[id];
  const lines = s.players.flatMap((p, i) => {
    if (!who(i)) return [];
    p.hand = plus(p.hand, { [res]: 1 });
    return [`${p.name}: +1 ${RES[res].name}.`];
  });
  s.notice = { kind: 'event', id, lines: lines.length ? lines : ['Nadie cumple la condición.'] };
  note(s, `Noticia: ${EVENTS[id].name}.`, null);
}

/** Aplica una acción. Devuelve null si no está permitida. */
export function apply(prev: GameState, a: Action, rng: Rng = Math.random): GameState | null {
  if (prev.phase === 'over') return null;
  const s = structuredClone(prev);
  const me = s.players[s.current];

  // Con un aviso o un trato pendiente no se puede hacer otra cosa
  if (s.notice) {
    if (a.type !== 'ack') return null;
    s.notice = null;
    return s;
  }
  if (s.offer) {
    if (a.type !== 'answer') return null;
    const { from, to, give, want } = s.offer;
    s.offer = null;
    if (!a.ok) {
      note(s, `${s.players[to].name} rechaza el trato.`, to);
      return s;
    }
    if (!canPay(s.players[to].hand, want)) return null;
    s.players[from].hand = plus(plus(s.players[from].hand, give, -1), want);
    s.players[to].hand = plus(plus(s.players[to].hand, want, -1), give);
    s.trades++;
    note(s, `${s.players[from].name} da ${listCost(give)} a ${s.players[to].name} y recibe ${listCost(want)}.`, from);
    return s;
  }

  const main = (['main'] as Phase[]).includes(s.phase);
  switch (a.type) {
    case 'site': {
      if (!siteSpots(s).includes(a.v)) return null;
      if (main && !pay(s, COST.site)) return null;
      s.sites[a.v] = { p: s.current, cpd: false, down: false };
      note(s, `${me.name} despliega un nodo.`);
      if (!main) {
        s.phase = 'link';
        s.lastSite = a.v;
      }
      break;
    }
    case 'link': {
      if (!linkSpots(s).includes(a.e)) return null;
      if (main && !pay(s, COST.link)) return null;
      const ring = hasRing(s, s.current);
      s.links[a.e] = s.current;
      note(s, !ring && hasRing(s, s.current) ? `${me.name} cierra un anillo: +2 puntos y a salvo de los cortes.` : `${me.name} tiende un enlace.`);
      if (!main) {
        const order = setupTurns(s.players.length);
        s.setup++;
        s.lastSite = null;
        s.phase = s.setup < order.length ? 'node' : 'roll';
        s.current = order[s.setup] ?? 0;
      }
      break;
    }
    case 'roll': {
      if (s.phase !== 'roll') return null;
      const die = (): number => Math.floor(rng() * 6) + 1;
      s.dice = [die(), die()];
      s.gains = s.players.map(() => hand());
      s.active = null;
      s.phase = 'pick';
      if (s.dice[0] === s.dice[1]) {
        s.phase = 'main';
        strike(s, INCIDENT_BY_DIE[s.dice[0] - 1], rng);
      }
      break;
    }
    case 'pick':
      if (s.phase !== 'pick' || !s.dice!.includes(a.num)) return null;
      s.phase = 'main';
      produce(s, a.num);
      break;
    case 'cpd':
      if (!cpdSpots(s).includes(a.v) || !pay(s, COST.cpd)) return null;
      s.sites[a.v].cpd = true;
      note(s, `${me.name} amplía un nodo a CPD: produce el doble.`);
      break;
    case 'repair':
      if (!main || !downSites(s, s.current).includes(a.v) || !pay(s, COST.repair)) return null;
      s.sites[a.v].down = false;
      note(s, `${me.name} recupera un nodo comprometido.`);
      break;
    case 'measure':
      if (!main || me.measures.includes(a.id) || !pay(s, COST.measure)) return null;
      me.measures.push(a.id);
      note(s, `${me.name} pone en marcha ${MEASURES[a.id].name}.`);
      break;
    case 'contract': {
      const c = CONTRACTS[a.id];
      if (!main || !s.market.includes(a.id) || !protectedBy(s, s.current, c.needs) || !pay(s, c.cost)) return null;
      me.contracts.push(a.id);
      const next = s.deck.shift();
      s.market = s.market.flatMap((id) => (id === a.id ? (next ? [next] : []) : [id]));
      note(s, `${me.name} firma con ${c.name}: +${c.pv} ${c.pv === 1 ? 'punto' : 'puntos'}.`);
      break;
    }
    case 'swap': {
      const rate = bankRate(s, s.current);
      if (!main || a.give === a.want || !pay(s, { [a.give]: rate })) return null;
      me.hand[a.want]++;
      note(s, `${me.name} cambia ${rate} ${RES[a.give].name} por 1 ${RES[a.want].name}.`);
      break;
    }
    case 'offer': {
      const valid = [a.give, a.want].every((c) => total(c) > 0 && RESOURCES.every((r) => Number.isInteger(c[r] ?? 0) && (c[r] ?? 0) >= 0));
      const to = s.players[a.to];
      if (!main || !to || a.to === s.current || !valid || RESOURCES.some((r) => a.give[r] && a.want[r]) || !canPay(me.hand, a.give) || !canPay(to.hand, a.want)) return null;
      s.offer = { from: s.current, to: a.to, give: a.give, want: a.want };
      s.offered = true;
      break;
    }
    case 'quiz':
      if (!s.quiz || !main || me.cpu || s.asked.includes(a.id)) return null;
      s.asked.push(a.id);
      if (a.ok) {
        s.right++;
        me.hand[a.res]++;
        note(s, `${me.name} acierta la pregunta: +1 ${RES[a.res].name}.`);
      }
      break;
    case 'end':
      if (!main) return null;
      s.offered = false;
      s.current = (s.current + 1) % s.players.length;
      s.phase = 'roll';
      if (s.current === 0) {
        // Todas las empresas juegan los mismos turnos: el final se decide al cerrar la ronda
        const table = ranking(s);
        if (s.round === MAX_ROUNDS || lastRound(s)) {
          s.phase = 'over';
          s.winner = table[0];
          note(s, `${s.players[table[0]].name} gana con ${score(s, table[0]).total} puntos.`, table[0]);
          break;
        }
        s.round++;
        if (s.events && s.round % 3 === 0) worldEvent(s, rng);
      }
      break;
    default:
      return null;
  }

  if (s.phase === 'main' && score(s, s.current).total >= s.target && score(prev, s.current).total < s.target) note(s, `${me.name} llega a la meta. Se termina la ronda y gana quien tenga más puntos.`);
  return s;
}
