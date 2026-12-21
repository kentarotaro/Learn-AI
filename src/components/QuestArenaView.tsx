import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { EditorView, keymap } from '@codemirror/view';
import { Prec } from '@codemirror/state';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Circle,
  ExternalLink,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  Shuffle,
  Lightbulb,
  Timer,
  Trophy,
  Unlock,
  X,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { RichMathText } from './RichMathText.tsx';
import { formatClock } from './StudyTimerWidget.tsx';
import {
  playBack,
  playCheckpoint,
  playClick,
  playComplete,
  playError,
  playLessonOpen,
  playNodeTap,
  playSuccess,
  playToggle,
} from '@/lib/soundEffects';

interface QuestWorldItem {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  phasesLabel: string;
  accentTone: 'feature' | 'processing' | 'model' | 'serving';
}

interface QuestLevelItem {
  id: string;
  level: number;
  worldId: string;
  track?: 'ai-quest' | 'dsa-pattern';
  pattern?: string;
  leetcodeNum?: number;
  sourceCredit?: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  xp: number;
  phaseNumber: number;
  lessonLink: string;
  summary: string;
  prompt: string;
  constraints: string[];
  functionName: string;
  starterCode: string;
  hints: string[];
  examples: Array<{ input: string; output: string; note?: string }>;
  sampleCount: number;
  totalCases: number;
}

interface QuestProgress {
  solvedIds: string[];
  xp: number;
  levelCode: Record<string, string>;
  openedChests?: string[];
  bestTimes?: Record<string, number>;
}

interface QuestCaseVerdict {
  index: number;
  name: string;
  hidden: boolean;
  passed: boolean;
  inputPreview: string;
  expected: string;
  actual: string;
  stdout: string;
  error?: string;
  durationMs: number;
}

interface GradeResponse {
  ok: boolean;
  mode: 'sample' | 'submit';
  levelId: string;
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  durationMs: number;
  compileError?: string;
  cases: QuestCaseVerdict[];
  newlyCleared?: boolean;
  xpAwarded?: number;
  solveTimeSec?: number;
  bestTimeSec?: number;
  isNewBest?: boolean;
  progress?: QuestProgress;
}

interface WorldChestInfo {
  id: string;
  worldId: string;
  title: string;
  tip: string;
  paperRef: string;
  paperUrl: string;
}

const WORLD_CHESTS: Record<string, WorldChestInfo> = {
  'math-shoal': {
    id: 'chest-math-shoal',
    worldId: 'math-shoal',
    title: 'Numerical Stability Scroll',
    tip: 'Always subtract max(x) before exp(x) in Softmax and Cross-Entropy. That single identity prevents float16/bfloat16 NaN explosions in real LLM pretraining.',
    paperRef: 'Parr & Howard — The Matrix Calculus You Need for Deep Learning (arXiv:1802.01528)',
    paperUrl: 'https://arxiv.org/abs/1802.01528',
  },
  'neural-valley': {
    id: 'chest-neural-valley',
    worldId: 'neural-valley',
    title: 'Residual Stream Relic',
    tip: 'RMSNorm skips mean-centering to save ~15% normalization compute compared to LayerNorm while keeping gradient norms stable across 80+ Transformer layers.',
    paperRef: 'He et al. — Deep Residual Learning (arXiv:1512.03385)',
    paperUrl: 'https://arxiv.org/abs/1512.03385',
  },
  'transformer-peaks': {
    id: 'chest-transformer-peaks',
    worldId: 'transformer-peaks',
    title: 'FlashAttention Compass',
    tip: 'Attention is memory-bandwidth bound, not FLOP bound! Tiling Q/K/V inside fast GPU SRAM turns O(N²) HBM reads into O(N) without changing a single output bit.',
    paperRef: 'Dao et al. — FlashAttention (arXiv:2205.14135)',
    paperUrl: 'https://arxiv.org/abs/2205.14135',
  },
  'agent-summit': {
    id: 'chest-agent-summit',
    worldId: 'agent-summit',
    title: 'Agent Reliability Emblem',
    tip: 'Reciprocal Rank Fusion (RRF, k=60) beats naive score blending whenever dense cosine scores and BM25 lexical scores live on incompatible scales.',
    paperRef: 'Yao et al. — ReAct: Synergizing Reasoning and Acting (arXiv:2210.03629)',
    paperUrl: 'https://arxiv.org/abs/2210.03629',
  },
};

const WORLD_PALETTE: Record<
  string,
  {
    accent: string;
    pillLight: string;
    pillDark: string;
    borderLight: string;
    borderDark: string;
    zoneLabel: string;
    icon: 'camp' | 'spark' | 'layers' | 'compass';
  }
> = {
  'math-shoal': {
    accent: '#F25C66',
    pillLight: '#FFF1F2',
    pillDark: '#2E1A1E',
    borderLight: '#F4A2A8',
    borderDark: '#7F323A',
    zoneLabel: 'Math & Tensor Workstation',
    icon: 'camp',
  },
  'neural-valley': {
    accent: '#D95AD9',
    pillLight: '#FDF2FE',
    pillDark: '#2C1A2F',
    borderLight: '#E5A2EB',
    borderDark: '#75337A',
    zoneLabel: 'Neural Core Operation Cabin',
    icon: 'spark',
  },
  'transformer-peaks': {
    accent: '#4F6EF7',
    pillLight: '#EEF2FF',
    pillDark: '#192138',
    borderLight: '#93ADFF',
    borderDark: '#3F5499',
    zoneLabel: 'Transformer Attention Observatory',
    icon: 'layers',
  },
  'agent-summit': {
    accent: '#0EA5E9',
    pillLight: '#EFF8FF',
    pillDark: '#132636',
    borderLight: '#7DD3FC',
    borderDark: '#265E82',
    zoneLabel: 'RAG & Agent Command Summit',
    icon: 'compass',
  },
};

const questLightTheme = EditorView.theme({
  '&': { backgroundColor: '#FFFFFF', color: '#11131A', fontSize: '13px', fontFamily: 'var(--font-mono)', height: '100%' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.6' },
  '.cm-content': { padding: '12px 0', caretColor: '#4F6EF7' },
  '.cm-gutters': { backgroundColor: '#F8F9FB', color: '#94A3B8', borderRight: '1px solid #E2E6EE', minWidth: '40px' },
  '.cm-activeLineGutter': { backgroundColor: '#EEF1F6', color: '#11131A' },
  '.cm-activeLine': { backgroundColor: 'rgba(17, 19, 26, 0.025)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(79, 110, 247, 0.16) !important' },
  '&.cm-focused': { outline: 'none' },
});

const questDarkTheme = EditorView.theme(
  {
    '&': { backgroundColor: '#111113', color: '#F4F4F5', fontSize: '13px', fontFamily: 'var(--font-mono)', height: '100%' },
    '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.6' },
    '.cm-content': { padding: '12px 0', caretColor: '#8EA8FF' },
    '.cm-gutters': { backgroundColor: '#09090B', color: '#71717A', borderRight: '1px solid #27272A', minWidth: '40px' },
    '.cm-activeLineGutter': { backgroundColor: '#18181B', color: '#F4F4F5' },
    '.cm-activeLine': { backgroundColor: 'rgba(255, 255, 255, 0.04)' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(142, 168, 255, 0.24) !important' },
    '&.cm-focused': { outline: 'none' },
  },
  { dark: true }
);

const questLightHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.moduleKeyword], color: '#3B5BDB', fontWeight: '600' },
  { tag: [t.function(t.variableName), t.definition(t.variableName), t.className], color: '#0284C7' },
  { tag: [t.string, t.special(t.string)], color: '#3F6212' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#B45309' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#71717A', fontStyle: 'italic' },
  { tag: [t.variableName, t.propertyName], color: '#11131A' },
  { tag: [t.typeName, t.self], color: '#BE123C' },
]);

const questDarkHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.moduleKeyword], color: '#93ADFF', fontWeight: '600' },
  { tag: [t.function(t.variableName), t.definition(t.variableName), t.className], color: '#8CC8F8' },
  { tag: [t.string, t.special(t.string)], color: '#C7F284' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#FFD180' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#71717A', fontStyle: 'italic' },
  { tag: [t.variableName, t.propertyName], color: '#F4F4F5' },
  { tag: [t.typeName, t.self], color: '#FF9494' },
]);

function difficultyChipClass(diff: 'Easy' | 'Medium' | 'Hard'): string {
  if (diff === 'Easy') return 'border-[#84cc16]/50 bg-[#c7f284]/20 text-foreground';
  if (diff === 'Medium') return 'border-[#f59e0b]/50 bg-[#ffd180]/20 text-foreground';
  return 'border-[#f43f5e]/50 bg-[#ff9494]/20 text-foreground';
}

function getRankTitle(solvedCount: number): string {
  if (solvedCount >= 14) return 'Rank 4 · Systems Architect';
  if (solvedCount >= 9) return 'Rank 3 · Attention Builder';
  if (solvedCount >= 4) return 'Rank 2 · Gradient Engineer';
  return 'Rank 1 · Tensor Apprentice';
}

/** Crisp vector treasure chest icon (closed warm gold/wood vs opened glowing gem state). */
function TreasureChestSvg({
  x,
  y,
  opened,
  unlocked,
}: {
  x: number;
  y: number;
  opened: boolean;
  unlocked: boolean;
}) {
  const opacity = unlocked || opened ? 1 : 0.45;
  return (
    <g transform={`translate(${x - 20}, ${y - 18})`} opacity={opacity}>
      {/* Chest shadow */}
      <ellipse cx="20" cy="34" rx="16" ry="3.5" fill="rgba(0,0,0,0.22)" />
      {/* Chest base */}
      <rect x="4" y="15" width="32" height="17" rx="3" fill={opened ? '#B45309' : '#92400E'} stroke="#F59E0B" strokeWidth="1.6" />
      {/* Lid */}
      {opened ? (
        <>
          <path d="M 3 14 L 7 4 Q 20 1 33 4 L 37 14 Z" fill="#D97706" stroke="#FCD34D" strokeWidth="1.5" />
          {/* Inner light */}
          <ellipse cx="20" cy="14" rx="12" ry="3.5" fill="#FEF08A" />
        </>
      ) : (
        <path d="M 3 16 Q 3 7 12 7 L 28 7 Q 37 7 37 16 Z" fill="#B45309" stroke="#FBBF24" strokeWidth="1.6" />
      )}
      {/* Gold straps */}
      <rect x="9" y="8" width="3" height="24" fill="#FBBF24" opacity="0.85" />
      <rect x="28" y="8" width="3" height="24" fill="#FBBF24" opacity="0.85" />
      {/* Clasp */}
      <rect x="17" y="13" width="6" height="7" rx="1.5" fill="#FDE68A" stroke="#78350F" strokeWidth="1" />
      <circle cx="20" cy="16.5" r="1.2" fill="#78350F" />
    </g>
  );
}

/** Crisp emblem inside each stage pill circle (camp, spark, layers, compass, check, or lock). */
function StageEmblemGlyph({
  kind,
  cx,
  cy,
}: {
  kind: 'camp' | 'spark' | 'layers' | 'compass' | 'check' | 'lock';
  cx: number;
  cy: number;
}) {
  if (kind === 'check') {
    return (
      <path
        d={`M ${cx - 6} ${cy + 0.5} L ${cx - 1.5} ${cy + 5} L ${cx + 6.5} ${cy - 4.5}`}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === 'lock') {
    return (
      <g stroke="#FFFFFF" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <rect x={cx - 5.5} y={cy - 1} width="11" height="8" rx="1.8" />
        <path d={`M ${cx - 3.5} ${cy - 1} V ${cy - 4} A 3.5 3.5 0 0 1 ${cx + 3.5} ${cy - 4} V ${cy - 1}`} />
      </g>
    );
  }
  if (kind === 'camp') {
    return (
      <path
        d={`M ${cx - 7} ${cy + 5} L ${cx} ${cy - 6.5} L ${cx + 7} ${cy + 5} Z M ${cx - 2.2} ${cy + 5} L ${cx} ${cy + 0.5} L ${cx + 2.2} ${cy + 5}`}
        fill="#FFFFFF"
        fillOpacity="0.92"
        stroke="#FFFFFF"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    );
  }
  if (kind === 'spark') {
    return (
      <path
        d={`M ${cx} ${cy - 7} Q ${cx + 1.5} ${cy - 1.5} ${cx + 7} ${cy} Q ${cx + 1.5} ${cy + 1.5} ${cx} ${cy + 7} Q ${cx - 1.5} ${cy + 1.5} ${cx - 7} ${cy} Q ${cx - 1.5} ${cy - 1.5} ${cx} ${cy - 7} Z`}
        fill="#FFFFFF"
      />
    );
  }
  if (kind === 'layers') {
    return (
      <g stroke="#FFFFFF" strokeWidth="1.6" fill="none" strokeLinejoin="round" strokeLinecap="round">
        <polygon points={`${cx},${cy - 6.5} ${cx + 7},${cy - 2.5} ${cx},${cy + 1.5} ${cx - 7},${cy - 2.5}`} fill="#FFFFFF" fillOpacity="0.28" />
        <polyline points={`${cx - 7},${cy + 1.5} ${cx},${cy + 5.5} ${cx + 7},${cy + 1.5}`} />
      </g>
    );
  }
  // compass
  return (
    <g stroke="#FFFFFF" strokeWidth="1.5" fill="none">
      <circle cx={cx} cy={cy} r="6.8" />
      <polygon points={`${cx},${cy - 4.2} ${cx + 2.5},${cy + 2.5} ${cx},${cy + 1} ${cx - 2.5},${cy + 2.5}`} fill="#FFFFFF" stroke="none" />
    </g>
  );
}

export function QuestArenaView({
  isDark,
  viewMode = 'map',
}: {
  isDark: boolean;
  viewMode?: 'map' | 'problems';
}) {
  const [worlds, setWorlds] = useState<QuestWorldItem[]>([]);
  const [levels, setLevels] = useState<QuestLevelItem[]>([]);
  const [allProblems, setAllProblems] = useState<QuestLevelItem[]>([]);
  const [progress, setProgress] = useState<QuestProgress>({
    solvedIds: [],
    xp: 0,
    levelCode: {},
    openedChests: [],
    bestTimes: {},
  });
  const [loading, setLoading] = useState(true);
  const [unlockAll, setUnlockAll] = useState(false);

  // Problem Set filter states
  const [trackFilter, setTrackFilter] = useState<'all' | 'ai-quest' | 'dsa-pattern'>('all');
  const [diffFilter, setDiffFilter] = useState<'all' | 'Easy' | 'Medium' | 'Hard'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'solved'>('all');
  const [patternFilter, setPatternFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [activeLevelId, setActiveLevelId] = useState<string | null>(null);
  const [activeChestModal, setActiveChestModal] = useState<(WorldChestInfo & { newlyOpened?: boolean }) | null>(null);

  const [code, setCode] = useState('');
  const [hintsShown, setHintsShown] = useState(0);
  const [grading, setGrading] = useState<'sample' | 'submit' | null>(null);
  const [verdict, setVerdict] = useState<GradeResponse | null>(null);
  const [selectedCaseIdx, setSelectedCaseIdx] = useState(0);

  // Per-problem live solve timer (tracks how fast the learner solves the active case)
  const [solveSeconds, setSolveSeconds] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);
  const solveSecondsRef = useRef(0);
  solveSecondsRef.current = solveSeconds;

  const codeRef = useRef(code);
  codeRef.current = code;
  const activeLevelIdRef = useRef(activeLevelId);
  activeLevelIdRef.current = activeLevelId;

  useEffect(() => {
    fetch('/api/quests')
      .then((r) => r.json())
      .then((d) => {
        const lvs = (d.levels || []) as QuestLevelItem[];
        const probs = (d.problems || lvs) as QuestLevelItem[];
        setWorlds(d.worlds || []);
        setLevels(lvs);
        setAllProblems(probs);
        setProgress(d.progress || { solvedIds: [], xp: 0, levelCode: {}, openedChests: [], bestTimes: {} });
      })
      .finally(() => setLoading(false));
  }, []);

  // Tick live solve timer every second while a problem is open and not paused
  useEffect(() => {
    if (!activeLevelId || timerPaused) return;
    const id = window.setInterval(() => {
      setSolveSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeLevelId, timerPaused]);

  const solvedSet = useMemo(() => new Set(progress.solvedIds), [progress.solvedIds]);
  const openedChestSet = useMemo(() => new Set(progress.openedChests || []), [progress.openedChests]);

  const highestUnlockedLevel = useMemo(() => {
    let highest = 1;
    for (const lv of levels) {
      if (solvedSet.has(lv.id)) highest = Math.max(highest, lv.level + 1);
    }
    return Math.min(levels.length || 1, highest);
  }, [levels, solvedSet]);

  const activeLevel = useMemo(
    () => (activeLevelId ? allProblems.find((l) => l.id === activeLevelId) ?? null : null),
    [activeLevelId, allProblems]
  );

  const availablePatterns = useMemo(() => {
    const set = new Set<string>();
    for (const p of allProblems) {
      if (p.pattern) set.add(p.pattern);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allProblems]);

  const filteredProblems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProblems.filter((p) => {
      if (trackFilter !== 'all' && (p.track || 'ai-quest') !== trackFilter) return false;
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false;
      if (statusFilter === 'solved' && !solvedSet.has(p.id)) return false;
      if (statusFilter === 'todo' && solvedSet.has(p.id)) return false;
      if (patternFilter !== 'all' && p.pattern !== patternFilter) return false;
      if (!q) return true;
      const hay = `${p.title} ${p.pattern || ''} ${p.functionName} ${p.leetcodeNum ? `#${p.leetcodeNum}` : ''} ${p.summary}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allProblems, diffFilter, patternFilter, searchQuery, solvedSet, statusFilter, trackFilter]);

  const openLevel = useCallback(
    (lv: QuestLevelItem) => {
      playNodeTap();
      setActiveLevelId(lv.id);
      setCode(progress.levelCode[lv.id] ?? lv.starterCode);
      setHintsShown(0);
      setVerdict(null);
      setSelectedCaseIdx(0);
      setSolveSeconds(0);
      setTimerPaused(false);
    },
    [progress.levelCode]
  );

  const handleOpenChest = useCallback(
    async (chest: WorldChestInfo, canOpen: boolean) => {
      if (!canOpen) {
        playError();
        return;
      }
      playComplete();
      try {
        const res = await fetch('/api/quests/open-chest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chestId: chest.id }),
        });
        const data = await res.json();
        if (data.progress) setProgress(data.progress);
        setActiveChestModal({ ...chest, newlyOpened: Boolean(data.newlyOpened) });
      } catch {
        setActiveChestModal(chest);
      }
    },
    []
  );

  const runGrader = useCallback(async (mode: 'sample' | 'submit') => {
    const id = activeLevelIdRef.current;
    if (!id) return;
    playClick();
    setGrading(mode);
    try {
      const res = await fetch('/api/quests/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          levelId: id,
          code: codeRef.current,
          mode,
          elapsedSec: solveSecondsRef.current,
        }),
      });
      const data = (await res.json()) as GradeResponse;
      setVerdict(data);
      const firstFail = data.cases.findIndex((c) => !c.passed);
      setSelectedCaseIdx(firstFail >= 0 ? firstFail : 0);
      if (data.progress) setProgress(data.progress);

      if (data.allPassed) {
        if (mode === 'submit') {
          setTimerPaused(true);
          playComplete();
        } else {
          playSuccess();
        }
      } else {
        playError();
      }
    } catch {
      playError();
    } finally {
      setGrading(null);
    }
  }, []);

  const editorExtensions = useMemo(() => {
    const keys = Prec.highest(
      keymap.of([
        {
          key: 'Mod-Enter',
          run: () => {
            void runGrader('sample');
            return true;
          },
        },
        {
          key: 'Mod-Shift-Enter',
          run: () => {
            void runGrader('submit');
            return true;
          },
        },
      ])
    );
    return [
      keys,
      isDark ? questDarkTheme : questLightTheme,
      syntaxHighlighting(isDark ? questDarkHighlight : questLightHighlight),
      python(),
    ];
  }, [isDark, runGrader]);

  // Deterministic S-curve coordinate layout for the LeetCode Quest Adventure Map
  const mapLayout = useMemo(() => {
    const SVG_W = 1040;
    const PILL_W = 292;
    const PILL_H = 58;
    const ZONE_HEAD_H = 50;
    const STEP_Y = 96;
    // Organic winding X positions cycling right-of-center -> center -> left-of-center -> center
    const X_WAVE = [575, 455, 600, 465];

    const zones: Array<{
      world: QuestWorldItem;
      topY: number;
      palette: (typeof WORLD_PALETTE)[string];
      nodes: Array<{ lv: QuestLevelItem; cx: number; cy: number }>;
      chest?: { info: WorldChestInfo; anchorX: number; anchorY: number; cx: number; cy: number; side: 'left' | 'right' };
    }> = [];

    let cursorY = 12;
    worlds.forEach((world, wIdx) => {
      const wLevels = levels.filter((l) => l.worldId === world.id);
      const palette = WORLD_PALETTE[world.id] || WORLD_PALETTE['math-shoal'];
      const topY = cursorY;
      cursorY += ZONE_HEAD_H;

      const nodes = wLevels.map((lv, idx) => {
        const waveIdx = (wIdx * 2 + idx) % X_WAVE.length;
        const cx = X_WAVE[waveIdx];
        const cy = cursorY + 34;
        cursorY += STEP_Y;
        return { lv, cx, cy };
      });

      const chestInfo = WORLD_CHESTS[world.id];
      let chest: (typeof zones)[number]['chest'];
      if (chestInfo && nodes.length >= 2) {
        const anchorNode = nodes[1];
        const side: 'left' | 'right' = anchorNode.cx > 520 ? 'left' : 'right';
        const anchorX = side === 'right' ? anchorNode.cx + PILL_W / 2 : anchorNode.cx - PILL_W / 2;
        const chestX = side === 'right' ? anchorX + 86 : anchorX - 86;
        chest = { info: chestInfo, anchorX, anchorY: anchorNode.cy, cx: chestX, cy: anchorNode.cy, side };
      }

      cursorY += 20;
      zones.push({ world, topY, palette, nodes, chest });
    });

    const allNodes = zones.flatMap((z) => z.nodes.map((n) => ({ ...n, accent: z.palette.accent })));
    return { SVG_W, PILL_W, PILL_H, totalH: Math.max(460, cursorY + 24), zones, allNodes };
  }, [levels, worlds]);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center font-mono text-xs text-muted-foreground">
          Loading AI Engineering Quest map...
        </CardContent>
      </Card>
    );
  }

  // ===================== CODING ARENA VIEW (LEETCODE SPLIT-PANE + LIVE CASE TIMER) =====================
  if (activeLevel) {
    const isCleared = solvedSet.has(activeLevel.id);
    const activeIdx = allProblems.findIndex((l) => l.id === activeLevel.id);
    const nextLevel = activeIdx >= 0 && activeIdx + 1 < allProblems.length ? allProblems[activeIdx + 1] : null;
    const activeCase = verdict?.cases?.[selectedCaseIdx] ?? null;
    const bestSec = progress.bestTimes?.[activeLevel.id];

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-border bg-card px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => {
                playBack();
                setActiveLevelId(null);
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {viewMode === 'problems' ? 'Problem Set' : 'Quest Map'}
            </Button>
            <span className="font-mono text-xs text-muted-foreground">
              {activeLevel.leetcodeNum ? `LC #${activeLevel.leetcodeNum}` : `Lv ${activeLevel.level}`}
            </span>
            <h2 className="text-[15px] font-medium text-foreground">{activeLevel.title}</h2>
            {activeLevel.pattern && <span className="label-chip">{activeLevel.pattern}</span>}
            <span className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10.5px] ${difficultyChipClass(activeLevel.difficulty)}`}>
              {activeLevel.difficulty}
            </span>
            <span className="label-chip tabular-nums">+{activeLevel.xp} XP</span>
            {isCleared && (
              <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#84cc16]/60 bg-[#c7f284]/20 px-2 py-0.5 font-mono text-[10.5px] text-foreground">
                <Check className="h-3 w-3" />
                Solved
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Live Per-Case Solve Stopwatch + Best Time Record */}
            <div className="inline-flex items-center rounded-[3px] border border-border bg-muted/40 font-mono text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-foreground">
                <Timer className="h-3.5 w-3.5 text-cobalt" strokeWidth={1.6} />
                <span className="font-medium">{formatClock(solveSeconds)}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextPaused = !timerPaused;
                  playToggle(!nextPaused);
                  setTimerPaused(nextPaused);
                }}
                title={timerPaused ? 'Resume case timer' : 'Pause case timer'}
                className="border-l border-border px-2 py-1 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
              >
                {timerPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  playBack();
                  setSolveSeconds(0);
                  setTimerPaused(false);
                }}
                title="Reset case timer"
                className="border-l border-border px-2 py-1 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>

            {typeof bestSec === 'number' && (
              <span className="label-chip tabular-nums text-foreground" title="Fastest accepted submission time">
                Best {formatClock(bestSec)}
              </span>
            )}

            <Link
              to={activeLevel.lessonLink}
              onClick={() => playLessonOpen()}
              className="inline-flex items-center gap-1 font-mono text-xs text-cobalt hover:underline"
            >
              Phase {activeLevel.phaseNumber} lesson
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Card className="flex flex-col">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-sm">Problem specification</CardTitle>
              <CardDescription>
                <RichMathText text={activeLevel.summary} inline />
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 pt-4 text-[13.5px] leading-relaxed">
              <RichMathText text={activeLevel.prompt} className="text-foreground/90" />

              <div className="space-y-2.5">
                <div className="font-mono text-[11px] font-medium text-muted-foreground">Examples</div>
                {activeLevel.examples.map((ex, i) => (
                  <div key={i} className="space-y-1 rounded-[4px] border border-border bg-muted/40 p-3 font-mono text-xs">
                    <div>
                      <span className="text-muted-foreground">Input: </span>
                      <span className="text-foreground">{ex.input}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Output: </span>
                      <span className="text-cobalt">{ex.output}</span>
                    </div>
                    {ex.note && (
                      <div className="font-sans text-[11.5px] text-muted-foreground">
                        Note: <RichMathText text={ex.note} inline />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-medium text-muted-foreground">Constraints</div>
                <ul className="ml-4 list-disc space-y-1 text-xs text-muted-foreground">
                  {activeLevel.constraints.map((c, idx) => (
                    <li key={idx}>
                      <RichMathText text={c} inline />
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-muted-foreground">
                    <Lightbulb className="h-3.5 w-3.5 text-cobalt" />
                    Mentor hints ({hintsShown}/{activeLevel.hints.length})
                  </span>
                  {hintsShown < activeLevel.hints.length && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => {
                        playCheckpoint();
                        setHintsShown((n) => Math.min(activeLevel.hints.length, n + 1));
                      }}
                    >
                      Reveal hint {hintsShown + 1}
                    </Button>
                  )}
                </div>
                {hintsShown > 0 && (
                  <div className="space-y-2">
                    {activeLevel.hints.slice(0, hintsShown).map((h, i) => (
                      <div key={i} className="rounded-[3px] border-l-2 border-cobalt bg-muted/40 px-3 py-2 text-xs text-foreground/90">
                        <span className="mr-1.5 font-mono text-[10.5px] text-cobalt">Hint {i + 1}:</span>
                        <RichMathText text={h} inline />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-col overflow-hidden rounded-[4px] border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-3.5 py-2">
              <span className="font-mono text-xs text-foreground">
                def <span className="text-cobalt">{activeLevel.functionName}</span>(...)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  onClick={() => {
                    playBack();
                    setCode(activeLevel.starterCode);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  disabled={grading !== null}
                  onClick={() => void runGrader('sample')}
                >
                  <Play className="h-3.5 w-3.5" />
                  {grading === 'sample' ? 'Running...' : 'Run Samples'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-3 text-xs"
                  disabled={grading !== null}
                  onClick={() => void runGrader('submit')}
                >
                  <Send className="h-3.5 w-3.5" />
                  {grading === 'submit' ? 'Grading...' : 'Submit'}
                </Button>
              </div>
            </div>

            <div className="border-b border-border bg-card">
              <CodeMirror
                key={`${activeLevel.id}-${isDark ? 'dark' : 'light'}`}
                value={code}
                height="320px"
                theme="none"
                extensions={editorExtensions}
                onChange={(val) => setCode(val)}
                basicSetup={{
                  lineNumbers: true,
                  highlightActiveLine: true,
                  indentOnInput: true,
                  bracketMatching: true,
                  closeBrackets: true,
                  autocompletion: true,
                  tabSize: 4,
                }}
              />
            </div>

            <div className="flex-1 space-y-3 bg-background/50 p-4">
              {verdict?.mode === 'submit' && verdict.allPassed && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#84cc16]/60 bg-[#c7f284]/15 px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                    <Trophy className="h-4 w-4 text-cobalt" />
                    <span>
                      Accepted! {verdict.passedCount}/{verdict.totalCount} passed
                      {typeof verdict.solveTimeSec === 'number' ? ` · Solved in ${formatClock(verdict.solveTimeSec)}` : ''}
                      {verdict.isNewBest ? ' · Personal Best!' : ''}
                      {verdict.newlyCleared ? ` · +${verdict.xpAwarded} XP` : ''}
                    </span>
                  </div>
                  {nextLevel && (
                    <Button size="sm" className="h-7 px-2.5 text-xs" onClick={() => openLevel(nextLevel)}>
                      Next: {nextLevel.leetcodeNum ? `#${nextLevel.leetcodeNum}` : `Lv ${nextLevel.level}`}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              )}

              {!verdict ? (
                <div className="font-mono text-xs text-muted-foreground">
                  {activeLevel.sampleCount} sample cases · {activeLevel.totalCases} total cases on Submit. Press{' '}
                  <strong className="text-foreground">Run Samples</strong> (<code>Ctrl+Enter</code>) to test your code, or{' '}
                  <strong className="text-foreground">Submit</strong> (<code>Ctrl+Shift+Enter</code>) to clear this level.
                </div>
              ) : verdict.compileError ? (
                <div className="space-y-1.5">
                  <div className="font-mono text-xs font-medium text-destructive">Compile / Runtime Error</div>
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-[4px] border border-destructive/45 bg-destructive/10 p-3 font-mono text-xs text-destructive">
                    {verdict.compileError}
                  </pre>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {verdict.cases.map((c, idx) => (
                        <button
                          key={c.index}
                          type="button"
                          onClick={() => {
                            playClick();
                            setSelectedCaseIdx(idx);
                          }}
                          className={`inline-flex items-center gap-1 rounded-[3px] border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                            selectedCaseIdx === idx
                              ? 'border-foreground bg-accent text-foreground'
                              : 'border-border bg-card text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {c.passed ? (
                            <Check className="h-3 w-3 text-[#84cc16]" strokeWidth={2.2} />
                          ) : (
                            <X className="h-3 w-3 text-destructive" strokeWidth={2.2} />
                          )}
                          {c.hidden ? `Hidden ${idx + 1}` : `Case ${idx + 1}`}
                        </button>
                      ))}
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {verdict.passedCount}/{verdict.totalCount} passed · {verdict.durationMs} ms
                    </span>
                  </div>

                  {activeCase && (
                    <div className="space-y-2 rounded-[4px] border border-border bg-card p-3 font-mono text-xs">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-foreground">{activeCase.name}</span>
                        <span className={activeCase.passed ? 'text-[#84cc16]' : 'text-destructive'}>
                          {activeCase.passed ? 'PASS' : 'FAIL'} · {activeCase.durationMs} ms
                        </span>
                      </div>
                      <div className="text-muted-foreground">
                        Input: <span className="text-foreground">{activeCase.inputPreview}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-[3px] border border-border bg-muted/40 p-2">
                          <div className="text-[10px] text-muted-foreground">Expected</div>
                          <div className="mt-0.5 break-all text-foreground">{activeCase.expected}</div>
                        </div>
                        <div className="rounded-[3px] border border-border bg-muted/40 p-2">
                          <div className="text-[10px] text-muted-foreground">Actual</div>
                          <div className={`mt-0.5 break-all ${activeCase.passed ? 'text-foreground' : 'text-destructive'}`}>
                            {activeCase.actual || '(none)'}
                          </div>
                        </div>
                      </div>
                      {activeCase.stdout && (
                        <div className="rounded-[3px] border border-border bg-muted/30 p-2">
                          <div className="text-[10px] text-muted-foreground">stdout</div>
                          <pre className="mt-0.5 whitespace-pre-wrap text-[11.5px] text-foreground">{activeCase.stdout}</pre>
                        </div>
                      )}
                      {activeCase.error && (
                        <pre className="overflow-x-auto whitespace-pre-wrap rounded-[3px] border border-destructive/45 bg-destructive/10 p-2 text-[11.5px] text-destructive">
                          {activeCase.error}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===================== LEETCODE PROBLEM SET TABLE VIEW (ALL 42 AI + DSA PROBLEMS) =====================
  if (viewMode === 'problems') {
    const aiProblems = allProblems.filter((p) => (p.track || 'ai-quest') === 'ai-quest');
    const dsaProblems = allProblems.filter((p) => p.track === 'dsa-pattern');
    const aiSolved = aiProblems.filter((p) => solvedSet.has(p.id)).length;
    const dsaSolved = dsaProblems.filter((p) => solvedSet.has(p.id)).length;
    const totalSolvedAll = allProblems.filter((p) => solvedSet.has(p.id)).length;

    const pickRandom = () => {
      const pool = filteredProblems.filter((p) => !solvedSet.has(p.id));
      const list = pool.length > 0 ? pool : filteredProblems;
      if (list.length === 0) return;
      const chosen = list[Math.floor(Math.random() * list.length)];
      openLevel(chosen);
    };

    return (
      <div className="space-y-4">
        {/* Problem Set Header & KPI Summary */}
        <Card>
          <CardContent className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
                  <span>{getRankTitle(totalSolvedAll)}</span>
                  <span>·</span>
                  <span className="font-semibold text-foreground tabular-nums">{progress.xp} XP</span>
                  <span>·</span>
                  <span className="tabular-nums">
                    Solved {totalSolvedAll}/{allProblems.length}
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">
                    AI {aiSolved}/{aiProblems.length} · DSA {dsaSolved}/{dsaProblems.length}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-medium text-foreground">
                  Coding Problem Set (AI Engineering + LeetCode DSA Patterns)
                </h2>
              </div>

              <Button size="sm" variant="outline" onClick={pickRandom}>
                <Shuffle className="h-3.5 w-3.5" />
                Pick random
              </Button>
            </div>

            {/* Filters Row */}
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${allProblems.length})` },
                    { id: 'ai-quest', label: `AI Engineering (${aiProblems.length})` },
                    { id: 'dsa-pattern', label: `DSA Patterns (${dsaProblems.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setTrackFilter(t.id);
                    }}
                    className={`rounded-[3px] border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                      trackFilter === t.id
                        ? 'border-foreground bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}

                <span className="mx-1 hidden h-4 w-px bg-border sm:inline-block" />

                {(['all', 'Easy', 'Medium', 'Hard'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      playClick();
                      setDiffFilter(d);
                    }}
                    className={`rounded-[3px] border px-2 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                      diffFilter === d
                        ? 'border-foreground bg-accent font-medium text-foreground'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {d === 'all' ? 'Any diff' : d}
                  </button>
                ))}

                <span className="mx-1 hidden h-4 w-px bg-border sm:inline-block" />

                {(['all', 'todo', 'solved'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      playClick();
                      setStatusFilter(st);
                    }}
                    className={`rounded-[3px] border px-2 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'border-foreground bg-accent font-medium text-foreground'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {st === 'all' ? 'All status' : st === 'todo' ? 'Todo' : 'Solved'}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={patternFilter}
                  onChange={(e) => {
                    playClick();
                    setPatternFilter(e.target.value);
                  }}
                  className="h-8 rounded-[3px] border border-input bg-background px-2.5 font-mono text-[11.5px] text-foreground outline-none focus:border-cobalt"
                >
                  <option value="all">All patterns ({availablePatterns.length})</option>
                  {availablePatterns.map((pat) => (
                    <option key={pat} value={pat}>
                      {pat}
                    </option>
                  ))}
                </select>

                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search problem or #..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* LeetCode-style Problem Table */}
        <div className="overflow-x-auto rounded-[5px] border border-border bg-card">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 font-mono text-[11px] text-muted-foreground">
              <tr>
                <th className="w-10 px-3.5 py-2.5 font-normal">Done</th>
                <th className="w-16 px-2.5 py-2.5 font-normal">ID</th>
                <th className="px-3 py-2.5 font-normal">Problem</th>
                <th className="hidden px-3 py-2.5 font-normal md:table-cell">Pattern</th>
                <th className="w-24 px-3 py-2.5 font-normal">Difficulty</th>
                <th className="w-24 px-3 py-2.5 font-normal">Best Time</th>
                <th className="hidden w-20 px-3 py-2.5 text-right font-normal sm:table-cell">XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredProblems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    No problems match the current filter.
                  </td>
                </tr>
              ) : (
                filteredProblems.map((p) => {
                  const solved = solvedSet.has(p.id);
                  const bestSec = progress.bestTimes?.[p.id];
                  return (
                    <tr
                      key={p.id}
                      onClick={() => openLevel(p)}
                      className="group transition-colors hover:bg-accent/55 cursor-pointer"
                    >
                      <td className="px-3.5 py-3">
                        {solved ? (
                          <Check className="h-4 w-4 text-[#22C55E]" strokeWidth={2.2} />
                        ) : (
                          <Circle className="h-3.5 w-3.5 text-muted-foreground/45" strokeWidth={1.5} />
                        )}
                      </td>
                      <td className="px-2.5 py-3 font-mono text-[11px] tabular-nums text-muted-foreground">
                        {p.leetcodeNum ? `#${p.leetcodeNum}` : `AI-${String(p.level).padStart(2, '0')}`}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-[13.5px] text-foreground group-hover:text-cobalt">
                          {p.title}
                        </div>
                        <div className="mt-0.5 line-clamp-1 text-[11.5px] text-muted-foreground">
                          <RichMathText text={p.summary} inline />
                        </div>
                      </td>
                      <td className="hidden px-3 py-3 md:table-cell">
                        <span className="label-chip">{p.pattern || 'Core'}</span>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-block rounded-[2px] border px-2 py-0.5 font-mono text-[10.5px] ${difficultyChipClass(
                            p.difficulty
                          )}`}
                        >
                          {p.difficulty}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11.5px] tabular-nums text-muted-foreground">
                        {typeof bestSec === 'number' ? (
                          <span className="inline-flex items-center gap-1 text-foreground">
                            <Timer className="h-3 w-3 text-cobalt" />
                            {formatClock(bestSec)}
                          </span>
                        ) : (
                          '--'
                        )}
                      </td>
                      <td className="hidden px-3 py-3 text-right font-mono text-[11px] tabular-nums text-muted-foreground sm:table-cell">
                        +{p.xp}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Clean Source Attribution Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-card px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
          <span>
            DSA pattern taxonomy &amp; 26 canonical interview problems adapted from{' '}
            <strong className="font-medium text-foreground">ashishps1/awesome-leetcode-resources</strong> (GPL-3.0)
          </span>
          <a
            href="https://github.com/ashishps1/awesome-leetcode-resources"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playClick()}
            className="inline-flex items-center gap-1 text-cobalt hover:underline"
          >
            awesome-leetcode-resources
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    );
  }

  // ===================== LEETCODE QUEST WINDING S-CURVE ADVENTURE MAP =====================
  const solvedCount = progress.solvedIds.length;
  const totalLevels = levels.length;
  const nextActiveLevel = levels.find((l) => !solvedSet.has(l.id)) || levels[0];

  return (
    <div className="overflow-hidden rounded-[6px] border border-border bg-card">
      {/* Top Quest Milestone Bar (Connected Checkmark Orbs inspired by LeetCode Quest) */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-card px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <span>{getRankTitle(solvedCount)}</span>
              <span>·</span>
              <span className="font-semibold text-foreground tabular-nums">{progress.xp} XP</span>
            </div>
            <h2 className="text-lg font-medium text-foreground">AI Engineering Quest</h2>
          </div>
        </div>

        {/* Connected Horizontal Checkmark Milestone Orbs */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
              {solvedCount}/{totalLevels}
            </span>
            <div className="flex items-center">
              {worlds.map((w, idx) => {
                const wLevels = levels.filter((l) => l.worldId === w.id);
                const wDone = wLevels.filter((l) => solvedSet.has(l.id)).length;
                const cleared = wLevels.length > 0 && wDone === wLevels.length;
                const started = wDone > 0;
                return (
                  <React.Fragment key={w.id}>
                    {idx > 0 && (
                      <div
                        className="h-1 w-7 rounded-full transition-colors"
                        style={{
                          backgroundColor: cleared
                            ? '#22C55E'
                            : started
                              ? 'var(--brand-cobalt)'
                              : 'var(--border)',
                        }}
                      />
                    )}
                    <div
                      title={`${w.name}: ${wDone}/${wLevels.length} cleared`}
                      className="flex size-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold transition-colors"
                      style={{
                        backgroundColor: cleared
                          ? '#22C55E'
                          : started
                            ? 'var(--brand-cobalt)'
                            : 'var(--muted)',
                        borderColor: cleared
                          ? '#16A34A'
                          : started
                            ? 'var(--brand-cobalt)'
                            : 'var(--border)',
                        color: cleared || started ? '#FFFFFF' : 'var(--muted-foreground)',
                      }}
                    >
                      {cleared ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : w.order}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {nextActiveLevel && (
              <Button size="sm" onClick={() => openLevel(nextActiveLevel)}>
                <Play className="h-3.5 w-3.5" />
                {solvedCount > 0 ? `Continue Lv ${nextActiveLevel.level}` : 'Start Level 1'}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                playCheckpoint();
                setUnlockAll((v) => !v);
              }}
            >
              {unlockAll ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {unlockAll ? 'Free access on' : 'Unlock all'}
            </Button>
          </div>
        </div>
      </div>

      {/* Full-Width Checkerboard Adventure Map with Winding S-Curve Dashed Trail + Pill Nodes + Treasure Chests */}
      <div className="checker-canvas w-full overflow-x-auto">
        <svg
          role="img"
          aria-label="AI Engineering Quest Winding Level Map"
          width={mapLayout.SVG_W}
          height={mapLayout.totalH}
          viewBox={`0 0 ${mapLayout.SVG_W} ${mapLayout.totalH}`}
          className="mx-auto block w-full max-w-[1160px]"
          style={{ height: 'auto', minWidth: '720px' }}
        >
          {/* Horizontal World Zone Headers & Dividers */}
          {mapLayout.zones.map((z) => {
            const wDone = z.nodes.filter((n) => solvedSet.has(n.lv.id)).length;
            return (
              <g key={`zone-${z.world.id}`}>
                <line
                  x1={0}
                  y1={z.topY}
                  x2={mapLayout.SVG_W}
                  y2={z.topY}
                  stroke={isDark ? '#27272A' : '#E2E6EE'}
                  strokeWidth={1}
                />
                <text
                  x={28}
                  y={z.topY + 26}
                  fill={isDark ? '#A1A1AA' : '#52525B'}
                  style={{ fontFamily: 'var(--font-sans)', fontSize: '13px', fontWeight: 600 }}
                >
                  {z.palette.zoneLabel}
                </text>
                <text
                  x={mapLayout.SVG_W - 28}
                  y={z.topY + 26}
                  textAnchor="end"
                  fill={isDark ? '#71717A' : '#71717A'}
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}
                >
                  {z.world.phasesLabel} · {wDone}/{z.nodes.length} cleared
                </text>
              </g>
            );
          })}

          {/* Continuous Winding S-Curve Dashed Trail Connecting All 16 Levels */}
          {mapLayout.allNodes.map((node, idx) => {
            if (idx === mapLayout.allNodes.length - 1) return null;
            const next = mapLayout.allNodes[idx + 1];
            const midY = (node.cy + next.cy) / 2;
            const d = `M ${node.cx} ${node.cy + mapLayout.PILL_H / 2} C ${node.cx} ${midY + 14}, ${next.cx} ${midY - 14}, ${next.cx} ${next.cy - mapLayout.PILL_H / 2}`;
            const trailUnlocked = unlockAll || next.lv.level <= highestUnlockedLevel;
            return (
              <path
                key={`trail-${node.lv.id}`}
                d={d}
                fill="none"
                stroke={trailUnlocked ? node.accent : isDark ? '#3F3F46' : '#CBD5E1'}
                strokeWidth={2.2}
                strokeDasharray="4 6"
                strokeLinecap="round"
                opacity={trailUnlocked ? 0.9 : 0.6}
              />
            );
          })}

          {/* Horizontal Dashed Branches & Interactive Treasure Chests (1 per World) */}
          {mapLayout.zones.map((z) => {
            if (!z.chest) return null;
            const c = z.chest;
            const worldStarted = z.nodes.some((n) => solvedSet.has(n.lv.id));
            const chestUnlocked = unlockAll || worldStarted;
            const chestOpened = openedChestSet.has(c.info.id);
            const lineEnd = c.side === 'right' ? c.cx - 24 : c.cx + 24;

            return (
              <g key={c.info.id}>
                <line
                  x1={c.anchorX}
                  y1={c.anchorY}
                  x2={lineEnd}
                  y2={c.cy}
                  stroke={chestUnlocked ? z.palette.accent : isDark ? '#3F3F46' : '#CBD5E1'}
                  strokeWidth={2}
                  strokeDasharray="3.5 5"
                  strokeLinecap="round"
                />
                <g
                  style={{ cursor: chestUnlocked ? 'pointer' : 'not-allowed' }}
                  onClick={() => void handleOpenChest(c.info, chestUnlocked)}
                >
                  <TreasureChestSvg x={c.cx} y={c.cy} opened={chestOpened} unlocked={chestUnlocked} />
                  <text
                    x={c.cx}
                    y={c.cy + 30}
                    textAnchor="middle"
                    fill={chestOpened ? '#22C55E' : chestUnlocked ? '#D97706' : isDark ? '#71717A' : '#94A3B8'}
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '10px', fontWeight: 600 }}
                  >
                    {chestOpened ? 'CLAIMED' : chestUnlocked ? '+50 XP' : 'LOCKED'}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Tactile Pill-Shaped Stage Nodes with Circular Emblems */}
          {mapLayout.zones.map((z) =>
            z.nodes.map(({ lv, cx, cy }) => {
              const cleared = solvedSet.has(lv.id);
              const unlocked = unlockAll || lv.level <= highestUnlockedLevel;
              const isCurrent = lv.level === highestUnlockedLevel && !cleared;

              const pillX = cx - mapLayout.PILL_W / 2;
              const pillY = cy - mapLayout.PILL_H / 2;
              const pillFill = isDark
                ? unlocked
                  ? z.palette.pillDark
                  : '#141417'
                : unlocked
                  ? z.palette.pillLight
                  : '#F4F4F6';
              const pillStroke = isCurrent
                ? z.palette.accent
                : cleared
                  ? '#22C55E'
                  : unlocked
                    ? isDark
                      ? z.palette.borderDark
                      : z.palette.borderLight
                    : isDark
                      ? '#27272A'
                      : '#D4D4D8';

              const emblemCx = pillX + 29;
              const emblemFill = cleared
                ? '#22C55E'
                : unlocked
                  ? z.palette.accent
                  : isDark
                    ? '#3F3F46'
                    : '#A1A1AA';
              const glyphKind = cleared ? 'check' : unlocked ? z.palette.icon : 'lock';

              return (
                <g
                  key={lv.id}
                  className={isCurrent ? 'quest-float' : undefined}
                  style={{ cursor: unlocked ? 'pointer' : 'not-allowed' }}
                  onClick={() => {
                    if (unlocked) openLevel(lv);
                    else playError();
                  }}
                >
                  {/* Active halo ring */}
                  {isCurrent && (
                    <rect
                      x={pillX - 5}
                      y={pillY - 5}
                      width={mapLayout.PILL_W + 10}
                      height={mapLayout.PILL_H + 10}
                      rx={34}
                      fill="none"
                      stroke={z.palette.accent}
                      strokeWidth={2}
                      strokeOpacity={0.42}
                    />
                  )}

                  {/* Main rounded pill body */}
                  <rect
                    x={pillX}
                    y={pillY}
                    width={mapLayout.PILL_W}
                    height={mapLayout.PILL_H}
                    rx={29}
                    fill={pillFill}
                    stroke={pillStroke}
                    strokeWidth={isCurrent ? 2.2 : 1.6}
                  />

                  {/* Left circular emblem badge */}
                  <circle cx={emblemCx} cy={cy} r={19} fill={emblemFill} />
                  <StageEmblemGlyph kind={glyphKind} cx={emblemCx} cy={cy} />

                  {/* Level Title & Meta */}
                  <text
                    x={pillX + 58}
                    y={cy - 3}
                    fill={unlocked ? (isDark ? '#F4F4F5' : '#11131A') : isDark ? '#71717A' : '#71717A'}
                    style={{ fontFamily: 'var(--font-sans)', fontSize: '13px', fontWeight: 700 }}
                  >
                    {lv.title.length > 26 ? `${lv.title.slice(0, 25).trimEnd()}…` : lv.title}
                  </text>
                  <text
                    x={pillX + 58}
                    y={cy + 14}
                    fill={unlocked ? (isDark ? '#A1A1AA' : '#52525B') : isDark ? '#52525B' : '#94A3B8'}
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '10.5px', fontWeight: 500 }}
                  >
                    Lv {lv.level} · {lv.difficulty} · +{lv.xp} XP
                  </text>
                </g>
              );
            })
          )}
        </svg>
      </div>

      {/* Treasure Chest Unlocked Dialog */}
      <Dialog open={Boolean(activeChestModal)} onOpenChange={(o) => !o && setActiveChestModal(null)}>
        <DialogContent className="max-w-md border-border bg-card p-6 text-card-foreground">
          {activeChestModal && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 font-mono text-xs text-cobalt">
                <Sparkles className="h-4 w-4" />
                <span>
                  {activeChestModal.newlyOpened ? 'Treasure unlocked · +50 Bonus XP' : 'Bonus insight unlocked'}
                </span>
              </div>
              <DialogTitle className="text-lg font-medium text-foreground">
                {activeChestModal.title}
              </DialogTitle>
              <p className="text-sm leading-relaxed text-muted-foreground">{activeChestModal.tip}</p>
              <a
                href={activeChestModal.paperUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-[4px] border border-border bg-muted/50 px-3 py-2 font-mono text-xs text-foreground hover:border-foreground"
              >
                <span className="truncate">{activeChestModal.paperRef}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-cobalt" />
              </a>
              <div className="flex justify-end">
                <Button size="sm" onClick={() => setActiveChestModal(null)}>
                  Keep exploring
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
