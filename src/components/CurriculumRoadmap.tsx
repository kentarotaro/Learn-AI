import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { INK, INK_DARK, TONE_STYLES, TONE_STYLES_DARK, type NodeTone } from '@/lib/paperDiagrams';
import { playClick, playLessonOpen, playNodeTap } from '@/lib/soundEffects';
import type { CatalogData, LessonItem, PhaseItem, ProgressState } from '@/types';

interface CurriculumRoadmapProps {
  catalog: CatalogData;
  progress: ProgressState;
  learningStatuses: Map<number, string>;
  selectedPhase: number | 'all';
  onSelectPhase: (phase: number | 'all') => void;
  isDark: boolean;
}

const STAGE_FILTERS = [
  { id: 'all', label: 'All (P0–P19)', min: 0, max: 19 },
  { id: 's1', label: 'Foundations (P0–P2)', min: 0, max: 2 },
  { id: 's2', label: 'Deep Learning (P3–P6)', min: 3, max: 6 },
  { id: 's3', label: 'Transformers & GenAI (P7–P10)', min: 7, max: 10 },
  { id: 's4', label: 'RAG & Agents (P11–P14)', min: 11, max: 14 },
  { id: 's5', label: 'Systems & Safety (P15–P19)', min: 15, max: 19 },
];

function toneForPhase(num: number): NodeTone {
  if (num <= 1) return 'data';
  if (num === 2) return 'processing';
  if (num >= 3 && num <= 6) return 'feature';
  if (num === 7 || num === 10) return 'model';
  if (num === 8 || num === 9 || num === 12) return 'analysis';
  if (num === 11 || num === 13 || num === 14) return 'gate';
  return 'serving';
}

function truncateText(text: string, maxChars: number): string {
  return text.length <= maxChars ? text : `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

function pickKeyLessons(phase: PhaseItem, maxLeaves = 4): LessonItem[] {
  if (phase.lessons.length <= maxLeaves) return phase.lessons;
  // Pick first 2 foundational lessons + middle + late capstone lesson so the branch summarizes the whole phase
  const lastIdx = phase.lessons.length - 1;
  const midIdx = Math.floor(lastIdx * 0.5);
  const picks = [0, 1, midIdx, lastIdx];
  const seen = new Set<number>();
  const out: LessonItem[] = [];
  for (const idx of picks) {
    if (!seen.has(idx) && phase.lessons[idx]) {
      seen.add(idx);
      out.push(phase.lessons[idx]);
    }
  }
  return out;
}

export const CurriculumRoadmap = React.memo(function CurriculumRoadmap({
  catalog,
  progress,
  learningStatuses,
  selectedPhase,
  onSelectPhase,
  isDark,
}: CurriculumRoadmapProps) {
  const navigate = useNavigate();
  const [stageFilter, setStageFilter] = useState<string>('all');

  const ink = isDark ? INK_DARK : INK;
  const tones = isDark ? TONE_STYLES_DARK : TONE_STYLES;
  const spineColor = ink.accent;

  const completedSet = useMemo(() => new Set(progress.completedModules), [progress.completedModules]);
  const checkpoints = progress.checkpoints || {};

  const visiblePhases = useMemo(() => {
    const f = STAGE_FILTERS.find((s) => s.id === stageFilter) || STAGE_FILTERS[0];
    return catalog.phases.filter((p) => p.number >= f.min && p.number <= f.max);
  }, [catalog.phases, stageFilter]);

  const totalCompleted = useMemo(
    () => catalog.phases.reduce((acc, p) => acc + p.lessons.filter((l) => completedSet.has(l.id)).length, 0),
    [catalog.phases, completedSet]
  );

  // Geometric constants on a clean 1120-unit logical coordinate plane
  const SVG_W = 1120;
  const CX = 560;
  const MID_W = 248;
  const MID_H = 54;
  const MID_X = CX - MID_W / 2;
  const LEAF_W = 304;
  const LEAF_H = 34;
  const LEAF_GAP = 8;
  const LEFT_X = 44;
  const RIGHT_X = SVG_W - 44 - LEAF_W; // 772
  const ROW_GAP = 42;
  const HEADER_H = 196;

  // Compute deterministic Y layout for every phase block along the central spine
  const layout = useMemo(() => {
    let cursorY = HEADER_H + 24;
    const rows = visiblePhases.map((phase, idx) => {
      const side: 'right' | 'left' = idx % 2 === 0 ? 'right' : 'left';
      const leaves = pickKeyLessons(phase, 4);
      const extraCount = Math.max(0, phase.lessons.length - leaves.length);
      const totalLeaves = leaves.length + (extraCount > 0 ? 1 : 0);
      const stackH = totalLeaves * LEAF_H + Math.max(0, totalLeaves - 1) * LEAF_GAP;
      const blockH = Math.max(MID_H + 12, stackH);
      const cy = cursorY + blockH / 2;
      const midY = cy - MID_H / 2;
      const stackTopY = cy - stackH / 2;

      const leafNodes = leaves.map((lesson, li) => ({
        kind: 'lesson' as const,
        lesson,
        x: side === 'right' ? RIGHT_X : LEFT_X,
        y: stackTopY + li * (LEAF_H + LEAF_GAP),
        cy: stackTopY + li * (LEAF_H + LEAF_GAP) + LEAF_H / 2,
      }));

      const moreNode =
        extraCount > 0
          ? {
              kind: 'more' as const,
              label: `+${extraCount} more lessons in Phase ${phase.number} →`,
              x: side === 'right' ? RIGHT_X : LEFT_X,
              y: stackTopY + leaves.length * (LEAF_H + LEAF_GAP),
              cy: stackTopY + leaves.length * (LEAF_H + LEAF_GAP) + LEAF_H / 2,
            }
          : null;

      cursorY += blockH + ROW_GAP;
      return { phase, side, cy, midY, leafNodes, moreNode };
    });

    const totalH = Math.max(HEADER_H + 140, cursorY + 12);
    return { rows, totalH };
  }, [visiblePhases]);

  const firstSpineY = HEADER_H - 16;
  const lastRowCy = layout.rows[layout.rows.length - 1]?.cy ?? HEADER_H + 40;

  return (
    <div className="rounded-[4px] border border-border bg-card">
      {/* Stage Quick Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {STAGE_FILTERS.map((sf) => {
            const active = stageFilter === sf.id;
            return (
              <button
                key={sf.id}
                type="button"
                onClick={() => {
                  playClick();
                  setStageFilter(sf.id);
                }}
                className={`rounded-[3px] border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                  active
                    ? 'border-foreground bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:border-foreground/45 hover:text-foreground'
                }`}
              >
                {sf.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
          <span>Click phase to filter · Click topic to open lesson</span>
          {selectedPhase !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectPhase('all')}
              className="font-medium text-cobalt hover:underline cursor-pointer"
            >
              Clear P{selectedPhase}
            </button>
          )}
        </div>
      </div>

      {/* roadmap.sh-style Vertical Spine SVG Canvas on subtle checkerboard */}
      <div className="checker-canvas w-full overflow-x-auto p-3 sm:p-5">
        <svg
          role="img"
          aria-label="AI Engineering from Scratch Learning Roadmap"
          width={SVG_W}
          height={layout.totalH}
          viewBox={`0 0 ${SVG_W} ${layout.totalH}`}
          className="mx-auto block w-full max-w-[1180px]"
          style={{ height: 'auto', minWidth: '760px' }}
        >

          {/* ================= TOP COMPANION BOXES (roadmap.sh Header Pattern) ================= */}
          {/* Left Companion Card: Prerequisites & Related Tracks */}
          <g>
            <rect
              x={LEFT_X}
              y={18}
              width={LEAF_W}
              height={150}
              rx={8}
              fill={ink.groupFill}
              stroke={ink.stroke}
              strokeWidth={1.5}
            />
            <text
              x={LEFT_X + LEAF_W / 2}
              y={42}
              textAnchor="middle"
              fill={ink.text}
              style={{ fontFamily: 'var(--font-sans)', fontSize: '12.5px', fontWeight: 700 }}
            >
              Prerequisites &amp; Practice Tracks
            </text>

            {[
              { label: 'Phase 0 · Setup & Tooling', to: '/curriculum?phase=0', action: () => onSelectPhase(0) },
              { label: 'AI Quest Arena (16 Levels)', to: '/playground', action: () => navigate('/playground') },
              { label: 'Research Papers (arXiv cs.AI)', to: '/papers', action: () => navigate('/papers') },
            ].map((item, i) => (
              <g
                key={item.label}
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  playClick();
                  item.action();
                }}
              >
                <rect
                  x={LEFT_X + 14}
                  y={54 + i * 34}
                  width={LEAF_W - 28}
                  height={28}
                  rx={5}
                  fill={isDark ? '#18181B' : '#F1F3F6'}
                  stroke={ink.pillBorder}
                  strokeWidth={1}
                />
                <text
                  x={LEFT_X + LEAF_W / 2}
                  y={72 + i * 34}
                  textAnchor="middle"
                  fill={ink.text}
                  style={{ fontFamily: 'var(--font-sans)', fontSize: '11.5px', fontWeight: 500 }}
                >
                  {item.label}
                </text>
              </g>
            ))}
          </g>

          {/* Center Top Dotted Intro + Title */}
          <line
            x1={CX}
            y1={16}
            x2={CX}
            y2={96}
            stroke={spineColor}
            strokeWidth={2.5}
            strokeDasharray="2 7"
            strokeLinecap="round"
          />
          <text
            x={CX}
            y={128}
            textAnchor="middle"
            fill={ink.text}
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '23px',
              fontWeight: 600,
              letterSpacing: '-0.025em',
            }}
          >
            AI Engineering
          </text>
          <text
            x={CX}
            y={150}
            textAnchor="middle"
            fill={ink.sub}
            style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}
          >
            Phase 0 → Phase 19 · {catalog.totalModules} modules
          </text>

          {/* Right Companion Card: Live Study Progress */}
          <g>
            <rect
              x={RIGHT_X}
              y={18}
              width={LEAF_W}
              height={150}
              rx={8}
              fill={ink.groupFill}
              stroke={ink.stroke}
              strokeWidth={1.5}
            />
            <text
              x={RIGHT_X + LEAF_W / 2}
              y={44}
              textAnchor="middle"
              fill={ink.text}
              style={{ fontFamily: 'var(--font-sans)', fontSize: '12.5px', fontWeight: 700 }}
            >
              Local Progress &amp; Checkpoints
            </text>
            <text
              x={RIGHT_X + LEAF_W / 2}
              y={74}
              textAnchor="middle"
              fill={spineColor}
              style={{ fontFamily: 'var(--font-display)', fontSize: '22px', fontWeight: 600 }}
            >
              {totalCompleted} / {catalog.totalModules}
            </text>
            <text
              x={RIGHT_X + LEAF_W / 2}
              y={95}
              textAnchor="middle"
              fill={ink.sub}
              style={{ fontFamily: 'var(--font-sans)', fontSize: '11.5px' }}
            >
              modules completed · ~{catalog.totalCurriculumHours}h total
            </text>
            <g
              style={{ cursor: 'pointer' }}
              onClick={() => {
                playLessonOpen();
                navigate(`/curriculum/${progress.lastActiveModule || 'phases/01-math-foundations/01-linear-algebra-intuition'}`);
              }}
            >
              <rect
                x={RIGHT_X + 20}
                y={114}
                width={LEAF_W - 40}
                height={34}
                rx={6}
                fill={isDark ? '#F4F4F5' : '#11131A'}
              />
              <text
                x={RIGHT_X + LEAF_W / 2}
                y={135}
                textAnchor="middle"
                fill={isDark ? '#09090B' : '#FFFFFF'}
                style={{ fontFamily: 'var(--font-sans)', fontSize: '12px', fontWeight: 600 }}
              >
                Resume active checkpoint →
              </text>
            </g>
          </g>

          {/* ================= CENTRAL SOLID VERTICAL SPINE ================= */}
          <line
            x1={CX}
            y1={firstSpineY}
            x2={CX}
            y2={lastRowCy}
            stroke={spineColor}
            strokeWidth={3}
            strokeLinecap="round"
          />

          {/* ================= CURVED DOTTED BRANCHES + PHASE NODES + LEAF TOPICS ================= */}
          {layout.rows.map(({ phase, side, cy, midY, leafNodes, moreNode }) => {
            const tone = toneForPhase(phase.number);
            const toneStyle = tones[tone];
            const isSelected = selectedPhase === phase.number;
            const pDone = phase.lessons.filter((l) => completedSet.has(l.id)).length;
            const pComplete = pDone > 0 && pDone === phase.lessons.length;
            const status = (learningStatuses.get(phase.number) || 'Do').toLowerCase();

            const branchStartX = side === 'right' ? MID_X + MID_W : MID_X;
            const allTargets = [...leafNodes, ...(moreNode ? [moreNode] : [])];

            return (
              <g key={phase.number}>
                {/* Smooth Curved Dotted Bezier Connectors (roadmap.sh signature fan) */}
                {allTargets.map((target, tIdx) => {
                  const endX = side === 'right' ? target.x : target.x + LEAF_W;
                  const ctrlOffset = Math.abs(endX - branchStartX) * 0.48;
                  const c1x = side === 'right' ? branchStartX + ctrlOffset : branchStartX - ctrlOffset;
                  const c2x = side === 'right' ? endX - ctrlOffset : endX + ctrlOffset;
                  const d = `M ${branchStartX} ${cy} C ${c1x} ${cy}, ${c2x} ${target.cy}, ${endX} ${target.cy}`;

                  return (
                    <path
                      key={tIdx}
                      d={d}
                      fill="none"
                      stroke={spineColor}
                      strokeWidth={2}
                      strokeDasharray="2.5 5.5"
                      strokeLinecap="round"
                      opacity={isSelected ? 1 : 0.78}
                    />
                  );
                })}

                {/* Central Phase Pill Milestone Node with Circular Emblem */}
                <g
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    playNodeTap();
                    onSelectPhase(isSelected ? 'all' : phase.number);
                  }}
                >
                  {isSelected && (
                    <rect
                      x={MID_X - 5}
                      y={midY - 5}
                      width={MID_W + 10}
                      height={MID_H + 10}
                      rx={32}
                      fill="none"
                      stroke={spineColor}
                      strokeWidth={2}
                      strokeOpacity={0.5}
                    />
                  )}
                  <rect
                    x={MID_X}
                    y={midY}
                    width={MID_W}
                    height={MID_H}
                    rx={MID_H / 2}
                    fill={toneStyle.fill}
                    stroke={isSelected ? spineColor : toneStyle.stroke}
                    strokeWidth={isSelected ? 2.2 : 1.75}
                  />
                  {/* Circular Phase Emblem Badge */}
                  <circle
                    cx={MID_X + 27}
                    cy={cy}
                    r={18}
                    fill={pComplete ? '#22C55E' : toneStyle.stroke}
                  />
                  <text
                    x={MID_X + 27}
                    y={cy + 4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 700 }}
                  >
                    {pComplete ? '✓' : `P${phase.number}`}
                  </text>
                  <text
                    x={MID_X + 54}
                    y={midY + 23}
                    fill={ink.text}
                    style={{ fontFamily: 'var(--font-sans)', fontSize: '12.5px', fontWeight: 700 }}
                  >
                    {truncateText(phase.name, 22)}
                  </text>
                  <text
                    x={MID_X + 54}
                    y={midY + 40}
                    fill={ink.sub}
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 500 }}
                  >
                    {pDone}/{phase.lessons.length} · ~{phase.estHours}h · {status}
                  </text>
                </g>

                {/* Branch Topic Leaf Pills (Clickable directly into Lesson Reader!) */}
                {leafNodes.map((leaf) => {
                  const done = completedSet.has(leaf.lesson.id);
                  const cp = checkpoints[leaf.lesson.id];
                  const inProg = !done && cp?.status === 'in_progress';

                  return (
                    <g
                      key={leaf.lesson.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        playLessonOpen();
                        navigate(`/curriculum/${leaf.lesson.id}`);
                      }}
                    >
                      <rect
                        x={leaf.x}
                        y={leaf.y}
                        width={LEAF_W}
                        height={LEAF_H}
                        rx={17}
                        fill={isDark ? '#141417' : '#FFFFFF'}
                        stroke={done ? '#22C55E' : toneStyle.stroke}
                        strokeWidth={1.35}
                      />
                      {/* Status Marker Orb */}
                      <circle
                        cx={leaf.x + 17}
                        cy={leaf.cy}
                        r={5}
                        fill={
                          done
                            ? '#22C55E'
                            : inProg
                              ? spineColor
                              : toneStyle.fill
                        }
                        stroke={done ? '#16A34A' : toneStyle.stroke}
                        strokeWidth={1}
                      />
                      <text
                        x={leaf.x + 31}
                        y={leaf.cy + 4}
                        fill={ink.text}
                        style={{ fontFamily: 'var(--font-sans)', fontSize: '12px', fontWeight: 500 }}
                      >
                        {truncateText(`${leaf.lesson.number} ${leaf.lesson.title}`, 33)}
                      </text>
                    </g>
                  );
                })}

                {/* "+N more lessons" Branch Pill */}
                {moreNode && (
                  <g
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSelectPhase(phase.number)}
                  >
                    <rect
                      x={moreNode.x}
                      y={moreNode.y}
                      width={LEAF_W}
                      height={LEAF_H}
                      rx={17}
                      fill={isDark ? '#111113' : '#F8F9FB'}
                      stroke={ink.group}
                      strokeWidth={1.25}
                      strokeDasharray="4 3"
                    />
                    <text
                      x={moreNode.x + LEAF_W / 2}
                      y={moreNode.cy + 4}
                      textAnchor="middle"
                      fill={spineColor}
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 500 }}
                    >
                      {moreNode.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
});
