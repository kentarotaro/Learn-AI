import React, { useMemo } from 'react';
import katex from 'katex';

/**
 * Converts LaTeX \(...\) and \[...\] delimiters into $...$ and $$...$$
 * outside fenced code blocks and inline code spans so remark-math and RichMathText
 * compile all standard LaTeX math notations uniformly.
 */
export function normalizeMathDelimiters(raw: string): string {
  if (!raw || (!raw.includes('\\(') && !raw.includes('\\['))) return raw;

  // Split by fenced code blocks first so we never touch code fences
  const parts = raw.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part; // fenced code block
      // Protect inline backtick spans
      const spans = part.split(/(`[^`\n]+`)/g);
      return spans
        .map((sp, sIdx) => {
          if (sIdx % 2 === 1) return sp;
          return sp
            .replace(/\\\[([\s\S]+?)\\\]/g, (_, inner: string) => `\n$$\n${inner.trim()}\n$$\n`)
            .replace(/\\\((.+?)\\\)/g, (_, inner: string) => `$${inner.trim()}$`);
        })
        .join('');
    })
    .join('');
}

export function renderKatexHtml(latex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(latex.trim(), {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
    });
  } catch {
    return latex;
  }
}

/** Standalone display-mode KaTeX block (used for ```math / ```latex fences and display equations). */
export function MathBlock({
  latex,
  className = '',
}: {
  latex: string;
  className?: string;
}) {
  const html = useMemo(() => renderKatexHtml(latex, true), [latex]);
  return (
    <div
      className={`my-4 overflow-x-auto rounded-[4px] border border-border/80 bg-muted/30 px-4 py-3 text-center text-foreground ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

type InlineToken =
  | { kind: 'text'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'math-inline'; value: string }
  | { kind: 'math-block'; value: string };

/**
 * Tokenizes inline text containing $$...$$, $...$, `code`, and **bold** safely.
 * Avoids misreading currency like "$100" as math.
 */
export function tokenizeRichMath(raw: string): InlineToken[] {
  const input = normalizeMathDelimiters(raw);
  const tokens: InlineToken[] = [];
  let i = 0;
  let textBuf = '';

  const flushText = () => {
    if (textBuf) {
      tokens.push({ kind: 'text', value: textBuf });
      textBuf = '';
    }
  };

  while (i < input.length) {
    // 1. Display math: $$ ... $$
    if (input[i] === '$' && input[i + 1] === '$') {
      const end = input.indexOf('$$', i + 2);
      if (end !== -1) {
        flushText();
        tokens.push({ kind: 'math-block', value: input.slice(i + 2, end).trim() });
        i = end + 2;
        continue;
      }
    }

    // 2. Inline code: `...`
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end !== -1 && !input.slice(i + 1, end).includes('\n')) {
        flushText();
        tokens.push({ kind: 'code', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // 3. Inline math: $ ... $ (must not start with whitespace, must close on same line, not currency like "$50 ")
    if (input[i] === '$' && input[i + 1] !== '$' && input[i + 1] !== ' ' && input[i + 1] !== '\n') {
      let end = -1;
      for (let j = i + 1; j < input.length; j++) {
        if (input[j] === '\n') break;
        if (input[j] === '\\' && j + 1 < input.length) {
          j++;
          continue;
        }
        if (input[j] === '$') {
          if (input[j - 1] !== ' ') end = j;
          break;
        }
      }
      if (end !== -1) {
        const inner = input.slice(i + 1, end);
        // Reject plain numeric currency spans like "$100 to $200" where inner starts with digits + space + letters
        const looksLikeCurrencyRange = /^\d[\d,.]*\s+[a-zA-Z]/.test(inner);
        if (!looksLikeCurrencyRange && inner.length > 0) {
          flushText();
          tokens.push({ kind: 'math-inline', value: inner });
          i = end + 1;
          continue;
        }
      }
    }

    // 4. Bold: **...**
    if (input[i] === '*' && input[i + 1] === '*') {
      const end = input.indexOf('**', i + 2);
      if (end !== -1 && !input.slice(i + 2, end).includes('\n')) {
        flushText();
        tokens.push({ kind: 'bold', value: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    textBuf += input[i];
    i++;
  }

  flushText();
  return tokens;
}

function renderInlineTokens(tokens: InlineToken[], keyPrefix = ''): React.ReactNode[] {
  return tokens.map((tok, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (tok.kind === 'text') {
      return <React.Fragment key={key}>{tok.value}</React.Fragment>;
    }
    if (tok.kind === 'code') {
      return (
        <code
          key={key}
          className="rounded-[3px] border border-border bg-muted/70 px-1.5 py-[1px] font-mono text-[0.88em] text-foreground"
        >
          {tok.value}
        </code>
      );
    }
    if (tok.kind === 'bold') {
      return (
        <strong key={key} className="font-semibold text-foreground">
          {tok.value}
        </strong>
      );
    }
    if (tok.kind === 'math-inline') {
      return (
        <span
          key={key}
          className="mx-[1px] inline-block align-baseline text-foreground"
          dangerouslySetInnerHTML={{ __html: renderKatexHtml(tok.value, false) }}
        />
      );
    }
    return <MathBlock key={key} latex={tok.value} className="my-2.5" />;
  });
}

/**
 * Lightweight rich text + KaTeX compiler for Quest specs, hints, quizzes, paper abstracts,
 * diagram inspectors, and figure captions. Supports $...$, $$...$$, \(...\), \[...\], `code`, **bold**,
 * multi-paragraph breaks, and bullet lists.
 */
export const RichMathText = React.memo(function RichMathText({
  text,
  className = '',
  inline = false,
}: {
  text: string;
  className?: string;
  inline?: boolean;
}) {
  const normalized = useMemo(() => normalizeMathDelimiters(text || ''), [text]);

  if (!normalized) return null;

  if (inline) {
    const tokens = tokenizeRichMath(normalized);
    return <span className={className}>{renderInlineTokens(tokens, 'in')}</span>;
  }

  // Split by display-math blocks $$...$$ first so multi-line equations stay intact
  const segments = normalized.split(/(\$\$[\s\S]+?\$\$)/g);

  return (
    <div className={`space-y-2.5 ${className}`}>
      {segments.map((seg, sIdx) => {
        const trimmed = seg.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
          return <MathBlock key={`blk-${sIdx}`} latex={trimmed.slice(2, -2)} className="my-2.5" />;
        }

        const lines = trimmed.split('\n');
        const blocks: Array<{ kind: 'p'; text: string } | { kind: 'ul'; items: string[] }> = [];
        for (const line of lines) {
          const l = line.trim();
          if (!l) continue;
          if (l.startsWith('- ')) {
            const last = blocks[blocks.length - 1];
            if (last && last.kind === 'ul') last.items.push(l.slice(2));
            else blocks.push({ kind: 'ul', items: [l.slice(2)] });
          } else {
            blocks.push({ kind: 'p', text: l });
          }
        }

        return (
          <React.Fragment key={`seg-${sIdx}`}>
            {blocks.map((blk, bIdx) => {
              if (blk.kind === 'ul') {
                return (
                  <ul key={`ul-${sIdx}-${bIdx}`} className="ml-4 list-disc space-y-1">
                    {blk.items.map((item, liIdx) => (
                      <li key={`li-${liIdx}`}>{renderInlineTokens(tokenizeRichMath(item), `li-${sIdx}-${bIdx}-${liIdx}`)}</li>
                    ))}
                  </ul>
                );
              }
              return (
                <p key={`p-${sIdx}-${bIdx}`}>
                  {renderInlineTokens(tokenizeRichMath(blk.text), `p-${sIdx}-${bIdx}`)}
                </p>
              );
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
});
