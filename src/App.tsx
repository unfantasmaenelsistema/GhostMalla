import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BotTradeOfferModal,
  CloudEventModal,
  GlossaryModal,
  QuizModal,
} from './components/EducationModals';
import { HexBoard } from './components/HexBoard';
import { HudPanel } from './components/HudPanel';
import {
  DevPickerModal,
  DiscardModal,
  SetupModal,
  StealModal,
  TradeModal,
  VictoryModal,
} from './components/Modals';
import {
  maybeGenerateBotTradeOffer,
  runBotDiscard,
  runBotMoveRobber,
  runBotRoadBuilding,
  runBotSetupNode,
  runBotSetupRoad,
  runBotSteal,
  runSingleBotMainAction,
} from './game/ai';
import {
  CLOUD_EVENTS,
  CONCEPTS,
  CloudEventDef,
  QUIZ_QUESTIONS,
  QuizQuestion,
  calculateVertexProbabilityAnalysis,
} from './game/education';
import {
  applyCloudEvent,
  buildCluster,
  buildNode,
  buildRoad,
  buyDevCard,
  canAfford,
  createInitialGame,
  discardPlayerCards,
  endTurn,
  executePlayerTrade,
  executeSteal,
  getValidClusterVertices,
  getValidNodeVertices,
  getValidRoadEdges,
  moveRobber,
  placeSetupNode,
  placeSetupRoad,
  playDevCard,
  recordQuizResult,
  rollDice,
  tradeWithBank,
  unlockConcept,
} from './game/rules';
import { soundEngine } from './game/sound';
import {
  clearGameState,
  loadGameState,
  loadMutePreference,
  saveGameState,
  saveMutePreference,
} from './game/storage';
import {
  BUILD_COSTS,
  BuildMode,
  ConceptId,
  DEFAULT_GAME_OPTIONS,
  FloatingGain,
  GameConfig,
  GameState,
  RESOURCE_META,
  ResourceHand,
  ResourceType,
  TradeOffer,
} from './game/types';

const DEFAULT_CONFIG: GameConfig = {
  players: [
    { name: 'Arquitecto 1', color: 'rojo', isBot: false },
    { name: 'Bot Alfa', color: 'azul', isBot: true },
    { name: 'Bot Beta', color: 'naranja', isBot: true },
    { name: 'Bot Gamma', color: 'blanco', isBot: true },
  ],
  options: DEFAULT_GAME_OPTIONS,
};

function getInitialAutoStart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function hydrateSavedState(raw: GameState | null): GameState | null {
  if (!raw) return null;
  return {
    ...raw,
    options: { ...DEFAULT_GAME_OPTIONS, ...(raw.options ?? {}) },
    unlockedConcepts: raw.unlockedConcepts ?? ['nodo', 'enlace'],
    stats: {
      rollsCount: raw.stats?.rollsCount ?? 0,
      ddosCount: raw.stats?.ddosCount ?? 0,
      tradesCount: raw.stats?.tradesCount ?? 0,
      portTradesCount: raw.stats?.portTradesCount ?? 0,
      robberBlocksCount: raw.stats?.robberBlocksCount ?? 0,
      diceHistogram: raw.stats?.diceHistogram ?? {},
      quizCorrect: raw.stats?.quizCorrect ?? 0,
      quizTotal: raw.stats?.quizTotal ?? 0,
      eventsTriggered: raw.stats?.eventsTriggered ?? 0,
    },
  };
}

export default function App() {
  const [savedGame, setSavedGame] = useState<GameState | null>(() =>
    hydrateSavedState(loadGameState())
  );
  const [gameState, setGameState] = useState<GameState>(() => createInitialGame(DEFAULT_CONFIG));
  const [screen, setScreen] = useState<'title' | 'playing'>(() =>
    getInitialAutoStart() ? 'playing' : 'title'
  );
  const [buildMode, setBuildMode] = useState<BuildMode>('none');
  const [tradeOpen, setTradeOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [devPicker, setDevPicker] = useState<{ cardId: string; mode: 'overclock' | 'monopolio' } | null>(null);
  const [muted, setMuted] = useState<boolean>(() => {
    const m = loadMutePreference();
    soundEngine.setMuted(m);
    return m;
  });
  const [diceAnimating, setDiceAnimating] = useState(false);
  const [ddosBanner, setDdosBanner] = useState(false);
  const [floatingGains, setFloatingGains] = useState<FloatingGain[]>([]);
  const [hoveredVertexId, setHoveredVertexId] = useState<number | null>(null);
  const [tutorialDismissed, setTutorialDismissed] = useState(false);
  const [microTip, setMicroTip] = useState<{ title: string; text: string } | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<{
    question: QuizQuestion;
    contextLabel: string;
  } | null>(null);
  const [activeCloudEvent, setActiveCloudEvent] = useState<CloudEventDef | null>(null);
  const [pendingBotOffer, setPendingBotOffer] = useState<TradeOffer | null>(null);

  const gainIdRef = useRef(1);
  const botActionsThisTurnRef = useRef(0);
  const prevTurnKeyRef = useRef('');
  const lastEventTurnRef = useRef(0);
  const botOfferedTurnRef = useRef<number>(-1);
  const quizCursorRef = useRef(0);
  const microTipTimerRef = useRef<number | null>(null);

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    if (screen === 'title') {
      document.body.dataset.state = 'title';
    } else if (gameState.phase === 'gameover') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen, gameState.phase]);

  // Autosave game state in localStorage during active play
  useEffect(() => {
    if (screen === 'playing' && gameState.phase !== 'gameover') {
      saveGameState(gameState);
      setSavedGame(gameState);
    } else if (screen === 'playing' && gameState.phase === 'gameover') {
      clearGameState();
      setSavedGame(null);
    }
  }, [screen, gameState]);

  // Reset bot action counter whenever turn or player changes
  useEffect(() => {
    const key = `${gameState.turnNumber}-${gameState.currentPlayerIndex}`;
    if (prevTurnKeyRef.current !== key) {
      prevTurnKeyRef.current = key;
      botActionsThisTurnRef.current = 0;
      setHoveredVertexId(null);
    }
  }, [gameState.turnNumber, gameState.currentPlayerIndex]);

  // Trigger educational Cloud Event every 3 full turns when enabled
  useEffect(() => {
    if (
      screen !== 'playing' ||
      !gameState.options.cloudEvents ||
      gameState.phase !== 'roll' ||
      gameState.currentPlayerIndex !== 0 ||
      gameState.turnNumber <= 1 ||
      gameState.turnNumber % 3 !== 0 ||
      lastEventTurnRef.current === gameState.turnNumber ||
      activeCloudEvent !== null
    ) {
      return;
    }
    lastEventTurnRef.current = gameState.turnNumber;
    const ev = CLOUD_EVENTS[Math.floor(Math.random() * CLOUD_EVENTS.length)];
    setActiveCloudEvent(ev);
    setGameState((prev) => applyCloudEvent(prev, ev.id));
  }, [
    screen,
    gameState.options.cloudEvents,
    gameState.phase,
    gameState.currentPlayerIndex,
    gameState.turnNumber,
    activeCloudEvent,
  ]);

  const showMicroTip = useCallback((conceptId: ConceptId) => {
    const entry = CONCEPTS[conceptId];
    if (!entry) return;
    setMicroTip({ title: entry.title, text: entry.summary });
    if (microTipTimerRef.current !== null) {
      window.clearTimeout(microTipTimerRef.current);
    }
    microTipTimerRef.current = window.setTimeout(() => {
      setMicroTip(null);
    }, 5200);
    setGameState((prev) => unlockConcept(prev, conceptId));
  }, []);

  const triggerQuiz = useCallback(
    (contextLabel: string) => {
      if (!gameState.options.academyMode) return;
      const q = QUIZ_QUESTIONS[quizCursorRef.current % QUIZ_QUESTIONS.length];
      quizCursorRef.current += 1;
      setActiveQuiz({ question: q, contextLabel });
    },
    [gameState.options.academyMode]
  );

  const spawnFloatingGains = useCallback(
    (
      nextState: GameState,
      gains: { hexId: number; playerId: number; resource: ResourceType; amount: number }[]
    ) => {
      if (gains.length === 0) return;
      const newItems: FloatingGain[] = gains.map((g, idx) => {
        const hex = nextState.board.hexes[g.hexId];
        const jitterX = ((idx % 3) - 1) * 18;
        const jitterY = -12 - Math.floor(idx / 3) * 16;
        return {
          id: gainIdRef.current++,
          x: hex.x + jitterX,
          y: hex.y + jitterY,
          resource: g.resource,
          amount: g.amount,
          playerColor: nextState.players[g.playerId].color,
        };
      });
      setFloatingGains((prev) => [...prev, ...newItems]);
      window.setTimeout(() => {
        const ids = new Set(newItems.map((i) => i.id));
        setFloatingGains((prev) => prev.filter((item) => !ids.has(item.id)));
      }, 1700);
    },
    []
  );

  const handleStartNewGame = useCallback((config: GameConfig) => {
    const fresh = createInitialGame(config);
    setGameState(fresh);
    setBuildMode('none');
    setTradeOpen(false);
    setGlossaryOpen(false);
    setDevPicker(null);
    setActiveQuiz(null);
    setActiveCloudEvent(null);
    setPendingBotOffer(null);
    setHoveredVertexId(null);
    setTutorialDismissed(false);
    setMicroTip(null);
    setFloatingGains([]);
    setDdosBanner(false);
    lastEventTurnRef.current = 0;
    botOfferedTurnRef.current = -1;
    setScreen('playing');
    botActionsThisTurnRef.current = 0;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  const handleContinueSaved = useCallback(() => {
    if (!savedGame) return;
    setGameState(savedGame);
    setBuildMode('none');
    setTradeOpen(false);
    setGlossaryOpen(false);
    setDevPicker(null);
    setActiveQuiz(null);
    setActiveCloudEvent(null);
    setPendingBotOffer(null);
    setScreen('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [savedGame]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      saveMutePreference(next);
      return next;
    });
  }, []);

  const handleToggleColorblind = useCallback(() => {
    setGameState((prev) => ({
      ...prev,
      options: {
        ...prev.options,
        colorblindMode: !prev.options.colorblindMode,
      },
    }));
  }, []);

  const handleReturnToSetup = useCallback(() => {
    setScreen('title');
    setBuildMode('none');
    setTradeOpen(false);
    setGlossaryOpen(false);
    setDevPicker(null);
    setActiveQuiz(null);
    setActiveCloudEvent(null);
    setPendingBotOffer(null);
  }, []);

  const triggerRollDice = useCallback(() => {
    soundEngine.playDiceRoll();
    setDiceAnimating(true);
    window.setTimeout(() => setDiceAnimating(false), 440);

    setGameState((prev) => {
      const { state: next, gains } = rollDice(prev);
      if (next.dice && next.dice[0] + next.dice[1] === 7) {
        soundEngine.playDdosAlert();
        setDdosBanner(true);
        window.setTimeout(() => setDdosBanner(false), 2000);
        showMicroTip('ddos');
      } else if (gains.length > 0) {
        soundEngine.playResourceCollect();
        spawnFloatingGains(next, gains);
      }
      return next;
    });
  }, [spawnFloatingGains, showMicroTip]);

  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const isHumanTurn = screen === 'playing' && !activePlayer.isBot && gameState.phase !== 'gameover';
  const anyModalOpen =
    screen === 'title' ||
    tradeOpen ||
    glossaryOpen ||
    devPicker !== null ||
    activeQuiz !== null ||
    activeCloudEvent !== null ||
    pendingBotOffer !== null ||
    gameState.phase === 'gameover';

  // Discard player needing input (human or bot)
  const pendingDiscardPlayerId = gameState.phase === 'discard' ? gameState.discardQueue[0] ?? null : null;
  const pendingDiscardPlayer =
    pendingDiscardPlayerId !== null ? gameState.players[pendingDiscardPlayerId] : null;
  const showHumanDiscard =
    screen === 'playing' && pendingDiscardPlayer !== null && !pendingDiscardPlayer.isBot;

  const handleBuyDevCard = useCallback(() => {
    if (
      gameState.phase !== 'main' ||
      gameState.devDeck.length === 0 ||
      !canAfford(activePlayer.resources, BUILD_COSTS.dev)
    ) {
      return;
    }
    const nextCardType = gameState.devDeck[0];
    soundEngine.playDevCard();
    setBuildMode('none');
    setGameState((prev) => {
      const next = buyDevCard(prev);
      if (next.phase === 'gameover') soundEngine.playVictory();
      return next;
    });
    showMicroTip(nextCardType);
    if (gameState.options.academyMode) {
      triggerQuiz('Al comprar Carta de Desarrollo');
    }
  }, [gameState.phase, gameState.devDeck, gameState.options.academyMode, activePlayer.resources, showMicroTip, triggerQuiz]);

  const handleEndTurn = useCallback(() => {
    setBuildMode('none');
    setTradeOpen(false);
    setGameState((prev) => endTurn(prev));
  }, []);

  // Keyboard shortcuts (Enter/Space on title; D/E/N/C/K/T/G/M/Enter/Esc in play)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();

      if (screen === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartNewGame(DEFAULT_CONFIG);
        }
        return;
      }

      if (key === 'm') {
        handleToggleMute();
        return;
      }
      if (key === 'g') {
        setGlossaryOpen((v) => !v);
        return;
      }
      if (key === 'escape') {
        if (glossaryOpen) setGlossaryOpen(false);
        else if (tradeOpen) setTradeOpen(false);
        else if (devPicker) setDevPicker(null);
        else if (buildMode !== 'none') setBuildMode('none');
        return;
      }

      if (!isHumanTurn || anyModalOpen || showHumanDiscard) return;

      if (key === 'd' && gameState.phase === 'roll') {
        triggerRollDice();
      } else if (
        key === 'e' &&
        gameState.phase === 'main' &&
        canAfford(activePlayer.resources, BUILD_COSTS.road) &&
        getValidRoadEdges(gameState, activePlayer.id, null).length > 0
      ) {
        setBuildMode((m) => (m === 'road' ? 'none' : 'road'));
      } else if (
        key === 'n' &&
        gameState.phase === 'main' &&
        canAfford(activePlayer.resources, BUILD_COSTS.node) &&
        getValidNodeVertices(gameState, activePlayer.id, false).length > 0
      ) {
        setBuildMode((m) => (m === 'node' ? 'none' : 'node'));
      } else if (
        key === 'c' &&
        gameState.phase === 'main' &&
        canAfford(activePlayer.resources, BUILD_COSTS.cluster) &&
        getValidClusterVertices(gameState, activePlayer.id).length > 0
      ) {
        setBuildMode((m) => (m === 'cluster' ? 'none' : 'cluster'));
      } else if (
        key === 'k' &&
        gameState.phase === 'main' &&
        canAfford(activePlayer.resources, BUILD_COSTS.dev) &&
        gameState.devDeck.length > 0
      ) {
        handleBuyDevCard();
      } else if (key === 't' && gameState.phase === 'main') {
        setBuildMode('none');
        setTradeOpen(true);
      } else if (e.key === 'Enter' && gameState.phase === 'main') {
        handleEndTurn();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    handleStartNewGame,
    handleToggleMute,
    glossaryOpen,
    tradeOpen,
    devPicker,
    buildMode,
    isHumanTurn,
    anyModalOpen,
    showHumanDiscard,
    gameState,
    activePlayer,
    triggerRollDice,
    handleBuyDevCard,
    handleEndTurn,
  ]);

  // CPU Bot Sequencer (pauses while Cloud Event, Quiz, or Bot Trade Offer modal is open)
  useEffect(() => {
    if (
      screen !== 'playing' ||
      gameState.phase === 'gameover' ||
      activeCloudEvent !== null ||
      activeQuiz !== null ||
      pendingBotOffer !== null ||
      glossaryOpen
    ) {
      return;
    }

    // Handle bot discards first (even during a human player's turn when 7 is rolled)
    if (gameState.phase === 'discard') {
      const firstId = gameState.discardQueue[0];
      if (firstId !== undefined && gameState.players[firstId].isBot) {
        const timer = window.setTimeout(() => {
          setGameState((prev) => runBotDiscard(prev));
        }, 420);
        return () => window.clearTimeout(timer);
      }
      return;
    }

    if (!activePlayer.isBot) return;

    const timer = window.setTimeout(() => {
      if (gameState.phase === 'setup_node') {
        soundEngine.playBuild('node');
        setGameState((prev) => runBotSetupNode(prev));
        return;
      }
      if (gameState.phase === 'setup_road') {
        soundEngine.playBuild('road');
        setGameState((prev) => runBotSetupRoad(prev));
        return;
      }
      if (gameState.phase === 'roll') {
        triggerRollDice();
        return;
      }
      if (gameState.phase === 'move_robber') {
        soundEngine.playDdosAlert();
        setGameState((prev) => runBotMoveRobber(prev));
        return;
      }
      if (gameState.phase === 'steal') {
        setGameState((prev) => runBotSteal(prev));
        return;
      }
      if (gameState.phase === 'road_building') {
        soundEngine.playBuild('road');
        setGameState((prev) => runBotRoadBuilding(prev));
        return;
      }
      if (gameState.phase === 'main') {
        // Occasionally let a bot propose a real fair trade offer to the human player
        if (
          botActionsThisTurnRef.current === 0 &&
          gameState.turnNumber >= 2 &&
          botOfferedTurnRef.current !== gameState.turnNumber
        ) {
          const offer = maybeGenerateBotTradeOffer(gameState, activePlayer.id);
          if (offer) {
            botOfferedTurnRef.current = gameState.turnNumber;
            setPendingBotOffer(offer);
            return;
          }
        }

        if (botActionsThisTurnRef.current < 6) {
          const { state: next, acted } = runSingleBotMainAction(gameState);
          if (acted) {
            botActionsThisTurnRef.current += 1;
            if (next.phase === 'gameover') {
              soundEngine.playVictory();
            } else if (next.logs[0]?.kind === 'build') {
              soundEngine.playBuild('node');
            } else if (next.logs[0]?.kind === 'trade') {
              soundEngine.playTrade();
            } else if (next.logs[0]?.kind === 'dev') {
              soundEngine.playDevCard();
            }
            setGameState(next);
            return;
          }
        }
        setGameState((prev) => endTurn(prev));
      }
    }, 520);

    return () => window.clearTimeout(timer);
  }, [
    screen,
    gameState,
    activePlayer.isBot,
    activePlayer.id,
    triggerRollDice,
    activeCloudEvent,
    activeQuiz,
    pendingBotOffer,
    glossaryOpen,
  ]);

  // Valid interactive targets for SVG board
  const validNodeVertices = useMemo(() => {
    if (!isHumanTurn) return new Set<number>();
    if (gameState.phase === 'setup_node') {
      return new Set(getValidNodeVertices(gameState, activePlayer.id, true));
    }
    if (gameState.phase === 'main' && buildMode === 'node') {
      return new Set(getValidNodeVertices(gameState, activePlayer.id, false));
    }
    return new Set<number>();
  }, [isHumanTurn, gameState, activePlayer.id, buildMode]);

  const validClusterVertices = useMemo(() => {
    if (!isHumanTurn || gameState.phase !== 'main' || buildMode !== 'cluster') {
      return new Set<number>();
    }
    return new Set(getValidClusterVertices(gameState, activePlayer.id));
  }, [isHumanTurn, gameState, activePlayer.id, buildMode]);

  const validRoadEdges = useMemo(() => {
    if (!isHumanTurn) return new Set<number>();
    if (gameState.phase === 'setup_road') {
      return new Set(getValidRoadEdges(gameState, activePlayer.id, gameState.lastSetupNodeId));
    }
    if (gameState.phase === 'road_building') {
      return new Set(getValidRoadEdges(gameState, activePlayer.id, null));
    }
    if (gameState.phase === 'main' && buildMode === 'road') {
      return new Set(getValidRoadEdges(gameState, activePlayer.id, null));
    }
    return new Set<number>();
  }, [isHumanTurn, gameState, activePlayer.id, buildMode]);

  const hoveredAnalysis = useMemo(() => {
    if (hoveredVertexId === null || !validNodeVertices.has(hoveredVertexId)) return null;
    return calculateVertexProbabilityAnalysis(gameState, activePlayer.id, hoveredVertexId);
  }, [hoveredVertexId, validNodeVertices, gameState, activePlayer.id]);

  const handleVertexClick = useCallback(
    (vertexId: number) => {
      if (!isHumanTurn) return;
      setHoveredVertexId(null);
      if (gameState.phase === 'setup_node') {
        soundEngine.playBuild('node');
        setGameState((prev) => placeSetupNode(prev, vertexId));
        return;
      }
      if (gameState.phase === 'main' && buildMode === 'node') {
        soundEngine.playBuild('node');
        setGameState((prev) => {
          const next = buildNode(prev, vertexId);
          if (next.phase === 'gameover') soundEngine.playVictory();
          return next;
        });
        setBuildMode('none');
        return;
      }
      if (gameState.phase === 'main' && buildMode === 'cluster') {
        soundEngine.playBuild('cluster');
        setGameState((prev) => {
          const next = buildCluster(prev, vertexId);
          if (next.phase === 'gameover') soundEngine.playVictory();
          return next;
        });
        showMicroTip('cluster');
        setBuildMode('none');
      }
    },
    [isHumanTurn, gameState.phase, buildMode, showMicroTip]
  );

  const handleEdgeClick = useCallback(
    (edgeId: number) => {
      if (!isHumanTurn) return;
      if (gameState.phase === 'setup_road') {
        soundEngine.playBuild('road');
        setGameState((prev) => placeSetupRoad(prev, edgeId));
        return;
      }
      if (gameState.phase === 'road_building') {
        soundEngine.playBuild('road');
        setGameState((prev) => buildRoad(prev, edgeId, true));
        return;
      }
      if (gameState.phase === 'main' && buildMode === 'road') {
        soundEngine.playBuild('road');
        setGameState((prev) => {
          const next = buildRoad(prev, edgeId, false);
          if (next.phase === 'gameover') soundEngine.playVictory();
          return next;
        });
        setBuildMode('none');
      }
    },
    [isHumanTurn, gameState.phase, buildMode]
  );

  const handleHexClick = useCallback(
    (hexId: number) => {
      if (!isHumanTurn || gameState.phase !== 'move_robber') return;
      soundEngine.playDdosAlert();
      setGameState((prev) => moveRobber(prev, hexId));
    },
    [isHumanTurn, gameState.phase]
  );

  const handlePlayDevCard = useCallback(
    (cardId: string) => {
      const card = activePlayer.devCards.find((c) => c.id === cardId);
      if (!card) return;
      if (card.type === 'overclock' || card.type === 'monopolio') {
        setDevPicker({ cardId, mode: card.type });
        return;
      }
      soundEngine.playDevCard();
      setBuildMode('none');
      setGameState((prev) => {
        const next = playDevCard(prev, cardId);
        if (next.phase === 'gameover') soundEngine.playVictory();
        return next;
      });
      showMicroTip(card.type);
    },
    [activePlayer.devCards, showMicroTip]
  );

  const handleConfirmDiscard = useCallback(
    (toDiscard: ResourceHand) => {
      if (pendingDiscardPlayerId === null) return;
      soundEngine.playTrade();
      setGameState((prev) => discardPlayerCards(prev, pendingDiscardPlayerId, toDiscard));
    },
    [pendingDiscardPlayerId]
  );

  const handleSelectStealTarget = useCallback((targetId: number) => {
    soundEngine.playDdosAlert();
    setGameState((prev) => executeSteal(prev, targetId));
  }, []);

  const handleBankTrade = useCallback(
    (giveRes: ResourceType, receiveRes: ResourceType) => {
      soundEngine.playTrade();
      setGameState((prev) => tradeWithBank(prev, giveRes, receiveRes));
    },
    []
  );

  const handlePlayerTrade = useCallback((offer: TradeOffer, acceptorId: number) => {
    soundEngine.playTrade();
    setGameState((prev) => executePlayerTrade(prev, offer, acceptorId));
  }, []);

  const lastRolledNumber =
    gameState.dice && gameState.phase !== 'setup_node' && gameState.phase !== 'setup_road'
      ? gameState.dice[0] + gameState.dice[1]
      : null;

  // Guided 3-turn tutorial text
  const showTutorial =
    screen === 'playing' &&
    gameState.options.tutorialMode &&
    !tutorialDismissed &&
    isHumanTurn &&
    gameState.turnNumber <= 3;

  const tutorialStepText = (() => {
    if (gameState.phase === 'setup_node') {
      return 'Guía (1/4): Coloca un Nodo en un vértice con números 6/8 o variedad de recursos. Pasa el ratón para ver la probabilidad exacta.';
    }
    if (gameState.phase === 'setup_road') {
      return 'Guía (2/4): Tiende un Enlace de Fibra pegado al Nodo que acabas de colocar.';
    }
    if (gameState.phase === 'roll') {
      return 'Guía (3/4): Pulsa "Tirar dados" [D] para recolectar recursos de todos los hexágonos con ese número.';
    }
    if (gameState.phase === 'main') {
      return 'Guía (4/4): Comercia [T], construye Enlace [E]/Nodo [N]/Clúster [C] o termina tu turno [Enter].';
    }
    return null;
  })();

  const humanAcceptor = gameState.players.find((p) => !p.isBot);

  return (
    <div className="min-h-screen lg:h-screen w-full lg:overflow-hidden bg-[#06101f] flex flex-col lg:flex-row">
      {/* Main Hex Board Viewport */}
      <main className="relative flex-1 h-[54vh] min-h-[340px] lg:h-full overflow-hidden">
        <HexBoard
          state={gameState}
          buildMode={buildMode}
          validNodeVertices={validNodeVertices}
          validClusterVertices={validClusterVertices}
          validRoadEdges={validRoadEdges}
          floatingGains={floatingGains}
          lastRolledNumber={lastRolledNumber}
          colorblindMode={gameState.options.colorblindMode}
          onVertexClick={handleVertexClick}
          onVertexHover={setHoveredVertexId}
          onEdgeClick={handleEdgeClick}
          onHexClick={handleHexClick}
          interactive={isHumanTurn}
        />

        {/* DDoS 7 Transient Alert Banner */}
        {ddosBanner && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 animate-ddos-alert px-5 py-2 rounded-lg bg-rose-950/95 border border-rose-400 text-rose-100 font-display font-bold text-sm shadow-xl pointer-events-none">
            ¡Ataque DDoS (7)! Reubica el Bot DDoS
          </div>
        )}

        {/* Contextual Tutorial Strip (Turns 1-3) */}
        {showTutorial && tutorialStepText && buildMode === 'none' && gameState.phase !== 'move_robber' && (
          <div className="absolute top-3 left-3 right-3 sm:right-auto sm:max-w-sm z-20 flex items-start justify-between gap-2.5 px-3.5 py-2 rounded-lg bg-[#0b182c]/95 border border-cyan-500/50 text-xs text-slate-200 shadow-lg">
            <span>{tutorialStepText}</span>
            <button
              type="button"
              onClick={() => setTutorialDismissed(true)}
              className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-100 shrink-0"
            >
              Ocultar
            </button>
          </div>
        )}

        {/* Build / Robber Active Prompt */}
        {screen === 'playing' &&
          isHumanTurn &&
          (gameState.phase === 'move_robber' ||
            gameState.phase === 'road_building' ||
            buildMode !== 'none') && (
            <div className="absolute top-3 left-3 z-20 flex items-center gap-3 px-3.5 py-2 rounded-lg bg-[#0b182c]/95 border border-cyan-500/70 text-xs font-medium text-cyan-100 shadow-lg">
              <span>
                {gameState.phase === 'move_robber'
                  ? 'Haz clic en otro hexágono para mover el Bot DDoS'
                  : gameState.phase === 'road_building'
                  ? `Coloca ${gameState.roadBuildingRemaining} Enlace(s) de Fibra gratis`
                  : buildMode === 'road'
                  ? 'Elige una arista resaltada para tu Enlace de Fibra'
                  : buildMode === 'node'
                  ? 'Elige un vértice resaltado para tu Nodo'
                  : 'Elige un Nodo propio para mejorar a Clúster'}
              </span>
              {buildMode !== 'none' && gameState.phase === 'main' && (
                <button
                  type="button"
                  onClick={() => setBuildMode('none')}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                >
                  Cancelar
                </button>
              )}
            </div>
          )}

        {/* Live Vertex Probability Analysis Tooltip */}
        {hoveredAnalysis && (
          <div className="absolute bottom-3 left-3 z-20 max-w-xs px-3.5 py-2.5 rounded-lg bg-[#0b182c]/95 border border-cyan-500/60 text-xs shadow-xl pointer-events-none">
            <div className="flex items-center justify-between gap-3 mb-1">
              <span className="font-display font-bold text-white">Análisis de vértice</span>
              <span className="font-mono-num font-bold text-cyan-300">
                {hoveredAnalysis.chanceAnyPct}% / tirada
              </span>
            </div>
            <div className="text-slate-300 font-mono-num mb-1">
              {hoveredAnalysis.totalPips} pts prob · ~{hoveredAnalysis.expectedCardsPerTurn} cartas/turno
            </div>
            {hoveredAnalysis.resourcesCovered.length > 0 && (
              <div className="text-emerald-300">
                Cubre: {hoveredAnalysis.resourcesCovered.map((r) => RESOURCE_META[r].short).join(', ')}
              </div>
            )}
            {hoveredAnalysis.missingResourcesForPlayer.length > 0 && (
              <div className="text-amber-300">
                Falta: {hoveredAnalysis.missingResourcesForPlayer.map((r) => RESOURCE_META[r].short).join(', ')}
              </div>
            )}
            {hoveredAnalysis.portLabel && (
              <div className="text-sky-300 font-semibold mt-0.5">{hoveredAnalysis.portLabel}</div>
            )}
          </div>
        )}

        {/* Micro Educational Tip Toast */}
        {microTip && !hoveredAnalysis && (
          <div className="absolute bottom-3 left-3 z-20 max-w-sm px-3.5 py-2.5 rounded-lg bg-[#0b182c]/95 border border-slate-700 text-xs shadow-xl">
            <div className="flex items-center justify-between gap-3 mb-0.5">
              <span className="font-bold text-cyan-300">{microTip.title}</span>
              <button
                type="button"
                onClick={() => setMicroTip(null)}
                className="text-slate-400 hover:text-white text-[11px]"
              >
                Cerrar
              </button>
            </div>
            <p className="text-slate-300 leading-snug">{microTip.text}</p>
          </div>
        )}
      </main>

      {/* Side HUD Panel */}
      {screen === 'playing' && (
        <HudPanel
          state={gameState}
          buildMode={buildMode}
          muted={muted}
          colorblindMode={gameState.options.colorblindMode}
          diceAnimating={diceAnimating}
          isHumanTurn={isHumanTurn}
          onToggleMute={handleToggleMute}
          onToggleColorblind={handleToggleColorblind}
          onOpenGlossary={() => setGlossaryOpen(true)}
          onResetGame={handleReturnToSetup}
          onRollDice={triggerRollDice}
          onSetBuildMode={setBuildMode}
          onBuyDevCard={handleBuyDevCard}
          onOpenTrade={() => {
            setBuildMode('none');
            setTradeOpen(true);
          }}
          onEndTurn={handleEndTurn}
          onPlayDevCard={handlePlayDevCard}
        />
      )}

      {/* Modals */}
      {screen === 'title' && (
        <SetupModal
          hasSavedGame={savedGame !== null}
          onStart={handleStartNewGame}
          onContinue={handleContinueSaved}
        />
      )}

      {glossaryOpen && (
        <GlossaryModal
          unlocked={gameState.unlockedConcepts}
          onClose={() => setGlossaryOpen(false)}
        />
      )}

      {activeQuiz && (
        <QuizModal
          question={activeQuiz.question}
          contextLabel={activeQuiz.contextLabel}
          onSkip={() => setActiveQuiz(null)}
          onComplete={(correct, bonusResource) => {
            setGameState((prev) =>
              recordQuizResult(
                prev,
                prev.players.find((p) => !p.isBot)?.id ?? 0,
                correct,
                activeQuiz.question.conceptId,
                bonusResource
              )
            );
            setActiveQuiz(null);
          }}
        />
      )}

      {activeCloudEvent && (
        <CloudEventModal
          event={activeCloudEvent}
          onContinue={() => setActiveCloudEvent(null)}
        />
      )}

      {pendingBotOffer && humanAcceptor && (
        <BotTradeOfferModal
          state={gameState}
          offer={pendingBotOffer}
          onReject={() => setPendingBotOffer(null)}
          onAccept={() => {
            handlePlayerTrade(pendingBotOffer, humanAcceptor.id);
            setPendingBotOffer(null);
          }}
        />
      )}

      {showHumanDiscard && pendingDiscardPlayerId !== null && (
        <DiscardModal
          state={gameState}
          playerId={pendingDiscardPlayerId}
          onConfirm={handleConfirmDiscard}
        />
      )}

      {screen === 'playing' && isHumanTurn && gameState.phase === 'steal' && (
        <StealModal state={gameState} onSelectTarget={handleSelectStealTarget} />
      )}

      {tradeOpen && isHumanTurn && gameState.phase === 'main' && (
        <TradeModal
          state={gameState}
          onClose={() => setTradeOpen(false)}
          onBankTrade={handleBankTrade}
          onPlayerTrade={handlePlayerTrade}
        />
      )}

      {devPicker && isHumanTurn && (
        <DevPickerModal
          mode={devPicker.mode}
          onCancel={() => setDevPicker(null)}
          onConfirmOverclock={(r1, r2) => {
            soundEngine.playDevCard();
            setGameState((prev) => playDevCard(prev, devPicker.cardId, { resources: [r1, r2] }));
            showMicroTip('overclock');
            setDevPicker(null);
          }}
          onConfirmMonopoly={(res) => {
            soundEngine.playDevCard();
            setGameState((prev) => playDevCard(prev, devPicker.cardId, { monopolyResource: res }));
            showMicroTip('monopolio');
            setDevPicker(null);
          }}
        />
      )}

      {screen === 'playing' && gameState.phase === 'gameover' && (
        <VictoryModal state={gameState} onNewGame={handleReturnToSetup} />
      )}
    </div>
  );
}
