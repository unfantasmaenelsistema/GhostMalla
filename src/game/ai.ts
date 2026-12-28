import {
  appendLog,
  buildCluster,
  buildNode,
  buildRoad,
  buyDevCard,
  calculateVictoryPoints,
  canAfford,
  canPlayDevCard,
  discardPlayerCards,
  executeSteal,
  getBankTradeRate,
  getValidClusterVertices,
  getValidNodeVertices,
  getValidRoadEdges,
  moveRobber,
  placeSetupNode,
  placeSetupRoad,
  playDevCard,
  totalCards,
  tradeWithBank,
} from './rules';
import { calculateVertexProbabilityAnalysis } from './education';
import {
  BUILD_COSTS,
  EMPTY_HAND,
  GameState,
  NUMBER_PIPS,
  RESOURCE_META,
  RESOURCE_TYPES,
  ResourceHand,
  ResourceType,
  TradeOffer,
} from './types';

function scoreVertex(state: GameState, playerId: number, vertexId: number): number {
  const v = state.board.vertices[vertexId];
  let score = 0;
  const seenResources = new Set<ResourceType>();
  const existingResources = new Set<ResourceType>();

  // Reward resources the player doesn't already cover strongly
  Object.entries(state.buildings).forEach(([idStr, b]) => {
    if (b.playerId !== playerId) return;
    const bv = state.board.vertices[Number(idStr)];
    bv.hexIds.forEach((hId) => {
      const h = state.board.hexes[hId];
      if (h.terrain !== 'blackhole') existingResources.add(h.terrain);
    });
  });

  v.hexIds.forEach((hId) => {
    const h = state.board.hexes[hId];
    if (h.terrain === 'blackhole' || !h.numberToken) return;
    const pips = NUMBER_PIPS[h.numberToken] ?? 0;
    score += pips * 2.2;
    if (!seenResources.has(h.terrain)) {
      seenResources.add(h.terrain);
      score += 1.4;
    }
    if (!existingResources.has(h.terrain)) {
      score += 2.0;
    }
  });

  // Bonus for useful port access
  if (v.portId !== null) {
    const port = state.board.ports[v.portId];
    score += port.type === 'generic' ? 2.5 : 3.0;
  }

  return score;
}

export function chooseBestSetupNode(
  state: GameState,
  playerId: number,
  rng: () => number = Math.random
): number | null {
  const valid = getValidNodeVertices(state, playerId, true);
  if (valid.length === 0) return null;
  const diff = state.options?.botDifficulty ?? 'senior';
  const scored = valid
    .map((vId) => {
      let s = scoreVertex(state, playerId, vId);
      if (diff === 'arquitecto') {
        const analysis = calculateVertexProbabilityAnalysis(state, playerId, vId);
        s += analysis.chanceAnyPct * 0.14;
      }
      return { vId, s };
    })
    .sort((a, b) => b.s - a.s);

  if (diff === 'junior') {
    const pool = scored.slice(0, Math.min(4, scored.length));
    return pool[Math.floor(rng() * pool.length)].vId;
  }
  return scored[0].vId;
}

export function chooseBestRoadEdge(
  state: GameState,
  playerId: number,
  setupNodeId: number | null = null
): number | null {
  const valid = getValidRoadEdges(state, playerId, setupNodeId);
  if (valid.length === 0) return null;

  let bestEdge = valid[0];
  let bestScore = -Infinity;

  for (const eId of valid) {
    const edge = state.board.edges[eId];
    let s = 0;
    for (const vId of [edge.v1, edge.v2]) {
      const v = state.board.vertices[vId];
      // Prefer pointing toward open high-pip vertices or ports
      const isOpen =
        state.buildings[vId] === undefined &&
        v.adjacentVertexIds.every((adj) => state.buildings[adj] === undefined);
      if (isOpen) {
        s += scoreVertex(state, playerId, vId) * 0.7;
      } else if (state.buildings[vId] === undefined) {
        // Reaching 2 hops away
        v.adjacentVertexIds.forEach((adj) => {
          const av = state.board.vertices[adj];
          if (
            state.buildings[adj] === undefined &&
            av.adjacentVertexIds.every((a2) => state.buildings[a2] === undefined)
          ) {
            s += scoreVertex(state, playerId, adj) * 0.25;
          }
        });
      }
      if (v.portId !== null && state.buildings[vId] === undefined) {
        s += 2.2;
      }
    }
    if (s > bestScore) {
      bestScore = s;
      bestEdge = eId;
    }
  }

  return bestEdge;
}

export function chooseDiscardCards(state: GameState, playerId: number): ResourceHand {
  const hand = { ...state.players[playerId].resources };
  const required = Math.floor(totalCards(hand) / 2);
  const discard = EMPTY_HAND();

  // Discard from the most abundant resources first
  for (let i = 0; i < required; i++) {
    let pick: ResourceType = 'fibra';
    let maxAmt = -1;
    for (const r of RESOURCE_TYPES) {
      const left = hand[r] - discard[r];
      if (left > maxAmt) {
        maxAmt = left;
        pick = r;
      }
    }
    discard[pick] += 1;
  }
  return discard;
}

export function chooseBestRobberHex(state: GameState, playerId: number): number {
  const leaderVP = new Map<number, number>();
  state.players.forEach((p) => {
    leaderVP.set(p.id, calculateVictoryPoints(state, p.id).publicVP);
  });

  let bestHexId = state.board.hexes.find((h) => h.id !== state.robberHexId)?.id ?? 0;
  let bestScore = -Infinity;

  for (const hex of state.board.hexes) {
    if (hex.id === state.robberHexId) continue;
    let score = 0;
    const pips = hex.numberToken ? NUMBER_PIPS[hex.numberToken] ?? 0 : 0;

    hex.vertexIds.forEach((vId) => {
      const b = state.buildings[vId];
      if (!b) return;
      const weight = b.type === 'cluster' ? 2 : 1;
      if (b.playerId === playerId) {
        score -= (pips * 3 + 4) * weight;
      } else {
        const oppVP = leaderVP.get(b.playerId) ?? 0;
        const hasCards = totalCards(state.players[b.playerId].resources) > 0 ? 1 : 0;
        score += (pips * 2 + oppVP * 1.5 + hasCards * 2) * weight;
      }
    });

    if (score > bestScore) {
      bestScore = score;
      bestHexId = hex.id;
    }
  }

  return bestHexId;
}

export function chooseBestStealTarget(state: GameState, candidates: number[]): number {
  let best = candidates[0];
  let bestScore = -1;
  for (const cId of candidates) {
    const vp = calculateVictoryPoints(state, cId).publicVP;
    const cards = totalCards(state.players[cId].resources);
    const s = vp * 10 + cards;
    if (s > bestScore) {
      bestScore = s;
      best = cId;
    }
  }
  return best;
}

/**
 * Evaluates whether a CPU bot accepts a player's trade offer.
 * Bots accept if they can afford what is requested and either:
 * - They receive resources they are low on / need for a build, OR
 * - They have surplus of what is requested and the trade ratio is favorable or fair.
 */
export function evaluateBotTradeOffer(
  state: GameState,
  botId: number,
  offer: TradeOffer
): boolean {
  const bot = state.players[botId];
  if (!bot.isBot || bot.id === offer.fromPlayerId) return false;
  if (!canAfford(bot.resources, offer.want)) return false;

  const givenToBot = totalCards(offer.give);
  const takenFromBot = totalCards(offer.want);
  if (givenToBot === 0 || takenFromBot === 0) return false;

  // Never trade away more than 2 cards for 1 unless bot has huge surplus
  if (takenFromBot > givenToBot + 1) return false;

  // Compute how much each resource helps the bot complete its next goal
  const goalPriority: Partial<ResourceHand>[] = [BUILD_COSTS.cluster, BUILD_COSTS.node, BUILD_COSTS.dev, BUILD_COSTS.road];

  const utilityScore = (hand: ResourceHand): number => {
    let bestProgress = 0;
    for (const cost of goalPriority) {
      let needed = 0;
      let totalCost = 0;
      RESOURCE_TYPES.forEach((r) => {
        const c = cost[r] ?? 0;
        totalCost += c;
        if (hand[r] < c) needed += c - hand[r];
      });
      const progress = (totalCost - needed) / totalCost;
      if (progress > bestProgress) bestProgress = progress;
    }
    // Slight bonus for lower total needed to balance hand
    return bestProgress * 10 + totalCards(hand) * 0.4;
  };

  const before = utilityScore(bot.resources);
  const afterHand = { ...bot.resources };
  let validAfter = true;
  RESOURCE_TYPES.forEach((r) => {
    afterHand[r] = afterHand[r] - offer.want[r] + offer.give[r];
    if (afterHand[r] < 0) validAfter = false;
  });
  if (!validAfter) return false;

  const after = utilityScore(afterHand);

  // Also avoid accepting if bot is giving away a resource they have <= 1 of unless strictly gaining >= 2 cards
  const hurtsScarce = RESOURCE_TYPES.some(
    (r) => offer.want[r] > 0 && bot.resources[r] - offer.want[r] === 0 && offer.give[r] === 0
  );

  if (givenToBot > takenFromBot && after >= before - 0.5) return true;
  if (after > before + 1.2 && !hurtsScarce) return true;
  if (after > before + 2.2) return true;

  // Also accept fair 1:1 trade if bot has >= 3 of requested and 0 of offered
  const surplusForZero = RESOURCE_TYPES.every(
    (r) => offer.want[r] === 0 || bot.resources[r] >= offer.want[r] + 2
  );
  const fillsGap = RESOURCE_TYPES.some((r) => offer.give[r] > 0 && bot.resources[r] === 0);
  if (surplusForZero && fillsGap && givenToBot >= takenFromBot) return true;

  return false;
}

/**
 * Picks the most useful missing resource for a bot to acquire via bank trade.
 */
function pickNeededResourceForBot(state: GameState, playerId: number): ResourceType | null {
  const player = state.players[playerId];
  const goals: Partial<ResourceHand>[] = [];
  if (getValidClusterVertices(state, playerId).length > 0) goals.push(BUILD_COSTS.cluster);
  if (getValidNodeVertices(state, playerId, false).length > 0) goals.push(BUILD_COSTS.node);
  if (state.devDeck.length > 0) goals.push(BUILD_COSTS.dev);
  if (getValidRoadEdges(state, playerId, null).length > 0) goals.push(BUILD_COSTS.road);

  for (const cost of goals) {
    const missing = RESOURCE_TYPES.filter((r) => player.resources[r] < (cost[r] ?? 0));
    if (missing.length === 1) return missing[0];
  }
  return null;
}

/**
 * Performs one coherent main-phase decision for a bot and returns whether it acted.
 */
export function runSingleBotMainAction(state: GameState): { state: GameState; acted: boolean } {
  const botId = state.currentPlayerIndex;
  const bot = state.players[botId];

  // 1. Play a Firewall card if bot has one and the robber is currently blocking the bot
  const robberHex = state.board.hexes[state.robberHexId];
  const robberBlocksMe = robberHex.vertexIds.some((vId) => state.buildings[vId]?.playerId === botId);
  if (robberBlocksMe) {
    const fw = bot.devCards.find((c) => c.type === 'firewall' && canPlayDevCard(state, botId, c.id));
    if (fw) {
      return { state: playDevCard(state, fw.id), acted: true };
    }
  }

  // 2. Try playing Overclocking or Monopolio if held and playable
  const overclock = bot.devCards.find((c) => c.type === 'overclock' && canPlayDevCard(state, botId, c.id));
  if (overclock) {
    const r1 = pickNeededResourceForBot(state, botId) ?? 'energia';
    const r2 = pickNeededResourceForBot(state, botId) ?? 'cripto';
    return { state: playDevCard(state, overclock.id, { resources: [r1, r2] }), acted: true };
  }

  const mono = bot.devCards.find((c) => c.type === 'monopolio' && canPlayDevCard(state, botId, c.id));
  if (mono) {
    let bestRes: ResourceType = 'cripto';
    let bestSum = -1;
    RESOURCE_TYPES.forEach((r) => {
      const sum = state.players
        .filter((p) => p.id !== botId)
        .reduce((acc, p) => acc + p.resources[r], 0);
      if (sum > bestSum) {
        bestSum = sum;
        bestRes = r;
      }
    });
    if (bestSum >= 2) {
      return { state: playDevCard(state, mono.id, { monopolyResource: bestRes }), acted: true };
    }
  }

  const tendido = bot.devCards.find((c) => c.type === 'tendido' && canPlayDevCard(state, botId, c.id));
  if (tendido && getValidRoadEdges(state, botId, null).length >= 2) {
    return { state: playDevCard(state, tendido.id), acted: true };
  }

  // 3. Build Clúster if affordable
  if (canAfford(bot.resources, BUILD_COSTS.cluster)) {
    const valid = getValidClusterVertices(state, botId);
    if (valid.length > 0) {
      let bestV = valid[0];
      let bestScore = -1;
      for (const vId of valid) {
        const s = scoreVertex(state, botId, vId);
        if (s > bestScore) {
          bestScore = s;
          bestV = vId;
        }
      }
      return { state: buildCluster(state, bestV), acted: true };
    }
  }

  // 4. Build Nodo if affordable
  if (canAfford(bot.resources, BUILD_COSTS.node)) {
    const valid = getValidNodeVertices(state, botId, false);
    if (valid.length > 0) {
      let bestV = valid[0];
      let bestScore = -1;
      for (const vId of valid) {
        const s = scoreVertex(state, botId, vId);
        if (s > bestScore) {
          bestScore = s;
          bestV = vId;
        }
      }
      return { state: buildNode(state, bestV), acted: true };
    }
  }

  // 5. Try trading with bank when holding surplus (>= tradeRate + 1 or >= 4)
  const targetRes = pickNeededResourceForBot(state, botId);
  if (targetRes) {
    for (const r of RESOURCE_TYPES) {
      if (r === targetRes) continue;
      const rate = getBankTradeRate(state, botId, r);
      if (bot.resources[r] >= rate && bot.resources[r] >= (rate === 2 ? 2 : rate + 0)) {
        // Avoid emptying a resource needed for current goal unless we have surplus
        if (bot.resources[r] >= rate) {
          return { state: tradeWithBank(state, r, targetRes), acted: true };
        }
      }
    }
  } else if (totalCards(bot.resources) >= 7) {
    // Prevent being over 7 cards on a 7 roll by trading 4:1 / 3:1 / 2:1 into scarce resource
    const scarce = [...RESOURCE_TYPES].sort((a, b) => bot.resources[a] - bot.resources[b])[0];
    for (const r of RESOURCE_TYPES) {
      if (r === scarce) continue;
      const rate = getBankTradeRate(state, botId, r);
      if (bot.resources[r] >= rate) {
        return { state: tradeWithBank(state, r, scarce), acted: true };
      }
    }
  }

  // 6. Build Road if affordable and we have a good direction (or chasing Longest Road)
  if (canAfford(bot.resources, BUILD_COSTS.road)) {
    const valid = getValidRoadEdges(state, botId, null);
    if (valid.length > 0) {
      const canExpandNode = getValidNodeVertices(state, botId, false).length > 0;
      if (!canExpandNode || bot.longestRoadLength >= 3 || totalCards(bot.resources) >= 5) {
        const edge = chooseBestRoadEdge(state, botId, null);
        if (edge !== null) {
          return { state: buildRoad(state, edge, false), acted: true };
        }
      }
    }
  }

  // 7. Buy Dev Card if affordable
  if (canAfford(bot.resources, BUILD_COSTS.dev) && state.devDeck.length > 0) {
    return { state: buyDevCard(state), acted: true };
  }

  return { state, acted: false };
}

/**
 * Generates a fair bot-initiated trade offer targeting a human player when the bot
 * has surplus and needs 1 resource the human currently holds.
 */
export function maybeGenerateBotTradeOffer(
  state: GameState,
  botId: number
): TradeOffer | null {
  const bot = state.players[botId];
  if (!bot.isBot || state.phase !== 'main') return null;

  const human = state.players.find((p) => !p.isBot && p.id !== botId);
  if (!human) return null;

  const needed = pickNeededResourceForBot(state, botId);
  if (!needed || human.resources[needed] <= 0) return null;

  // Find a surplus resource the bot has at least 2 of (and isn't the needed one)
  const surplus = RESOURCE_TYPES.filter(
    (r) => r !== needed && bot.resources[r] >= 2
  ).sort((a, b) => bot.resources[b] - bot.resources[a])[0];

  if (!surplus) return null;

  // Prefer offering something the human is low on
  return {
    fromPlayerId: botId,
    give: { ...EMPTY_HAND(), [surplus]: 1 },
    want: { ...EMPTY_HAND(), [needed]: 1 },
  };
}

/**
 * Convenience helpers for non-main bot phases.
 */
export function runBotSetupNode(state: GameState): GameState {
  const botId = state.currentPlayerIndex;
  const best = chooseBestSetupNode(state, botId);
  if (best === null) return state;
  let next = placeSetupNode(state, best);
  if (next.options?.botExplanations) {
    const bot = next.players[botId];
    const analysis = calculateVertexProbabilityAnalysis(state, botId, best);
    const resNames = analysis.resourcesCovered.map((r) => RESOURCE_META[r].short).join(', ');
    next = appendLog(
      next,
      `IA [${next.options.botDifficulty}]: ${bot.name} eligió este vértice (${analysis.chanceAnyPct}% prob/turno${resNames ? ` · ${resNames}` : ''}${analysis.portLabel ? ` · ${analysis.portLabel}` : ''}).`,
      'info',
      bot.color
    );
  }
  return next;
}

export function runBotSetupRoad(state: GameState): GameState {
  const best = chooseBestRoadEdge(state, state.currentPlayerIndex, state.lastSetupNodeId);
  return best !== null ? placeSetupRoad(state, best) : state;
}

export function runBotDiscard(state: GameState): GameState {
  const targetId = state.discardQueue[0];
  if (targetId === undefined) return state;
  const toDiscard = chooseDiscardCards(state, targetId);
  return discardPlayerCards(state, targetId, toDiscard);
}

export function runBotMoveRobber(state: GameState): GameState {
  const botId = state.currentPlayerIndex;
  const diff = state.options?.botDifficulty ?? 'senior';
  let hexId = chooseBestRobberHex(state, botId);
  if (diff === 'junior') {
    const others = state.board.hexes.filter((h) => h.id !== state.robberHexId);
    if (others.length > 0 && Math.random() < 0.45) {
      hexId = others[Math.floor(Math.random() * others.length)].id;
    }
  }
  let next = moveRobber(state, hexId);
  if (next.options?.botExplanations) {
    const bot = next.players[botId];
    const hex = next.board.hexes[hexId];
    const label =
      hex.terrain === 'blackhole' ? 'Blackhole' : `${RESOURCE_META[hex.terrain].label} (${hex.numberToken})`;
    next = appendLog(
      next,
      `IA [${next.options.botDifficulty}]: ${bot.name} bloquea ${label} para frenar al líder o reducir producción rival.`,
      'ddos',
      bot.color
    );
  }
  return next;
}

export function runBotSteal(state: GameState): GameState {
  const target = chooseBestStealTarget(state, state.stealCandidates);
  return executeSteal(state, target);
}

export function runBotRoadBuilding(state: GameState): GameState {
  const edge = chooseBestRoadEdge(state, state.currentPlayerIndex, null);
  if (edge === null) return { ...state, phase: 'main', roadBuildingRemaining: 0 };
  return buildRoad(state, edge, true);
}
