import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { getPythonVenvStatus, safeResolveUnder } from './curriculumEngine.ts';

export interface PlaygroundTreeNode {
  name: string;
  path: string;
  type: 'directory' | 'file';
  ext?: string;
  sizeBytes?: number;
  updatedAt?: string;
  children?: PlaygroundTreeNode[];
}

export interface PlaygroundRunResult {
  ok: boolean;
  runId: string;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  timedOut: boolean;
  stopped: boolean;
  plots: string[];
  pythonPath: string;
}

const CORE_ML_LIBS = ['numpy', 'matplotlib', 'torch', 'scipy', 'pandas', 'scikit-learn'] as const;
const MAX_OUTPUT_BYTES = 512 * 1024;

// Single active run tracker per local studio instance; shortcut: one concurrent run at a time, upgrade to Map<runId, ChildProcess> if multi-tab parallel runs are needed.
let activeRun: {
  runId: string;
  child: ChildProcess;
  stopped: boolean;
} | null = null;

function killProcessTree(child: ChildProcess) {
  const pid = child.pid;
  if (!pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    });
  } else {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      try {
        child.kill('SIGKILL');
      } catch {
        // already exited
      }
    }
  }
}

export function stopActivePythonRun(): { stopped: boolean; runId: string | null } {
  if (!activeRun) return { stopped: false, runId: null };
  const current = activeRun;
  current.stopped = true;
  killProcessTree(current.child);
  return { stopped: true, runId: current.runId };
}

export function resolvePythonExecutable(workspaceRoot: string): { pythonPath: string; usingVenv: boolean } {
  const winVenv = path.join(workspaceRoot, '.venv', 'Scripts', 'python.exe');
  if (fs.existsSync(winVenv)) return { pythonPath: winVenv, usingVenv: true };
  const posixVenv = path.join(workspaceRoot, '.venv', 'bin', 'python');
  if (fs.existsSync(posixVenv)) return { pythonPath: posixVenv, usingVenv: true };
  return { pythonPath: process.platform === 'win32' ? 'python' : 'python3', usingVenv: false };
}

export function getPlaygroundEnv(workspaceRoot: string) {
  const venv = getPythonVenvStatus(workspaceRoot);
  const { pythonPath, usingVenv } = resolvePythonExecutable(workspaceRoot);
  let pythonVersion = venv.pythonVersion;
  if (!pythonVersion) {
    const probe = spawnSync(pythonPath, ['--version'], { encoding: 'utf8', timeout: 4000, windowsHide: true });
    pythonVersion = (probe.stdout || probe.stderr || '').trim();
  }

  const pkgNames = new Set(
    venv.packages.map((p) =>
      p
        .split(/[=<>!~\s]/)[0]
        .replace(/-\d[\w.]*$/, '')
        .trim()
        .toLowerCase()
        .replace(/_/g, '-')
    )
  );
  const mlLibs: Record<string, boolean> = {};
  for (const lib of CORE_ML_LIBS) {
    mlLibs[lib] = pkgNames.has(lib);
  }

  return {
    exists: venv.exists,
    usingVenv,
    pythonPath,
    pythonVersion: pythonVersion || 'Python not detected',
    packages: venv.packages,
    mlLibs,
  };
}

export function buildPlaygroundTree(playgroundDir: string, currentDir = playgroundDir): PlaygroundTreeNode[] {
  if (!fs.existsSync(currentDir) || !fs.statSync(currentDir).isDirectory()) return [];
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  const nodes: PlaygroundTreeNode[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === '__pycache__') continue;
    const full = path.join(currentDir, entry.name);
    const rel = path.relative(playgroundDir, full).split(path.sep).join('/');
    if (entry.isDirectory()) {
      nodes.push({
        name: entry.name,
        path: rel,
        type: 'directory',
        children: buildPlaygroundTree(playgroundDir, full),
      });
    } else if (entry.isFile()) {
      const st = fs.statSync(full);
      nodes.push({
        name: entry.name,
        path: rel,
        type: 'file',
        ext: path.extname(entry.name).toLowerCase(),
        sizeBytes: st.size,
        updatedAt: st.mtime.toISOString(),
      });
    }
  }

  return nodes.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export function flattenPlaygroundTree(nodes: PlaygroundTreeNode[]): Array<{
  path: string;
  name: string;
  ext: string;
  sizeBytes: number;
  updatedAt: string;
}> {
  const out: Array<{ path: string; name: string; ext: string; sizeBytes: number; updatedAt: string }> = [];
  for (const n of nodes) {
    if (n.type === 'directory') {
      out.push(...flattenPlaygroundTree(n.children || []));
    } else {
      out.push({
        path: n.path,
        name: n.name,
        ext: n.ext || '',
        sizeBytes: n.sizeBytes || 0,
        updatedAt: n.updatedAt || '',
      });
    }
  }
  return out;
}

export function readPlaygroundFile(playgroundDir: string, relPath: string) {
  const clean = relPath.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (!clean) return { error: 'File path is required.', status: 400 as const };
  const target = safeResolveUnder(playgroundDir, clean);
  if (!target) return { error: 'Path escapes playground/ directory.', status: 400 as const };
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    return { error: `File not found: ${clean}`, status: 404 as const };
  }
  return {
    status: 200 as const,
    data: {
      path: path.relative(playgroundDir, target).split(path.sep).join('/'),
      ext: path.extname(target).toLowerCase() || '.txt',
      content: fs.readFileSync(target, 'utf8'),
    },
  };
}

export function mutatePlaygroundFile(
  playgroundDir: string,
  payload: { action?: string; path?: string; content?: string }
) {
  const action = String(payload.action || 'save');
  const clean = String(payload.path || '')
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '');
  if (!clean) return { error: 'Path is required.', status: 400 as const };

  const target = safeResolveUnder(playgroundDir, clean);
  const rootResolved = path.resolve(playgroundDir);
  if (!target || path.resolve(target) === rootResolved) {
    return { error: 'Invalid path inside playground/.', status: 400 as const };
  }

  fs.mkdirSync(playgroundDir, { recursive: true });

  if (action === 'create-folder') {
    fs.mkdirSync(target, { recursive: true });
    return { status: 200 as const, path: path.relative(playgroundDir, target).split(path.sep).join('/') };
  }

  if (action === 'delete') {
    if (!fs.existsSync(target)) return { error: `Path not found: ${clean}`, status: 404 as const };
    fs.rmSync(target, { recursive: true, force: true });
    return { status: 200 as const, path: clean };
  }

  if (action === 'create-file' || action === 'save') {
    if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
      return { error: 'Target path is a directory.', status: 400 as const };
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const ext = path.extname(target).toLowerCase();
    const defaultSkeleton =
      ext === '.py'
        ? '"""\nPlayground script — write your implementation here.\n"""\n\n\ndef main() -> None:\n    pass\n\n\nif __name__ == "__main__":\n    main()\n'
        : '';
    const nextContent =
      typeof payload.content === 'string'
        ? payload.content
        : action === 'create-file' && !fs.existsSync(target)
          ? defaultSkeleton
          : '';
    fs.writeFileSync(target, nextContent, 'utf8');
    return {
      status: 200 as const,
      path: path.relative(playgroundDir, target).split(path.sep).join('/'),
    };
  }

  return { error: `Unsupported action: ${action}`, status: 400 as const };
}

// Python wrapper that hooks matplotlib.pyplot.show() (non-blocking Agg backend) and executes user code cleanly.
const PYTHON_BOOTSTRAP = `
import os
import sys
import traceback

PLOT_DIR = os.environ.get("LEARN_AI_PLOT_DIR", "")
USER_FILE = os.environ.get("LEARN_AI_USER_FILE", "<playground>")
CODE_PATH = os.environ.get("LEARN_AI_CODE_PATH", "")
_plot_counter = 0

def _flush_figures():
    global _plot_counter
    if not PLOT_DIR:
        return
    plt = sys.modules.get("matplotlib.pyplot")
    if plt is None:
        return
    try:
        for num in list(plt.get_fignums()):
            fig = plt.figure(num)
            _plot_counter += 1
            out = os.path.join(PLOT_DIR, f"plot_{_plot_counter:03d}.png")
            fig.savefig(out, format="png", dpi=130, bbox_inches="tight", facecolor="white")
        plt.close("all")
    except Exception as exc:
        print(f"[plot capture warning] {exc}", file=sys.stderr)

try:
    import matplotlib
    matplotlib.use("Agg", force=True)
    import matplotlib.pyplot as _plt
    def _captured_show(*args, **kwargs):
        _flush_figures()
    _plt.show = _captured_show
except Exception:
    pass

def _run():
    with open(CODE_PATH, "r", encoding="utf-8") as fh:
        source = fh.read()
    user_dir = os.path.dirname(os.path.abspath(USER_FILE))
    if user_dir and user_dir not in sys.path:
        sys.path.insert(0, user_dir)
    ns = {
        "__name__": "__main__",
        "__file__": USER_FILE,
        "__package__": None,
    }
    code_obj = compile(source, USER_FILE, "exec")
    exec(code_obj, ns, ns)

exit_code = 0
try:
    _run()
except SystemExit as exc:
    if isinstance(exc.code, int):
        exit_code = exc.code
    elif exc.code is not None:
        print(exc.code, file=sys.stderr)
        exit_code = 1
except BaseException:
    tb = traceback.extract_tb(sys.exc_info()[2])
    filtered = [f for f in tb if os.path.abspath(f.filename) != os.path.abspath(__file__)]
    lines = ["Traceback (most recent call last):\\n"]
    lines.extend(traceback.format_list(filtered))
    lines.extend(traceback.format_exception_only(sys.exc_info()[0], sys.exc_info()[1]))
    sys.stderr.write("".join(lines))
    exit_code = 1
finally:
    _flush_figures()

sys.exit(exit_code)
`;

export async function runPythonPlayground(
  workspaceRoot: string,
  playgroundDir: string,
  opts: { path?: string; code?: string; stdin?: string; timeoutMs?: number }
): Promise<PlaygroundRunResult> {
  // Stop any previous dangling run before starting a fresh one
  if (activeRun) stopActivePythonRun();

  const { pythonPath } = resolvePythonExecutable(workspaceRoot);
  const runId = crypto.randomUUID();
  const timeoutMs = Math.min(120_000, Math.max(1_000, Number(opts.timeoutMs) || 30_000));

  let sourceCode = typeof opts.code === 'string' ? opts.code : '';
  let displayFile = path.join(playgroundDir, 'scratch.py');

  if (opts.path) {
    const clean = opts.path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    const resolved = safeResolveUnder(playgroundDir, clean);
    if (!resolved) {
      return {
        ok: false,
        runId,
        stdout: '',
        stderr: 'Invalid file path outside playground/.',
        exitCode: 1,
        durationMs: 0,
        timedOut: false,
        stopped: false,
        plots: [],
        pythonPath,
      };
    }
    displayFile = resolved;
    if (typeof opts.code !== 'string') {
      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
        return {
          ok: false,
          runId,
          stdout: '',
          stderr: `File not found: playground/${clean}`,
          exitCode: 1,
          durationMs: 0,
          timedOut: false,
          stopped: false,
          plots: [],
          pythonPath,
        };
      }
      sourceCode = fs.readFileSync(resolved, 'utf8');
    }
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-ai-py-'));
  const plotDir = path.join(tmpDir, 'plots');
  fs.mkdirSync(plotDir, { recursive: true });
  const runnerPath = path.join(tmpDir, '_runner.py');
  const codePath = path.join(tmpDir, '_user_code.py');
  fs.writeFileSync(runnerPath, PYTHON_BOOTSTRAP, 'utf8');
  fs.writeFileSync(codePath, sourceCode, 'utf8');

  const startTime = Date.now();

  return new Promise<PlaygroundRunResult>((resolve) => {
    const child = spawn(pythonPath, [runnerPath], {
      cwd: workspaceRoot,
      windowsHide: true,
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        PYTHONUNBUFFERED: '1',
        MPLBACKEND: 'Agg',
        LEARN_AI_PLOT_DIR: plotDir,
        LEARN_AI_USER_FILE: displayFile,
        LEARN_AI_CODE_PATH: codePath,
      },
    });

    const runHandle = { runId, child, stopped: false };
    activeRun = runHandle;

    let stdout = '';
    let stderr = '';
    let truncatedOut = false;
    let truncatedErr = false;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      killProcessTree(child);
    }, timeoutMs);

    child.stdout?.on('data', (chunk: Buffer) => {
      if (stdout.length >= MAX_OUTPUT_BYTES) {
        truncatedOut = true;
        return;
      }
      stdout += chunk.toString('utf8');
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderr.length >= MAX_OUTPUT_BYTES) {
        truncatedErr = true;
        return;
      }
      stderr += chunk.toString('utf8');
    });

    if (typeof opts.stdin === 'string' && opts.stdin.length > 0) {
      child.stdin?.write(opts.stdin);
    }
    child.stdin?.end();

    const finish = (exitCode: number | null, spawnErr?: Error) => {
      clearTimeout(timer);
      if (activeRun?.runId === runId) activeRun = null;

      if (spawnErr) {
        stderr += (stderr ? '\n' : '') + `Failed to start Python (${pythonPath}): ${spawnErr.message}`;
      }
      if (truncatedOut) stdout += '\n... [stdout truncated at 512 KB]';
      if (truncatedErr) stderr += '\n... [stderr truncated at 512 KB]';
      if (timedOut) {
        stderr += (stderr ? '\n' : '') + `Execution timed out after ${Math.round(timeoutMs / 1000)}s.`;
      }

      const plots: string[] = [];
      try {
        if (fs.existsSync(plotDir)) {
          const pngs = fs
            .readdirSync(plotDir)
            .filter((f) => f.endsWith('.png'))
            .sort();
          for (const png of pngs) {
            const b64 = fs.readFileSync(path.join(plotDir, png)).toString('base64');
            plots.push(`data:image/png;base64,${b64}`);
          }
        }
      } catch {
        // ignore plot read errors
      } finally {
        try {
          fs.rmSync(tmpDir, { recursive: true, force: true });
        } catch {
          // ignore cleanup errors
        }
      }

      const durationMs = Date.now() - startTime;
      const stopped = runHandle.stopped;
      resolve({
        ok: exitCode === 0 && !timedOut && !stopped && !spawnErr,
        runId,
        stdout,
        stderr,
        exitCode,
        durationMs,
        timedOut,
        stopped,
        plots,
        pythonPath,
      });
    };

    child.on('error', (err) => finish(1, err));
    child.on('close', (code) => finish(code));
  });
}
