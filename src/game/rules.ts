import { generateBoard, shuffle } from './board';
import { CLOUD_EVENTS, CloudEventId } from './education';
import {
  BUILD_COSTS,
  ConceptId,
  DEFAULT_GAME_OPTIONS,
  DEV_CARD_META,
  DevCardType,
  EMPTY_HAND,
  GAME_SAVE_VERSION,
  GameConfig,
  GameState,
  LogEntry,
  MAX_CLUSTERS,
  MAX_NODES,
  MAX_ROADS,
  MIN_LARGEST_ARMY,
  MIN_LONGEST_ROAD,
  PLAYER_COLOR_META,
  Player,
  RESOURCE_META,
  RESOURCE_TYPES,
  ResourceHand,
  ResourceType,
  TradeOffer,
  VICTORY_POINTS_TO_WIN,
} from './types';

export function unlockConcept(state: GameState, concept: ConceptId): GameState {
  if (state.unlockedConcepts.includes(concept)) return state;
  return {
    ...state,
    unlockedConcepts: [...state.unlockedConcepts, concept],
  };
}

export function createEmptyHistogram(): Record<number, number> {
  const h: Record<number, number> = {};
  for (let i = 2; i <= 12; i++) h[i] = 0;
  return h;
}

export function buildDevDeck(rng: () => number = Math.random): DevCardType[] {
  const deck: DevCardType[] = [];
  (Object.keys(DEV_CARD_META) as DevCardType[]).forEach((type) => {
    const count = DEV_CARD_META[type].count;
    for (let i = 0; i < count; i++) {
      deck.push(type);
    }
  });
  return shuffle(deck, rng);
}

export function totalCards(hand: ResourceHand): number {
  return RESOURCE_TYPES.reduce((sum, r) => sum + (hand[r] || 0), 0);
}

export function canAfford(hand: ResourceHand, cost: Partial<ResourceHand>): boolean {
  return RESOURCE_TYPES.every((r) => (hand[r] || 0) >= (cost[r] || 0));
}

export function subtractResources(hand: ResourceHand, cost: Partial<ResourceHand>): ResourceHand {
  const next = { ...hand };
  RESOURCE_TYPES.forEach((r) => {
    next[r] = Math.max(0, (next[r] || 0) - (cost[r] || 0));
  });
  return next;
}

export function addResources(hand: ResourceHand, delta: Partial<ResourceHand>): ResourceHand {
  const next = { ...hand };
  RESOURCE_TYPES.forEach((r) => {
    next[r] = (next[r] || 0) + (delta[r] || 0);
  });
  return next;
}

export function appendLog(
  state: GameState,
  text: string,
  kind: LogEntry['kind'] = 'info',
  playerColor?: LogEntry['playerColor']
): GameState {
  const entry: LogEntry = {
    id: state.nextLogId,
    turn: state.turnNumber,
    text,
    kind,
    playerColor,
  };
  return {
    ...state,
    logs: [entry, ...state.logs].slice(0, 60),
    nextLogId: state.nextLogId + 1,
  };
}

export function createInitialGame(config: GameConfig, rng: () => number = Math.random): GameState {
  const board = generateBoard(rng);
  const desertHex = board.hexes.find((h) => h.terrain === 'blackhole') ?? board.hexes[0];

  const players: Player[] = config.players.map((p, idx) => ({
    id: idx,
    name: p.name.trim() || `Arquitecto ${idx + 1}`,
    color: p.color,
    isBot: p.isBot,
    resources: EMPTY_HAND(),
    devCards: [],
    firewallsPlayed: 0,
    longestRoadLength: 0,
    remainingRoads: MAX_ROADS,
    remainingNodes: MAX_NODES,
    remainingClusters: MAX_CLUSTERS,
  }));

  // Snake order: 0..n-1, n-1..0
  const forward = players.map((p) => p.id);
  const setupSequence = [...forward, ...[...forward].reverse()];

  let state: GameState = {
    version: GAME_SAVE_VERSION,
    board,
    players,
    buildings: {},
    roads: {},
    robberHexId: desertHex.id,
    devDeck: buildDevDeck(rng),
    currentPlayerIndex: setupSequence[0],
    setupSequence,
    setupStep: 0,
    lastSetupNodeId: null,
    phase: 'setup_node',
    previousPhaseBeforeRobber: null,
    turnNumber: 1,
    dice: null,
    hasRolled: false,
    playedDevThisTurn: false,
    roadBuildingRemaining: 0,
    discardQueue: [],
    stealCandidates: [],
    longestRoadOwnerId: null,
    longestRoadLength: 0,
    largestArmyOwnerId: null,
    largestArmyCount: 0,
    winnerId: null,
    logs: [],
    nextLogId: 1,
    nextDevCardId: 1,
    options: {
      ...DEFAULT_GAME_OPTIONS,
      ...(config.options ?? {}),
    },
    unlockedConcepts: ['nodo', 'enlace'],
    stats: {
      rollsCount: 0,
      ddosCount: 0,
      tradesCount: 0,
      portTradesCount: 0,
      robberBlocksCount: 0,
      diceHistogram: createEmptyHistogram(),
      quizCorrect: 0,
      quizTotal: 0,
      eventsTriggered: 0,
    },
  };

  state = appendLog(
    state,
    `Despliegue inicial (orden serpiente). Turno de ${players[0].name} para colocar su 1.er Nodo.`,
    'info',
    players[0].color
  );
  return state;
}

/**
 * Calculates public VP (without hidden ISO cards) and total VP (with ISO cards).
 */
export function calculateVictoryPoints(
  state: GameState,
  playerId: number
): { publicVP: number; isoVP: number; totalVP: number; nodes: number; clusters: number } {
  let nodes = 0;
  let clusters = 0;
  Object.values(state.buildings).forEach((b) => {
    if (b.playerId !== playerId) return;
    if (b.type === 'nodo') nodes++;
    if (b.type === 'cluster') clusters++;
  });

  let publicVP = nodes + clusters * 2;
  if (state.longestRoadOwnerId === playerId) publicVP += 2;
  if (state.largestArmyOwnerId === playerId) publicVP += 2;

  const isoVP = state.players[playerId].devCards.filter((c) => c.type === 'iso').length;
  return {
    publicVP,
    isoVP,
    totalVP: publicVP + isoVP,
    nodes,
    clusters,
  };
}

/**
 * Exact distance rule check for a vertex.
 */
export function satisfiesDistanceRule(state: GameState, vertexId: number): boolean {
  if (state.buildings[vertexId] !== undefined) return false;
  const v = state.board.vertices[vertexId];
  return v.adjacentVertexIds.every((adjId) => state.buildings[adjId] === undefined);
}

/**
 * Returns all valid vertex IDs where the player can place a Nodo (Settlement).
 */
export function getValidNodeVertices(state: GameState, playerId: number, isSetup: boolean): number[] {
  const player = state.players[playerId];
  if (player.remainingNodes <= 0) return [];

  return state.board.vertices
    .filter((v) => {
      if (!satisfiesDistanceRule(state, v.id)) return false;
      if (isSetup) return true;
      return v.edgeIds.some((eId) => state.roads[eId] === playerId);
    })
    .map((v) => v.id);
}

/**
 * Returns all valid vertex IDs where the player can upgrade a Nodo to a Clúster (City).
 */
export function getValidClusterVertices(state: GameState, playerId: number): number[] {
  const player = state.players[playerId];
  if (player.remainingClusters <= 0) return [];
  return Object.entries(state.buildings)
    .filter(([, b]) => b.playerId === playerId && b.type === 'nodo')
    .map(([vId]) => Number(vId));
}

/**
 * Returns all valid edge IDs where the player can place an Enlace de Fibra (Road).
 */
export function getValidRoadEdges(
  state: GameState,
  playerId: number,
  setupNodeId: number | null = null
): number[] {
  const player = state.players[playerId];
  if (player.remainingRoads <= 0) return [];

  if (setupNodeId !== null) {
    const v = state.board.vertices[setupNodeId];
    return v.edgeIds.filter((eId) => state.roads[eId] === undefined);
  }

  return state.board.edges
    .filter((e) => {
      if (state.roads[e.id] !== undefined) return false;
      for (const vId of [e.v1, e.v2]) {
        const b = state.buildings[vId];
        if (b && b.playerId === playerId) return true;
        // Opponent building blocks passing through that vertex
        if (b && b.playerId !== playerId) continue;
        const v = state.board.vertices[vId];
        if (v.edgeIds.some((adjEdgeId) => state.roads[adjEdgeId] === playerId)) {
          return true;
        }
      }
      return false;
    })
    .map((e) => e.id);
}

/**
 * Returns the exact longest simple path of continuous roads for a player,
 * respecting opponent settlements/cities breaking continuity.
 */
export function computeLongestRoadForPlayer(state: GameState, playerId: number): number {
  const playerEdges = state.board.edges.filter((e) => state.roads[e.id] === playerId);
  if (playerEdges.length === 0) return 0;

  // Build adjacency map vertexId -> edge[]
  const adj = new Map<number, typeof playerEdges>();
  const verticesSet = new Set<number>();
  playerEdges.forEach((e) => {
    verticesSet.add(e.v1);
    verticesSet.add(e.v2);
    if (!adj.has(e.v1)) adj.set(e.v1, []);
    if (!adj.has(e.v2)) adj.set(e.v2, []);
    adj.get(e.v1)!.push(e);
    adj.get(e.v2)!.push(e);
  });

  let best = 0;
  const used = new Set<number>();

  const dfs = (vertexId: number, length: number) => {
    if (length > best) best = length;
    const building = state.buildings[vertexId];
    // Cannot pass through an opponent's building (except if starting here with length 0)
    if (length > 0 && building && building.playerId !== playerId) {
      return;
    }
    const nextEdges = adj.get(vertexId) ?? [];
    for (const edge of nextEdges) {
      if (used.has(edge.id)) continue;
      used.add(edge.id);
      const nextVertex = edge.v1 === vertexId ? edge.v2 : edge.v1;
      dfs(nextVertex, length + 1);
      used.delete(edge.id);
    }
  };

  verticesSet.forEach((vId) => {
    dfs(vId, 0);
  });

  return best;
}

/**
 * Recomputes Backbone Más Largo (+2 PV) and Mayor SOC (+2 PV).
 */
export function updateSpecialBonuses(state: GameState): GameState {
  let next = state;
  const players = next.players.map((p) => ({
    ...p,
    longestRoadLength: computeLongestRoadForPlayer(next, p.id),
  }));
  next = { ...next, players };

  // Longest Road (Backbone Más Largo)
  let currentOwner = next.longestRoadOwnerId;
  let currentMax =
    currentOwner !== null ? next.players[currentOwner].longestRoadLength : MIN_LONGEST_ROAD - 1;

  if (currentOwner !== null && currentMax < MIN_LONGEST_ROAD) {
    currentOwner = null;
    currentMax = MIN_LONGEST_ROAD - 1;
  }

  let bestCandidate: number | null = currentOwner;
  let bestLen = currentMax;
  let tied = false;

  for (const p of next.players) {
    if (p.longestRoadLength >= MIN_LONGEST_ROAD) {
      if (p.longestRoadLength > bestLen) {
        bestLen = p.longestRoadLength;
        bestCandidate = p.id;
        tied = false;
      } else if (p.longestRoadLength === bestLen && p.id !== currentOwner) {
        tied = true;
      }
    }
  }

  // If current owner still has >= 5 and is tied, owner keeps it. If owner was cleared and tied, no one gets it.
  if (currentOwner === null && tied) {
    bestCandidate = null;
  } else if (currentOwner !== null && bestCandidate !== currentOwner) {
    // Only transfer if strictly greater than current owner (already guaranteed by > bestLen)
  }

  if (bestCandidate !== next.longestRoadOwnerId) {
    next = {
      ...next,
      longestRoadOwnerId: bestCandidate,
      longestRoadLength: bestCandidate !== null ? next.players[bestCandidate].longestRoadLength : 0,
    };
    if (bestCandidate !== null) {
      const winner = next.players[bestCandidate];
      next = appendLog(
        next,
        `¡${winner.name} obtiene el Backbone Más Largo (${winner.longestRoadLength} enlaces, +2 PV)!`,
        'bonus',
        winner.color
      );
    }
  } else if (next.longestRoadOwnerId !== null) {
    next = {
      ...next,
      longestRoadLength: next.players[next.longestRoadOwnerId].longestRoadLength,
    };
  }

  // Largest Army (Mayor SOC)
  let armyOwner = next.largestArmyOwnerId;
  let armyBest = armyOwner !== null ? next.players[armyOwner].firewallsPlayed : MIN_LARGEST_ARMY - 1;
  for (const p of next.players) {
    if (p.firewallsPlayed >= MIN_LARGEST_ARMY && p.firewallsPlayed > armyBest) {
      armyBest = p.firewallsPlayed;
      armyOwner = p.id;
    }
  }
  if (armyOwner !== next.largestArmyOwnerId) {
    next = {
      ...next,
      largestArmyOwnerId: armyOwner,
      largestArmyCount: armyOwner !== null ? next.players[armyOwner].firewallsPlayed : 0,
    };
    if (armyOwner !== null) {
      const winner = next.players[armyOwner];
      next = appendLog(
        next,
        `¡${winner.name} obtiene el Mayor SOC (${winner.firewallsPlayed} Firewalls, +2 PV)!`,
        'bonus',
        winner.color
      );
    }
  } else if (next.largestArmyOwnerId !== null) {
    next = {
      ...next,
      largestArmyCount: next.players[next.largestArmyOwnerId].firewallsPlayed,
    };
  }

  return next;
}

/**
 * Checks if the active player reached >= 10 VP (including hidden ISO cards).
 */
export function checkVictory(state: GameState): GameState {
  if (state.phase === 'gameover') return state;
  const activeId = state.currentPlayerIndex;
  const { totalVP } = calculateVictoryPoints(state, activeId);
  if (totalVP >= VICTORY_POINTS_TO_WIN) {
    const winner = state.players[activeId];
    let next: GameState = {
      ...state,
      phase: 'gameover',
      winnerId: activeId,
    };
    next = appendLog(
      next,
      `¡${winner.name} gana la partida con ${totalVP} Puntos de Victoria!`,
      'win',
      winner.color
    );
    return next;
  }
  return state;
}

/**
 * Returns the best bank trade ratio (2, 3, or 4) for a player and given resource.
 */
export function getBankTradeRate(state: GameState, playerId: number, resource: ResourceType): number {
  let best = 4;
  Object.entries(state.buildings).forEach(([vIdStr, b]) => {
    if (b.playerId !== playerId) return;
    const v = state.board.vertices[Number(vIdStr)];
    if (v.portId === null) return;
    const port = state.board.ports[v.portId];
    if (port.type === resource) {
      best = Math.min(best, 2);
    } else if (port.type === 'generic') {
      best = Math.min(best, 3);
    }
  });
  return best;
}

/**
 * Place a setup Nodo.
 */
export function placeSetupNode(state: GameState, vertexId: number): GameState {
  if (state.phase !== 'setup_node') return state;
  const playerId = state.currentPlayerIndex;
  const valid = getValidNodeVertices(state, playerId, true);
  if (!valid.includes(vertexId)) return state;

  const players = state.players.map((p) =>
    p.id === playerId ? { ...p, remainingNodes: p.remainingNodes - 1 } : p
  );

  let next: GameState = {
    ...state,
    players,
    buildings: {
      ...state.buildings,
      [vertexId]: { playerId, type: 'nodo' },
    },
    lastSetupNodeId: vertexId,
    phase: 'setup_road',
  };

  // On round 2 (second half of snake order), grant 1 resource per adjacent non-blackhole hex
  const isSecondRound = state.setupStep >= state.players.length;
  if (isSecondRound) {
    const v = state.board.vertices[vertexId];
    const gained: ResourceHand = EMPTY_HAND();
    const labels: string[] = [];
    v.hexIds.forEach((hexId) => {
      const hex = state.board.hexes[hexId];
      if (hex.terrain !== 'blackhole') {
        gained[hex.terrain] += 1;
        labels.push(RESOURCE_META[hex.terrain].label);
      }
    });
    next = {
      ...next,
      players: next.players.map((p) =>
        p.id === playerId ? { ...p, resources: addResources(p.resources, gained) } : p
      ),
    };
    if (labels.length > 0) {
      next = appendLog(
        next,
        `${next.players[playerId].name} coloca su 2.º Nodo y recibe: ${labels.join(', ')}.`,
        'build',
        next.players[playerId].color
      );
    }
  } else {
    next = appendLog(
      next,
      `${next.players[playerId].name} despliega su 1.er Nodo.`,
      'build',
      next.players[playerId].color
    );
  }

  return next;
}

/**
 * Place a setup Enlace de Fibra and advance snake order.
 */
export function placeSetupRoad(state: GameState, edgeId: number): GameState {
  if (state.phase !== 'setup_road' || state.lastSetupNodeId === null) return state;
  const playerId = state.currentPlayerIndex;
  const valid = getValidRoadEdges(state, playerId, state.lastSetupNodeId);
  if (!valid.includes(edgeId)) return state;

  const players = state.players.map((p) =>
    p.id === playerId ? { ...p, remainingRoads: p.remainingRoads - 1 } : p
  );

  let next: GameState = {
    ...state,
    players,
    roads: {
      ...state.roads,
      [edgeId]: playerId,
    },
    lastSetupNodeId: null,
  };

  next = appendLog(
    next,
    `${next.players[playerId].name} tiende un Enlace de Fibra inicial.`,
    'build',
    next.players[playerId].color
  );
  next = updateSpecialBonuses(next);

  const nextStep = state.setupStep + 1;
  if (nextStep < state.setupSequence.length) {
    const nextPlayerId = state.setupSequence[nextStep];
    next = {
      ...next,
      setupStep: nextStep,
      currentPlayerIndex: nextPlayerId,
      phase: 'setup_node',
    };
  } else {
    next = {
      ...next,
      setupStep: nextStep,
      currentPlayerIndex: 0,
      phase: 'roll',
    };
    next = appendLog(
      next,
      `¡Despliegue completado! Comienza la partida. Turno de ${next.players[0].name}: tira los dados.`,
      'info',
      next.players[0].color
    );
  }

  return next;
}

/**
 * Rolls 2 dice and returns updated state + floating resource gains for UI animation.
 */
export function rollDice(
  state: GameState,
  d1?: number,
  d2?: number,
  rng: () => number = Math.random
): { state: GameState; gains: { hexId: number; playerId: number; resource: ResourceType; amount: number }[] } {
  if (state.phase !== 'roll') return { state, gains: [] };

  const die1 = d1 ?? Math.floor(rng() * 6) + 1;
  const die2 = d2 ?? Math.floor(rng() * 6) + 1;
  const total = die1 + die2;
  const roller = state.players[state.currentPlayerIndex];

  const nextHistogram = { ...(state.stats.diceHistogram ?? createEmptyHistogram()) };
  nextHistogram[total] = (nextHistogram[total] ?? 0) + 1;

  // Check if the rolled number matches the robber hex and blocks at least 1 building
  const robberHex = state.board.hexes[state.robberHexId];
  const blockedCount =
    total !== 7 && robberHex && robberHex.numberToken === total
      ? robberHex.vertexIds.filter((vId) => state.buildings[vId] !== undefined).length
      : 0;

  let next: GameState = {
    ...state,
    dice: [die1, die2],
    hasRolled: true,
    stats: {
      ...state.stats,
      rollsCount: state.stats.rollsCount + 1,
      ddosCount: state.stats.ddosCount + (total === 7 ? 1 : 0),
      robberBlocksCount: (state.stats.robberBlocksCount ?? 0) + blockedCount,
      diceHistogram: nextHistogram,
    },
  };

  if (total === 7) {
    next = unlockConcept(next, 'ddos');
    const discardQueue = next.players
      .filter((p) => totalCards(p.resources) > 7)
      .map((p) => p.id);

    next = appendLog(
      next,
      `¡${roller.name} saca 7 (${die1}+${die2})! ¡ATAQUE DDOS!`,
      'ddos',
      roller.color
    );

    if (discardQueue.length > 0) {
      const names = discardQueue.map((id) => next.players[id].name).join(', ');
      next = appendLog(next, `Jugadores con >7 cartas deben descartar la mitad: ${names}.`, 'ddos');
      next = {
        ...next,
        phase: 'discard',
        previousPhaseBeforeRobber: 'main',
        discardQueue,
      };
    } else {
      next = {
        ...next,
        phase: 'move_robber',
        previousPhaseBeforeRobber: 'main',
        discardQueue: [],
      };
      next = appendLog(next, `${roller.name} debe mover el Bot DDoS a otro hexágono.`, 'ddos', roller.color);
    }
    return { state: next, gains: [] };
  }

  // Distribute resources
  const gains: { hexId: number; playerId: number; resource: ResourceType; amount: number }[] = [];
  const players = next.players.map((p) => ({ ...p, resources: { ...p.resources } }));
  const summaryByPlayer = new Map<number, ResourceHand>();

  next.board.hexes.forEach((hex) => {
    if (hex.numberToken !== total || hex.id === next.robberHexId || hex.terrain === 'blackhole') {
      return;
    }
    const resource = hex.terrain;
    hex.vertexIds.forEach((vId) => {
      const b = next.buildings[vId];
      if (!b) return;
      const amount = b.type === 'cluster' ? 2 : 1;
      players[b.playerId].resources[resource] += amount;
      gains.push({ hexId: hex.id, playerId: b.playerId, resource, amount });
      if (!summaryByPlayer.has(b.playerId)) summaryByPlayer.set(b.playerId, EMPTY_HAND());
      summaryByPlayer.get(b.playerId)![resource] += amount;
    });
  });

  next = {
    ...next,
    players,
    phase: 'main',
  };

  if (summaryByPlayer.size === 0) {
    next = appendLog(next, `${roller.name} saca ${total} (${die1}+${die2}). Ningún nodo produce.`, 'dice', roller.color);
  } else {
    const parts: string[] = [];
    summaryByPlayer.forEach((hand, pId) => {
      const items = RESOURCE_TYPES.filter((r) => hand[r] > 0).map(
        (r) => `+${hand[r]} ${RESOURCE_META[r].short}`
      );
      parts.push(`${next.players[pId].name}: ${items.join(' ')}`);
    });
    next = appendLog(next, `${roller.name} saca ${total} (${die1}+${die2}). ${parts.join(' | ')}`, 'dice', roller.color);
  }

  return { state: next, gains };
}

/**
 * Discards exact required half of cards from a player in discardQueue.
 */
export function discardPlayerCards(state: GameState, playerId: number, toDiscard: ResourceHand): GameState {
  if (state.phase !== 'discard') return state;
  if (!state.discardQueue.includes(playerId)) return state;

  const player = state.players[playerId];
  const required = Math.floor(totalCards(player.resources) / 2);
  const chosen = totalCards(toDiscard);
  if (chosen !== required) return state;
  if (!canAfford(player.resources, toDiscard)) return state;

  const players = state.players.map((p) =>
    p.id === playerId ? { ...p, resources: subtractResources(p.resources, toDiscard) } : p
  );
  const remainingQueue = state.discardQueue.filter((id) => id !== playerId);

  let next: GameState = {
    ...state,
    players,
    discardQueue: remainingQueue,
  };
  next = appendLog(
    next,
    `${player.name} descarta ${required} cartas por el ataque DDoS.`,
    'ddos',
    player.color
  );

  if (remainingQueue.length === 0) {
    const active = next.players[next.currentPlayerIndex];
    next = {
      ...next,
      phase: 'move_robber',
    };
    next = appendLog(next, `${active.name} debe reubicar el Bot DDoS.`, 'ddos', active.color);
  }
  return next;
}

/**
 * Moves the Bot DDoS to a different hex and identifies steal candidates.
 */
export function moveRobber(
  state: GameState,
  hexId: number,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'move_robber') return state;
  if (hexId === state.robberHexId) return state;
  const hex = state.board.hexes[hexId];
  if (!hex) return state;

  const activeId = state.currentPlayerIndex;
  const active = state.players[activeId];

  const candidateSet = new Set<number>();
  hex.vertexIds.forEach((vId) => {
    const b = state.buildings[vId];
    if (b && b.playerId !== activeId && totalCards(state.players[b.playerId].resources) > 0) {
      candidateSet.add(b.playerId);
    }
  });
  const candidates = Array.from(candidateSet);

  let next: GameState = {
    ...state,
    robberHexId: hexId,
  };

  const label = hex.terrain === 'blackhole' ? 'Zona Muerta' : `${RESOURCE_META[hex.terrain].label} (${hex.numberToken})`;
  next = appendLog(next, `${active.name} mueve el Bot DDoS a ${label}.`, 'ddos', active.color);

  if (candidates.length === 0) {
    const resumePhase = next.previousPhaseBeforeRobber ?? (next.hasRolled ? 'main' : 'roll');
    return {
      ...next,
      phase: resumePhase,
      previousPhaseBeforeRobber: null,
      stealCandidates: [],
    };
  }

  if (candidates.length === 1) {
    return stealFromPlayer(
      {
        ...next,
        phase: 'steal',
        stealCandidates: candidates,
      },
      candidates[0],
      rng
    );
  }

  return {
    ...next,
    phase: 'steal',
    stealCandidates: candidates,
  };
}

/**
 * Steals 1 random resource card from targetId and gives it to the active player.
 */
export function stealFromPlayer(
  state: GameState,
  targetId: number,
  rng: () => number = Math.random
): GameState {
  if (state.phase !== 'steal') return state;
  if (!state.stealCandidates.includes(targetId)) return state;

  const activeId = state.currentPlayerIndex;
  const target = state.players[targetId];
  const pool: ResourceType[] = [];
  RESOURCE_TYPES.forEach((r) => {
    for (let i = 0; i < target.resources[r]; i++) pool.push(r);
  });

  const resumePhase = state.previousPhaseBeforeRobber ?? (state.hasRolled ? 'main' : 'roll');

  if (pool.length === 0) {
    return {
      ...state,
      phase: resumePhase,
      previousPhaseBeforeRobber: null,
      stealCandidates: [],
    };
  }

  const stolen = pool[Math.floor(rng() * pool.length)];
  const players = state.players.map((p) => {
    if (p.id === targetId) return { ...p, resources: subtractResources(p.resources, { [stolen]: 1 }) };
    if (p.id === activeId) return { ...p, resources: addResources(p.resources, { [stolen]: 1 }) };
    return p;
  });

  let next: GameState = {
    ...state,
    players,
    phase: resumePhase,
    previousPhaseBeforeRobber: null,
    stealCandidates: [],
  };
  next = appendLog(
    next,
    `${next.players[activeId].name} roba 1 recurso a ${target.name}.`,
    'ddos',
    next.players[activeId].color
  );
  return next;
}

/**
 * Helper to avoid union return type from stealFromPlayer.
 */
export function executeSteal(state: GameState, targetId: number, rng: () => number = Math.random): GameState {
  return stealFromPlayer(state, targetId, rng);
}

/**
 * Builds an Enlace de Fibra (normal cost or free during road_building dev card).
 */
export function buildRoad(state: GameState, edgeId: number, isFree: boolean = false): GameState {
  const activeId = state.currentPlayerIndex;
  if (!isFree && state.phase !== 'main') return state;
  if (isFree && state.phase !== 'road_building') return state;

  const valid = getValidRoadEdges(state, activeId, null);
  if (!valid.includes(edgeId)) return state;

  const player = state.players[activeId];
  if (!isFree && !canAfford(player.resources, BUILD_COSTS.road)) return state;

  const players = state.players.map((p) =>
    p.id === activeId
      ? {
          ...p,
          resources: isFree ? p.resources : subtractResources(p.resources, BUILD_COSTS.road),
          remainingRoads: p.remainingRoads - 1,
        }
      : p
  );

  let next: GameState = {
    ...state,
    players,
    roads: {
      ...state.roads,
      [edgeId]: activeId,
    },
  };

  next = appendLog(
    next,
    `${player.name} construye un Enlace de Fibra${isFree ? ' (Tendido Rápido)' : ''}.`,
    'build',
    player.color
  );
  next = updateSpecialBonuses(next);

  if (isFree) {
    const left = state.roadBuildingRemaining - 1;
    const moreValid = getValidRoadEdges(next, activeId, null);
    if (left <= 0 || moreValid.length === 0) {
      next = { ...next, phase: 'main', roadBuildingRemaining: 0 };
    } else {
      next = { ...next, roadBuildingRemaining: left };
    }
  }

  return checkVictory(next);
}

/**
 * Builds a Nodo (Settlement).
 */
export function buildNode(state: GameState, vertexId: number): GameState {
  if (state.phase !== 'main') return state;
  const activeId = state.currentPlayerIndex;
  const player = state.players[activeId];
  if (!canAfford(player.resources, BUILD_COSTS.node)) return state;
  const valid = getValidNodeVertices(state, activeId, false);
  if (!valid.includes(vertexId)) return state;

  const players = state.players.map((p) =>
    p.id === activeId
      ? {
          ...p,
          resources: subtractResources(p.resources, BUILD_COSTS.node),
          remainingNodes: p.remainingNodes - 1,
        }
      : p
  );

  let next: GameState = {
    ...state,
    players,
    buildings: {
      ...state.buildings,
      [vertexId]: { playerId: activeId, type: 'nodo' },
    },
  };
  next = appendLog(next, `${player.name} despliega un Nodo (+1 PV).`, 'build', player.color);
  // Opponent settlement can break someone else's longest road
  next = updateSpecialBonuses(next);
  return checkVictory(next);
}

/**
 * Upgrades an existing Nodo to a Clúster (City).
 */
export function buildCluster(state: GameState, vertexId: number): GameState {
  if (state.phase !== 'main') return state;
  const activeId = state.currentPlayerIndex;
  const player = state.players[activeId];
  if (!canAfford(player.resources, BUILD_COSTS.cluster)) return state;
  const valid = getValidClusterVertices(state, activeId);
  if (!valid.includes(vertexId)) return state;

  const players = state.players.map((p) =>
    p.id === activeId
      ? {
          ...p,
          resources: subtractResources(p.resources, BUILD_COSTS.cluster),
          remainingNodes: p.remainingNodes + 1,
          remainingClusters: p.remainingClusters - 1,
        }
      : p
  );

  let next: GameState = {
    ...state,
    players,
    buildings: {
      ...state.buildings,
      [vertexId]: { playerId: activeId, type: 'cluster' },
    },
  };
  next = appendLog(next, `${player.name} actualiza un Nodo a Clúster (+2 PV).`, 'build', player.color);
  return checkVictory(next);
}

/**
 * Buys the top Development Card from the 25-card deck.
 */
export function buyDevCard(state: GameState): GameState {
  if (state.phase !== 'main') return state;
  if (state.devDeck.length === 0) return state;

  const activeId = state.currentPlayerIndex;
  const player = state.players[activeId];
  if (!canAfford(player.resources, BUILD_COSTS.dev)) return state;

  const [drawn, ...rest] = state.devDeck;
  const cardId = `dev-${state.nextDevCardId}`;
  const players = state.players.map((p) =>
    p.id === activeId
      ? {
          ...p,
          resources: subtractResources(p.resources, BUILD_COSTS.dev),
          devCards: [
            ...p.devCards,
            { id: cardId, type: drawn, boughtOnTurn: state.turnNumber, played: false },
          ],
        }
      : p
  );

  let next: GameState = {
    ...state,
    players,
    devDeck: rest,
    nextDevCardId: state.nextDevCardId + 1,
  };
  next = appendLog(
    next,
    `${player.name} adquiere una Carta de Desarrollo (${rest.length} restantes).`,
    'dev',
    player.color
  );
  // Official rule: ISO VP card bought on your turn wins immediately if it reaches 10 VP
  return checkVictory(next);
}

/**
 * Checks if a specific dev card can be played right now.
 */
export function canPlayDevCard(state: GameState, playerId: number, cardId: string): boolean {
  if (state.currentPlayerIndex !== playerId) return false;
  if (state.phase !== 'main' && state.phase !== 'roll') return false;
  const player = state.players[playerId];
  const card = player.devCards.find((c) => c.id === cardId);
  if (!card || card.played) return false;
  if (card.type === 'iso') return false; // Passive VP card
  if (state.playedDevThisTurn) return false;
  if (card.boughtOnTurn === state.turnNumber) return false; // Cannot play same turn bought
  return true;
}

/**
 * Plays a Development Card (firewall, tendido, overclock, monopolio).
 */
export function playDevCard(
  state: GameState,
  cardId: string,
  options?: { resources?: [ResourceType, ResourceType]; monopolyResource?: ResourceType }
): GameState {
  const activeId = state.currentPlayerIndex;
  if (!canPlayDevCard(state, activeId, cardId)) return state;

  const player = state.players[activeId];
  const card = player.devCards.find((c) => c.id === cardId)!;

  let next: GameState = {
    ...state,
    playedDevThisTurn: true,
    players: state.players.map((p) =>
      p.id === activeId
        ? {
            ...p,
            devCards: p.devCards.map((c) => (c.id === cardId ? { ...c, played: true } : c)),
            firewallsPlayed: card.type === 'firewall' ? p.firewallsPlayed + 1 : p.firewallsPlayed,
          }
        : p
    ),
  };

  if (card.type === 'firewall') {
    next = appendLog(next, `${player.name} activa Firewall Activo y mueve el Bot DDoS.`, 'dev', player.color);
    next = updateSpecialBonuses(next);
    next = {
      ...next,
      previousPhaseBeforeRobber: state.phase,
      phase: 'move_robber',
    };
    return checkVictory(next);
  }

  if (card.type === 'tendido') {
    const validRoads = getValidRoadEdges(next, activeId, null);
    next = appendLog(next, `${player.name} juega Tendido Rápido (2 Enlaces gratis).`, 'dev', player.color);
    if (validRoads.length === 0) {
      return next;
    }
    return {
      ...next,
      phase: 'road_building',
      roadBuildingRemaining: Math.min(2, validRoads.length, next.players[activeId].remainingRoads),
    };
  }

  if (card.type === 'overclock' && options?.resources) {
    const [r1, r2] = options.resources;
    const gain: Partial<ResourceHand> = {};
    gain[r1] = (gain[r1] || 0) + 1;
    gain[r2] = (gain[r2] || 0) + 1;
    next = {
      ...next,
      players: next.players.map((p) =>
        p.id === activeId ? { ...p, resources: addResources(p.resources, gain) } : p
      ),
    };
    next = appendLog(
      next,
      `${player.name} juega Overclocking y toma ${RESOURCE_META[r1].label} y ${RESOURCE_META[r2].label}.`,
      'dev',
      player.color
    );
    return next;
  }

  if (card.type === 'monopolio' && options?.monopolyResource) {
    const res = options.monopolyResource;
    let stolenTotal = 0;
    const players = next.players.map((p) => {
      if (p.id === activeId) return p;
      const amt = p.resources[res];
      if (amt > 0) {
        stolenTotal += amt;
        return { ...p, resources: { ...p.resources, [res]: 0 } };
      }
      return p;
    });
    players[activeId] = {
      ...players[activeId],
      resources: {
        ...players[activeId].resources,
        [res]: players[activeId].resources[res] + stolenTotal,
      },
    };
    next = { ...next, players };
    next = appendLog(
      next,
      `${player.name} ejecuta Monopolio Cloud de ${RESOURCE_META[res].label} (obtiene ${stolenTotal}).`,
      'dev',
      player.color
    );
    return next;
  }

  return next;
}

/**
 * Bank / Port trade: give N of giveRes for 1 of receiveRes.
 */
export function tradeWithBank(
  state: GameState,
  giveRes: ResourceType,
  receiveRes: ResourceType
): GameState {
  if (state.phase !== 'main' || giveRes === receiveRes) return state;
  const activeId = state.currentPlayerIndex;
  const player = state.players[activeId];
  const rate = getBankTradeRate(state, activeId, giveRes);
  if (player.resources[giveRes] < rate) return state;

  const players = state.players.map((p) =>
    p.id === activeId
      ? {
          ...p,
          resources: addResources(subtractResources(p.resources, { [giveRes]: rate }), { [receiveRes]: 1 }),
        }
      : p
  );

  let next: GameState = {
    ...state,
    players,
    stats: {
      ...state.stats,
      tradesCount: state.stats.tradesCount + 1,
      portTradesCount: (state.stats.portTradesCount ?? 0) + (rate < 4 ? 1 : 0),
    },
  };
  if (rate < 4) {
    next = unlockConcept(next, 'puerto');
  }
  next = appendLog(
    next,
    `${player.name} comercia ${rate} ${RESOURCE_META[giveRes].short} → 1 ${RESOURCE_META[receiveRes].short} (${rate}:1).`,
    'trade',
    player.color
  );
  return next;
}

/**
 * Executes an accepted player-to-player trade.
 */
export function executePlayerTrade(state: GameState, offer: TradeOffer, acceptorId: number): GameState {
  if (state.phase !== 'main') return state;
  if (offer.fromPlayerId === acceptorId) return state;
  if (totalCards(offer.give) === 0 || totalCards(offer.want) === 0) return state;

  const from = state.players[offer.fromPlayerId];
  const to = state.players[acceptorId];
  if (!canAfford(from.resources, offer.give) || !canAfford(to.resources, offer.want)) return state;

  const players = state.players.map((p) => {
    if (p.id === from.id) {
      return {
        ...p,
        resources: addResources(subtractResources(p.resources, offer.give), offer.want),
      };
    }
    if (p.id === to.id) {
      return {
        ...p,
        resources: addResources(subtractResources(p.resources, offer.want), offer.give),
      };
    }
    return p;
  });

  const giveTxt = RESOURCE_TYPES.filter((r) => offer.give[r] > 0)
    .map((r) => `${offer.give[r]} ${RESOURCE_META[r].short}`)
    .join(', ');
  const wantTxt = RESOURCE_TYPES.filter((r) => offer.want[r] > 0)
    .map((r) => `${offer.want[r]} ${RESOURCE_META[r].short}`)
    .join(', ');

  let next: GameState = {
    ...state,
    players,
    stats: {
      ...state.stats,
      tradesCount: state.stats.tradesCount + 1,
    },
  };
  next = appendLog(
    next,
    `${from.name} intercambia (${giveTxt}) por (${wantTxt}) con ${to.name}.`,
    'trade',
    from.color
  );
  return next;
}

/**
 * Ends the active player's turn and passes control clockwise.
 */
export function endTurn(state: GameState): GameState {
  if (state.phase !== 'main') return state;
  const nextIndex = (state.currentPlayerIndex + 1) % state.players.length;
  const wrapped = nextIndex === 0;
  const nextTurn = wrapped ? state.turnNumber + 1 : state.turnNumber;

  let next: GameState = {
    ...state,
    currentPlayerIndex: nextIndex,
    turnNumber: nextTurn,
    hasRolled: false,
    playedDevThisTurn: false,
    phase: 'roll',
  };
  const p = next.players[nextIndex];
  next = appendLog(next, `Turno de ${p.name} (${PLAYER_COLOR_META[p.color].label}).`, 'info', p.color);
  return next;
}

/**
 * Applies an educational Cloud Event across players.
 */
export function applyCloudEvent(
  state: GameState,
  eventId: CloudEventId,
  rng: () => number = Math.random
): GameState {
  const def = CLOUD_EVENTS.find((e) => e.id === eventId);
  if (!def) return state;

  let players = state.players.map((p) => ({ ...p, resources: { ...p.resources } }));
  const affected: string[] = [];

  if (eventId === 'pico_trafico') {
    players = players.map((p) => {
      const hasCluster = Object.values(state.buildings).some(
        (b) => b.playerId === p.id && b.type === 'cluster'
      );
      if (hasCluster) {
        affected.push(p.name);
        return { ...p, resources: addResources(p.resources, { ancho: 1 }) };
      }
      return p;
    });
  } else if (eventId === 'auditoria_iso') {
    players = players.map((p) => {
      if (p.firewallsPlayed >= 1) {
        affected.push(p.name);
        return { ...p, resources: addResources(p.resources, { cripto: 1 }) };
      }
      return p;
    });
  } else if (eventId === 'eficiencia_solar') {
    players = players.map((p) => {
      affected.push(p.name);
      return { ...p, resources: addResources(p.resources, { energia: 1 }) };
    });
  } else if (eventId === 'actualizacion_bgp') {
    const maxLen = Math.max(3, ...players.map((p) => p.longestRoadLength));
    players = players.map((p) => {
      if (p.longestRoadLength >= maxLen) {
        affected.push(p.name);
        return { ...p, resources: addResources(p.resources, { fibra: 1 }) };
      }
      return p;
    });
  } else if (eventId === 'edge_cdn') {
    players = players.map((p) => {
      const hasPort = Object.entries(state.buildings).some(([vStr, b]) => {
        if (b.playerId !== p.id) return false;
        return state.board.vertices[Number(vStr)].portId !== null;
      });
      if (hasPort) {
        const res = RESOURCE_TYPES[Math.floor(rng() * RESOURCE_TYPES.length)];
        affected.push(`${p.name} (+${RESOURCE_META[res].short})`);
        return { ...p, resources: addResources(p.resources, { [res]: 1 }) };
      }
      return p;
    });
  } else if (eventId === 'parche_zero_day') {
    players = players.map((p) => {
      affected.push(p.name);
      return { ...p, resources: addResources(p.resources, { silicio: 1 }) };
    });
  } else if (eventId === 'reciclaje_silicio') {
    const vps = players.map((p) => calculateVictoryPoints(state, p.id).publicVP);
    const minVP = Math.min(...vps);
    players = players.map((p, idx) => {
      if (vps[idx] === minVP) {
        affected.push(p.name);
        return { ...p, resources: addResources(p.resources, { cripto: 1 }) };
      }
      return p;
    });
  } else if (eventId === 'adopcion_ipv6') {
    players = players.map((p) => {
      affected.push(p.name);
      return { ...p, resources: addResources(p.resources, { ancho: 1 }) };
    });
  }

  let next: GameState = {
    ...state,
    players,
    stats: {
      ...state.stats,
      eventsTriggered: (state.stats.eventsTriggered ?? 0) + 1,
    },
  };
  next = unlockConcept(next, def.conceptId);
  const summary =
    affected.length > 0 ? `Beneficiados: ${affected.join(', ')}.` : 'Ningún arquitecto cumplió la condición.';
  next = appendLog(next, `Evento Cloud — ${def.title}: ${summary}`, 'bonus');
  return next;
}

/**
 * Records an Academy quiz result and optionally grants a bonus resource card.
 */
export function recordQuizResult(
  state: GameState,
  playerId: number,
  isCorrect: boolean,
  conceptId: ConceptId,
  bonusResource?: ResourceType
): GameState {
  let next: GameState = {
    ...state,
    stats: {
      ...state.stats,
      quizTotal: (state.stats.quizTotal ?? 0) + 1,
      quizCorrect: (state.stats.quizCorrect ?? 0) + (isCorrect ? 1 : 0),
    },
  };
  next = unlockConcept(next, conceptId);
  if (isCorrect && bonusResource) {
    next = {
      ...next,
      players: next.players.map((p) =>
        p.id === playerId ? { ...p, resources: addResources(p.resources, { [bonusResource]: 1 }) } : p
      ),
    };
    next = appendLog(
      next,
      `Reto Academia superado por ${next.players[playerId].name}: +1 ${RESOURCE_META[bonusResource].label}.`,
      'bonus',
      next.players[playerId].color
    );
  }
  return next;
}

