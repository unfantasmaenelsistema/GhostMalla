import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  CloudLightning,
  GraduationCap,
  X,
} from 'lucide-react';
import { CONCEPTS, CloudEventDef, QuizQuestion } from '../game/education';
import {
  ConceptId,
  GameState,
  PLAYER_COLOR_META,
  RESOURCE_META,
  RESOURCE_TYPES,
  ResourceType,
  TradeOffer,
} from '../game/types';
import { ResourceIcon } from './Icons';

/* ---------------- GLOSSARY MODAL ---------------- */

interface GlossaryModalProps {
  unlocked: ConceptId[];
  onClose: () => void;
}

export const GlossaryModal: React.FC<GlossaryModalProps> = ({ unlocked, onClose }) => {
  const [filter, setFilter] = useState<'all' | 'Ciberseguridad' | 'Infraestructura' | 'Arquitectura'>('all');
  const unlockedSet = new Set(unlocked);
  const allEntries = Object.values(CONCEPTS);
  const visible = filter === 'all' ? allEntries : allEntries.filter((e) => e.category === filter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/82"
      role="dialog"
      aria-modal="true"
      aria-labelledby="glossary-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-[#0b182c] border border-slate-700 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <BookOpen size={20} className="text-cyan-400" />
            <div>
              <h2 id="glossary-title" className="font-display text-lg font-bold text-white">
                Glosario Cloud & Ciberseguridad
              </h2>
              <p className="text-xs text-slate-400 font-mono-num">
                {unlocked.length} / {allEntries.length} conceptos descubiertos en partida
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Cerrar glosario"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-slate-800 flex flex-wrap gap-1.5">
          {(['all', 'Ciberseguridad', 'Infraestructura', 'Arquitectura'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                filter === cat
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-[#06101f] text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {cat === 'all' ? 'Todos' : cat}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 grid sm:grid-cols-2 gap-3">
          {visible.map((entry) => {
            const isUnlocked = unlockedSet.has(entry.id);
            return (
              <div
                key={entry.id}
                className={`p-3.5 rounded-lg border ${
                  isUnlocked
                    ? 'bg-[#06101f] border-cyan-500/40'
                    : 'bg-[#06101f]/55 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h3 className="text-sm font-bold text-white">{entry.title}</h3>
                  <span className="text-[11px] text-slate-400 shrink-0">{entry.category}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{entry.summary}</p>
                <p className="text-[11px] text-cyan-300/90 mt-2">
                  Consejo: {entry.tip}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ---------------- ACADEMY QUIZ MODAL ---------------- */

interface QuizModalProps {
  question: QuizQuestion;
  contextLabel: string;
  onComplete: (correct: boolean, bonusResource?: ResourceType) => void;
  onSkip: () => void;
}

export const QuizModal: React.FC<QuizModalProps> = ({
  question,
  contextLabel,
  onComplete,
  onSkip,
}) => {
  const [selected, setSelected] = useState<number | null>(null);
  const [bonusRes, setBonusRes] = useState<ResourceType>('energia');

  const answered = selected !== null;
  const isCorrect = selected === question.correctIndex;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/82"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#0b182c] border border-cyan-500/60 shadow-2xl p-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-cyan-300">
            <GraduationCap size={21} />
            <h2 id="quiz-title" className="font-display text-lg font-bold text-white">
              Reto Academia
            </h2>
          </div>
          <span className="text-xs text-slate-400">{contextLabel}</span>
        </div>

        <p className="text-sm font-medium text-slate-100 leading-relaxed mb-4">
          {question.question}
        </p>

        <div className="space-y-2 mb-4">
          {question.options.map((opt, idx) => {
            const picked = selected === idx;
            const correctOpt = idx === question.correctIndex;
            let cls =
              'bg-[#06101f] border-slate-700 text-slate-200 hover:border-cyan-400';
            if (answered) {
              if (correctOpt) {
                cls = 'bg-emerald-950/80 border-emerald-400 text-emerald-100';
              } else if (picked) {
                cls = 'bg-rose-950/80 border-rose-400 text-rose-100';
              } else {
                cls = 'bg-[#06101f]/50 border-slate-800 text-slate-500';
              }
            }
            return (
              <button
                key={idx}
                type="button"
                disabled={answered}
                onClick={() => setSelected(idx)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors ${cls}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="p-3 rounded-lg bg-[#06101f] border border-slate-800 mb-4">
            <div
              className={`text-xs font-bold mb-1 ${
                isCorrect ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {isCorrect ? '¡Correcto! +1 recurso de bonificación' : 'Respuesta incorrecta'}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{question.explanation}</p>

            {isCorrect && (
              <div className="mt-3">
                <div className="text-[11px] text-slate-400 mb-1.5">Elige tu recompensa:</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {RESOURCE_TYPES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setBonusRes(r)}
                      className={`flex flex-col items-center gap-0.5 py-1.5 rounded border text-[11px] ${
                        bonusRes === r
                          ? 'bg-emerald-950 border-emerald-400 text-white'
                          : 'bg-[#0b182c] border-slate-800 text-slate-300'
                      }`}
                    >
                      <ResourceIcon type={r} size={16} />
                      <span>{RESOURCE_META[r].short}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-2.5">
          {!answered ? (
            <button
              type="button"
              onClick={onSkip}
              className="flex-1 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
            >
              Saltar reto
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onComplete(isCorrect, isCorrect ? bonusRes : undefined)}
              className="flex-1 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm"
            >
              {isCorrect ? `Reclamar +1 ${RESOURCE_META[bonusRes].short}` : 'Continuar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------------- CLOUD EVENT MODAL ---------------- */

interface CloudEventModalProps {
  event: CloudEventDef;
  onContinue: () => void;
}

export const CloudEventModal: React.FC<CloudEventModalProps> = ({ event, onContinue }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/80"
    role="dialog"
    aria-modal="true"
    aria-labelledby="cloud-event-title"
  >
    <div className="w-full max-w-md rounded-xl bg-[#0b182c] border border-amber-400/70 shadow-2xl p-6">
      <div className="flex items-center gap-2 text-amber-300 mb-2">
        <CloudLightning size={22} />
        <h2 id="cloud-event-title" className="font-display text-xl font-bold text-white">
          {event.title}
        </h2>
      </div>
      <p className="text-sm text-slate-200 leading-relaxed mb-3">{event.description}</p>
      <div className="text-xs font-semibold text-amber-300 mb-3">
        Efecto: {event.effectLabel}
      </div>
      <div className="p-3 rounded-lg bg-[#06101f] border border-slate-800 text-xs text-slate-300 mb-5">
        <strong className="text-cyan-300">Lección Cloud:</strong> {event.lesson}
      </div>
      <button
        type="button"
        onClick={onContinue}
        className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm"
      >
        Entendido
      </button>
    </div>
  </div>
);

/* ---------------- BOT-INITIATED TRADE OFFER MODAL ---------------- */

interface BotTradeOfferModalProps {
  state: GameState;
  offer: TradeOffer;
  onAccept: () => void;
  onReject: () => void;
}

export const BotTradeOfferModal: React.FC<BotTradeOfferModalProps> = ({
  state,
  offer,
  onAccept,
  onReject,
}) => {
  const bot = state.players[offer.fromPlayerId];
  const botColor = PLAYER_COLOR_META[bot.color];
  const giveList = RESOURCE_TYPES.filter((r) => offer.give[r] > 0);
  const wantList = RESOURCE_TYPES.filter((r) => offer.want[r] > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#06101f]/78"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bot-trade-title"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#0b182c] border border-cyan-500/60 shadow-2xl p-6">
        <div className="flex items-center gap-2 text-cyan-300 mb-2">
          <ArrowLeftRight size={20} />
          <h2 id="bot-trade-title" className="font-display text-lg font-bold text-white">
            Oferta de intercambio
          </h2>
        </div>
        <p className="text-sm text-slate-300 mb-4 flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-sm border shrink-0"
            style={{ backgroundColor: botColor.fill, borderColor: botColor.stroke }}
          />
          <strong className="text-white">{bot.name}</strong> te propone un trato:
        </p>

        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="p-3 rounded-lg bg-[#06101f] border border-emerald-700/60 text-center">
            <div className="text-xs text-emerald-300 font-semibold mb-1.5">Recibes</div>
            <div className="flex flex-wrap justify-center gap-2">
              {giveList.map((r) => (
                <span key={r} className="inline-flex items-center gap-1 font-mono-num text-sm font-bold text-white">
                  {offer.give[r]}
                  <ResourceIcon type={r} size={18} />
                </span>
              ))}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#06101f] border border-amber-700/60 text-center">
            <div className="text-xs text-amber-300 font-semibold mb-1.5">Entregas</div>
            <div className="flex flex-wrap justify-center gap-2">
              {wantList.map((r) => (
                <span key={r} className="inline-flex items-center gap-1 font-mono-num text-sm font-bold text-white">
                  {offer.want[r]}
                  <ResourceIcon type={r} size={18} />
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onReject}
            className="flex-1 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
          >
            Rechazar
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            <Check size={14} />
            Aceptar trato
          </button>
        </div>
      </div>
    </div>
  );
};
