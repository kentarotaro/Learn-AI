import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ExternalLink,
  FileText,
  Copy,
  Check,
  RefreshCw,
  BookMarked,
  Quote,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { playCheckpoint, playClick, playImageOpen, playLessonOpen } from '@/lib/soundEffects';
import {
  CitedFigureImage,
  ExternalVisualGallery,
  VisualLightboxModal,
  type LightboxFigure,
} from './ExternalVisualGallery.tsx';
import { RichMathText } from './RichMathText.tsx';
import { EXTERNAL_ARCHITECTURE_VISUALS } from '@/lib/externalVisuals';
import type { CatalogData } from '@/types';

export interface ResearchPaperItem {
  id: string;
  arxivId: string;
  title: string;
  authors: string[];
  year: number;
  venue?: string;
  subjects: string[];
  abstract: string;
  whyItMatters?: string;
  matchedPhases: number[];
  absUrl: string;
  pdfUrl: string;
  htmlUrl?: string;
  figureUrl?: string;
  figureCaption?: string;
  figureSourceUrl?: string;
  figureCredit?: string;
  source: 'foundational' | 'arxiv-live';
  bibtex: string;
  apa: string;
}

interface ArxivFeedData {
  category: string;
  sourceUrl: string;
  listingDate: string;
  fetchedAt: string;
  cached: boolean;
  offlineFallback?: boolean;
  error?: string;
  totalNew: number;
  papers: ResearchPaperItem[];
}

const ARXIV_CATEGORIES = [
  { id: 'cs.AI', label: 'cs.AI · Artificial Intelligence' },
  { id: 'cs.LG', label: 'cs.LG · Machine Learning' },
  { id: 'cs.CL', label: 'cs.CL · Computation & Language' },
  { id: 'cs.CV', label: 'cs.CV · Computer Vision' },
  { id: 'cs.IR', label: 'cs.IR · Information Retrieval' },
];

function PaperCard({
  paper,
  compact = false,
  onInspectFigure,
}: {
  paper: ResearchPaperItem;
  compact?: boolean;
  onInspectFigure?: (fig: LightboxFigure) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'bib' | 'apa' | null>(null);

  const copyText = (text: string, kind: 'bib' | 'apa') => {
    playCheckpoint();
    void navigator.clipboard.writeText(text);
    setCopiedKey(kind);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const authorSummary =
    paper.authors.length <= 4
      ? paper.authors.join(', ')
      : `${paper.authors.slice(0, 4).join(', ')} +${paper.authors.length - 4} more`;

  return (
    <div className="rounded-[4px] border border-border bg-card p-4 transition-colors hover:border-foreground/35">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="label-chip font-medium text-foreground">arXiv:{paper.arxivId}</span>
          {paper.venue && <span className="label-chip">{paper.venue}</span>}
          <span className="label-chip tabular-nums">{paper.year}</span>
          {paper.matchedPhases.map((p) => (
            <Link
              key={p}
              to={`/curriculum?phase=${p}`}
              onClick={() => playLessonOpen()}
              className="label-chip text-cobalt hover:border-cobalt"
            >
              P{p}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <a
            href={paper.absUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playClick()}
            className="inline-flex items-center gap-1 rounded-[2px] border border-border bg-card px-2 py-1 font-mono text-[11px] text-foreground transition-colors hover:border-foreground"
          >
            Abstract
            <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
          </a>
          <a
            href={paper.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playClick()}
            className="inline-flex items-center gap-1 rounded-[2px] border border-border bg-card px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
          >
            <FileText className="h-3 w-3" strokeWidth={1.5} />
            PDF
          </a>
          <button
            type="button"
            onClick={() => copyText(paper.bibtex, 'bib')}
            className="inline-flex items-center gap-1 rounded-[2px] border border-border bg-card px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground cursor-pointer"
            title="Copy BibTeX citation"
          >
            {copiedKey === 'bib' ? <Check className="h-3 w-3 text-cobalt" /> : <Copy className="h-3 w-3" />}
            {copiedKey === 'bib' ? 'BibTeX copied' : 'BibTeX'}
          </button>
          {!compact && (
            <button
              type="button"
              onClick={() => copyText(paper.apa, 'apa')}
              className="inline-flex items-center gap-1 rounded-[2px] border border-border bg-card px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground cursor-pointer"
              title="Copy APA citation"
            >
              {copiedKey === 'apa' ? <Check className="h-3 w-3 text-cobalt" /> : <Quote className="h-3 w-3" />}
              {copiedKey === 'apa' ? 'Citation copied' : 'Cite'}
            </button>
          )}
        </div>
      </div>

      <div className={paper.figureUrl ? 'mt-3 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_220px] md:items-start' : ''}>
        <div>
          <h3 className={`${paper.figureUrl ? '' : 'mt-2.5'} text-[15px] font-medium leading-snug text-foreground`}>
            <a
              href={paper.absUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-cobalt hover:underline underline-offset-4"
            >
              {paper.title}
            </a>
          </h3>

          <div className="mt-1 text-xs text-muted-foreground">{authorSummary}</div>

          {paper.whyItMatters && (
            <div className="mt-2 border-l-2 border-cobalt pl-3 text-[13px] leading-relaxed text-foreground/90">
              <RichMathText text={paper.whyItMatters} inline />
            </div>
          )}

          {paper.abstract && (
            <div className="mt-2">
              {compact ? (
                <div className="line-clamp-2 text-[12.5px] leading-relaxed text-muted-foreground">
                  <RichMathText text={paper.abstract} inline />
                </div>
              ) : (
                <>
                  <div
                    className={`text-[13px] leading-relaxed text-muted-foreground ${
                      expanded ? '' : 'line-clamp-2'
                    }`}
                  >
                    <RichMathText text={paper.abstract} inline />
                  </div>
                  {paper.abstract.length > 180 && (
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setExpanded((v) => !v);
                      }}
                      className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      {expanded ? (
                        <>
                          Show less <ChevronUp className="h-3 w-3" />
                        </>
                      ) : (
                        <>
                          Read abstract <ChevronDown className="h-3 w-3" />
                        </>
                      )}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {paper.figureUrl && (
          <div className="space-y-1.5">
            <CitedFigureImage
              src={paper.figureUrl}
              alt={paper.title}
              className={compact ? 'h-24 w-full object-contain' : 'h-32 w-full object-contain'}
              onClick={() => {
                playImageOpen();
                onInspectFigure?.({
                  title: paper.title,
                  caption: paper.figureCaption || paper.whyItMatters || paper.abstract,
                  imageUrl: paper.figureUrl!,
                  sourceUrl: paper.figureSourceUrl || paper.absUrl,
                  citationText: paper.apa,
                  paperArxivId: paper.arxivId,
                  credit: paper.figureCredit,
                  phases: paper.matchedPhases,
                });
              }}
            />
            {paper.figureCredit && (
              <div className="truncate font-mono text-[10px] text-muted-foreground" title={paper.figureCredit}>
                {paper.figureCredit}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Compact panel embedded inside LessonReaderView linking fundamentals + latest arXiv frontier papers. */
export function LessonPapersPanel({ phaseNumber }: { phaseNumber?: number }) {
  const [foundational, setFoundational] = useState<ResearchPaperItem[]>([]);
  const [liveArxiv, setLiveArxiv] = useState<ResearchPaperItem[]>([]);
  const [listingDate, setListingDate] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [lightboxFig, setLightboxFig] = useState<LightboxFigure | null>(null);

  useEffect(() => {
    if (typeof phaseNumber !== 'number') {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch(`/api/papers/foundational?phase=${phaseNumber}`).then((r) => r.json()),
      fetch(`/api/papers/arxiv?category=cs.AI&phase=${phaseNumber}`).then((r) => r.json()),
    ])
      .then(([fData, aData]) => {
        if (cancelled) return;
        setFoundational((fData.papers || []).slice(0, 3));
        setLiveArxiv((aData.papers || []).slice(0, 3));
        setListingDate(aData.listingDate || '');
      })
      .catch(() => {
        // non-fatal
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [phaseNumber]);

  if (typeof phaseNumber !== 'number' || (!loading && foundational.length === 0 && liveArxiv.length === 0)) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <BookMarked className="h-4 w-4 text-cobalt" strokeWidth={1.6} />
              Research papers &amp; arXiv citations (Phase {phaseNumber})
            </CardTitle>
            <CardDescription>
              Foundational papers for first principles paired with latest arXiv cs.AI preprints
              {listingDate ? ` (${listingDate})` : ''}
            </CardDescription>
          </div>
          <Link
            to={`/papers?phase=${phaseNumber}`}
            onClick={() => playClick()}
            className="font-mono text-xs text-cobalt hover:underline"
          >
            browse all papers →
          </Link>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-0">
        {loading ? (
          <div className="font-mono text-xs text-muted-foreground">Loading paper citations...</div>
        ) : (
          <>
            {foundational.length > 0 && (
              <div className="space-y-2.5">
                <div className="font-mono text-[11px] font-medium text-muted-foreground">
                  Foundational references
                </div>
                {foundational.map((p) => (
                  <PaperCard key={p.id} paper={p} compact onInspectFigure={setLightboxFig} />
                ))}
              </div>
            )}

            {liveArxiv.length > 0 && (
              <div className="space-y-2.5">
                <div className="font-mono text-[11px] font-medium text-muted-foreground">
                  Latest arXiv cs.AI matched to Phase {phaseNumber}
                </div>
                {liveArxiv.map((p) => (
                  <PaperCard key={p.id} paper={p} compact onInspectFigure={setLightboxFig} />
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
      <VisualLightboxModal figure={lightboxFig} onClose={() => setLightboxFig(null)} />
    </Card>
  );
}

export function PapersView({ catalog }: { catalog: CatalogData }) {
  const [searchParams] = useSearchParams();
  const [category, setCategory] = useState('cs.AI');
  const [figureCategory, setFigureCategory] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<string>(() => searchParams.get('phase') || 'all');

  const [arxivFeed, setArxivFeed] = useState<ArxivFeedData | null>(null);
  const [foundational, setFoundational] = useState<ResearchPaperItem[]>([]);
  const [loadingLive, setLoadingLive] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lightboxFig, setLightboxFig] = useState<LightboxFigure | null>(null);

  const loadArxiv = useCallback(async (cat: string, force = false) => {
    if (force) setRefreshing(true);
    else setLoadingLive(true);
    try {
      const res = await fetch(`/api/papers/arxiv?category=${encodeURIComponent(cat)}&refresh=${force ? '1' : '0'}`);
      const data = (await res.json()) as ArxivFeedData;
      setArxivFeed(data);
    } finally {
      setLoadingLive(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/papers/foundational')
      .then((r) => r.json())
      .then((d) => setFoundational(d.papers || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void loadArxiv(category, false);
  }, [category, loadArxiv]);

  const filterList = useCallback(
    (items: ResearchPaperItem[]) => {
      const q = query.trim().toLowerCase();
      const pNum = phaseFilter === 'all' ? null : Number.parseInt(phaseFilter, 10);
      return items.filter((p) => {
        if (pNum !== null && !p.matchedPhases.includes(pNum)) return false;
        if (!q) return true;
        const hay = `${p.arxivId} ${p.title} ${p.authors.join(' ')} ${p.abstract} ${p.subjects.join(' ')}`.toLowerCase();
        return hay.includes(q);
      });
    },
    [phaseFilter, query]
  );

  const filteredLive = useMemo(() => filterList(arxivFeed?.papers || []), [arxivFeed, filterList]);
  const filteredFoundational = useMemo(() => filterList(foundational), [foundational, filterList]);
  const filteredVisuals = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pNum = phaseFilter === 'all' ? null : Number.parseInt(phaseFilter, 10);
    return EXTERNAL_ARCHITECTURE_VISUALS.filter((v) => {
      if (figureCategory !== 'All' && v.category !== figureCategory) return false;
      if (pNum !== null && !v.phases.includes(pNum)) return false;
      if (!q) return true;
      const hay = `${v.title} ${v.caption} ${v.citationText} ${v.paperArxivId || ''} ${v.keywords.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [figureCategory, phaseFilter, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
            <span>arxiv.org/list/{category}/new</span>
            {arxivFeed?.listingDate && (
              <>
                <span>·</span>
                <span className="text-foreground">{arxivFeed.listingDate}</span>
              </>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-medium text-foreground">Research Papers &amp; Citations</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Stay up to date with new arXiv preprints automatically mapped to your curriculum phases, grounded alongside foundational seminal papers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => {
              playClick();
              void loadArxiv(category, true);
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            {refreshing ? 'Syncing arXiv...' : 'Refresh live'}
          </Button>
          <Button asChild variant="outline" size="sm">
            <a
              href={`https://arxiv.org/list/${category}/new`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playClick()}
            >
              Open arXiv
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            </a>
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-[4px] border border-border bg-card p-3.5 sm:flex-row sm:items-center">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search title, author, arXiv ID, or topic (e.g. attention, agent, memory)..."
          className="flex-1"
        />
        <select
          value={phaseFilter}
          onChange={(e) => {
            playClick();
            setPhaseFilter(e.target.value);
          }}
          className="h-9 rounded-[3px] border border-input bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-cobalt"
        >
          <option value="all">All curriculum phases</option>
          {catalog.phases.map((p) => (
            <option key={p.number} value={String(p.number)}>
              Phase {p.number}: {p.name}
            </option>
          ))}
        </select>
      </div>

      <Tabs defaultValue="live" onValueChange={() => playClick()}>
        <TabsList>
          <TabsTrigger value="live">
            arXiv Live ({filteredLive.length})
          </TabsTrigger>
          <TabsTrigger value="foundational">
            Foundational Papers ({filteredFoundational.length})
          </TabsTrigger>
          <TabsTrigger value="figures">
            Architecture Figures ({filteredVisuals.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="live" className="mt-4 space-y-4">
          {/* Category Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {ARXIV_CATEGORIES.map((cat) => {
                const active = cat.id === category;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      playClick();
                      setCategory(cat.id);
                    }}
                    className={`rounded-[3px] border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                      active
                        ? 'border-foreground bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
            {arxivFeed && (
              <span className="font-mono text-[11px] text-muted-foreground">
                Showing {filteredLive.length} of {arxivFeed.totalNew} new submissions
                {arxivFeed.cached ? ' · cached locally' : ' · fetched live'}
              </span>
            )}
          </div>

          {arxivFeed?.offlineFallback && arxivFeed.error && (
            <div className="rounded-[4px] border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-foreground">
              Could not refresh live from arxiv.org ({arxivFeed.error}). Showing local cache instead.
            </div>
          )}

          {loadingLive ? (
            <Card>
              <CardContent className="p-8 text-center font-mono text-xs text-muted-foreground">
                Fetching latest submissions from arxiv.org/list/{category}/new...
              </CardContent>
            </Card>
          ) : filteredLive.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                No papers match this filter. Try switching phase filter to &quot;All curriculum phases&quot; or clearing search.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredLive.map((paper) => (
                <PaperCard key={paper.id} paper={paper} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="foundational" className="mt-4 space-y-3">
          {filteredFoundational.map((paper) => (
            <PaperCard key={paper.id} paper={paper} onInspectFigure={setLightboxFig} />
          ))}
        </TabsContent>

        <TabsContent value="figures" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', 'Architecture', 'Foundations', 'Training', 'Retrieval & Alignment', 'Tooling & Systems'].map(
              (cat) => {
                const active = figureCategory === cat;
                const count =
                  cat === 'All'
                    ? EXTERNAL_ARCHITECTURE_VISUALS.length
                    : EXTERNAL_ARCHITECTURE_VISUALS.filter((v) => v.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      playClick();
                      setFigureCategory(cat);
                    }}
                    className={`rounded-[3px] border px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                      active
                        ? 'border-foreground bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              }
            )}
          </div>

          {filteredVisuals.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                No architecture figures match this filter.
              </CardContent>
            </Card>
          ) : (
            <ExternalVisualGallery
              visuals={filteredVisuals}
              heading={`Cited paper & architecture figures (${filteredVisuals.length})`}
              description="Open-access research & textbook diagrams spanning all 20 phases (Git, Docker, Math, ML, CNN, U-Net, Audio, BERT, Transformer, ViT, Diffusion, VAE, RAG, LoRA, RLHF, Kubernetes, ROC)"
            />
          )}
        </TabsContent>
      </Tabs>

      <VisualLightboxModal figure={lightboxFig} onClose={() => setLightboxFig(null)} />
    </div>
  );
}
