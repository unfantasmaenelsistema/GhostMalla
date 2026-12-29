import React from 'react';
import { RES, TEAMS } from '../game/data';
import { COLS, CORNERS, EDGES, IXPS, ROWS, VERTICES, ZONE_CAP, zoneLoad, ZONES_AT } from '../game/engine';
import type { GameState } from '../game/types';
import { ResIcon, TeamShape } from './icons';

export type Mode = 'link' | 'site' | 'cpd' | 'repair';

interface NetMapProps {
  game: GameState;
  mode: Mode | null;
  spots: number[];
  hint: number | null;
  onSpot: (id: number) => void;
  onLook: (v: number | null) => void;
}

const STEP = 100;
/** El trazado es irregular, como un plano de barrios, pero siempre el mismo */
export const POS = VERTICES.map((v) => {
  const c = v % (COLS + 1);
  const r = Math.floor(v / (COLS + 1));
  return { x: c * STEP + 15 * Math.sin(v * 2.4 + 1), y: r * STEP + 13 * Math.cos(v * 3.7) };
});
const CENTER = CORNERS.map((c) => ({ x: c.reduce((n, v) => n + POS[v].x, 0) / 4, y: c.reduce((n, v) => n + POS[v].y, 0) / 4 }));
const pathOf = (z: number): string => `M${CORNERS[z].map((v) => `${POS[v].x} ${POS[v].y}`).join('L')}Z`;

const place = (game: GameState, v: number): string => ZONES_AT[v].map((z) => `${RES[game.zones[z].res].name} ${game.zones[z].num}`).join(', ');
const VERB: Record<Mode, string> = { link: 'Tender enlace', site: 'Desplegar nodo', cpd: 'Ampliar a CPD', repair: 'Reparar nodo' };

export const NetMap: React.FC<NetMapProps> = ({ game, mode, spots, hint, onSpot, onLook }) => {
  const spotProps = (id: number, label: string) => ({
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    'data-spot': id,
    className: 'spot cursor-pointer',
    onClick: () => onSpot(id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      onSpot(id);
    },
  });

  return (
    <svg viewBox={`-56 -44 ${COLS * STEP + 112} ${ROWS * STEP + 88}`} className="w-full h-full" role="group" aria-label="Mapa de distritos">
      {game.zones.map((zone, z) => {
        const on = game.active === zone.num;
        const { x, y } = CENTER[z];
        const load = zoneLoad(game, z);
        return (
          <g key={z} data-zone={z}>
            <title>{`${RES[zone.res].name} ${zone.num}. Nodos: ${load} de ${ZONE_CAP}`}</title>
            <path d={pathOf(z)} fill={RES[zone.res].fill} stroke="#070d17" strokeWidth={5} strokeLinejoin="round" />
            {on && <path d={pathOf(z)} fill="#fff" fillOpacity={0.13} />}
            <ResIcon res={zone.res} size={26} x={x - 31} y={y - 14} />
            <text x={x + 14} y={y + 11} textAnchor="middle" fontSize={34} fontWeight={700} fill={on ? '#fff' : '#e2e8f0'} className="font-display">
              {zone.num}
            </text>
            {Array.from({ length: ZONE_CAP }, (_, i) => (
              <circle key={i} cx={x - 6 + i * 12} cy={y + 25} r={3.6} fill={i < load ? '#e2e8f0' : 'none'} stroke="#cbd5e1" strokeWidth={1.4} />
            ))}
          </g>
        );
      })}

      {/* Las calles por las que puede ir la fibra */}
      {EDGES.map(([a, b], e) => (
        <line key={e} x1={POS[a].x} y1={POS[a].y} x2={POS[b].x} y2={POS[b].y} stroke="#33445c" strokeWidth={2.5} strokeDasharray="2 6" strokeLinecap="round" />
      ))}
      {IXPS.map((v) => {
        const { x, y } = POS[v];
        const out = v < 7 ? [0, -26] : v > 27 ? [0, 26] : v % 7 === 0 ? [-24, 0] : [24, 0];
        return (
          <g key={v}>
            <title>Punto neutro: con un nodo aquí, la banca cambia 2 por 1</title>
            <circle cx={x} cy={y} r={15} fill="none" stroke="#fff" strokeWidth={2} strokeDasharray="4 3" />
            <text x={x + out[0]} y={y + out[1] + 4} textAnchor="middle" fontSize={13} fontWeight={700} fill="#fff" className="font-mono">
              2:1
            </text>
          </g>
        );
      })}

      {Object.entries(game.links).map(([key, p]) => {
        const [a, b] = EDGES[Number(key)].map((v) => POS[v]);
        return (
          <g key={key} data-link={key}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#050a12" strokeWidth={11} strokeLinecap="round" />
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={TEAMS[p].color} strokeWidth={6} strokeLinecap="round" />
            <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`}>
              <TeamShape p={p} r={7} />
            </g>
          </g>
        );
      })}

      {Object.entries(game.sites).map(([key, t]) => (
        <g key={key} data-site={key} transform={`translate(${POS[Number(key)].x} ${POS[Number(key)].y})`}>
          <title>{`${t.cpd ? 'CPD' : 'Nodo'} de ${game.players[t.p].name}${t.down ? ', comprometido' : ''}`}</title>
          {t.cpd && <TeamShape p={t.p} r={18} stroke="#fff" width={2} />}
          <TeamShape p={t.p} r={t.cpd ? 11 : 13} width={3} />
          {t.down && <path d="M-11 -11 L11 11 M11 -11 L-11 11" stroke="#050a12" strokeWidth={9} strokeLinecap="round" />}
          {t.down && <path d="M-11 -11 L11 11 M11 -11 L-11 11" stroke="#f43f5e" strokeWidth={5} strokeLinecap="round" />}
        </g>
      ))}

      {mode === 'link' &&
        spots.map((e) => {
          const [a, b] = EDGES[e].map((v) => POS[v]);
          return (
            <g key={e} {...spotProps(e, `${VERB.link} entre ${place(game, EDGES[e][0])} y ${place(game, EDGES[e][1])}`)}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={34} />
              <line x1={a.x * 0.8 + b.x * 0.2} y1={a.y * 0.8 + b.y * 0.2} x2={a.x * 0.2 + b.x * 0.8} y2={a.y * 0.2 + b.y * 0.8} stroke={hint === e ? '#f0abfc' : '#fff'} strokeWidth={hint === e ? 11 : 7} strokeLinecap="round" className={`spot-mark ${hint === e ? '' : 'glow'}`} />
            </g>
          );
        })}
      {mode &&
        mode !== 'link' &&
        spots.map((v) => (
          <g key={v} transform={`translate(${POS[v].x} ${POS[v].y})`} onMouseEnter={() => onLook(v)} onMouseLeave={() => onLook(null)} onFocus={() => onLook(v)} onBlur={() => onLook(null)} {...spotProps(v, `${VERB[mode]} en ${place(game, v)}`)}>
            <circle r={26} fill="transparent" />
            <circle r={hint === v ? 21 : 16} fill={mode === 'site' ? '#0c1626' : 'none'} fillOpacity={0.6} stroke={hint === v ? '#f0abfc' : '#fff'} strokeWidth={hint === v ? 6 : 3} className={`spot-mark ${hint === v ? '' : 'glow'}`} />
          </g>
        ))}
    </svg>
  );
};
