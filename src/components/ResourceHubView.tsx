import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ArrowRight, Search, Map as MapIcon, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CurriculumRoadmap } from './CurriculumRoadmap.tsx';
import {
  ExternalVisualGallery,
  VisualLightboxModal,
  type LightboxFigure,
} from './ExternalVisualGallery.tsx';
import {
  CERTIFICATION_TRACKS,
  getPrimaryVisualForPhase,
  getResourceProviderBadge,
  getVisualsForCollectionTab,
} from '@/lib/externalVisuals';
import { playClick, playImageOpen, playLessonOpen, playNodeTap, playToggle } from '@/lib/soundEffects';
import type { CatalogData, ProgressState, ResourceItem } from '@/types';

export function CurriculumExplorerView({
  catalog,
  progress,
  learningStatuses,
  isDark,
}: {
  catalog: CatalogData;
  progress: ProgressState;
  learningStatuses: Map<number, string>;
  isDark: boolean;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const phaseParam = searchParams.get('phase');
  const selectedPhase: number | 'all' =
    phaseParam !== null && !Number.isNaN(Number(phaseParam)) ? Number(phaseParam) : 'all';

  const [filterText, setFilterText] = useState('');
  const [showRoadmap, setShowRoadmap] = useState(true);
  const [lightboxFig, setLightboxFig] = useState<LightboxFigure | null>(null);
  const completedSet = new Set(progress.completedModules);

  const selectPhase = (val: number | 'all') => {
    playClick();
    if (val === 'all') setSearchParams({});
    else setSearchParams({ phase: String(val) });
  };

  const visiblePhases = catalog.phases.filter((p) =>
    selectedPhase === 'all' ? true : p.number === selectedPhase
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h1 className="text-xl font-medium text-foreground">
                Curriculum index ({catalog.totalPhases} phases · {catalog.totalModules} modules)
              </h1>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                Read directly from local clone at <code>curriculum/phases/</code>
              </p>
            </div>
            <div className="relative w-full md:w-72">
              <Search
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground"
                strokeWidth={1.5}
              />
              <Input
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter modules..."
                className="pl-9"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => selectPhase('all')}
                className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                  selectedPhase === 'all'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:text-foreground'
                }`}
              >
                All
              </button>
              {catalog.phases.map((p) => (
                <button
                  key={p.number}
                  type="button"
                  onClick={() => selectPhase(p.number)}
                  className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                    selectedPhase === p.number
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:text-foreground'
                  }`}
                >
                  P{p.number}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowRoadmap((v) => {
                  const next = !v;
                  playToggle(next);
                  return next;
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-border bg-card px-2.5 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground cursor-pointer"
            >
              <MapIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
              {showRoadmap ? 'Hide roadmap' : 'Show roadmap'}
              {showRoadmap ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
        </CardContent>
      </Card>

      {/* roadmap.sh-Style Vertical Spine Interactive Curriculum Roadmap */}
      {showRoadmap && (
        <CurriculumRoadmap
          catalog={catalog}
          progress={progress}
          learningStatuses={learningStatuses}
          selectedPhase={selectedPhase}
          onSelectPhase={selectPhase}
          isDark={isDark}
        />
      )}

      {visiblePhases.map((phase) => {
        const filteredLessons = phase.lessons.filter((l) =>
          filterText.trim() ? l.title.toLowerCase().includes(filterText.trim().toLowerCase()) : true
        );
        if (filteredLessons.length === 0) return null;
        const doneCount = phase.lessons.filter((l) => completedSet.has(l.id)).length;
        const statusBadge = learningStatuses.get(phase.number) || 'Do';
        const phaseVisual = getPrimaryVisualForPhase(phase.number);

        return (
          <Card key={phase.number}>
            <CardHeader className="border-b border-border pb-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      playImageOpen();
                      setLightboxFig({
                        title: phaseVisual.title,
                        caption: phaseVisual.caption,
                        imageUrl: phaseVisual.imageUrl,
                        sourceUrl: phaseVisual.sourceUrl,
                        citationText: phaseVisual.citationText,
                        paperArxivId: phaseVisual.paperArxivId,
                        license: phaseVisual.license,
                        credit: phaseVisual.credit,
                        relatedLessonPath: phaseVisual.relatedLessonPath,
                        relatedLessonLabel: phaseVisual.relatedLessonLabel,
                        phases: phaseVisual.phases,
                      });
                    }}
                    title={`Inspect reference figure: ${phaseVisual.title}`}
                    className="group relative hidden h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[4px] border border-slate-200 bg-white p-1.5 transition-colors hover:border-foreground sm:flex cursor-pointer"
                  >
                    <img
                      src={phaseVisual.imageUrl}
                      alt={phaseVisual.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
                    />
                  </button>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
                      <span>phase {String(phase.number).padStart(2, '0')}</span>
                      <span>·</span>
                      <span>status: {statusBadge.toLowerCase()}</span>
                      <span>·</span>
                      <span>~{phase.estHours}h</span>
                    </div>
                    <CardTitle className="mt-1 text-lg">{phase.name}</CardTitle>
                    <div className="mt-0.5 truncate font-mono text-[10.5px] text-muted-foreground">
                      Ref: {phaseVisual.title}
                    </div>
                  </div>
                </div>
                <div className="w-36 space-y-1.5 text-right">
                  <div className="font-mono text-xs tabular-nums text-muted-foreground">
                    {doneCount}/{phase.lessons.length} done
                  </div>
                  <Progress value={(doneCount / Math.max(1, phase.lessons.length)) * 100} />
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-2">
              <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:gap-x-6">
                {filteredLessons.map((lesson) => {
                  const done = completedSet.has(lesson.id);
                  const quizScore = progress.moduleQuizzes[lesson.id];
                  return (
                    <Link
                      key={lesson.id}
                      to={`/curriculum/${lesson.id}`}
                      onClick={() => playLessonOpen()}
                      className="group flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0 transition-colors hover:bg-accent/40 px-1.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11.5px] tabular-nums text-muted-foreground">
                            {lesson.number}
                          </span>
                          <span className="truncate text-[14px] font-medium text-foreground group-hover:text-cobalt">
                            {lesson.title}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 pl-6 font-mono text-[11px] text-muted-foreground">
                          <span>{lesson.estTime}</span>
                          {lesson.codeFiles.length > 0 && <span>· {lesson.codeFiles.length} scripts</span>}
                          {lesson.hasQuiz && (
                            <span className="text-cobalt">
                              · {quizScore ? `quiz ${quizScore.score}/${quizScore.total}` : 'quiz'}
                            </span>
                          )}
                        </div>
                      </div>
                      {done ? (
                        <Check className="h-4 w-4 shrink-0 text-cobalt" strokeWidth={1.75} />
                      ) : (
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-cobalt"
                          strokeWidth={1.5}
                        />
                      )}
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })}

      <VisualLightboxModal figure={lightboxFig} onClose={() => setLightboxFig(null)} />
    </div>
  );
}

export function ResourceCollectionView({
  mode,
  catalog,
}: {
  mode: 'projects' | 'certifications';
  catalog: CatalogData;
}) {
  const groups =
    mode === 'projects'
      ? [
          { id: 'projects', label: `Projects (${catalog.projects.length})`, items: catalog.projects },
          { id: 'practice', label: `Labs (${catalog.practice.length})`, items: catalog.practice },
          { id: 'cheatsheets', label: `Sheets (${catalog.cheatsheets.length})`, items: catalog.cheatsheets },
          { id: 'manuals', label: `Manuals (${catalog.manuals.length})`, items: catalog.manuals },
          { id: 'glossary', label: `Glossary (${catalog.glossary.length})`, items: catalog.glossary },
        ]
      : [
          {
            id: 'certifications',
            label: `Certifications (${catalog.certifications.length})`,
            items: catalog.certifications,
          },
          { id: 'interviews', label: `Interviews (${catalog.interviews.length})`, items: catalog.interviews },
        ];

  const [activeSubTab, setActiveSubTab] = useState(groups[0].id);
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState<string>('all');

  const activeGroup = groups.find((t) => t.id === activeSubTab) || groups[0];
  const filtered: ResourceItem[] = activeGroup.items.filter((item) => {
    if (mode === 'certifications' && activeSubTab === 'certifications' && providerFilter !== 'all') {
      if (!item.docPath.toLowerCase().includes(`certifications/${providerFilter}`)) return false;
    }
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      (item.summary || '').toLowerCase().includes(q) ||
      (item.subCategory || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <CardTitle className="text-xl">
                {mode === 'projects'
                  ? 'Projects, labs, sheets & manuals'
                  : 'Certifications & interview bank'}
              </CardTitle>
              <CardDescription>
                Indexed live from local <code>curriculum/</code> files with official external credentials &amp; links
              </CardDescription>
            </div>
            <div className="relative w-full md:w-72">
              <Search
                className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground"
                strokeWidth={1.5}
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter entries..."
                className="pl-9"
              />
            </div>
          </div>

          <Tabs
            value={activeSubTab}
            onValueChange={(v) => {
              playClick();
              setActiveSubTab(v);
              setProviderFilter('all');
            }}
            className="mt-3"
          >
            <TabsList className="flex-wrap h-auto">
              {groups.map((g) => (
                <TabsTrigger key={g.id} value={g.id}>
                  {g.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </CardHeader>
      </Card>

      {/* Official Certification Track Visual Showcase with Verified External Badges */}
      {mode === 'certifications' && activeSubTab === 'certifications' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-foreground">Official certification tracks</h2>
              <p className="text-xs text-muted-foreground">
                Select a credential track to filter study guides below, or jump straight to official exam specs &amp; linked curriculum phases
              </p>
            </div>
            {providerFilter !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setProviderFilter('all');
                }}
                className="font-mono text-xs text-cobalt hover:underline cursor-pointer"
              >
                show all tracks
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {CERTIFICATION_TRACKS.map((track) => {
              const selected = providerFilter === track.id;
              const trackDocCount = catalog.certifications.filter((c) =>
                c.docPath.toLowerCase().includes(`certifications/${track.id}`)
              ).length;

              return (
                <div
                  key={track.id}
                  className={`flex flex-col justify-between rounded-[5px] border bg-card p-4 transition-colors ${
                    selected ? 'border-foreground ring-1 ring-foreground/20' : 'border-border hover:border-foreground/40'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          playNodeTap();
                          setProviderFilter(selected ? 'all' : track.id);
                        }}
                        className="flex size-16 shrink-0 items-center justify-center rounded-[5px] border border-slate-200 bg-white p-2 cursor-pointer"
                        title={track.badgeCredit}
                      >
                        <img
                          src={track.badgeUrl}
                          alt={track.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      </button>
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="flex h-6 items-center rounded-[3px] border border-slate-200 bg-white px-2">
                          <img
                            src={track.logoUrl}
                            alt={track.provider}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-3.5 max-w-[76px] object-contain"
                          />
                        </div>
                        <span className="font-mono text-[10.5px] tabular-nums text-muted-foreground">
                          {trackDocCount} study docs
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playNodeTap();
                        setProviderFilter(selected ? 'all' : track.id);
                      }}
                      className="mt-3 block text-left cursor-pointer"
                    >
                      <div className="text-[14.5px] font-medium leading-snug text-foreground hover:text-cobalt">
                        {track.title}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">
                        {track.subtitle}
                      </p>
                    </button>

                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {track.examCodes.map((code) => (
                        <span key={code} className="label-chip text-foreground">
                          {code}
                        </span>
                      ))}
                      {track.relatedPhases.map((p) => (
                        <Link
                          key={p}
                          to={`/curriculum?phase=${p}`}
                          onClick={() => playClick()}
                          className="label-chip text-cobalt hover:border-cobalt"
                        >
                          P{p}
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                    <Link
                      to={`/curriculum/${track.localDocPath}`}
                      onClick={() => playLessonOpen()}
                      className="font-mono text-[11px] font-medium text-foreground hover:text-cobalt"
                    >
                      start track →
                    </Link>
                    <a
                      href={track.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playClick()}
                      className="inline-flex items-center gap-1 font-mono text-[10.5px] text-muted-foreground hover:text-foreground"
                    >
                      Official guide
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <ExternalVisualGallery
          visuals={getVisualsForCollectionTab(activeSubTab)}
          heading={
            activeSubTab === 'interviews'
              ? 'System design & interview reference figures'
              : `Reference visuals for ${activeGroup.label.replace(/\s*\(\d+\)$/, '')}`
          }
          description="Cited open-access architecture & concept diagrams linked to primary papers and curriculum modules"
          compact
        />
      )}

      {/* Hairline-divided catalog grid matching azrilfahmiardi.com Work/Project cards */}
      <div className="grid grid-cols-1 gap-x-6 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => {
          const toUrl = item.source === 'lessons' ? `/lessons/${item.docPath}` : `/curriculum/${item.docPath}`;
          const providerBadge = getResourceProviderBadge(item);
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between border-t border-border px-1 pt-4 pb-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate font-mono text-[11px] text-muted-foreground">
                    {item.subCategory || item.category}
                  </div>
                  {providerBadge && (
                    <span
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700"
                      title={providerBadge.label}
                    >
                      <img
                        src={providerBadge.logoUrl}
                        alt={providerBadge.label}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-3 w-3 object-contain"
                      />
                      <span>{providerBadge.label}</span>
                    </span>
                  )}
                </div>
                <Link
                  to={toUrl}
                  onClick={() => playLessonOpen()}
                  className="mt-1.5 block text-[15px] font-medium leading-snug text-foreground transition-colors hover:text-cobalt"
                >
                  {item.title}
                </Link>
                {item.summary && (
                  <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
                    {item.summary}
                  </p>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Link
                  to={toUrl}
                  onClick={() => playLessonOpen()}
                  className="font-mono text-[11.5px] text-foreground underline decoration-border underline-offset-4 hover:text-cobalt"
                >
                  open document →
                </Link>
                {item.extraFiles &&
                  item.extraFiles.slice(0, 4).map((ef, idx) => (
                    <Link
                      key={ef}
                      to={`/curriculum/${ef}`}
                      className="label-chip hover:border-foreground hover:text-foreground"
                    >
                      s{idx + 1}
                    </Link>
                  ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
