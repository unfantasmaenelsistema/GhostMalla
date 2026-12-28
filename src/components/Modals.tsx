import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Cpu,
  ShieldAlert,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  calculateVictoryPoints,
  canAfford,
  getBankTradeRate,
  totalCards,
} from '../game/rules';
import { evaluateBotTradeOffer } from '../game/ai';
import { DICE_THEORETICAL_COUNT } from '../game/education';
import {
  BotDifficulty,
  DEFAULT_GAME_OPTIONS,
  DEV_CARD_META,
  EMPTY_HAND,
  GameConfig,
  GameOptions,
  GameState,
  PLAYER_COLOR_META,
  PlayerColorId,
  RESOURCE_META,
  RESOURCE_TYPES,
  ResourceHand,
  ResourceType,
  TradeOffer,
} from '../game/types';
import { ResourceIcon } from './Icons';

/* ---------------- SETUP / TITLE MODAL ---------------- */

interface SetupModalProps {
  hasSavedGame: boolean;
  onStart: (config: GameConfig) => void;
  onContinue: () => void;
}

const DEFAULT_NAMES = ['Arquitecto 1', 'Bot Alfa', 'Bot Beta', 'Bot Gamma'];
const COLORS: PlayerColorId[] = ['rojo', 'azul', 'naranja', 'blanco'];

export const SetupModal: React.FC<SetupModalProps> = ({
  hasSavedGame,
  onStart,
  onContinue,
}) => {
  const [playerCount, setPlayerCount] = useState<3 | 4>(4);
  const [options, setOptions] = useState<GameOptions>({ ...DEFAULT_GAME_OPTIONS });
  const [configs, setConfigs] = useState(
    COLORS.map((color, idx) => ({
      name: DEFAULT_NAMES[idx],
      color,
      isBot: idx !== 0,
    }))
  );

  const visibleConfigs = configs.slice(0, playerCount);

  const handleStart = () => {
    // Ensure at least one unique label and pass clean config
    onStart({
      players: visibleConfigs.map((c, idx) => ({
        ...c,
        name: c.name.trim() || `Jugador ${idx + 1}`,
      })),
      options,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/72"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloudtan-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#0b182c] border border-slate-700/80 shadow-2xl p-6 sm:p-7">
        {/* Custom SVG Emblem & Title Lockup */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="mb-3">
            <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
              <polygon
                points="32,3 57,17.5 57,46.5 32,61 7,46.5 7,17.5"
                fill="#0f294a"
                stroke="#38bdf8"
                strokeWidth="2.5"
              />
              <polygon
                points="32,12 49,22 49,42 32,52 15,42 15,22"
                fill="#091a31"
                stroke="#22d3ee"
                strokeWidth="1.5"
                opacity="0.9"
              />
              <path
                d="M23 36a6 6 0 0 1 1-11.9 7.5 7.5 0 0 1 14.3-1A5.2 5.2 0 0 1 41 36H23z"
                fill="#38bdf8"
              />
              <circle cx="24" cy="41" r="2.2" fill="#4ade80" />
              <circle cx="32" cy="44" r="2.2" fill="#facc15" />
              <circle cx="40" cy="41" r="2.2" fill="#fb923c" />
            </svg>
          </div>
          <h1
            id="cloudtan-title"
            className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            CLOUDTAN
          </h1>
          <p className="text-sm text-cyan-300/90 font-medium mt-1">
            Arquitectos de la Nube
          </p>
        </div>

        {/* Player count segmented control */}
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm font-medium text-slate-300">Número de jugadores</span>
          <div className="inline-flex p-1 rounded-lg bg-[#06101f] border border-slate-700/70">
            {([3, 4] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => setPlayerCount(cnt)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  playerCount === cnt
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cnt} jugadores
              </button>
            ))}
          </div>
        </div>

        {/* Players list */}
        <div className="space-y-2.5 mb-6">
          {visibleConfigs.map((p, idx) => {
            const cMeta = PLAYER_COLOR_META[p.color];
            return (
              <div
                key={p.color}
                className="flex items-center gap-3 p-2.5 rounded-lg bg-[#06101f]/80 border border-slate-800"
              >
                <span
                  className="w-5 h-5 rounded shrink-0 border-2"
                  style={{ backgroundColor: cMeta.fill, borderColor: cMeta.stroke }}
                  title={cMeta.label}
                  aria-label={`Color ${cMeta.label}`}
                />
                <label htmlFor={`player-name-${idx}`} className="sr-only">
                  Nombre del jugador {idx + 1}
                </label>
                <input
                  id={`player-name-${idx}`}
                  type="text"
                  maxLength={18}
                  value={p.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setConfigs((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                    );
                  }}
                  className="flex-1 min-w-0 bg-transparent text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400 rounded px-1.5 py-1"
                  placeholder={`Jugador ${idx + 1}`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setConfigs((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, isBot: !item.isBot } : item))
                    );
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                    p.isBot
                      ? 'bg-slate-800 text-cyan-300 border-slate-700 hover:bg-slate-700'
                      : 'bg-emerald-950/80 text-emerald-300 border-emerald-700/70 hover:bg-emerald-900/70'
                  }`}
                  aria-label={`Cambiar ${p.name} a ${p.isBot ? 'Humano' : 'CPU'}`}
                >
                  {p.isBot ? <Cpu size={13} /> : <User size={13} />}
                  {p.isBot ? 'CPU' : 'Humano'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Bot Difficulty & Educational Options */}
        <div className="mb-5 pt-3 border-t border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">Dificultad CPU</span>
            <div className="inline-flex p-0.5 rounded-lg bg-[#06101f] border border-slate-700/70">
              {([
                { id: 'junior', label: 'Junior' },
                { id: 'senior', label: 'Senior' },
                { id: 'arquitecto', label: 'Arquitecto' },
              ] as { id: BotDifficulty; label: string }[]).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setOptions((prev) => ({ ...prev, botDifficulty: d.id }))}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                    options.botDifficulty === d.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
            {([
              { key: 'academyMode', label: 'Modo Academia' },
              { key: 'cloudEvents', label: 'Eventos Cloud' },
              { key: 'botExplanations', label: 'Explicar IA' },
              { key: 'tutorialMode', label: 'Tutorial 3 turnos' },
              { key: 'colorblindMode', label: 'Modo daltónico' },
            ] as { key: keyof Omit<GameOptions, 'botDifficulty'>; label: string }[]).map((item) => {
              const active = options[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    setOptions((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                  }
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border font-medium transition-colors ${
                    active
                      ? 'bg-cyan-950/70 border-cyan-500/60 text-cyan-200'
                      : 'bg-[#06101f] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <span className="ml-1 font-mono-num">{active ? 'Sí' : 'No'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            data-start="true"
            onClick={handleStart}
            className="flex-1 py-2.5 px-5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm transition-colors whitespace-nowrap"
          >
            Iniciar partida
          </button>
          {hasSavedGame && (
            <button
              type="button"
              onClick={onContinue}
              className="py-2.5 px-5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap"
            >
              Continuar partida
            </button>
          )}
        </div>

        <p className="text-center text-xs text-slate-400 mt-5">
          19 hexágonos · 9 puertos · 25 cartas de desarrollo · Objetivo: 10 PV
        </p>
      </div>
    </div>
  );
};

/* ---------------- DISCARD MODAL (ON 7 / DDOS) ---------------- */

interface DiscardModalProps {
  state: GameState;
  playerId: number;
  onConfirm: (toDiscard: ResourceHand) => void;
}

export const DiscardModal: React.FC<DiscardModalProps> = ({ state, playerId, onConfirm }) => {
  const player = state.players[playerId];
  const total = totalCards(player.resources);
  const required = Math.floor(total / 2);
  const [selected, setSelected] = useState<ResourceHand>(EMPTY_HAND());
  const chosen = totalCards(selected);

  const adjust = (r: ResourceType, delta: number) => {
    setSelected((prev) => {
      const next = prev[r] + delta;
      if (next < 0 || next > player.resources[r]) return prev;
      if (delta > 0 && chosen >= required) return prev;
      return { ...prev, [r]: next };
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="discard-title"
    >
      <div className="w-full max-w-md rounded-xl bg-[#0b182c] border border-rose-500/60 shadow-2xl p-6">
        <div className="flex items-center gap-2.5 text-rose-400 mb-2">
          <ShieldAlert size={22} />
          <h2 id="discard-title" className="font-display text-xl font-bold text-white">
            Ataque DDoS — Descartar cartas
          </h2>
        </div>
        <p className="text-sm text-slate-300 mb-4">
          <strong className="text-white">{player.name}</strong> tiene{' '}
          <span className="font-mono-num text-rose-300">{total}</span> cartas. Debe descartar exactamente{' '}
          <span className="font-mono-num font-bold text-white">{required}</span> ({chosen}/{required}).
        </p>

        <div className="space-y-2 mb-5">
          {RESOURCE_TYPES.map((r) => {
            const avail = player.resources[r];
            if (avail === 0) return null;
            return (
              <div
                key={r}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#06101f] border border-slate-800"
              >
                <div className="flex items-center gap-2.5">
                  <ResourceIcon type={r} size={18} />
                  <span className="text-sm font-medium text-slate-200">{RESOURCE_META[r].label}</span>
                  <span className="text-xs font-mono-num text-slate-400">(tienes {avail})</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjust(r, -1)}
                    disabled={selected[r] === 0}
                    className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-white font-bold"
                    aria-label={`Quitar ${RESOURCE_META[r].label} del descarte`}
                  >
                    −
                  </button>
                  <span className="w-5 text-center font-mono-num font-bold text-rose-300">
                    {selected[r]}
                  </span>
                  <button
                    type="button"
                    onClick={() => adjust(r, 1)}
                    disabled={selected[r] >= avail || chosen >= required}
                    className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-white font-bold"
                    aria-label={`Añadir ${RESOURCE_META[r].label} al descarte`}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={chosen !== required}
          onClick={() => onConfirm(selected)}
          className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-semibold text-sm transition-colors"
        >
          Confirmar descarte ({chosen}/{required})
        </button>
      </div>
    </div>
  );
};

/* ---------------- STEAL TARGET MODAL ---------------- */

interface StealModalProps {
  state: GameState;
  onSelectTarget: (targetId: number) => void;
}

export const StealModal: React.FC<StealModalProps> = ({ state, onSelectTarget }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="steal-title"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#0b182c] border border-rose-500/60 shadow-2xl p-6">
        <h2 id="steal-title" className="font-display text-xl font-bold text-white mb-2">
          Elegir víctima del Bot DDoS
        </h2>
        <p className="text-sm text-slate-300 mb-4">
          Roba 1 carta de recurso aleatoria a un rival adyacente al hexágono bloqueado.
        </p>
        <div className="space-y-2">
          {state.stealCandidates.map((id) => {
            const p = state.players[id];
            const c = PLAYER_COLOR_META[p.color];
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTarget(id)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-lg bg-[#06101f] hover:bg-slate-800 border border-slate-700 transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold text-white">
                  <span
                    className="w-3.5 h-3.5 rounded-sm border"
                    style={{ backgroundColor: c.fill, borderColor: c.stroke }}
                  />
                  {p.name}
                </span>
                <span className="text-xs font-mono-num text-slate-300">
                  {totalCards(p.resources)} cartas
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ---------------- TRADE MODAL (BANK + PLAYERS) ---------------- */

interface TradeModalProps {
  state: GameState;
  onClose: () => void;
  onBankTrade: (giveRes: ResourceType, receiveRes: ResourceType) => void;
  onPlayerTrade: (offer: TradeOffer, acceptorId: number) => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({
  state,
  onClose,
  onBankTrade,
  onPlayerTrade,
}) => {
  const active = state.players[state.currentPlayerIndex];
  const [tab, setTab] = useState<'bank' | 'players'>('bank');
  const [bankGive, setBankGive] = useState<ResourceType>('fibra');
  const [bankReceive, setBankReceive] = useState<ResourceType>('cripto');

  const [offerGive, setOfferGive] = useState<ResourceHand>(EMPTY_HAND());
  const [offerWant, setOfferWant] = useState<ResourceHand>(EMPTY_HAND());
  const [botResponses, setBotResponses] = useState<Record<number, 'accept' | 'reject' | 'none'> | null>(null);

  const bankRate = getBankTradeRate(state, active.id, bankGive);
  const canBankTrade = bankGive !== bankReceive && active.resources[bankGive] >= bankRate;

  const opponents = state.players.filter((p) => p.id !== active.id);
  const hasOfferContent = totalCards(offerGive) > 0 && totalCards(offerWant) > 0;
  const canSendOffer = hasOfferContent && canAfford(active.resources, offerGive);

  const adjustGive = (r: ResourceType, delta: number) => {
    setBotResponses(null);
    setOfferGive((prev) => {
      const next = prev[r] + delta;
      if (next < 0 || next > active.resources[r]) return prev;
      return { ...prev, [r]: next };
    });
  };

  const adjustWant = (r: ResourceType, delta: number) => {
    setBotResponses(null);
    setOfferWant((prev) => {
      const next = prev[r] + delta;
      if (next < 0 || next > 4) return prev;
      return { ...prev, [r]: next };
    });
  };

  const proposeToPlayers = () => {
    if (!canSendOffer) return;
    const offer: TradeOffer = {
      fromPlayerId: active.id,
      give: offerGive,
      want: offerWant,
    };
    const nextResp: Record<number, 'accept' | 'reject' | 'none'> = {};
    opponents.forEach((op) => {
      if (op.isBot) {
        nextResp[op.id] = evaluateBotTradeOffer(state, op.id, offer) ? 'accept' : 'reject';
      } else {
        // Local hotseat human rival can accept if they can afford it
        nextResp[op.id] = canAfford(op.resources, offerWant) ? 'accept' : 'reject';
      }
    });
    setBotResponses(nextResp);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trade-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#0b182c] border border-slate-700 shadow-2xl p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight size={20} className="text-cyan-400" />
            <h2 id="trade-title" className="font-display text-xl font-bold text-white">
              Comercio Cloud
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Cerrar comercio"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-lg bg-[#06101f] border border-slate-800 mb-5">
          <button
            type="button"
            onClick={() => setTab('bank')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
              tab === 'bank' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Banca / Puertos (4:1 · 3:1 · 2:1)
          </button>
          <button
            type="button"
            onClick={() => setTab('players')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
              tab === 'players' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Entre jugadores
          </button>
        </div>

        {tab === 'bank' ? (
          <div className="space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-400 mb-2">
                Entregas (tu mejor tarifa actual)
              </div>
              <div className="grid grid-cols-5 gap-2">
                {RESOURCE_TYPES.map((r) => {
                  const rate = getBankTradeRate(state, active.id, r);
                  const selected = bankGive === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setBankGive(r)}
                      className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-colors ${
                        selected
                          ? 'bg-cyan-950 border-cyan-400 text-white'
                          : 'bg-[#06101f] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <ResourceIcon type={r} size={18} />
                      <span className="font-mono-num font-bold">{rate}:1</span>
                      <span className="text-[11px] text-slate-400 font-mono-num">
                        x{active.resources[r]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-400 mb-2">Recibes (1 unidad)</div>
              <div className="grid grid-cols-5 gap-2">
                {RESOURCE_TYPES.map((r) => {
                  const selected = bankReceive === r;
                  const disabled = r === bankGive;
                  return (
                    <button
                      key={r}
                      type="button"
                      disabled={disabled}
                      onClick={() => setBankReceive(r)}
                      className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-colors disabled:opacity-30 ${
                        selected
                          ? 'bg-emerald-950 border-emerald-400 text-white'
                          : 'bg-[#06101f] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <ResourceIcon type={r} size={18} />
                      <span className="text-[11px]">{RESOURCE_META[r].short}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              disabled={!canBankTrade}
              onClick={() => {
                onBankTrade(bankGive, bankReceive);
              }}
              className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold text-sm transition-colors"
            >
              Cambiar {bankRate} {RESOURCE_META[bankGive].short} por 1{' '}
              {RESOURCE_META[bankReceive].short}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-[#06101f] border border-slate-800">
                <div className="text-xs font-semibold text-amber-300 mb-2">Ofreces</div>
                <div className="space-y-1.5">
                  {RESOURCE_TYPES.map((r) => (
                    <div key={r} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-slate-200">
                        <ResourceIcon type={r} size={15} />
                        {RESOURCE_META[r].short}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustGive(r, -1)}
                          disabled={offerGive[r] === 0}
                          className="w-6 h-6 rounded bg-slate-800 text-white disabled:opacity-30"
                        >
                          −
                        </button>
                        <span className="w-4 text-center font-mono-num">{offerGive[r]}</span>
                        <button
                          type="button"
                          onClick={() => adjustGive(r, 1)}
                          disabled={offerGive[r] >= active.resources[r]}
                          className="w-6 h-6 rounded bg-slate-800 text-white disabled:opacity-30"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#06101f] border border-slate-800">
                <div className="text-xs font-semibold text-emerald-300 mb-2">Pides</div>
                <div className="space-y-1.5">
                  {RESOURCE_TYPES.map((r) => (
                    <div key={r} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-slate-200">
                        <ResourceIcon type={r} size={15} />
                        {RESOURCE_META[r].short}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustWant(r, -1)}
                          disabled={offerWant[r] === 0}
                          className="w-6 h-6 rounded bg-slate-800 text-white disabled:opacity-30"
                        >
                          −
                        </button>
                        <span className="w-4 text-center font-mono-num">{offerWant[r]}</span>
                        <button
                          type="button"
                          onClick={() => adjustWant(r, 1)}
                          disabled={offerWant[r] >= 4}
                          className="w-6 h-6 rounded bg-slate-800 text-white disabled:opacity-30"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={!canSendOffer}
              onClick={proposeToPlayers}
              className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-bold text-sm transition-colors"
            >
              Enviar oferta a los rivales
            </button>

            {botResponses && (
              <div className="space-y-2 pt-1">
                {opponents.map((op) => {
                  const status = botResponses[op.id];
                  const c = PLAYER_COLOR_META[op.color];
                  return (
                    <div
                      key={op.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#06101f] border border-slate-800"
                    >
                      <span className="flex items-center gap-2 text-sm text-white">
                        <span
                          className="w-3 h-3 rounded-sm"
                          style={{ backgroundColor: c.fill }}
                        />
                        {op.name}
                        <span className="text-xs text-slate-400">
                          ({op.isBot ? 'CPU' : 'Humano'})
                        </span>
                      </span>
                      {status === 'accept' ? (
                        <button
                          type="button"
                          onClick={() => {
                            onPlayerTrade(
                              { fromPlayerId: active.id, give: offerGive, want: offerWant },
                              op.id
                            );
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                        >
                          <Check size={13} />
                          Aceptar trato
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-rose-400">Rechaza</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- DEV CARD RESOURCE PICKER MODAL ---------------- */

interface DevPickerModalProps {
  mode: 'overclock' | 'monopolio';
  onCancel: () => void;
  onConfirmOverclock: (r1: ResourceType, r2: ResourceType) => void;
  onConfirmMonopoly: (res: ResourceType) => void;
}

export const DevPickerModal: React.FC<DevPickerModalProps> = ({
  mode,
  onCancel,
  onConfirmOverclock,
  onConfirmMonopoly,
}) => {
  const [r1, setR1] = useState<ResourceType>('energia');
  const [r2, setR2] = useState<ResourceType>('cripto');
  const [monoRes, setMonoRes] = useState<ResourceType>('cripto');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/80"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl bg-[#0b182c] border border-cyan-500/60 shadow-2xl p-6">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-display text-xl font-bold text-white">
            {DEV_CARD_META[mode].label}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded text-slate-400 hover:text-white"
            aria-label="Cancelar"
          >
            <X size={18} />
          </button>
        </div>
        <p className="text-sm text-slate-300 mb-4">{DEV_CARD_META[mode].description}</p>

        {mode === 'overclock' ? (
          <div className="space-y-4">
            <div>
              <div className="text-xs text-slate-400 mb-1.5">Recurso 1</div>
              <div className="grid grid-cols-5 gap-1.5">
                {RESOURCE_TYPES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setR1(r)}
                    className={`flex flex-col items-center gap-1 p-2 rounded border text-xs ${
                      r1 === r
                        ? 'bg-cyan-950 border-cyan-400 text-white'
                        : 'bg-[#06101f] border-slate-800 text-slate-300'
                    }`}
                  >
                    <ResourceIcon type={r} size={18} />
                    <span className="text-[11px]">{RESOURCE_META[r].short}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-400 mb-1.5">Recurso 2</div>
              <div className="grid grid-cols-5 gap-1.5">
                {RESOURCE_TYPES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setR2(r)}
                    className={`flex flex-col items-center gap-1 p-2 rounded border text-xs ${
                      r2 === r
                        ? 'bg-cyan-950 border-cyan-400 text-white'
                        : 'bg-[#06101f] border-slate-800 text-slate-300'
                    }`}
                  >
                    <ResourceIcon type={r} size={18} />
                    <span className="text-[11px]">{RESOURCE_META[r].short}</span>
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onConfirmOverclock(r1, r2)}
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
            >
              Tomar recursos
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-5 gap-1.5">
              {RESOURCE_TYPES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setMonoRes(r)}
                  className={`flex flex-col items-center gap-1 p-2 rounded border text-xs ${
                    monoRes === r
                      ? 'bg-purple-950 border-purple-400 text-white'
                      : 'bg-[#06101f] border-slate-800 text-slate-300'
                  }`}
                >
                  <ResourceIcon type={r} size={18} />
                  <span className="text-[11px]">{RESOURCE_META[r].short}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onConfirmMonopoly(monoRes)}
              className="w-full py-2.5 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-bold text-sm"
            >
              Activar Monopolio de {RESOURCE_META[monoRes].label}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- VICTORY MODAL ---------------- */

interface VictoryModalProps {
  state: GameState;
  onNewGame: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({ state, onNewGame }) => {
  const [tab, setTab] = useState<'ranking' | 'analytics'>('ranking');
  const winnerId = state.winnerId ?? state.currentPlayerIndex;
  const winner = state.players[winnerId];
  const winnerColor = PLAYER_COLOR_META[winner.color];

  const rankings = state.players
    .map((p) => ({
      player: p,
      vp: calculateVictoryPoints(state, p.id),
    }))
    .sort((a, b) => b.vp.totalVP - a.vp.totalVP);

  const hist = state.stats.diceHistogram ?? {};
  const maxActual = Math.max(1, ...Array.from({ length: 11 }, (_, i) => hist[i + 2] ?? 0));
  const totalRolls = Math.max(1, state.stats.rollsCount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/82"
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#0b182c] border border-amber-400/70 shadow-2xl p-6 text-center max-h-[92vh] overflow-y-auto">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/20 border border-amber-400 text-amber-300 mb-2">
          <Trophy size={24} />
        </div>
        <h2 id="victory-title" className="font-display text-2xl font-extrabold text-white">
          ¡{winner.name} domina la Nube!
        </h2>
        <div className="inline-flex items-center gap-2 text-xs text-slate-300 mt-1 mb-4">
          <span
            className="w-3 h-3 rounded-sm border"
            style={{ backgroundColor: winnerColor.fill, borderColor: winnerColor.stroke }}
          />
          <span>Turno {state.turnNumber}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">{state.stats.rollsCount} tiradas</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">{state.stats.ddosCount} DDoS</span>
        </div>

        <div className="flex gap-1 p-1 rounded-lg bg-[#06101f] border border-slate-800 mb-4">
          <button
            type="button"
            onClick={() => setTab('ranking')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              tab === 'ranking' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Clasificación
          </button>
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              tab === 'analytics' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Analítica y aprendizaje
          </button>
        </div>

        {tab === 'ranking' ? (
          <div className="space-y-2 text-left mb-5">
            {rankings.map(({ player, vp }, rank) => {
              const c = PLAYER_COLOR_META[player.color];
              return (
                <div
                  key={player.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#06101f] border border-slate-800"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-num text-xs text-slate-400 w-4">{rank + 1}.</span>
                    <span
                      className="w-3 h-3 rounded-sm border"
                      style={{ backgroundColor: c.fill, borderColor: c.stroke }}
                    />
                    <span className="text-sm font-semibold text-white">{player.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>
                      {vp.nodes}N · {vp.clusters}C
                      {vp.isoVP > 0 ? ` · ${vp.isoVP} ISO` : ''}
                    </span>
                    <span className="font-mono-num font-bold text-amber-300 text-sm">
                      {vp.totalVP} PV
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-left space-y-4 mb-5">
            {/* Real vs Theoretical 2d6 histogram */}
            <div className="p-3 rounded-lg bg-[#06101f] border border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                <span className="font-semibold">Distribución de dados (real vs. teórica)</span>
                <span className="text-[11px] text-slate-400">barra = real · marca = curva</span>
              </div>
              <div className="grid grid-cols-11 gap-1 items-end h-24 pt-2">
                {Array.from({ length: 11 }, (_, idx) => {
                  const num = idx + 2;
                  const count = hist[num] ?? 0;
                  const actualH = Math.round((count / maxActual) * 100);
                  const expectedCount = (DICE_THEORETICAL_COUNT[num] / 36) * totalRolls;
                  const expectedH = Math.min(100, Math.round((expectedCount / maxActual) * 100));
                  return (
                    <div key={num} className="flex flex-col items-center h-full justify-end">
                      <div className="relative w-full flex-1 flex items-end justify-center">
                        <div
                          className={`w-full rounded-t ${num === 7 ? 'bg-rose-500/80' : 'bg-cyan-500/80'}`}
                          style={{ height: `${actualH}%` }}
                          title={`${num}: ${count} veces`}
                        />
                        <div
                          className="absolute left-0 right-0 h-0.5 bg-amber-300"
                          style={{ bottom: `${expectedH}%` }}
                          title={`Teórico: ${expectedCount.toFixed(1)}`}
                        />
                      </div>
                      <span className="text-[10px] font-mono-num text-slate-400 mt-1">{num}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#06101f] border border-slate-800">
                <div className="text-slate-400">Comercios con puerto</div>
                <div className="font-mono-num text-base font-bold text-white mt-0.5">
                  {state.stats.portTradesCount ?? 0} / {state.stats.tradesCount}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#06101f] border border-slate-800">
                <div className="text-slate-400">Bloqueos Bot DDoS</div>
                <div className="font-mono-num text-base font-bold text-rose-300 mt-0.5">
                  {state.stats.robberBlocksCount ?? 0}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#06101f] border border-slate-800">
                <div className="text-slate-400">Retos Academia</div>
                <div className="font-mono-num text-base font-bold text-emerald-300 mt-0.5">
                  {state.stats.quizCorrect ?? 0} / {state.stats.quizTotal ?? 0}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#06101f] border border-slate-800">
                <div className="text-slate-400">Conceptos descubiertos</div>
                <div className="font-mono-num text-base font-bold text-cyan-300 mt-0.5">
                  {state.unlockedConcepts?.length ?? 0} / 18
                </div>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          data-start="true"
          onClick={onNewGame}
          className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm transition-colors"
        >
          Nueva partida
        </button>
      </div>
    </div>
  );
};
