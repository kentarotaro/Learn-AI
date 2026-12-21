import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { EditorView, keymap } from '@codemirror/view';
import { Prec } from '@codemirror/state';
import {
  Play,
  Square,
  Save,
  Trash2,
  FilePlus,
  FolderPlus,
  Folder,
  FolderOpen,
  FileCode2,
  FileText,
  RefreshCw,
  Eraser,
  ChevronDown,
  ChevronRight,
  Image as ImageIcon,
  Terminal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { QuestArenaView } from './QuestArenaView.tsx';
import { playCheckpoint, playClick, playError, playSuccess } from '@/lib/soundEffects';
import type { CatalogData } from '@/types';

interface PlaygroundTreeNode {
  name: string;
  path: string;
  type: 'directory' | 'file';
  ext?: string;
  sizeBytes?: number;
  updatedAt?: string;
  children?: PlaygroundTreeNode[];
}

interface PlaygroundFlatFile {
  path: string;
  name: string;
  ext: string;
  sizeBytes: number;
  updatedAt: string;
}

interface PlaygroundEnvInfo {
  exists: boolean;
  usingVenv: boolean;
  pythonPath: string;
  pythonVersion: string;
  packages: string[];
  mlLibs: Record<string, boolean>;
}

interface RunOutputState {
  ok: boolean;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  timedOut: boolean;
  stopped: boolean;
  plots: string[];
  pythonPath: string;
}

const editorialLightEditorTheme = EditorView.theme({
  '&': {
    backgroundColor: '#FFFFFF',
    color: '#11131A',
    fontSize: '13px',
    fontFamily: 'var(--font-mono)',
    height: '100%',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    lineHeight: '1.6',
  },
  '.cm-content': {
    padding: '12px 0',
    caretColor: '#4F6EF7',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: '#4F6EF7',
  },
  '.cm-gutters': {
    backgroundColor: '#F8F9FB',
    color: '#94A3B8',
    borderRight: '1px solid #E2E6EE',
    minWidth: '42px',
  },
  '.cm-activeLineGutter': {
    backgroundColor: '#EEF1F6',
    color: '#11131A',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(17, 19, 26, 0.025)',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'rgba(79, 110, 247, 0.16) !important',
  },
  '&.cm-focused': {
    outline: 'none',
  },
});

const xDimDarkEditorTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#111113',
      color: '#F4F4F5',
      fontSize: '13px',
      fontFamily: 'var(--font-mono)',
      height: '100%',
    },
    '.cm-scroller': {
      fontFamily: 'var(--font-mono)',
      lineHeight: '1.6',
    },
    '.cm-content': {
      padding: '12px 0',
      caretColor: '#8EA8FF',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#8EA8FF',
    },
    '.cm-gutters': {
      backgroundColor: '#09090B',
      color: '#71717A',
      borderRight: '1px solid #27272A',
      minWidth: '42px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#18181B',
      color: '#F4F4F5',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.04)',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(142, 168, 255, 0.24) !important',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(199, 242, 132, 0.18)',
      outline: '1px solid rgba(199, 242, 132, 0.45)',
    },
    '&.cm-focused': {
      outline: 'none',
    },
  },
  { dark: true }
);

const editorialLightHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.moduleKeyword], color: '#3B5BDB', fontWeight: '600' },
  { tag: [t.function(t.variableName), t.definition(t.variableName), t.className], color: '#0284C7' },
  { tag: [t.string, t.special(t.string)], color: '#3F6212' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#B45309' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#71717A', fontStyle: 'italic' },
  { tag: [t.operator, t.punctuation], color: '#475569' },
  { tag: [t.variableName, t.propertyName], color: '#11131A' },
  { tag: [t.typeName, t.self], color: '#BE123C' },
]);

const xDimDarkHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.moduleKeyword], color: '#93ADFF', fontWeight: '600' },
  { tag: [t.function(t.variableName), t.definition(t.variableName), t.className], color: '#8CC8F8' },
  { tag: [t.string, t.special(t.string)], color: '#C7F284' },
  { tag: [t.number, t.bool, t.null, t.atom], color: '#FFD180' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#71717A', fontStyle: 'italic' },
  { tag: [t.operator, t.punctuation], color: '#A1A1AA' },
  { tag: [t.variableName, t.propertyName], color: '#F4F4F5' },
  { tag: [t.typeName, t.self], color: '#FF9494' },
]);

function FileTreeItem({
  node,
  depth,
  selectedFile,
  expandedDirs,
  onToggleDir,
  onSelectFile,
  onDeletePath,
}: {
  node: PlaygroundTreeNode;
  depth: number;
  selectedFile: string;
  expandedDirs: Record<string, boolean>;
  onToggleDir: (dirPath: string) => void;
  onSelectFile: (filePath: string) => void;
  onDeletePath: (targetPath: string, isDir: boolean) => void;
}) {
  const isDir = node.type === 'directory';
  const isOpen = expandedDirs[node.path] ?? true;
  const isActive = !isDir && node.path === selectedFile;

  return (
    <li>
      <div
        className={`group flex items-center justify-between gap-1 rounded-[3px] pr-1 transition-colors ${
          isActive
            ? 'bg-accent font-medium text-foreground'
            : 'text-muted-foreground hover:bg-accent/55 hover:text-foreground'
        }`}
        style={{ paddingLeft: `${depth * 14 + 6}px` }}
      >
        <button
          type="button"
          onClick={() => {
            playClick();
            if (isDir) onToggleDir(node.path);
            else onSelectFile(node.path);
          }}
          className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-left font-mono text-[12px] cursor-pointer"
        >
          {isDir ? (
            <>
              {isOpen ? (
                <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
              )}
              {isOpen ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-cobalt" strokeWidth={1.6} />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-cobalt" strokeWidth={1.6} />
              )}
            </>
          ) : node.ext === '.py' ? (
            <FileCode2 className="ml-4 h-3.5 w-3.5 shrink-0 text-foreground" strokeWidth={1.6} />
          ) : (
            <FileText className="ml-4 h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.6} />
          )}
          <span className="truncate">{node.name}</span>
        </button>

        {node.path !== 'README.md' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playClick();
              onDeletePath(node.path, isDir);
            }}
            title={`Delete ${node.path}`}
            className="rounded p-1 text-muted-foreground/60 opacity-0 transition-opacity hover:bg-destructive/15 hover:text-destructive group-hover:opacity-100 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>

      {isDir && isOpen && node.children && node.children.length > 0 && (
        <ul className="space-y-0.5">
          {node.children.map((child) => (
            <FileTreeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedFile={selectedFile}
              expandedDirs={expandedDirs}
              onToggleDir={onToggleDir}
              onSelectFile={onSelectFile}
              onDeletePath={onDeletePath}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function PlaygroundView({
  isDark,
}: {
  catalog: CatalogData;
  isDark: boolean;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const fileParam = searchParams.get('file');
  const [mode, setMode] = useState<'quest' | 'problems' | 'files'>(() => (fileParam ? 'files' : 'quest'));

  const [tree, setTree] = useState<PlaygroundTreeNode[]>([]);
  const [flatFiles, setFlatFiles] = useState<PlaygroundFlatFile[]>([]);
  const [envInfo, setEnvInfo] = useState<PlaygroundEnvInfo | null>(null);
  const [expandedDirs, setExpandedDirs] = useState<Record<string, boolean>>({});

  const [selectedFile, setSelectedFile] = useState<string>(fileParam || '');
  const [code, setCode] = useState<string>('');
  const [savedCode, setSavedCode] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string>('');

  const [creatingKind, setCreatingKind] = useState<'file' | 'folder' | null>(null);
  const [newItemPath, setNewItemPath] = useState('');

  const [running, setRunning] = useState(false);
  const [stdinText, setStdinText] = useState('');
  const [showStdin, setShowStdin] = useState(false);
  const [output, setOutput] = useState<RunOutputState | null>(null);

  const isDirty = code !== savedCode;
  const codeRef = useRef(code);
  codeRef.current = code;
  const selectedFileRef = useRef(selectedFile);
  selectedFileRef.current = selectedFile;
  const stdinRef = useRef(stdinText);
  stdinRef.current = stdinText;

  const loadFilesAndEnv = useCallback(async () => {
    const [filesRes, envRes] = await Promise.all([
      fetch('/api/playground/files').then((r) => r.json()),
      fetch('/api/playground/env').then((r) => r.json()),
    ]);
    const nextTree: PlaygroundTreeNode[] = filesRes.tree || [];
    const nextFiles: PlaygroundFlatFile[] = filesRes.files || [];
    setTree(nextTree);
    setFlatFiles(nextFiles);
    setEnvInfo(envRes);

    const preferred =
      (fileParam && nextFiles.some((f) => f.path === fileParam) ? fileParam : '') ||
      (selectedFileRef.current && nextFiles.some((f) => f.path === selectedFileRef.current)
        ? selectedFileRef.current
        : '') ||
      nextFiles.find((f) => f.ext === '.py')?.path ||
      nextFiles[0]?.path ||
      '';

    if (preferred && preferred !== selectedFileRef.current) {
      setSelectedFile(preferred);
    }
  }, [fileParam]);

  useEffect(() => {
    void loadFilesAndEnv();
  }, [loadFilesAndEnv]);

  useEffect(() => {
    if (fileParam) {
      setMode('files');
      if (fileParam !== selectedFile) setSelectedFile(fileParam);
    }
  }, [fileParam]);

  useEffect(() => {
    if (!selectedFile) {
      setCode('');
      setSavedCode('');
      return;
    }
    let cancelled = false;
    fetch(`/api/playground/file?path=${encodeURIComponent(selectedFile)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error('Failed to open file');
        return r.json();
      })
      .then((d) => {
        if (cancelled) return;
        const txt = String(d.content ?? '');
        setCode(txt);
        setSavedCode(txt);
      })
      .catch(() => {
        if (!cancelled) {
          setCode('');
          setSavedCode('');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedFile]);

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((cur) => (cur === msg ? '' : cur));
    }, 1800);
  };

  const handleSave = useCallback(async (overridePath?: string, overrideCode?: string, silent = false) => {
    const targetPath = overridePath ?? selectedFileRef.current;
    const targetCode = overrideCode ?? codeRef.current;
    if (!targetPath) return;
    setSaving(true);
    try {
      const res = await fetch('/api/playground/file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', path: targetPath, content: targetCode }),
      });
      if (res.ok) {
        setSavedCode(targetCode);
        if (!silent) {
          playCheckpoint();
          flashNotice('Saved');
        }
      }
    } finally {
      setSaving(false);
    }
  }, []);

  const handleRun = useCallback(async () => {
    playClick();
    const targetPath = selectedFileRef.current;
    const currentCode = codeRef.current;
    if (targetPath && currentCode !== savedCode) {
      await handleSave(targetPath, currentCode, true);
    }

    setRunning(true);
    try {
      const res = await fetch('/api/playground/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: targetPath || undefined,
          code: currentCode,
          stdin: stdinRef.current || undefined,
          timeoutMs: 30000,
        }),
      });
      const data = (await res.json()) as RunOutputState;
      setOutput(data);
      if (data.ok) playSuccess();
      else playError();
    } catch (err) {
      playError();
      setOutput({
        ok: false,
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Failed to reach local Python runner.',
        exitCode: 1,
        durationMs: 0,
        timedOut: false,
        stopped: false,
        plots: [],
        pythonPath: envInfo?.pythonPath || 'python',
      });
    } finally {
      setRunning(false);
    }
  }, [envInfo?.pythonPath, handleSave, savedCode]);

  const handleStop = async () => {
    playClick();
    await fetch('/api/playground/stop', { method: 'POST' });
    flashNotice('Stop signal sent');
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newItemPath.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    if (!raw || !creatingKind) return;

    const finalPath = creatingKind === 'file' && !raw.includes('.') ? `${raw}.py` : raw;
    const action = creatingKind === 'folder' ? 'create-folder' : 'create-file';
    const res = await fetch('/api/playground/file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, path: finalPath }),
    });
    const data = await res.json();
    if (res.ok) {
      playCheckpoint();
      setTree(data.tree || []);
      setFlatFiles(data.files || []);
      setCreatingKind(null);
      setNewItemPath('');
      if (creatingKind === 'file' && data.path) {
        setSelectedFile(data.path);
        setSearchParams({ file: data.path });
      }
    } else if (data.error) {
      playError();
      flashNotice(data.error);
    }
  };

  const handleDeletePath = async (targetPath: string, isDir: boolean) => {
    const ok = window.confirm(`Delete ${isDir ? 'folder' : 'file'} "playground/${targetPath}"?`);
    if (!ok) return;
    const res = await fetch('/api/playground/file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', path: targetPath }),
    });
    const data = await res.json();
    if (res.ok) {
      const nextFiles: PlaygroundFlatFile[] = data.files || [];
      setTree(data.tree || []);
      setFlatFiles(nextFiles);
      if (selectedFile === targetPath || selectedFile.startsWith(`${targetPath}/`)) {
        const fallback = nextFiles.find((f) => f.ext === '.py')?.path || nextFiles[0]?.path || '';
        setSelectedFile(fallback);
        if (fallback) setSearchParams({ file: fallback });
        else setSearchParams({});
      }
    }
  };

  const editorExtensions = useMemo(() => {
    const shortcutKeymap = Prec.highest(
      keymap.of([
        {
          key: 'Mod-s',
          run: () => {
            void handleSave();
            return true;
          },
        },
        {
          key: 'Mod-Enter',
          run: () => {
            void handleRun();
            return true;
          },
        },
      ])
    );
    const exts = [
      shortcutKeymap,
      isDark ? xDimDarkEditorTheme : editorialLightEditorTheme,
      syntaxHighlighting(isDark ? xDimDarkHighlight : editorialLightHighlight),
    ];
    if (!selectedFile || selectedFile.endsWith('.py')) {
      exts.push(python());
    }
    return exts;
  }, [handleRun, handleSave, isDark, selectedFile]);

  const isPythonFile = !selectedFile || selectedFile.endsWith('.py');

  return (
    <div className="space-y-4">
      {/* Compact Header Strip + Mode Switcher (Quest Arena vs Free Files & Scratch) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-medium text-foreground">Python Playground</h1>
          <div className="inline-flex rounded-[4px] border border-border bg-muted/60 p-0.5 font-mono text-xs">
            <button
              type="button"
              onClick={() => {
                playClick();
                setMode('quest');
              }}
              className={`rounded-[3px] px-2.5 py-1 transition-colors cursor-pointer ${
                mode === 'quest'
                  ? 'bg-card font-medium text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Quest Map (16)
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setMode('problems');
              }}
              className={`rounded-[3px] px-2.5 py-1 transition-colors cursor-pointer ${
                mode === 'problems'
                  ? 'bg-card font-medium text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Problem Set (42)
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setMode('files');
              }}
              className={`rounded-[3px] px-2.5 py-1 transition-colors cursor-pointer ${
                mode === 'files'
                  ? 'bg-card font-medium text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Files &amp; Scratch
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <span
            className="inline-block h-2 w-2 rounded-[1px]"
            style={{ backgroundColor: envInfo?.usingVenv ? 'var(--brand-lime)' : '#f59e0b' }}
          />
          <span>{envInfo?.pythonVersion || 'Checking Python...'}</span>
          {envInfo?.usingVenv && <span className="label-chip">.venv</span>}
        </div>
      </div>

      {mode === 'quest' || mode === 'problems' ? (
        <QuestArenaView isDark={isDark} viewMode={mode === 'problems' ? 'problems' : 'map'} />
      ) : (
        /* Main Split-Pane IDE Shell (Free Files & Scratch Mode) */
        <div className="grid grid-cols-1 overflow-hidden rounded-[4px] border border-border bg-card lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* LEFT PANEL: File Explorer + .venv Environment Footer */}
        <aside className="flex flex-col border-b border-border bg-sidebar lg:min-h-[72vh] lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
            <span className="font-mono text-[11px] font-medium text-foreground">playground/</span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                title="New Python file"
                onClick={() => {
                  playClick();
                  setCreatingKind('file');
                  setNewItemPath('scratch/experiment.py');
                }}
              >
                <FilePlus className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                title="New folder"
                onClick={() => {
                  playClick();
                  setCreatingKind('folder');
                  setNewItemPath('phase-01');
                }}
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                title="Refresh files & .venv"
                onClick={() => {
                  playClick();
                  void loadFilesAndEnv();
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {creatingKind && (
            <form onSubmit={handleCreateItem} className="space-y-2 border-b border-border bg-card p-2.5">
              <div className="font-mono text-[10.5px] text-muted-foreground">
                {creatingKind === 'file' ? 'New file path (relative to playground/)' : 'New folder path'}
              </div>
              <Input
                value={newItemPath}
                onChange={(e) => setNewItemPath(e.target.value)}
                placeholder={creatingKind === 'file' ? 'phase-01/vectors.py' : 'phase-01'}
                className="h-7 font-mono text-xs"
                autoFocus
              />
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => setCreatingKind(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="h-6 px-2.5 text-[11px]">
                  Create
                </Button>
              </div>
            </form>
          )}

          <ScrollArea className="max-h-[34vh] flex-1 lg:max-h-none">
            <ul className="space-y-0.5 p-2">
              {tree.length === 0 ? (
                <li className="px-2 py-4 font-mono text-[11px] text-muted-foreground">
                  No files yet. Click New File to start.
                </li>
              ) : (
                tree.map((node) => (
                  <FileTreeItem
                    key={node.path}
                    node={node}
                    depth={0}
                    selectedFile={selectedFile}
                    expandedDirs={expandedDirs}
                    onToggleDir={(dir) =>
                      setExpandedDirs((prev) => ({ ...prev, [dir]: !(prev[dir] ?? true) }))
                    }
                    onSelectFile={(fp) => {
                      setSelectedFile(fp);
                      setSearchParams({ file: fp });
                    }}
                    onDeletePath={(p, isDir) => void handleDeletePath(p, isDir)}
                  />
                ))
              )}
            </ul>
          </ScrollArea>

          {/* Local .venv Runtime Footer */}
          <div className="space-y-2 border-t border-border bg-card/60 p-3">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-muted-foreground">Environment</span>
              <span className="text-foreground">
                {envInfo?.usingVenv ? '.venv active' : 'system python'}
              </span>
            </div>
            {envInfo?.mlLibs && (
              <div className="flex flex-wrap gap-1">
                {Object.entries(envInfo.mlLibs).map(([lib, installed]) => (
                  <span
                    key={lib}
                    className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] ${
                      installed
                        ? 'border-foreground/35 bg-accent text-foreground'
                        : 'border-border bg-muted/40 text-muted-foreground/60'
                    }`}
                  >
                    {lib}
                  </span>
                ))}
              </div>
            )}
            <div className="font-mono text-[10px] text-muted-foreground">
              {flatFiles.length} files · {envInfo?.packages.length ?? 0} packages
            </div>
          </div>
        </aside>

        {/* RIGHT PANEL: Editor (Top) + Output Console & Plots (Bottom) */}
        <div className="flex min-w-0 flex-col">
          {/* Editor Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-3.5 py-2">
            <div className="flex min-w-0 items-center gap-2 font-mono text-xs">
              <span className="truncate font-medium text-foreground">
                {selectedFile ? `playground/${selectedFile}` : 'Untitled scratch buffer'}
              </span>
              {isDirty && (
                <span
                  title="Unsaved changes"
                  className="rounded-[2px] border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                >
                  unsaved
                </span>
              )}
              {statusNotice && (
                <span className="text-[11px] text-cobalt">{statusNotice}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs"
                disabled={!selectedFile || saving || !isDirty}
                onClick={() => void handleSave()}
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </Button>

              <Button
                type="button"
                size="sm"
                className="h-7 px-3 text-xs"
                disabled={running || !isPythonFile}
                onClick={() => void handleRun()}
                title="Run script (Ctrl+Enter)"
              >
                <Play className="h-3.5 w-3.5" />
                {running ? 'Running...' : 'Run'}
                <kbd className="ml-1 hidden rounded-[2px] bg-primary-foreground/15 px-1 font-mono text-[10px] sm:inline">
                  Ctrl+↵
                </kbd>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 border-destructive/50 px-2.5 text-xs text-destructive hover:bg-destructive/10 disabled:border-border disabled:text-muted-foreground"
                disabled={!running}
                onClick={() => void handleStop()}
              >
                <Square className="h-3 w-3" />
                Stop
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                disabled={!output}
                onClick={() => {
                  playClick();
                  setOutput(null);
                }}
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear
              </Button>
            </div>
          </div>

          {/* CodeMirror 6 Surface — theme="none" prevents light-mode CSS override in Dark Mode */}
          <div className="min-h-[340px] border-b border-border bg-card">
            <CodeMirror
              key={isDark ? 'cm-xdim' : 'cm-light'}
              value={code}
              height="360px"
              theme="none"
              extensions={editorExtensions}
              onChange={(val) => setCode(val)}
              basicSetup={{
                lineNumbers: true,
                highlightActiveLineGutter: true,
                highlightActiveLine: true,
                indentOnInput: true,
                bracketMatching: true,
                closeBrackets: true,
                autocompletion: true,
                tabSize: 4,
              }}
            />
          </div>

          {/* Output Console & Visual Plot Gallery */}
          <div className="flex flex-1 flex-col bg-background/60">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3.5 py-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-mono text-[11.5px] font-medium text-foreground">Output Console</span>
                {output && (
                  <Badge
                    variant="outline"
                    className={
                      output.ok
                        ? 'border-foreground/30 bg-card text-foreground'
                        : output.stopped || output.timedOut
                          ? 'border-amber-500/50 bg-amber-500/15 text-foreground'
                          : 'border-destructive/50 bg-destructive/15 text-destructive'
                    }
                  >
                    {output.stopped
                      ? `Stopped · ${output.durationMs} ms`
                      : output.timedOut
                        ? `Timed out · ${output.durationMs} ms`
                        : `Exit ${output.exitCode ?? '?'} · ${output.durationMs} ms`}
                  </Badge>
                )}
                {output && output.plots.length > 0 && (
                  <Badge variant="outline" className="border-cobalt/40 bg-cobalt-soft text-foreground">
                    <ImageIcon className="mr-1 h-3 w-3" />
                    {output.plots.length} {output.plots.length === 1 ? 'plot' : 'plots'}
                  </Badge>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  playClick();
                  setShowStdin((v) => !v);
                }}
                className="font-mono text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {showStdin ? 'Hide stdin' : 'Stdin input'}
              </button>
            </div>

            {showStdin && (
              <div className="border-b border-border bg-card p-3">
                <label className="mb-1.5 block font-mono text-[11px] text-muted-foreground">
                  Standard input (passed to Python <code>input()</code>)
                </label>
                <textarea
                  rows={2}
                  value={stdinText}
                  onChange={(e) => setStdinText(e.target.value)}
                  placeholder="Optional lines fed to stdin..."
                  className="w-full rounded-[3px] border border-input bg-background p-2 font-mono text-xs text-foreground outline-none focus:border-cobalt"
                />
              </div>
            )}

            <div className="max-h-[360px] flex-1 space-y-3 overflow-y-auto p-4">
              {running ? (
                <div className="font-mono text-xs text-muted-foreground">
                  Executing with {envInfo?.pythonPath || '.venv Python'}...
                </div>
              ) : !output ? (
                <div className="font-mono text-xs text-muted-foreground">
                  Press <strong className="text-foreground">Run</strong> (or <code>Ctrl+Enter</code>) to execute the active Python file.
                </div>
              ) : (
                <>
                  {output.stdout && (
                    <pre className="overflow-x-auto whitespace-pre-wrap rounded-[4px] border border-border bg-card p-3 font-mono text-[12.5px] leading-relaxed text-foreground">
                      {output.stdout}
                    </pre>
                  )}

                  {output.stderr && (
                    <pre className="overflow-x-auto whitespace-pre-wrap rounded-[4px] border border-destructive/45 bg-destructive/10 p-3 font-mono text-[12.5px] leading-relaxed text-destructive">
                      {output.stderr}
                    </pre>
                  )}

                  {!output.stdout && !output.stderr && output.plots.length === 0 && (
                    <div className="font-mono text-xs text-muted-foreground">
                      Process finished with no console output.
                    </div>
                  )}

                  {output.plots.length > 0 && (
                    <div className="space-y-2">
                      <div className="font-mono text-[11px] font-medium text-muted-foreground">
                        Captured Matplotlib Figures
                      </div>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {output.plots.map((src, idx) => (
                          <div
                            key={idx}
                            className="overflow-hidden rounded-[4px] border border-border bg-card p-2.5"
                          >
                            <div className="overflow-hidden rounded-[2px] bg-white p-1">
                              <img
                                src={src}
                                alt={`Matplotlib figure ${idx + 1}`}
                                className="mx-auto max-h-[340px] w-auto object-contain"
                              />
                            </div>
                            <div className="mt-1.5 text-center font-mono text-[10.5px] text-muted-foreground">
                              Figure {idx + 1}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
