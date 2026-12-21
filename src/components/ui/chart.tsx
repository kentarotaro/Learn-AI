import * as React from 'react';
import { ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import { cn } from '@/lib/utils';

export type ChartConfig = Record<
  string,
  {
    label: string;
    color: string;
  }
>;

export function ChartContainer({
  config,
  className,
  children,
}: {
  config: ChartConfig;
  className?: string;
  children: React.ComponentProps<typeof ResponsiveContainer>['children'];
}) {
  const cssVars = React.useMemo(() => {
    const vars: Record<string, string> = {};
    for (const [key, item] of Object.entries(config)) {
      vars[`--color-${key}`] = item.color;
    }
    return vars as React.CSSProperties;
  }, [config]);

  return (
    <div style={cssVars} className={cn('w-full text-xs', className)}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

export const ChartTooltip = RechartsTooltip;

export function ChartTooltipContent({
  active,
  payload,
  titleFormatter,
  subtitleFormatter,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string; payload?: Record<string, unknown> }>;
  titleFormatter?: (row: Record<string, unknown>) => string;
  subtitleFormatter?: (row: Record<string, unknown>) => string;
}) {
  if (!active || !payload?.length) return null;
  const row = (payload[0].payload || {}) as Record<string, unknown>;
  return (
    <div className="rounded-[3px] border border-border bg-card px-3 py-2 text-xs text-card-foreground shadow-sm">
      {titleFormatter && <div className="font-medium text-foreground">{titleFormatter(row)}</div>}
      <div className="mt-1.5 space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 font-mono text-[11px]">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="inline-block h-2 w-2 rounded-[1px]"
                style={{ backgroundColor: entry.color || 'var(--brand-cobalt)' }}
              />
              {entry.name}
            </span>
            <span className="tabular-nums text-foreground">{entry.value}</span>
          </div>
        ))}
      </div>
      {subtitleFormatter && (
        <div className="mt-1.5 border-t border-border pt-1 font-mono text-[10.5px] text-muted-foreground">
          {subtitleFormatter(row)}
        </div>
      )}
    </div>
  );
}
