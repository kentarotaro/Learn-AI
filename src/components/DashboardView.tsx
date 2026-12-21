import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { ArrowRight, Check, Play } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { PaperDiagram } from './PaperDiagram.tsx';
import { ExternalVisualGallery } from './ExternalVisualGallery.tsx';
import { DASHBOARD_DIAGRAM } from '@/lib/paperDiagrams';
import { CERTIFICATION_TRACKS, EXTERNAL_ARCHITECTURE_VISUALS } from '@/lib/externalVisuals';
import { playClick, playLessonOpen } from '@/lib/soundEffects';
import type { AppStateResponse, CatalogData } from '@/types';

interface DashboardViewProps {
  catalog: CatalogData;
  appState: AppStateResponse;
  isDark: boolean;
}

const phaseChartConfig: ChartConfig = {
  completed: {
    label: 'Completed',
    color: 'var(--brand-cobalt)',
  },
  remaining: {
    label: 'Remaining',
    color: 'var(--chart-2)',
  },
};

export function DashboardView({ catalog, appState, isDark }: DashboardViewProps) {
  const navigate = useNavigate();
  const completedSet = new Set(appState.progress.completedModules);
  const completedCount = catalog.phases.reduce(
    (acc, p) => acc + p.lessons.filter((l) => completedSet.has(l.id)).length,
    0
  );
  const overallPct =
    catalog.totalModules > 0 ? Math.round((completedCount / catalog.totalModules) * 1000) / 10 : 0;

  const placementData = appState.placement.data;
  const learning = appState.learning;
  const entryPhaseNum = placementData?.entryPhase ?? 1;
  const entryPointText =
    placementData?.entryPhaseName || learning.placement?.['entry point'] || 'Phase 1: Math Foundations';
  const paceText = learning.placement?.['pace'] || `${placementData?.interview?.hoursPerWeek || '~5 h'}/week`;

  const allLessons = catalog.phases.flatMap((p) =>
    p.lessons.map((l) => ({ ...l, phaseNumber: p.number, phaseName: p.name }))
  );
  const activeLesson =
    allLessons.find((l) => l.id === appState.progress.lastActiveModule) ||
    allLessons.find((l) => l.phaseNumber === entryPhaseNum) ||
    allLessons[0];

  const pathStatusMap = new Map<number, string>();
  for (const row of learning.path || []) {
    pathStatusMap.set(row.phase, row.status);
  }

  const phaseChartData = catalog.phases.map((p) => {
    const done = p.lessons.filter((l) => completedSet.has(l.id)).length;
    return {
      phaseLabel: `P${p.number}`,
      phaseNumber: p.number,
      name: p.name,
      total: p.lessons.length,
      completed: done,
      remaining: Math.max(0, p.lessons.length - done),
      hours: p.estHours,
      status: pathStatusMap.get(p.number) || 'Do',
    };
  });

  const domainMapping = [
    { id: 'math', label: 'Math & statistics', phases: [1] },
    { id: 'ml', label: 'Classical ML', phases: [2] },
    { id: 'dl', label: 'Deep learning', phases: [3, 4, 8, 9] },
    { id: 'nlp', label: 'NLP & transformers', phases: [5, 6, 7, 10] },
    { id: 'applied', label: 'Agents & production', phases: [11, 12, 13, 14, 15, 16, 17, 18] },
  ];

  const domainRows = domainMapping.map((dm) => {
    const areaScore = placementData?.areas?.find((a) => a.id === dm.id);
    const domainLessons = catalog.phases
      .filter((p) => dm.phases.includes(p.number))
      .flatMap((p) => p.lessons);
    const domainDone = domainLessons.filter((l) => completedSet.has(l.id)).length;
    const pct = domainLessons.length > 0 ? Math.round((domainDone / domainLessons.length) * 100) : 0;
    return {
      ...dm,
      done: domainDone,
      total: domainLessons.length,
      pct,
      baseline: areaScore ? `${areaScore.score}/${areaScore.max}` : '--',
    };
  });

  const checkpoints = appState.progress.checkpoints || {};
  const activeCheckpoint = activeLesson ? checkpoints[activeLesson.id] : undefined;
  const recentCheckpoints = Object.entries(checkpoints)
    .map(([id, cp]) => ({ id, ...cp }))
    .sort((a, b) => (b.lastVisitedAt || '').localeCompare(a.lastVisitedAt || ''))
    .slice(0, 5);

  const questSolved = appState.progress.quests?.solvedIds || [];
  const questXp = appState.progress.quests?.xp || 0;
  const questWorldCounts = [
    { label: 'Math', ids: ['lv-01-dot-cosine', 'lv-02-matmul', 'lv-03-standardize', 'lv-04-stable-softmax'] },
    { label: 'Neural', ids: ['lv-05-autodiff-neuron', 'lv-06-cross-entropy', 'lv-07-rmsnorm', 'lv-08-bpe-merge'] },
    { label: 'Attention', ids: ['lv-09-causal-mask', 'lv-10-scaled-attention', 'lv-11-rope-rotate', 'lv-12-topk-sampling'] },
    { label: 'Agents', ids: ['lv-13-hybrid-rag', 'lv-14-rrf-fusion', 'lv-15-mcp-validator', 'lv-16-macro-f1'] },
  ];

  const upNextLessons = allLessons
    .filter((l) => (l.phaseNumber ?? 0) >= entryPhaseNum && !completedSet.has(l.id))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      {/* Asymmetric Run-Sheet Hero Card (azrilfahmiardi.com region-box + unslop quiet chrome) */}
      <div className="region-box rounded-[4px] border-[1.5px] border-foreground bg-card p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
              <span className="inline-block h-2 w-2 rounded-[1px] bg-cobalt" />
              <span>active checkpoint</span>
              <span>·</span>
              <span>
                phase {activeLesson?.phaseNumber ?? 1} / lesson {activeLesson?.number ?? '01'}
              </span>
            </div>

            <h1 className="text-[26px] font-medium leading-[1.12] tracking-[-0.028em] text-foreground sm:text-[32px]">
              {activeLesson ? activeLesson.title : 'AI Engineering from Scratch'}
            </h1>

            <p className="max-w-[58ch] text-[14.5px] leading-relaxed text-muted-foreground">
              {learning.mission ||
                'Local curriculum workspace reading 542 modules directly from repository files, paired with an isolated Python 3.12 playground.'}
            </p>

            {activeLesson && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg" onClick={() => playLessonOpen()}>
                  <Link to={`/curriculum/${activeLesson.id}`}>
                    {activeCheckpoint && activeCheckpoint.scrollPct > 5 && activeCheckpoint.status === 'in_progress'
                      ? `Resume checkpoint (${activeCheckpoint.scrollPct}%)`
                      : 'Continue learning'}
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </Link>
                </Button>
                <Button asChild variant="inkOutline" size="lg" onClick={() => playClick()}>
                  <Link to={`/curriculum?phase=${activeLesson.phaseNumber ?? entryPhaseNum}`}>
                    phase-{String(activeLesson.phaseNumber ?? entryPhaseNum).padStart(2, '0')} / index
                  </Link>
                </Button>
              </div>
            )}
          </div>

          {/* Training Run Metadata Sheet */}
          <div className="canvas-grid rounded-[3px] border border-border bg-background/60 p-4 font-mono text-xs">
            <div className="mb-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>run configuration</span>
              <span>LEARNING.md</span>
            </div>
            <dl className="space-y-2 border-t border-border pt-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">entry_point</dt>
                <dd className="truncate text-foreground">{entryPointText}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">weekly_pace</dt>
                <dd className="tabular-nums text-foreground">{paceText}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">runtime</dt>
                <dd className="tabular-nums text-foreground">
                  {appState.venv.pythonVersion || 'Python .venv'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted-foreground">mentor_mode</dt>
                <dd className="text-cobalt">guided · hints only</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Quest Milestone Orb Strip (playful connected progression synced across Overview & Playground) */}
      <div className="checker-canvas flex flex-wrap items-center justify-between gap-4 rounded-[4px] border border-border px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#F25C66] font-mono text-xs font-bold text-white">
            Q
          </span>
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <span>AI Engineering Quest</span>
              <span>·</span>
              <span className="font-semibold text-foreground tabular-nums">{questXp} XP</span>
              <span>·</span>
              <span className="tabular-nums">{questSolved.length}/16 levels</span>
            </div>
            <div className="text-[13.5px] font-medium text-foreground">
              Solve Python AI kernels along the winding Quest map to earn XP &amp; unlock bonus scrolls
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center">
            {questWorldCounts.map((w, idx) => {
              const done = w.ids.filter((id) => questSolved.includes(id)).length;
              const cleared = done === w.ids.length;
              const started = done > 0;
              return (
                <React.Fragment key={w.label}>
                  {idx > 0 && (
                    <div
                      className="h-1 w-6 rounded-full"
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
                    title={`${w.label}: ${done}/${w.ids.length}`}
                    className="flex size-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold"
                    style={{
                      backgroundColor: cleared
                        ? '#22C55E'
                        : started
                          ? 'var(--brand-cobalt)'
                          : 'var(--card)',
                      borderColor: cleared
                        ? '#16A34A'
                        : started
                          ? 'var(--brand-cobalt)'
                          : 'var(--border)',
                      color: cleared || started ? '#FFFFFF' : 'var(--muted-foreground)',
                    }}
                  >
                    {cleared ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : idx + 1}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
          <Button asChild size="sm" onClick={() => playClick()}>
            <Link to="/playground">
              <Play className="h-3.5 w-3.5" />
              Play Quest
            </Link>
          </Button>
        </div>
      </div>

      {/* 4 Pure Number Stat Cards (unslop Pass 7: numbers only, no sparklines, no decorative icons) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="text-[13px] text-muted-foreground">Modules completed</div>
            <div className="mt-2 font-display text-[30px] leading-none font-medium tabular-nums text-foreground">
              {completedCount}
            </div>
            <div className="mt-2.5 font-mono text-[11px] tabular-nums text-muted-foreground">
              {overallPct}% of {catalog.totalModules} modules
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="text-[13px] text-muted-foreground">Placement baseline</div>
            <div className="mt-2 font-display text-[30px] leading-none font-medium tabular-nums text-foreground">
              {placementData ? `${placementData.totalScore}/${placementData.maxScore}` : '--'}
            </div>
            <div className="mt-2.5 font-mono text-[11px] text-muted-foreground">
              <Link to="/placement" className="underline decoration-border underline-offset-4 hover:text-foreground">
                {placementData ? 'review 10 questions' : 'take assessment'}
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="text-[13px] text-muted-foreground">Curriculum phases</div>
            <div className="mt-2 font-display text-[30px] leading-none font-medium tabular-nums text-foreground">
              {catalog.totalPhases}
            </div>
            <div className="mt-2.5 font-mono text-[11px] tabular-nums text-muted-foreground">
              ~{catalog.totalCurriculumHours} est. hours total
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="text-[13px] text-muted-foreground">Practice &amp; reference bank</div>
            <div className="mt-2 font-display text-[30px] leading-none font-medium tabular-nums text-foreground">
              {catalog.projects.length + catalog.practice.length}
            </div>
            <div className="mt-2.5 font-mono text-[11px] tabular-nums text-muted-foreground">
              {catalog.projects.length} projects · {catalog.practice.length} labs · {catalog.cheatsheets.length} sheets
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Interactive AI Engineering Architecture Pipeline (Research Paper Flowchart) */}
      <PaperDiagram spec={DASHBOARD_DIAGRAM} figNum={1} isDark={isDark} />

      {/* Chart Hierarchy (unslop Pass 7: ONE wide primary chart 2/3 + narrow ranked checkpoint list 1/3) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <CardTitle>Module distribution across phases</CardTitle>
                <CardDescription>
                  Select any bar to open that phase in the curriculum index
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-[1px] bg-cobalt" />
                  completed
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-[1px] bg-[var(--chart-2)]" />
                  remaining
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="canvas-grid rounded-[3px] border border-border p-3">
              <ChartContainer config={phaseChartConfig} className="h-[272px]">
                <BarChart
                  data={phaseChartData}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                  onClick={(state) => {
                    const payload = state?.activePayload?.[0]?.payload as { phaseNumber?: number } | undefined;
                    if (typeof payload?.phaseNumber === 'number') {
                      navigate(`/curriculum?phase=${payload.phaseNumber}`);
                    }
                  }}
                >
                  <CartesianGrid stroke="var(--border)" strokeDasharray="2 3" vertical={false} />
                  <XAxis
                    dataKey="phaseLabel"
                    tick={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', fill: 'var(--muted-foreground)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', fill: 'var(--muted-foreground)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ChartTooltip
                    cursor={{ fill: 'var(--accent)', opacity: 0.55 }}
                    content={({ active, payload }) => (
                      <ChartTooltipContent
                        active={active}
                        payload={payload as Array<{ name?: string; value?: number; color?: string; payload?: Record<string, unknown> }>}
                        titleFormatter={(row) => `Phase ${row.phaseNumber}: ${row.name}`}
                        subtitleFormatter={(row) => `status: ${row.status} · ~${row.hours}h`}
                      />
                    )}
                  />
                  <Bar
                    dataKey="completed"
                    stackId="a"
                    name="Completed"
                    fill="var(--color-completed)"
                    radius={[0, 0, 0, 0]}
                    className="cursor-pointer"
                  />
                  <Bar
                    dataKey="remaining"
                    stackId="a"
                    name="Remaining"
                    fill="var(--color-remaining)"
                    radius={[2, 2, 0, 0]}
                    className="cursor-pointer"
                  />
                </BarChart>
              </ChartContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Domain checkpoints</CardTitle>
            <CardDescription>Placement baseline and completion share by domain</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {domainRows.map((row) => (
              <div key={row.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-[13px]">
                  <span className="text-foreground">{row.label}</span>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {row.done}/{row.total} · quiz {row.baseline}
                  </span>
                </div>
                <Progress value={row.pct} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Hairline Split: Next Queued Modules + LEARNING.md Log (azrilfahmiardi.com Work hairline rows) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-foreground">Next in queue</h2>
            <Link
              to={`/curriculum?phase=${entryPhaseNum}`}
              className="font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              view all →
            </Link>
          </div>
          <div className="border-b border-border">
            {upNextLessons.map((lesson) => (
              <Link
                key={lesson.id}
                to={`/curriculum/${lesson.id}`}
                className="group flex items-start justify-between gap-4 border-t border-border px-1 py-3.5 transition-colors hover:bg-card/80"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
                    <span>
                      P{lesson.phaseNumber} · {lesson.number}
                    </span>
                    <span>·</span>
                    <span>{lesson.estTime}</span>
                  </div>
                  <div className="truncate text-[14.5px] font-medium text-foreground group-hover:text-cobalt">
                    {lesson.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="font-mono text-[10.5px] text-muted-foreground">config</span>
                    <span className="label-chip">{lesson.languages}</span>
                    {lesson.hasQuiz && <span className="label-chip">quiz.json</span>}
                    {lesson.codeFiles.length > 0 && (
                      <span className="label-chip">{lesson.codeFiles.length} code files</span>
                    )}
                  </div>
                </div>
                <ArrowRight
                  className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-cobalt"
                  strokeWidth={1.5}
                />
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-medium text-foreground">Local checkpoints &amp; activity</h2>
            <span className="label-chip">progress.json · LEARNING.md</span>
          </div>

          {recentCheckpoints.length > 0 && (
            <div className="mb-4 rounded-[4px] border border-border bg-card divide-y divide-border">
              {recentCheckpoints.map((cp) => {
                const targetUrl = cp.route || (cp.id.startsWith('phases/') ? `/curriculum/${cp.id}` : `/curriculum/${cp.id}`);
                return (
                  <Link
                    key={cp.id}
                    to={targetUrl}
                    onClick={() => playLessonOpen()}
                    className="group flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors hover:bg-accent/50"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className="inline-block size-2 shrink-0 rounded-[1px]"
                        style={{
                          backgroundColor:
                            cp.status === 'completed' ? 'var(--brand-lime)' : 'var(--brand-cobalt)',
                        }}
                      />
                      <span className="truncate font-medium text-foreground group-hover:text-cobalt">
                        {cp.title || cp.id}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                      {cp.status === 'completed' ? 'done' : `${cp.scrollPct}%`}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}

          {learning.progressLog && learning.progressLog.length > 0 ? (
            <div className="overflow-x-auto rounded-[4px] border border-border bg-card">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="border-b border-border bg-muted/50 font-mono text-[11px] text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-2.5 font-normal">Date</th>
                    <th className="px-3.5 py-2.5 font-normal">Module</th>
                    <th className="px-3.5 py-2.5 font-normal">Quiz</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {learning.progressLog.slice(0, 8).map((row, idx) => (
                    <tr key={idx}>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-muted-foreground">{row.date}</td>
                      <td className="px-3.5 py-2.5 text-[13px] text-foreground">{row.lesson}</td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-cobalt">{row.quiz}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-[4px] border border-border bg-card p-6">
              <p className="text-[13.5px] font-medium text-foreground">No completed runs logged yet</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                Marking any module complete or submitting a module quiz writes a timestamped entry directly to{' '}
                <code>LEARNING.md</code> and <code>progress.json</code>.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Connected Reference Atlas: Featured Cited Paper Figures + Official Certification Credentials */}
      <ExternalVisualGallery
        visuals={EXTERNAL_ARCHITECTURE_VISUALS.filter((v) =>
          [
            'bert-bidirectional-attention',
            'transformer-original-architecture',
            'vision-transformer-vit',
            'rag-retrieval-pipeline',
          ].includes(v.id)
        )}
        heading="Featured cited paper figures"
        description="Jump from canonical research architectures directly into their curriculum lessons & primary arXiv citations"
        compact
      />

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <CardTitle className="text-sm">Connected certification tracks</CardTitle>
              <CardDescription>
                Industry credentials mapped directly to your curriculum phases &amp; local study guides
              </CardDescription>
            </div>
            <Link
              to="/certifications"
              onClick={() => playClick()}
              className="font-mono text-xs text-cobalt hover:underline"
            >
              all certifications →
            </Link>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {CERTIFICATION_TRACKS.map((track) => (
              <Link
                key={track.id}
                to={`/curriculum/${track.localDocPath}`}
                onClick={() => playLessonOpen()}
                className="group flex items-center gap-3.5 rounded-[4px] border border-border bg-card p-3 transition-colors hover:border-foreground"
              >
                <div className="flex size-12 shrink-0 items-center justify-center rounded-[4px] border border-slate-200 bg-white p-1.5">
                  <img
                    src={track.badgeUrl}
                    alt={track.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-medium text-foreground group-hover:text-cobalt">
                    {track.provider}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[10.5px] text-muted-foreground">
                    {track.examCodes.join(' · ')}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
