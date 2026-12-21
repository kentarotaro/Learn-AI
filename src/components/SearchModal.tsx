import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';

interface SearchResult {
  id: string;
  title: string;
  category: string;
  subLabel: string;
  source: 'curriculum' | 'lessons';
  path: string;
}

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'phases', label: 'Modules' },
  { id: 'projects', label: 'Projects' },
  { id: 'practice', label: 'Labs' },
  { id: 'cheatsheets', label: 'Sheets' },
  { id: 'manuals', label: 'Manuals' },
  { id: 'certifications', label: 'Certifications' },
  { id: 'interviews', label: 'Interviews' },
];

export function SearchModal({ open, onClose }: SearchModalProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(query)}&category=${category}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => setResults(d.results || []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 100);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, category, open]);

  return (
    <CommandDialog open={open} onOpenChange={(next) => !next && onClose()} shouldFilter={false}>
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Search modules, projects, sheets, manuals..."
      />
      <div className="flex flex-wrap gap-1 border-b border-border bg-muted/40 px-3 py-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`rounded-[2px] px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
              category === cat.id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>
      <CommandList>
        {!query.trim() ? (
          <div className="py-8 text-center font-mono text-xs text-muted-foreground">
            Type a topic: attention, lora, backprop, mcp, quantization
          </div>
        ) : loading ? (
          <div className="py-8 text-center font-mono text-xs text-muted-foreground">Searching index...</div>
        ) : results.length === 0 ? (
          <CommandEmpty>No match for "{query}"</CommandEmpty>
        ) : (
          <CommandGroup heading={`${results.length} results`}>
            {results.map((item) => (
              <CommandItem
                key={`${item.source}:${item.id}`}
                value={`${item.source}:${item.id}`}
                onSelect={() => {
                  const dest =
                    item.source === 'lessons' ? `/lessons/${item.path}` : `/curriculum/${item.path}`;
                  navigate(dest);
                  onClose();
                }}
              >
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-medium text-foreground">{item.title}</div>
                  <div className="truncate font-mono text-[11px] text-muted-foreground">{item.subLabel}</div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
