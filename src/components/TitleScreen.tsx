import React from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { LEVELS, TARGETS } from '../game/data';
import type { GameConfig, Level } from '../game/types';
import { TeamBadge } from './icons';

/** La portada guarda siempre cuatro puestos; solo juegan los primeros `count` */
export interface Setup extends GameConfig {
  count: number;
}

export const DEFAULT_SETUP: Setup = {
  count: 3,
  level: 'senior',
  target: 13,
  events: true,
  quiz: true,
  players: [
    { name: 'Tu empresa', cpu: false },
    { name: 'Nexo', cpu: true },
    { name: 'Faro', cpu: true },
    { name: 'Vértice', cpu: true },
  ],
};

interface TitleScreenProps {
  setup: Setup;
  saved: string | null;
  onChange: (s: Setup) => void;
  onStart: () => void;
  onContinue: () => void;
}

const box = (on: boolean) => `rounded-lg border cursor-pointer flex items-center justify-center gap-2 py-2.5 text-sm ${on ? 'bg-cyan-950/60 border-cyan-400' : 'bg-[#0a1424] border-slate-700 hover:border-slate-500'}`;

function Choice<T extends string | number>({ legend, name, value, options, onPick }: { legend: string; name: string; value: T; options: { value: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold mb-2">{legend}</legend>
      <div className="grid grid-cols-3 gap-2">
        {options.map((o) => (
          <label key={o.value} className={box(value === o.value)}>
            <input type="radio" name={name} checked={value === o.value} onChange={() => onPick(o.value)} className="accent-cyan-400" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ setup, saved, onChange, onStart, onContinue }) => {
  const set = (patch: Partial<Setup>) => onChange({ ...setup, ...patch });
  const setPlayer = (i: number, patch: Partial<Setup['players'][number]>) => set({ players: setup.players.map((p, j) => (j === i ? { ...p, ...patch } : p)) });

  return (
    <div className="min-h-screen flex flex-col">
      <main className="w-full max-w-3xl mx-auto px-4 py-6 flex-1">
        <header className="flex items-center gap-4">
          <img src="./logo.png" alt="Logo de Un Fantasma en el Sistema" className="w-20 h-20" />
          <div>
            <h1 className="font-display text-5xl sm:text-6xl font-bold leading-none">GhostMalla</h1>
            <p className="text-slate-200 mt-1.5">Construye la red de tu empresa, consigue clientes y prepárala para lo que va a fallar.</p>
          </div>
        </header>

        {saved && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-cyan-950/50 border border-cyan-500/50 px-4 py-3">
            <p className="text-sm">{saved}</p>
            <button type="button" onClick={onContinue} className="px-5 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-sm font-bold inline-flex items-center gap-2">
              <RotateCcw className="w-4 h-4" /> Continuar partida
            </button>
          </div>
        )}

        <div className="mt-6 space-y-6">
          <div className="grid sm:grid-cols-2 gap-5">
            <Choice legend="Empresas" name="count" value={setup.count} options={[2, 3, 4].map((n) => ({ value: n, label: String(n) }))} onPick={(count) => set({ count })} />
            <Choice legend="Duración" name="target" value={setup.target} options={TARGETS.map((t) => ({ value: t.value, label: `${t.label} (${t.value})` }))} onPick={(target) => set({ target })} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {setup.players.slice(0, setup.count).map((p, i) => (
              <div key={i} data-testid="seat" className="rounded-lg border border-slate-700 bg-[#0a1424] p-3 flex items-center gap-2">
                <TeamBadge p={i} size={28} />
                <input value={p.name} maxLength={16} aria-label={`Nombre ${i + 1}`} onChange={(e) => setPlayer(i, { name: e.target.value })} className="flex-1 min-w-0 rounded-md border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-sm" />
                <label className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                  <input type="checkbox" checked={p.cpu} aria-label={`CPU ${i + 1}`} onChange={(e) => setPlayer(i, { cpu: e.target.checked })} className="w-4 h-4 accent-cyan-400" /> CPU
                </label>
              </div>
            ))}
          </div>
          <Choice legend="Nivel de la CPU" name="level" value={setup.level} options={(Object.keys(LEVELS) as Level[]).map((l) => ({ value: l, label: LEVELS[l] }))} onPick={(level) => set({ level })} />
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" checked={setup.quiz} onChange={(e) => set({ quiz: e.target.checked })} className="w-4 h-4 mt-0.5 accent-cyan-400" />
              <span>
                <strong className="block">Preguntas de repaso</strong>
                Al comprar seguridad o firmar un contrato. Acertar da un recurso.
              </span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input type="checkbox" checked={setup.events} onChange={(e) => set({ events: e.target.checked })} className="w-4 h-4 mt-0.5 accent-cyan-400" />
              <span>
                <strong className="block">Noticias</strong>
                Cada tres rondas, un suceso del sector reparte recursos.
              </span>
            </label>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          {saved && <p className="text-sm text-amber-300 mr-auto">Al empezar se borrará la partida guardada.</p>}
          <button type="button" onClick={onStart} className={`px-7 py-3 rounded-lg font-bold inline-flex items-center gap-2 ${saved ? 'bg-slate-800 hover:bg-slate-700 border border-slate-600' : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'}`}>
            <Play className="w-4 h-4" /> Nueva partida
          </button>
        </div>
      </main>
      <footer className="text-center text-sm text-slate-300 pb-5 px-4">
        Proyecto de{' '}
        <a className="underline hover:text-white" href="https://www.unfantasmaenelsistema.com/" target="_blank" rel="noopener">
          Un Fantasma en el Sistema
        </a>
        {' · '}
        <a className="underline hover:text-white" href="https://github.com/unfantasmaenelsistema/GhostMalla" target="_blank" rel="noopener">
          Código abierto
        </a>
      </footer>
    </div>
  );
};
