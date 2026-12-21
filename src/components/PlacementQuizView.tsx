import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { ArrowRight, RotateCcw, Check, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import type { CatalogData, PlacementData } from '@/types';
import { RichMathText } from './RichMathText.tsx';
import { playBack, playClick, playComplete, playError } from '@/lib/soundEffects';

interface QuizRound {
  round: number;
  area: string;
  questions: Array<{
    id: string;
    prompt: string;
    options: Array<{ letter: string; text: string }>;
  }>;
}

interface PlacementQuizViewProps {
  catalog: CatalogData;
  existingPlacement?: PlacementData;
  onSubmitted: () => Promise<void>;
}

const domainChartConfig: ChartConfig = {
  score: {
    label: 'Score',
    color: 'var(--brand-cobalt)',
  },
};

export function PlacementQuizView({
  catalog,
  existingPlacement,
  onSubmitted,
}: PlacementQuizViewProps) {
  const navigate = useNavigate();
  const [rounds, setRounds] = useState<QuizRound[]>([]);
  const [retaking, setRetaking] = useState(!existingPlacement?.graded);
  const [currentRound, setCurrentRound] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(existingPlacement?.answers || {});
  const [why, setWhy] = useState(existingPlacement?.interview?.why || '');
  const [hoursPerWeek, setHoursPerWeek] = useState(existingPlacement?.interview?.hoursPerWeek || '~5 h');
  const [buildGoal, setBuildGoal] = useState(existingPlacement?.interview?.buildGoal || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/placement/questions')
      .then((r) => r.json())
      .then((d) => setRounds(d.rounds || []))
      .catch(() => setError('Failed to load placement questions'));
  }, []);

  useEffect(() => {
    if (existingPlacement?.graded) setRetaking(false);
  }, [existingPlacement?.gradedAt]);

  const answeredCount = Object.keys(answers).filter((k) => /^[A-D]$/.test(answers[k] || '')).length;

  const handleStartPhase = (phaseNum: number) => {
    const targetPhase = catalog.phases.find((p) => p.number === phaseNum);
    if (targetPhase?.lessons[0]) {
      navigate(`/curriculum/${targetPhase.lessons[0].id}`);
    } else {
      navigate(`/curriculum?phase=${phaseNum}`);
    }
  };

  const handleSubmit = async () => {
    if (answeredCount < 10) {
      setError('Answer all 10 questions before submitting');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/placement/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers,
          interview: { why, hoursPerWeek, buildGoal },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to grade placement');
      playComplete();
      await onSubmitted();
      setRetaking(false);
    } catch (err) {
      playError();
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (existingPlacement?.graded && !retaking) {
    const chartData = existingPlacement.areas.map((a) => ({
      name: a.name,
      score: a.score,
      max: a.max,
    }));

    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="region-box rounded-[4px] border-[1.5px] border-foreground bg-card p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="space-y-1.5">
              <div className="font-mono text-xs text-muted-foreground">
                placement_result · synced to LEARNING.md
              </div>
              <h1 className="text-[28px] font-medium tracking-[-0.025em] tabular-nums text-foreground">
                Score {existingPlacement.totalScore} / {existingPlacement.maxScore}
              </h1>
              <p className="max-w-xl text-sm text-muted-foreground">{existingPlacement.recommendation}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2.5">
              <Button onClick={() => handleStartPhase(existingPlacement.entryPhase)}>
                Start {existingPlacement.entryPhaseName}
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setCurrentRound(0);
                  setRetaking(true);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                Retake
              </Button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="canvas-grid rounded-[3px] border border-border p-3">
              <ChartContainer config={domainChartConfig} className="h-52">
                <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 16, bottom: 4 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="2 3" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 2]}
                    ticks={[0, 1, 2]}
                    tick={{ fontSize: 11, fontFamily: 'var(--font-mono)', fill: 'var(--muted-foreground)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={126}
                    tick={{ fontSize: 11.5, fill: 'var(--foreground)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ChartTooltip
                    cursor={{ fill: 'var(--accent)', opacity: 0.45 }}
                    content={({ active, payload }) => (
                      <ChartTooltipContent
                        active={active}
                        payload={payload as Array<{ name?: string; value?: number; color?: string; payload?: Record<string, unknown> }>}
                        titleFormatter={(row) => String(row.name || '')}
                      />
                    )}
                  />
                  <Bar dataKey="score" name="Score" fill="var(--color-score)" radius={[0, 2, 2, 0]} barSize={18} />
                </BarChart>
              </ChartContainer>
            </div>

            <div className="divide-y divide-border self-center rounded-[3px] border border-border bg-background/40">
              {existingPlacement.areas.map((area) => (
                <div key={area.id} className="flex items-center justify-between px-4 py-2.5 text-[13.5px]">
                  <span className="text-foreground">{area.name}</span>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {area.score} / {area.max}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Question breakdown</CardTitle>
            <CardDescription>10 diagnostic questions across 5 areas</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border pt-0">
            {existingPlacement.details.map((d) => {
              const qObj = rounds.flatMap((r) => r.questions).find((q) => q.id === d.id);
              return (
                <div key={d.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-medium text-foreground">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">{d.id}</span>
                      <RichMathText text={qObj?.prompt || d.id} inline />
                    </div>
                    <span className="label-chip">
                      {d.isCorrect ? (
                        <>
                          <Check className="h-3 w-3 text-cobalt" strokeWidth={1.75} />
                          correct
                        </>
                      ) : (
                        <>
                          <X className="h-3 w-3 text-destructive" strokeWidth={1.75} />
                          missed
                        </>
                      )}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-4 font-mono text-[11.5px] text-muted-foreground">
                    <span>selected: {d.selected}</span>
                    <span className="text-foreground">answer: {d.correct}</span>
                  </div>
                  <div className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                    <RichMathText text={d.explanation} inline />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    );
  }

  const activeRound = rounds[currentRound];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="font-mono text-xs text-muted-foreground">find-your-level · 5 rounds</div>
              <CardTitle className="mt-1 text-xl">Placement assessment</CardTitle>
            </div>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {answeredCount}/10 answered
            </span>
          </div>
          <Progress value={(answeredCount / 10) * 100} className="mt-3" />

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {rounds.map((r, idx) => {
              const roundDone = r.questions.every((q) => Boolean(answers[q.id]));
              const isCur = idx === currentRound;
              return (
                <button
                  key={r.round}
                  type="button"
                  onClick={() => {
                    playClick();
                    setCurrentRound(idx);
                  }}
                  className={`rounded-[3px] border px-3 py-2 text-left transition-colors cursor-pointer ${
                    isCur
                      ? 'border-foreground bg-accent text-foreground'
                      : roundDone
                        ? 'border-foreground/35 bg-card text-foreground'
                        : 'border-border bg-card text-muted-foreground hover:bg-accent/60'
                  }`}
                >
                  <div className="font-mono text-[11px]">Round {r.round}</div>
                  <div className="mt-0.5 truncate text-xs font-medium">{r.area}</div>
                </button>
              );
            })}
          </div>
        </CardHeader>
      </Card>

      {error && (
        <div className="rounded-[3px] border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {activeRound && (
        <Card>
          <CardHeader className="border-b border-border pb-4">
            <div className="font-mono text-xs text-muted-foreground">
              round {activeRound.round} of {rounds.length}
            </div>
            <CardTitle className="text-lg">{activeRound.area}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 pt-5">
            {activeRound.questions.map((q) => (
              <div key={q.id} className="space-y-3">
                <p className="text-[14.5px] font-medium leading-relaxed text-foreground">
                  <span className="mr-2 font-mono text-xs text-cobalt">{q.id}</span>
                  <RichMathText text={q.prompt} inline />
                </p>
                <div className="grid gap-2">
                  {q.options.map((opt) => {
                    const selected = answers[q.id] === opt.letter;
                    return (
                      <button
                        key={opt.letter}
                        type="button"
                        onClick={() => {
                          playClick();
                          setAnswers((prev) => ({ ...prev, [q.id]: opt.letter }));
                        }}
                        className={`flex items-center gap-3 rounded-[3px] border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                          selected
                            ? 'border-foreground bg-accent text-foreground'
                            : 'border-border bg-card text-foreground/85 hover:bg-accent/50'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] font-mono text-xs ${
                            selected
                              ? 'bg-primary text-primary-foreground'
                              : 'border border-border bg-muted text-muted-foreground'
                          }`}
                        >
                          {opt.letter}
                        </span>
                        <span>
                          <RichMathText text={opt.text} inline />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between border-t border-border pt-4">
              <Button
                variant="outline"
                disabled={currentRound === 0}
                onClick={() => {
                  playBack();
                  setCurrentRound((r) => Math.max(0, r - 1));
                }}
              >
                Previous
              </Button>
              {currentRound < rounds.length - 1 ? (
                <Button
                  onClick={() => {
                    playClick();
                    setCurrentRound((r) => Math.min(rounds.length - 1, r + 1));
                  }}
                >
                  Next round
                </Button>
              ) : (
                <Button disabled={submitting || answeredCount < 10} onClick={handleSubmit}>
                  {submitting ? 'Grading & updating LEARNING.md...' : 'Submit & grade'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Study plan parameters</CardTitle>
          <CardDescription>Written directly into Mission and Pace in LEARNING.md</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs text-muted-foreground">Why are you learning AI engineering</label>
            <Input
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Ship an AI system from first principles"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-muted-foreground">Weekly time budget</label>
            <select
              value={hoursPerWeek}
              onChange={(e) => setHoursPerWeek(e.target.value)}
              className="flex h-9 w-full rounded-[3px] border border-input bg-card px-3 text-sm text-foreground outline-none focus:border-cobalt"
            >
              <option value="~2 h">~2 h / week</option>
              <option value="~5 h">~5 h / week</option>
              <option value="~10 h">~10 h / week</option>
              <option value="as fast as possible">As fast as possible</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-muted-foreground">Target system to build</label>
            <Input
              value={buildGoal}
              onChange={(e) => setBuildGoal(e.target.value)}
              placeholder="Autonomous coding agent or RAG service"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
