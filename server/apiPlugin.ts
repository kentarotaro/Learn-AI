import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import {
  scanCurriculum,
  safeResolveUnder,
  parsePlacementQuizQuestions,
  parseAnswerKey,
  gradePlacementAndGeneratePlan,
  getPythonVenvStatus,
  humanizeSlug,
  type CatalogData,
} from './curriculumEngine.ts';
import {
  buildPlaygroundTree,
  flattenPlaygroundTree,
  getPlaygroundEnv,
  mutatePlaygroundFile,
  readPlaygroundFile,
  runPythonPlayground,
  stopActivePythonRun,
} from './playgroundRunner.ts';
import { fetchArxivNewPapers, getFoundationalPapers } from './papersService.ts';
import { ALL_PROBLEMS, getPublicQuestCatalog, gradeQuestSubmission } from './questsEngine.ts';

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.md': 'text/markdown; charset=utf-8',
  '.py': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp']);

export interface ModuleCheckpoint {
  status: 'in_progress' | 'completed';
  scrollPct: number;
  lastVisitedAt: string;
  title?: string;
  route?: string;
  quizAnswers?: Record<number, number>;
  quizSubmitted?: boolean;
}

export interface QuestProgressState {
  solvedIds: string[];
  xp: number;
  levelCode: Record<string, string>;
  openedChests: string[];
  bestTimes: Record<string, number>;
}

export interface ProgressState {
  schemaVersion: number;
  updatedAt: string;
  lastActiveModule: string;
  lastRoute?: string;
  completedModules: string[];
  moduleQuizzes: Record<string, { score: number; total: number; completedAt: string }>;
  notes: Record<string, string>;
  checkpoints: Record<string, ModuleCheckpoint>;
  quests: QuestProgressState;
}

export interface DirectoryChildEntry {
  name: string;
  title: string;
  path: string;
  entryType: 'directory' | 'file';
  ext?: string;
  childCount?: number;
  sizeBytes?: number;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req: IncomingMessage, maxBytes = 128 * 1024): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function safeStat(targetPath: string): Promise<fs.Stats | null> {
  try {
    return await fs.promises.stat(targetPath);
  } catch {
    return null;
  }
}

async function safeReadTextFile(targetPath: string): Promise<string | null> {
  const st = await safeStat(targetPath);
  if (!st || !st.isFile()) return null;
  return fs.promises.readFile(targetPath, 'utf8');
}

async function peekMarkdownHeading(filePath: string): Promise<string | null> {
  const st = await safeStat(filePath);
  if (!st || !st.isFile()) return null;
  const fh = await fs.promises.open(filePath, 'r');
  try {
    const buf = Buffer.alloc(1536);
    const { bytesRead } = await fh.read(buf, 0, 1536, 0);
    const head = buf.subarray(0, bytesRead).toString('utf8');
    const m = head.match(/^#\s+(.+)$/m);
    return m ? m[1].trim().replace(/`/g, '') : null;
  } finally {
    await fh.close();
  }
}

export function parseLearningFile(markdown: string) {
  const text = markdown.replace(/\r\n/g, '\n');
  const sections: Record<string, string[]> = { _intro: [] };
  let cur = '_intro';
  for (const line of text.split('\n')) {
    const m = line.match(/^##\s+(.+)$/);
    if (m) {
      cur = m[1].trim().toLowerCase();
      sections[cur] = [];
    } else {
      sections[cur].push(line);
    }
  }
  const placement: Record<string, string> = {};
  for (const l of sections['placement'] || []) {
    const m = l.match(/^-\s+([^:]+):\s*(.+)$/);
    if (m) placement[m[1].trim().toLowerCase()] = m[2].trim();
  }

  const parseTable = (lines: string[] = []) => {
    const tLines = lines.map((l) => l.trim()).filter((l) => l.startsWith('|'));
    if (tLines.length < 2) return [];
    const headers = tLines[0]
      .split('|')
      .slice(1, -1)
      .map((h) => h.trim().toLowerCase());
    const rows: Record<string, string>[] = [];
    for (let i = 2; i < tLines.length; i++) {
      const cells = tLines[i]
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim());
      if (!cells.length || cells.every((c) => !c)) continue;
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = cells[idx] ?? '';
      });
      rows.push(row);
    }
    return rows;
  };

  return {
    mission: (sections['mission'] || []).join('\n').trim(),
    placement,
    path: parseTable(sections['path']).map((r) => ({
      phase: Number.parseInt(r['phase'] || '0', 10),
      name: r['name'] || '',
      status: r['status'] || 'Do',
      estHours: r['est. hours'] || r['est hours'] || '--',
    })),
    progressLog: parseTable(sections['progress log']).map((r) => ({
      date: r['date'] || '',
      lesson: r['lesson'] || '',
      quiz: r['quiz'] || '',
      note: r['note'] || '',
    })),
    reviewQueue: (sections['review queue'] || []).map((l) => l.trim()).filter(Boolean),
    raw: markdown,
  };
}

function readProgressFile(progressPath: string): ProgressState {
  if (fs.existsSync(progressPath) && fs.statSync(progressPath).isFile()) {
    try {
      const parsed = JSON.parse(fs.readFileSync(progressPath, 'utf8'));
      return {
        schemaVersion: 2,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        lastActiveModule: parsed.lastActiveModule || 'phases/01-math-foundations/01-linear-algebra-intuition',
        lastRoute: typeof parsed.lastRoute === 'string' ? parsed.lastRoute : undefined,
        completedModules: Array.isArray(parsed.completedModules) ? parsed.completedModules : [],
        moduleQuizzes: parsed.moduleQuizzes && typeof parsed.moduleQuizzes === 'object' ? parsed.moduleQuizzes : {},
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        checkpoints: parsed.checkpoints && typeof parsed.checkpoints === 'object' ? parsed.checkpoints : {},
        quests:
          parsed.quests && typeof parsed.quests === 'object'
            ? {
                solvedIds: Array.isArray(parsed.quests.solvedIds) ? parsed.quests.solvedIds : [],
                xp: typeof parsed.quests.xp === 'number' ? parsed.quests.xp : 0,
                levelCode:
                  parsed.quests.levelCode && typeof parsed.quests.levelCode === 'object'
                    ? parsed.quests.levelCode
                    : {},
                openedChests: Array.isArray(parsed.quests.openedChests) ? parsed.quests.openedChests : [],
                bestTimes:
                  parsed.quests.bestTimes && typeof parsed.quests.bestTimes === 'object'
                    ? parsed.quests.bestTimes
                    : {},
              }
            : { solvedIds: [], xp: 0, levelCode: {}, openedChests: [], bestTimes: {} },
      };
    } catch {
      // fall through
    }
  }
  return {
    schemaVersion: 2,
    updatedAt: new Date().toISOString(),
    lastActiveModule: 'phases/01-math-foundations/01-linear-algebra-intuition',
    completedModules: [],
    moduleQuizzes: {},
    notes: {},
    checkpoints: {},
    quests: { solvedIds: [], xp: 0, levelCode: {}, openedChests: [], bestTimes: {} },
  };
}

function syncLearningLogAndPhases(
  learningPath: string,
  catalog: CatalogData,
  progress: ProgressState,
  logEntry?: { lesson: string; quiz: string; note: string }
) {
  if (!fs.existsSync(learningPath) || !fs.statSync(learningPath).isFile()) return;
  let content = fs.readFileSync(learningPath, 'utf8').replace(/\r\n/g, '\n');

  const completedSet = new Set(progress.completedModules);
  for (const phase of catalog.phases) {
    if (phase.number === 0 || phase.lessons.length === 0) continue;
    const allDone = phase.lessons.every((l) => completedSet.has(l.id));
    if (allDone) {
      const rowRegex = new RegExp(`^(\\|\\s*${phase.number}\\s*\\|[^|]+\\|\\s*)(Do|Review)(\\s*\\|)`, 'm');
      content = content.replace(rowRegex, `$1Done$3`);
    }
  }

  if (logEntry) {
    const today = new Date().toISOString().slice(0, 10);
    const clean = (s: string) => s.replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim();
    const newRow = `| ${today} | ${clean(logEntry.lesson)} | ${clean(logEntry.quiz)} | ${clean(logEntry.note)} |`;
    const tableHeader = '| Date | Lesson | Quiz | Note |\n|------|--------|------|------|';
    if (content.includes(tableHeader)) {
      content = content.replace(tableHeader, `${tableHeader}\n${newRow}`);
    }
  }

  fs.writeFileSync(learningPath, content, 'utf8');
}

interface NotebookCell {
  cell_type?: string;
  source?: string[] | string;
  outputs?: Array<{
    output_type?: string;
    text?: string[] | string;
    traceback?: string[];
    data?: Record<string, string[] | string>;
  }>;
}

function convertIpynbToMarkdown(rawJson: string): string {
  try {
    const nb = JSON.parse(rawJson);
    const cells: NotebookCell[] = Array.isArray(nb.cells) ? nb.cells : [];
    const blocks: string[] = [];

    for (const c of cells) {
      const src = Array.isArray(c.source) ? c.source.join('') : String(c.source || '');
      if (c.cell_type === 'code') {
        blocks.push(`\`\`\`python\n${src.replace(/\n$/, '')}\n\`\`\``);
        if (Array.isArray(c.outputs) && c.outputs.length > 0) {
          for (const out of c.outputs) {
            const plain = out.text
              ? Array.isArray(out.text)
                ? out.text.join('')
                : out.text
              : out.data?.['text/plain']
                ? Array.isArray(out.data['text/plain'])
                  ? out.data['text/plain'].join('')
                  : out.data['text/plain']
                : out.traceback
                  ? out.traceback.join('\n').replace(/\x1b\[[0-9;]*m/g, '')
                  : '';
            if (plain.trim()) {
              blocks.push(`\`\`\`text\n${plain.replace(/\n$/, '')}\n\`\`\``);
            }
            const png = out.data?.['image/png'];
            if (png) {
              const b64 = (Array.isArray(png) ? png.join('') : png).trim();
              blocks.push(`![Notebook output](data:image/png;base64,${b64})`);
            }
          }
        }
      } else {
        blocks.push(src);
      }
    }
    return blocks.join('\n\n');
  } catch {
    return rawJson;
  }
}

function listPlaygroundFiles(playgroundDir: string, currentDir = playgroundDir): Array<{
  path: string;
  name: string;
  ext: string;
  sizeBytes: number;
  updatedAt: string;
}> {
  if (!fs.existsSync(currentDir) || !fs.statSync(currentDir).isDirectory()) return [];
  const out: Array<{ path: string; name: string; ext: string; sizeBytes: number; updatedAt: string }> = [];
  for (const e of fs.readdirSync(currentDir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === '__pycache__') continue;
    const full = path.join(currentDir, e.name);
    if (e.isDirectory()) {
      out.push(...listPlaygroundFiles(playgroundDir, full));
    } else if (e.isFile()) {
      const st = fs.statSync(full);
      out.push({
        path: path.relative(playgroundDir, full).split(path.sep).join('/'),
        name: e.name,
        ext: path.extname(e.name).toLowerCase(),
        sizeBytes: st.size,
        updatedAt: st.mtime.toISOString(),
      });
    }
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

async function buildDirectoryPayload(
  baseDir: string,
  dirFullPath: string,
  source: 'curriculum' | 'lessons' | 'playground'
) {
  const relDir = path.relative(baseDir, dirFullPath).split(path.sep).join('/');
  const introCandidates = ['README.md', 'index.md', 'overview.md', 'GETTING_STARTED.md', 'front.md', 'docs/en.md'];
  let readmeContent: string | null = null;
  let readmePath: string | null = null;
  let extractedTitle: string | null = null;

  for (const cand of introCandidates) {
    const candFull = path.join(dirFullPath, cand);
    const txt = await safeReadTextFile(candFull);
    if (txt !== null) {
      readmeContent = txt;
      readmePath = path.relative(baseDir, candFull).split(path.sep).join('/');
      const h1 = txt.match(/^#\s+(.+)$/m);
      if (h1) extractedTitle = h1[1].trim().replace(/`/g, '');
      break;
    }
  }

  const rawEntries = await fs.promises.readdir(dirFullPath, { withFileTypes: true });
  const children: DirectoryChildEntry[] = [];

  for (const entry of rawEntries) {
    if (entry.name.startsWith('.') || entry.name === '__pycache__' || entry.name === 'node_modules') continue;
    const childFull = path.join(dirFullPath, entry.name);
    const childRel = path.relative(baseDir, childFull).split(path.sep).join('/');
    const childStat = await safeStat(childFull);
    if (!childStat) continue;

    if (childStat.isDirectory()) {
      const subEntries = (await fs.promises.readdir(childFull)).filter(
        (n) => !n.startsWith('.') && n !== '__pycache__'
      );
      const childDocTitle =
        (await peekMarkdownHeading(path.join(childFull, 'docs', 'en.md'))) ||
        (await peekMarkdownHeading(path.join(childFull, 'README.md'))) ||
        humanizeSlug(entry.name);
      children.push({
        name: entry.name,
        title: childDocTitle,
        path: childRel,
        entryType: 'directory',
        childCount: subEntries.length,
      });
    } else if (childStat.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      const mdHeading = ext === '.md' ? await peekMarkdownHeading(childFull) : null;
      children.push({
        name: entry.name,
        title: mdHeading || entry.name,
        path: childRel,
        entryType: 'file',
        ext,
        sizeBytes: childStat.size,
      });
    }
  }

  children.sort((a, b) => {
    if (a.entryType !== b.entryType) return a.entryType === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const fallbackTitle = relDir ? humanizeSlug(path.basename(dirFullPath)) : `${source} root`;

  return {
    type: 'directory' as const,
    kind: 'directory' as const,
    source,
    path: relDir,
    title: extractedTitle || fallbackTitle,
    readmePath,
    readmeContent,
    children,
  };
}

export function createApiMiddleware(workspaceRoot: string) {
  let cachedCatalog: CatalogData | null = null;
  let cachedVenv: ReturnType<typeof getPythonVenvStatus> | null = null;

  const currDir = path.join(workspaceRoot, 'curriculum');
  const siteDir = path.join(currDir, 'site');
  const lessonsDir = path.join(workspaceRoot, 'lessons');
  const playgroundDir = path.join(workspaceRoot, 'playground');
  const learningPath = path.join(workspaceRoot, 'LEARNING.md');
  const progressPath = path.join(workspaceRoot, 'progress.json');
  const placementPath = path.join(workspaceRoot, 'placement-result.json');
  const quizSkillPath = path.join(workspaceRoot, '.agents', 'skills', 'find-your-level', 'SKILL.md');
  const answerKeyPath = path.join(workspaceRoot, '.agents', 'skills', 'find-your-level', 'references', 'answer-key.md');

  const getCatalog = (force = false) => {
    if (!cachedCatalog || force) cachedCatalog = scanCurriculum(workspaceRoot);
    return cachedCatalog;
  };

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url || '/';
    const url = new URL(rawUrl, 'http://127.0.0.1');
    let pathname = url.pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return sendJson(res, 400, { error: 'Malformed URL encoding' });
    }

    try {
      // Static pass-throughs (always verify stat.isFile() first!)
      if (req.method === 'GET' && pathname.startsWith('/curriculum-site/')) {
        const rel = pathname.slice('/curriculum-site/'.length);
        const target = safeResolveUnder(siteDir, rel);
        const st = target ? await safeStat(target) : null;
        if (!target || !st || !st.isFile()) {
          res.writeHead(404);
          return res.end('Not found');
        }
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
        return fs.createReadStream(target).pipe(res);
      }

      if (req.method === 'GET' && pathname.startsWith('/curriculum-raw/')) {
        const rel = pathname.slice('/curriculum-raw/'.length);
        const target = safeResolveUnder(currDir, rel);
        const st = target ? await safeStat(target) : null;
        if (!target || !st || !st.isFile()) {
          res.writeHead(404);
          return res.end('Not found');
        }
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
        return fs.createReadStream(target).pipe(res);
      }

      if (req.method === 'GET' && pathname.startsWith('/lessons-raw/')) {
        const rel = pathname.slice('/lessons-raw/'.length);
        const target = safeResolveUnder(lessonsDir, rel);
        const st = target ? await safeStat(target) : null;
        if (!target || !st || !st.isFile()) {
          res.writeHead(404);
          return res.end('Not found');
        }
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
        return fs.createReadStream(target).pipe(res);
      }

      if (!pathname.startsWith('/api/')) {
        return next();
      }

      // GET /api/catalog
      if (req.method === 'GET' && pathname === '/api/catalog') {
        const force = url.searchParams.get('refresh') === '1';
        return sendJson(res, 200, getCatalog(force));
      }

      // GET /api/state
      if (req.method === 'GET' && pathname === '/api/state') {
        const learningTxt = await safeReadTextFile(learningPath);
        const learning = learningTxt !== null ? { exists: true, ...parseLearningFile(learningTxt) } : { exists: false };
        const progress = readProgressFile(progressPath);
        const placementTxt = await safeReadTextFile(placementPath);
        const placement = placementTxt !== null ? { exists: true, data: JSON.parse(placementTxt) } : { exists: false };
        if (!cachedVenv) cachedVenv = getPythonVenvStatus(workspaceRoot);
        return sendJson(res, 200, { learning, progress, placement, venv: cachedVenv });
      }

      // GET /api/doc — Bulletproof stat.isDirectory() vs stat.isFile() handling (zero EISDIR)
      if (req.method === 'GET' && pathname === '/api/doc') {
        const source = (url.searchParams.get('source') || 'curriculum') as 'curriculum' | 'lessons' | 'playground';
        let rawParam = url.searchParams.get('path') || '';
        try {
          rawParam = decodeURIComponent(rawParam);
        } catch {
          // already decoded by URLSearchParams
        }
        const reqPath = rawParam.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
        const baseDir = source === 'lessons' ? lessonsDir : source === 'playground' ? playgroundDir : currDir;
        const catalog = getCatalog();

        // 1. Check if reqPath matches a known Phase Lesson Module ID or its primary docPath
        if (source === 'curriculum' && reqPath) {
          const allLessons = catalog.phases.flatMap((p) =>
            p.lessons.map((l) => ({ ...l, phaseNumber: p.number, phaseName: p.name, phaseDir: p.dirName }))
          );
          const idx = allLessons.findIndex((l) => l.id === reqPath || (l.docPath && l.docPath === reqPath));
          if (idx !== -1) {
            const mod = allLessons[idx];
            const docTarget = mod.docPath ? safeResolveUnder(currDir, mod.docPath) : null;
            const docContent = docTarget ? await safeReadTextFile(docTarget) : null;

            if (docContent !== null) {
              const quizTarget = safeResolveUnder(currDir, `${mod.id}/quiz.json`);
              const quizRaw = quizTarget ? await safeReadTextFile(quizTarget) : null;
              let quiz = null;
              if (quizRaw) {
                try {
                  quiz = JSON.parse(quizRaw);
                } catch {
                  quiz = null;
                }
              }

              const codeContents: Array<{ path: string; name: string; content: string }> = [];
              for (const cf of mod.codeFiles) {
                const cfTarget = safeResolveUnder(currDir, cf);
                if (!cfTarget) continue;
                const cfTxt = await safeReadTextFile(cfTarget);
                if (cfTxt !== null) {
                  const relLabel = cf.startsWith(`${mod.id}/code/`) ? cf.slice(`${mod.id}/code/`.length) : path.basename(cf);
                  codeContents.push({
                    path: cf,
                    name: relLabel,
                    content: cfTxt,
                  });
                }
              }

              const prev = idx > 0 ? { id: allLessons[idx - 1].id, title: allLessons[idx - 1].title } : null;
              const nextMod =
                idx < allLessons.length - 1 ? { id: allLessons[idx + 1].id, title: allLessons[idx + 1].title } : null;

              return sendJson(res, 200, {
                type: 'file',
                kind: 'module',
                source,
                path: mod.docPath || mod.id,
                moduleId: mod.id,
                ext: '.md',
                content: docContent,
                moduleInfo: mod,
                quiz,
                codeFiles: codeContents,
                prevModule: prev,
                nextModule: nextMod,
              });
            }
          }
        }

        // 2. Resolve target safely inside baseDir (empty path = baseDir root directory)
        const target = reqPath === '' ? path.resolve(baseDir) : safeResolveUnder(baseDir, reqPath);
        if (!target) {
          return sendJson(res, 400, { error: 'Invalid document path.' });
        }

        const stat = await safeStat(target);
        if (!stat) {
          return sendJson(res, 404, { error: `Path not found: ${reqPath}` });
        }

        // 3. Directory response — NEVER call readFile on a directory!
        if (stat.isDirectory()) {
          // Special case: if it's a project stage folder like projects/x/stages/01-y with docs/en.md and no sub-lessons, still return structured directory with readmeContent + children so user sees both the full stage lesson AND all files inside it!
          const dirPayload = await buildDirectoryPayload(baseDir, target, source);
          return sendJson(res, 200, dirPayload);
        }

        // 4. File response
        if (stat.isFile()) {
          const ext = path.extname(target).toLowerCase();
          const normalizedRel = path.relative(baseDir, target).split(path.sep).join('/');

          if (IMAGE_EXTS.has(ext)) {
            const rawPrefix = source === 'lessons' ? '/lessons-raw/' : '/curriculum-raw/';
            return sendJson(res, 200, {
              type: 'file',
              kind: 'image',
              source,
              path: normalizedRel,
              ext,
              content: '',
              rawUrl: `${rawPrefix}${normalizedRel}`,
            });
          }

          const rawContent = await fs.promises.readFile(target, 'utf8');
          const content = ext === '.ipynb' ? convertIpynbToMarkdown(rawContent) : rawContent;

          return sendJson(res, 200, {
            type: 'file',
            kind: 'file',
            source,
            path: normalizedRel,
            ext: ext === '.ipynb' ? '.md' : ext || '.txt',
            content,
          });
        }

        return sendJson(res, 404, { error: 'Unsupported filesystem entry.' });
      }

      // GET /api/search?q=...&category=...
      if (req.method === 'GET' && pathname === '/api/search') {
        const q = (url.searchParams.get('q') || '').trim().toLowerCase();
        const category = (url.searchParams.get('category') || 'all').toLowerCase();
        if (!q) return sendJson(res, 200, { results: [] });

        const catalog = getCatalog();
        const results: Array<{
          id: string;
          title: string;
          category: string;
          subLabel: string;
          source: 'curriculum' | 'lessons';
          path: string;
          score: number;
        }> = [];

        if (category === 'all' || category === 'phases') {
          for (const p of catalog.phases) {
            for (const l of p.lessons) {
              const hay = `${l.title} ${l.slug} ${p.name} phase ${p.number}`.toLowerCase();
              if (hay.includes(q)) {
                results.push({
                  id: l.id,
                  title: l.title,
                  category: 'phases',
                  subLabel: `Phase ${p.number}: ${p.name} · Lesson ${l.number}`,
                  source: 'curriculum',
                  path: l.id,
                  score: l.title.toLowerCase().includes(q) ? 10 : 5,
                });
              }
            }
          }
        }

        const pools = [
          ...catalog.projects,
          ...catalog.practice,
          ...catalog.cheatsheets,
          ...catalog.manuals,
          ...catalog.certifications,
          ...catalog.interviews,
          ...catalog.glossary,
          ...catalog.localLessons,
        ];
        for (const item of pools) {
          if (category !== 'all' && item.category !== category) continue;
          const hay = `${item.title} ${item.summary || ''} ${item.docPath} ${item.subCategory || ''}`.toLowerCase();
          if (hay.includes(q)) {
            results.push({
              id: item.id,
              title: item.title,
              category: item.category,
              subLabel: `${item.category.toUpperCase()} · ${item.subCategory || item.docPath}`,
              source: item.source,
              path: item.docPath,
              score: item.title.toLowerCase().includes(q) ? 9 : 4,
            });
          }
        }

        results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
        return sendJson(res, 200, { results: results.slice(0, 60) });
      }

      // POST /api/progress/toggle
      if (req.method === 'POST' && pathname === '/api/progress/toggle') {
        const body = await readJsonBody(req);
        const moduleId = String(body.moduleId || '').trim();
        const title = String(body.title || moduleId).trim();
        if (!moduleId) return sendJson(res, 400, { error: 'moduleId required' });

        const progress = readProgressFile(progressPath);
        const set = new Set(progress.completedModules);
        const targetCompleted = typeof body.completed === 'boolean' ? body.completed : !set.has(moduleId);
        if (targetCompleted) set.add(moduleId);
        else set.delete(moduleId);

        progress.completedModules = Array.from(set);
        progress.lastActiveModule = moduleId;
        const prevCp = progress.checkpoints[moduleId];
        progress.checkpoints[moduleId] = {
          ...(prevCp || { scrollPct: 100 }),
          status: targetCompleted ? 'completed' : 'in_progress',
          scrollPct: targetCompleted ? 100 : (prevCp?.scrollPct ?? 0),
          title,
          lastVisitedAt: new Date().toISOString(),
        };
        progress.updatedAt = new Date().toISOString();
        fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2) + '\n', 'utf8');

        if (targetCompleted) {
          const qScore = progress.moduleQuizzes[moduleId];
          syncLearningLogAndPhases(learningPath, getCatalog(), progress, {
            lesson: `${title} (${moduleId})`,
            quiz: qScore ? `${qScore.score}/${qScore.total}` : '--',
            note: 'Completed in Study Studio',
          });
        }
        return sendJson(res, 200, { ok: true, completed: targetCompleted, progress });
      }

      // POST /api/progress/active
      if (req.method === 'POST' && pathname === '/api/progress/active') {
        const body = await readJsonBody(req);
        const moduleId = String(body.moduleId || '').trim();
        if (!moduleId) return sendJson(res, 400, { error: 'moduleId required' });
        const progress = readProgressFile(progressPath);
        progress.lastActiveModule = moduleId;
        if (typeof body.route === 'string' && body.route.startsWith('/')) {
          progress.lastRoute = body.route;
        }
        progress.updatedAt = new Date().toISOString();
        fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2) + '\n', 'utf8');
        return sendJson(res, 200, { ok: true, progress });
      }

      // POST /api/progress/checkpoint — Persist reading scroll, quiz draft/state, and visit timestamp locally
      if (req.method === 'POST' && pathname === '/api/progress/checkpoint') {
        const body = await readJsonBody(req);
        const moduleId = String(body.moduleId || '').trim();
        if (!moduleId) return sendJson(res, 400, { error: 'moduleId required' });

        const progress = readProgressFile(progressPath);
        const existing = progress.checkpoints[moduleId];
        const isDone = progress.completedModules.includes(moduleId);

        const nextScroll =
          typeof body.scrollPct === 'number' && Number.isFinite(body.scrollPct)
            ? Math.max(0, Math.min(100, Math.round(body.scrollPct)))
            : (existing?.scrollPct ?? 0);

        const nextStatus =
          body.status === 'completed' || isDone ? 'completed' : 'in_progress';

        const nextCp: ModuleCheckpoint = {
          status: nextStatus,
          scrollPct: Math.max(nextScroll, existing?.scrollPct ?? 0) >= 95 ? 100 : nextScroll,
          lastVisitedAt: new Date().toISOString(),
          title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : existing?.title,
          route: typeof body.route === 'string' && body.route.startsWith('/') ? body.route : existing?.route,
          quizAnswers:
            body.quizAnswers && typeof body.quizAnswers === 'object'
              ? (body.quizAnswers as Record<number, number>)
              : existing?.quizAnswers,
          quizSubmitted:
            typeof body.quizSubmitted === 'boolean' ? body.quizSubmitted : existing?.quizSubmitted,
        };

        progress.checkpoints[moduleId] = nextCp;
        if (moduleId.startsWith('phases/')) {
          progress.lastActiveModule = moduleId;
        }
        if (nextCp.route) {
          progress.lastRoute = nextCp.route;
        }
        progress.updatedAt = nextCp.lastVisitedAt;
        fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2) + '\n', 'utf8');
        return sendJson(res, 200, { ok: true, checkpoint: nextCp, progress });
      }

      // POST /api/progress/note
      if (req.method === 'POST' && pathname === '/api/progress/note') {
        const body = await readJsonBody(req);
        const moduleId = String(body.moduleId || '').trim();
        const note = String(body.note ?? '');
        if (!moduleId) return sendJson(res, 400, { error: 'moduleId required' });
        const progress = readProgressFile(progressPath);
        if (note.trim()) progress.notes[moduleId] = note;
        else delete progress.notes[moduleId];
        progress.updatedAt = new Date().toISOString();
        fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2) + '\n', 'utf8');
        return sendJson(res, 200, { ok: true, progress });
      }

      // POST /api/progress/module-quiz
      if (req.method === 'POST' && pathname === '/api/progress/module-quiz') {
        const body = await readJsonBody(req);
        const moduleId = String(body.moduleId || '').trim();
        const title = String(body.title || moduleId).trim();
        const score = Number(body.score || 0);
        const total = Number(body.total || 0);
        if (!moduleId || total <= 0) return sendJson(res, 400, { error: 'Valid moduleId and total required' });
        const progress = readProgressFile(progressPath);
        progress.moduleQuizzes[moduleId] = { score, total, completedAt: new Date().toISOString() };
        progress.updatedAt = new Date().toISOString();
        fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2) + '\n', 'utf8');
        syncLearningLogAndPhases(learningPath, getCatalog(), progress, {
          lesson: `${title} (${moduleId})`,
          quiz: `${score}/${total}`,
          note: 'Module quiz submitted',
        });
        return sendJson(res, 200, { ok: true, progress });
      }

      // GET /api/placement/questions
      if (req.method === 'GET' && pathname === '/api/placement/questions') {
        const skillTxt = await safeReadTextFile(quizSkillPath);
        if (skillTxt === null) {
          return sendJson(res, 404, { error: 'find-your-level/SKILL.md not found' });
        }
        const rounds = parsePlacementQuizQuestions(skillTxt);
        return sendJson(res, 200, { rounds });
      }

      // POST /api/placement/submit
      if (req.method === 'POST' && pathname === '/api/placement/submit') {
        const body = await readJsonBody(req);
        const rawAnswers = (body.answers && typeof body.answers === 'object' ? body.answers : {}) as Record<string, string>;
        const validSet = new Set(['A', 'B', 'C', 'D']);
        const answers: Record<string, string> = {};
        for (let i = 1; i <= 10; i++) {
          const k = `Q${i}`;
          const v = String(rawAnswers[k] || '').trim().toUpperCase();
          if (!validSet.has(v)) return sendJson(res, 400, { error: `Jawaban ${k} harus dipilih (A, B, C, atau D).` });
          answers[k] = v;
        }
        const interview = (body.interview && typeof body.interview === 'object' ? body.interview : {}) as {
          why?: string;
          hoursPerWeek?: string;
          buildGoal?: string;
        };
        const akTxt = await safeReadTextFile(answerKeyPath);
        const answerKey = akTxt !== null ? parseAnswerKey(akTxt) : {};
        const catalog = getCatalog();
        const graded = gradePlacementAndGeneratePlan(answers, interview, answerKey, catalog.phases);

        fs.writeFileSync(placementPath, JSON.stringify(graded.placementData, null, 2) + '\n', 'utf8');
        fs.writeFileSync(learningPath, graded.learningMd, 'utf8');

        const progress = readProgressFile(progressPath);
        progress.lastActiveModule = graded.firstModuleId;
        progress.updatedAt = new Date().toISOString();
        fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2) + '\n', 'utf8');

        return sendJson(res, 200, {
          ok: true,
          placement: graded.placementData,
          learning: parseLearningFile(graded.learningMd),
          progress,
        });
      }

      // GET /api/playground (legacy + combined summary)
      if (req.method === 'GET' && pathname === '/api/playground') {
        if (!cachedVenv || url.searchParams.get('refresh') === '1') {
          cachedVenv = getPythonVenvStatus(workspaceRoot);
        }
        const tree = buildPlaygroundTree(playgroundDir);
        return sendJson(res, 200, {
          tree,
          files: flattenPlaygroundTree(tree),
          venv: cachedVenv,
        });
      }

      // GET /api/playground/files
      if (req.method === 'GET' && pathname === '/api/playground/files') {
        const tree = buildPlaygroundTree(playgroundDir);
        return sendJson(res, 200, {
          tree,
          files: flattenPlaygroundTree(tree),
        });
      }

      // GET /api/playground/env
      if (req.method === 'GET' && pathname === '/api/playground/env') {
        const env = getPlaygroundEnv(workspaceRoot);
        return sendJson(res, 200, env);
      }

      // GET /api/playground/file?path=...
      if (req.method === 'GET' && pathname === '/api/playground/file') {
        const rel = url.searchParams.get('path') || '';
        const result = readPlaygroundFile(playgroundDir, rel);
        if ('error' in result) return sendJson(res, result.status, { error: result.error });
        return sendJson(res, 200, result.data);
      }

      // POST /api/playground/file (save, create-file, create-folder, delete)
      if (req.method === 'POST' && pathname === '/api/playground/file') {
        const body = await readJsonBody(req, 1024 * 1024);
        const result = mutatePlaygroundFile(playgroundDir, {
          action: typeof body.action === 'string' ? body.action : 'save',
          path: typeof body.path === 'string' ? body.path : '',
          content: typeof body.content === 'string' ? body.content : undefined,
        });
        if ('error' in result) return sendJson(res, result.status, { error: result.error });
        const tree = buildPlaygroundTree(playgroundDir);
        return sendJson(res, 200, {
          ok: true,
          path: result.path,
          tree,
          files: flattenPlaygroundTree(tree),
        });
      }

      // POST /api/playground/run
      if (req.method === 'POST' && pathname === '/api/playground/run') {
        const body = await readJsonBody(req, 1024 * 1024);
        const result = await runPythonPlayground(workspaceRoot, playgroundDir, {
          path: typeof body.path === 'string' ? body.path : undefined,
          code: typeof body.code === 'string' ? body.code : undefined,
          stdin: typeof body.stdin === 'string' ? body.stdin : undefined,
          timeoutMs: typeof body.timeoutMs === 'number' ? body.timeoutMs : undefined,
        });
        return sendJson(res, 200, result);
      }

      // POST /api/playground/stop
      if (req.method === 'POST' && pathname === '/api/playground/stop') {
        const result = stopActivePythonRun();
        return sendJson(res, 200, { ok: true, ...result });
      }

      // GET /api/quests — LeetCode Quest-style worlds, 16 AI levels, and learner XP/unlock state
      if (req.method === 'GET' && pathname === '/api/quests') {
        const progress = readProgressFile(progressPath);
        return sendJson(res, 200, {
          ...getPublicQuestCatalog(),
          progress: progress.quests,
        });
      }

      // POST /api/quests/save-code — Persist learner draft code for a quest level
      if (req.method === 'POST' && pathname === '/api/quests/save-code') {
        const body = await readJsonBody(req, 512 * 1024);
        const levelId = String(body.levelId || '').trim();
        const code = String(body.code ?? '');
        if (!levelId) return sendJson(res, 400, { error: 'levelId required' });
        const progress = readProgressFile(progressPath);
        progress.quests.levelCode[levelId] = code;
        progress.updatedAt = new Date().toISOString();
        fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2) + '\n', 'utf8');
        return sendJson(res, 200, { ok: true, progress: progress.quests });
      }

      // POST /api/quests/open-chest — Unlock a world bonus treasure chest (+50 XP once)
      if (req.method === 'POST' && pathname === '/api/quests/open-chest') {
        const body = await readJsonBody(req);
        const chestId = String(body.chestId || '').trim();
        if (!chestId) return sendJson(res, 400, { error: 'chestId required' });
        const progress = readProgressFile(progressPath);
        let newlyOpened = false;
        if (!progress.quests.openedChests.includes(chestId)) {
          progress.quests.openedChests.push(chestId);
          progress.quests.xp += 50;
          newlyOpened = true;
          progress.updatedAt = new Date().toISOString();
          fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2) + '\n', 'utf8');
        }
        return sendJson(res, 200, {
          ok: true,
          newlyOpened,
          xpAwarded: newlyOpened ? 50 : 0,
          progress: progress.quests,
        });
      }

      // POST /api/quests/grade — Execute learner Python code against sample or full hidden test suite
      if (req.method === 'POST' && pathname === '/api/quests/grade') {
        const body = await readJsonBody(req, 512 * 1024);
        const levelId = String(body.levelId || '').trim();
        const code = String(body.code ?? '');
        const mode = body.mode === 'submit' ? 'submit' : 'sample';
        const rawElapsed = typeof body.elapsedSec === 'number' && Number.isFinite(body.elapsedSec)
          ? Math.max(0, Math.round(body.elapsedSec))
          : undefined;
        if (!levelId) return sendJson(res, 400, { error: 'levelId required' });

        const progress = readProgressFile(progressPath);
        progress.quests.levelCode[levelId] = code;

        const grade = await gradeQuestSubmission(workspaceRoot, levelId, code, mode);
        let newlyCleared = false;
        let xpAwarded = 0;
        let isNewBest = false;
        let bestTimeSec = progress.quests.bestTimes[levelId];

        if (mode === 'submit' && grade.allPassed) {
          const lv = ALL_PROBLEMS.find((l) => l.id === levelId);
          if (lv && !progress.quests.solvedIds.includes(levelId)) {
            progress.quests.solvedIds.push(levelId);
            progress.quests.xp += lv.xp;
            newlyCleared = true;
            xpAwarded = lv.xp;
          }
          if (typeof rawElapsed === 'number') {
            if (bestTimeSec === undefined || rawElapsed < bestTimeSec) {
              bestTimeSec = rawElapsed;
              progress.quests.bestTimes[levelId] = rawElapsed;
              isNewBest = true;
            }
          }
        }

        progress.updatedAt = new Date().toISOString();
        fs.writeFileSync(progressPath, JSON.stringify(progress, null, 2) + '\n', 'utf8');

        return sendJson(res, 200, {
          ...grade,
          newlyCleared,
          xpAwarded,
          solveTimeSec: rawElapsed,
          bestTimeSec,
          isNewBest,
          progress: progress.quests,
        });
      }

      // GET /api/papers/foundational?phase=7
      if (req.method === 'GET' && pathname === '/api/papers/foundational') {
        const phaseParam = url.searchParams.get('phase');
        const phaseNum = phaseParam !== null && phaseParam !== '' ? Number.parseInt(phaseParam, 10) : undefined;
        return sendJson(res, 200, {
          papers: getFoundationalPapers(phaseNum),
        });
      }

      // GET /api/papers/arxiv?category=cs.AI&phase=14&refresh=0
      if (req.method === 'GET' && pathname === '/api/papers/arxiv') {
        const category = url.searchParams.get('category') || 'cs.AI';
        const refresh = url.searchParams.get('refresh') === '1';
        const phaseParam = url.searchParams.get('phase');
        const phaseNum = phaseParam !== null && phaseParam !== '' ? Number.parseInt(phaseParam, 10) : undefined;
        const feed = await fetchArxivNewPapers(workspaceRoot, category, refresh);
        const papers =
          typeof phaseNum === 'number' && !Number.isNaN(phaseNum)
            ? feed.papers.filter((p) => p.matchedPhases.includes(phaseNum))
            : feed.papers;
        return sendJson(res, 200, { ...feed, papers });
      }

      // POST /api/playground/scaffold
      if (req.method === 'POST' && pathname === '/api/playground/scaffold') {
        const body = await readJsonBody(req);
        const moduleId = String(body.moduleId || '').trim();
        const title = String(body.title || moduleId).trim();
        if (!moduleId) return sendJson(res, 400, { error: 'moduleId required' });

        const cleanSub = moduleId.replace(/^phases\//, '').replace(/[^a-zA-Z0-9/_-]/g, '-');
        const targetDir = safeResolveUnder(playgroundDir, cleanSub);
        if (!targetDir) return sendJson(res, 400, { error: 'Invalid module path' });

        fs.mkdirSync(targetDir, { recursive: true });
        const readmeFile = path.join(targetDir, 'README.md');
        const pyFile = path.join(targetDir, 'exercise.py');

        if (!fs.existsSync(readmeFile)) {
          fs.writeFileSync(
            readmeFile,
            `# Latihan: ${title}\n\n- **Sumber Modul:** \`curriculum/${moduleId}\`\n- **Mode Mentor:** Tulis implementasi dari nol di \`exercise.py\`, jalankan dengan Python lokal, lalu diskusikan hasil atau kendalamu di chat Antigravity.\n`,
            'utf8'
          );
        }
        if (!fs.existsSync(pyFile)) {
          fs.writeFileSync(
            pyFile,
            `"""\nLatihan Mandiri: ${title}\nModul: ${moduleId}\n\nJalankan dari root folder:\n  .\\.venv\\Scripts\\python.exe playground/${cleanSub}/exercise.py\n"""\n\n\ndef main() -> None:\n    # Tulis eksperimen dan implementasi kamu di sini\n    print("Playground siap untuk: ${title.replace(/"/g, "'")}")\n\n\nif __name__ == "__main__":\n    main()\n`,
            'utf8'
          );
        }

        const relCreated = `playground/${cleanSub}`;
        return sendJson(res, 200, {
          ok: true,
          folder: relCreated,
          exerciseFile: `${cleanSub}/exercise.py`,
          runCommand: `.\\.venv\\Scripts\\python.exe "${relCreated}/exercise.py"`,
          files: listPlaygroundFiles(playgroundDir),
        });
      }

      return sendJson(res, 404, { error: `Unknown API route: ${pathname}` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      const status = message === 'PAYLOAD_TOO_LARGE' ? 413 : message === 'INVALID_JSON' ? 400 : 500;
      return sendJson(res, status, { error: message });
    }
  };
}

export function curriculumApiPlugin(workspaceRoot = process.cwd()): Plugin {
  const middleware = createApiMiddleware(workspaceRoot);
  return {
    name: 'ai-engineering-curriculum-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void middleware(req, res, next);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void middleware(req, res, next);
      });
    },
  };
}
