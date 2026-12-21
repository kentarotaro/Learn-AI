import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import { Highlight, themes } from 'prism-react-renderer';
import mermaid from 'mermaid';
import { Check, Copy, Play } from 'lucide-react';
import { PaperDiagram } from './PaperDiagram.tsx';
import { MathBlock, normalizeMathDelimiters } from './RichMathText.tsx';
import { compileMermaidToPaperSpec } from '@/lib/paperDiagrams';
import { playCheckpoint, playLessonOpen } from '@/lib/soundEffects';

declare global {
  interface Window {
    mountLessonFigures?: (root?: HTMLElement | Document) => void;
    AIFSFigureRuntime?: { disposeRoot?: (root?: HTMLElement | Document) => void };
    AIFS_FIGURE_PROVIDERS?: Record<string, string[]>;
    AIFS_FIGURE_PROVIDER_ORDER?: string[];
    AIFS_loadFigureProviders?: (root?: HTMLElement | Document) => Promise<string[]>;
  }
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export interface TocHeading {
  id: string;
  text: string;
  level: number;
}

export function extractHeadings(markdown: string): TocHeading[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out: TocHeading[] = [];
  let inFence = false;
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(#{2,3})\s+(.+)$/);
    if (m) {
      const clean = m[2].replace(/[`*_~]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
      const id = slugifyHeading(clean);
      if (id) out.push({ id, text: clean, level: m[1].length });
    }
  }
  return out;
}

function MermaidBlock({ chart, isDark }: { chart: string; isDark: boolean }) {
  const compiledSpec = useMemo(() => compileMermaidToPaperSpec(chart), [chart]);
  const [svg, setSvg] = useState<string>('');
  const [err, setErr] = useState<string>('');

  useEffect(() => {
    if (compiledSpec) return;
    let cancelled = false;
    const id = `mmd-${Math.random().toString(36).slice(2, 10)}`;
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      securityLevel: 'strict',
      fontFamily: 'Funnel Sans, sans-serif',
      flowchart: { curve: 'basis', htmlLabels: true },
      themeVariables: isDark
        ? {
            background: '#0b0b0d',
            primaryColor: '#192138',
            primaryTextColor: '#f4f4f5',
            primaryBorderColor: '#93adff',
            lineColor: '#a1a1aa',
            secondaryColor: '#1a2715',
            tertiaryColor: '#2d2314',
          }
        : {
            background: '#ffffff',
            primaryColor: '#e8eeff',
            primaryTextColor: '#0f172a',
            primaryBorderColor: '#4f6ef7',
            lineColor: '#334155',
            secondaryColor: '#ecf9d2',
            tertiaryColor: '#fef3d4',
          },
    });
    mermaid
      .render(id, chart)
      .then((res) => {
        if (!cancelled) {
          setSvg(res.svg);
          setErr('');
        }
      })
      .catch((e) => {
        if (!cancelled) setErr(e instanceof Error ? e.message : 'Diagram error');
      });
    return () => {
      cancelled = true;
    };
  }, [chart, isDark, compiledSpec]);

  if (compiledSpec) {
    return <PaperDiagram spec={compiledSpec} figNum="M" isDark={isDark} />;
  }

  if (err) {
    return (
      <pre className="my-4 overflow-x-auto rounded-[4px] border border-border bg-muted p-4 font-mono text-xs text-muted-foreground">
        {chart}
      </pre>
    );
  }
  return (
    <div
      className="canvas-grid my-6 flex justify-center overflow-x-auto rounded-[6px] border border-border bg-card p-5"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

let lessonFiguresRuntimePromise: Promise<void> | null = null;
function ensureLessonFiguresRuntime(): Promise<void> {
  if (window.mountLessonFigures) return Promise.resolve();
  if (lessonFiguresRuntimePromise) return lessonFiguresRuntimePromise;
  lessonFiguresRuntimePromise = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = '/curriculum-site/lesson-figures.js';
    s.onload = () => resolve();
    s.onerror = () => resolve();
    document.head.appendChild(s);
  });
  return lessonFiguresRuntimePromise;
}

function InteractiveCourseFigure({
  spec,
  figureProviders,
  figureScriptOrder,
}: {
  spec: string;
  figureProviders: Record<string, string[]>;
  figureScriptOrder: string[];
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const cleanSpec = spec.trim().split('\n')[0].trim();

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    window.AIFS_FIGURE_PROVIDERS = figureProviders;
    window.AIFS_FIGURE_PROVIDER_ORDER = figureScriptOrder;

    let cancelled = false;
    void ensureLessonFiguresRuntime().then(() => {
      if (cancelled || !hostRef.current) return;
      if (window.AIFS_loadFigureProviders) {
        void window.AIFS_loadFigureProviders(el.parentElement || el).then(() => {
          if (!cancelled) window.mountLessonFigures?.(el.parentElement || el);
        });
      } else {
        window.mountLessonFigures?.(el.parentElement || el);
      }
    });

    return () => {
      cancelled = true;
      window.AIFSFigureRuntime?.disposeRoot?.(el);
    };
  }, [cleanSpec, figureProviders, figureScriptOrder]);

  return (
    <div className="my-6">
      <div ref={hostRef} className="lesson-figure" data-figure={cleanSpec} />
    </div>
  );
}

function CodeBlock({
  code,
  language,
  isDark,
  docPath,
}: {
  code: string;
  language: string;
  isDark: boolean;
  docPath: string;
}) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [opening, setOpening] = useState(false);

  const isPython = language === 'python' || language === 'py';

  const handleCopy = () => {
    playCheckpoint();
    void navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleOpenInPlayground = async () => {
    playLessonOpen();
    setOpening(true);
    try {
      const cleanPath = docPath
        .replace(/\/docs\/[a-z]{2}\.md$/i, '')
        .replace(/\/README\.md$/i, '')
        .replace(/\.[^.]+$/, '');
      const base = cleanPath.split('/').filter(Boolean).slice(-1)[0] || 'snippet';
      const slug = base.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || 'snippet';
      const relPath = `scratch/${slug}.py`;
      const res = await fetch('/api/playground/file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', path: relPath, content: code }),
      });
      if (res.ok) {
        navigate(`/playground?file=${encodeURIComponent(relPath)}`);
      }
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="my-5 overflow-hidden rounded-[4px] border border-border bg-muted/45">
      <div className="flex items-center justify-between border-b border-border bg-muted/70 px-3.5 py-1.5 font-mono text-[11px] text-muted-foreground">
        <span>{language || 'text'}</span>
        <div className="flex items-center gap-1.5">
          {isPython && (
            <button
              type="button"
              disabled={opening}
              onClick={() => void handleOpenInPlayground()}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-card px-2 py-0.5 text-[11px] text-foreground transition-colors hover:border-foreground cursor-pointer disabled:opacity-50"
            >
              <Play className="h-3 w-3" strokeWidth={1.75} />
              {opening ? 'Opening...' : 'Open in Playground'}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-[2px] px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-card hover:text-foreground cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <Highlight theme={isDark ? themes.nightOwl : themes.github} code={code} language={language || 'python'}>
        {({ style, tokens, getLineProps, getTokenProps }) => (
          <pre
            className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed"
            style={{ ...style, backgroundColor: 'transparent', margin: 0 }}
          >
            {tokens.map((line, i) => (
              <div key={i} {...getLineProps({ line })}>
                {line.map((token, key) => (
                  <span key={key} {...getTokenProps({ token })} />
                ))}
              </div>
            ))}
          </pre>
        )}
      </Highlight>
    </div>
  );
}

interface MarkdownRendererProps {
  content: string;
  docPath: string;
  source: 'curriculum' | 'lessons' | 'playground';
  isDark: boolean;
  figureProviders: Record<string, string[]>;
  figureScriptOrder: string[];
}

function normalizeRelativePath(baseDir: string, targetHref: string): string {
  const clean = targetHref.split('#')[0].split('?')[0];
  if (
    clean.startsWith('phases/') ||
    clean.startsWith('projects/') ||
    clean.startsWith('practice/') ||
    clean.startsWith('cheatsheets/') ||
    clean.startsWith('manuals/') ||
    clean.startsWith('certifications/') ||
    clean.startsWith('interviews/') ||
    clean.startsWith('glossary/')
  ) {
    return clean.replace(/\/$/, '');
  }
  const stack = baseDir.split('/').filter(Boolean);
  for (const part of clean.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/').replace(/\/$/, '');
}

export const MarkdownRenderer = React.memo(function MarkdownRenderer({
  content,
  docPath,
  source,
  isDark,
  figureProviders,
  figureScriptOrder,
}: MarkdownRendererProps) {
  const navigate = useNavigate();
  const baseDir = docPath.includes('/') ? docPath.slice(0, docPath.lastIndexOf('/') + 1) : '';
  const rawPrefix = source === 'lessons' ? '/lessons-raw/' : '/curriculum-raw/';

  const extractText = (children: React.ReactNode): string =>
    React.Children.toArray(children)
      .map((child) => {
        if (typeof child === 'string' || typeof child === 'number') return String(child);
        if (React.isValidElement<{ children?: React.ReactNode }>(child)) return extractText(child.props.children);
        return '';
      })
      .join('');

  const normalizedContent = useMemo(() => normalizeMathDelimiters(content), [content]);

  return (
    <div className="markdown-body text-[15px] leading-[1.68] text-foreground/90">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeRaw, [rehypeKatex, { throwOnError: false, strict: 'ignore' }]]}
        components={{
          h1: ({ children }) => (
            <h1 className="mb-5 text-[28px] font-medium leading-[1.12] tracking-[-0.025em] text-foreground sm:text-[32px]">
              {children}
            </h1>
          ),
          h2: ({ children }) => {
            const id = slugifyHeading(extractText(children));
            return (
              <h2
                id={id}
                className="mt-10 mb-3.5 scroll-mt-20 border-t border-border pt-6 text-[20px] font-medium leading-[1.2] tracking-[-0.02em] text-foreground"
              >
                {children}
              </h2>
            );
          },
          h3: ({ children }) => {
            const id = slugifyHeading(extractText(children));
            return (
              <h3
                id={id}
                className="mt-7 mb-2.5 scroll-mt-20 text-[16.5px] font-medium leading-snug text-foreground"
              >
                {children}
              </h3>
            );
          },
          h4: ({ children }) => (
            <h4 className="mt-5 mb-2 text-[15px] font-medium text-foreground">{children}</h4>
          ),
          p: ({ children }) => <p className="mb-4">{children}</p>,
          ul: ({ children }) => <ul className="mb-4 ml-5 list-disc space-y-1.5">{children}</ul>,
          ol: ({ children }) => <ol className="mb-4 ml-5 list-decimal space-y-1.5">{children}</ol>,
          li: ({ children }) => <li>{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-5 border-l-2 border-foreground/40 bg-muted/50 px-4 py-3 text-[14.5px] text-muted-foreground">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-5 overflow-x-auto rounded-[4px] border border-border">
              <table className="w-full border-collapse text-left text-[13.5px] tabular-nums">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-border bg-muted/60 font-mono text-[11.5px] text-muted-foreground">
              {children}
            </thead>
          ),
          th: ({ children }) => <th className="px-3.5 py-2.5 font-medium">{children}</th>,
          td: ({ children }) => <td className="border-t border-border px-3.5 py-2.5 align-top">{children}</td>,
          hr: () => <hr className="my-8 border-border" />,
          img: ({ src, alt }) => {
            let resolvedSrc = src || '';
            if (resolvedSrc && !/^(https?:|data:|\/)/i.test(resolvedSrc)) {
              resolvedSrc = `${rawPrefix}${baseDir}${resolvedSrc}`;
            }
            return (
              <img
                src={resolvedSrc}
                alt={alt || ''}
                className="my-5 max-w-full rounded-[4px] border border-border bg-card p-2"
              />
            );
          },
          a: ({ href, children }) => {
            const url = href || '';
            const isExternal = /^(https?:|mailto:)/i.test(url);
            const isHash = url.startsWith('#');

            const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
              if (isHash) {
                e.preventDefault();
                const targetId = slugifyHeading(decodeURIComponent(url.slice(1)));
                document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
                return;
              }
              if (!isExternal && url) {
                e.preventDefault();
                const resolved = normalizeRelativePath(baseDir, url);
                if (!resolved) return;
                const routePrefix =
                  source === 'lessons' ? '/lessons/' : source === 'playground' ? '/playground?file=' : '/curriculum/';
                navigate(`${routePrefix}${resolved}`);
              }
            };

            return (
              <a
                href={url}
                onClick={handleClick}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
                className="text-foreground underline decoration-cobalt/60 decoration-1 underline-offset-4 transition-colors hover:text-cobalt"
              >
                {children}
              </a>
            );
          },
          code: ({ className, children, ...props }) => {
            const match = /language-([\w-]+)/.exec(className || '');
            const rawText = String(children).replace(/\n$/, '');
            const isInline = !match && !String(children).includes('\n');

            if (isInline) {
              return (
                <code
                  className="rounded-[2px] border border-border bg-muted/65 px-1.5 py-0.5 font-mono text-[12.5px] text-foreground"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            const lang = (match?.[1] || '').toLowerCase();
            if (lang === 'math' || lang === 'latex' || lang === 'tex') {
              return <MathBlock latex={rawText} />;
            }
            if (lang === 'mermaid') {
              return <MermaidBlock chart={rawText} isDark={isDark} />;
            }
            if (lang === 'figure') {
              return (
                <InteractiveCourseFigure
                  spec={rawText}
                  figureProviders={figureProviders}
                  figureScriptOrder={figureScriptOrder}
                />
              );
            }
            return <CodeBlock code={rawText} language={lang || 'text'} isDark={isDark} docPath={docPath} />;
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {normalizedContent}
      </ReactMarkdown>
    </div>
  );
});
