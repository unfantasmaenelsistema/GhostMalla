import React from 'react';
import { Cable, CodeXml, Server, Users, Zap } from 'lucide-react';
import { RES, RESOURCES, TEAMS } from '../game/data';
import type { Cost, Resource } from '../game/types';

const ICONS = { fibra: Cable, energia: Zap, hardware: Server, software: CodeXml, personal: Users };

export const ResIcon: React.FC<{ res: Resource; size?: number; x?: number; y?: number }> = ({ res, size = 16, ...at }) => {
  const Icon = ICONS[res];
  return <Icon width={size} height={size} color={RES[res].color} aria-hidden="true" {...at} />;
};

/** Lista de recursos con su icono; con `have`, marca en rojo lo que falta */
export const CostList: React.FC<{ cost: Cost; have?: Cost }> = ({ cost, have }) => (
  <span className="inline-flex flex-wrap gap-x-2 gap-y-0.5">
    {RESOURCES.filter((r) => cost[r]).map((r) => (
      <span key={r} title={RES[r].name} className={`inline-flex items-center gap-1 font-mono text-xs ${have && (have[r] ?? 0) < cost[r]! ? 'text-rose-300' : ''}`}>
        {cost[r]}
        <ResIcon res={r} size={14} />
        <span className="sr-only">{RES[r].name}</span>
      </span>
    ))}
  </span>
);

/** Figura de cada empresa, centrada en (0, 0) */
export const TeamShape: React.FC<{ p: number; r: number; stroke?: string; width?: number }> = ({ p, r, stroke = '#050a12', width = 2 }) => {
  const style = { fill: TEAMS[p].color, stroke, strokeWidth: width, strokeLinejoin: 'round' as const };
  if (p === 0) return <circle r={r} {...style} />;
  if (p === 1) return <rect x={-r * 0.9} y={-r * 0.9} width={r * 1.8} height={r * 1.8} {...style} />;
  if (p === 2) return <path d={`M0 ${-r * 1.15} L${r * 1.15} ${r * 0.85} L${-r * 1.15} ${r * 0.85} Z`} {...style} />;
  return <path d={`M0 ${-r * 1.25} L${r * 1.25} 0 L0 ${r * 1.25} L${-r * 1.25} 0 Z`} {...style} />;
};

export const TeamBadge: React.FC<{ p: number; size?: number }> = ({ p, size = 20 }) => (
  <svg viewBox="-13 -13 26 26" width={size} height={size} className="shrink-0" aria-hidden="true">
    <TeamShape p={p} r={9} />
  </svg>
);
