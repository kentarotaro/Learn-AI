import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ExternalLink,
  Maximize2,
  X,
  Copy,
  Check,
  ImageOff,
  BookOpen,
  ArrowUpRight,
  Images,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RichMathText } from './RichMathText.tsx';
import { playBack, playCheckpoint, playClick, playImageOpen, playLessonOpen } from '@/lib/soundEffects';
import type { ExternalVisualRef } from '@/lib/externalVisuals';

export interface LightboxFigure {
  title: string;
  caption: string;
  imageUrl: string;
  sourceUrl: string;
  citationText?: string;
  paperArxivId?: string;
  license?: string;
  credit?: string;
  relatedLessonPath?: string;
  relatedLessonLabel?: string;
  phases?: number[];
}

export function VisualLightboxModal({
  figure,
  onClose,
}: {
  figure: LightboxFigure | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!figure) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playBack();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [figure, onClose]);

  if (!figure) return null;

  const handleClose = () => {
    playBack();
    onClose();
  };

  const copyCitation = () => {
    if (!figure.citationText) return;
    playCheckpoint();
    void navigator.clipboard.writeText(figure.citationText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={figure.title}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[6px] border border-border bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              {figure.paperArxivId && (
                <span className="label-chip text-foreground">arXiv:{figure.paperArxivId}</span>
              )}
              {figure.license && <span className="label-chip">{figure.license}</span>}
              {figure.phases?.map((p) => (
                <Link
                  key={p}
                  to={`/curriculum?phase=${p}`}
                  onClick={() => {
                    playClick();
                    onClose();
                  }}
                  className="label-chip text-cobalt hover:border-cobalt"
                >
                  P{p}
                </Link>
              ))}
            </div>
            <h3 className="mt-1.5 text-base font-medium text-foreground">{figure.title}</h3>
          </div>
          <Button variant="ghost" size="icon" onClick={handleClose} aria-label="Close figure viewer">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Always-crisp paper white plate so black-ink academic diagrams stay readable in Dark Mode */}
        <div className="flex-1 overflow-auto bg-muted/30 p-5">
          <div className="mx-auto flex max-w-3xl items-center justify-center rounded-[5px] border border-slate-200 bg-white p-5">
            <img
              src={figure.imageUrl}
              alt={figure.title}
              className="max-h-[58vh] w-auto max-w-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-border bg-card px-5 py-4 text-xs">
          <div className="text-[13px] leading-relaxed text-foreground/90">
            <RichMathText text={figure.caption} inline />
          </div>

          {figure.citationText && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-muted/40 px-3 py-2 font-mono text-[11px] text-muted-foreground">
              <span className="min-w-0 flex-1">{figure.citationText}</span>
              <button
                type="button"
                onClick={copyCitation}
                className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-border bg-card px-2 py-1 text-foreground transition-colors hover:border-foreground cursor-pointer"
              >
                {copied ? <Check className="h-3 w-3 text-cobalt" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy citation'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className="font-mono text-[11px] text-muted-foreground">
              Credit: {figure.credit || 'External open-access source'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {figure.relatedLessonPath && (
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    playLessonOpen();
                    onClose();
                  }}
                >
                  <Link to={`/curriculum/${figure.relatedLessonPath}`}>
                    <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {figure.relatedLessonLabel || 'Open lesson'}
                  </Link>
                </Button>
              )}
              {figure.paperArxivId && (
                <Button asChild size="sm" variant="outline">
                  <a
                    href={`https://arxiv.org/abs/${figure.paperArxivId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => playClick()}
                  >
                    arXiv Paper
                    <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                  </a>
                </Button>
              )}
              <Button asChild size="sm" variant="inkOutline">
                <a
                  href={figure.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => playClick()}
                >
                  Original source
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Crisp image frame with white paper plate & graceful offline fallback. */
export function CitedFigureImage({
  src,
  alt,
  className = 'h-40 w-full object-contain',
  onClick,
}: {
  src: string;
  alt: string;
  className?: string;
  onClick?: () => void;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex h-36 flex-col items-center justify-center gap-1.5 rounded-[4px] border border-dashed border-border bg-muted/40 p-4 text-center">
        <ImageOff className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
        <span className="font-mono text-[11px] text-muted-foreground">External figure offline</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex w-full items-center justify-center overflow-hidden rounded-[4px] border border-slate-200 bg-white p-3 transition-colors hover:border-foreground/50 cursor-pointer"
      title="Click to inspect full-resolution figure & citation"
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} transition-transform duration-200 group-hover:scale-[1.02]`}
      />
      <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-[3px] border border-slate-300 bg-white/95 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 opacity-0 shadow-xs transition-opacity group-hover:opacity-100">
        <Maximize2 className="h-2.5 w-2.5" />
        inspect
      </span>
    </button>
  );
}

/**
 * Cited External Paper & Architecture Figures gallery for LessonReaderView & Dashboard.
 */
export function ExternalVisualGallery({
  visuals,
  heading = 'Cited external architecture figures',
  description = 'Original research & open-access textbook figures linked to primary papers and curriculum modules',
  compact = false,
}: {
  visuals: ExternalVisualRef[];
  heading?: string;
  description?: string;
  compact?: boolean;
}) {
  const [activeFigure, setActiveFigure] = useState<LightboxFigure | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!visuals.length) return null;

  const copyCitation = (v: ExternalVisualRef) => {
    playCheckpoint();
    void navigator.clipboard.writeText(v.citationText);
    setCopiedId(v.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Images className="h-4 w-4 text-cobalt" strokeWidth={1.6} />
                {heading}
              </CardTitle>
              <CardDescription>{description}</CardDescription>
            </div>
            <Link
              to="/papers"
              onClick={() => playClick()}
              className="font-mono text-xs text-cobalt hover:underline"
            >
              papers &amp; figures hub →
            </Link>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          <div
            className={`grid grid-cols-1 gap-4 ${
              visuals.length === 1
                ? 'md:grid-cols-1'
                : visuals.length === 2
                  ? 'md:grid-cols-2'
                  : compact
                    ? 'md:grid-cols-2 xl:grid-cols-4'
                    : 'md:grid-cols-2 xl:grid-cols-3'
            }`}
          >
            {visuals.map((v) => (
              <div
                key={v.id}
                className="flex flex-col justify-between rounded-[4px] border border-border bg-card p-3.5 transition-colors hover:border-foreground/35"
              >
                <div className="space-y-2.5">
                  <CitedFigureImage
                    src={v.imageUrl}
                    alt={v.title}
                    className={compact ? 'h-32 w-full object-contain' : 'h-40 w-full object-contain'}
                    onClick={() => {
                      playImageOpen();
                      setActiveFigure({
                        title: v.title,
                        caption: v.caption,
                        imageUrl: v.imageUrl,
                        sourceUrl: v.sourceUrl,
                        citationText: v.citationText,
                        paperArxivId: v.paperArxivId,
                        license: v.license,
                        credit: v.credit,
                        relatedLessonPath: v.relatedLessonPath,
                        relatedLessonLabel: v.relatedLessonLabel,
                        phases: v.phases,
                      });
                    }}
                  />

                  <div className="flex flex-wrap items-center gap-1">
                    {v.paperArxivId && (
                      <a
                        href={`https://arxiv.org/abs/${v.paperArxivId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => playClick()}
                        className="label-chip text-foreground hover:border-foreground"
                      >
                        arXiv:{v.paperArxivId}
                      </a>
                    )}
                    <span className="label-chip">{v.license}</span>
                  </div>

                  <div>
                    <h4 className="text-[13.5px] font-medium leading-snug text-foreground">{v.title}</h4>
                    <div className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">
                      <RichMathText text={v.caption} inline />
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-2 border-t border-border pt-2.5">
                  <div className="truncate font-mono text-[10.5px] text-muted-foreground" title={v.citationText}>
                    {v.credit}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyCitation(v)}
                        className="inline-flex items-center gap-1 rounded-[2px] border border-border bg-card px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground hover:border-foreground hover:text-foreground cursor-pointer"
                      >
                        {copiedId === v.id ? (
                          <Check className="h-2.5 w-2.5 text-cobalt" />
                        ) : (
                          <Copy className="h-2.5 w-2.5" />
                        )}
                        {copiedId === v.id ? 'Cited' : 'Cite'}
                      </button>
                      <a
                        href={v.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => playClick()}
                        className="inline-flex items-center gap-1 rounded-[2px] border border-border bg-card px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground hover:border-foreground hover:text-foreground"
                      >
                        Source
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </div>

                    {v.relatedLessonPath && (
                      <Link
                        to={`/curriculum/${v.relatedLessonPath}`}
                        onClick={() => playLessonOpen()}
                        className="font-mono text-[10.5px] text-cobalt hover:underline"
                      >
                        {v.relatedLessonLabel || 'lesson →'}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <VisualLightboxModal figure={activeFigure} onClose={() => setActiveFigure(null)} />
    </>
  );
}
