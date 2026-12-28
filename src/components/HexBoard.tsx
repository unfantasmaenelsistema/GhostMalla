import React, { useMemo } from 'react';
import { hexCorners } from '../game/board';
import { TERRAIN_COLORBLIND_CODE } from '../game/education';
import {
  BuildMode,
  FloatingGain,
  GameState,
  HexTile,
  NUMBER_PIPS,
  PLAYER_COLOR_META,
  RESOURCE_META,
  TerrainType,
} from '../game/types';
import { BotDdosIcon, ResourceIcon } from './Icons';

interface HexBoardProps {
  state: GameState;
  buildMode: BuildMode;
  validNodeVertices: Set<number>;
  validClusterVertices: Set<number>;
  validRoadEdges: Set<number>;
  floatingGains: FloatingGain[];
  lastRolledNumber: number | null;
  colorblindMode: boolean;
  onVertexClick: (vertexId: number) => void;
  onVertexHover?: (vertexId: number | null) => void;
  onEdgeClick: (edgeId: number) => void;
  onHexClick: (hexId: number) => void;
  interactive: boolean;
}

const TERRAIN_GRADIENTS: Record<TerrainType, { start: string; end: string; stroke: string }> = {
  fibra: { start: '#166534', end: '#0f3d23', stroke: '#22c55e' },
  silicio: { start: '#c2410c', end: '#7c2d12', stroke: '#fb923c' },
  ancho: { start: '#0e7490', end: '#0f4c5c', stroke: '#2dd4bf' },
  energia: { start: '#a16207', end: '#5f3b06', stroke: '#facc15' },
  cripto: { start: '#475569', end: '#1e293b', stroke: '#94a3b8' },
  blackhole: { start: '#111827', end: '#030712', stroke: '#475569' },
};

const HexArtwork: React.FC<{ terrain: TerrainType }> = ({ terrain }) => {
  switch (terrain) {
    case 'fibra':
      return (
        <g opacity="0.34" pointerEvents="none">
          <path d="M-28 24 C-10 18, -8 -18, 22 -22" stroke="#4ade80" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M-32 10 C-6 6, 4 -10, 30 -4" stroke="#86efac" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M-18 -26 C-6 -8, 12 12, 26 24" stroke="#22c55e" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="-18" cy="-26" r="3" fill="#bbf7d0" />
          <circle cx="22" cy="-22" r="3" fill="#bbf7d0" />
          <circle cx="26" cy="24" r="2.8" fill="#86efac" />
        </g>
      );
    case 'silicio':
      return (
        <g opacity="0.36" pointerEvents="none">
          <rect x="-20" y="-20" width="40" height="40" rx="4" fill="none" stroke="#fed7aa" strokeWidth="2" />
          <path d="M-20 -7h40M-20 7h40M-7 -20v40M7 -20v40" stroke="#fdba74" strokeWidth="1.5" />
          <rect x="-32" y="-12" width="12" height="2" fill="#fdba74" />
          <rect x="20" y="10" width="12" height="2" fill="#fdba74" />
        </g>
      );
    case 'ancho':
      return (
        <g opacity="0.38" pointerEvents="none">
          <circle cx="0" cy="0" r="14" fill="none" stroke="#67e8f9" strokeWidth="1.6" strokeDasharray="5 4" />
          <circle cx="0" cy="0" r="26" fill="none" stroke="#2dd4bf" strokeWidth="1.6" strokeDasharray="7 5" />
          <circle cx="0" cy="0" r="36" fill="none" stroke="#99f6e4" strokeWidth="1.2" opacity="0.7" />
        </g>
      );
    case 'energia':
      return (
        <g opacity="0.36" pointerEvents="none">
          <polygon points="-28,-12 -4,-28 24,-14 0,2" fill="none" stroke="#fde047" strokeWidth="1.8" />
          <polygon points="-24,14 0,-2 28,12 4,28" fill="none" stroke="#facc15" strokeWidth="1.8" />
          <path d="M-16 -20 L12 18M4 -24 L-12 22" stroke="#fef08a" strokeWidth="1.3" />
        </g>
      );
    case 'cripto':
      return (
        <g opacity="0.38" pointerEvents="none">
          <rect x="-26" y="-22" width="52" height="11" rx="2" fill="none" stroke="#cbd5e1" strokeWidth="1.7" />
          <rect x="-26" y="-6" width="52" height="11" rx="2" fill="none" stroke="#94a3b8" strokeWidth="1.7" />
          <rect x="-26" y="10" width="52" height="11" rx="2" fill="none" stroke="#cbd5e1" strokeWidth="1.7" />
          <circle cx="-18" cy="-16.5" r="2" fill="#38bdf8" />
          <circle cx="-18" cy="-0.5" r="2" fill="#38bdf8" />
          <circle cx="-18" cy="15.5" r="2" fill="#38bdf8" />
        </g>
      );
    case 'blackhole':
    default:
      return (
        <g pointerEvents="none">
          <circle cx="0" cy="0" r="34" fill="none" stroke="#334155" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="0" cy="0" r="23" fill="#020617" stroke="#64748b" strokeWidth="1.4" />
          <circle cx="0" cy="0" r="14" fill="#000000" stroke="#94a3b8" strokeWidth="1" opacity="0.7" />
        </g>
      );
  }
};

export const HexBoard: React.FC<HexBoardProps> = ({
  state,
  buildMode,
  validNodeVertices,
  validClusterVertices,
  validRoadEdges,
  floatingGains,
  lastRolledNumber,
  colorblindMode,
  onVertexClick,
  onVertexHover,
  onEdgeClick,
  onHexClick,
  interactive,
}) => {
  const { board, buildings, roads, robberHexId, players, phase } = state;
  const size = board.hexSize;

  // ViewBox bounds that generously frame the 9 coastal sea ports
  const viewBox = '-380 -348 760 696';

  const outerFramePoints = useMemo(() => {
    // Pointy-top hexagon matching the 19-hex island orientation
    const r = size * 5.22;
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = ((60 * i - 30) * Math.PI) / 180;
      pts.push(`${(r * Math.cos(angle)).toFixed(1)},${(r * Math.sin(angle)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [size]);

  const innerFramePoints = useMemo(() => {
    const r = size * 4.82;
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = ((60 * i - 30) * Math.PI) / 180;
      pts.push(`${(r * Math.cos(angle)).toFixed(1)},${(r * Math.sin(angle)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [size]);

  const isSelectingNode =
    interactive && (phase === 'setup_node' || (phase === 'main' && buildMode === 'node'));
  const isSelectingCluster =
    interactive && phase === 'main' && buildMode === 'cluster';
  const isSelectingRoad =
    interactive && (phase === 'setup_road' || phase === 'road_building' || (phase === 'main' && buildMode === 'road'));
  const isMovingRobber = interactive && phase === 'move_robber';

  const hexPolygons = useMemo(
    () =>
      board.hexes.map((hex) => ({
        id: hex.id,
        points: hexCorners(hex.x, hex.y, size - 2.2)
          .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
          .join(' '),
      })),
    [board.hexes, size]
  );

  // Convert SVG coords to % inside viewBox (-380..380, -348..348) for floating animations
  const toPercent = (x: number, y: number) => ({
    left: `${((x + 380) / 760) * 100}%`,
    top: `${((y + 348) / 696) * 100}%`,
  });

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
      data-testid="hex-board-container"
    >
      {/* Subtle deep-sea network coordinate grid */}
      <div
        className="absolute inset-0 pointer-events-none opacity-45"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(30, 58, 95, 0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(30, 58, 95, 0.28) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
        }}
      />

      <svg
        viewBox={viewBox}
        className="relative w-full h-full max-w-[880px] max-h-[820px]"
        role="img"
        aria-label="Tablero hexagonal de Cloudtan"
      >
        <defs>
          {(Object.keys(TERRAIN_GRADIENTS) as TerrainType[]).map((t) => (
            <linearGradient key={t} id={`grad-${t}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={TERRAIN_GRADIENTS[t].start} />
              <stop offset="100%" stopColor={TERRAIN_GRADIENTS[t].end} />
            </linearGradient>
          ))}
          <radialGradient id="sea-glow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#0f294a" stopOpacity="0.9" />
            <stop offset="70%" stopColor="#091a31" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#06101f" stopOpacity="0" />
          </radialGradient>
          <filter id="piece-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.65" />
          </filter>
          <filter id="token-shadow" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodColor="#020617" floodOpacity="0.55" />
          </filter>
          {/* High-contrast geometric patterns for Colorblind Mode */}
          <pattern id="pat-fibra" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="12" stroke="#bbf7d0" strokeWidth="2" opacity="0.28" />
          </pattern>
          <pattern id="pat-silicio" width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M0 0L12 12M12 0L0 12" stroke="#fed7aa" strokeWidth="1.2" opacity="0.28" />
          </pattern>
          <pattern id="pat-ancho" width="10" height="10" patternUnits="userSpaceOnUse">
            <circle cx="5" cy="5" r="1.8" fill="#cffafe" opacity="0.32" />
          </pattern>
          <pattern id="pat-energia" width="10" height="10" patternUnits="userSpaceOnUse">
            <line x1="0" y1="5" x2="10" y2="5" stroke="#fef08a" strokeWidth="1.6" opacity="0.3" />
          </pattern>
          <pattern id="pat-cripto" width="10" height="10" patternUnits="userSpaceOnUse">
            <line x1="5" y1="0" x2="5" y2="10" stroke="#e2e8f0" strokeWidth="1.5" opacity="0.28" />
          </pattern>
          <pattern id="pat-blackhole" width="14" height="14" patternUnits="userSpaceOnUse">
            <rect x="6" y="6" width="2" height="2" fill="#94a3b8" opacity="0.25" />
          </pattern>
        </defs>

        {/* Sea radial aura & compass rings */}
        <circle cx="0" cy="0" r="350" fill="url(#sea-glow)" />
        <circle cx="0" cy="0" r="318" fill="none" stroke="#1e3a5f" strokeWidth="1" strokeDasharray="4 6" opacity="0.55" />

        {/* Hexagonal sea frame border */}
        <polygon points={outerFramePoints} fill="#081529" stroke="#1e3a5f" strokeWidth="2.5" opacity="0.95" />
        <polygon points={innerFramePoints} fill="#0b1d36" stroke="#0f2c4e" strokeWidth="1.5" opacity="0.85" />

        {/* Layer 0: Coastal Ports (9 official ports radiating out into the sea) */}
        <g aria-label="Puertos marítimos">
          {board.ports.map((port) => {
            const va = board.vertices[port.v1];
            const vb = board.vertices[port.v2];
            const isGeneric = port.type === 'generic';
            const strokeColor = isGeneric ? '#94a3b8' : RESOURCE_META[port.type as Exclude<typeof port.type, 'generic'>].accent;
            const ratioLabel = isGeneric ? '3:1' : '2:1';
            const shortLabel = isGeneric ? 'GEN' : RESOURCE_META[port.type as Exclude<typeof port.type, 'generic'>].short;

            return (
              <g key={port.id}>
                {/* Piers connecting port badge to its 2 exact coastal vertices */}
                <line
                  x1={va.x}
                  y1={va.y}
                  x2={port.x}
                  y2={port.y}
                  stroke="#334155"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <line
                  x1={vb.x}
                  y1={vb.y}
                  x2={port.x}
                  y2={port.y}
                  stroke="#334155"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <line
                  x1={va.x}
                  y1={va.y}
                  x2={port.x}
                  y2={port.y}
                  stroke={strokeColor}
                  strokeWidth="1.6"
                  strokeDasharray="3 3"
                  opacity="0.8"
                />
                <line
                  x1={vb.x}
                  y1={vb.y}
                  x2={port.x}
                  y2={port.y}
                  stroke={strokeColor}
                  strokeWidth="1.6"
                  strokeDasharray="3 3"
                  opacity="0.8"
                />
                {/* Port disc */}
                <g transform={`translate(${port.x}, ${port.y})`} filter="url(#token-shadow)">
                  <circle r="23.5" fill="#0b172a" stroke={strokeColor} strokeWidth="2.2" />
                  <circle r="19.5" fill="#0f233e" stroke={strokeColor} strokeWidth="0.7" opacity="0.5" />
                  {!isGeneric && (
                    <g transform="translate(-7, -15)">
                      <ResourceIcon type={port.type as Exclude<typeof port.type, 'generic'>} size={14} />
                    </g>
                  )}
                  <text
                    y={isGeneric ? -1 : 6.5}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="10"
                    fontWeight="700"
                    className="font-mono-num"
                  >
                    {ratioLabel}
                  </text>
                  <text
                    y={isGeneric ? 11 : 15}
                    textAnchor="middle"
                    fill={strokeColor}
                    fontSize="6.8"
                    fontWeight="700"
                  >
                    {shortLabel}
                  </text>
                </g>
              </g>
            );
          })}
        </g>

        {/* Layer 1: 19 Terrain Hexagons */}
        <g aria-label="Hexágonos de terreno">
          {board.hexes.map((hex: HexTile, idx: number) => {
            const gradId = `grad-${hex.terrain}`;
            const style = TERRAIN_GRADIENTS[hex.terrain];
            const isRobber = hex.id === robberHexId;
            const canMoveHere = isMovingRobber && !isRobber;
            const isHotNumber = hex.numberToken === 6 || hex.numberToken === 8;
            const isRolledMatch =
              lastRolledNumber !== null &&
              lastRolledNumber !== 7 &&
              hex.numberToken === lastRolledNumber &&
              !isRobber;
            const pips = hex.numberToken ? NUMBER_PIPS[hex.numberToken] ?? 0 : 0;

            return (
              <g
                key={hex.id}
                transform={`translate(${hex.x}, ${hex.y})`}
                onClick={canMoveHere ? () => onHexClick(hex.id) : undefined}
                role={canMoveHere ? 'button' : undefined}
                aria-label={
                  canMoveHere
                    ? `Mover Bot DDoS a ${hex.terrain === 'blackhole' ? 'Zona Muerta' : RESOURCE_META[hex.terrain].label} ${hex.numberToken ?? ''}`
                    : undefined
                }
                tabIndex={canMoveHere ? 0 : undefined}
                onKeyDown={
                  canMoveHere
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onHexClick(hex.id);
                        }
                      }
                    : undefined
                }
                className={canMoveHere ? 'cursor-pointer focus:outline-none' : undefined}
              >
                <polygon
                  points={hexCorners(0, 0, size - 2.2)
                    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                    .join(' ')}
                  fill={`url(#${gradId})`}
                  stroke={canMoveHere ? '#f43f5e' : isRolledMatch ? '#fde047' : style.stroke}
                  strokeWidth={canMoveHere ? 3.2 : isRolledMatch ? 3.6 : 1.8}
                  strokeOpacity={canMoveHere ? 0.95 : isRolledMatch ? 1 : 0.65}
                  data-hex-points={hexPolygons[idx].points ? '1' : '0'}
                />

                {/* Colorblind pattern overlay */}
                {colorblindMode && (
                  <polygon
                    points={hexCorners(0, 0, size - 3)
                      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                      .join(' ')}
                    fill={`url(#pat-${hex.terrain})`}
                    pointerEvents="none"
                  />
                )}

                {/* Subtle inner bevel line */}
                <polygon
                  points={hexCorners(0, 0, size - 6.8)
                    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                    .join(' ')}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="0.7"
                  opacity="0.14"
                  pointerEvents="none"
                />

                <HexArtwork terrain={hex.terrain} />

                {/* Resource name caption at bottom of hex */}
                <text
                  y={size - 22}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="7.4"
                  fontWeight="600"
                  opacity="0.88"
                  pointerEvents="none"
                >
                  {hex.terrain === 'blackhole' ? 'BLACKHOLE' : RESOURCE_META[hex.terrain].label.toUpperCase()}
                </text>

                {/* Colorblind high-contrast letter badge */}
                {colorblindMode && (
                  <g transform={`translate(0, ${-size + 19})`} pointerEvents="none">
                    <rect x="-9" y="-8" width="18" height="14" rx="3" fill="#020617" stroke="#f8fafc" strokeWidth="1" />
                    <text
                      y="2.5"
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="9.5"
                      fontWeight="800"
                      className="font-mono-num"
                    >
                      {TERRAIN_COLORBLIND_CODE[hex.terrain]}
                    </text>
                  </g>
                )}

                {/* Number token disc */}
                {hex.numberToken !== null && (
                  <g filter="url(#token-shadow)" pointerEvents="none">
                    <circle
                      r="19.5"
                      fill={isRolledMatch ? '#fef08a' : '#f1f5f9'}
                      stroke={isHotNumber ? '#dc2626' : '#334155'}
                      strokeWidth={isHotNumber ? 2.4 : 1.6}
                    />
                    <text
                      y="2"
                      textAnchor="middle"
                      fill={isHotNumber ? '#dc2626' : '#0f172a'}
                      fontSize={isHotNumber ? '15.5' : '14.5'}
                      fontWeight="800"
                      className="font-mono-num"
                    >
                      {hex.numberToken}
                    </text>
                    {/* Probability pips */}
                    <g transform="translate(0, 9.8)">
                      {Array.from({ length: pips }).map((_, pIdx) => {
                        const spacing = 3.9;
                        const cx = (pIdx - (pips - 1) / 2) * spacing;
                        return (
                          <circle
                            key={pIdx}
                            cx={cx}
                            cy={0}
                            r={1.25}
                            fill={isHotNumber ? '#dc2626' : '#334155'}
                          />
                        );
                      })}
                    </g>
                  </g>
                )}

                {/* Highlight ring if valid robber destination */}
                {canMoveHere && (
                  <circle
                    r="23"
                    fill="rgba(244, 63, 94, 0.22)"
                    stroke="#fb7185"
                    strokeWidth="2.2"
                    strokeDasharray="5 3"
                    className="animate-pulse-ring"
                    pointerEvents="none"
                  />
                )}

                {/* Bot DDoS (Robber) */}
                {isRobber && (
                  <g transform="translate(0, -18)" filter="url(#piece-shadow)" pointerEvents="none">
                    <g transform="translate(-18, -18)">
                      <BotDdosIcon size={36} />
                    </g>
                    <rect x="-18" y="18" width="36" height="11" rx="3" fill="#be123c" stroke="#fda4af" strokeWidth="0.9" />
                    <text y="26" textAnchor="middle" fill="#fff1f2" fontSize="6.8" fontWeight="800">
                      DDoS
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* Layer 2: 72 Edges (Enlaces de Fibra) */}
        <g aria-label="Aristas para Enlaces de Fibra">
          {board.edges.map((edge) => {
            const va = board.vertices[edge.v1];
            const vb = board.vertices[edge.v2];
            const ownerId = roads[edge.id];
            const isValid = isSelectingRoad && validRoadEdges.has(edge.id);

            if (ownerId !== undefined) {
              const pColor = PLAYER_COLOR_META[players[ownerId].color];
              return (
                <g key={edge.id} filter="url(#piece-shadow)" pointerEvents="none">
                  <line
                    x1={va.x}
                    y1={va.y}
                    x2={vb.x}
                    y2={vb.y}
                    stroke={pColor.stroke}
                    strokeWidth="10.5"
                    strokeLinecap="round"
                  />
                  <line
                    x1={va.x}
                    y1={va.y}
                    x2={vb.x}
                    y2={vb.y}
                    stroke={pColor.fill}
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <line
                    x1={va.x}
                    y1={va.y}
                    x2={vb.x}
                    y2={vb.y}
                    stroke={pColor.light}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    opacity="0.7"
                  />
                </g>
              );
            }

            if (isValid) {
              return (
                <g
                  key={edge.id}
                  onClick={() => onEdgeClick(edge.id)}
                  role="button"
                  aria-label={`Construir Enlace de Fibra en arista ${edge.id + 1}`}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onEdgeClick(edge.id);
                    }
                  }}
                  className="cursor-pointer focus:outline-none group"
                >
                  {/* Generous invisible hit area */}
                  <line x1={va.x} y1={va.y} x2={vb.x} y2={vb.y} stroke="transparent" strokeWidth="18" />
                  <line
                    x1={va.x}
                    y1={va.y}
                    x2={vb.x}
                    y2={vb.y}
                    stroke="#38bdf8"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray="6 5"
                    className="animate-pulse-ring transition-opacity group-hover:stroke-cyan-200"
                  />
                </g>
              );
            }

            return null;
          })}
        </g>

        {/* Layer 3: 54 Vertices (Nodos y Clústeres) */}
        <g aria-label="Vértices para Nodos y Clústeres">
          {board.vertices.map((vertex) => {
            const building = buildings[vertex.id];
            const isValidNode = isSelectingNode && validNodeVertices.has(vertex.id);
            const isValidCluster = isSelectingCluster && validClusterVertices.has(vertex.id);

            return (
              <g key={vertex.id} transform={`translate(${vertex.x}, ${vertex.y})`}>
                {/* Existing building */}
                {building && (() => {
                  const pColor = PLAYER_COLOR_META[players[building.playerId].color];
                  if (building.type === 'nodo') {
                    return (
                      <g filter="url(#piece-shadow)" pointerEvents={isValidCluster ? 'none' : undefined}>
                        <polygon
                          points="0,-13 11,-4 8.5,-4 8.5,9 -8.5,9 -8.5,-4 -11,-4"
                          fill={pColor.fill}
                          stroke={pColor.stroke}
                          strokeWidth="2.3"
                          strokeLinejoin="round"
                        />
                        <circle cx="0" cy="2" r="2.6" fill={pColor.light} opacity="0.9" />
                      </g>
                    );
                  }
                  return (
                    <g filter="url(#piece-shadow)" pointerEvents="none">
                      <path
                        d="M-13,10 V-3 L-6,-8 L0,-3 V-13 L6,-17 L13,-13 V10 Z"
                        fill={pColor.fill}
                        stroke={pColor.stroke}
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                      />
                      <rect x="4" y="-9" width="4" height="4" fill={pColor.light} />
                      <rect x="4" y="-2" width="4" height="4" fill={pColor.light} />
                      <rect x="-8.5" y="1" width="4" height="4" fill={pColor.light} />
                    </g>
                  );
                })()}

                {/* Clickable valid Nodo placement */}
                {isValidNode && (
                  <g
                    onClick={() => onVertexClick(vertex.id)}
                    onMouseEnter={onVertexHover ? () => onVertexHover(vertex.id) : undefined}
                    onMouseLeave={onVertexHover ? () => onVertexHover(null) : undefined}
                    onFocus={onVertexHover ? () => onVertexHover(vertex.id) : undefined}
                    onBlur={onVertexHover ? () => onVertexHover(null) : undefined}
                    role="button"
                    aria-label={`Construir Nodo en vértice ${vertex.id + 1}`}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onVertexClick(vertex.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none group"
                  >
                    <circle r="16" fill="transparent" />
                    <circle
                      r="9.5"
                      fill="rgba(56, 189, 248, 0.3)"
                      stroke="#7dd3fc"
                      strokeWidth="2.2"
                      className="animate-pulse-ring group-hover:fill-cyan-300/60"
                    />
                    <circle r="3" fill="#e0f2fe" />
                  </g>
                )}

                {/* Clickable valid Clúster upgrade */}
                {isValidCluster && (
                  <g
                    onClick={() => onVertexClick(vertex.id)}
                    role="button"
                    aria-label={`Actualizar a Clúster en vértice ${vertex.id + 1}`}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onVertexClick(vertex.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <circle r="18" fill="rgba(250, 204, 21, 0.25)" stroke="#facc15" strokeWidth="2.5" strokeDasharray="4 3" className="animate-pulse-ring" />
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Floating resource gains animation overlay */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {floatingGains.map((g) => {
          const pos = toPercent(g.x, g.y);
          const pColor = PLAYER_COLOR_META[g.playerColor];
          return (
            <div
              key={g.id}
              style={{ left: pos.left, top: pos.top }}
              className="absolute animate-float-up flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950/90 border border-slate-700 text-xs font-mono-num font-bold shadow-lg"
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: pColor.fill }}
              />
              <span style={{ color: RESOURCE_META[g.resource].color }}>+{g.amount}</span>
              <ResourceIcon type={g.resource} size={13} />
            </div>
          );
        })}
      </div>
    </div>
  );
};
