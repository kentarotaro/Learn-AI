import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import katex from 'katex';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { RichMathText } from './RichMathText.tsx';
import {
  CYL_RY,
  DOC_WAVE,
  INK,
  INK_DARK,
  LABEL_CH,
  PARA_SKEW,
  SHAPE_LABELS,
  TONE_STYLES,
  TONE_STYLES_DARK,
  roundedPath,
  type LaidEdge,
  type LaidNode,
  type NodeTone,
  type PaperDiagramSpec,
} from '@/lib/paperDiagrams';
import { playBack, playImageOpen, playNodeTap, playToggle } from '@/lib/soundEffects';

interface PaperDiagramProps {
  spec: PaperDiagramSpec;
  figNum?: string | number;
  isDark?: boolean;
  className?: string;
}

function KatexFormula({ formula }: { formula: string }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(formula, { throwOnError: false, displayMode: false });
    } catch {
      return formula;
    }
  }, [formula]);

  return (
    <span
      className="inline-flex max-w-full items-center overflow-x-auto overflow-y-hidden py-0.5 align-middle text-[13px] text-foreground"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function NodeShapeGraphic({
  node,
  fill,
  stroke,
  strokeWidth,
  highlight,
  accentHex,
}: {
  node: LaidNode;
  fill: string;
  stroke: string;
  strokeWidth: number;
  highlight: boolean;
  accentHex: string;
}) {
  const { x, y, w, h, shape } = node;
  const cx = x + w / 2;
  const cy = y + h / 2;

  const haloProps = highlight
    ? {
        filter: `drop-shadow(0 0 0 3px ${accentHex}33)`,
      }
    : undefined;

  switch (shape) {
    case 'cylinder': {
      const ry = CYL_RY;
      const rx = w / 2;
      const topY = y + ry;
      const botY = y + h - ry;
      const bodyD = `M ${x} ${topY} L ${x} ${botY} A ${rx} ${ry} 0 0 0 ${x + w} ${botY} L ${x + w} ${topY} Z`;
      return (
        <g style={haloProps}>
          <path d={bodyD} fill={fill} stroke={stroke} strokeWidth={strokeWidth} strokeLinejoin="round" />
          <ellipse cx={cx} cy={topY} rx={rx} ry={ry} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
        </g>
      );
    }

    case 'stadium':
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={h / 2}
          ry={h / 2}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          style={haloProps}
        />
      );

    case 'parallelogram': {
      const s = PARA_SKEW;
      const pts = `${x + s},${y} ${x + w},${y} ${x + w - s},${y + h} ${x},${y + h}`;
      return (
        <polygon
          points={pts}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          style={haloProps}
        />
      );
    }

    case 'diamond': {
      const pts = `${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}`;
      return (
        <polygon
          points={pts}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          style={haloProps}
        />
      );
    }

    case 'hexagon': {
      const dx = 16;
      const pts = `${x + dx},${y} ${x + w - dx},${y} ${x + w},${cy} ${x + w - dx},${y + h} ${x + dx},${y + h} ${x},${cy}`;
      return (
        <polygon
          points={pts}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          style={haloProps}
        />
      );
    }

    case 'document': {
      const waveY = y + h - DOC_WAVE;
      const d = [
        `M ${x} ${y + 6}`,
        `Q ${x} ${y} ${x + 6} ${y}`,
        `L ${x + w - 6} ${y}`,
        `Q ${x + w} ${y} ${x + w} ${y + 6}`,
        `L ${x + w} ${waveY}`,
        `Q ${x + w * 0.75} ${waveY - DOC_WAVE} ${cx} ${waveY}`,
        `Q ${x + w * 0.25} ${waveY + DOC_WAVE} ${x} ${waveY}`,
        'Z',
      ].join(' ');
      return (
        <path
          d={d}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
          style={haloProps}
        />
      );
    }

    case 'process':
    default:
      return (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={8}
          ry={8}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          style={haloProps}
        />
      );
  }
}

function DiagramSvgCanvas({
  spec,
  isDark,
  activeStepIdx,
  selectedId,
  hoveredId,
  onSelectNode,
  onHoverNode,
  zoom,
  pan,
  onPanChange,
  tall = false,
}: {
  spec: PaperDiagramSpec;
  isDark: boolean;
  activeStepIdx: number | null;
  selectedId: string | null;
  hoveredId: string | null;
  onSelectNode: (id: string | null) => void;
  onHoverNode: (id: string | null) => void;
  zoom: number;
  pan: { x: number; y: number };
  onPanChange: (next: { x: number; y: number }) => void;
  tall?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const arrowId = `arrow-${uid}`;
  const arrowActiveId = `arrow-active-${uid}`;
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const ink = isDark ? INK_DARK : INK;
  const tones = isDark ? TONE_STYLES_DARK : TONE_STYLES;

  const activeStep = activeStepIdx !== null ? spec.steps[activeStepIdx] : null;
  const stepNodeSet = useMemo(() => new Set(activeStep?.nodes ?? []), [activeStep]);
  const stepEdgeSet = useMemo(() => new Set(activeStep?.edges ?? []), [activeStep]);

  const groupMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const n of spec.nodes) {
      if (!n.groupId) continue;
      if (!m.has(n.groupId)) m.set(n.groupId, []);
      m.get(n.groupId)!.push(n.id);
    }
    return m;
  }, [spec.nodes]);

  const focusNodeId = hoveredId ?? selectedId;

  const isEdgeHighlighted = (e: LaidEdge): boolean => {
    if (activeStep) {
      if (stepEdgeSet.has(e.id)) return true;
      const fromMembers = groupMap.get(e.from) ?? [e.from];
      const toMembers = groupMap.get(e.to) ?? [e.to];
      const fromHit = fromMembers.some((id) => stepNodeSet.has(id));
      const toHit = toMembers.some((id) => stepNodeSet.has(id));
      return fromHit && toHit;
    }
    if (focusNodeId) {
      const fromMembers = groupMap.get(e.from) ?? [e.from];
      const toMembers = groupMap.get(e.to) ?? [e.to];
      return fromMembers.includes(focusNodeId) || toMembers.includes(focusNodeId);
    }
    return false;
  };

  // Explicit viewBox + matching intrinsic width/height guarantees zero clipping on any aspect ratio
  const padX = Math.max(28, Math.round(spec.bounds.w * 0.045));
  const padY = 28;
  const vbW = Math.max(320, spec.bounds.w + padX * 2);
  const vbH = Math.max(180, spec.bounds.h + padY * 2);
  const vbX = spec.bounds.x - padX;
  const vbY = spec.bounds.y - padY;

  const zoomedW = vbW / zoom;
  const zoomedH = vbH / zoom;
  const curVbX = vbX + (vbW - zoomedW) / 2 - pan.x;
  const curVbY = vbY + (vbH - zoomedH) / 2 - pan.y;

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-diagram-node="true"]')) return;
    if (zoom <= 1.01 && pan.x === 0 && pan.y === 0) return;
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = zoomedW / Math.max(1, rect.width);
    const scaleY = zoomedH / Math.max(1, rect.height);
    onPanChange({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX) * scaleX,
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY) * scaleY,
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDragging(false);
  };

  return (
    <div
      className="relative w-full overflow-hidden rounded-[4px] border border-border select-none"
      style={{ backgroundColor: ink.canvas }}
    >
      <svg
        role="img"
        aria-label={spec.title}
        width={vbW}
        height={vbH}
        viewBox={`${curVbX} ${curVbY} ${zoomedW} ${zoomedH}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest('[data-diagram-node="true"]')) {
            onSelectNode(null);
          }
        }}
        className={`block w-full ${
          dragging ? 'cursor-grabbing' : zoom > 1.01 ? 'cursor-grab' : 'cursor-default'
        }`}
        style={{
          backgroundColor: ink.canvas,
          height: 'auto',
          maxHeight: tall ? '74vh' : '640px',
        }}
      >
        <defs>
          <marker
            id={arrowId}
            viewBox="0 0 10 8"
            refX="8.5"
            refY="4"
            markerWidth="7"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0.7 L 9 4 L 0 7.3 z" fill={ink.arrow} />
          </marker>
          <marker
            id={arrowActiveId}
            viewBox="0 0 10 8"
            refX="8.5"
            refY="4"
            markerWidth="7.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 0.7 L 9 4 L 0 7.3 z" fill={ink.accent} />
          </marker>
        </defs>

        <rect x={curVbX - 400} y={curVbY - 400} width={zoomedW + 800} height={zoomedH + 800} fill={ink.canvas} />

        {/* Dashed Group Containers */}
        <g>
          {spec.groups.map((grp) => {
            const members = groupMap.get(grp.id) ?? [];
            const hasStepHit = activeStep ? members.some((id) => stepNodeSet.has(id)) : false;
            const dimmed = Boolean(activeStep && !hasStepHit);

            return (
              <g
                key={grp.id}
                style={{ opacity: dimmed ? 0.42 : 1, transition: 'opacity 180ms ease' }}
              >
                <rect
                  x={grp.x}
                  y={grp.y}
                  width={grp.w}
                  height={grp.h}
                  rx={12}
                  ry={12}
                  fill={ink.groupFill}
                  stroke={hasStepHit ? ink.accent : ink.group}
                  strokeWidth={hasStepHit ? 1.75 : 1.5}
                  strokeDasharray="6 4"
                />
                <text
                  x={grp.x + grp.w / 2}
                  y={grp.y + 24}
                  textAnchor="middle"
                  fill={ink.text}
                  style={{
                    fontFamily: 'var(--font-sans)',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    letterSpacing: '-0.01em',
                  }}
                >
                  {grp.label}
                </text>
              </g>
            );
          })}
        </g>

        {/* Orthogonal Connectors + Animated Flow Signals */}
        <g>
          {spec.edges.map((edge) => {
            const d = roundedPath(edge.points, 8);
            if (!d) return null;
            const active = isEdgeHighlighted(edge);
            const dimmed = Boolean(activeStep && !active);
            const strokeColor = active ? ink.accent : ink.arrow;
            const labelText = edge.label;
            const labelW = labelText ? Math.max(26, labelText.length * LABEL_CH + 14) : 0;

            return (
              <g key={edge.id} style={{ opacity: dimmed ? 0.28 : 1, transition: 'opacity 200ms ease' }}>
                <path
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={active ? 2.1 : 1.5}
                  strokeDasharray={edge.dashed ? '6 4' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  markerEnd={`url(#${active ? arrowActiveId : arrowId})`}
                />

                {active && (
                  <circle r="3.5" fill={ink.accent}>
                    <animateMotion dur="1.45s" repeatCount="indefinite" path={d} />
                  </circle>
                )}

                {labelText && edge.labelAt && (
                  <g transform={`translate(${edge.labelAt[0]}, ${edge.labelAt[1]})`}>
                    <rect
                      x={-labelW / 2}
                      y={-10}
                      width={labelW}
                      height={20}
                      rx={5}
                      fill={ink.pillBg}
                      stroke={active ? ink.accent : ink.pillBorder}
                      strokeWidth={1}
                    />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      fill={active ? ink.accent : ink.pillText}
                      style={{
                        fontFamily: 'var(--font-sans)',
                        fontSize: '11px',
                        fontWeight: 500,
                      }}
                    >
                      {labelText}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* Semantic Flowchart Nodes */}
        <g>
          {spec.nodes.map((node) => {
            const isSelected = selectedId === node.id;
            const isHovered = hoveredId === node.id;
            const isStepActive = Boolean(activeStep && stepNodeSet.has(node.id));
            const isDimmed = Boolean(activeStep && !isStepActive);
            const isElevated = isSelected || isHovered || isStepActive;
            const toneStyle = tones[node.tone];
            const cx = node.x + node.w / 2;
            const cy = node.y + node.h / 2;

            const textCenterY =
              node.shape === 'cylinder'
                ? cy + CYL_RY * 0.45
                : node.shape === 'document'
                  ? cy - DOC_WAVE * 0.35
                  : cy;

            const titleLines = node.lines;
            const hasSub = Boolean(node.subLine);
            const lineStep = 14.5;
            const totalH = (titleLines.length - 1) * lineStep + (hasSub ? 14 : 0);
            const startY = textCenterY - totalH / 2 + 4;

            return (
              <g
                key={node.id}
                data-diagram-node="true"
                style={{
                  opacity: isDimmed ? 0.42 : 1,
                  transform: isElevated ? 'scale(1.025)' : 'scale(1)',
                  transformOrigin: `${cx}px ${cy}px`,
                  transition: 'opacity 180ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                  cursor: 'pointer',
                }}
                onMouseEnter={() => onHoverNode(node.id)}
                onMouseLeave={() => onHoverNode(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (selectedId === node.id) playBack();
                  else playNodeTap();
                  onSelectNode(selectedId === node.id ? null : node.id);
                }}
              >
                {isElevated && (
                  <rect
                    x={node.x - 4}
                    y={node.y - 4}
                    width={node.w + 8}
                    height={node.h + 8}
                    rx={node.shape === 'stadium' ? (node.h + 8) / 2 : 12}
                    fill="none"
                    stroke={ink.accent}
                    strokeWidth={1.5}
                    strokeOpacity={0.45}
                  />
                )}

                <NodeShapeGraphic
                  node={node}
                  fill={toneStyle.fill}
                  stroke={isSelected || isStepActive ? ink.accent : toneStyle.stroke}
                  strokeWidth={isSelected || isStepActive ? 2 : 1.5}
                  highlight={isSelected || isStepActive}
                  accentHex={ink.accent}
                />

                {titleLines.map((line, i) => (
                  <text
                    key={i}
                    x={cx}
                    y={startY + i * lineStep}
                    textAnchor="middle"
                    fill={ink.text}
                    style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize: '12px',
                      fontWeight: 700,
                      pointerEvents: 'none',
                    }}
                  >
                    {line}
                  </text>
                ))}

                {node.subLine && (
                  <text
                    x={cx}
                    y={startY + titleLines.length * lineStep}
                    textAnchor="middle"
                    fill={ink.sub}
                    style={{
                      fontFamily: 'var(--font-sans)',
                      fontSize: '10.5px',
                      fontWeight: 500,
                      pointerEvents: 'none',
                    }}
                  >
                    {node.subLine}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

export const PaperDiagram = React.memo(function PaperDiagram({
  spec,
  figNum = 1,
  isDark = false,
  className = '',
}: PaperDiagramProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [fullscreen, setFullscreen] = useState(false);

  const tones = isDark ? TONE_STYLES_DARK : TONE_STYLES;

  useEffect(() => {
    setSelectedId(null);
    setHoveredId(null);
    setActiveStepIdx(null);
    setPlaying(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [spec.id]);

  useEffect(() => {
    if (!playing || spec.steps.length === 0) return;
    const timer = window.setInterval(() => {
      setActiveStepIdx((prev) => {
        if (prev === null) return 0;
        if (prev >= spec.steps.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 2200);
    return () => window.clearInterval(timer);
  }, [playing, spec.steps.length]);

  const usedTones = useMemo(() => {
    const seen = new Set<NodeTone>();
    for (const n of spec.nodes) seen.add(n.tone);
    return Array.from(seen);
  }, [spec.nodes]);

  const inspectedNode = useMemo(() => {
    const targetId = selectedId ?? hoveredId;
    return targetId ? spec.nodes.find((n) => n.id === targetId) ?? null : null;
  }, [selectedId, hoveredId, spec.nodes]);

  const activeStep = activeStepIdx !== null ? spec.steps[activeStepIdx] : null;

  const handleTogglePlay = () => {
    if (spec.steps.length === 0) return;
    playToggle(!playing);
    if (playing) {
      setPlaying(false);
      return;
    }
    setSelectedId(null);
    setActiveStepIdx((prev) => (prev === null || prev >= spec.steps.length - 1 ? 0 : prev));
    setPlaying(true);
  };

  const handlePrevStep = () => {
    if (spec.steps.length === 0) return;
    playBack();
    setPlaying(false);
    setSelectedId(null);
    setActiveStepIdx((prev) => (prev === null ? 0 : Math.max(0, prev - 1)));
  };

  const handleNextStep = () => {
    if (spec.steps.length === 0) return;
    playNodeTap();
    setPlaying(false);
    setSelectedId(null);
    setActiveStepIdx((prev) => (prev === null ? 0 : Math.min(spec.steps.length - 1, prev + 1)));
  };

  const handleReset = () => {
    playBack();
    setPlaying(false);
    setActiveStepIdx(null);
    setSelectedId(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const zoomIn = () => {
    playToggle(true);
    setZoom((z) => Math.min(2.2, Math.round((z + 0.25) * 100) / 100));
  };
  const zoomOut = () => {
    playToggle(false);
    setZoom((z) => {
      const next = Math.max(1, Math.round((z - 0.25) * 100) / 100);
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  return (
    <figure
      className={`my-6 rounded-[4px] border border-border bg-card p-4 text-card-foreground sm:p-5 ${className}`}
    >
      {/* Compact Paper Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="label-chip font-medium text-foreground">Fig. {figNum}</span>
            <h3 className="truncate text-[14.5px] font-medium text-foreground">{spec.title}</h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {spec.steps.length > 0 && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTogglePlay}
                className="h-7 px-2 text-xs"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? 'Pause' : 'Walkthrough'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handlePrevStep}
                aria-label="Previous step"
                className="h-7 w-7"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleNextStep}
                aria-label="Next step"
                className="h-7 w-7"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </Button>
            </>
          )}

          <div className="mx-1 hidden h-4 w-px bg-border sm:block" />

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={zoomOut}
            disabled={zoom <= 1}
            aria-label="Zoom out"
            className="h-7 w-7"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={zoomIn}
            disabled={zoom >= 2.2}
            aria-label="Zoom in"
            className="h-7 w-7"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleReset}
            aria-label="Reset view"
            className="h-7 w-7"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => {
              playImageOpen();
              setFullscreen(true);
            }}
            aria-label="Fullscreen diagram"
            className="h-7 w-7"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Theme-Aware SVG Canvas (Pure White in Light, X-Dim Slate in Dark, Zero Clipping) */}
      <DiagramSvgCanvas
        spec={spec}
        isDark={isDark}
        activeStepIdx={activeStepIdx}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelectNode={setSelectedId}
        onHoverNode={setHoveredId}
        zoom={zoom}
        pan={pan}
        onPanChange={setPan}
      />

      {/* Semantic Color Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted-foreground">
        {usedTones.map((tone) => (
          <span key={tone} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-3.5 rounded-[2px] border"
              style={{ backgroundColor: tones[tone].fill, borderColor: tones[tone].stroke }}
            />
            <span>{tones[tone].label}</span>
          </span>
        ))}
      </div>

      {/* Stable-Height Inspector / Walkthrough Drawer (zero vertical layout shift / flicker on hover) */}
      <div className="mt-3 min-h-[104px]">
        {inspectedNode ? (
          <div className="rounded-[4px] border border-border bg-muted/50 p-3.5 text-foreground">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded-[2px] border"
                  style={{
                    backgroundColor: tones[inspectedNode.tone].fill,
                    borderColor: tones[inspectedNode.tone].stroke,
                  }}
                />
                <span className="text-[13.5px] font-semibold text-foreground">{inspectedNode.label}</span>
                <span className="label-chip">{SHAPE_LABELS[inspectedNode.shape]}</span>
                <span className="font-mono text-[11px] text-muted-foreground">{inspectedNode.detail.category}</span>
                {inspectedNode.detail.tensor && (
                  <span className="rounded-[2px] border border-cobalt/40 bg-cobalt-soft px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                    {inspectedNode.detail.tensor}
                  </span>
                )}
              </div>
              {selectedId && (
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                  aria-label="Close inspector"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              <RichMathText text={inspectedNode.detail.intuition} inline />
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px]">
              {inspectedNode.detail.io && (
                <span className="font-mono text-[11.5px] text-muted-foreground">
                  <strong className="font-semibold text-foreground">I/O:</strong> {inspectedNode.detail.io}
                </span>
              )}
              {inspectedNode.detail.formula && (
                <span className="rounded-[3px] border border-border bg-card px-2 py-0.5">
                  <KatexFormula formula={inspectedNode.detail.formula} />
                </span>
              )}
              {inspectedNode.detail.linkTo && (
                <Link
                  to={inspectedNode.detail.linkTo}
                  className="inline-flex items-center gap-1 font-mono text-[11.5px] font-medium text-cobalt hover:underline"
                >
                  Open phase
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </div>
        ) : activeStep ? (
          <div className="rounded-[4px] border border-cobalt/45 bg-cobalt-soft p-3.5 text-foreground">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-[2px] bg-cobalt px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-white">
                  Step {(activeStepIdx ?? 0) + 1}/{spec.steps.length}
                </span>
                <span className="text-[13.5px] font-semibold text-foreground">{activeStep.title}</span>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="font-mono text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Clear highlight
              </button>
            </div>
            <div className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              <RichMathText text={activeStep.description} inline />
            </div>
            {activeStep.formula && (
              <div className="mt-2 inline-block rounded-[3px] border border-border bg-card px-2.5 py-1">
                <KatexFormula formula={activeStep.formula} />
              </div>
            )}
          </div>
        ) : (
          <div className="flex min-h-[104px] items-center rounded-[4px] border border-dashed border-border/80 bg-muted/20 px-4 text-[12px] text-muted-foreground">
            Click or hover any block to inspect tensor shapes, I/O, and formulas — or press Walkthrough for step-by-step flow.
          </div>
        )}
      </div>

      {/* Scientific Paper Figure Caption */}
      <figcaption className="mt-3 border-t border-border pt-2.5 text-[12.5px] leading-relaxed text-muted-foreground">
        <strong className="font-semibold text-foreground">Fig. {figNum}.</strong> {spec.title}. {spec.caption}
      </figcaption>

      {/* Fullscreen Paper Modal */}
      <Dialog open={fullscreen} onOpenChange={setFullscreen}>
        <DialogContent className="top-[5%] max-w-[92vw] border-border bg-card p-5 text-card-foreground">
          <DialogTitle className="mb-3 flex items-center gap-2 text-foreground">
            <span className="label-chip">Fig. {figNum}</span>
            <span>{spec.title}</span>
          </DialogTitle>
          <DiagramSvgCanvas
            spec={spec}
            isDark={isDark}
            activeStepIdx={activeStepIdx}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelectNode={setSelectedId}
            onHoverNode={setHoveredId}
            zoom={zoom}
            pan={pan}
            onPanChange={setPan}
            tall
          />
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            <strong className="font-semibold text-foreground">Fig. {figNum}.</strong> {spec.caption}
          </p>
        </DialogContent>
      </Dialog>
    </figure>
  );
});
