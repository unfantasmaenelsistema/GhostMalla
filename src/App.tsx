import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, House, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { btnPrimary } from './components/Dialog';
import { EndDialog, HelpDialog, NoticeDialog, OfferDialog, QuizDialog, TradeDialog } from './components/Dialogs';
import { ResIcon, TeamBadge } from './components/icons';
import { Mode, NetMap } from './components/NetMap';
import { SidePanel } from './components/SidePanel';
import { DEFAULT_SETUP, Setup, TitleScreen } from './components/TitleScreen';
import { cpuAccepts, cpuAction, planTurn } from './game/ai';
import { CONTRACTS, MEASURES, RES, RESOURCES } from './game/data';
import { apply, chanceAt, cpdSpots, createGame, downSites, lastRound, linkSpots, MAX_ROUNDS, score, siteSpots, ZONES_AT } from './game/engine';
import { pickQuestion } from './game/quiz';
import type { Question } from './game/quiz';
import { soundEngine } from './game/sound';
import { loadGame, loadMuted, saveGame, saveMuted } from './game/storage';
import type { Action, GameState } from './game/types';

type Modal = { kind: 'help' } | { kind: 'end' } | { kind: 'trade' } | { kind: 'quiz'; q: Question & { shown: string[] } };

const CPU_DELAY_MS = 800;
/** Acciones que no descubren nada ni dependen de otra persona y, por tanto, se pueden deshacer */
const UNDOABLE: Action['type'][] = ['site', 'link', 'cpd', 'repair', 'swap'];

function playSound(next: GameState, a: Action): void {
  if (next.phase === 'over') return soundEngine.playVictory();
  if (next.notice?.kind === 'incident' && a.type === 'roll') return soundEngine.playIncident();
  if (a.type === 'roll') return soundEngine.playDiceRoll();
  if (a.type === 'pick' || (a.type === 'quiz' && a.ok)) return soundEngine.playResourceCollect();
  if (a.type === 'link' || a.type === 'site' || a.type === 'cpd') return soundEngine.playBuild(a.type);
  if (a.type === 'swap' || (a.type === 'answer' && a.ok)) return soundEngine.playTrade();
  if (a.type === 'measure' || a.type === 'contract' || a.type === 'repair') return soundEngine.playSecure();
}

function adviceText(a: Action): string {
  switch (a.type) {
    case 'site':
      return 'Consejo: despliega un nodo en el cruce marcado.';
    case 'link':
      return 'Consejo: tiende el enlace marcado.';
    case 'cpd':
      return 'Consejo: amplía a CPD el nodo marcado.';
    case 'repair':
      return 'Consejo: repara el nodo marcado.';
    case 'measure':
      return `Consejo: pon en marcha ${MEASURES[a.id].name}.`;
    case 'contract':
      return `Consejo: firma con ${CONTRACTS[a.id].name}.`;
    case 'swap':
      return `Consejo: cambia ${RES[a.give].name} por ${RES[a.want].name} con la banca.`;
    case 'pick':
      return `Consejo: activa el ${a.num}, te conviene más.`;
    case 'roll':
      return 'Consejo: tira los dados.';
    default:
      return 'Consejo: guarda los recursos y termina el turno.';
  }
}

const savedText = (s: GameState | null) => s && `Partida guardada: ronda ${s.round}, ${s.players.map((p, i) => `${p.name} ${score(s, i).total}`).join(', ')}.`;

export default function App() {
  const [game, setGame] = useState<GameState | null>(null);
  const [saved, setSaved] = useState<GameState | null>(loadGame);
  const [setup, setSetup] = useState<Setup>(DEFAULT_SETUP);
  const [modal, setModal] = useState<Modal | null>(null);
  const [chosen, setChosen] = useState<Mode | null>(null);
  const [hint, setHint] = useState<number | null>(null);
  const [look, setLook] = useState<number | null>(null);
  const [advice, setAdvice] = useState<string | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [history, setHistory] = useState<GameState[]>([]);
  const [muted, setMuted] = useState(() => {
    const m = loadMuted();
    soundEngine.setMuted(m);
    return m;
  });
  const gameRef = useRef<GameState | null>(null);

  const show = useCallback((s: GameState) => {
    gameRef.current = s;
    setGame(s);
    saveGame(s);
  }, []);

  const clearMarks = useCallback(() => {
    setChosen(null);
    setHint(null);
    setLook(null);
    setAdvice(null);
  }, []);

  /** Único punto por el que avanza la partida: guarda, suena y anota lo que se puede deshacer */
  const act = useCallback(
    (a: Action) => {
      const prev = gameRef.current;
      const next = prev && apply(prev, a);
      if (!prev || !next) return;
      const human = !prev.players[prev.current].cpu;
      show(next);
      playSound(next, a);
      setHistory((h) => (UNDOABLE.includes(a.type) && human && next.current === prev.current && next.phase !== 'roll' ? [...h, prev] : []));
      clearMarks();
      // Comprar seguridad o firmar un contrato abre una pregunta sobre ese tema
      const topic = a.type === 'measure' ? a.id : a.type === 'contract' ? CONTRACTS[a.id].needs : null;
      const q = topic && human && next.quiz ? pickQuestion(next, topic) : null;
      setModal((m) => (next.phase === 'over' ? { kind: 'end' } : q ? { kind: 'quiz', q } : m?.kind === 'trade' && next.phase === 'main' && next.current === prev.current ? m : null));
    },
    [show, clearMarks]
  );

  const open = (s: GameState) => {
    show(s);
    setModal(null);
    clearMarks();
    setReply(null);
    setPaused(false);
    setHistory([]);
    window.scrollTo(0, 0);
  };

  const goHome = () => {
    setSaved(loadGame());
    gameRef.current = null;
    setGame(null);
    setModal(null);
    window.scrollTo(0, 0);
  };

  // La CPU espera mientras haya una ventana abierta
  useEffect(() => {
    if (!game || modal || paused) return;
    const a = cpuAction(game);
    if (!a) return;
    const id = window.setTimeout(() => act(a), CPU_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [game, modal, paused, act]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // La pregunta no se puede cerrar sin responder
      if (modal && modal.kind !== 'quiz') setModal(null);
      else if (!modal) clearMarks();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, clearMarks]);

  const me = game?.players[game.current];
  const human = Boolean(game && me && !me.cpu && game.phase !== 'over');
  const mode: Mode | null = !human ? null : game!.phase === 'node' ? 'site' : game!.phase === 'link' ? 'link' : game!.phase === 'main' ? chosen : null;
  const spots = useMemo(() => {
    if (!game || !mode) return [];
    return { link: linkSpots, site: siteSpots, cpd: cpdSpots, repair: (s: GameState) => downSites(s, s.current) }[mode](game);
  }, [game, mode]);

  if (!game || !me) {
    const { count, players, ...cfg } = setup;
    return <TitleScreen setup={setup} saved={savedText(saved)} onChange={setSetup} onStart={() => open(createGame({ ...cfg, players: players.slice(0, count) }))} onContinue={() => saved && open(saved)} />;
  }

  const spot = (id: number) => act(mode === 'link' ? { type: 'link', e: id } : { type: mode!, v: id } as Action);

  const askAdvice = () => {
    const a = planTurn(game, Math.random, 'arquitecto');
    setAdvice(adviceText(a));
    if (a.type === 'link' || a.type === 'site' || a.type === 'cpd' || a.type === 'repair') {
      setChosen(a.type);
      setHint(a.type === 'link' ? a.e : a.v);
    }
  };

  /** La CPU responde al momento; a una persona se le abre su propia ventana */
  const offer: React.ComponentProps<typeof TradeDialog>['onOffer'] = (to, give, want) => {
    act({ type: 'offer', to, give, want });
    const s = gameRef.current!;
    if (!s.offer) return;
    if (!s.players[to].cpu) {
      setModal(null);
      return;
    }
    const ok = cpuAccepts(s);
    act({ type: 'answer', ok });
    setReply(ok ? `${s.players[to].name} acepta el trato.` : `${s.players[to].name} no lo acepta. Prueba a ofrecerle algo que le falte.`);
  };

  const first = game.setup < game.players.length ? 'primer' : 'segundo';
  const headline = {
    over: 'Partida terminada',
    node: `${me.name}: coloca tu ${first} nodo`,
    link: `${me.name}: tiende un enlace desde ese nodo`,
    roll: `Turno de ${me.name}: tira los dados`,
    pick: `${me.name}: elige qué número se activa`,
    main: mode ? { link: 'Elige por dónde va el enlace', site: 'Elige el cruce del nuevo nodo', cpd: 'Elige el nodo que quieres ampliar', repair: 'Elige el nodo que quieres reparar' }[mode] : `Turno de ${me.name}: construye, comercia o termina`,
  }[game.phase];
  const status = me.cpu && game.phase !== 'over' ? `Turno de ${me.name} (CPU)` : headline;
  const detail = look !== null && mode === 'site' ? `${ZONES_AT[look].map((z) => `${RES[game.zones[z].res].name} ${game.zones[z].num}`).join(', ')}. En el ${Math.round(chanceAt(game, look) * 100)} % de las tiradas sale alguno de estos números.` : game.log[0]?.text;

  const iconBtn = 'h-10 px-2.5 sm:px-3 inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm';
  const anyHuman = game.players.some((p) => !p.cpu);
  const notice = !modal && game.notice && anyHuman ? game.notice : null;
  const asked = !modal && game.offer && !game.players[game.offer.to].cpu;
  const last = game.phase !== 'over' && (lastRound(game) || game.round === MAX_ROUNDS);

  return (
    <>
      <div className="min-h-screen lg:h-screen flex flex-col" inert={modal !== null || notice !== null || Boolean(asked)}>
        <header className="border-b border-slate-800 bg-[#0a1322] px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <img src="./logo.png" alt="" className="w-8 h-8 sm:w-10 sm:h-10" />
            <h1 className="font-display text-2xl font-bold hidden sm:block">GhostMalla</h1>
            <span className="text-sm text-slate-300 whitespace-nowrap">
              Ronda {game.round} · {last ? <strong className="text-amber-300">Última</strong> : `Meta ${game.target}`}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" className={iconBtn} aria-label="Ayuda" onClick={() => setModal({ kind: 'help' })}>
              <BookOpen className="w-4 h-4" /> <span className="hidden md:inline">Ayuda</span>
            </button>
            <button
              type="button"
              className={iconBtn}
              aria-label={muted ? 'Activar sonido' : 'Silenciar'}
              onClick={() => {
                soundEngine.setMuted(!muted);
                saveMuted(!muted);
                setMuted(!muted);
              }}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button type="button" className={iconBtn} aria-label="Inicio" title="La partida queda guardada" onClick={goHome}>
              <House className="w-4 h-4" /> <span className="hidden md:inline">Inicio</span>
            </button>
          </div>
        </header>

        <ul aria-label="Empresas" className={`border-b border-slate-800 bg-[#0a1322] p-2 grid gap-2 grid-cols-2 ${['', '', 'lg:grid-cols-2', 'lg:grid-cols-3', 'lg:grid-cols-4'][game.players.length]}`}>
          {game.players.map((p, i) => (
            <li key={i} data-testid="company" className={`rounded-lg border px-2.5 py-1.5 min-w-0 ${i === game.current ? 'border-white bg-slate-800' : 'border-slate-700'}`}>
              <div className="flex items-center gap-2">
                <TeamBadge p={i} size={18} />
                <strong className="text-sm truncate flex-1">{p.name}</strong>
                {p.congested && (
                  <span className="text-xs text-rose-300" title="No cobrará en la próxima producción">
                    DDoS
                  </span>
                )}
                <strong data-testid="points" className="font-mono text-amber-300 whitespace-nowrap">
                  {score(game, i).total} <span className="text-xs font-sans">pts</span>
                </strong>
              </div>
              <div className="flex flex-wrap gap-x-2.5 mt-1">
                {RESOURCES.map((r) => (
                  <span key={r} title={RES[r].name} className="inline-flex items-center gap-1 font-mono text-sm">
                    <ResIcon res={r} size={14} />
                    <span className="sr-only">{RES[r].name}</span>
                    {p.hand[r]}
                    {game.active !== null && game.gains[i][r] > 0 && <span className="text-xs text-emerald-300">+{game.gains[i][r]}</span>}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>

        <main className="flex-1 lg:min-h-0 lg:grid lg:grid-cols-[minmax(0,1fr)_370px]">
          <div className="lg:min-h-0 flex flex-col">
            <div className="flex items-center justify-between gap-3 px-3 py-2 min-h-[60px] bg-[#0c1829]">
              <div role="status" className="min-w-0 text-sm">
                <p className="font-semibold">{status}</p>
                <p className="text-slate-300">{detail}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                {chosen && (
                  <button type="button" className={iconBtn} onClick={clearMarks}>
                    Cancelar
                  </button>
                )}
                {me.cpu && game.phase !== 'over' && (
                  <button type="button" className={iconBtn} onClick={() => setPaused((v) => !v)}>
                    {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />} {paused ? 'Seguir' : 'Pausar'}
                  </button>
                )}
                {game.phase === 'over' && (
                  <button type="button" className={btnPrimary} onClick={() => setModal({ kind: 'end' })}>
                    Ver resultado
                  </button>
                )}
              </div>
            </div>
            <div className="lg:flex-1 lg:min-h-0 p-1">
              <NetMap game={game} mode={mode} spots={spots} hint={hint} onSpot={spot} onLook={setLook} />
            </div>
          </div>
          <SidePanel
            game={game}
            human={human}
            mode={mode}
            advice={advice}
            canUndo={human && history.length > 0}
            onMode={(m) => {
              clearMarks();
              setChosen(m);
            }}
            onAct={act}
            onTrade={() => {
              setReply(null);
              setModal({ kind: 'trade' });
            }}
            onAdvice={askAdvice}
            onUndo={() => {
              show(history.at(-1)!);
              setHistory((h) => h.slice(0, -1));
              clearMarks();
            }}
          />
        </main>
      </div>

      {modal?.kind === 'help' && <HelpDialog game={game} onClose={() => setModal(null)} />}
      {modal?.kind === 'trade' && <TradeDialog game={game} reply={reply} onSwap={act} onOffer={offer} onClose={() => setModal(null)} />}
      {modal?.kind === 'quiz' && <QuizDialog q={modal.q} name={me.name} onDone={act} />}
      {modal?.kind === 'end' && <EndDialog game={game} onClose={() => setModal(null)} onNew={goHome} />}
      {notice && <NoticeDialog notice={notice} dice={game.dice} onAck={() => act({ type: 'ack' })} />}
      {asked && <OfferDialog game={game} onAnswer={(ok) => act({ type: 'answer', ok })} />}
    </>
  );
}
