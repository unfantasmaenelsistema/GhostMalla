import React, { useState } from 'react';
import { Trophy } from 'lucide-react';
import { COST, EVENTS, INCIDENT_BY_DIE, INCIDENTS, RES, RESOURCES, SHIELD_NAME } from '../game/data';
import { bankRate, canPay, hand, MAX_ROUNDS, ranking, score, total } from '../game/engine';
import type { Question } from '../game/quiz';
import type { Action, Cost, GameState, Hand, Notice, Resource } from '../game/types';
import { btnGhost, btnPrimary, Dialog } from './Dialog';
import { CostList, ResIcon, TeamBadge } from './icons';

const option = (on: boolean) => `rounded-lg border p-2 text-sm flex flex-col items-center gap-1 ${on ? 'border-cyan-400 bg-cyan-950/60' : 'border-slate-700 hover:border-slate-500'} disabled:opacity-40`;

const ResourcePicker: React.FC<{ label: string; value: Resource | null; onPick: (r: Resource) => void; off?: (r: Resource) => boolean; note?: (r: Resource) => string }> = ({ label, value, onPick, off, note }) => (
  <div role="group" aria-label={label}>
    <p className="text-sm font-semibold mb-1.5">{label}</p>
    <div className="grid grid-cols-5 gap-1.5">
      {RESOURCES.map((r) => (
        <button key={r} type="button" aria-label={RES[r].name} aria-pressed={value === r} disabled={off?.(r)} onClick={() => onPick(r)} className={option(value === r)}>
          <ResIcon res={r} size={20} />
          <span className="text-[11px] sm:text-xs">{RES[r].name}</span>
          {note && <span className="font-mono text-xs text-slate-300">{note(r)}</span>}
        </button>
      ))}
    </div>
  </div>
);

export const NoticeDialog: React.FC<{ notice: Notice; dice: [number, number] | null; onAck: () => void }> = ({ notice, dice, onAck }) => {
  const incident = notice.kind === 'incident' ? INCIDENTS[notice.id] : null;
  const info = notice.kind === 'incident' ? INCIDENTS[notice.id] : EVENTS[notice.id];
  return (
    <Dialog
      title={info.name}
      subtitle={incident ? `Doble ${dice?.[0]}: incidente para quien no tenga ${SHIELD_NAME[incident.shield]}` : 'Noticia'}
      footer={
        <button type="button" className={btnPrimary} onClick={onAck}>
          Continuar
        </button>
      }
    >
      <p>{incident ? incident.effect : EVENTS[notice.id as keyof typeof EVENTS].text}</p>
      <ul className="space-y-1.5 text-sm">
        {notice.lines.map((l) => (
          <li key={l} className={`rounded-md px-3 py-2 bg-slate-900 border-l-4 ${l.includes('a salvo') || !incident ? 'border-emerald-400' : 'border-rose-400'}`}>
            {l}
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-200 border-t border-slate-800 pt-3">{info.lesson}</p>
    </Dialog>
  );
};

export const QuizDialog: React.FC<{ q: Question & { shown: string[] }; name: string; onDone: (a: Action) => void }> = ({ q, name, onDone }) => {
  const [answer, setAnswer] = useState<string | null>(null);
  const [res, setRes] = useState<Resource | null>(null);
  const ok = answer === q.options[0];
  return (
    <Dialog
      title="Pregunta de repaso"
      subtitle={`${name}: si aciertas, eliges un recurso`}
      footer={
        <button type="button" className={btnPrimary} disabled={!answer || (ok && !res)} onClick={() => onDone({ type: 'quiz', id: q.id, ok, res: res ?? 'fibra' })}>
          {ok && !res ? 'Elige un recurso' : 'Continuar'}
        </button>
      }
    >
      <p className="font-semibold">{q.text}</p>
      <div className="space-y-2">
        {q.shown.map((o) => (
          <button key={o} type="button" data-testid="answer" disabled={answer !== null} onClick={() => setAnswer(o)} className={`w-full text-left rounded-lg border px-3.5 py-2.5 text-sm ${!answer ? 'border-slate-700 hover:border-cyan-400' : o === q.options[0] ? 'border-emerald-400 bg-emerald-950/60' : o === answer ? 'border-rose-400 bg-rose-950/60' : 'border-slate-800 text-slate-300'}`}>
            {o}
          </button>
        ))}
      </div>
      {answer && (
        <p role="status" className="text-sm">
          <strong className={ok ? 'text-emerald-300' : 'text-rose-300'}>{ok ? 'Correcto. ' : 'No es esa. '}</strong>
          {q.why}
        </p>
      )}
      {ok && <ResourcePicker label="Tu recurso" value={res} onPick={setRes} />}
    </Dialog>
  );
};

const Counter: React.FC<{ label: string; value: Hand; max: (r: Resource) => number; onChange: (h: Hand) => void }> = ({ label, value, max, onChange }) => (
  <div role="group" aria-label={label} className="rounded-lg border border-slate-700 p-3">
    <p className="text-sm font-semibold mb-2">{label}</p>
    {RESOURCES.map((r) => (
      <div key={r} className="flex items-center gap-1.5 text-sm py-0.5">
        <ResIcon res={r} />
        <span className="flex-1 truncate">{RES[r].name}</span>
        <button type="button" aria-label={`Menos ${RES[r].name}`} disabled={!value[r]} onClick={() => onChange({ ...value, [r]: value[r] - 1 })} className="w-8 h-8 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40">
          −
        </button>
        <span className="w-5 text-center font-mono">{value[r]}</span>
        <button type="button" aria-label={`Más ${RES[r].name}`} disabled={value[r] >= max(r)} onClick={() => onChange({ ...value, [r]: value[r] + 1 })} className="w-8 h-8 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40">
          +
        </button>
      </div>
    ))}
  </div>
);

export const TradeDialog: React.FC<{ game: GameState; reply: string | null; onSwap: (a: Action) => void; onOffer: (to: number, give: Cost, want: Cost) => void; onClose: () => void }> = ({ game, reply, onSwap, onOffer, onClose }) => {
  const me = game.players[game.current];
  const rivals = game.players.map((_, i) => i).filter((i) => i !== game.current);
  const rate = bankRate(game, game.current);
  const [give, setGive] = useState<Resource | null>(null);
  const [want, setWant] = useState<Resource | null>(null);
  const [to, setTo] = useState(rivals[0]);
  const [mine, setMine] = useState<Hand>(hand());
  const [theirs, setTheirs] = useState<Hand>(hand());
  const rival = game.players[to];
  const ready = total(mine) > 0 && total(theirs) > 0 && canPay(me.hand, mine) && canPay(rival.hand, theirs);
  return (
    <Dialog title="Comerciar" subtitle={`${me.name} tiene ${RESOURCES.map((r) => `${me.hand[r]} ${RES[r].name}`).join(', ')}`} onClose={onClose} wide>
      <section className="space-y-3">
        <h3 className="font-semibold">
          Con la banca: {rate} por 1{rate === 3 && <span className="text-sm font-normal text-slate-300"> (2 por 1 con un nodo en un punto neutro)</span>}
        </h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <ResourcePicker label={`Entregas ${rate}`} value={give} onPick={setGive} off={(r) => me.hand[r] < rate || r === want} note={(r) => `${me.hand[r]}`} />
          <ResourcePicker label="Recibes 1" value={want} onPick={setWant} off={(r) => r === give} note={(r) => `${me.hand[r]}`} />
        </div>
        <button
          type="button"
          className={btnPrimary}
          disabled={!give || !want || me.hand[give] < rate}
          onClick={() => {
            onSwap({ type: 'swap', give: give!, want: want! });
            if (me.hand[give!] < rate * 2) setGive(null);
          }}
        >
          Cambiar con la banca
        </button>
      </section>
      <section className="space-y-3 border-t border-slate-800 pt-4">
        <h3 className="font-semibold">Con otra empresa</h3>
        <div className="flex flex-wrap gap-2">
          {rivals.map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`Tratar con ${game.players[i].name}`}
              aria-pressed={to === i}
              onClick={() => {
                setTo(i);
                setTheirs(hand());
              }}
              className={`rounded-lg border px-3 py-2 text-sm inline-flex items-center gap-2 ${to === i ? 'border-cyan-400 bg-cyan-950/60' : 'border-slate-700'}`}
            >
              <TeamBadge p={i} size={16} /> {game.players[i].name}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Counter label="Das" value={mine} max={(r) => (theirs[r] ? 0 : me.hand[r])} onChange={setMine} />
          <Counter label="Pides" value={theirs} max={(r) => (mine[r] ? 0 : rival.hand[r])} onChange={setTheirs} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={btnPrimary} disabled={!ready} onClick={() => onOffer(to, mine, theirs)}>
            Proponer a {rival.name}
          </button>
          {reply && (
            <p role="status" className="text-sm">
              {reply}
            </p>
          )}
        </div>
      </section>
    </Dialog>
  );
};

export const OfferDialog: React.FC<{ game: GameState; onAnswer: (ok: boolean) => void }> = ({ game, onAnswer }) => {
  const { from, to, give, want } = game.offer!;
  return (
    <Dialog
      title={`${game.players[to].name}, te proponen un trato`}
      subtitle={`Responde ${game.players[to].name}, no quien lo propone`}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={() => onAnswer(false)}>
            Rechazar
          </button>
          <button type="button" className={btnPrimary} onClick={() => onAnswer(true)}>
            Aceptar
          </button>
        </>
      }
    >
      <p className="flex items-center gap-2">
        <TeamBadge p={from} /> {game.players[from].name} te da <CostList cost={give} />
      </p>
      <p className="flex items-center gap-2">
        <TeamBadge p={to} /> A cambio, tú le das <CostList cost={want} />
      </p>
    </Dialog>
  );
};

export const HelpDialog: React.FC<{ game: GameState; onClose: () => void }> = ({ game, onClose }) => (
  <Dialog title="Cómo se juega" subtitle={`Meta: ${game.target} puntos. Como mucho, ${MAX_ROUNDS} rondas`} onClose={onClose} wide>
    <ol className="list-decimal pl-5 space-y-1.5 text-sm">
      <li>Tira los dados y elige cuál de los dos números se activa. Todas las empresas cobran un recurso por cada nodo que toque un distrito con ese número; un CPD cobra dos.</li>
      <li>Construye, compra medidas de seguridad, firma contratos o comercia, tantas veces como puedas pagar.</li>
      <li>Termina el turno. Cuando alguien llega a la meta se completa la ronda, y gana quien tenga más puntos.</li>
    </ol>
    <p className="text-sm">
      <strong>Los dobles son incidentes.</strong> No se cobra, y pierde algo cada empresa que no tenga la protección adecuada.
    </p>
    <table className="w-full text-sm">
      <caption className="sr-only">Incidentes y protecciones</caption>
      <thead className="text-left text-slate-300">
        <tr>
          <th className="py-1 pr-2 font-medium">Doble</th>
          <th className="py-1 pr-2 font-medium">Incidente</th>
          <th className="py-1 font-medium">Lo evita</th>
        </tr>
      </thead>
      <tbody>
        {INCIDENT_BY_DIE.map((id, i) => (
          <tr key={id} className="border-t border-slate-800 align-top">
            <td className="py-1.5 pr-2 font-mono">{i + 1}</td>
            <td className="py-1.5 pr-2">
              <strong>{INCIDENTS[id].name}.</strong> {INCIDENTS[id].effect}
            </td>
            <td className="py-1.5">{SHIELD_NAME[INCIDENTS[id].shield]}</td>
          </tr>
        ))}
      </tbody>
    </table>
    <div className="grid sm:grid-cols-2 gap-4 text-sm">
      <div>
        <h3 className="font-semibold mb-1">Puntos</h3>
        <ul className="space-y-0.5">
          <li>Nodo: 1. CPD: 2.</li>
          <li>Red con un anillo cerrado: 2.</li>
          <li>Tres medidas de seguridad: 1. Las cinco: 2.</li>
          <li>Contratos: 1 o 2 cada uno.</li>
        </ul>
      </div>
      <div>
        <h3 className="font-semibold mb-1">En el mapa</h3>
        <ul className="space-y-0.5">
          <li>Cada distrito admite dos nodos en total: lo indican sus dos puntos.</li>
          <li>Los nodos se unen con enlaces propios.</li>
          <li>Un nodo en un punto neutro (2:1) abarata la banca.</li>
          <li>Los recursos de todos están a la vista.</li>
        </ul>
      </div>
    </div>
    <div>
      <h3 className="font-semibold mb-1 text-sm">Costes</h3>
      <ul className="grid sm:grid-cols-2 gap-1 text-sm">
        {([['Enlace', COST.link], ['Nodo', COST.site], ['CPD', COST.cpd], ['Medida de seguridad', COST.measure], ['Reparar un nodo', COST.repair]] as const).map(([name, cost]) => (
          <li key={name} className="flex items-center gap-2">
            {name}: <CostList cost={cost} />
          </li>
        ))}
      </ul>
    </div>
    <ul className="text-sm space-y-1">
      {RESOURCES.map((r) => (
        <li key={r} className="flex items-start gap-2">
          <span className="mt-0.5">
            <ResIcon res={r} />
          </span>
          <span>
            <strong>{RES[r].name}.</strong> {RES[r].text}
          </span>
        </li>
      ))}
    </ul>
  </Dialog>
);

export const EndDialog: React.FC<{ game: GameState; onClose: () => void; onNew: () => void }> = ({ game, onClose, onNew }) => {
  const order = ranking(game);
  return (
    <Dialog
      title={`Gana ${game.players[order[0]].name}`}
      subtitle={`Partida de ${game.round} rondas`}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            Ver el mapa
          </button>
          <button type="button" className={btnPrimary} onClick={onNew}>
            Nueva partida
          </button>
        </>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-center">
          <caption className="sr-only">Clasificación final</caption>
          <thead className="text-slate-300">
            <tr>
              {['Empresa', 'Nodos', 'CPD', 'Anillo', 'Seguridad', 'Contratos', 'Total'].map((t) => (
                <th key={t} className="px-1.5 py-1 font-medium first:text-left">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {order.map((i, k) => {
              const sc = score(game, i);
              return (
                <tr key={i} className="border-t border-slate-800">
                  <th className="px-1.5 py-2 text-left font-semibold">
                    <span className="inline-flex items-center gap-2">
                      <TeamBadge p={i} size={16} /> {game.players[i].name} {k === 0 && <Trophy className="w-4 h-4 text-amber-300" />}
                    </span>
                  </th>
                  {[sc.nodes, sc.cpds, sc.ring, sc.defence, sc.contracts].map((n, j) => (
                    <td key={j}>{n}</td>
                  ))}
                  <td className="font-bold text-amber-300">{sc.total}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm">
        {game.incidents === 0
          ? 'No hubo ningún incidente en toda la partida.'
          : `Hubo ${game.incidents} ${game.incidents === 1 ? 'incidente' : 'incidentes'}. De los ${game.incidents * game.players.length} impactos posibles, las protecciones frenaron ${game.blocked}.`}
        {game.asked.length > 0 && ` Preguntas acertadas: ${game.right} de ${game.asked.length}.`}
      </p>
      <p className="text-sm text-slate-200">Para comentar: ¿qué incidente hizo más daño, y cuánto habría costado evitarlo?</p>
    </Dialog>
  );
};
