// Paper-figure diagram engine: semantic shapes + tones, snake layout, orthogonal routing.
// Pure functions, no DOM; the React renderer lives in components/PaperDiagram.tsx.

export type NodeShape = 'cylinder' | 'stadium' | 'parallelogram' | 'diamond' | 'hexagon' | 'document' | 'process';
export type NodeTone = 'data' | 'analysis' | 'processing' | 'feature' | 'gate' | 'model' | 'serving';
export type Side = 'left' | 'right' | 'top' | 'bottom';
type Pt = [number, number];

export const TONE_STYLES: Record<NodeTone, { fill: string; stroke: string; label: string }> = {
  // Exact 7-hue palette sampled from the user's scientific flowchart reference
  data: { fill: '#CBD5E1', stroke: '#334155', label: 'Dataset / storage / artifact' },
  analysis: { fill: '#E9A8F2', stroke: '#4A2559', label: 'Analysis / parsing' },
  processing: { fill: '#C7F284', stroke: '#2F4F18', label: 'Processing / cleaning' },
  feature: { fill: '#93ADFF', stroke: '#24346B', label: 'Features / embedding' },
  gate: { fill: '#FFD180', stroke: '#6B4412', label: 'Gate / norm / relational' },
  model: { fill: '#FF9494', stroke: '#6B2428', label: 'Core model / compute' },
  serving: { fill: '#8CC8F8', stroke: '#1D466B', label: 'Ensemble / serving' },
};

export const TONE_STYLES_DARK: Record<NodeTone, { fill: string; stroke: string; label: string }> = {
  // Same 7 flowchart hues calibrated onto pure obsidian (#09090B / #111113) so Light <-> Dark stays seamless
  data: { fill: '#22242A', stroke: '#94A3B8', label: 'Dataset / storage / artifact' },
  analysis: { fill: '#2A1C30', stroke: '#E9A8F2', label: 'Analysis / parsing' },
  processing: { fill: '#1A2715', stroke: '#C7F284', label: 'Processing / cleaning' },
  feature: { fill: '#192138', stroke: '#93ADFF', label: 'Features / embedding' },
  gate: { fill: '#2D2314', stroke: '#FFD180', label: 'Gate / norm / relational' },
  model: { fill: '#2F191B', stroke: '#FF9494', label: 'Core model / compute' },
  serving: { fill: '#152636', stroke: '#8CC8F8', label: 'Ensemble / serving' },
};

export const SHAPE_LABELS: Record<NodeShape, string> = {
  cylinder: 'Store',
  stadium: 'Start / end',
  parallelogram: 'Data I/O',
  diamond: 'Decision',
  hexagon: 'Preparation',
  document: 'Document',
  process: 'Process',
};

export const INK = {
  canvas: '#FFFFFF',
  groupFill: '#FFFFFF',
  stroke: '#1E293B',
  text: '#0F172A',
  sub: '#1E293B',
  arrow: '#1E293B',
  group: '#94A3B8',
  accent: '#4F6EF7',
  pillBg: '#FFFFFF',
  pillBorder: '#CBD5E1',
  pillText: '#1E293B',
};

export const INK_DARK = {
  canvas: '#0B0B0D',
  groupFill: '#111113',
  stroke: '#A1A1AA',
  text: '#F4F4F5',
  sub: '#D4D4D8',
  arrow: '#A1A1AA',
  group: '#3F3F46',
  accent: '#8EA8FF',
  pillBg: '#18181B',
  pillBorder: '#3F3F46',
  pillText: '#E4E4E7',
};

export const PARA_SKEW = 18;
export const DOC_WAVE = 9;
export const CYL_RY = 9;

export interface NodeDetail {
  category: string;
  tensor?: string;
  formula?: string;
  io?: string;
  intuition: string;
  linkTo?: string;
}

export interface DiagramNodeInput {
  id: string;
  label: string;
  sub?: string;
  shape: NodeShape;
  tone: NodeTone;
  detail: NodeDetail;
}

/** A unit is one placement block. With a label it renders as a dashed group container. */
export interface DiagramUnitInput {
  id: string;
  label?: string;
  rows: Array<Array<string | null>>;
}

export interface DiagramEdgeInput {
  id?: string;
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
  lane?: 'above' | 'below';
  fromSide?: Side;
  toSide?: Side;
}

export interface DiagramStep {
  title: string;
  description: string;
  formula?: string;
  nodes: string[];
  edges?: string[];
}

export interface DiagramInput {
  id: string;
  title: string;
  caption: string;
  maxRowWidth?: number;
  unitGapX?: number;
  cellGapX?: number;
  nodes: DiagramNodeInput[];
  units: DiagramUnitInput[];
  edges: DiagramEdgeInput[];
  steps: DiagramStep[];
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LaidNode extends DiagramNodeInput, Box {
  lines: string[];
  subLine?: string;
  groupId?: string;
  order: number;
}

export interface LaidGroup extends Box {
  id: string;
  label: string;
  order: number;
}

export interface LaidEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  dashed: boolean;
  points: Pt[];
  labelAt?: Pt;
}

export interface PaperDiagramSpec {
  id: string;
  title: string;
  caption: string;
  nodes: LaidNode[];
  groups: LaidGroup[];
  edges: LaidEdge[];
  steps: DiagramStep[];
  bounds: Box;
}

// ---------------------------------------------------------------------------
// Node measurement (keeps every label inside its shape)
// ---------------------------------------------------------------------------

const SHAPE_BASE: Record<NodeShape, { w: number; h: number; pad: number }> = {
  process: { w: 156, h: 60, pad: 12 },
  hexagon: { w: 164, h: 60, pad: 22 },
  parallelogram: { w: 168, h: 60, pad: 24 },
  stadium: { w: 164, h: 54, pad: 20 },
  cylinder: { w: 148, h: 78, pad: 12 },
  document: { w: 156, h: 68, pad: 12 },
  diamond: { w: 172, h: 104, pad: 0 },
};

const TITLE_CH = 7.3;
const SUB_CH = 6.1;
export const LABEL_CH = 6.3;

function usableWidth(shape: NodeShape, w: number): number {
  return shape === 'diamond' ? w * 0.5 : w - SHAPE_BASE[shape].pad * 2;
}

function wrapWords(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    if (!cur) cur = word;
    else if ((cur + ' ' + word).length <= maxChars) cur += ' ' + word;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function fitChars(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, Math.max(1, max - 1)).trimEnd() + '…';
}

function clampWords(text: string, n: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  return words.length > n ? words.slice(0, n).join(' ') + '…' : words.join(' ');
}

export function measureNode(n: DiagramNodeInput): { w: number; h: number; lines: string[]; subLine?: string } {
  const base = SHAPE_BASE[n.shape];
  const sub = n.sub ? clampWords(n.sub.trim(), 5) : undefined;
  const cap = n.shape === 'diamond' ? 236 : 248;
  let w = base.w;
  let lines: string[] = [n.label];
  for (;;) {
    const u = usableWidth(n.shape, w);
    lines = wrapWords(n.label, Math.max(6, Math.floor(u / TITLE_CH)));
    const longestFits = lines.every((l) => l.length * TITLE_CH <= u + 0.5);
    const subFits = !sub || sub.length * SUB_CH <= u;
    if ((lines.length <= 2 && longestFits && subFits) || w >= cap) break;
    w += 8;
  }
  const u = usableWidth(n.shape, w);
  const maxTitle = Math.floor(u / TITLE_CH);
  let finalLines = lines.slice(0, 2);
  if (lines.length > 2) finalLines[1] = lines.slice(1).join(' ');
  finalLines = finalLines.map((l) => fitChars(l, maxTitle));
  const subLine = sub ? fitChars(sub, Math.floor(u / SUB_CH)) : undefined;
  const extra = (finalLines.length - 1) * (n.shape === 'diamond' ? 18 : 15);
  const h = base.h + extra - (subLine ? 0 : n.shape === 'diamond' ? 8 : 12);
  return { w: Math.ceil(w / 4) * 4, h: Math.round(h), lines: finalLines, subLine };
}

// ---------------------------------------------------------------------------
// Snake layout
// ---------------------------------------------------------------------------

const GROUP_PAD_X = 18;
const GROUP_PAD_TOP = 44;
const GROUP_PAD_BOTTOM = 18;
const CELL_GAP_X = 64;
const CELL_GAP_Y = 40;
const UNIT_GAP_X = 64;
const ROW_GAP_Y = 76;
const LANE_GAP = 28;

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

interface Anchorable {
  box: Box;
  shape?: NodeShape;
}

export function anchorPoint(a: Anchorable, side: Side): Pt {
  const { x, y, w, h } = a.box;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const insetX = a.shape === 'parallelogram' ? PARA_SKEW / 2 : 0;
  const insetB = a.shape === 'document' ? DOC_WAVE : 0;
  if (side === 'left') return [x + insetX, cy];
  if (side === 'right') return [x + w - insetX, cy];
  if (side === 'top') return [cx, y];
  return [cx, y + h - insetB];
}

function orth(p1: Pt, s1: Side, p2: Pt, s2: Side): Pt[] {
  const h1 = s1 === 'left' || s1 === 'right';
  const h2 = s2 === 'left' || s2 === 'right';
  if (h1 && h2) {
    if (Math.abs(p1[1] - p2[1]) < 1) return [p1, p2];
    const mx = (p1[0] + p2[0]) / 2;
    return [p1, [mx, p1[1]], [mx, p2[1]], p2];
  }
  if (!h1 && !h2) {
    if (Math.abs(p1[0] - p2[0]) < 1) return [p1, p2];
    const my = (p1[1] + p2[1]) / 2;
    return [p1, [p1[0], my], [p2[0], my], p2];
  }
  if (!h1 && h2) return [p1, [p1[0], p2[1]], p2];
  return [p1, [p2[0], p1[1]], p2];
}

function straightOrZ(A: Anchorable, sa: Side, B: Anchorable, sb: Side): Pt[] {
  const p1 = anchorPoint(A, sa);
  const p2 = anchorPoint(B, sb);
  const horizontal = sa === 'left' || sa === 'right';
  const b = B.box;
  if (horizontal && Math.abs(p1[1] - p2[1]) < 14 && p1[1] > b.y + 6 && p1[1] < b.y + b.h - 6) {
    return [p1, [p2[0], p1[1]]];
  }
  if (!horizontal && Math.abs(p1[0] - p2[0]) < 14 && p1[0] > b.x + 6 && p1[0] < b.x + b.w - 6) {
    return [p1, [p1[0], p2[1]]];
  }
  return orth(p1, sa, p2, sb);
}

function contains(outer: Box, inner: Box): boolean {
  const cx = inner.x + inner.w / 2;
  const cy = inner.y + inner.h / 2;
  return cx > outer.x && cx < outer.x + outer.w && cy > outer.y && cy < outer.y + outer.h;
}

function segmentHits(p: Pt, q: Pt, r: Box): boolean {
  const s = 3;
  const minX = Math.min(p[0], q[0]);
  const maxX = Math.max(p[0], q[0]);
  const minY = Math.min(p[1], q[1]);
  const maxY = Math.max(p[1], q[1]);
  return maxX > r.x + s && minX < r.x + r.w - s && maxY > r.y + s && minY < r.y + r.h - s;
}

function laneRoute(A: Anchorable, B: Anchorable, lane: 'above' | 'below', obstacles: Box[], stackIdx = 0): Pt[] {
  const a = A.box;
  const b = B.box;
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x + a.w, b.x + b.w);
  const top = Math.min(a.y, b.y);
  const bot = Math.max(a.y + a.h, b.y + b.h);
  const band = obstacles.filter((o) => o.x < maxX && o.x + o.w > minX && o.y < bot && o.y + o.h > top);
  const offset = LANE_GAP + stackIdx * 28;
  if (lane === 'below') {
    const ly = Math.max(bot, ...band.map((o) => o.y + o.h)) + offset;
    const p1 = anchorPoint(A, 'bottom');
    const p2 = anchorPoint(B, 'bottom');
    return [p1, [p1[0], ly], [p2[0], ly], p2];
  }
  const ly = Math.min(top, ...band.map((o) => o.y)) - offset;
  const p1 = anchorPoint(A, 'top');
  const p2 = anchorPoint(B, 'top');
  return [p1, [p1[0], ly], [p2[0], ly], p2];
}

function autoRoute(A: Anchorable, B: Anchorable): Pt[] {
  const a = A.box;
  const b = B.box;
  const vOverlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const hOverlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const dxR = b.x - (a.x + a.w);
  const dxL = a.x - (b.x + b.w);
  const dyD = b.y - (a.y + a.h);
  const dyU = a.y - (b.y + b.h);
  const acx = a.x + a.w / 2;

  if (vOverlap > 0 && dxR > 0) return straightOrZ(A, 'right', B, 'left');
  if (vOverlap > 0 && dxL > 0) return straightOrZ(A, 'left', B, 'right');
  if (hOverlap > 0 && dyD > 0) return straightOrZ(A, 'bottom', B, 'top');
  if (hOverlap > 0 && dyU > 0) return straightOrZ(A, 'top', B, 'bottom');
  if (dyD > 0) {
    if (b.x > acx + 8) return orth(anchorPoint(A, 'bottom'), 'bottom', anchorPoint(B, 'left'), 'left');
    if (b.x + b.w < acx - 8) return orth(anchorPoint(A, 'bottom'), 'bottom', anchorPoint(B, 'right'), 'right');
    return straightOrZ(A, 'bottom', B, 'top');
  }
  if (dyU > 0) {
    if (b.x > acx + 8) return orth(anchorPoint(A, 'top'), 'top', anchorPoint(B, 'left'), 'left');
    if (b.x + b.w < acx - 8) return orth(anchorPoint(A, 'top'), 'top', anchorPoint(B, 'right'), 'right');
    return straightOrZ(A, 'top', B, 'bottom');
  }
  if (dxR > 0) return straightOrZ(A, 'right', B, 'left');
  if (dxL > 0) return straightOrZ(A, 'left', B, 'right');
  return [anchorPoint(A, 'right'), anchorPoint(B, 'left')];
}

function cleanPoints(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (!last || Math.abs(last[0] - p[0]) > 0.5 || Math.abs(last[1] - p[1]) > 0.5) out.push(p);
  }
  for (let i = out.length - 2; i >= 1; i--) {
    const [a, b, c] = [out[i - 1], out[i], out[i + 1]];
    const collinear = (Math.abs(a[0] - b[0]) < 0.5 && Math.abs(b[0] - c[0]) < 0.5) || (Math.abs(a[1] - b[1]) < 0.5 && Math.abs(b[1] - c[1]) < 0.5);
    if (collinear) out.splice(i, 1);
  }
  return out;
}

function pickLabelMid(pts: Pt[], label: string, nodes: Box[]): Pt | undefined {
  const lw = Math.max(26, label.length * LABEL_CH + 14);
  const candidates: Array<{ pt: Pt; len: number; clear: boolean; centerBias: number }> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.abs(pts[i + 1][0] - pts[i][0]) + Math.abs(pts[i + 1][1] - pts[i][1]);
    if (len < 1) continue;
    for (const t of [0.5, 0.35, 0.65]) {
      const pt: Pt = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
      const lx = pt[0] - lw / 2;
      const ly = pt[1] - 10;
      const clear = !nodes.some((n) => lx < n.x + n.w && lx + lw > n.x && ly < n.y + n.h && ly + 20 > n.y);
      candidates.push({ pt, len, clear, centerBias: t === 0.5 ? 1 : 0 });
    }
  }
  const clearOnes = candidates.filter((c) => c.clear);
  const pool = clearOnes.length ? clearOnes : candidates;
  pool.sort((a, b) => b.len - a.len || b.centerBias - a.centerBias);
  return pool[0]?.pt;
}

export function roundedPath(pts: Pt[], r = 8): string {
  if (pts.length < 2) return '';
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[i + 1];
    const l1 = Math.hypot(cx - px, cy - py);
    const l2 = Math.hypot(nx - cx, ny - cy);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const inX = cx - ((cx - px) / (l1 || 1)) * rr;
    const inY = cy - ((cy - py) / (l1 || 1)) * rr;
    const outX = cx + ((nx - cx) / (l2 || 1)) * rr;
    const outY = cy + ((ny - cy) / (l2 || 1)) * rr;
    d += ` L ${inX} ${inY} Q ${cx} ${cy} ${outX} ${outY}`;
  }
  const last = pts[pts.length - 1];
  return d + ` L ${last[0]} ${last[1]}`;
}

export function layoutDiagram(input: DiagramInput): PaperDiagramSpec {
  const sized = new Map<string, DiagramNodeInput & ReturnType<typeof measureNode>>();
  for (const n of input.nodes) sized.set(n.id, { ...n, ...measureNode(n) });

  const cellGapX = input.cellGapX ?? CELL_GAP_X;
  const measured = input.units.map((u) => {
    const grouped = Boolean(u.label);
    const nCols = Math.max(1, ...u.rows.map((r) => r.length));
    const colW = new Array<number>(nCols).fill(0);
    const rowH = new Array<number>(u.rows.length).fill(0);
    u.rows.forEach((row, r) =>
      row.forEach((id, c) => {
        const s = id ? sized.get(id) : undefined;
        if (!s) return;
        colW[c] = Math.max(colW[c], s.w);
        rowH[r] = Math.max(rowH[r], s.h);
      })
    );
    const innerW = sum(colW) + cellGapX * (nCols - 1);
    const innerH = sum(rowH) + CELL_GAP_Y * (u.rows.length - 1);
    let w = grouped ? innerW + GROUP_PAD_X * 2 : innerW;
    if (grouped) w = Math.max(w, Math.ceil((u.label!.length * 7.6 + 48) / 4) * 4);
    const h = grouped ? innerH + GROUP_PAD_TOP + GROUP_PAD_BOTTOM : innerH;
    return { input: u, grouped, colW, rowH, innerW, w, h };
  });

  const unitGapX = input.unitGapX ?? UNIT_GAP_X;
  const maxRow = input.maxRowWidth ?? 1000;
  const rows: Array<typeof measured> = [];
  let cur: typeof measured = [];
  let curW = 0;
  for (const m of measured) {
    const add = (cur.length ? unitGapX : 0) + m.w;
    if (cur.length && curW + add > maxRow) {
      rows.push(cur);
      cur = [m];
      curW = m.w;
    } else {
      cur.push(m);
      curW += add;
    }
  }
  if (cur.length) rows.push(cur);
  const rowWidths = rows.map((r) => sum(r.map((u) => u.w)) + unitGapX * (r.length - 1));

  const nodes: LaidNode[] = [];
  const groups: LaidGroup[] = [];
  let order = 0;
  let y = 0;
  let startX = 0;
  let turnRight = 0;

  const placeUnit = (m: (typeof measured)[number], ux: number, uy: number) => {
    const originX = ux + (m.grouped ? GROUP_PAD_X + (m.w - GROUP_PAD_X * 2 - m.innerW) / 2 : 0);
    const originY = uy + (m.grouped ? GROUP_PAD_TOP : 0);
    if (m.grouped) groups.push({ id: m.input.id, label: m.input.label!, x: ux, y: uy, w: m.w, h: m.h, order: order++ });
    m.input.rows.forEach((row, r) =>
      row.forEach((id, c) => {
        const s = id ? sized.get(id) : undefined;
        if (!s) return;
        const cellX = originX + sum(m.colW.slice(0, c)) + c * cellGapX;
        const cellY = originY + sum(m.rowH.slice(0, r)) + r * CELL_GAP_Y;
        nodes.push({
          ...s,
          x: Math.round(cellX + (m.colW[c] - s.w) / 2),
          y: Math.round(cellY + (m.rowH[r] - s.h) / 2),
          groupId: m.grouped ? m.input.id : undefined,
          order: order++,
        });
      })
    );
  };

  rows.forEach((row, ri) => {
    const rowH = Math.max(...row.map((u) => u.h));
    if (ri % 2 === 0) {
      let x = startX;
      for (const u of row) {
        placeUnit(u, x, y + (rowH - u.h) / 2);
        x += u.w + unitGapX;
      }
      turnRight = x - unitGapX;
    } else {
      let x = Math.max(turnRight, rowWidths[ri]);
      for (const u of row) {
        x -= u.w;
        placeUnit(u, x, y + (rowH - u.h) / 2);
        x -= unitGapX;
      }
      startX = x + unitGapX;
    }
    y += rowH + ROW_GAP_Y;
  });

  // Routing
  const anchors = new Map<string, Anchorable>();
  for (const n of nodes) anchors.set(n.id, { box: n, shape: n.shape });
  for (const g of groups) anchors.set(g.id, { box: g });
  const allBoxes: Box[] = [...nodes, ...groups];

  const edges: LaidEdge[] = [];
  let aboveLanes = 0;
  let belowLanes = 0;
  input.edges.forEach((e, i) => {
    const A = anchors.get(e.from);
    const B = anchors.get(e.to);
    if (!A || !B) return;
    let pts: Pt[];
    const vOverlap = Math.min(A.box.y + A.box.h, B.box.y + B.box.h) - Math.max(A.box.y, B.box.y);
    if (e.fromSide && e.toSide) {
      pts = orth(anchorPoint(A, e.fromSide), e.fromSide, anchorPoint(B, e.toSide), e.toSide);
    } else if (e.lane || (e.dashed && vOverlap > 0)) {
      const side = e.lane ?? 'below';
      const idx = side === 'above' ? aboveLanes++ : belowLanes++;
      pts = laneRoute(A, B, side, allBoxes, idx);
    } else {
      pts = autoRoute(A, B);
      // Detour if the direct path would cross an unrelated shape
      const obstacles = allBoxes.filter((o) => o !== A.box && o !== B.box && !contains(o, A.box) && !contains(o, B.box));
      const clean = cleanPoints(pts);
      const hits = clean.some((p, k) => k < clean.length - 1 && obstacles.some((o) => segmentHits(p, clean[k + 1], o)));
      if (hits) pts = laneRoute(A, B, 'below', allBoxes, belowLanes++);
    }
    const points = cleanPoints(pts);
    edges.push({
      id: e.id ?? `e${i}-${e.from}-${e.to}`,
      from: e.from,
      to: e.to,
      label: e.label,
      dashed: Boolean(e.dashed),
      points,
      labelAt: e.label ? pickLabelMid(points, e.label, nodes) : undefined,
    });
  });

  // Bounds
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const grow = (x: number, yy: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, yy);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, yy);
  };
  for (const b of allBoxes) {
    grow(b.x, b.y);
    grow(b.x + b.w, b.y + b.h);
  }
  for (const e of edges) {
    for (const p of e.points) grow(p[0], p[1]);
    if (e.label && e.labelAt) {
      const lw = e.label.length * LABEL_CH + 14;
      grow(e.labelAt[0] - lw / 2, e.labelAt[1] - 10);
      grow(e.labelAt[0] + lw / 2, e.labelAt[1] + 10);
    }
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 100;
    maxY = 100;
  }

  return {
    id: input.id,
    title: input.title,
    caption: input.caption,
    nodes,
    groups,
    edges,
    steps: input.steps,
    bounds: { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
  };
}

// ---------------------------------------------------------------------------
// Mermaid flowchart -> paper figure
// ---------------------------------------------------------------------------

function inferShape(text: string, bracket: string, isSource: boolean, isSink: boolean): NodeShape {
  if (bracket === '([' || bracket === '((') return 'stadium';
  if (bracket === '[(') return 'cylinder';
  if (bracket === '{{') return 'hexagon';
  if (bracket === '{') return 'diamond';
  if (bracket === '[/' || bracket === '[\\') return 'parallelogram';
  const t = text.toLowerCase();
  if (/\?|\b(decision|decide|route|router|routing|gating|threshold|whether|validate|verify)\b/.test(t)) return 'diamond';
  if (/\b(dataset|database|db|store|storage|cache|corpus|repo|repository|warehouse|lake|knowledge base|registry)\b/.test(t)) return 'cylinder';
  if (/\b(template|report|log|spec|schema|document|readme|markdown|notebook)\b/.test(t)) return 'document';
  if (/\b(norm|normalize|normalization|preprocess\w*|clean\w*|config\w*|calibrat\w*|setup|install|prepare|standardi\w*)\b/.test(t)) return 'hexagon';
  if (/\b(token|tokens|embeddings?|vectors?|features?|csv|json|logits|predictions?|tensor|file)\b/.test(t)) return 'parallelogram';
  if (isSource || isSink) return 'stadium';
  return 'process';
}

function inferTone(text: string, isSource: boolean, isSink: boolean): NodeTone {
  const t = text.toLowerCase();
  if (/\b(conflict|gate|gating|norm\w*|relu|gelu|softmax|residual|check\w*|valid\w*|verif\w*|route\w*|decision|guard\w*|threshold)\b/.test(t)) return 'gate';
  if (/\b(dataset|database|db|store|storage|cache|corpus|csv|artifact|repo\w*|disk|table|log|commit|remote)\b/.test(t)) return 'data';
  if (/\b(analy\w*|eda|explor\w*|inspect\w*|pars\w*|profil\w*|lexer|debug\w*|trace)\b/.test(t)) return 'analysis';
  if (/\b(clean\w*|process\w*|preprocess\w*|augment\w*|filter\w*|transform\w*|install\w*|setup|build|package\w*|staging)\b/.test(t)) return 'processing';
  if (/\b(feature\w*|encod\w*|embed\w*|token\w*|vector\w*|represent\w*|projection|rope|position\w*|markdown)\b/.test(t)) return 'feature';
  if (/\b(model\w*|attention|neural|train\w*|layer\w*|llm|transformer|network|compute|gpu|cuda|torch|optimi\w*|agent|mlp|conv\w*|kernel)\b/.test(t)) return 'model';
  if (/\b(ensemble|serv\w*|deploy\w*|api|response|output|result|answer|predict\w*|submission|endpoint)\b/.test(t)) return 'serving';
  if (isSource) return 'data';
  if (isSink) return 'serving';
  return 'model';
}

function splitLabel(raw: string): { title: string; sub?: string } {
  const text = raw
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\\n/g, '\n')
    .replace(/<[^>]+>/g, '');
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/^-{2,}$/.test(l));
  return { title: lines[0] || 'Node', sub: lines.slice(1).join(' · ') || undefined };
}

const BRACKETS: Array<[string, string]> = [
  ['([', '])'],
  ['[(', ')]'],
  ['[[', ']]'],
  ['{{', '}}'],
  ['((', '))'],
  ['[/', '/]'],
  ['[\\', '\\]'],
  ['[/', '\\]'],
  ['[\\', '/]'],
  ['[', ']'],
  ['(', ')'],
  ['{', '}'],
  ['>', ']'],
];

function parseNodeToken(token: string): { id: string; label?: string; bracket: string } | null {
  const t = token.trim().replace(/;$/, '').replace(/:::\w+$/, '');
  const m = t.match(/^([A-Za-z0-9_.-]+)\s*([\s\S]*)$/);
  if (!m) return null;
  const id = m[1];
  const rest = m[2].trim();
  if (!rest) return { id, bracket: '' };
  for (const [open, close] of BRACKETS) {
    if (rest.startsWith(open) && rest.endsWith(close) && rest.length >= open.length + close.length) {
      return { id, label: rest.slice(open.length, rest.length - close.length), bracket: open };
    }
  }
  return null;
}

function cleanEdgeLabel(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return undefined;
  return fitChars(cleaned, 18);
}

function compileSequenceToPaperSpec(lines: string[]): PaperDiagramSpec | null {
  const participants = new Map<string, { id: string; label: string; order: number }>();
  const messages: Array<{ from: string; to: string; label: string; pill: string; dashed: boolean }> = [];
  let seq = 0;

  const toKey = (rawName: string) => rawName.trim().replace(/[^A-Za-z0-9_.-]+/g, '_');

  const ensureParticipant = (rawName: string, aliasLabel?: string) => {
    const cleanRaw = rawName.trim();
    if (!cleanRaw) return '';
    const key = toKey(cleanRaw);
    const existing = participants.get(key);
    if (!existing) {
      participants.set(key, { id: key, label: (aliasLabel || cleanRaw).trim(), order: seq++ });
    } else if (aliasLabel && existing.label === cleanRaw) {
      existing.label = aliasLabel.trim();
    }
    return key;
  };

  for (const line of lines.slice(1)) {
    if (/^(?:Note|rect|loop|alt|else|opt|par|and|critical|break|end|autonumber|activate|deactivate)\b/i.test(line)) {
      continue;
    }
    const pMatch = line.match(/^(?:participant|actor)\s+(.+?)(?:\s+as\s+(.+))?$/i);
    if (pMatch) {
      ensureParticipant(pMatch[1], pMatch[2]);
      continue;
    }
    const msgMatch = line.match(
      /^(.+?)\s*(-->>|->>|-->|->|--x|-x|--\)|-\))\s*[+-]?([^:]+?)\s*:\s*(.*)$/
    );
    if (msgMatch) {
      const [, fromRaw, arrow, toRaw, rawMsg] = msgMatch;
      const from = ensureParticipant(fromRaw);
      const to = ensureParticipant(toRaw);
      if (!from || !to) continue;
      const fullLabel = rawMsg.trim().replace(/^["']|["']$/g, '') || 'message';
      messages.push({
        from,
        to,
        label: fullLabel,
        pill: cleanEdgeLabel(fullLabel) || 'msg',
        dashed: arrow.startsWith('--'),
      });
    }
  }

  const ids = Array.from(participants.keys());
  if (ids.length < 2 || messages.length === 0) return null;

  const nodes: DiagramNodeInput[] = ids.map((id, idx) => {
    const p = participants.get(id)!;
    const { title, sub } = splitLabel(p.label);
    const isFirst = idx === 0;
    const isLast = idx === ids.length - 1;
    const text = `${title} ${sub ?? ''}`;
    const tone = inferTone(text, isFirst, isLast);
    const shape = inferShape(text, '', isFirst, isLast);
    const sent = messages.filter((m) => m.from === id).map((m) => m.label);
    const received = messages.filter((m) => m.to === id).map((m) => m.label);
    return {
      id,
      label: title,
      sub,
      shape,
      tone,
      detail: {
        category: `Sequence · ${TONE_STYLES[tone].label}`,
        intuition: `${title} participates in this workflow (${sent.length} outgoing, ${received.length} incoming).`,
        io: `${received.length ? received.slice(0, 3).join(', ') : 'origin'} → ${sent.length ? sent.slice(0, 3).join(', ') : 'endpoint'}`,
      },
    };
  });

  const units: DiagramUnitInput[] = ids.map((id) => ({ id: `seq-${id}`, rows: [[id]] }));
  // Deduplicate self-loops from arrows (keep them in Walkthrough steps!) and stagger parallel messages cleanly
  const edges: DiagramEdgeInput[] = [];
  const pairCount = new Map<string, number>();
  messages.forEach((m, idx) => {
    if (m.from === m.to) return;
    const fromIdx = participants.get(m.from)!.order;
    const toIdx = participants.get(m.to)!.order;
    const isReturn = toIdx < fromIdx;
    const isSkip = Math.abs(toIdx - fromIdx) > 1;
    const pairKey = `${m.from}->${m.to}`;
    const seen = pairCount.get(pairKey) ?? 0;
    pairCount.set(pairKey, seen + 1);
    const lane: 'above' | 'below' | undefined =
      isReturn ? 'below' : isSkip || seen > 0 ? 'above' : undefined;
    edges.push({
      id: `sq-${idx}`,
      from: m.from,
      to: m.to,
      label: m.pill,
      dashed: m.dashed || isReturn,
      lane,
    });
  });

  const steps: DiagramStep[] = messages.map((m, idx) => ({
    title: `Step ${idx + 1}: ${m.label}`,
    description: `${participants.get(m.from)!.label} sends "${m.label}" to ${participants.get(m.to)!.label}.`,
    nodes: m.from === m.to ? [m.from] : [m.from, m.to],
    edges: m.from === m.to ? undefined : [`sq-${idx}`],
  }));

  const firstTitle = participants.get(ids[0])!.label;
  const lastTitle = participants.get(ids[ids.length - 1])!.label;

  const maxFwdLabelLen = Math.max(
    6,
    ...edges.filter((e) => !e.lane && e.label).map((e) => (e.label || '').length)
  );
  const dynamicGap = Math.max(92, Math.min(160, Math.ceil(maxFwdLabelLen * LABEL_CH + 34)));

  return layoutDiagram({
    id: `seq-${ids.length}-${messages.length}-${ids.join('').slice(0, 20)}`,
    title: `${firstTitle} → ${lastTitle} workflow`,
    caption: `Sequence flow across ${ids.length} stages (${messages.length} operations). Solid arrows show forward operations; dashed lanes show return or sync steps.`,
    maxRowWidth: Math.max(1220, ids.length * (170 + dynamicGap)),
    unitGapX: dynamicGap,
    nodes,
    units,
    edges,
    steps,
  });
}

function compileClassToPaperSpec(lines: string[]): PaperDiagramSpec | null {
  const classes = new Map<string, { members: string[] }>();
  const rels: Array<{ from: string; to: string; label: string; dashed: boolean }> = [];
  let curClass: string | null = null;

  for (const line of lines.slice(1)) {
    const startCls = line.match(/^class\s+([A-Za-z0-9_]+)\s*\{?$/);
    if (startCls) {
      const name = startCls[1];
      if (!classes.has(name)) classes.set(name, { members: [] });
      curClass = line.includes('{') ? name : null;
      continue;
    }
    if (line === '}') {
      curClass = null;
      continue;
    }
    if (curClass) {
      classes.get(curClass)!.members.push(line.replace(/^[+\-#~]\s*/, ''));
      continue;
    }
    const rel = line.match(/^([A-Za-z0-9_]+)\s*(<\|--|--\|>|\*--|o--|-->|\.\.>)\s*([A-Za-z0-9_]+)(?:\s*:\s*(.+))?$/);
    if (rel) {
      const [, lhs, op, rhs, lbl] = rel;
      if (!classes.has(lhs)) classes.set(lhs, { members: [] });
      if (!classes.has(rhs)) classes.set(rhs, { members: [] });
      const label =
        cleanEdgeLabel(lbl) ||
        (op === '<|--' || op === '--|>' ? 'inherits' : op === '*--' ? 'contains' : 'uses');
      const from = op === '<|--' ? lhs : lhs;
      const to = rhs;
      rels.push({ from, to, label, dashed: op.includes('.') || op === '*--' });
    }
  }

  const ids = Array.from(classes.keys());
  if (!ids.length) return null;

  const nodes: DiagramNodeInput[] = ids.map((id, idx) => {
    const members = classes.get(id)!.members;
    const tone = inferTone(id, idx === 0, false);
    const sub = members.length ? `${members.length} members` : 'class';
    return {
      id,
      label: id,
      sub,
      shape: idx === 0 ? 'hexagon' : 'process',
      tone,
      detail: {
        category: `Class · ${TONE_STYLES[tone].label}`,
        intuition: members.length ? `Interface: ${members.join(', ')}` : `Class ${id}`,
      },
    };
  });

  const root = ids[0];
  const children = ids.slice(1);
  const units: DiagramUnitInput[] = [
    { id: 'cls-root', rows: [[root]] },
    ...(children.length
      ? [{ id: 'cls-sub', label: 'Implementations', rows: [children] }]
      : []),
  ];

  const edges: DiagramEdgeInput[] = rels.map((r, i) => ({
    id: `cl-${i}`,
    from: r.from,
    to: r.to,
    label: r.label,
    dashed: r.dashed,
    lane: r.dashed ? 'below' : undefined,
  }));

  return layoutDiagram({
    id: `cls-${ids.length}-${ids.join('').slice(0, 18)}`,
    title: `${root} class hierarchy`,
    caption: `Object hierarchy rooted at ${root} with ${children.length} derived or composed classes.`,
    maxRowWidth: 1120,
    unitGapX: 100,
    cellGapX: 64,
    nodes,
    units,
    edges,
    steps: ids.map((id, i) => ({
      title: `Class ${i + 1}: ${id}`,
      description: classes.get(id)!.members.length
        ? `${id} defines: ${classes.get(id)!.members.join(', ')}.`
        : `${id} in the class hierarchy.`,
      nodes: [id],
    })),
  });
}

function compileTimelineToPaperSpec(lines: string[]): PaperDiagramSpec | null {
  let title = 'Historical timeline';
  const items: Array<{ period: string; name: string; desc: string }> = [];

  for (const line of lines.slice(1)) {
    const tMatch = line.match(/^title\s+(.+)$/i);
    if (tMatch) {
      title = tMatch[1].trim();
      continue;
    }
    const parts = line.split(/\s*:\s*/).filter(Boolean);
    if (parts.length >= 2) {
      items.push({
        period: parts[0],
        name: parts[1],
        desc: parts.slice(2).join(' — '),
      });
    }
  }
  if (!items.length) return null;

  const toneSeq: NodeTone[] = ['data', 'processing', 'feature', 'gate', 'model', 'serving'];
  const nodes: DiagramNodeInput[] = items.map((it, idx) => {
    const tone = toneSeq[idx % toneSeq.length];
    return {
      id: `tl-${idx}`,
      label: it.name,
      sub: it.period,
      shape: idx === 0 ? 'stadium' : idx === items.length - 1 ? 'stadium' : 'process',
      tone,
      detail: {
        category: `Milestone · ${it.period}`,
        intuition: it.desc || `${it.name} (${it.period})`,
      },
    };
  });

  const edges: DiagramEdgeInput[] = items.slice(0, -1).map((_, i) => ({
    id: `tle-${i}`,
    from: `tl-${i}`,
    to: `tl-${i + 1}`,
  }));

  return layoutDiagram({
    id: `tl-${items.length}-${title.slice(0, 18).replace(/\W+/g, '')}`,
    title,
    caption: `Chronological progression across ${items.length} milestones from ${items[0].period} to ${items[items.length - 1].period}.`,
    maxRowWidth: 1080,
    nodes,
    units: nodes.map((n) => ({ id: `u-${n.id}`, rows: [[n.id]] })),
    edges,
    steps: items.map((it, i) => ({
      title: `${it.period}: ${it.name}`,
      description: it.desc || `Key milestone: ${it.name}.`,
      nodes: [`tl-${i}`],
    })),
  });
}

function compileQuadrantToPaperSpec(lines: string[]): PaperDiagramSpec | null {
  let title = 'Prioritization matrix';
  const quadNames: Record<number, string> = {
    1: 'Quadrant 1',
    2: 'Quadrant 2',
    3: 'Quadrant 3',
    4: 'Quadrant 4',
  };
  const points: Array<{ label: string; x: number; y: number; q: number }> = [];

  for (const line of lines.slice(1)) {
    const tMatch = line.match(/^title\s+(.+)$/i);
    if (tMatch) {
      title = tMatch[1].trim();
      continue;
    }
    const qMatch = line.match(/^quadrant-([1-4])\s+(.+)$/i);
    if (qMatch) {
      quadNames[Number(qMatch[1])] = qMatch[2].trim();
      continue;
    }
    const ptMatch = line.match(/^["']?([^"':]+)["']?\s*:\s*\[\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\]$/);
    if (ptMatch) {
      const x = Number.parseFloat(ptMatch[2]);
      const y = Number.parseFloat(ptMatch[3]);
      const q = x >= 0.5 && y >= 0.5 ? 1 : x < 0.5 && y >= 0.5 ? 2 : x < 0.5 && y < 0.5 ? 3 : 4;
      points.push({ label: ptMatch[1].trim(), x, y, q });
    }
  }
  if (!points.length) return null;

  const qTone: Record<number, NodeTone> = { 1: 'processing', 2: 'feature', 3: 'data', 4: 'gate' };
  const nodes: DiagramNodeInput[] = points.map((p, idx) => ({
    id: `qp-${idx}`,
    label: p.label,
    sub: `x=${p.x.toFixed(2)}, y=${p.y.toFixed(2)}`,
    shape: p.q === 1 ? 'stadium' : p.q === 2 ? 'diamond' : 'process',
    tone: qTone[p.q],
    detail: {
      category: quadNames[p.q],
      intuition: `Placed in "${quadNames[p.q]}" (feasibility=${p.x}, impact=${p.y}).`,
    },
  }));

  const byQ = (q: number) => points.map((_, idx) => (points[idx].q === q ? `qp-${idx}` : null)).filter((x): x is string => Boolean(x));
  const units: DiagramUnitInput[] = [1, 2, 4, 3]
    .filter((q) => byQ(q).length > 0)
    .map((q) => ({ id: `gq-${q}`, label: quadNames[q], rows: byQ(q).map((id) => [id]) }));

  return layoutDiagram({
    id: `quad-${points.length}-${title.slice(0, 16).replace(/\W+/g, '')}`,
    title,
    caption: `2×2 evaluation matrix grouping ${points.length} candidates across feasibility and impact quadrants.`,
    maxRowWidth: 1080,
    nodes,
    units,
    edges: [],
    steps: units.map((u, idx) => ({
      title: `Group ${idx + 1}: ${u.label}`,
      description: `Candidates categorized under "${u.label}".`,
      nodes: u.rows.flat().filter((x): x is string => Boolean(x)),
    })),
  });
}

function compileStateToPaperSpec(lines: string[]): PaperDiagramSpec | null {
  const states = new Map<string, string>();
  const transitions: Array<{ from: string; to: string; label?: string }> = [];
  const normId = (raw: string, isSource: boolean) => {
    if (raw === '[*]') return isSource ? '__start__' : '__end__';
    return raw.replace(/[^A-Za-z0-9_-]/g, '_');
  };

  for (const line of lines.slice(1)) {
    const descMatch = line.match(/^state\s+"([^"]+)"\s+as\s+([A-Za-z0-9_.-]+)$/i);
    if (descMatch) {
      states.set(normId(descMatch[2], false), descMatch[1]);
      continue;
    }
    const trMatch = line.match(/^(\[\*\]|[A-Za-z0-9_.-]+)\s*-->\s*(\[\*\]|[A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$/);
    if (trMatch) {
      const from = normId(trMatch[1], true);
      const to = normId(trMatch[2], false);
      if (!states.has(from)) states.set(from, from === '__start__' ? 'Start' : trMatch[1]);
      if (!states.has(to)) states.set(to, to === '__end__' ? 'End' : trMatch[2]);
      transitions.push({ from, to, label: trMatch[3]?.trim() || undefined });
    }
  }

  const ids = Array.from(states.keys());
  if (ids.length < 2 || transitions.length === 0) return null;

  const nodes: DiagramNodeInput[] = ids.map((id, idx) => {
    const label = states.get(id)!;
    const isStart = id === '__start__' || idx === 0;
    const isEnd = id === '__end__' || idx === ids.length - 1;
    const tone = inferTone(label, isStart, isEnd);
    return {
      id,
      label,
      shape: isStart || isEnd ? 'stadium' : inferShape(label, '', false, false),
      tone,
      detail: {
        category: `State · ${TONE_STYLES[tone].label}`,
        intuition: `State "${label}" in the state machine.`,
      },
    };
  });

  const orderMap = new Map(ids.map((id, i) => [id, i]));
  const edges: DiagramEdgeInput[] = transitions.map((tr, i) => {
    const isBack = (orderMap.get(tr.to) ?? 0) <= (orderMap.get(tr.from) ?? 0);
    return {
      id: `st-${i}`,
      from: tr.from,
      to: tr.to,
      label: cleanEdgeLabel(tr.label),
      dashed: isBack,
      lane: isBack ? 'below' : undefined,
    };
  });

  const maxLbl = Math.max(0, ...edges.map((e) => (e.label || '').length));
  const dynGap = maxLbl > 0 ? Math.max(84, Math.min(148, Math.ceil(maxLbl * LABEL_CH + 28))) : UNIT_GAP_X;

  return layoutDiagram({
    id: `state-${ids.length}-${transitions.length}-${ids.join('').slice(0, 18)}`,
    title: 'State transition flow',
    caption: `State machine across ${ids.length} states and ${transitions.length} transitions.`,
    maxRowWidth: Math.max(1140, dynGap > 80 ? 1240 : 1140),
    unitGapX: dynGap,
    nodes,
    units: ids.map((id) => ({ id: `u-${id}`, rows: [[id]] })),
    edges,
    steps: transitions.map((tr, i) => ({
      title: `Transition ${i + 1}${tr.label ? `: ${tr.label}` : ''}`,
      description: `Moves from ${states.get(tr.from)} to ${states.get(tr.to)}.`,
      nodes: [tr.from, tr.to],
      edges: [`st-${i}`],
    })),
  });
}

/** Quote- and bracket-aware splitter so '---' or '-->' inside node labels never breaks a flowchart edge. */
function splitFlowchartArrows(line: string): { parts: string[]; ops: Array<{ op: string; label?: string }> } {
  const parts: string[] = [];
  const ops: Array<{ op: string; label?: string }> = [];
  let inQuote = false;
  let depth = 0;
  let last = 0;
  const opAt = /^\s*(<--+>|-\.+->|==+>|--\s+[^|>-][^>|]*?\s+-->|--+>|-{3,}|~~~)\s*(?:\|([^|]*)\|)?\s*/;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') {
      inQuote = !inQuote;
      continue;
    }
    if (inQuote) continue;
    if (ch === '[' || ch === '(' || ch === '{') {
      depth++;
      continue;
    }
    if (ch === ']' || ch === ')' || ch === '}') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0 && (ch === '-' || ch === '=' || ch === '~' || ch === '<' || ch === ' ')) {
      const slice = line.slice(i);
      const m = opAt.exec(slice);
      if (m && i >= last) {
        const prev = line.slice(last, i).trim();
        if (prev) {
          parts.push(prev);
          const inline = m[1].match(/^--\s+(.+?)\s+-->$/);
          ops.push({ op: m[1], label: (m[2] ?? inline?.[1])?.trim() || undefined });
          i += m[0].length - 1;
          last = i + 1;
        }
      }
    }
  }
  if (ops.length) parts.push(line.slice(last));
  return { parts, ops };
}

export function compileMermaidToPaperSpec(chart: string, figureTitle = 'Data flow'): PaperDiagramSpec | null {
  const lines = chart
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));
  if (!lines.length) return null;
  if (/^sequenceDiagram\b/i.test(lines[0])) {
    return compileSequenceToPaperSpec(lines);
  }
  if (/^stateDiagram(?:-v2)?\b/i.test(lines[0])) {
    return compileStateToPaperSpec(lines);
  }
  if (/^classDiagram\b/i.test(lines[0])) {
    return compileClassToPaperSpec(lines);
  }
  if (/^timeline\b/i.test(lines[0])) {
    return compileTimelineToPaperSpec(lines);
  }
  if (/^quadrantChart\b/i.test(lines[0])) {
    return compileQuadrantToPaperSpec(lines);
  }
  const header = lines[0].match(/^(?:graph|flowchart)\s*(TD|TB|BT|LR|RL)?/i);
  if (!header) return null;
  const direction = (header[1] || 'TD').toUpperCase() === 'LR' || (header[1] || '').toUpperCase() === 'RL' ? 'LR' : 'TB';

  const raw = new Map<string, { label: string; bracket: string; groupId?: string; seq: number }>();
  const rawEdges: Array<{ from: string; to: string; label?: string; dashed: boolean }> = [];
  const subgraphs = new Map<string, { label: string; members: string[] }>();
  const stack: string[] = [];
  let seq = 0;

  const register = (tok: { id: string; label?: string; bracket: string }) => {
    const group = stack[stack.length - 1];
    const existing = raw.get(tok.id);
    if (!existing) {
      raw.set(tok.id, { label: tok.label ?? tok.id, bracket: tok.bracket, groupId: group, seq: seq++ });
      if (group) subgraphs.get(group)!.members.push(tok.id);
    } else if (tok.label && existing.label === tok.id) {
      existing.label = tok.label;
      existing.bracket = tok.bracket;
    }
  };

  for (const line of lines.slice(1)) {
    if (/^(?:style|classDef|class|click|linkStyle|direction)\b/i.test(line)) continue;
    const sg = line.match(/^subgraph\s+(.+)$/i);
    if (sg) {
      const body = sg[1].trim();
      const withLabel = body.match(/^([A-Za-z0-9_.-]+)\s*\[\s*"?([^"\]]+)"?\s*\]$/);
      const id = withLabel ? withLabel[1] : body.replace(/[^A-Za-z0-9_-]+/g, '_');
      const label = (withLabel ? withLabel[2] : body).replace(/^["']|["']$/g, '').trim();
      if (!subgraphs.has(id)) subgraphs.set(id, { label, members: [] });
      stack.push(id);
      continue;
    }
    if (/^end$/i.test(line)) {
      stack.pop();
      continue;
    }
    const { parts, ops } = splitFlowchartArrows(line);
    if (ops.length) {
      const toks = parts.map(parseNodeToken);
      for (let i = 0; i < ops.length; i++) {
        const a = toks[i];
        const b = toks[i + 1];
        if (!a || !b) continue;
        register(a);
        register(b);
        if (ops[i].op === '~~~') continue;
        const lbl = cleanEdgeLabel(ops[i].label);
        rawEdges.push({ from: a.id, to: b.id, label: lbl, dashed: ops[i].op.includes('.') });
        if (ops[i].op.startsWith('<')) {
          rawEdges.push({ from: b.id, to: a.id, dashed: true });
        }
      }
      continue;
    }
    const solo = parseNodeToken(line);
    if (solo && solo.label !== undefined) register(solo);
  }
  if (!raw.size) return null;

  // Longest-path ranks (cycle safe)
  const ids = Array.from(raw.keys());
  const inDeg = new Map(ids.map((id) => [id, 0]));
  const outDeg = new Map(ids.map((id) => [id, 0]));
  const adj = new Map(ids.map((id) => [id, [] as string[]]));
  for (const e of rawEdges) {
    adj.get(e.from)!.push(e.to);
    inDeg.set(e.to, inDeg.get(e.to)! + 1);
    outDeg.set(e.from, outDeg.get(e.from)! + 1);
  }
  const rank = new Map<string, number>();
  const queue = ids.filter((id) => inDeg.get(id) === 0);
  if (!queue.length) queue.push(ids[0]);
  queue.forEach((id) => rank.set(id, 0));
  const visits = new Map<string, number>();
  while (queue.length) {
    const u = queue.shift()!;
    const v = (visits.get(u) ?? 0) + 1;
    visits.set(u, v);
    if (v > ids.length) continue;
    for (const w of adj.get(u)!) {
      const next = rank.get(u)! + 1;
      if ((rank.get(w) ?? -1) < next && next < ids.length) {
        rank.set(w, next);
        queue.push(w);
      }
    }
  }
  for (const id of ids) if (!rank.has(id)) rank.set(id, 0);

  const nodes: DiagramNodeInput[] = ids.map((id) => {
    const r = raw.get(id)!;
    const { title, sub } = splitLabel(r.label);
    const isSource = inDeg.get(id) === 0;
    const isSink = outDeg.get(id) === 0;
    const text = `${title} ${sub ?? ''}`;
    const incoming = rawEdges.filter((e) => e.to === id).map((e) => splitLabel(raw.get(e.from)!.label).title);
    const outgoing = rawEdges.filter((e) => e.from === id).map((e) => splitLabel(raw.get(e.to)!.label).title);
    const tone = inferTone(text, isSource, isSink);
    return {
      id,
      label: title,
      sub,
      shape: inferShape(text, r.bracket, isSource, isSink),
      tone,
      detail: {
        category: TONE_STYLES[tone].label,
        intuition: sub ? `${title}: ${sub}` : `${title} (stage ${rank.get(id)! + 1} of the flow).`,
        io: `${incoming.length ? incoming.join(', ') : 'entry point'} → ${outgoing.length ? outgoing.join(', ') : 'final output'}`,
      },
    };
  });

  // Units: one per subgraph (laid out in its own ranks), one per rank for loose nodes
  const units: Array<DiagramUnitInput & { minRank: number; seq: number }> = [];
  for (const [gid, g] of subgraphs) {
    if (!g.members.length) continue;
    const local = new Map<number, string[]>();
    for (const id of g.members) {
      const r = rank.get(id)!;
      if (!local.has(r)) local.set(r, []);
      local.get(r)!.push(id);
    }
    const ranks = Array.from(local.keys()).sort((a, b) => a - b).map((r) => local.get(r)!);
    let rows: Array<Array<string | null>>;
    if (direction === 'TB') rows = ranks;
    else {
      const height = Math.max(...ranks.map((r) => r.length));
      rows = Array.from({ length: height }, (_, j) => ranks.map((col) => col[j] ?? null));
    }
    units.push({ id: `grp-${gid}`, label: g.label, rows, minRank: Math.min(...g.members.map((id) => rank.get(id)!)), seq: raw.get(g.members[0])!.seq });
  }
  const loose = ids.filter((id) => !raw.get(id)!.groupId);
  const byRank = new Map<number, string[]>();
  for (const id of loose) {
    const r = rank.get(id)!;
    if (!byRank.has(r)) byRank.set(r, []);
    byRank.get(r)!.push(id);
  }
  for (const [r, members] of byRank) {
    units.push({ id: `rank-${r}`, rows: members.map((id) => [id]), minRank: r, seq: raw.get(members[0])!.seq });
  }
  units.sort((a, b) => a.minRank - b.minRank || a.seq - b.seq);

  const edges: DiagramEdgeInput[] = rawEdges.map((e, i) => ({
    id: `m${i}`,
    from: e.from,
    to: e.to,
    label: e.label,
    dashed: e.dashed || rank.get(e.to)! <= rank.get(e.from)!,
  }));

  const steps: DiagramStep[] = units.map((u, idx) => {
    const memberIds = u.rows.flat().filter((x): x is string => Boolean(x));
    const titles = memberIds.map((id) => nodes.find((n) => n.id === id)!.label);
    return {
      title: u.label ? `Stage ${idx + 1}: ${u.label}` : `Stage ${idx + 1}: ${titles.join(', ')}`,
      description:
        idx === 0
          ? `The flow starts at ${titles.join(', ')}.`
          : `Signals arrive at ${titles.join(', ')}${u.label ? ` inside "${u.label}"` : ''}.`,
      nodes: memberIds,
    };
  });

  const first = nodes.find((n) => inDeg.get(n.id) === 0)?.label ?? nodes[0].label;
  const lastNode = [...nodes].reverse().find((n) => outDeg.get(n.id) === 0)?.label ?? nodes[nodes.length - 1].label;
  const hasDashed = edges.some((e) => e.dashed);

  const maxLblLen = Math.max(0, ...edges.map((e) => (e.label || '').length));
  const dynGap = maxLblLen > 0 ? Math.max(76, Math.min(138, Math.ceil(maxLblLen * LABEL_CH + 26))) : UNIT_GAP_X;

  return layoutDiagram({
    id: `mmd-${ids.length}-${rawEdges.length}-${ids.join('').slice(0, 24)}`,
    title: figureTitle,
    caption: `${figureTitle} from ${first} to ${lastNode}.${hasDashed ? ' Dashed arrows mark feedback or skip paths.' : ''}`,
    maxRowWidth: Math.max(1060, dynGap > 80 ? 1180 : 1060),
    unitGapX: dynGap,
    cellGapX: dynGap,
    nodes: nodes.map(({ id, label, sub, shape, tone, detail }) => ({ id, label, sub, shape, tone, detail })),
    units: units.map(({ id, label, rows }) => ({ id, label, rows })),
    edges,
    steps,
  });
}

// ---------------------------------------------------------------------------
// Curated architecture figures
// ---------------------------------------------------------------------------

const node = (
  id: string,
  label: string,
  sub: string | undefined,
  shape: NodeShape,
  tone: NodeTone,
  detail: NodeDetail
): DiagramNodeInput => ({ id, label, sub, shape, tone, detail });

const solo = (id: string): DiagramUnitInput => ({ id: `u-${id}`, rows: [[id]] });

export const DASHBOARD_DIAGRAM = layoutDiagram({
  id: 'dashboard-architecture',
  title: 'AI engineering pipeline, Phases 1 to 19',
  caption:
    'The curriculum as one system. Foundations feed representations, a stacked transformer block computes context, and the agent loop retrieves, acts, and verifies before serving.',
  maxRowWidth: 1060,
  nodes: [
    node('math', 'Math & Tensors', 'Phases 1–2', 'cylinder', 'data', {
      category: 'Foundations · P1–P2',
      tensor: 'x ∈ ℝ^{B×d}',
      formula: '\\nabla_W \\mathcal{L} = \\frac{\\partial \\mathcal{L}}{\\partial z}\\, x^\\top',
      io: 'Raw measurements → differentiable tensors',
      intuition: 'Every model reduces to matrix products, chain-rule gradients, and probability.',
      linkTo: '/curriculum?phase=1',
    }),
    node('tok', 'Tokenizer', 'BPE subwords', 'parallelogram', 'feature', {
      category: 'Representation · P5',
      tensor: '[B, T] token IDs',
      io: 'Text → integer token IDs',
      intuition: 'Splits text into reusable subword units so any string maps to a fixed vocabulary.',
      linkTo: '/curriculum?phase=5',
    }),
    node('emb', 'Embeddings', 'tokens plus RoPE', 'parallelogram', 'feature', {
      category: 'Representation · P4–P6',
      tensor: '[B, T, d_model]',
      formula: 'h_0 = W_E[x] + \\text{RoPE}(pos)',
      io: 'Token IDs → dense vectors',
      intuition: 'Maps discrete tokens, patches, or audio frames into one continuous space.',
      linkTo: '/curriculum?phase=5',
    }),
    node('attn', 'Self-Attention', 'multi-head, causal', 'process', 'model', {
      category: 'Core compute · P7',
      tensor: '[B, h, T, d_k]',
      formula: '\\text{Attn}(Q,K,V) = \\text{softmax}\\!\\left(\\tfrac{QK^\\top}{\\sqrt{d_k}}\\right)V',
      io: 'Hidden states → contextual update',
      intuition: 'Each position compares its query with every key and mixes the matching values.',
      linkTo: '/curriculum?phase=7',
    }),
    node('add1', 'Add & Norm', 'RMSNorm', 'hexagon', 'gate', {
      category: 'Residual stream · P7',
      formula: 'h = x + \\text{Attn}(\\text{RMSNorm}(x))',
      io: 'x and Attn(x) → residual state h',
      intuition: 'Writes the update back onto the residual stream so gradients keep a clean path.',
      linkTo: '/curriculum?phase=7',
    }),
    node('ffn', 'Feed-Forward', 'SwiGLU MLP', 'process', 'model', {
      category: 'Core compute · P7–P10',
      tensor: '[B, T, 4·d_model]',
      formula: 'y = W_2(\\text{SiLU}(W_1 h) \\odot W_3 h)',
      io: 'Residual state → per-token features',
      intuition: 'A gated MLP applied per token. Most factual recall lives in these weights.',
      linkTo: '/curriculum?phase=10',
    }),
    node('add2', 'Add & Norm', 'residual stream', 'hexagon', 'gate', {
      category: 'Residual stream · P10',
      formula: 'y = h + \\text{FFN}(\\text{RMSNorm}(h))',
      io: 'h and FFN(h) → block output',
      intuition: 'The second residual merge. Stacking N of these blocks forms the decoder.',
      linkTo: '/curriculum?phase=10',
    }),
    node('store', 'Vector Store', 'hybrid RAG index', 'cylinder', 'data', {
      category: 'Retrieval · P11',
      formula: 's(q,d) = \\alpha \\cos(e_q, e_d) + (1-\\alpha)\\,\\text{BM25}(q,d)',
      io: 'Query → top-k grounded chunks',
      intuition: 'Dense and lexical search together recover the evidence the model should cite.',
      linkTo: '/curriculum?phase=11',
    }),
    node('agent', 'Agent Policy', 'MCP tool calls', 'process', 'model', {
      category: 'Agents · P13–P14',
      io: 'Context and tool schemas → action or draft',
      intuition: 'Plans the next step and calls typed MCP tools when outside action is needed.',
      linkTo: '/curriculum?phase=14',
    }),
    node('verify', 'Verified?', 'eval gate', 'diamond', 'gate', {
      category: 'Verification · P14',
      io: 'Draft → pass or retry',
      intuition: 'Checks schema, citations, and tests. A failure loops back to retrieval.',
      linkTo: '/curriculum?phase=14',
    }),
    node('serve', 'Serve Answer', 'cited and traced', 'stadium', 'serving', {
      category: 'Production · P17',
      io: 'Approved answer → caller',
      intuition: 'Ships the result through a gateway with latency and cost tracing.',
      linkTo: '/curriculum?phase=17',
    }),
    node('report', 'Eval Report', 'metrics log', 'document', 'data', {
      category: 'Evaluation · P11, P18',
      io: 'Traces → metrics and regressions',
      intuition: 'Every served answer becomes evidence for the next evaluation run.',
      linkTo: '/curriculum?phase=18',
    }),
  ],
  units: [
    solo('math'),
    { id: 'g-repr', label: 'Representation · P4–P6', rows: [['tok', 'emb']] },
    { id: 'g-block', label: 'Transformer Block (N×) · P7–P10', rows: [['attn', 'add1'], ['ffn', 'add2']] },
    { id: 'g-agent', label: 'Agent Loop · P11–P19', rows: [['verify', 'agent', 'store']] },
    solo('serve'),
    solo('report'),
  ],
  edges: [
    { id: 'd1', from: 'math', to: 'g-repr' },
    { id: 'd2', from: 'tok', to: 'emb' },
    { id: 'd3', from: 'g-repr', to: 'g-block', label: 'Q, K, V' },
    { id: 'd4', from: 'attn', to: 'add1' },
    { id: 'd5', from: 'add1', to: 'ffn' },
    { id: 'd6', from: 'ffn', to: 'add2' },
    { id: 'd7', from: 'g-block', to: 'g-agent', label: 'aligned LLM' },
    { id: 'd8', from: 'store', to: 'agent', label: 'context' },
    { id: 'd9', from: 'agent', to: 'verify', label: 'draft' },
    { id: 'd10', from: 'verify', to: 'serve', label: 'pass' },
    { id: 'd11', from: 'verify', to: 'store', label: 'retry', dashed: true, lane: 'below' },
    { id: 'd12', from: 'serve', to: 'report' },
  ],
  steps: [
    { title: 'Foundations', description: 'Vectors, matrices, and gradients are the primitives every later phase reuses.', formula: 'a \\cdot b = \\sum_i a_i b_i', nodes: ['math'] },
    { title: 'Representation', description: 'Text is split into subword tokens and projected into dense embeddings with positional phase.', formula: 'h_0 = W_E[x] + \\text{RoPE}(pos)', nodes: ['tok', 'emb'] },
    { title: 'Transformer block', description: 'Attention mixes context, residual merges keep gradients healthy, and the MLP transforms each token.', formula: '\\text{Attn}(Q,K,V) = \\text{softmax}\\!\\left(\\tfrac{QK^\\top}{\\sqrt{d_k}}\\right)V', nodes: ['attn', 'add1', 'ffn', 'add2'] },
    { title: 'Agent loop', description: 'Retrieve evidence, plan with tools, and verify. A failed check loops back to retrieval.', nodes: ['store', 'agent', 'verify'], edges: ['d7', 'd8', 'd9', 'd11'] },
    { title: 'Serve and evaluate', description: 'Verified answers are served with traces, and the traces feed the eval report.', nodes: ['serve', 'report'] },
  ],
});

const LINALG_DIAGRAM = layoutDiagram({
  id: 'bp-linalg',
  title: 'Linear algebra inside a neural layer',
  caption: 'A data point becomes a vector, a matrix maps it into feature space, and a dot product measures alignment before the activation.',
  maxRowWidth: 1060,
  nodes: [
    node('raw', 'Raw Features', 'measurements', 'cylinder', 'data', {
      category: 'Input data',
      io: 'Table rows or pixels → numbers',
      intuition: 'Each sample is a list of measurements before it becomes a vector.',
    }),
    node('vec', 'Vector x', 'n coordinates', 'parallelogram', 'feature', {
      category: 'Representation',
      tensor: 'x ∈ ℝⁿ',
      formula: 'x = [x_1, \\dots, x_n]^\\top',
      io: 'Measurements → coordinate vector',
      intuition: 'A vector is a point and a direction in n-dimensional space.',
    }),
    node('scale', 'Standardize', 'zero mean, unit variance', 'hexagon', 'processing', {
      category: 'Preparation',
      formula: '\\tilde{x}_i = \\frac{x_i - \\mu_i}{\\sigma_i}',
      io: 'x → comparable scales',
      intuition: 'Puts every coordinate on the same scale so no feature dominates the dot product.',
    }),
    node('W', 'Matrix W', 'basis change', 'process', 'model', {
      category: 'Linear operator',
      tensor: 'W ∈ ℝ^{m×n}',
      formula: 'y = Wx = \\sum_j x_j\\, w_{:,j}',
      io: 'ℝⁿ → ℝᵐ',
      intuition: 'The columns of W say where each basis vector lands. Applying W rotates, scales, and shears space.',
    }),
    node('y', 'Projection y', 'y = Wx', 'parallelogram', 'feature', {
      category: 'Feature space',
      tensor: 'y ∈ ℝᵐ',
      io: 'Transformed coordinates',
      intuition: 'The same point described in the learned feature basis.',
    }),
    node('dot', 'Dot Product', 'cosine alignment', 'process', 'model', {
      category: 'Similarity',
      formula: 'q \\cdot k = \\|q\\|\\,\\|k\\|\\cos\\theta',
      io: 'Two vectors → one score',
      intuition: 'Positive when vectors point the same way, zero when orthogonal. This is the core of attention and search.',
    }),
    node('relu', 'ReLU Gate', 'max(0, z)', 'hexagon', 'gate', {
      category: 'Non-linearity',
      formula: '\\text{ReLU}(z) = \\max(0, z)',
      io: 'Scores → sparse activations',
      intuition: 'Without a non-linearity, stacked matrices collapse into a single matrix.',
    }),
    node('layer', 'Dense Layer', 'next layer input', 'stadium', 'serving', {
      category: 'Layer output',
      formula: 'h = \\text{ReLU}(Wx + b)',
      io: 'Activations → next layer',
      intuition: 'Affine map plus activation: the building block of every deep network.',
    }),
  ],
  units: [
    solo('raw'),
    solo('vec'),
    { id: 'g-lin', label: 'Linear Map', rows: [['scale', 'W', 'y']] },
    solo('dot'),
    solo('relu'),
    solo('layer'),
  ],
  edges: [
    { from: 'raw', to: 'vec' },
    { from: 'vec', to: 'g-lin' },
    { from: 'scale', to: 'W' },
    { from: 'W', to: 'y' },
    { from: 'g-lin', to: 'dot', label: 'y, w' },
    { from: 'dot', to: 'relu', label: 'z' },
    { from: 'relu', to: 'layer' },
  ],
  steps: [
    { title: 'Encode the sample', description: 'Measurements become an ordered list of numbers, a vector in ℝⁿ.', formula: 'x \\in \\mathbb{R}^n', nodes: ['raw', 'vec'] },
    { title: 'Apply the linear map', description: 'Standardize, then multiply by W to express the point in a new basis.', formula: 'y = Wx', nodes: ['scale', 'W', 'y'] },
    { title: 'Measure alignment', description: 'The dot product scores how strongly two vectors agree.', formula: 'q^\\top k = \\sum_i q_i k_i', nodes: ['dot'] },
    { title: 'Activate and pass on', description: 'ReLU keeps positive evidence and the result feeds the next layer.', formula: 'h = \\text{ReLU}(Wx + b)', nodes: ['relu', 'layer'] },
  ],
});

const AUTODIFF_DIAGRAM = layoutDiagram({
  id: 'bp-autodiff',
  title: 'Forward pass and reverse-mode autodiff',
  caption: 'Values flow forward to a scalar loss. Gradients flow back through the chain rule, and the dashed path updates the parameters.',
  maxRowWidth: 1060,
  nodes: [
    node('params', 'Parameters', 'W and b', 'cylinder', 'data', {
      category: 'Trainable state',
      tensor: 'W ∈ ℝ^{d_out×d_in}',
      io: 'Stored weights → forward pass',
      intuition: 'Leaf tensors the optimizer is allowed to change.',
    }),
    node('x', 'Input x', 'mini-batch', 'parallelogram', 'feature', {
      category: 'Data I/O',
      tensor: '[B, d_in]',
      io: 'Batch of samples → affine map',
      intuition: 'A batch of inputs. Their values are cached for the backward pass.',
    }),
    node('lin', 'Affine z', 'z = Wx + b', 'process', 'model', {
      category: 'Forward compute',
      formula: 'z = Wx + b,\\quad \\frac{\\partial z}{\\partial W} = x^\\top',
      io: 'x, W, b → pre-activation z',
      intuition: 'The linear part of a layer. Its local gradient with respect to W is just the input.',
    }),
    node('act', 'Activation', 'a = σ(z)', 'hexagon', 'gate', {
      category: 'Non-linearity',
      formula: '\\frac{\\partial a}{\\partial z} = \\sigma(z)(1-\\sigma(z))',
      io: 'z → a',
      intuition: 'Bends the space. Its derivative scales the gradient flowing back.',
    }),
    node('loss', 'Loss L', 'scalar objective', 'document', 'data', {
      category: 'Objective',
      formula: '\\mathcal{L} = \\tfrac{1}{B}\\sum (a - y)^2',
      io: 'Prediction and target → one number',
      intuition: 'Collapses all error into one scalar so the gradient is well defined.',
    }),
    node('grad', 'Upstream Grad', '∂L/∂a', 'parallelogram', 'feature', {
      category: 'Backward signal',
      formula: '\\frac{\\partial \\mathcal{L}}{\\partial a}',
      io: 'Loss → gradient at the output',
      intuition: 'How much the loss changes when the activation moves a little.',
    }),
    node('chain', 'Chain Rule', 'local × upstream', 'process', 'model', {
      category: 'Backward compute',
      formula: '\\frac{\\partial \\mathcal{L}}{\\partial W} = \\frac{\\partial \\mathcal{L}}{\\partial a}\\,\\frac{\\partial a}{\\partial z}\\,x^\\top',
      io: 'Upstream gradient → parameter gradient',
      intuition: 'Multiply the incoming gradient by each local derivative on the way back.',
    }),
    node('conv', 'Converged?', 'loss plateau', 'diamond', 'gate', {
      category: 'Decision',
      io: 'Gradient norm and loss → stop or continue',
      intuition: 'Stop when the loss stops improving, otherwise take another step.',
    }),
    node('done', 'Trained Model', 'saved weights', 'stadium', 'serving', {
      category: 'End state',
      io: 'Final W, b → inference',
      intuition: 'The optimized parameters, ready to predict.',
    }),
  ],
  units: [
    solo('params'),
    solo('x'),
    { id: 'g-fwd', label: 'Forward Pass', rows: [['lin', 'act']] },
    solo('loss'),
    { id: 'g-bwd', label: 'Backward Pass', rows: [['chain', 'grad']] },
    solo('conv'),
    solo('done'),
  ],
  edges: [
    { from: 'params', to: 'x' },
    { from: 'x', to: 'g-fwd' },
    { from: 'lin', to: 'act', label: 'z' },
    { from: 'g-fwd', to: 'loss', label: 'a' },
    { from: 'loss', to: 'g-bwd' },
    { from: 'grad', to: 'chain' },
    { from: 'g-bwd', to: 'conv', label: '∇W' },
    { from: 'conv', to: 'done', label: 'yes' },
    { id: 'ad-update', from: 'conv', to: 'params', label: 'no · W ← W − η∇L', dashed: true, lane: 'below' },
  ],
  steps: [
    { title: 'Load parameters and batch', description: 'The tape records W, b, and the input batch.', nodes: ['params', 'x'] },
    { title: 'Forward pass', description: 'Compute z = Wx + b, then the activation a.', formula: 'a = \\sigma(Wx + b)', nodes: ['lin', 'act'] },
    { title: 'Scalar loss', description: 'All error collapses into one number L.', nodes: ['loss'] },
    { title: 'Backward pass', description: 'Start from ∂L/∂a and multiply local derivatives back to W.', formula: '\\frac{\\partial \\mathcal{L}}{\\partial W} = \\frac{\\partial \\mathcal{L}}{\\partial a}\\frac{\\partial a}{\\partial z}x^\\top', nodes: ['grad', 'chain'] },
    { title: 'Update or stop', description: 'If not converged, step against the gradient and repeat.', formula: 'W \\leftarrow W - \\eta \\nabla_W \\mathcal{L}', nodes: ['conv', 'done', 'params'], edges: ['ad-update'] },
  ],
});

const ML_PIPELINE_DIAGRAM = layoutDiagram({
  id: 'bp-ml-pipeline',
  title: 'Tabular ML modeling pipeline',
  caption: 'From relational tables to a submission file. Relational features come from a stage-1 model trained out of fold, then two boosted models are ensembled.',
  maxRowWidth: 1100,
  nodes: [
    node('ds', 'Dataset', 'relational tables', 'cylinder', 'data', {
      category: 'Dataset',
      io: 'Raw tables → analysis',
      intuition: 'Several joined tables describing entities and events.',
    }),
    node('eda', 'Data Analysis', 'EDA and structure', 'document', 'analysis', {
      category: 'Exploration',
      io: 'Tables → findings',
      intuition: 'Distributions, leakage risks, and group structure decide the validation scheme.',
    }),
    node('drop', 'Drop Noise', 'noisy columns', 'hexagon', 'processing', {
      category: 'Cleaning',
      io: 'All columns → useful columns',
      intuition: 'Remove IDs, constants, and columns that only add variance.',
    }),
    node('shift', 'Fix Drift', 'train/test shift', 'hexagon', 'processing', {
      category: 'Cleaning',
      io: 'Train and test → aligned distributions',
      intuition: 'Correct features whose distribution differs between train and test.',
    }),
    node('f1', 'Event Features', 'counts and rates', 'parallelogram', 'feature', {
      category: 'Feature engineering',
      io: 'Rows → engineered columns',
      intuition: 'Domain signals derived from each record.',
    }),
    node('f2', 'Target Encoding', 'out-of-fold', 'parallelogram', 'feature', {
      category: 'Feature engineering',
      formula: '\\text{TE}(c) = \\frac{n_c \\bar{y}_c + m\\,\\bar{y}}{n_c + m}',
      io: 'Category → smoothed target mean',
      intuition: 'Replace a category with its smoothed target mean, computed out of fold to avoid leakage.',
    }),
    node('f3', 'Aggregates', 'group statistics', 'parallelogram', 'feature', {
      category: 'Feature engineering',
      io: 'Groups → mean, max, count',
      intuition: 'Summaries over related rows.',
    }),
    node('f4', 'Entity Profile', 'from training data', 'parallelogram', 'feature', {
      category: 'Feature engineering',
      io: 'History → profile columns',
      intuition: 'Per-entity behaviour learned only from training rows.',
    }),
    node('stage1', 'Stage-1 Model', 'no target encoding', 'process', 'gate', {
      category: 'Intermediate model',
      io: 'Features → out-of-fold predictions',
      intuition: 'A first model trained with GroupKFold whose predictions become a feature.',
    }),
    node('fb', 'Feature B', 'mean sibling prediction', 'parallelogram', 'gate', {
      category: 'Relational feature',
      io: 'OOF predictions → group mean',
      intuition: 'The average prediction of other records from the same entity.',
    }),
    node('cat', 'CatBoost', 'with and without B', 'process', 'model', {
      category: 'Core model',
      io: 'Features → class probabilities',
      intuition: 'Gradient boosting with native categorical handling, trained 5-fold.',
    }),
    node('xgb', 'XGBoost', 'without B', 'process', 'model', {
      category: 'Core model',
      io: 'Features → class probabilities',
      intuition: 'A second boosted model for diversity in the ensemble.',
    }),
    node('sel', 'Ensemble Select', 'greedy blend', 'process', 'serving', {
      category: 'Ensemble',
      io: 'Model probabilities → blend',
      intuition: 'Add models greedily while the validation score improves.',
    }),
    node('mult', 'Class Weights', 'optimize macro-F1', 'hexagon', 'serving', {
      category: 'Post-processing',
      formula: '\\hat{y} = \\arg\\max_c\\, w_c\\, p_c',
      io: 'Probabilities → calibrated labels',
      intuition: 'Per-class multipliers tuned on validation to maximise macro-F1.',
    }),
    node('out', 'submission.csv', 'predictions', 'parallelogram', 'data', {
      category: 'Output artifact',
      io: 'Labels → file',
      intuition: 'The final predictions written to disk.',
    }),
  ],
  units: [
    solo('ds'),
    solo('eda'),
    { id: 'g-proc', label: 'Data Processing', rows: [['drop', 'shift']] },
    { id: 'g-feat', label: 'Feature Engineering', rows: [['f1', 'f2'], ['f3', 'f4']] },
    { id: 'g-rel', label: 'Relational Features', rows: [['stage1'], ['fb']] },
    { id: 'g-model', label: 'Modeling (5-Fold)', rows: [['cat', 'xgb']] },
    { id: 'g-ens', label: 'Ensemble', rows: [['sel'], ['mult']] },
    solo('out'),
  ],
  edges: [
    { from: 'ds', to: 'eda' },
    { from: 'eda', to: 'g-proc' },
    { from: 'g-proc', to: 'g-feat' },
    { from: 'g-feat', to: 'g-rel' },
    { from: 'stage1', to: 'fb' },
    { from: 'g-rel', to: 'g-model' },
    { from: 'g-model', to: 'g-ens' },
    { from: 'sel', to: 'mult' },
    { from: 'g-ens', to: 'out' },
  ],
  steps: [
    { title: 'Understand the data', description: 'Inspect tables and choose a validation split that respects entity groups.', nodes: ['ds', 'eda'] },
    { title: 'Clean', description: 'Drop noisy columns and correct train/test drift.', nodes: ['drop', 'shift'] },
    { title: 'Engineer features', description: 'Build event, encoding, aggregate, and profile features.', nodes: ['f1', 'f2', 'f3', 'f4'] },
    { title: 'Relational features', description: 'Train a stage-1 model out of fold and average sibling predictions into Feature B.', nodes: ['stage1', 'fb'] },
    { title: 'Model', description: 'Train CatBoost and XGBoost with 5-fold cross-validation.', nodes: ['cat', 'xgb'] },
    { title: 'Ensemble and submit', description: 'Blend models, tune class weights for macro-F1, and write the file.', nodes: ['sel', 'mult', 'out'] },
  ],
});

const RESBLOCK_DIAGRAM = layoutDiagram({
  id: 'bp-resblock',
  title: 'Residual block training loop',
  caption: 'A residual block adds its input back to its output, so gradients keep an identity path. The dashed loop is one training epoch.',
  maxRowWidth: 1060,
  nodes: [
    node('batch', 'Mini-batch', 'images or features', 'cylinder', 'data', {
      category: 'Dataset',
      io: 'Loader → batch',
      intuition: 'A random slice of the training set.',
    }),
    node('in', 'Input x', 'activations', 'parallelogram', 'feature', {
      category: 'Data I/O',
      tensor: '[B, C, H, W]',
      io: 'Batch → block input',
      intuition: 'Feeds both the learned branch and the identity skip.',
    }),
    node('conv', 'Conv / Linear', 'W₁ · x', 'process', 'model', {
      category: 'Learned branch',
      formula: 'u = W_1 x',
      io: 'x → features u',
      intuition: 'Extracts spatial or channel patterns.',
    }),
    node('norm', 'Norm + GELU', 'stabilize scale', 'hexagon', 'gate', {
      category: 'Normalization',
      formula: '\\text{GELU}(\\text{Norm}(u))',
      io: 'u → normalized activation',
      intuition: 'Keeps activations in a trainable range and adds curvature.',
    }),
    node('proj', 'Projection', 'W₂ · u', 'process', 'model', {
      category: 'Learned branch',
      formula: 'F(x) = W_2\\,\\text{GELU}(\\text{Norm}(W_1 x))',
      io: 'Activation → F(x)',
      intuition: 'Maps back to the input width so it can be added to x.',
    }),
    node('add', 'Add x + F(x)', 'skip merge', 'hexagon', 'gate', {
      category: 'Residual merge',
      formula: '\\frac{\\partial (x + F(x))}{\\partial x} = I + \\frac{\\partial F}{\\partial x}',
      io: 'x and F(x) → block output',
      intuition: 'The identity term guarantees a gradient of at least I through the block.',
    }),
    node('head', 'Task Head', 'class logits', 'process', 'model', {
      category: 'Head',
      tensor: '[B, num_classes]',
      io: 'Features → logits',
      intuition: 'A final linear layer that maps features to class scores.',
    }),
    node('loss', 'Loss', 'cross-entropy', 'document', 'data', {
      category: 'Objective',
      formula: '\\mathcal{L} = -\\sum_c y_c \\log \\hat{y}_c',
      io: 'Logits and labels → scalar',
      intuition: 'Penalises confident wrong predictions.',
    }),
    node('conv2', 'Improved?', 'val loss', 'diamond', 'gate', {
      category: 'Decision',
      io: 'Validation loss → save or continue',
      intuition: 'Keep the weights only when validation improves.',
    }),
    node('ckpt', 'Checkpoint', 'best weights', 'cylinder', 'data', {
      category: 'Storage',
      io: 'Weights → disk',
      intuition: 'The best model so far.',
    }),
  ],
  units: [
    solo('batch'),
    solo('in'),
    { id: 'g-res', label: 'Residual Block (L×)', rows: [['conv', 'norm'], ['add', 'proj']] },
    solo('head'),
    solo('loss'),
    solo('conv2'),
    solo('ckpt'),
  ],
  edges: [
    { from: 'batch', to: 'in' },
    { from: 'in', to: 'conv' },
    { from: 'conv', to: 'norm' },
    { from: 'norm', to: 'proj' },
    { from: 'proj', to: 'add' },
    { id: 'rb-skip', from: 'in', to: 'add', label: 'identity x', dashed: true, lane: 'below' },
    { from: 'g-res', to: 'head' },
    { from: 'head', to: 'loss' },
    { from: 'loss', to: 'conv2' },
    { from: 'conv2', to: 'ckpt', label: 'yes' },
    { id: 'rb-epoch', from: 'conv2', to: 'batch', label: 'next epoch', dashed: true, lane: 'below' },
  ],
  steps: [
    { title: 'Sample a batch', description: 'The loader yields a mini-batch that enters the block.', nodes: ['batch', 'in'] },
    { title: 'Learned branch', description: 'Convolution, normalization, and projection compute F(x).', formula: 'F(x) = W_2\\,\\text{GELU}(\\text{Norm}(W_1 x))', nodes: ['conv', 'norm', 'proj'] },
    { title: 'Residual merge', description: 'Add the untouched input to F(x).', formula: 'y = x + F(x)', nodes: ['in', 'add'], edges: ['rb-skip'] },
    { title: 'Head and loss', description: 'Map features to logits and score them against labels.', nodes: ['head', 'loss'] },
    { title: 'Checkpoint or continue', description: 'Save if validation improved, then start the next epoch.', nodes: ['conv2', 'ckpt', 'batch'], edges: ['rb-epoch'] },
  ],
});

const TRANSFORMER_DIAGRAM = layoutDiagram({
  id: 'bp-transformer',
  title: 'Decoder-only transformer, one generation step',
  caption: 'Tokens are embedded, pass through N stacked decoder blocks with residual connections, and the LM head samples the next token. The dashed loop appends it and repeats.',
  maxRowWidth: 1060,
  nodes: [
    node('prompt', 'Prompt', 'user text', 'stadium', 'data', {
      category: 'Start',
      io: 'Text → tokenizer',
      intuition: 'The context the model continues.',
    }),
    node('tok', 'Token IDs', 'BPE vocabulary', 'parallelogram', 'feature', {
      category: 'Tokenization',
      tensor: '[B, T]',
      io: 'Text → integer IDs',
      intuition: 'Subword units from a fixed vocabulary.',
    }),
    node('emb', 'Embedding', 'plus RoPE phase', 'parallelogram', 'feature', {
      category: 'Representation',
      tensor: '[B, T, d_model]',
      formula: 'x_0 = W_E[\\text{tokens}]',
      io: 'IDs → vectors',
      intuition: 'Looks up a vector per token. RoPE rotates Q and K by position inside attention.',
    }),
    node('attn', 'Masked Attention', 'h heads', 'process', 'model', {
      category: 'Self-attention',
      tensor: '[B, h, T, d_k]',
      formula: '\\text{softmax}\\!\\left(\\tfrac{QK^\\top + M}{\\sqrt{d_k}}\\right)V',
      io: 'Normalized x → context update',
      intuition: 'Each token attends only to earlier tokens because of the causal mask M.',
    }),
    node('add1', 'Add & RMSNorm', 'residual 1', 'hexagon', 'gate', {
      category: 'Residual stream',
      formula: 'h = x + \\text{MHA}(\\text{RMSNorm}(x))',
      io: 'x and update → h',
      intuition: 'Attention writes onto the residual stream instead of replacing it.',
    }),
    node('ffn', 'SwiGLU FFN', '4·d hidden', 'process', 'model', {
      category: 'Feed-forward',
      tensor: '[B, T, 4·d_model]',
      formula: 'W_2(\\text{SiLU}(W_1 h) \\odot W_3 h)',
      io: 'h → per-token features',
      intuition: 'A gated MLP per position. Stores much of the factual knowledge.',
    }),
    node('add2', 'Add & RMSNorm', 'residual 2', 'hexagon', 'gate', {
      category: 'Residual stream',
      formula: 'y = h + \\text{FFN}(\\text{RMSNorm}(h))',
      io: 'h and update → block output',
      intuition: 'Second residual merge. The block repeats N times.',
    }),
    node('head', 'LM Head', 'vocabulary logits', 'process', 'model', {
      category: 'Output projection',
      tensor: '[B, T, V]',
      io: 'Final state → logits',
      intuition: 'A linear map from d_model to vocabulary size.',
    }),
    node('soft', 'Softmax', 'temperature T', 'hexagon', 'gate', {
      category: 'Normalization',
      formula: 'p_i = \\frac{e^{z_i/T}}{\\sum_j e^{z_j/T}}',
      io: 'Logits → probabilities',
      intuition: 'Lower temperature sharpens the distribution, higher flattens it.',
    }),
    node('stop', 'End token?', 'stop condition', 'diamond', 'gate', {
      category: 'Decision',
      io: 'Sampled token → stop or continue',
      intuition: 'Generation stops at an end token or the length limit.',
    }),
    node('out', 'Final Text', 'decoded output', 'stadium', 'serving', {
      category: 'End state',
      io: 'Token IDs → text',
      intuition: 'All generated tokens decoded back to text.',
    }),
  ],
  units: [
    solo('prompt'),
    solo('tok'),
    solo('emb'),
    { id: 'g-dec', label: 'Decoder Block (N×)', rows: [['attn', 'add1'], ['ffn', 'add2']] },
    solo('head'),
    solo('soft'),
    solo('stop'),
    solo('out'),
  ],
  edges: [
    { from: 'prompt', to: 'tok' },
    { from: 'tok', to: 'emb' },
    { from: 'emb', to: 'attn', label: 'x' },
    { from: 'attn', to: 'add1' },
    { id: 'tf-res', from: 'emb', to: 'add1', label: 'residual x', dashed: true, lane: 'above' },
    { from: 'add1', to: 'ffn' },
    { from: 'ffn', to: 'add2' },
    { from: 'g-dec', to: 'head' },
    { from: 'head', to: 'soft', label: 'logits' },
    { from: 'soft', to: 'stop', label: 'sample' },
    { from: 'stop', to: 'out', label: 'yes' },
    { id: 'tf-loop', from: 'stop', to: 'tok', label: 'no · append', dashed: true },
  ],
  steps: [
    { title: 'Tokenize', description: 'The prompt becomes a sequence of subword IDs.', nodes: ['prompt', 'tok'] },
    { title: 'Embed', description: 'Each ID becomes a d_model vector.', formula: 'x_0 = W_E[\\text{tokens}]', nodes: ['emb'] },
    { title: 'Masked attention and residual', description: 'Tokens gather context from earlier positions, and the result is added to the residual stream.', formula: 'h = x + \\text{MHA}(\\text{RMSNorm}(x))', nodes: ['attn', 'add1'], edges: ['tf-res'] },
    { title: 'Feed-forward', description: 'A gated MLP transforms each token and merges back.', formula: 'y = h + \\text{FFN}(\\text{RMSNorm}(h))', nodes: ['ffn', 'add2'] },
    { title: 'Project and sample', description: 'The LM head produces logits, softmax turns them into probabilities, and one token is sampled.', formula: 'p_i = \\text{softmax}(z/T)_i', nodes: ['head', 'soft'] },
    { title: 'Stop or repeat', description: 'If the token is not the end token, append it and run again.', nodes: ['stop', 'out', 'tok'], edges: ['tf-loop'] },
  ],
});

const AGENT_DIAGRAM = layoutDiagram({
  id: 'bp-agent',
  title: 'Agentic RAG with MCP tools and verification',
  caption: 'The planner reads retrieved context, decides whether to call a tool, and a verification gate either returns the answer or sends the loop back to retrieval.',
  maxRowWidth: 1100,
  nodes: [
    node('user', 'User Goal', 'task and limits', 'stadium', 'data', {
      category: 'Start',
      io: 'Request → task state',
      intuition: 'The goal, constraints, and budget for this run.',
    }),
    node('tpl', 'Prompt Template', 'system plus task', 'document', 'analysis', {
      category: 'Specification',
      io: 'Task → structured prompt',
      intuition: 'Instructions, tool schemas, and output format in one template.',
    }),
    node('db', 'Vector DB', 'dense plus BM25', 'cylinder', 'data', {
      category: 'Knowledge base',
      formula: 's(q,d) = \\alpha \\cos(e_q,e_d) + (1-\\alpha)\\,\\text{BM25}(q,d)',
      io: 'Query → candidate chunks',
      intuition: 'Hybrid search over the indexed documents.',
    }),
    node('rerank', 'Reranker', 'cross-encoder', 'process', 'feature', {
      category: 'Retrieval',
      io: 'Candidates → top-k evidence',
      intuition: 'Scores each query-chunk pair jointly for precision.',
    }),
    node('llm', 'LLM Planner', 'reason and plan', 'process', 'model', {
      category: 'Core policy',
      io: 'Context → next action',
      intuition: 'Decides the next step from the evidence and tool list.',
    }),
    node('tool', 'Tool call?', 'needs action', 'diamond', 'gate', {
      category: 'Routing',
      io: 'Plan → tool or direct answer',
      intuition: 'Only call a tool when the answer needs outside state.',
    }),
    node('mcp', 'MCP Tool', 'JSON-RPC call', 'process', 'serving', {
      category: 'Tool execution',
      io: 'Typed arguments → result',
      intuition: 'A stateless, schema-validated call to an MCP server.',
    }),
    node('ver', 'Verified?', 'schema and citations', 'diamond', 'gate', {
      category: 'Verification gate',
      io: 'Draft → pass or retry',
      intuition: 'Checks output schema, grounding, and tests before release.',
    }),
    node('ans', 'Final Answer', 'cited output', 'stadium', 'serving', {
      category: 'End state',
      io: 'Approved draft → user',
      intuition: 'Returned with citations and a trace.',
    }),
  ],
  units: [
    solo('user'),
    solo('tpl'),
    { id: 'g-ret', label: 'Retrieval', rows: [['db', 'rerank']] },
    solo('llm'),
    solo('tool'),
    solo('mcp'),
    solo('ver'),
    solo('ans'),
  ],
  edges: [
    { from: 'user', to: 'tpl' },
    { from: 'tpl', to: 'g-ret', label: 'query' },
    { from: 'db', to: 'rerank', label: 'top-k' },
    { from: 'g-ret', to: 'llm', label: 'context' },
    { from: 'llm', to: 'tool' },
    { from: 'tool', to: 'mcp', label: 'yes' },
    { from: 'mcp', to: 'ver', label: 'result' },
    { from: 'tool', to: 'ver', label: 'no', lane: 'below' },
    { from: 'ver', to: 'ans', label: 'pass' },
    { id: 'ag-retry', from: 'ver', to: 'g-ret', label: 'retry', dashed: true, fromSide: 'top', toSide: 'bottom' },
  ],
  steps: [
    { title: 'Frame the task', description: 'The goal and limits are written into a prompt template.', nodes: ['user', 'tpl'] },
    { title: 'Retrieve evidence', description: 'Hybrid search finds candidates and the reranker keeps the best few.', nodes: ['db', 'rerank'] },
    { title: 'Plan', description: 'The planner reads the evidence and decides the next action.', nodes: ['llm', 'tool'] },
    { title: 'Call a tool', description: 'When needed, a typed JSON-RPC call runs on an MCP server.', nodes: ['mcp'] },
    { title: 'Verify or retry', description: 'The gate returns the answer or sends the loop back to retrieval.', nodes: ['ver', 'ans'], edges: ['ag-retry'] },
  ],
});

const SETUP_DIAGRAM = layoutDiagram({
  id: 'bp-setup',
  title: 'AI engineering local stack (Phase 0)',
  caption: 'OS and hardware drivers sit under an isolated Python virtual environment, dependencies, and reproducible experiment scripts.',
  maxRowWidth: 1060,
  nodes: [
    node('hw', 'OS & GPU Driver', 'CPU / CUDA / MPS', 'cylinder', 'data', {
      category: 'Hardware layer',
      io: 'Compute kernels → runtime',
      intuition: 'GPU drivers and compilers expose accelerated tensor execution to Python.',
    }),
    node('venv', 'Virtual Env', '.venv isolation', 'hexagon', 'processing', {
      category: 'Environment',
      io: 'Isolated interpreter + site-packages',
      intuition: 'Prevents dependency version conflicts between ML projects.',
    }),
    node('pkgs', 'ML Libraries', 'NumPy, PyTorch', 'parallelogram', 'feature', {
      category: 'Packages',
      io: 'Pinned wheel versions → imports',
      intuition: 'Locked versions ensure experiments produce identical results months later.',
    }),
    node('code', 'Scripts & Notebooks', 'prototype → module', 'process', 'model', {
      category: 'Workflow',
      io: 'Experiments → tested Python code',
      intuition: 'Explore ideas in notebooks, then ship clean tested scripts.',
    }),
    node('git', 'Git & Tests', 'versioned commits', 'stadium', 'serving', {
      category: 'Reproducibility',
      io: 'Verified changes → repository',
      intuition: 'Every milestone is committed, reproducible, and verifiable.',
    }),
  ],
  units: [solo('hw'), solo('venv'), solo('pkgs'), solo('code'), solo('git')],
  edges: [
    { from: 'hw', to: 'venv' },
    { from: 'venv', to: 'pkgs' },
    { from: 'pkgs', to: 'code' },
    { from: 'code', to: 'git' },
  ],
  steps: [
    { title: 'Hardware layer', description: 'Verify OS toolchain and CPU/GPU driver availability.', nodes: ['hw'] },
    { title: 'Isolate runtime', description: 'Create a project-local .venv so packages never collide.', nodes: ['venv', 'pkgs'] },
    { title: 'Build & version', description: 'Prototype cleanly, move working code to scripts, and commit with Git.', nodes: ['code', 'git'] },
  ],
});

export const BLUEPRINTS = {
  setup: SETUP_DIAGRAM,
  linalg: LINALG_DIAGRAM,
  autodiff: AUTODIFF_DIAGRAM,
  mlPipeline: ML_PIPELINE_DIAGRAM,
  resblock: RESBLOCK_DIAGRAM,
  transformer: TRANSFORMER_DIAGRAM,
  agent: AGENT_DIAGRAM,
};

export function getBlueprintForModule(moduleId: string, phaseNumber?: number): PaperDiagramSpec | null {
  const low = moduleId.toLowerCase();
  if (phaseNumber === 0) return SETUP_DIAGRAM;
  if (phaseNumber === 1) {
    return /calculus|chain-rule|optimization|gradient|autodiff/.test(low) ? AUTODIFF_DIAGRAM : LINALG_DIAGRAM;
  }
  if (phaseNumber === 2) return ML_PIPELINE_DIAGRAM;
  if (phaseNumber === 3 || phaseNumber === 4 || phaseNumber === 8) return RESBLOCK_DIAGRAM;
  if (phaseNumber === 5 || phaseNumber === 7 || phaseNumber === 10 || phaseNumber === 12) return TRANSFORMER_DIAGRAM;
  if ((phaseNumber ?? 0) >= 11) return AGENT_DIAGRAM;
  return null;
}
