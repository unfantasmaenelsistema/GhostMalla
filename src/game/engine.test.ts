import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { cpuAccepts, cpuAction, planTurn } from './ai';
import { CONTRACTS, COST, EVENTS, INCIDENTS, MEASURE_IDS, RESOURCES } from './data';
import { apply, bankRate, chanceAt, CORNERS, createGame, EDGES, EDGES_AT, hand, hasRing, linkSpots, linksOf, MAX_ROUNDS, randomZones, ranking, score, SIDES, siteSpots, total, VERTICES, ZONES_AT, COLS } from './engine';
import { pickQuestion, QUESTIONS } from './quiz';
import { isValidSave } from './storage';
import type { Action, GameState, Level } from './types';

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}
const fresh = (n = 2, cpu = false, level: Level = 'arquitecto', seed = 1): GameState => createGame({ players: Array.from({ length: n }, (_, i) => ({ name: `E${i}`, cpu })), level, target: 13, events: false, quiz: true }, seeded(seed));
/** Partida en la fase principal, sin nada construido y con recursos de sobra */
function ready(f: (s: GameState) => void = () => {}, n = 2): GameState {
  const s = fresh(n);
  Object.assign(s, { phase: 'main', setup: 2 * n, dice: [1, 2], active: 1 });
  for (const p of s.players) p.hand = hand({ fibra: 9, energia: 9, hardware: 9, software: 9, personal: 9 });
  f(s);
  return s;
}
const must = (s: GameState, a: Action, rng = seeded(3)): GameState => {
  const r = apply(s, a, rng);
  assert.ok(r, `debería permitirse ${JSON.stringify(a)}`);
  return r;
};
/** Generador que saca los dados pedidos y después sigue con la semilla */
const dice = (...d: number[]) => {
  const next = seeded(5);
  return () => (d.length ? (d.shift()! - 0.5) / 6 : next());
};
const site = (p: number, more = {}) => ({ p, cpd: false, down: false, ...more });

test('el mapa tiene 24 distritos, 35 cruces y 58 enlaces bien unidos', () => {
  assert.equal(CORNERS.length, 24);
  assert.equal(VERTICES.length, 35);
  assert.equal(EDGES.length, 58);
  assert.ok(SIDES.flat().every((e) => e >= 0));
  assert.equal(EDGES_AT.flat().length, 116);
});

test('cada número sale en cuatro distritos con recursos distintos y sin vecinos iguales', () => {
  for (let k = 1; k <= 50; k++) {
    const z = randomZones(seeded(k));
    for (let n = 1; n <= 6; n++) assert.equal(new Set(z.filter((x) => x.num === n).map((x) => x.res)).size, 4);
    assert.ok(z.every((x, i) => (i % COLS === COLS - 1 || z[i + 1].num !== x.num) && z[i + COLS]?.num !== x.num));
  }
});

test('la colocación inicial va y vuelve, y no gasta recursos', () => {
  let s = fresh(3);
  const order: number[] = [];
  while (s.phase !== 'roll') {
    order.push(s.current);
    s = must(s, { type: 'site', v: siteSpots(s)[0] });
    assert.equal(apply(s, { type: 'link', e: linkSpots(s).includes(0) ? 57 : 0 }), null);
    s = must(s, { type: 'link', e: linkSpots(s)[0] });
  }
  assert.deepEqual(order, [0, 1, 2, 2, 1, 0]);
  assert.equal(s.current, 0);
  assert.ok(s.players.every((p) => total(p.hand) === 5));
});

test('un distrito admite dos nodos y no se construye sin enlace propio', () => {
  const s = ready((d) => {
    d.sites = { 8: site(0), 9: site(1) };
    d.links = { [EDGES_AT[8][0]]: 0 };
  });
  assert.ok(!siteSpots(s).includes(1) && !siteSpots(s).includes(16));
  assert.equal(apply(s, { type: 'site', v: 34 }), null);
});

test('construir cobra el coste exacto y sin recursos no se puede', () => {
  let s = ready((d) => {
    d.sites = { 0: site(0) };
  });
  s = must(s, { type: 'link', e: EDGES_AT[0][0] });
  assert.equal(s.players[0].hand.fibra, 8);
  s = must(s, { type: 'cpd', v: 0 });
  assert.equal(total(s.players[0].hand), 45 - total(COST.link) - total(COST.cpd));
  assert.equal(score(s, 0).total, 2);
  s.players[0].hand = hand();
  assert.equal(apply(s, { type: 'link', e: EDGES_AT[0][1] }), null);
});

test('solo cobra el número elegido, y un CPD cobra el doble', () => {
  const s = ready((d) => {
    d.phase = 'roll';
    d.sites = { 8: site(0, { cpd: true }) };
    for (const p of d.players) p.hand = hand();
  });
  const [a, b] = [...new Set(ZONES_AT[8].map((z) => s.zones[z].num))];
  const r = must(s, { type: 'roll' }, dice(a, b));
  assert.equal(r.phase, 'pick');
  assert.equal(total(r.players[0].hand), 0);
  assert.equal(apply(r, { type: 'pick', num: [1, 2, 3, 4, 5, 6].find((n) => n !== a && n !== b)! }), null);
  assert.equal(apply(r, { type: 'end' }), null);
  const m = must(r, { type: 'pick', num: a });
  assert.equal(total(m.players[0].hand), 2 * ZONES_AT[8].filter((z) => s.zones[z].num === a).length);
});

test('no se puede construir ni terminar sin tirar', () => {
  const s = ready((d) => {
    d.phase = 'roll';
    d.sites = { 0: site(0) };
  });
  for (const a of [{ type: 'link', e: EDGES_AT[0][0] }, { type: 'end' }, { type: 'measure', id: 'mfa' }, { type: 'swap', give: 'fibra', want: 'energia' }] as Action[]) assert.equal(apply(s, a), null);
});

test('cada incidente golpea a quien no se protege y respeta a quien sí', () => {
  (Object.keys(INCIDENTS) as (keyof typeof INCIDENTS)[]).forEach((id, i) => {
    const s = ready((d) => {
      d.phase = 'roll';
      d.players[0].measures = [...MEASURE_IDS];
      d.sites = { 0: site(0), 8: site(1), 34: site(1) };
      d.links = Object.fromEntries(SIDES[0].map((e) => [e, 0]));
    });
    const r = must(s, { type: 'roll' }, dice(i + 1, i + 1));
    assert.equal(r.notice?.id, id);
    assert.equal(r.phase, 'main');
    assert.deepEqual(r.players[0], s.players[0]);
    assert.notDeepEqual([r.players[1], r.sites], [s.players[1], s.sites]);
    assert.equal(r.blocked, 1);
    assert.equal(apply(r, { type: 'end' }), null);
    assert.equal(must(r, { type: 'ack' }).notice, null);
    if (id === 'vulnerabilidad') assert.ok(r.sites[8].down && !r.sites[34].down);
    if (id === 'ransomware') assert.equal(total(r.players[1].hand), 23);
    if (id === 'phishing') assert.equal(total(r.players[1].hand), 43);
  });
});

test('el DDoS anula una producción y solo una', () => {
  let s = ready((d) => {
    d.phase = 'roll';
    d.sites = { 8: site(0) };
    d.players[0].congested = true;
    d.players[0].hand = hand();
  });
  const n = s.zones[ZONES_AT[8][0]].num;
  s = must(must(s, { type: 'roll' }, dice(n, (n % 6) + 1)), { type: 'pick', num: n });
  assert.equal(total(s.players[0].hand), 0);
  assert.equal(s.players[0].congested, false);
});

test('un nodo comprometido no produce ni se amplía hasta repararlo', () => {
  let s = ready((d) => {
    d.sites = { 8: site(0, { down: true }) };
  });
  assert.equal(apply(s, { type: 'cpd', v: 8 }), null);
  s = must(s, { type: 'repair', v: 8 });
  must(s, { type: 'cpd', v: 8 });
});

test('cuatro enlaces alrededor de un distrito cierran un anillo que vale 2 puntos', () => {
  let s = ready((d) => {
    d.sites = { 0: site(0) };
  });
  for (const e of SIDES[0]) {
    assert.equal(hasRing(s, 0), false);
    s = must(s, { type: 'link', e });
  }
  assert.ok(hasRing(s, 0));
  assert.equal(score(s, 0).ring, 2);
});

test('un contrato exige su protección y repone la oferta', () => {
  let s = ready((d) => {
    d.market = ['banco', 'hospital', 'tienda'];
    d.deck = (Object.keys(CONTRACTS) as (keyof typeof CONTRACTS)[]).filter((c) => !d.market.includes(c));
  });
  assert.equal(apply(s, { type: 'contract', id: 'banco' }), null);
  s = must(must(s, { type: 'measure', id: 'mfa' }), { type: 'contract', id: 'banco' });
  assert.equal(score(s, 0).contracts, 2);
  assert.equal(s.market.length, 3);
  assert.equal(apply(s, { type: 'measure', id: 'mfa' }), null);
});

test('la banca cambia 3 por 1, y 2 por 1 con un nodo en un punto neutro', () => {
  const s = ready((d) => {
    d.sites = { 2: site(1) };
  });
  assert.equal(bankRate(s, 0), 3);
  assert.equal(bankRate(s, 1), 2);
  const r = must(s, { type: 'swap', give: 'fibra', want: 'energia' });
  assert.deepEqual([r.players[0].hand.fibra, r.players[0].hand.energia], [6, 10]);
});

test('un trato no cambia nada hasta que la otra parte acepta', () => {
  const s = ready();
  const offer: Action = { type: 'offer', to: 1, give: { fibra: 2 }, want: { energia: 1 } };
  const o = must(s, offer);
  assert.deepEqual(o.players, s.players);
  assert.equal(apply(o, { type: 'end' }), null);
  assert.deepEqual(must(o, { type: 'answer', ok: false }).players, s.players);
  const y = must(o, { type: 'answer', ok: true });
  assert.deepEqual([y.players[0].hand.fibra, y.players[1].hand.fibra, y.players[0].hand.energia], [7, 11, 10]);
  for (const bad of [{ give: {}, want: { energia: 1 } }, { give: { fibra: 1 }, want: { fibra: 1 } }, { give: { fibra: 10 }, want: { energia: 1 } }, { give: { fibra: -1 }, want: { energia: 1 } }]) assert.equal(apply(s, { type: 'offer', to: 1, ...bad }), null);
});

test('la CPU rechaza regalar recursos y ayudar a quien va a ganar', () => {
  const s = ready((d) => {
    d.players[1].cpu = true;
    d.players[1].hand = hand({ software: 2, fibra: 1 });
  });
  assert.equal(cpuAccepts(must(s, { type: 'offer', to: 1, give: { fibra: 1 }, want: { software: 2 } })), false);
  const good: Action = { type: 'offer', to: 1, give: { personal: 2 }, want: { fibra: 1 } };
  assert.equal(cpuAccepts(must(s, good)), true);
  s.players[0].contracts = ['banco', 'hospital', 'videojuegos', 'aguas', 'aseguradora', 'emergencias'];
  assert.equal(cpuAccepts(must(s, good)), false);
});

test('una pregunta solo premia una vez', () => {
  const a: Action = { type: 'quiz', id: 'mfa1', ok: true, res: 'fibra' };
  const s = must(ready(), a);
  assert.equal(s.players[0].hand.fibra, 10);
  assert.equal(apply(s, a), null);
});

test('al llegar a la meta se completa la ronda y gana quien tenga más puntos', () => {
  const all = Object.keys(CONTRACTS) as (keyof typeof CONTRACTS)[];
  let s = ready((d) => {
    d.target = 9;
    d.players[0].contracts = all.filter((c) => CONTRACTS[c].pv === 2).slice(0, 5);
    d.sites = Object.fromEntries([1, 5, 15, 19, 29, 33].map((v) => [v, site(1, { cpd: true })]));
  });
  s = must(s, { type: 'end' });
  assert.equal(s.phase, 'roll');
  s = must({ ...s, phase: 'main' }, { type: 'end' });
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 1);
  assert.equal(apply(s, { type: 'end' }), null);
});

test('la partida acaba en la última ronda aunque nadie llegue a la meta', () => {
  const s = must(ready((d) => Object.assign(d, { round: MAX_ROUNDS, current: 1 })), { type: 'end' });
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, ranking(s)[0]);
});

test('hay una noticia cada tres rondas y nunca quita recursos', () => {
  const seen = new Set<string>();
  for (let k = 1; k < 60; k++) {
    const s = ready((d) => Object.assign(d, { events: true, round: 2, current: 1, sites: { 2: site(0, { cpd: true }) } }));
    const r = must(s, { type: 'end' }, seeded(k * 7919));
    assert.equal(r.notice?.kind, 'event');
    seen.add(r.notice!.id);
    r.players.forEach((p, i) => RESOURCES.forEach((x) => assert.ok(p.hand[x] >= s.players[i].hand[x])));
  }
  assert.equal(seen.size, Object.keys(EVENTS).length);
});

test('la probabilidad de un cruce es la exacta', () => {
  const s = fresh();
  s.zones[0].num = 4;
  assert.equal(chanceAt(s, 0), 10 / 36);
});

test('las preguntas cubren todos los temas y la longitud no delata la correcta', () => {
  for (const t of [...MEASURE_IDS, 'anillo'] as const) assert.ok(QUESTIONS.filter((q) => q.topic === t).length >= 3);
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, QUESTIONS.length);
  const rank = (q: (typeof QUESTIONS)[number]) => [...q.options].sort((a, b) => a.length - b.length).indexOf(q.options[0]);
  for (const k of [0, 1, 2]) assert.ok(QUESTIONS.filter((q) => rank(q) === k).length <= QUESTIONS.length / 2, `posición ${k}: ${QUESTIONS.filter((q) => rank(q) === k).length}`);
  const s = fresh();
  s.asked = ['mfa1', 'mfa2', 'mfa3'];
  assert.equal(pickQuestion(s, 'mfa'), null);
});

test('las partidas de CPU terminan siempre, sin jugadas ilegales y con guardados válidos', () => {
  for (const level of ['junior', 'senior', 'arquitecto'] as Level[]) {
    for (let g = 0; g < 12; g++) {
      const rng = seeded(100 + g);
      let s = createGame({ players: Array.from({ length: 2 + (g % 3) }, () => ({ name: '', cpu: true })), level, target: [9, 13, 17][g % 3], events: true, quiz: false }, rng);
      for (let k = 0; s.phase !== 'over'; k++) {
        assert.ok(k < 5000);
        assert.ok(isValidSave(JSON.parse(JSON.stringify(s))));
        s = must(s, cpuAction(s, rng)!, rng);
        assert.ok(s.players.every((p) => RESOURCES.every((r) => p.hand[r] >= 0)));
      }
    }
  }
});

test('la CPU no actúa por una persona', () => {
  const s = ready();
  assert.equal(cpuAction(s), null);
  assert.equal(cpuAction({ ...s, players: [s.players[0], { ...s.players[1], cpu: true }], notice: { kind: 'event', id: 'solar', lines: [] } }), null);
  assert.ok(planTurn(s));
});

test('un guardado dañado se descarta', () => {
  let s = fresh();
  s = must(s, { type: 'site', v: 8 });
  assert.ok(isValidSave(s));
  const bad: ((d: any) => void)[] = [(d) => (d.zones[0].num = 9), (d) => d.deck.pop(), (d) => (d.players[0].hand.fibra = -1), (d) => (d.sites[99] = site(0)), (d) => (d.lastSite = 3), (d) => (d.phase = 'x'), (d) => (d.board = d.zones = 5), (d) => (d.offer = { from: 0, to: 0, give: {}, want: {} }), (d) => (d.target = 1), (d) => (d.notice = { kind: 'event', id: 'x', lines: [] }), (d) => (d.gains = [])];
  for (const f of bad) {
    const d = structuredClone(s);
    f(d);
    assert.equal(isValidSave(d), false, f.toString());
  }
  for (const x of [null, 5, 'a', {}, []]) assert.equal(isValidSave(x), false);
  assert.equal(linksOf(s, 0).length, 0);
});
