import React, { useCallback, useEffect, useState } from 'react';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import {
  LayoutGrid,
  ClipboardCheck,
  BookOpen,
  FolderKanban,
  Award,
  Terminal,
  BookMarked,
  Search,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  ChevronRight,
  ChevronDown,
  Check,
} from 'lucide-react';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { DashboardView } from './components/DashboardView.tsx';
import { PlacementQuizView } from './components/PlacementQuizView.tsx';
import { LessonReaderView } from './components/LessonReaderView.tsx';
import { CurriculumExplorerView, ResourceCollectionView } from './components/ResourceHubView.tsx';
import { PlaygroundView } from './components/PlaygroundView.tsx';
import { PapersView } from './components/PapersView.tsx';
import { SearchModal } from './components/SearchModal.tsx';
import { StudyTimerWidget } from './components/StudyTimerWidget.tsx';
import { isSoundEnabled, playClick, playLessonOpen, playToggle, setSoundEnabled } from './lib/soundEffects.ts';
import type { AppStateResponse, CatalogData } from './types.ts';

function AppSidebar({
  catalog,
  appState,
}: {
  catalog: CatalogData;
  appState: AppStateResponse;
}) {
  const location = useLocation();
  const { collapsed, setMobileOpen } = useSidebar();
  const [expandedPhases, setExpandedPhases] = useState<Record<number, boolean>>(() => ({
    [appState.placement.data?.entryPhase ?? 1]: true,
  }));

  // Auto-expand the phase matching a deep-linked module URL without altering navigation
  useEffect(() => {
    const match = location.pathname.match(/^\/curriculum\/phases\/(\d+)-/);
    if (match) {
      const pNum = Number.parseInt(match[1], 10);
      if (!Number.isNaN(pNum)) {
        setExpandedPhases((prev) => (prev[pNum] ? prev : { ...prev, [pNum]: true }));
      }
    }
  }, [location.pathname]);

  const completedSet = new Set(appState.progress.completedModules);
  const checkpoints = appState.progress.checkpoints || {};
  const completedCount = catalog.phases.reduce(
    (acc, p) => acc + p.lessons.filter((l) => completedSet.has(l.id)).length,
    0
  );
  const progressPct =
    catalog.totalModules > 0 ? Math.round((completedCount / catalog.totalModules) * 1000) / 10 : 0;

  const navLinks = [
    {
      to: '/',
      label: 'Overview',
      dotColor: 'var(--dot-overview)',
      icon: <LayoutGrid className="h-4 w-4" strokeWidth={1.5} />,
      active: location.pathname === '/',
    },
    {
      to: '/placement',
      label: 'Placement',
      dotColor: 'var(--dot-placement)',
      icon: <ClipboardCheck className="h-4 w-4" strokeWidth={1.5} />,
      active: location.pathname.startsWith('/placement'),
    },
    {
      to: '/curriculum',
      label: 'Curriculum',
      dotColor: 'var(--dot-curriculum)',
      icon: <BookOpen className="h-4 w-4" strokeWidth={1.5} />,
      active: location.pathname.startsWith('/curriculum') || location.pathname.startsWith('/lessons'),
    },
    {
      to: '/projects',
      label: 'Projects & labs',
      dotColor: 'var(--dot-projects)',
      icon: <FolderKanban className="h-4 w-4" strokeWidth={1.5} />,
      active: location.pathname.startsWith('/projects'),
    },
    {
      to: '/certifications',
      label: 'Certifications',
      dotColor: 'var(--dot-certs)',
      icon: <Award className="h-4 w-4" strokeWidth={1.5} />,
      active: location.pathname.startsWith('/certifications'),
    },
    {
      to: '/papers',
      label: 'Papers (arXiv)',
      dotColor: 'var(--dot-placement)',
      icon: <BookMarked className="h-4 w-4" strokeWidth={1.5} />,
      active: location.pathname.startsWith('/papers'),
    },
    {
      to: '/playground',
      label: 'Playground',
      dotColor: 'var(--dot-playground)',
      icon: <Terminal className="h-4 w-4" strokeWidth={1.5} />,
      active: location.pathname.startsWith('/playground'),
    },
  ];

  return (
    <Sidebar>
      {/* Brand Monogram Header inspired directly by azrilfahmiardi.com */}
      <SidebarHeader>
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 overflow-hidden"
        >
          <span className="region-box flex size-7 shrink-0 items-center justify-center border-[1.5px] border-foreground bg-card font-display text-[12.5px] font-semibold leading-none text-foreground">
            AI
          </span>
          {!collapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate font-mono text-xs text-foreground">learn-ai/studio</span>
              <svg
                width="34"
                height="12"
                viewBox="0 0 34 12"
                fill="none"
                aria-hidden="true"
                className="shrink-0 opacity-75"
              >
                <path
                  d="M1 10.5C6 10 9 3.5 33 1.5"
                  stroke="var(--brand-cobalt)"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          {!collapsed && <SidebarGroupLabel>Workspace</SidebarGroupLabel>}
          <SidebarMenu>
            {navLinks.map((item) => (
              <SidebarMenuItem key={item.to}>
                <Link
                  to={item.to}
                  onClick={() => {
                    playClick();
                    setMobileOpen(false);
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`flex h-[34px] items-center gap-2.5 rounded-[3px] px-2.5 text-[13px] transition-colors ${
                    item.active
                      ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                  }`}
                >
                  {collapsed ? (
                    <span className="shrink-0">{item.icon}</span>
                  ) : (
                    <>
                      <span
                        className="inline-block size-2 shrink-0 rounded-[1px]"
                        style={{ backgroundColor: item.dotColor }}
                      />
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </Link>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>

        {/* Nested 20-Phase Curriculum Tree (Radix Collapsible + stopPropagation + <Link>) */}
        {!collapsed && (
          <SidebarGroup>
            <SidebarGroupLabel>Phases ({catalog.totalPhases})</SidebarGroupLabel>
            <div className="space-y-0.5">
              {catalog.phases.map((phase) => {
                const isOpen = Boolean(expandedPhases[phase.number]);
                const phaseDone = phase.lessons.filter((l) => completedSet.has(l.id)).length;

                return (
                  <Collapsible
                    key={phase.number}
                    open={isOpen}
                    onOpenChange={(next) =>
                      setExpandedPhases((prev) => ({ ...prev, [phase.number]: next }))
                    }
                  >
                    <CollapsibleTrigger asChild>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playToggle(!isOpen);
                        }}
                        className="flex h-8 w-full items-center justify-between gap-2 rounded-[3px] px-2 text-left text-[12.5px] text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent/60 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          {isOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                          )}
                          <span className="truncate">
                            P{phase.number}. {phase.name}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground">
                          {phaseDone}/{phase.lessons.length}
                        </span>
                      </button>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      <ul className="mt-0.5 mb-1.5 ml-3.5 space-y-0.5 border-l border-sidebar-border pl-2">
                        {phase.lessons.map((lesson) => {
                          const targetUrl = `/curriculum/${lesson.id}`;
                          const isCurrent = location.pathname === targetUrl;
                          const isDone = completedSet.has(lesson.id);
                          const cp = checkpoints[lesson.id];
                          const isInProgress = !isDone && cp?.status === 'in_progress';
                          return (
                            <li key={lesson.id}>
                              <Link
                                to={targetUrl}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playLessonOpen();
                                  setMobileOpen(false);
                                }}
                                className={`flex items-center justify-between gap-1.5 rounded-[2px] px-2 py-1 text-[12px] transition-colors ${
                                  isCurrent
                                    ? 'bg-sidebar-accent font-medium text-foreground'
                                    : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground'
                                }`}
                              >
                                <span className="truncate">
                                  <span className="mr-1 font-mono text-[10.5px]">{lesson.number}</span>
                                  {lesson.title}
                                </span>
                                {isDone ? (
                                  <Check className="h-3 w-3 shrink-0 text-cobalt" strokeWidth={1.75} />
                                ) : isInProgress ? (
                                  <span
                                    title={`Checkpoint saved (${cp.scrollPct}%)`}
                                    className="inline-block size-1.5 shrink-0 rounded-full bg-cobalt"
                                  />
                                ) : null}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
            </div>
          </SidebarGroup>
        )}
      </SidebarContent>

      {!collapsed && (
        <SidebarFooter>
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-mono text-[11px] tabular-nums text-foreground">
              {completedCount}/{catalog.totalModules}
            </span>
          </div>
          <Progress value={progressPct} className="mt-2" />
          <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] text-muted-foreground">
            <span className="tabular-nums">{progressPct}%</span>
            <span>{appState.venv.exists ? '.venv ready' : 'no .venv'}</span>
          </div>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}

function TopHeaderBar({
  catalog,
  isDark,
  soundOn,
  onToggleTheme,
  onToggleSound,
  onOpenSearch,
}: {
  catalog: CatalogData;
  isDark: boolean;
  soundOn: boolean;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onOpenSearch: () => void;
}) {
  const location = useLocation();

  const resolveCrumbs = (): Array<{ label: string; to?: string }> => {
    const p = location.pathname;
    if (p === '/') return [{ label: 'Overview' }];
    if (p.startsWith('/placement')) return [{ label: 'Overview', to: '/' }, { label: 'Placement' }];
    if (p === '/curriculum') return [{ label: 'Overview', to: '/' }, { label: 'Curriculum' }];
    if (p.startsWith('/curriculum/')) {
      const sub = decodeURIComponent(p.slice('/curriculum/'.length)).replace(/\/+$/, '');
      for (const phase of catalog.phases) {
        if (`phases/${phase.dirName}` === sub) {
          return [
            { label: 'Curriculum', to: '/curriculum' },
            { label: `Phase ${phase.number}: ${phase.name}` },
          ];
        }
        const found = phase.lessons.find((l) => l.id === sub || l.docPath === sub);
        if (found) {
          return [
            { label: 'Curriculum', to: '/curriculum' },
            { label: `Phase ${phase.number}: ${phase.name}`, to: `/curriculum/phases/${phase.dirName}` },
            { label: `${found.number}. ${found.title}` },
          ];
        }
      }
      const segments = sub.split('/').filter(Boolean);
      const crumbsList: Array<{ label: string; to?: string }> = [{ label: 'Curriculum', to: '/curriculum' }];
      segments.forEach((seg, idx) => {
        const partial = segments.slice(0, idx + 1).join('/');
        crumbsList.push({
          label: seg,
          to: idx < segments.length - 1 ? `/curriculum/${partial}` : undefined,
        });
      });
      return crumbsList;
    }
    if (p.startsWith('/lessons/')) {
      return [{ label: 'Lessons', to: '/curriculum' }, { label: p.slice('/lessons/'.length) }];
    }
    if (p.startsWith('/projects')) return [{ label: 'Overview', to: '/' }, { label: 'Projects & labs' }];
    if (p.startsWith('/certifications')) return [{ label: 'Overview', to: '/' }, { label: 'Certifications' }];
    if (p.startsWith('/papers')) return [{ label: 'Overview', to: '/' }, { label: 'Papers (arXiv)' }];
    if (p.startsWith('/playground')) return [{ label: 'Overview', to: '/' }, { label: 'Playground' }];
    return [{ label: 'Workspace' }];
  };

  const crumbs = resolveCrumbs();

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-2.5 min-w-0">
        <SidebarTrigger />
        <Separator orientation="vertical" className="h-4" />
        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex-nowrap">
            {crumbs.map((c, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem>
                  {c.to && idx < crumbs.length - 1 ? (
                    <BreadcrumbLink asChild>
                      <Link to={c.to}>{c.label}</Link>
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage>{c.label}</BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </React.Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <StudyTimerWidget />

        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-8 items-center gap-2.5 rounded-[3px] border border-border bg-card px-2.5 text-xs text-muted-foreground transition-colors hover:border-foreground/50 hover:text-foreground sm:w-56 cursor-pointer"
        >
          <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span className="hidden flex-1 text-left sm:inline">Search</span>
          <kbd className="hidden rounded-[2px] border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
            Ctrl K
          </kbd>
        </button>

        <Button
          variant="outline"
          size="icon"
          onClick={onToggleSound}
          aria-label="Toggle sound effects"
          title={soundOn ? 'Sound effects on (click to mute)' : 'Sound effects muted (click to enable)'}
        >
          {soundOn ? (
            <Volume2 className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <VolumeX className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          )}
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? (
            <Sun className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.5} />
          )}
        </Button>
      </div>
    </header>
  );
}

export function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('studio-theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [searchOpen, setSearchOpen] = useState(false);
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [appState, setAppState] = useState<AppStateResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('studio-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Refreshes data state only; never resets or modifies the active router URL
  const refreshState = useCallback(async () => {
    const res = await fetch('/api/state');
    const data = (await res.json()) as AppStateResponse;
    setAppState(data);
  }, []);

  useEffect(() => {
    Promise.all([fetch('/api/catalog').then((r) => r.json()), fetch('/api/state').then((r) => r.json())])
      .then(([cat, st]: [CatalogData, AppStateResponse]) => {
        setCatalog(cat);
        setAppState(st);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (loading || !catalog || !appState) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background font-mono text-xs text-muted-foreground">
        loading curriculum index...
      </div>
    );
  }

  const learningStatuses = new Map<number, string>();
  for (const row of appState.learning.path || []) {
    learningStatuses.set(row.phase, row.status);
  }

  return (
    <SidebarProvider>
      <AppSidebar catalog={catalog} appState={appState} />

      <SidebarInset>
        <TopHeaderBar
          catalog={catalog}
          isDark={isDark}
          soundOn={soundOn}
          onToggleTheme={() =>
            setIsDark((d) => {
              playToggle(!d);
              return !d;
            })
          }
          onToggleSound={() => {
            const next = !soundOn;
            setSoundOn(next);
            setSoundEnabled(next);
          }}
          onOpenSearch={() => {
            playClick();
            setSearchOpen(true);
          }}
        />

        <main className="mx-auto w-full max-w-[1640px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Routes>
            <Route path="/" element={<DashboardView catalog={catalog} appState={appState} isDark={isDark} />} />
            <Route
              path="/placement"
              element={
                <PlacementQuizView
                  catalog={catalog}
                  existingPlacement={appState.placement.data}
                  onSubmitted={refreshState}
                />
              }
            />
            <Route
              path="/curriculum"
              element={
                <CurriculumExplorerView
                  catalog={catalog}
                  progress={appState.progress}
                  learningStatuses={learningStatuses}
                  isDark={isDark}
                />
              }
            />
            <Route
              path="/curriculum/*"
              element={
                <LessonReaderView
                  source="curriculum"
                  catalog={catalog}
                  progress={appState.progress}
                  isDark={isDark}
                  onProgressUpdated={refreshState}
                />
              }
            />
            <Route
              path="/lessons/*"
              element={
                <LessonReaderView
                  source="lessons"
                  catalog={catalog}
                  progress={appState.progress}
                  isDark={isDark}
                  onProgressUpdated={refreshState}
                />
              }
            />
            <Route
              path="/projects"
              element={<ResourceCollectionView mode="projects" catalog={catalog} />}
            />
            <Route
              path="/certifications"
              element={<ResourceCollectionView mode="certifications" catalog={catalog} />}
            />
            <Route path="/papers" element={<PapersView catalog={catalog} />} />
            <Route
              path="/playground"
              element={<PlaygroundView catalog={catalog} isDark={isDark} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </SidebarInset>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </SidebarProvider>
  );
}
