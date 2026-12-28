import React from 'react';
import { ResourceType, TerrainType } from '../game/types';

interface IconProps {
  className?: string;
  size?: number;
}

export const ResourceIcon: React.FC<{ type: TerrainType; className?: string; size?: number }> = ({
  type,
  className = '',
  size = 18,
}) => {
  switch (type) {
    case 'fibra':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
          <path d="M4 18C9 18 10 6 20 6" stroke="#4ade80" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M4 14C9 14 11 10 20 10" stroke="#86efac" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle cx="4" cy="18" r="2.2" fill="#166534" stroke="#86efac" strokeWidth="1.3" />
          <circle cx="20" cy="6" r="2.2" fill="#166534" stroke="#86efac" strokeWidth="1.3" />
          <circle cx="12" cy="12" r="2" fill="#bbf7d0" />
        </svg>
      );
    case 'silicio':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
          <rect x="6" y="6" width="12" height="12" rx="2" fill="#9a3412" stroke="#fdba74" strokeWidth="1.8" />
          <rect x="9" y="9" width="6" height="6" rx="1" fill="#fb923c" />
          <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" stroke="#fdba74" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'ancho':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
          <path d="M12 19v-7" stroke="#67e8f9" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="12" cy="11" r="2" fill="#e0f2fe" />
          <path d="M7.8 14.2a5.5 5.5 0 0 1 0-6.4M16.2 14.2a5.5 5.5 0 0 0 0-6.4" stroke="#22d3ee" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M4.8 16.5a9.2 9.2 0 0 1 0-11M19.2 16.5a9.2 9.2 0 0 0 0-11" stroke="#2dd4bf" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.85" />
        </svg>
      );
    case 'energia':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
          <path d="M13 2L4.5 13h6.5l-1 9L19.5 11H13l0-9z" fill="#facc15" stroke="#fef08a" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'cripto':
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
          <rect x="4" y="4" width="16" height="5" rx="1.2" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="4" y="10.5" width="16" height="5" rx="1.2" fill="#334155" stroke="#cbd5e1" strokeWidth="1.5" />
          <rect x="4" y="17" width="16" height="3.5" rx="1" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.4" />
          <circle cx="7.5" cy="6.5" r="1" fill="#38bdf8" />
          <circle cx="7.5" cy="13" r="1" fill="#38bdf8" />
          <path d="M11 6.5h6M11 13h6" stroke="#cbd5e1" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'blackhole':
    default:
      return (
        <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="#030712" stroke="#64748b" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="4" fill="#000000" stroke="#94a3b8" strokeWidth="1" strokeDasharray="2 2" />
        </svg>
      );
  }
};

export const BotDdosIcon: React.FC<IconProps> = ({ className = '', size = 28 }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} className={className} aria-hidden="true">
    <path d="M18 4l3 4 5-1-1 5 4 3-4 3 1 5-5-1-3 4-3-4-5 1 1-5-4-3 4-3-1-5 5 1z" fill="#1f2937" stroke="#f43f5e" strokeWidth="2" />
    <circle cx="18" cy="18" r="8" fill="#09090b" stroke="#fb7185" strokeWidth="1.8" />
    <circle cx="15" cy="17" r="1.8" fill="#f43f5e" />
    <circle cx="21" cy="17" r="1.8" fill="#f43f5e" />
    <path d="M14 22h8" stroke="#fb7185" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const NodoGlyph: React.FC<{ fill: string; stroke: string; size?: number }> = ({
  fill,
  stroke,
  size = 18,
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <polygon points="12,3 21,10 18,10 18,20 6,20 6,10 3,10" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
    <rect x="10" y="13" width="4" height="7" rx="0.5" fill={stroke} opacity="0.55" />
  </svg>
);

export const ClusterGlyph: React.FC<{ fill: string; stroke: string; size?: number }> = ({
  fill,
  stroke,
  size = 18,
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
    <path d="M3 20V10l5-3 5 3V4l4-2 4 2v16H3z" fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
    <rect x="6" y="13" width="2.5" height="2.5" fill={stroke} opacity="0.7" />
    <rect x="15.5" y="7" width="2.5" height="2.5" fill={stroke} opacity="0.7" />
    <rect x="15.5" y="11.5" width="2.5" height="2.5" fill={stroke} opacity="0.7" />
  </svg>
);

export const ResourceBadgeChip: React.FC<{ resource: ResourceType; count: number }> = ({ resource, count }) => (
  <span className="inline-flex items-center gap-1 font-mono-num text-xs text-slate-200">
    <ResourceIcon type={resource} size={14} />
    <span>{count}</span>
  </span>
);
