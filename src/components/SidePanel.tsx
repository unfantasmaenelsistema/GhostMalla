import React from 'react';
import { ArrowLeftRight, Check, Dices, Lightbulb, SkipForward, Undo2 } from 'lucide-react';
import { CONTRACTS, COST, INCIDENT_BY_DIE, INCIDENTS, MEASURE_IDS, MEASURES, SHIELD_NAME } from '../game/data';
import { canPay, cpdSpots, downSites, linkSpots, protectedBy, siteSpots, total, yieldOf } from '../game/engine';
import type { Action, GameState, Shield } from '../game/types';
import { CostList } from './icons';
import type { Mode } from './NetMap';

interface SidePanelProps {
  game: GameState;
  human: boolean;
  mode: Mode | null;
  advice: string | null;
  canUndo: boolean;
  onMode: (m: Mode | null) => void;
  onAct: (a: Action) => void;
  onTrade: () => void;
  onAdvice: () => void;
  onUndo: () => void;
}

const Die: React.FC<{ n: number }> = ({ n }) => {
  const dots: Record<number, [number, number][]> = { 1: [[12, 12]], 2: [[7, 7], [17, 17]], 3: [[7, 7], [12, 12], [17, 17]], 4: [[7, 7], [17, 7], [7, 17], [17, 17]], 5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]], 6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]] };
  return (
    <svg viewBox="0 0 24 24" width={38} height={38} role="img" aria-label={`Dado: ${n}`}>
      <rect x={1.5} y={1.5} width={21} height={21} rx={4} fill="#f1f5f9" />
      {dots[n].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r={2.1} fill="#0f172a" />
      ))}
    </svg>
  );
};

const card = 'rounded-lg border border-slate-700 bg-[#0c1626] text-left hover:border-cyan-400 disabled:hover:border-slate-700 disabled:cursor-not-allowed';
const h2 = 'text-sm font-semibold mb-2';
/** Incidente que frena cada protección, para enseñarlo junto a ella */
const stops = (shield: Shield) => INCIDENT_BY_DIE.findIndex((i) => INCIDENTS[i].shield === shield);

export const SidePanel: React.FC<SidePanelProps> = ({ game, human, mode, advice, canUndo, onMode, onAct, onTrade, onAdvice, onUndo }) => {
  const p = game.current;
  const me = game.players[p];
  const main = human && game.phase === 'main';
  const down = downSites(game, p);
  const builds: { mode: Mode; name: string; hint: string; cost: (typeof COST)['link']; spots: number }[] = [
    { mode: 'link', name: 'Enlace', hint: 'Extiende la red', cost: COST.link, spots: linkSpots(game).length },
    { mode: 'site', name: 'Nodo', hint: '1 punto', cost: COST.site, spots: siteSpots(game).length },
    { mode: 'cpd', name: 'CPD', hint: 'De nodo a 2 puntos', cost: COST.cpd, spots: cpdSpots(game).length },
  ];
  if (down.length) builds.push({ mode: 'repair', name: 'Reparar', hint: `${down.length} sin producir`, cost: COST.repair, spots: down.length });

  return (
    <aside className="lg:overflow-y-auto thin-scroll border-t lg:border-t-0 lg:border-l border-slate-800 bg-[#0a1322] p-3 space-y-4">
      <section>
        <div className="flex items-center gap-3 min-h-[44px]">
          {game.dice && (
            <span className="inline-flex gap-1.5">
              <Die n={game.dice[0]} />
              <Die n={game.dice[1]} />
            </span>
          )}
          {human && game.phase === 'roll' && (
            <button type="button" onClick={() => onAct({ type: 'roll' })} className="flex-1 py-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold inline-flex items-center justify-center gap-2">
              <Dices className="w-5 h-5" /> Tirar dados
            </button>
          )}
          {main && (
            <button type="button" onClick={() => onAct({ type: 'end' })} className="flex-1 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 font-bold inline-flex items-center justify-center gap-2">
              <SkipForward className="w-4 h-4" /> Terminar turno
            </button>
          )}
        </div>
        {human && game.phase === 'pick' && (
          <div className="mt-2">
            <h2 className={h2}>¿Qué número se activa para todos?</h2>
            <div className="grid grid-cols-2 gap-2">
              {game.dice!.map((num) => (
                <button key={num} type="button" aria-label={`Activar el ${num}`} onClick={() => onAct({ type: 'pick', num })} className={`${card} p-2.5 !border-cyan-500`}>
                  <strong className="font-display text-xl block">Activar el {num}</strong>
                  <span className="text-xs text-slate-200 block">
                    {yieldOf(game, num)
                      .map((h, i) => `${game.players[i].name} +${total(h)}`)
                      .join(' · ')}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        {human && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" onClick={onAdvice} className="h-9 px-3 rounded-md border border-slate-700 hover:bg-slate-800 text-sm inline-flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4" /> Consejo
            </button>
            {main && (
              <button type="button" onClick={onTrade} className="h-9 px-3 rounded-md border border-slate-700 hover:bg-slate-800 text-sm inline-flex items-center gap-1.5">
                <ArrowLeftRight className="w-4 h-4" /> Comerciar
              </button>
            )}
            {canUndo && (
              <button type="button" onClick={onUndo} className="h-9 px-3 rounded-md border border-slate-700 hover:bg-slate-800 text-sm inline-flex items-center gap-1.5">
                <Undo2 className="w-4 h-4" /> Deshacer
              </button>
            )}
          </div>
        )}
        {advice && (
          <p role="status" className="mt-2 text-sm rounded-md bg-fuchsia-950/50 border border-fuchsia-400/50 px-3 py-2">
            {advice}
          </p>
        )}
      </section>

      <section>
        <h2 className={h2}>Construir</h2>
        <div className="grid grid-cols-2 gap-2">
          {builds.map((b) => (
            <button key={b.mode} type="button" aria-label={b.name} aria-pressed={mode === b.mode} disabled={!main || !b.spots || !canPay(me.hand, b.cost)} onClick={() => onMode(mode === b.mode ? null : b.mode)} className={`${card} p-2 disabled:opacity-55 ${mode === b.mode ? '!border-white !bg-slate-700' : ''}`}>
              <strong className="block">{b.name}</strong>
              <span className="block text-xs text-slate-300 mb-1">{main && !b.spots ? 'Sin sitio' : b.hint}</span>
              <CostList cost={b.cost} have={me.hand} />
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className={`${h2} flex items-center justify-between`}>
          Seguridad <CostList cost={COST.measure} have={me.hand} />
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {MEASURE_IDS.map((id) => {
            const has = me.measures.includes(id);
            const n = stops(id);
            return (
              <button key={id} type="button" aria-label={MEASURES[id].name} title={MEASURES[id].text} disabled={!main || has || !canPay(me.hand, COST.measure)} onClick={() => onAct({ type: 'measure', id })} className={`${card} p-2 ${has ? '!border-emerald-500' : 'disabled:opacity-55'}`}>
                <strong className="text-sm leading-tight flex items-center justify-between gap-1">
                  {MEASURES[id].name} {has && <Check className="w-4 h-4 shrink-0 text-emerald-300" />}
                </strong>
                <span className="block text-xs text-slate-300 mt-0.5">
                  Doble {n + 1}: {INCIDENTS[INCIDENT_BY_DIE[n]].name}
                </span>
              </button>
            );
          })}
          <div className={`rounded-lg border border-dashed p-2 ${protectedBy(game, p, 'anillo') ? 'border-emerald-500' : 'border-slate-600'}`}>
            <strong className="text-sm leading-tight flex items-center justify-between gap-1">Anillo {protectedBy(game, p, 'anillo') && <Check className="w-4 h-4 text-emerald-300" />}</strong>
            <span className="block text-xs text-slate-300 mt-0.5">Doble 4: Corte de fibra. Se cierra con enlaces: 2 puntos</span>
          </div>
        </div>
      </section>

      <section>
        <h2 className={h2}>Contratos disponibles</h2>
        <div className="space-y-2">
          {game.market.map((id) => {
            const c = CONTRACTS[id];
            const ok = protectedBy(game, p, c.needs);
            return (
              <button key={id} type="button" aria-label={`Firmar con ${c.name}`} disabled={!main || !ok || !canPay(me.hand, c.cost)} onClick={() => onAct({ type: 'contract', id })} className={`${card} p-2.5 w-full disabled:opacity-65`}>
                <span className="flex items-center justify-between gap-2">
                  <strong>{c.name}</strong>
                  <span className="text-amber-300 text-sm font-bold whitespace-nowrap">
                    {c.pv} {c.pv === 1 ? 'punto' : 'puntos'}
                  </span>
                </span>
                <span className="flex items-center justify-between gap-2 mt-0.5">
                  <span className={`text-xs ${ok ? 'text-emerald-300' : 'text-slate-200'}`}>Exige: {SHIELD_NAME[c.needs]}</span>
                  <CostList cost={c.cost} have={me.hand} />
                </span>
                <span className="block text-xs text-slate-300 mt-1">{c.why}</span>
              </button>
            );
          })}
          {!game.market.length && <p className="text-sm text-slate-300">Ya se han firmado todos.</p>}
        </div>
      </section>

      <section>
        <h2 className={h2}>Registro</h2>
        <ol className="text-xs text-slate-300 space-y-1 max-h-48 overflow-y-auto thin-scroll" tabIndex={0} aria-label="Registro de la partida">
          {game.log.map((l) => (
            <li key={l.id}>
              <span className="font-mono text-slate-400">R{l.round}</span> {l.text}
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
};
