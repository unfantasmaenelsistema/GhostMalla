import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOUD_EVENTS,
  CONCEPTS,
  DICE_THEORETICAL_COUNT,
  QUIZ_QUESTIONS,
  calculateVertexProbabilityAnalysis,
  diceProbabilityPct,
} from './education';
import { applyCloudEvent, createInitialGame, recordQuizResult, rollDice } from './rules';
import { maybeGenerateBotTradeOffer } from './ai';
import { EMPTY_HAND, GameConfig } from './types';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const BASE_CONFIG: GameConfig = {
  players: [
    { name: 'Ana', color: 'rojo', isBot: false },
    { name: 'Bot Alfa', color: 'azul', isBot: true },
    { name: 'Bot Beta', color: 'naranja', isBot: true },
  ],
  options: {
    botDifficulty: 'arquitecto',
    academyMode: true,
    cloudEvents: true,
    botExplanations: true,
    colorblindMode: false,
    tutorialMode: true,
  },
};

test('2d6 theoretical distribution sums to 36 and probability calculation is exact', () => {
  const totalWays = Object.values(DICE_THEORETICAL_COUNT).reduce((a, b) => a + b, 0);
  assert.equal(totalWays, 36);
  assert.equal(diceProbabilityPct(7), 16.7);
  assert.equal(diceProbabilityPct(6), 13.9);
  assert.equal(diceProbabilityPct(2), 2.8);
});

test('vertex probability analysis computes unique chance and missing resources', () => {
  const state = createInitialGame(BASE_CONFIG, makeSeededRng(42));
  // Pick an interior vertex touching 3 hexes
  const interior = state.board.vertices.find((v) => v.hexIds.length === 3)!;
  const analysis = calculateVertexProbabilityAnalysis(state, 0, interior.id);
  assert.ok(analysis.totalPips > 0);
  assert.ok(analysis.chanceAnyPct > 0 && analysis.chanceAnyPct <= 100);
  assert.ok(analysis.expectedCardsPerTurn > 0);
  assert.ok(analysis.resourcesCovered.length >= 1);
  assert.equal(
    analysis.resourcesCovered.length + analysis.missingResourcesForPlayer.length,
    5
  );
});

test('rollDice updates diceHistogram and robberBlocksCount accurately', () => {
  let state = createInitialGame(BASE_CONFIG, makeSeededRng(12));
  const nonDesert = state.board.hexes.find((h) => h.terrain !== 'blackhole' && h.numberToken !== null)!;
  state = {
    ...state,
    phase: 'roll',
    robberHexId: nonDesert.id,
    buildings: { [nonDesert.vertexIds[0]]: { playerId: 1, type: 'nodo' } },
  };
  const targetNum = nonDesert.numberToken!;
  const d1 = Math.min(6, Math.max(1, targetNum - 1));
  const d2 = targetNum - d1;

  const { state: next } = rollDice(state, d1, d2);
  assert.equal(next.stats.diceHistogram[targetNum], 1);
  assert.equal(next.stats.robberBlocksCount, 1);

  const { state: after7 } = rollDice({ ...next, phase: 'roll' }, 3, 4);
  assert.equal(after7.stats.diceHistogram[7], 1);
  assert.ok(after7.unlockedConcepts.includes('ddos'));
});

test('applyCloudEvent distributes resources and unlocks concept', () => {
  let state = createInitialGame(BASE_CONFIG, makeSeededRng(99));
  state = applyCloudEvent(state, 'eficiencia_solar');
  assert.equal(state.players[0].resources.energia, 1);
  assert.equal(state.players[1].resources.energia, 1);
  assert.equal(state.stats.eventsTriggered, 1);
  assert.ok(state.unlockedConcepts.includes('energia'));

  // Reciclaje silicio rewards player(s) with lowest VP
  state = {
    ...state,
    buildings: {
      0: { playerId: 0, type: 'cluster' }, // 2 VP
    },
  };
  state = applyCloudEvent(state, 'reciclaje_silicio');
  assert.equal(state.players[0].resources.cripto, 0);
  assert.equal(state.players[1].resources.cripto, 1);
  assert.equal(state.players[2].resources.cripto, 1);
});

test('recordQuizResult tracks accuracy, unlocks concept, and grants bonus resource', () => {
  let state = createInitialGame(BASE_CONFIG, makeSeededRng(5));
  state = recordQuizResult(state, 0, true, 'firewall', 'cripto');
  assert.equal(state.stats.quizTotal, 1);
  assert.equal(state.stats.quizCorrect, 1);
  assert.equal(state.players[0].resources.cripto, 1);
  assert.ok(state.unlockedConcepts.includes('firewall'));

  state = recordQuizResult(state, 0, false, 'soc', 'fibra');
  assert.equal(state.stats.quizTotal, 2);
  assert.equal(state.stats.quizCorrect, 1);
  assert.equal(state.players[0].resources.fibra, 0);
});

test('bot-initiated trade offer proposes surplus for missing resource held by human', () => {
  let state = createInitialGame(BASE_CONFIG, makeSeededRng(18));
  state = {
    ...state,
    phase: 'main',
    currentPlayerIndex: 1,
    buildings: { 0: { playerId: 1, type: 'nodo' } },
    players: state.players.map((p, idx) => {
      if (idx === 0) return { ...p, resources: { ...EMPTY_HAND(), cripto: 1 } };
      if (idx === 1) return { ...p, resources: { ...EMPTY_HAND(), fibra: 3, energia: 2, cripto: 2 } }; // needs 1 cripto for cluster!
      return p;
    }),
  };
  const offer = maybeGenerateBotTradeOffer(state, 1);
  assert.ok(offer !== null);
  assert.equal(offer.fromPlayerId, 1);
  assert.equal(offer.give.fibra, 1);
  assert.equal(offer.want.cripto, 1);
});

test('glossary, quiz bank, and cloud events reference valid concept IDs', () => {
  QUIZ_QUESTIONS.forEach((q) => {
    assert.ok(CONCEPTS[q.conceptId] !== undefined, `Missing concept ${q.conceptId}`);
  });
  CLOUD_EVENTS.forEach((e) => {
    assert.ok(CONCEPTS[e.conceptId] !== undefined, `Missing concept ${e.conceptId}`);
  });
});
