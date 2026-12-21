import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  Circle,
  FolderPlus,
  ChevronLeft,
  ChevronRight,
  Terminal,
  ArrowUpRight,
  Folder,
  FileText,
  FileCode2,
  CornerLeftUp,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MarkdownRenderer, extractHeadings } from './MarkdownRenderer.tsx';
import { PaperDiagram } from './PaperDiagram.tsx';
import { LessonPapersPanel } from './PapersView.tsx';
import { ExternalVisualGallery } from './ExternalVisualGallery.tsx';
import { RichMathText } from './RichMathText.tsx';
import { getBlueprintForModule } from '@/lib/paperDiagrams';
import { getExternalVisualsForLesson } from '@/lib/externalVisuals';
import {
  playBack,
  playCheckpoint,
  playClick,
  playComplete,
  playLessonOpen,
  playSuccess,
  playToggle,
} from '@/lib/soundEffects';
import type { CatalogData, DocResponse, ProgressState } from '@/types';

interface LessonReaderViewProps {
  source: 'curriculum' | 'lessons';
  catalog: CatalogData;
  progress: ProgressState;
  isDark: boolean;
  onProgressUpdated: () => Promise<void>;
}

export function LessonReaderView({
  source,
  catalog,
  progress,
  isDark,
  onProgressUpdated,
}: LessonReaderViewProps) {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const rawSplat = params['*'] ?? '';
  const docPath = decodeURIComponent(rawSplat).replace(/^\/+|\/+$/g, '');

  const [doc, setDoc] = useState<DocResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showRefCode, setShowRefCode] = useState(false);
  const [activeCodeIdx, setActiveCodeIdx] = useState(0);

  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [checkpointPct, setCheckpointPct] = useState<number>(0);
  const [checkpointSavedAt, setCheckpointSavedAt] = useState<string>('');
  const [showToc, setShowToc] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('studio-toc-visible');
      return v === null ? true : v === '1';
    } catch {
      return true;
    }
  });

  const toggleToc = () => {
    setShowToc((prev) => {
      const next = !prev;
      playToggle(next);
      try {
        localStorage.setItem('studio-toc-visible', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const [noteText, setNoteText] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);

  const [scaffoldResult, setScaffoldResult] = useState<{
    folder: string;
    exerciseFile: string;
    runCommand: string;
  } | null>(null);

  const trackingKey = doc?.moduleId || `${source}:${docPath}`;
  const isCompleted = progress.completedModules.includes(trackingKey);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const saveCheckpoint = useCallback(
    async (
      key: string,
      patch: {
        title?: string;
        route?: string;
        scrollPct?: number;
        quizAnswers?: Record<number, number>;
        quizSubmitted?: boolean;
        status?: 'in_progress' | 'completed';
      }
    ) => {
      try {
        const res = await fetch('/api/progress/checkpoint', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ moduleId: key, ...patch }),
        });
        if (res.ok) {
          const j = await res.json();
          if (typeof j.checkpoint?.scrollPct === 'number') {
            setCheckpointPct(j.checkpoint.scrollPct);
          }
          setCheckpointSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }
      } catch {
        // non-fatal local checkpoint error
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    setError('');
    setShowRefCode(false);
    setActiveCodeIdx(0);
    setScaffoldResult(null);
    // Keep current article painted while loading next doc to eliminate white-flash flicker
    setLoading((prev) => (doc ? prev : true));

    fetch(`/api/doc?source=${encodeURIComponent(source)}&path=${encodeURIComponent(docPath)}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Document not found');
        return j as DocResponse;
      })
      .then((data) => {
        if (cancelled) return;
        setDoc(data);
        const key = data.moduleId || `${source}:${data.path}`;
        const savedCp = progressRef.current.checkpoints?.[key];
        setNoteText(progressRef.current.notes[key] || '');
        setQuizAnswers(savedCp?.quizAnswers || {});
        setQuizSubmitted(Boolean(savedCp?.quizSubmitted));
        setCheckpointPct(savedCp?.scrollPct ?? 0);
        setCheckpointSavedAt(
          savedCp?.lastVisitedAt
            ? new Date(savedCp.lastVisitedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : ''
        );

        const title = data.moduleInfo?.title || data.title || data.path;
        if (data.type !== 'directory' && data.kind !== 'directory') {
          void saveCheckpoint(key, {
            title,
            route: location.pathname,
          });
        }

        const restorePct = savedCp?.scrollPct ?? 0;
        if (restorePct > 5 && restorePct < 98) {
          window.requestAnimationFrame(() => {
            window.setTimeout(() => {
              const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
              if (maxScroll > 120) {
                window.scrollTo({ top: Math.round((restorePct / 100) * maxScroll), behavior: 'auto' });
              }
            }, 80);
          });
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load document');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [source, docPath, location.pathname, saveCheckpoint]);

  // Debounced scroll checkpoint saver so reading progress is always stored locally
  useEffect(() => {
    if (!doc || doc.type === 'directory' || doc.kind === 'directory') return;
    let timer: number | undefined;
    const title = doc.moduleInfo?.title || doc.title || doc.path;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.max(0, Math.min(100, Math.round((window.scrollY / maxScroll) * 100)));
        void saveCheckpoint(trackingKey, { title, route: location.pathname, scrollPct: pct });
      }, 900);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(timer);
    };
  }, [doc, location.pathname, saveCheckpoint, trackingKey]);

  const moduleBlueprint = useMemo(() => {
    if (!doc || doc.type === 'directory' || doc.kind === 'directory') return null;
    const modId = doc.moduleId || doc.path;
    return getBlueprintForModule(modId, doc.moduleInfo?.phaseNumber);
  }, [doc]);

  const headings = useMemo(() => {
    if (!doc || doc.type === 'directory' || doc.kind === 'directory' || doc.kind === 'image') return [];
    const e = doc.ext || '.md';
    return e === '.md' ? extractHeadings(doc.content || '') : [];
  }, [doc]);

  const externalVisuals = useMemo(() => {
    if (!doc || doc.kind === 'image') return [];
    const inferredPhase =
      typeof doc.moduleInfo?.phaseNumber === 'number'
        ? doc.moduleInfo.phaseNumber
        : (() => {
            const m = (doc.moduleId || doc.path || '').match(/phases\/(\d+)-/i);
            return m ? Number.parseInt(m[1], 10) : undefined;
          })();
    return getExternalVisualsForLesson(
      doc.moduleId || doc.path,
      inferredPhase,
      doc.moduleInfo?.title || doc.title || '',
      3
    );
  }, [doc]);

  const handleToggleComplete = async () => {
    if (!doc) return;
    const title = doc.moduleInfo?.title || doc.path;
    const nextCompleted = !isCompleted;
    if (nextCompleted) playComplete();
    else playToggle(false);
    await fetch('/api/progress/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        moduleId: trackingKey,
        title,
        completed: nextCompleted,
      }),
    });
    await onProgressUpdated();
  };

  const handleScaffoldPlayground = async () => {
    if (!doc) return;
    playClick();
    const moduleId = doc.moduleId || doc.path.replace(/\/README\.md$/i, '').replace(/\.md$/i, '');
    const title = doc.moduleInfo?.title || doc.path;
    const res = await fetch('/api/playground/scaffold', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moduleId, title }),
    });
    const json = await res.json();
    if (res.ok) {
      playCheckpoint();
      setScaffoldResult({
        folder: json.folder,
        exerciseFile: json.exerciseFile,
        runCommand: json.runCommand,
      });
    }
  };

  const handleSaveNote = async () => {
    await fetch('/api/progress/note', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moduleId: trackingKey, note: noteText }),
    });
    playCheckpoint();
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 1600);
    await onProgressUpdated();
  };

  const handleSubmitQuiz = async () => {
    if (!doc?.quiz?.questions?.length) return;
    const qs = doc.quiz.questions;
    let score = 0;
    qs.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correct) score++;
    });
    setQuizSubmitted(true);
    if (score >= Math.ceil(qs.length * 0.6)) playComplete();
    else playSuccess();
    const title = doc.moduleInfo?.title || doc.path;
    await Promise.all([
      fetch('/api/progress/module-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleId: trackingKey,
          title,
          score,
          total: qs.length,
        }),
      }),
      saveCheckpoint(trackingKey, {
        title,
        route: location.pathname,
        quizAnswers,
        quizSubmitted: true,
      }),
    ]);
    await onProgressUpdated();
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-10 text-center font-mono text-xs text-muted-foreground">
          Loading {docPath || 'index'}...
        </CardContent>
      </Card>
    );
  }

  if (error || !doc) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <div className="text-sm font-medium text-destructive">{error || 'Document not found'}</div>
          <Button asChild variant="outline" size="sm">
            <Link to="/curriculum">Back to curriculum index</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const routePrefix = source === 'lessons' ? '/lessons' : '/curriculum';

  // DIRECTORY INDEX VIEW (Zero EISDIR — displays README.md + clickable shadcn/ui card grid)
  if (doc.type === 'directory' || doc.kind === 'directory') {
    const children = doc.children || [];
    const folderCount = children.filter((c) => c.entryType === 'directory').length;
    const fileCount = children.filter((c) => c.entryType === 'file').length;
    const parentPath = doc.path.includes('/') ? doc.path.slice(0, doc.path.lastIndexOf('/')) : '';

    return (
      <div className="space-y-6">
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
                  <Badge variant="outline">directory</Badge>
                  <span>{doc.path || `${source}/`}</span>
                  <span>·</span>
                  <span>
                    {folderCount} folders · {fileCount} files
                  </span>
                </div>
                <CardTitle className="text-xl">{doc.title || doc.path || 'Curriculum Directory'}</CardTitle>
              </div>
              {doc.path && (
                <Button asChild variant="outline" size="sm">
                  <Link to={parentPath ? `${routePrefix}/${parentPath}` : routePrefix}>
                    <CornerLeftUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Parent folder
                  </Link>
                </Button>
              )}
            </div>
          </CardHeader>
        </Card>

        {doc.readmeContent && (
          <Card>
            <CardContent className="p-6 sm:p-9">
              <MarkdownRenderer
                content={doc.readmeContent}
                docPath={doc.readmePath || (doc.path ? `${doc.path}/README.md` : 'README.md')}
                source={doc.source}
                isDark={isDark}
                figureProviders={catalog.figureProviders}
                figureScriptOrder={catalog.figureScriptOrder}
              />
            </CardContent>
          </Card>
        )}

        {externalVisuals.length > 0 && (
          <ExternalVisualGallery
            visuals={externalVisuals}
            heading="External reference & architecture figures"
            description="Cited open-access diagrams matched to this section"
          />
        )}

        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-base font-medium text-foreground">
              Contents ({children.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {children.map((item) => {
              const isDir = item.entryType === 'directory';
              return (
                <Link
                  key={item.path}
                  to={`${routePrefix}/${item.path}`}
                  onClick={() => playLessonOpen()}
                  className="group flex items-start justify-between gap-3 rounded-[5px] border border-border bg-card p-4 transition-colors hover:border-foreground"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {isDir ? (
                      <Folder className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" strokeWidth={1.6} />
                    ) : item.ext === '.md' ? (
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
                    ) : (
                      <FileCode2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-medium text-foreground group-hover:text-cobalt">
                        {item.title}
                      </div>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[10.5px] text-muted-foreground">
                        <span className="truncate">{item.name}</span>
                        {isDir && typeof item.childCount === 'number' && (
                          <span>· {item.childCount} items</span>
                        )}
                        {!isDir && item.ext && <span>· {item.ext}</span>}
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-cobalt"
                    strokeWidth={1.5}
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // IMAGE FILE VIEW
  if (doc.kind === 'image' && doc.rawUrl) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="font-mono text-sm">{doc.path}</CardTitle>
        </CardHeader>
        <CardContent className="flex justify-center p-6">
          <img
            src={doc.rawUrl}
            alt={doc.path}
            className="max-h-[76vh] max-w-full rounded-[4px] border border-border"
          />
        </CardContent>
      </Card>
    );
  }

  const ext = doc.ext || '.md';
  const rawBody = doc.content || '';
  const isMarkdown = ext === '.md';
  const isHtml = ext === '.html';
  const isSvg = ext === '.svg';
  const renderedContent =
    isMarkdown || isHtml || isSvg
      ? rawBody
      : `\`\`\`${ext.replace('.', '') || 'python'}\n${rawBody}\n\`\`\``;
  const quizQuestions = doc.quiz?.questions || [];
  const savedQuiz = progress.moduleQuizzes[trackingKey];
  const hasInlineMermaid = isMarkdown && /```mermaid\b/i.test(rawBody);

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      {/* Main Reading Column (wide, airy, zero wasted gutters — expands cleanly when Outline is hidden) */}
      <div
        className={`min-w-0 flex-1 space-y-6 ${
          !showToc || headings.length === 0 ? 'mx-auto max-w-[1200px]' : 'max-w-5xl'
        }`}
      >
        {/* Top Metadata & Action Bar */}
        <div className="flex flex-col justify-between gap-3 rounded-[4px] border border-border bg-card p-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            {doc.moduleInfo ? (
              <>
                <Link
                  to={`/curriculum/phases/${doc.moduleInfo.id.split('/')[1]}`}
                  className="label-chip hover:border-foreground hover:text-foreground"
                >
                  phase {doc.moduleInfo.phaseNumber} · {doc.moduleInfo.number}
                </Link>
                <span className="label-chip">{doc.moduleInfo.estTime}</span>
                <span className="label-chip">{doc.moduleInfo.languages}</span>
              </>
            ) : (
              <span className="label-chip">
                {doc.source}/{doc.path}
              </span>
            )}
            {savedQuiz && (
              <span className="label-chip text-cobalt">
                quiz {savedQuiz.score}/{savedQuiz.total}
              </span>
            )}
            {checkpointSavedAt && (
              <span className="label-chip" title={`Local checkpoint saved at ${checkpointSavedAt}`}>
                <span
                  className="inline-block size-1.5 rounded-full"
                  style={{ backgroundColor: isCompleted ? 'var(--brand-lime)' : 'var(--brand-cobalt)' }}
                />
                checkpoint {checkpointPct}%
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {headings.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={toggleToc}
                title={showToc ? 'Hide On this page outline for focus mode' : 'Show On this page outline'}
                className="hidden xl:inline-flex"
              >
                {showToc ? (
                  <PanelRightClose className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <PanelRightOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                {showToc ? 'Hide outline' : 'Show outline'}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleScaffoldPlayground}>
              <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
              Scaffold in playground
            </Button>
            <Button
              variant={isCompleted ? 'secondary' : 'default'}
              size="sm"
              onClick={handleToggleComplete}
            >
              {isCompleted ? <Check className="h-3.5 w-3.5" strokeWidth={1.75} /> : <Circle className="h-3.5 w-3.5" strokeWidth={1.5} />}
              {isCompleted ? 'Completed' : 'Mark complete'}
            </Button>
          </div>
        </div>

        {scaffoldResult && (
          <div className="flex flex-col justify-between gap-3 rounded-[4px] border border-foreground bg-card p-4 text-xs sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="font-medium text-foreground">
                Practice workspace created at <code className="font-mono">{scaffoldResult.folder}</code>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                <Terminal className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                <span>{scaffoldResult.runCommand}</span>
              </div>
            </div>
            <Button
              size="sm"
              variant="inkOutline"
              onClick={() => navigate(`/playground?file=${encodeURIComponent(scaffoldResult.exerciseFile)}`)}
            >
              Open playground
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Button>
          </div>
        )}

        {/* Interactive Research-Paper Architecture Flowchart Blueprint */}
        {moduleBlueprint && !hasInlineMermaid && (
          <PaperDiagram spec={moduleBlueprint} figNum={1} isDark={isDark} />
        )}

        {/* Publication Article Sheet */}
        <article className="rounded-[4px] border border-border bg-card p-6 sm:p-9">
          {isHtml ? (
            <iframe
              title={doc.path}
              src={`${doc.source === 'lessons' ? '/lessons-raw/' : '/curriculum-raw/'}${doc.path}`}
              className="min-h-[72vh] w-full rounded-[3px] border border-border bg-card"
            />
          ) : isSvg ? (
            <div className="overflow-x-auto" dangerouslySetInnerHTML={{ __html: rawBody }} />
          ) : (
            <MarkdownRenderer
              content={renderedContent}
              docPath={doc.path}
              source={doc.source}
              isDark={isDark}
              figureProviders={catalog.figureProviders}
              figureScriptOrder={catalog.figureScriptOrder}
            />
          )}
        </article>

        {/* Reference Code Inspector */}
        {doc.codeFiles && doc.codeFiles.length > 0 && (
          <Card>
            <CardHeader className="pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm">
                    Reference scripts ({doc.codeFiles.length})
                  </CardTitle>
                  <CardDescription>
                    Write your own version in <code>playground/</code> first before comparing against reference code
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => setShowRefCode((v) => !v)}>
                  {showRefCode ? 'Hide scripts' : 'Inspect scripts'}
                </Button>
              </div>
            </CardHeader>

            {showRefCode && (
              <CardContent className="pt-0">
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {doc.codeFiles.map((cf, idx) => (
                    <button
                      key={cf.path}
                      type="button"
                      onClick={() => setActiveCodeIdx(idx)}
                      className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                        activeCodeIdx === idx
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-muted/50 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {cf.name}
                    </button>
                  ))}
                </div>
                <MarkdownRenderer
                  content={`\`\`\`${doc.codeFiles[activeCodeIdx].name.split('.').pop() || 'python'}\n${doc.codeFiles[activeCodeIdx].content}\n\`\`\``}
                  docPath={doc.codeFiles[activeCodeIdx].path}
                  source="curriculum"
                  isDark={isDark}
                  figureProviders={catalog.figureProviders}
                  figureScriptOrder={catalog.figureScriptOrder}
                />
              </CardContent>
            )}
          </Card>
        )}

        {/* Module Quiz */}
        {quizQuestions.length > 0 && (
          <Card>
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <CardTitle>Module checkpoint quiz</CardTitle>
                  <CardDescription>
                    Graded from module <code>quiz.json</code> and recorded in <code>LEARNING.md</code>
                  </CardDescription>
                </div>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {Object.keys(quizAnswers).length}/{quizQuestions.length}
                </span>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-border pt-2">
              {quizQuestions.map((q, qIdx) => {
                const chosen = quizAnswers[qIdx];
                return (
                  <div key={qIdx} className="py-5 first:pt-3 last:pb-2">
                    <p className="text-[14.5px] font-medium text-foreground">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">
                        {String(qIdx + 1).padStart(2, '0')}
                      </span>
                      <RichMathText text={q.question} inline />
                    </p>
                    <div className="mt-3 grid gap-2">
                      {q.options.map((optText, oIdx) => {
                        const isSelected = chosen === oIdx;
                        const isCorrectOpt = q.correct === oIdx;
                        let cls = 'border-border bg-card text-foreground/85 hover:border-foreground/45 hover:bg-accent/55';
                        if (quizSubmitted) {
                          if (isCorrectOpt) {
                            cls =
                              'border-foreground border-l-[3px] border-l-[var(--brand-lime)] bg-muted/80 font-medium text-foreground';
                          } else if (isSelected) {
                            cls = 'border-destructive/75 bg-destructive/12 text-foreground';
                          }
                        } else if (isSelected) {
                          cls = 'border-foreground bg-accent font-medium text-foreground';
                        }

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={quizSubmitted}
                            onClick={() => {
                              playClick();
                              const nextAnswers = { ...quizAnswers, [qIdx]: oIdx };
                              setQuizAnswers(nextAnswers);
                              void saveCheckpoint(trackingKey, {
                                title: doc.moduleInfo?.title || doc.path,
                                route: location.pathname,
                                quizAnswers: nextAnswers,
                                quizSubmitted: false,
                              });
                            }}
                            className={`flex items-center gap-3 rounded-[3px] border px-3.5 py-2.5 text-left text-[13.5px] transition-colors cursor-pointer ${cls}`}
                          >
                            <span className="font-mono text-xs text-muted-foreground">
                              {String.fromCharCode(65 + oIdx)}
                            </span>
                            <span>
                              <RichMathText text={optText} inline />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {quizSubmitted && q.explanation && (
                      <div className="mt-3 border-l-2 border-cobalt pl-3 text-xs leading-relaxed text-muted-foreground">
                        <RichMathText text={q.explanation} inline />
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="pt-4">
                {quizSubmitted ? (
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs tabular-nums text-foreground">
                      Recorded score: {quizQuestions.filter((q, i) => quizAnswers[i] === q.correct).length}/
                      {quizQuestions.length}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        playClick();
                        setQuizAnswers({});
                        setQuizSubmitted(false);
                        void saveCheckpoint(trackingKey, {
                          title: doc.moduleInfo?.title || doc.path,
                          route: location.pathname,
                          quizAnswers: {},
                          quizSubmitted: false,
                        });
                      }}
                    >
                      Retry quiz
                    </Button>
                  </div>
                ) : (
                  <Button
                    disabled={Object.keys(quizAnswers).length < quizQuestions.length}
                    onClick={handleSubmitQuiz}
                  >
                    Grade quiz
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Cited External Paper & Architecture Figures matched to this Lesson */}
        {externalVisuals.length > 0 && (
          <ExternalVisualGallery
            visuals={externalVisuals}
            heading="External paper & architecture figures"
            description="Verified open-access diagrams from seminal papers & textbooks matched to this lesson"
          />
        )}

        {/* Research Papers & Live arXiv Citations for this Phase */}
        {doc.moduleInfo && <LessonPapersPanel phaseNumber={doc.moduleInfo.phaseNumber} />}

        {/* Personal Module Notes */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm">Personal study notes</CardTitle>
                <CardDescription>Persisted locally in progress.json</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={handleSaveNote}>
                {noteSaved ? 'Saved' : 'Save note'}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <textarea
              rows={4}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Key takeaways, derivations, or questions for mentor review..."
              className="w-full rounded-[3px] border border-input bg-background/50 p-3 text-sm text-foreground outline-none focus:border-cobalt"
            />
          </CardContent>
        </Card>

        {/* Prev / Next Module Links */}
        {(doc.prevModule || doc.nextModule) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {doc.prevModule ? (
              <Link
                to={`/curriculum/${doc.prevModule.id}`}
                onClick={() => playBack()}
                className="group flex items-center gap-3 rounded-[4px] border border-border bg-card p-4 transition-colors hover:border-foreground"
              >
                <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                <div className="min-w-0">
                  <div className="font-mono text-[11px] text-muted-foreground">Previous</div>
                  <div className="truncate text-sm font-medium text-foreground group-hover:text-cobalt">
                    {doc.prevModule.title}
                  </div>
                </div>
              </Link>
            ) : (
              <div />
            )}

            {doc.nextModule && (
              <Link
                to={`/curriculum/${doc.nextModule.id}`}
                onClick={() => playLessonOpen()}
                className="group flex items-center justify-end gap-3 rounded-[4px] border border-border bg-card p-4 text-right transition-colors hover:border-foreground"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[11px] text-muted-foreground">Next</div>
                  <div className="truncate text-sm font-medium text-foreground group-hover:text-cobalt">
                    {doc.nextModule.title}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Right Sticky Table of Contents (Hideable for focus reading — Stripe/Fumadocs pattern) */}
      {headings.length > 0 && showToc && (
        <aside className="hidden w-60 shrink-0 xl:block">
          <div className="sticky top-20 border-l border-border pl-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-foreground">On this page</span>
              <button
                type="button"
                onClick={toggleToc}
                title="Hide outline"
                className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
              >
                <PanelRightClose className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
            <nav className="max-h-[74vh] overflow-y-auto pr-1">
              <ul className="space-y-1.5 text-[12.5px]">
                {headings.map((h, i) => (
                  <li key={`${h.id}-${i}`} className={h.level === 3 ? 'pl-3' : ''}>
                    <a
                      href={`#${h.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        playClick();
                        document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="block truncate text-muted-foreground transition-colors hover:text-foreground"
                      title={h.text}
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </aside>
      )}
    </div>
  );
}
