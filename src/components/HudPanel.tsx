import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Dices,
  Eye,
  Layers,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
  Route,
  SkipForward,
} from 'lucide-react';
import {
  calculateVictoryPoints,
  canAfford,
  canPlayDevCard,
  getValidClusterVertices,
  getValidNodeVertices,
  getValidRoadEdges,
  totalCards,
} from '../game/rules';
import {
  BUILD_COSTS,
  BuildMode,
  DEV_CARD_META,
  GameState,
  PLAYER_COLOR_META,
  RESOURCE_META,
  RESOURCE_TYPES,
} from '../game/types';
import { ClusterGlyph, NodoGlyph, ResourceIcon } from './Icons';

interface HudPanelProps {
  state: GameState;
  buildMode: BuildMode;
  muted: boolean;
  colorblindMode: boolean;
  diceAnimating: boolean;
  isHumanTurn: boolean;
  onToggleMute: () => void;
  onToggleColorblind: () => void;
  onOpenGlossary: () => void;
  onResetGame: () => void;
  onRollDice: () => void;
  onSetBuildMode: (mode: BuildMode) => void;
  onBuyDevCard: () => void;
  onOpenTrade: () => void;
  onEndTurn: () => void;
  onPlayDevCard: (cardId: string) => void;
}

const DieFace: React.FC<{ value: number }> = ({ value }) => {
  const pips: Record<number, [number, number][]> = {
    1: [[12, 12]],
    2: [[7, 7], [17, 17]],
    3: [[7, 7], [12, 12], [17, 17]],
    4: [[7, 7], [17, 7], [7, 17], [17, 17]],
    5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]],
    6: [[7, 6.5], [17, 6.5], [7, 12], [17, 12], [7, 17.5], [17, 17.5]],
  };
  return (
    <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">
      <rect x="1.5" y="1.5" width="21" height="21" rx="4" fill="#f1f5f9" stroke="#334155" strokeWidth="1.5" />
      {(pips[value] ?? []).map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="2" fill="#0f172a" />
      ))}
    </svg>
  );
};

export const HudPanel: React.FC<HudPanelProps> = ({
  state,
  buildMode,
  muted,
  colorblindMode,
  diceAnimating,
  isHumanTurn,
  onToggleMute,
  onToggleColorblind,
  onOpenGlossary,
  onResetGame,
  onRollDice,
  onSetBuildMode,
  onBuyDevCard,
  onOpenTrade,
  onEndTurn,
  onPlayDevCard,
}) => {
  const [costsOpen, setCostsOpen] = useState(false);

  const active = state.players[state.currentPlayerIndex];
  const activeColor = PLAYER_COLOR_META[active.color];
  // Show the first human player's hand when bots are taking their turn so the human can watch their own cards
  const viewedPlayer = !active.isBot ? active : state.players.find((p) => !p.isBot) ?? active;

  const canBuildRoad =
    isHumanTurn &&
    state.phase === 'main' &&
    canAfford(active.resources, BUILD_COSTS.road) &&
    getValidRoadEdges(state, active.id, null).length > 0;
  const canBuildNode =
    isHumanTurn &&
    state.phase === 'main' &&
    canAfford(active.resources, BUILD_COSTS.node) &&
    getValidNodeVertices(state, active.id, false).length > 0;
  const canBuildCluster =
    isHumanTurn &&
    state.phase === 'main' &&
    canAfford(active.resources, BUILD_COSTS.cluster) &&
    getValidClusterVertices(state, active.id).length > 0;
  const canBuyDev =
    isHumanTurn &&
    state.phase === 'main' &&
    canAfford(active.resources, BUILD_COSTS.dev) &&
    state.devDeck.length > 0;

  const phaseHint = (() => {
    switch (state.phase) {
      case 'setup_node':
        return state.setupStep < state.players.length
          ? 'Coloca 1.er Nodo'
          : 'Coloca 2.º Nodo (da recursos)';
      case 'setup_road':
        return 'Tiende Enlace junto al Nodo';
      case 'roll':
        return 'Tira los dados';
      case 'discard':
        return 'Ataque DDoS: descartando';
      case 'move_robber':
        return 'Mueve el Bot DDoS';
      case 'steal':
        return 'Roba 1 carta a un rival';
      case 'road_building':
        return `Tendido Rápido: ${state.roadBuildingRemaining} gratis`;
      case 'main':
        return buildMode === 'road'
          ? 'Elige una arista'
          : buildMode === 'node'
          ? 'Elige un vértice'
          : buildMode === 'cluster'
          ? 'Elige un Nodo propio'
          : 'Comercia o construye';
      case 'gameover':
        return 'Partida terminada';
    }
  })();

  const diceSum = state.dice ? state.dice[0] + state.dice[1] : null;
  const unplayedDevCards = viewedPlayer.devCards.filter((c) => !c.played);

  return (
    <aside
      className="w-full lg:w-[370px] xl:w-[395px] shrink-0 flex flex-col bg-[#091526] border-t lg:border-t-0 lg:border-l border-slate-800 overflow-y-auto max-h-none lg:h-full"
      aria-label="Panel de control de la partida"
    >
      {/* Top Bar Inside HUD */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800">
        <div>
          <div className="font-display text-lg font-extrabold tracking-tight text-white leading-none">
            CLOUDTAN
          </div>
          <div className="text-xs text-slate-400 mt-0.5 font-mono-num">
            Turno {state.turnNumber} · Mazo {state.devDeck.length}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenGlossary}
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-800/80 hover:bg-slate-700 text-cyan-300 border border-slate-700 transition-colors"
            aria-label="Abrir glosario educativo (G)"
            title="Glosario (G)"
          >
            <BookOpen size={15} />
          </button>
          <button
            type="button"
            onClick={onToggleColorblind}
            className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors ${
              colorblindMode
                ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                : 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            aria-label={colorblindMode ? 'Desactivar modo daltónico' : 'Activar modo daltónico'}
            title="Modo daltónico (patrones y códigos)"
          >
            <Eye size={15} />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
            aria-label={muted ? 'Activar sonido (M)' : 'Silenciar sonido (M)'}
            title={muted ? 'Activar sonido (M)' : 'Silenciar sonido (M)'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button
            type="button"
            onClick={onResetGame}
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
            aria-label="Nueva partida"
            title="Nueva partida"
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>

      {/* Active Turn + Dice */}
      <div className="px-4 py-2.5 border-b border-slate-800 bg-[#0c1b30]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="w-3.5 h-3.5 rounded-sm shrink-0 border"
                style={{ backgroundColor: activeColor.fill, borderColor: activeColor.stroke }}
              />
              <span className="font-display font-bold text-white text-base truncate">
                {active.name}
              </span>
              <span className="text-xs text-slate-400 shrink-0">
                {active.isBot ? 'CPU' : 'Tú'}
              </span>
            </div>
            <div className="text-xs text-cyan-300 font-medium mt-1">{phaseHint}</div>
          </div>

          <div
            className={`flex items-center gap-1.5 shrink-0 ${diceAnimating ? 'animate-dice-roll' : ''}`}
            aria-label={diceSum !== null ? `Última tirada: ${diceSum}` : 'Sin tirada aún'}
          >
            {state.dice ? (
              <>
                <DieFace value={state.dice[0]} />
                <DieFace value={state.dice[1]} />
                <span
                  className={`font-mono-num text-base font-extrabold w-7 text-center ${
                    diceSum === 7 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {diceSum}
                </span>
              </>
            ) : (
              <span className="text-xs text-slate-500 font-mono-num">—</span>
            )}
          </div>
        </div>
      </div>

      {/* Active / Human Player Resources */}
      <div className="px-4 py-2.5 border-b border-slate-800">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
          <span>
            Recursos de <strong className="text-slate-200">{viewedPlayer.name}</strong>
          </span>
          <span className="font-mono-num">
            {totalCards(viewedPlayer.resources)} cartas
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {RESOURCE_TYPES.map((r) => (
            <div
              key={r}
              className="flex flex-col items-center py-1.5 px-1 rounded-lg bg-[#06101f] border border-slate-800"
              title={RESOURCE_META[r].label}
            >
              <ResourceIcon type={r} size={19} />
              <span className="font-mono-num text-sm font-bold text-white leading-tight mt-0.5">
                {viewedPlayer.resources[r]}
              </span>
              <span className="text-[11px] text-slate-400 leading-none mt-0.5">
                {RESOURCE_META[r].short}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="px-4 py-2.5 border-b border-slate-800 space-y-1.5">
        <button
          type="button"
          onClick={onRollDice}
          disabled={!isHumanTurn || state.phase !== 'roll'}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-bold text-sm transition-colors whitespace-nowrap"
        >
          <Dices size={17} />
          Tirar dados
          <span className="text-[11px] font-mono-num opacity-75">[D]</span>
        </button>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={!canBuildRoad}
            onClick={() => onSetBuildMode(buildMode === 'road' ? 'none' : 'road')}
            className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-35 ${
              buildMode === 'road'
                ? 'bg-cyan-950 border-cyan-400 text-cyan-200'
                : 'bg-[#06101f] border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
            title="Enlace de Fibra (E)"
          >
            <Route size={15} />
            <span className="whitespace-nowrap">Enlace [E]</span>
          </button>

          <button
            type="button"
            disabled={!canBuildNode}
            onClick={() => onSetBuildMode(buildMode === 'node' ? 'none' : 'node')}
            className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-35 ${
              buildMode === 'node'
                ? 'bg-cyan-950 border-cyan-400 text-cyan-200'
                : 'bg-[#06101f] border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
            title="Nodo (N)"
          >
            <NodoGlyph fill={activeColor.fill} stroke={activeColor.stroke} size={15} />
            <span className="whitespace-nowrap">Nodo [N]</span>
          </button>

          <button
            type="button"
            disabled={!canBuildCluster}
            onClick={() => onSetBuildMode(buildMode === 'cluster' ? 'none' : 'cluster')}
            className={`flex flex-col items-center gap-1 py-2 px-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-35 ${
              buildMode === 'cluster'
                ? 'bg-amber-950 border-amber-400 text-amber-200'
                : 'bg-[#06101f] border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
            title="Clúster (C)"
          >
            <ClusterGlyph fill={activeColor.fill} stroke={activeColor.stroke} size={15} />
            <span className="whitespace-nowrap">Clúster [C]</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!canBuyDev}
            onClick={onBuyDevCard}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#06101f] hover:bg-slate-800 border border-slate-700 disabled:opacity-35 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
            title="Comprar Carta de Desarrollo (K)"
          >
            <Layers size={14} />
            Desarrollo [K]
          </button>

          <button
            type="button"
            disabled={!isHumanTurn || state.phase !== 'main'}
            onClick={onOpenTrade}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#06101f] hover:bg-slate-800 border border-slate-700 disabled:opacity-35 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
            title="Comerciar (T)"
          >
            <ArrowLeftRight size={14} />
            Comerciar [T]
          </button>
        </div>

        <button
          type="button"
          disabled={!isHumanTurn || state.phase !== 'main'}
          onClick={onEndTurn}
          className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 disabled:opacity-35 text-white text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <SkipForward size={14} />
          Terminar turno
        </button>
      </div>

      {/* Playable Dev Cards Hand */}
      {unplayedDevCards.length > 0 && (
        <div className="px-4 py-2.5 border-b border-slate-800">
          <div className="text-xs text-slate-400 mb-2">Cartas de desarrollo ({unplayedDevCards.length})</div>
          <div className="space-y-1.5">
            {unplayedDevCards.map((card) => {
              const meta = DEV_CARD_META[card.type];
              const playable = isHumanTurn && canPlayDevCard(state, viewedPlayer.id, card.id);
              const boughtThisTurn = card.boughtOnTurn === state.turnNumber;
              return (
                <div
                  key={card.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#06101f] border border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate" style={{ color: meta.color }}>
                      {meta.label}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {card.type === 'iso'
                        ? '+1 PV oculto'
                        : boughtThisTurn
                        ? 'Disponible próximo turno'
                        : meta.description}
                    </div>
                  </div>
                  {card.type !== 'iso' && (
                    <button
                      type="button"
                      disabled={!playable}
                      onClick={() => onPlayDevCard(card.id)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-cyan-600 disabled:opacity-35 text-xs font-semibold text-white shrink-0 transition-colors"
                    >
                      Usar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsible Costs Table */}
      <div className="border-b border-slate-800">
        <button
          type="button"
          onClick={() => setCostsOpen((v) => !v)}
          aria-expanded={costsOpen}
          className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
        >
          <span>Tabla de costes</span>
          {costsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
        {costsOpen && (
          <div className="px-4 pb-3 space-y-1.5 text-xs">
            {[
              { label: 'Enlace de Fibra', vp: '0 PV', cost: BUILD_COSTS.road },
              { label: 'Nodo', vp: '1 PV', cost: BUILD_COSTS.node },
              { label: 'Clúster (mejora)', vp: '2 PV', cost: BUILD_COSTS.cluster },
              { label: 'Carta Desarrollo', vp: '?', cost: BUILD_COSTS.dev },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between py-1 px-2 rounded bg-[#06101f]"
              >
                <span className="text-slate-200 font-medium">{row.label}</span>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1">
                    {RESOURCE_TYPES.filter((r) => (row.cost[r] ?? 0) > 0).map((r) => (
                      <span key={r} className="inline-flex items-center gap-0.5 font-mono-num text-slate-300">
                        {row.cost[r]}
                        <ResourceIcon type={r} size={13} />
                      </span>
                    ))}
                  </span>
                  <span className="text-slate-400 font-mono-num w-8 text-right">{row.vp}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Player Scoreboard */}
      <div className="px-4 py-2.5 border-b border-slate-800">
        <div className="text-xs font-semibold text-slate-400 mb-1.5">Marcador (meta: 10 PV)</div>
        <div className="space-y-1">
          {state.players.map((p) => {
            const c = PLAYER_COLOR_META[p.color];
            const vp = calculateVictoryPoints(state, p.id);
            const isCurrent = p.id === state.currentPlayerIndex;
            const hasLongest = state.longestRoadOwnerId === p.id;
            const hasArmy = state.largestArmyOwnerId === p.id;
            const shownVP = !p.isBot ? vp.totalVP : vp.publicVP;

            return (
              <div
                key={p.id}
                className={`px-2.5 py-1.5 rounded-lg border transition-colors ${
                  isCurrent
                    ? 'bg-[#0e223d] border-cyan-500/60'
                    : 'bg-[#06101f] border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 border"
                      style={{ backgroundColor: c.fill, borderColor: c.stroke }}
                    />
                    <span className="text-xs font-semibold text-white truncate">{p.name}</span>
                  </span>
                  <span className="font-mono-num text-sm font-bold text-amber-300 shrink-0">
                    {shownVP} PV
                    {!p.isBot && vp.isoVP > 0 && (
                      <span className="text-[10px] text-slate-400 font-normal ml-1">
                        ({vp.publicVP}+{vp.isoVP})
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1 font-mono-num">
                  <span>
                    {totalCards(p.resources)} cart · {p.longestRoadLength} enl · {p.firewallsPlayed} FW
                  </span>
                  <span className="flex items-center gap-2 font-sans font-semibold">
                    {hasLongest && (
                      <span className="inline-flex items-center gap-0.5 text-emerald-300" title="Backbone Más Largo (+2 PV)">
                        <Route size={11} /> Backbone
                      </span>
                    )}
                    {hasArmy && (
                      <span className="inline-flex items-center gap-0.5 text-sky-300" title="Mayor SOC (+2 PV)">
                        <Shield size={11} /> SOC
                      </span>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Event Log */}
      <div className="flex-1 min-h-[120px] px-4 py-3 flex flex-col">
        <div className="text-xs font-semibold text-slate-400 mb-2">Registro de eventos</div>
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[210px] lg:max-h-none">
          {state.logs.map((entry) => {
            const colorCls =
              entry.kind === 'ddos'
                ? 'text-rose-300'
                : entry.kind === 'win'
                ? 'text-amber-300 font-semibold'
                : entry.kind === 'bonus'
                ? 'text-emerald-300'
                : entry.kind === 'trade'
                ? 'text-cyan-300'
                : entry.kind === 'dev'
                ? 'text-purple-300'
                : 'text-slate-300';
            return (
              <div key={entry.id} className="text-xs leading-snug">
                <span className="font-mono-num text-slate-500 mr-1.5">T{entry.turn}</span>
                <span className={colorCls}>{entry.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
