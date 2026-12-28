import test from 'node:test';
import assert from 'node:assert/strict';
import { generateBoard, hasAdjacentHotNumbers } from './board';
import {
  buildCluster,
  buildNode,
  buildRoad,
  buyDevCard,
  calculateVictoryPoints,
  canPlayDevCard,
  computeLongestRoadForPlayer,
  createInitialGame,
  discardPlayerCards,
  endTurn,
  executePlayerTrade,
  getBankTradeRate,
  getValidNodeVertices,
  moveRobber,
  placeSetupNode,
  placeSetupRoad,
  playDevCard,
  rollDice,
  satisfiesDistanceRule,
  totalCards,
  tradeWithBank,
} from './rules';
import { evaluateBotTradeOffer } from './ai';
import { EMPTY_HAND, GameConfig, TerrainType } from './types';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const DEFAULT_4P_CONFIG: GameConfig = {
  players: [
    { name: 'Ana', color: 'rojo', isBot: false },
    { name: 'Bot Alfa', color: 'azul', isBot: true },
    { name: 'Bot Beta', color: 'naranja', isBot: true },
    { name: 'Bot Gamma', color: 'blanco', isBot: true },
  ],
};

test('board has exact Catan topology: 19 hexes, 54 vertices, 72 edges, 9 ports', () => {
  const board = generateBoard(makeSeededRng(42));
  assert.equal(board.hexes.length, 19);
  assert.equal(board.vertices.length, 54);
  assert.equal(board.edges.length, 72);
  assert.equal(board.ports.length, 9);

  // Coastal edges = 30
  assert.equal(board.edges.filter((e) => e.isCoastal).length, 30);

  // Resource terrain distribution
  const counts: Record<TerrainType, number> = {
    fibra: 0,
    silicio: 0,
    ancho: 0,
    energia: 0,
    cripto: 0,
    blackhole: 0,
  };
  board.hexes.forEach((h) => counts[h.terrain]++);
  assert.deepEqual(counts, {
    fibra: 4,
    silicio: 3,
    ancho: 4,
    energia: 4,
    cripto: 3,
    blackhole: 1,
  });

  // Ports: 4 generic + 1 of each 5 resources
  const portCounts: Record<string, number> = {};
  board.ports.forEach((p) => {
    portCounts[p.type] = (portCounts[p.type] ?? 0) + 1;
  });
  assert.equal(portCounts.generic, 4);
  assert.equal(portCounts.fibra, 1);
  assert.equal(portCounts.silicio, 1);
  assert.equal(portCounts.ancho, 1);
  assert.equal(portCounts.energia, 1);
  assert.equal(portCounts.cripto, 1);

  // No adjacent 6 or 8 tokens
  assert.equal(
    hasAdjacentHotNumbers(
      board.hexes.map((h) => ({ q: h.q, r: h.r })),
      board.hexes.map((h) => h.numberToken)
    ),
    false
  );
});

test('dev deck has exactly 25 official cards', () => {
  const game = createInitialGame(DEFAULT_4P_CONFIG, makeSeededRng(7));
  assert.equal(game.devDeck.length, 25);
  const c = { firewall: 0, iso: 0, tendido: 0, overclock: 0, monopolio: 0 };
  game.devDeck.forEach((t) => c[t]++);
  assert.deepEqual(c, {
    firewall: 14,
    iso: 5,
    tendido: 2,
    overclock: 2,
    monopolio: 2,
  });
});

test('snake setup grants starting resources on 2nd node and enforces distance rule', () => {
  let state = createInitialGame(DEFAULT_4P_CONFIG, makeSeededRng(101));
  assert.deepEqual(state.setupSequence, [0, 1, 2, 3, 3, 2, 1, 0]);
  assert.equal(state.phase, 'setup_node');

  for (let step = 0; step < state.setupSequence.length; step++) {
    const activeId = state.currentPlayerIndex;
    const validNodes = getValidNodeVertices(state, activeId, true);
    assert.ok(validNodes.length > 0);
    const chosenNode = validNodes[0];
    state = placeSetupNode(state, chosenNode);
    assert.equal(state.phase, 'setup_road');

    // Distance rule prevents placing on adjacent vertex
    const adj = state.board.vertices[chosenNode].adjacentVertexIds[0];
    assert.equal(satisfiesDistanceRule(state, adj), false);

    // Connect a valid setup road
    const adjEdge = state.board.vertices[chosenNode].edgeIds.find(
      (eId) => state.roads[eId] === undefined
    )!;
    state = placeSetupRoad(state, adjEdge);
  }

  assert.equal(state.phase, 'roll');
  assert.equal(state.currentPlayerIndex, 0);
  // Everyone has 2 nodes = 2 VP
  state.players.forEach((p) => {
    assert.equal(calculateVictoryPoints(state, p.id).publicVP, 2);
  });
  // Player 0 received at least 1 starting resource from round 2 node
  assert.ok(totalCards(state.players[0].resources) >= 1);
});

test('rolling 7 triggers DDoS discard for >7 cards and robber movement', () => {
  let state = createInitialGame(DEFAULT_4P_CONFIG, makeSeededRng(15));
  state = {
    ...state,
    phase: 'roll',
    setupStep: 8,
    currentPlayerIndex: 0,
    players: state.players.map((p, idx) =>
      idx === 1
        ? { ...p, resources: { fibra: 3, silicio: 2, ancho: 2, energia: 2, cripto: 0 } } // 9 cards -> discard 4
        : p
    ),
  };

  const { state: after7 } = rollDice(state, 3, 4);
  assert.equal(after7.phase, 'discard');
  assert.deepEqual(after7.discardQueue, [1]);

  // Discarding wrong count does nothing
  const wrong = discardPlayerCards(after7, 1, { fibra: 2, silicio: 0, ancho: 0, energia: 0, cripto: 0 });
  assert.equal(wrong.phase, 'discard');

  // Discarding exact floor(9/2) = 4 moves to robber phase
  const afterDiscard = discardPlayerCards(after7, 1, {
    fibra: 2,
    silicio: 1,
    ancho: 1,
    energia: 0,
    cripto: 0,
  });
  assert.equal(afterDiscard.phase, 'move_robber');
  assert.equal(totalCards(afterDiscard.players[1].resources), 5);

  const otherHex = afterDiscard.board.hexes.find((h) => h.id !== afterDiscard.robberHexId)!.id;
  const afterMove = moveRobber(afterDiscard, otherHex);
  assert.equal(afterMove.robberHexId, otherHex);
  assert.equal(afterMove.phase, 'main');
});

test('longest road DFS counts >=5 continuous links and breaks on opponent node', () => {
  let state = createInitialGame(DEFAULT_4P_CONFIG, makeSeededRng(9));
  // Pick a simple chain of 5 edges for player 0
  const visitedEdges: number[] = [];
  const visitedVerts: number[] = [];
  let currentV = 0;
  visitedVerts.push(currentV);
  for (let i = 0; i < 5; i++) {
    const v = state.board.vertices[currentV];
    const nextEdgeId = v.edgeIds.find((eId) => {
      if (visitedEdges.includes(eId)) return false;
      const e = state.board.edges[eId];
      const other = e.v1 === currentV ? e.v2 : e.v1;
      return !visitedVerts.includes(other);
    });
    assert.ok(nextEdgeId !== undefined);
    visitedEdges.push(nextEdgeId);
    const e = state.board.edges[nextEdgeId];
    currentV = e.v1 === currentV ? e.v2 : e.v1;
    visitedVerts.push(currentV);
  }

  const roads: Record<number, number> = {};
  visitedEdges.forEach((eId) => (roads[eId] = 0));
  state = { ...state, roads };

  assert.equal(computeLongestRoadForPlayer(state, 0), 5);

  // Place opponent settlement right in the middle vertex to break continuity
  const midV = visitedVerts[2];
  state = {
    ...state,
    buildings: { [midV]: { playerId: 1, type: 'nodo' } },
  };
  assert.equal(computeLongestRoadForPlayer(state, 0), 3);
});

test('bank trade respects 4:1, 3:1 generic port, and 2:1 resource port', () => {
  let state = createInitialGame(DEFAULT_4P_CONFIG, makeSeededRng(21));
  state = {
    ...state,
    phase: 'main',
    currentPlayerIndex: 0,
    players: state.players.map((p, idx) =>
      idx === 0 ? { ...p, resources: { fibra: 6, silicio: 0, ancho: 0, energia: 0, cripto: 0 } } : p
    ),
  };

  assert.equal(getBankTradeRate(state, 0, 'fibra'), 4);
  const after4 = tradeWithBank(state, 'fibra', 'cripto');
  assert.equal(after4.players[0].resources.fibra, 2);
  assert.equal(after4.players[0].resources.cripto, 1);

  // Give player 0 a generic 3:1 port
  const genPort = state.board.ports.find((p) => p.type === 'generic')!;
  state = { ...state, buildings: { [genPort.v1]: { playerId: 0, type: 'nodo' } } };
  assert.equal(getBankTradeRate(state, 0, 'fibra'), 3);

  // Give player 0 the fibra 2:1 port
  const fibPort = state.board.ports.find((p) => p.type === 'fibra')!;
  state = {
    ...state,
    buildings: {
      ...state.buildings,
      [fibPort.v1]: { playerId: 0, type: 'nodo' },
    },
  };
  assert.equal(getBankTradeRate(state, 0, 'fibra'), 2);
  assert.equal(getBankTradeRate(state, 0, 'silicio'), 3);
});

test('dev cards cannot be played on the same turn bought, except ISO reaching 10 PV wins', () => {
  let state = createInitialGame(DEFAULT_4P_CONFIG, makeSeededRng(33));
  state = {
    ...state,
    phase: 'main',
    turnNumber: 3,
    currentPlayerIndex: 0,
    devDeck: ['firewall', 'iso'],
    players: state.players.map((p, idx) =>
      idx === 0 ? { ...p, resources: { fibra: 0, silicio: 0, ancho: 2, energia: 2, cripto: 2 } } : p
    ),
  };

  state = buyDevCard(state);
  const fw = state.players[0].devCards[0];
  assert.equal(fw.type, 'firewall');
  assert.equal(canPlayDevCard(state, 0, fw.id), false);

  // Next turn (turn 4) player can play it
  state = endTurn(state);
  state = { ...state, phase: 'main', currentPlayerIndex: 0, turnNumber: 4, playedDevThisTurn: false };
  assert.equal(canPlayDevCard(state, 0, fw.id), true);

  state = playDevCard(state, fw.id);
  assert.equal(state.phase, 'move_robber');
  assert.equal(state.players[0].firewallsPlayed, 1);

  // Test bot trade evaluation accepts favorable trade
  const botHand = { fibra: 0, silicio: 0, ancho: 0, energia: 3, cripto: 0 };
  const tradeState = {
    ...state,
    phase: 'main' as const,
    players: state.players.map((p, idx) => (idx === 1 ? { ...p, resources: botHand } : p)),
  };
  const favorableOffer = {
    fromPlayerId: 0,
    give: { ...EMPTY_HAND(), fibra: 1, silicio: 1 },
    want: { ...EMPTY_HAND(), energia: 1 },
  };
  assert.equal(evaluateBotTradeOffer(tradeState, 1, favorableOffer), true);
});

test('building node, cluster, and road deducts exact official costs and triggers victory at 10 PV', () => {
  let state = createInitialGame(DEFAULT_4P_CONFIG, makeSeededRng(55));
  const v0 = 10;
  const e0 = state.board.vertices[v0].edgeIds[0];
  const e1 = state.board.vertices[v0].edgeIds[1];
  const v1 = state.board.edges[e0].v1 === v0 ? state.board.edges[e0].v2 : state.board.edges[e0].v1;
  const v2 = state.board.vertices[v1].adjacentVertexIds.find((id) => id !== v0 && !state.board.vertices[v0].adjacentVertexIds.includes(id))!;
  const e2 = state.board.vertices[v1].edgeIds.find((id) => {
    const e = state.board.edges[id];
    return e.v1 === v2 || e.v2 === v2;
  })!;

  state = {
    ...state,
    phase: 'main',
    currentPlayerIndex: 0,
    buildings: {
      [v0]: { playerId: 0, type: 'nodo' },
    },
    roads: {
      [e0]: 0,
      [e2]: 0,
    },
    players: state.players.map((p, idx) =>
      idx === 0
        ? {
            ...p,
            resources: { fibra: 3, silicio: 3, ancho: 2, energia: 4, cripto: 4 },
            devCards: [
              { id: 'iso-1', type: 'iso', boughtOnTurn: 1, played: false },
              { id: 'iso-2', type: 'iso', boughtOnTurn: 1, played: false },
              { id: 'iso-3', type: 'iso', boughtOnTurn: 1, played: false },
              { id: 'iso-4', type: 'iso', boughtOnTurn: 1, played: false },
              { id: 'iso-5', type: 'iso', boughtOnTurn: 1, played: false },
            ],
          }
        : p
    ),
  };

  // Build road (costs 1 fib + 1 sil)
  state = buildRoad(state, e1, false);
  assert.equal(state.players[0].resources.fibra, 2);
  assert.equal(state.players[0].resources.silicio, 2);

  // Build node at v2 (costs 1 fib + 1 sil + 1 ancho + 1 energia)
  state = buildNode(state, v2);
  assert.equal(state.players[0].resources.fibra, 1);
  assert.equal(state.players[0].resources.silicio, 1);
  assert.equal(state.players[0].resources.ancho, 1);
  assert.equal(state.players[0].resources.energia, 3);

  // Upgrade v0 to cluster (costs 2 energia + 3 cripto)
  state = buildCluster(state, v0);
  assert.equal(state.players[0].resources.energia, 1);
  assert.equal(state.players[0].resources.cripto, 1);

  // Execute trade test helper
  const afterTrade = executePlayerTrade(
    {
      ...state,
      phase: 'main',
      players: state.players.map((p, idx) =>
        idx === 1 ? { ...p, resources: { ...EMPTY_HAND(), cripto: 1 } } : p
      ),
    },
    {
      fromPlayerId: 0,
      give: { ...EMPTY_HAND(), fibra: 1 },
      want: { ...EMPTY_HAND(), cripto: 1 },
    },
    1
  );
  assert.equal(afterTrade.players[0].resources.cripto, 2);

  // 2 (cluster) + 1 (node) + 5 (ISO) = 8 PV; add 1 more cluster to reach 10 PV
  const extraV = getValidNodeVertices(state, 0, true)[0];
  state = {
    ...state,
    phase: 'main',
    buildings: {
      ...state.buildings,
      [extraV]: { playerId: 0, type: 'nodo' },
    },
    players: state.players.map((p, idx) =>
      idx === 0 ? { ...p, resources: { fibra: 0, silicio: 0, ancho: 0, energia: 2, cripto: 3 } } : p
    ),
  };
  state = buildCluster(state, extraV);
  assert.equal(state.phase, 'gameover');
  assert.equal(state.winnerId, 0);
  assert.ok(calculateVictoryPoints(state, 0).totalVP >= 10);
});
