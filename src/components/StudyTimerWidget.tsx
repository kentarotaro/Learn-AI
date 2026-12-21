import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Timer, Coffee, Flame, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { playBack, playClick, playComplete, playToggle } from '@/lib/soundEffects';

type TimerMode = 'pomodoro' | 'stopwatch';
type PomoPresetId = 'focus25' | 'deep45' | 'short5' | 'long15';

const POMO_PRESETS: Record<PomoPresetId, { label: string; short: string; seconds: number; kind: 'focus' | 'break' }> = {
  focus25: { label: 'Focus 25m', short: '25m', seconds: 25 * 60, kind: 'focus' },
  deep45: { label: 'Deep 45m', short: '45m', seconds: 45 * 60, kind: 'focus' },
  short5: { label: 'Break 5m', short: '5m', seconds: 5 * 60, kind: 'break' },
  long15: { label: 'Long 15m', short: '15m', seconds: 15 * 60, kind: 'break' },
};

const SESSIONS_KEY = 'studio-pomodoro-sessions';

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function readTodaySessions(): number {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    return parsed.date === getTodayKey() && typeof parsed.count === 'number' ? parsed.count : 0;
  } catch {
    return 0;
  }
}

function writeTodaySessions(count: number): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify({ date: getTodayKey(), count }));
  } catch {
    // ignore storage errors
  }
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function StudyTimerWidget() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [preset, setPreset] = useState<PomoPresetId>('focus25');
  const [running, setRunning] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(POMO_PRESETS.focus25.seconds);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [sessionsToday, setSessionsToday] = useState<number>(() => readTodaySessions());
  const [justFinished, setJustFinished] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<number>(Date.now());
  const baseValueRef = useRef<number>(POMO_PRESETS.focus25.seconds);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Drift-free interval using Date.now() delta
  useEffect(() => {
    if (!running) return;
    anchorRef.current = Date.now();
    baseValueRef.current = mode === 'pomodoro' ? remainingSec : elapsedSec;

    const timer = window.setInterval(() => {
      const diff = Math.floor((Date.now() - anchorRef.current) / 1000);
      if (mode === 'pomodoro') {
        const next = Math.max(0, baseValueRef.current - diff);
        setRemainingSec(next);
        if (next === 0) {
          setRunning(false);
          setJustFinished(true);
          playComplete();
          if (POMO_PRESETS[preset].kind === 'focus') {
            setSessionsToday((c) => {
              const updated = c + 1;
              writeTodaySessions(updated);
              return updated;
            });
          }
        }
      } else {
        setElapsedSec(baseValueRef.current + diff);
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [running, mode, preset]);

  const toggleRunning = () => {
    setJustFinished(false);
    if (!running && mode === 'pomodoro' && remainingSec === 0) {
      setRemainingSec(POMO_PRESETS[preset].seconds);
    }
    const next = !running;
    playToggle(next);
    setRunning(next);
  };

  const resetTimer = () => {
    playBack();
    setRunning(false);
    setJustFinished(false);
    if (mode === 'pomodoro') {
      setRemainingSec(POMO_PRESETS[preset].seconds);
    } else {
      setElapsedSec(0);
    }
  };

  const selectPreset = (p: PomoPresetId) => {
    playClick();
    setMode('pomodoro');
    setPreset(p);
    setRunning(false);
    setJustFinished(false);
    setRemainingSec(POMO_PRESETS[p].seconds);
  };

  const switchMode = (nextMode: TimerMode) => {
    playClick();
    setMode(nextMode);
    setRunning(false);
    setJustFinished(false);
  };

  const displayTime = mode === 'pomodoro' ? formatClock(remainingSec) : formatClock(elapsedSec);
  const presetMeta = POMO_PRESETS[preset];
  const progressPct =
    mode === 'pomodoro'
      ? Math.round(((presetMeta.seconds - remainingSec) / Math.max(1, presetMeta.seconds)) * 100)
      : 0;

  const dotColor = running
    ? mode === 'stopwatch'
      ? 'var(--brand-cobalt)'
      : presetMeta.kind === 'focus'
        ? '#22C55E'
        : '#F59E0B'
    : justFinished
      ? '#22C55E'
      : 'var(--muted-foreground)';

  return (
    <div ref={containerRef} className="relative">
      {/* Compact Header Pill */}
      <div className="flex h-8 items-center rounded-[3px] border border-border bg-card">
        <button
          type="button"
          onClick={() => {
            playClick();
            setOpen((v) => !v);
          }}
          title="Study Pomodoro & Stopwatch Timer"
          className="flex h-full items-center gap-2 px-2.5 font-mono text-xs tabular-nums text-foreground transition-colors hover:bg-accent/60 cursor-pointer"
        >
          <span
            className="inline-block size-2 rounded-full"
            style={{ backgroundColor: dotColor }}
          />
          <Timer className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
          <span className="font-medium">{displayTime}</span>
          <span className="hidden text-[10px] text-muted-foreground md:inline">
            {mode === 'stopwatch' ? 'free' : presetMeta.kind}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleRunning}
          aria-label={running ? 'Pause study timer' : 'Start study timer'}
          title={running ? 'Pause' : 'Start'}
          className="flex h-full items-center justify-center border-l border-border px-2 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground cursor-pointer"
        >
          {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
        </button>
      </div>

      {/* Popover Panel */}
      {open && (
        <div className="absolute right-0 mt-2 w-72 rounded-[5px] border border-border bg-card p-3.5 shadow-lg z-40">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-[3px] border border-border bg-muted/60 p-0.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => switchMode('pomodoro')}
                className={`rounded-[2px] px-2 py-0.5 transition-colors cursor-pointer ${
                  mode === 'pomodoro'
                    ? 'bg-card font-medium text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Pomodoro
              </button>
              <button
                type="button"
                onClick={() => switchMode('stopwatch')}
                className={`rounded-[2px] px-2 py-0.5 transition-colors cursor-pointer ${
                  mode === 'stopwatch'
                    ? 'bg-card font-medium text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Stopwatch
              </button>
            </div>

            <span
              className="inline-flex items-center gap-1 font-mono text-[10.5px] tabular-nums text-muted-foreground"
              title="Focus sessions completed today"
            >
              <Flame className="h-3 w-3 text-cobalt" />
              {sessionsToday} today
            </span>
          </div>

          <div className="my-3.5 rounded-[4px] border border-border bg-muted/35 px-4 py-3 text-center">
            <div className="font-mono text-[28px] font-medium leading-none tracking-tight tabular-nums text-foreground">
              {displayTime}
            </div>
            <div className="mt-1.5 flex items-center justify-center gap-1.5 font-mono text-[10.5px] text-muted-foreground">
              {mode === 'stopwatch' ? (
                <>
                  <Clock className="h-3 w-3" />
                  <span>Free study session timer</span>
                </>
              ) : justFinished ? (
                <span className="font-medium text-cobalt">Session complete — take a break</span>
              ) : presetMeta.kind === 'break' ? (
                <>
                  <Coffee className="h-3 w-3" />
                  <span>{presetMeta.label}</span>
                </>
              ) : (
                <span>{presetMeta.label} · {progressPct}%</span>
              )}
            </div>

            {mode === 'pomodoro' && (
              <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor: presetMeta.kind === 'focus' ? 'var(--brand-cobalt)' : '#F59E0B',
                  }}
                />
              </div>
            )}
          </div>

          {mode === 'pomodoro' && (
            <div className="mb-3 grid grid-cols-4 gap-1">
              {(Object.keys(POMO_PRESETS) as PomoPresetId[]).map((id) => {
                const active = preset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectPreset(id)}
                    className={`rounded-[3px] border py-1 font-mono text-[10.5px] transition-colors cursor-pointer ${
                      active
                        ? 'border-foreground bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {POMO_PRESETS[id].short}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2">
            <Button size="sm" className="flex-1 h-8 text-xs" onClick={toggleRunning}>
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Pause' : mode === 'pomodoro' && remainingSec === 0 ? 'Restart' : 'Start'}
            </Button>
            <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs" onClick={resetTimer}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
