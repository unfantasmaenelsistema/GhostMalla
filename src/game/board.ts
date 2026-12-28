import {
  Board,
  Edge,
  HexTile,
  NUMBER_TOKENS,
  PORT_POOL,
  Port,
  TERRAIN_COUNTS,
  TerrainType,
  Vertex,
} from './types';

export const HEX_SIZE = 62;
const SQRT3 = Math.sqrt(3);

/**
 * Deterministic-capable Fisher-Yates shuffle.
 */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Axial coordinate to pixel (pointy-top hexagon).
 */
export function axialToPixel(q: number, r: number, size: number = HEX_SIZE): { x: number; y: number } {
  const x = size * SQRT3 * (q + r / 2);
  const y = size * 1.5 * r;
  return { x, y };
}

/**
 * Computes the 6 corner points of a pointy-top hex centered at (cx, cy).
 */
export function hexCorners(cx: number, cy: number, size: number = HEX_SIZE): { x: number; y: number }[] {
  const corners: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const angleRad = ((60 * i - 30) * Math.PI) / 180;
    corners.push({
      x: cx + size * Math.cos(angleRad),
      y: cy + size * Math.sin(angleRad),
    });
  }
  return corners;
}

/**
 * Returns the 19 axial coordinates in official 3-4-5-4-3 row order.
 */
export function getStandardAxialCoords(): { q: number; r: number }[] {
  const coords: { q: number; r: number }[] = [];
  for (let r = -2; r <= 2; r++) {
    const qMin = Math.max(-2, -r - 2);
    const qMax = Math.min(2, -r + 2);
    for (let q = qMin; q <= qMax; q++) {
      coords.push({ q, r });
    }
  }
  return coords;
}

function areHexesAdjacent(a: { q: number; r: number }, b: { q: number; r: number }): boolean {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -(a.q + a.r) + (b.q + b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds)) === 1;
}

function roundKey(x: number, y: number): string {
  return `${Math.round(x * 10)},${Math.round(y * 10)}`;
}

/**
 * Checks if any two 6 or 8 tokens are placed on adjacent hexes.
 */
export function hasAdjacentHotNumbers(
  coords: { q: number; r: number }[],
  tokens: (number | null)[]
): boolean {
  for (let i = 0; i < coords.length; i++) {
    const ti = tokens[i];
    if (ti !== 6 && ti !== 8) continue;
    for (let j = i + 1; j < coords.length; j++) {
      const tj = tokens[j];
      if (tj !== 6 && tj !== 8) continue;
      if (areHexesAdjacent(coords[i], coords[j])) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Assigns number tokens to non-blackhole hexes, attempting to avoid adjacent 6 & 8.
 */
function assignNumberTokens(
  coords: { q: number; r: number }[],
  terrains: TerrainType[],
  rng: () => number
): (number | null)[] {
  const nonDesertIndices = terrains
    .map((t, idx) => (t === 'blackhole' ? -1 : idx))
    .filter((idx) => idx >= 0);

  let bestTokens: (number | null)[] = new Array(coords.length).fill(null);

  for (let attempt = 0; attempt < 250; attempt++) {
    const shuffledTokens = shuffle(NUMBER_TOKENS, rng);
    const candidate: (number | null)[] = new Array(coords.length).fill(null);
    nonDesertIndices.forEach((hexIdx, i) => {
      candidate[hexIdx] = shuffledTokens[i];
    });
    bestTokens = candidate;
    if (!hasAdjacentHotNumbers(coords, candidate)) {
      return candidate;
    }
  }

  return bestTokens;
}

/**
 * Generates a complete, exact Catan hex board:
 * - 19 hexes (3-4-5-4-3)
 * - 54 deduplicated vertices
 * - 72 deduplicated edges
 * - 9 official sea ports evenly distributed around the 30 coastal edges
 */
export function generateBoard(rng: () => number = Math.random, size: number = HEX_SIZE): Board {
  const coords = getStandardAxialCoords();
  const terrains = shuffle(TERRAIN_COUNTS, rng);
  const tokens = assignNumberTokens(coords, terrains, rng);

  const vertexKeyToId = new Map<string, number>();
  const vertices: Vertex[] = [];
  const edgeKeyToId = new Map<string, number>();
  const edges: Edge[] = [];
  const hexes: HexTile[] = [];

  coords.forEach((coord, hexId) => {
    const { x, y } = axialToPixel(coord.q, coord.r, size);
    const corners = hexCorners(x, y, size);
    const vIds: number[] = [];

    corners.forEach((pt) => {
      const key = roundKey(pt.x, pt.y);
      let vId = vertexKeyToId.get(key);
      if (vId === undefined) {
        vId = vertices.length;
        vertexKeyToId.set(key, vId);
        vertices.push({
          id: vId,
          x: pt.x,
          y: pt.y,
          hexIds: [],
          edgeIds: [],
          adjacentVertexIds: [],
          portId: null,
        });
      }
      if (!vertices[vId].hexIds.includes(hexId)) {
        vertices[vId].hexIds.push(hexId);
      }
      vIds.push(vId);
    });

    const eIds: number[] = [];
    for (let i = 0; i < 6; i++) {
      const a = vIds[i];
      const b = vIds[(i + 1) % 6];
      const vMin = Math.min(a, b);
      const vMax = Math.max(a, b);
      const eKey = `${vMin}-${vMax}`;
      let eId = edgeKeyToId.get(eKey);
      if (eId === undefined) {
        eId = edges.length;
        edgeKeyToId.set(eKey, eId);
        const va = vertices[vMin];
        const vb = vertices[vMax];
        edges.push({
          id: eId,
          v1: vMin,
          v2: vMax,
          hexIds: [],
          midX: (va.x + vb.x) / 2,
          midY: (va.y + vb.y) / 2,
          isCoastal: false,
        });
        va.edgeIds.push(eId);
        vb.edgeIds.push(eId);
        if (!va.adjacentVertexIds.includes(vMax)) va.adjacentVertexIds.push(vMax);
        if (!vb.adjacentVertexIds.includes(vMin)) vb.adjacentVertexIds.push(vMin);
      }
      if (!edges[eId].hexIds.includes(hexId)) {
        edges[eId].hexIds.push(hexId);
      }
      eIds.push(eId);
    }

    hexes.push({
      id: hexId,
      q: coord.q,
      r: coord.r,
      x,
      y,
      terrain: terrains[hexId],
      numberToken: tokens[hexId],
      vertexIds: vIds,
      edgeIds: eIds,
    });
  });

  // Mark coastal edges and sort them clockwise around the center (0, 0)
  const coastalEdges = edges.filter((e) => e.hexIds.length === 1);
  coastalEdges.forEach((e) => {
    e.isCoastal = true;
  });
  coastalEdges.sort((a, b) => Math.atan2(a.midY, a.midX) - Math.atan2(b.midY, b.midX));

  // Evenly select 9 out of 30 coastal edges (gaps: 3,4,3,3,4,3,3,4,3)
  const portEdgeIndices = [0, 3, 7, 10, 13, 17, 20, 23, 27];
  const shuffledPorts = shuffle(PORT_POOL, rng);
  const ports: Port[] = portEdgeIndices.map((coastalIdx, portId) => {
    const edge = coastalEdges[coastalIdx];
    const hex = hexes[edge.hexIds[0]];
    const dx = edge.midX - hex.x;
    const dy = edge.midY - hex.y;
    const len = Math.hypot(dx, dy) || 1;
    const normalX = dx / len;
    const normalY = dy / len;
    const distOut = size * 0.72;
    const px = edge.midX + normalX * distOut;
    const py = edge.midY + normalY * distOut;

    vertices[edge.v1].portId = portId;
    vertices[edge.v2].portId = portId;

    return {
      id: portId,
      type: shuffledPorts[portId],
      edgeId: edge.id,
      v1: edge.v1,
      v2: edge.v2,
      x: px,
      y: py,
      normalX,
      normalY,
    };
  });

  return {
    hexes,
    vertices,
    edges,
    ports,
    hexSize: size,
  };
}
