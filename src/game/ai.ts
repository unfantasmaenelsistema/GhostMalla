import { CONTRACTS, COST, MEASURE_IDS, RESOURCES } from './data';
import { bankRate, canPay, cpdSpots, downSites, EDGES, EDGES_AT, freeSite, hand, IXPS, linkSpots, otherEnd, protectedBy, reaches, score, yieldOf, SIDES, sitesOf, siteSpots, total, VERTICES, ZONES_AT } from './engine';
import type { Rng } from './engine';
import type { Action, Cost, GameState, Hand, MeasureId } from './types';

/** Algo que la CPU quiere conseguir: el primer paso, lo que cuesta todo y lo que vale */
interface Goal {
  step: Action;
  stepCost: Cost;
  cost: Cost;
  value: number;
}

const sum = (...cs: Cost[]): Hand => hand(Object.fromEntries(RESOURCES.map((r) => [r, cs.reduce((n, c) => n + (c[r] ?? 0), 0)])));
const times = (c: Cost, k: number): Cost => Object.fromEntries(RESOURCES.map((r) => [r, (c[r] ?? 0) * k]));
const missing = (h: Hand, c: Cost): number => RESOURCES.reduce((n, r) => n + Math.max(0, (c[r] ?? 0) - h[r]), 0);
/** Recursos ordenados del que más sobra al que menos, una vez apartado un coste */
const bySpare = (h: Hand, c: Cost) => [...RESOURCES].sort((a, b) => h[b] - (c[b] ?? 0) - (h[a] - (c[a] ?? 0)));

/** Lo que aporta producir en un cruce: más cuanto menos se tenga de ese recurso */
function siteValue(s: GameState, p: number, v: number): number {
  const h = hand();
  for (const w of sitesOf(s, p)) for (const z of ZONES_AT[w]) h[s.zones[z].res] += s.sites[w].cpd ? 2 : 1;
  let value = IXPS.includes(v) && bankRate(s, p) === 3 ? 1.2 : 0;
  for (const z of ZONES_AT[v]) value += 1 / (1 + 0.6 * h[s.zones[z].res]++);
  return value;
}

/** Camino más corto por enlaces libres desde la red propia hasta cada cruce, de tres como mucho */
function paths(s: GameState, p: number): Map<number, number[]> {
  const found = new Map<number, number[]>(VERTICES.filter((v) => reaches(s, p, v)).map((v) => [v, []]));
  const queue = [...found.keys()];
  for (const v of queue) {
    const path = found.get(v)!;
    if (path.length === 3) continue;
    for (const e of EDGES_AT[v]) {
      const w = otherEnd(e, v);
      if (s.links[e] !== undefined || found.has(w)) continue;
      found.set(w, [...path, e]);
      queue.push(w);
    }
  }
  return found;
}

const PV = 4;

function goals(s: GameState): Goal[] {
  const p = s.current;
  const me = s.players[p];
  const pts = score(s, p);
  const early = 1 - pts.total / s.target;
  const out: Goal[] = [];
  const add = (step: Action, stepCost: Cost, cost: Cost, value: number) => out.push({ step, stepCost, cost, value });

  for (const v of downSites(s, p)) add({ type: 'repair', v }, COST.repair, COST.repair, 3 * siteValue(s, p, v) * (s.sites[v].cpd ? 2 : 1));
  for (const v of cpdSpots(s)) add({ type: 'cpd', v }, COST.cpd, COST.cpd, PV + 3 * early * siteValue(s, p, v));

  for (const [v, path] of paths(s, p)) {
    if (!freeSite(s, v)) continue;
    const cost = sum(COST.site, times(COST.link, path.length));
    const value = PV + 3 * early * siteValue(s, p, v);
    if (path.length) add({ type: 'link', e: path[0] }, COST.link, cost, value);
    else add({ type: 'site', v }, COST.site, cost, value);
  }

  if (!pts.ring) {
    for (const side of SIDES) {
      const todo = side.filter((e) => s.links[e] !== p);
      const first = todo.find((e) => EDGES[e].some((v) => reaches(s, p, v)));
      if (first !== undefined && todo.every((e) => s.links[e] === undefined)) add({ type: 'link', e: first }, COST.link, times(COST.link, todo.length), 2 * PV + 1.5);
    }
  }

  const n = me.measures.length;
  const worth = (id: MeasureId): number => 1 + 1.5 * early + (n === 2 || n === 4 ? PV : 1) + s.market.filter((c) => CONTRACTS[c].needs === id).length * 1.2;
  for (const id of MEASURE_IDS) if (!me.measures.includes(id)) add({ type: 'measure', id }, COST.measure, COST.measure, worth(id));

  for (const id of s.market) {
    const c = CONTRACTS[id];
    if (protectedBy(s, p, c.needs)) add({ type: 'contract', id }, c.cost, c.cost, PV * c.pv + 0.5);
    else if (c.needs !== 'anillo') add({ type: 'measure', id: c.needs }, COST.measure, sum(COST.measure, c.cost), PV * c.pv + worth(c.needs));
  }
  return out;
}

/** Cambio con la banca que acerca al coste sin gastar lo que ese coste necesita */
function bankFor(s: GameState, cost: Cost): Action | null {
  const h = s.players[s.current].hand;
  const want = RESOURCES.find((r) => h[r] < (cost[r] ?? 0));
  const give = bySpare(h, cost)[0];
  return want && h[give] - (cost[give] ?? 0) >= bankRate(s, s.current) ? { type: 'swap', give, want } : null;
}

/** Cuántos cambios con la banca se pueden hacer con lo que sobra */
const swapsLeft = (s: GameState, cost: Cost): number => RESOURCES.reduce((n, r) => n + Math.floor(Math.max(0, s.players[s.current].hand[r] - (cost[r] ?? 0)) / bankRate(s, s.current)), 0);

const pick = <T>(items: T[], rng: Rng): T => items[Math.floor(rng() * items.length)];

function setupMove(s: GameState, rng: Rng, easy: boolean): Action {
  const p = s.current;
  if (s.phase === 'node') {
    const best = siteSpots(s)
      .map((v) => ({ v, n: siteValue(s, p, v) }))
      .sort((a, b) => b.n - a.n);
    return { type: 'site', v: easy ? pick(best.slice(0, 14), rng).v : best[0].v };
  }
  const reach = (e: number): number => {
    const w = otherEnd(e, s.lastSite!);
    return Math.max(...EDGES_AT[w].map((f) => otherEnd(f, w)).map((v) => (freeSite(s, v) ? siteValue(s, p, v) : 0)));
  };
  const spots = linkSpots(s);
  return { type: 'link', e: easy ? pick(spots, rng) : spots.sort((a, b) => reach(b) - reach(a))[0] };
}

/** Siguiente acción de quien juega. También la usa el botón «Consejo», siempre con el nivel experto. */
export function planTurn(s: GameState, rng: Rng = Math.random, level = s.level): Action {
  if (s.phase === 'node' || s.phase === 'link') return setupMove(s, rng, level === 'junior');
  if (s.phase === 'roll') return { type: 'roll' };
  if (s.phase === 'pick') {
    if (level === 'junior') return { type: 'pick', num: pick(s.dice!, rng) };
    const gain = (num: number): number => {
      const got = yieldOf(s, num).map(total);
      return got[s.current] - Math.max(...got.map((n, i) => (i === s.current ? 0 : n))) / 2;
    };
    return { type: 'pick', num: gain(s.dice![0]) >= gain(s.dice![1]) ? s.dice![0] : s.dice![1] };
  }
  const h = s.players[s.current].hand;
  const all = goals(s);
  const ready = all.filter((g) => canPay(h, g.stepCost));

  if (level === 'junior') return ready.length && rng() < 0.8 ? pick(ready, rng).step : { type: 'end' };

  const rank = (g: Goal): number => g.value / (level === 'senior' ? total(g.cost) + 1 : missing(h, g.cost) + 0.35 * total(g.cost) + 1);
  all.sort((a, b) => rank(b) - rank(a));
  const best = all[0];
  if (!best) return { type: 'end' };
  if (level === 'senior') {
    const now = all.find((g) => ready.includes(g));
    return now?.step ?? ((total(h) >= 6 && bankFor(s, best.stepCost)) || { type: 'end' });
  }

  // La experta elige una meta y no gasta en otra cosa lo que esa meta necesita
  if (ready.includes(best)) return best.step;
  if (missing(h, best.stepCost) <= swapsLeft(s, best.stepCost)) {
    const swap = bankFor(s, best.stepCost);
    if (swap) return swap;
  }
  const keep = Object.fromEntries(RESOURCES.map((r) => [r, Math.min(h[r], best.stepCost[r] ?? 0)]));
  return ready.sort((a, b) => rank(b) - rank(a)).find((g) => total(h) >= 9 || canPay(h, sum(g.stepCost, keep)))?.step ?? { type: 'end' };
}

/** La CPU acepta si el trato la acerca a su mejor meta y no ayuda a quien está a punto de ganar */
export function cpuAccepts(s: GameState): boolean {
  const o = s.offer!;
  const now = s.players[o.to].hand;
  if (!canPay(now, o.want) || score(s, o.from).total >= s.target - 2) return false;
  const plans = goals({ ...s, current: o.to });
  const view = (h: Hand): number => Math.max(0, ...plans.map((g) => g.value / (missing(h, g.cost) + 1))) + 0.25 * total(h);
  return view(sum(now, o.give, times(o.want, -1))) > view(now) + 0.2;
}

/** Trato que la CPU propone a una persona: una unidad que le sobra por la única que le falta */
function cpuOffer(s: GameState): Action | null {
  const h = s.players[s.current].hand;
  if (s.offered || s.level === 'junior' || s.round % 2) return null;
  const goal = goals(s)
    .filter((g) => missing(h, g.stepCost) === 1)
    .sort((a, b) => b.value - a.value)[0];
  if (!goal) return null;
  const want = RESOURCES.find((r) => h[r] < (goal.stepCost[r] ?? 0))!;
  const give = bySpare(h, goal.stepCost)[0];
  if (h[give] - (goal.stepCost[give] ?? 0) < 1) return null;
  // Los recursos están a la vista de todos: se lo pide a quien le sobra
  const to = s.players.findIndex((q, i) => i !== s.current && !q.cpu && q.hand[want] >= 2 && q.hand[give] <= 1);
  return to < 0 ? null : { type: 'offer', to, give: { [give]: 1 }, want: { [want]: 1 } };
}

/** Lo que hace la CPU ahora, o null si le toca a una persona */
export function cpuAction(s: GameState, rng: Rng = Math.random): Action | null {
  if (s.phase === 'over') return null;
  if (s.notice) return s.players.every((p) => p.cpu) ? { type: 'ack' } : null;
  if (s.offer) return s.players[s.offer.to].cpu ? { type: 'answer', ok: cpuAccepts(s) } : null;
  if (!s.players[s.current].cpu) return null;
  const step = planTurn(s, rng);
  return step.type === 'end' ? (cpuOffer(s) ?? step) : step;
}
