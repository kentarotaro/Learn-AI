import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export interface LessonItem {
  id: string; // e.g. "phases/01-math-foundations/01-linear-algebra-intuition"
  number: string; // "01"
  slug: string;
  title: string;
  docPath: string; // relative to curriculum/
  hasQuiz: boolean;
  codeFiles: string[];
  estTime: string;
  lessonType: string;
  languages: string;
}

export interface PhaseItem {
  number: number;
  dirName: string;
  name: string;
  estHours: number;
  lessons: LessonItem[];
}

export interface ResourceItem {
  id: string;
  category: 'projects' | 'practice' | 'cheatsheets' | 'manuals' | 'certifications' | 'interviews' | 'glossary' | 'lessons';
  subCategory?: string;
  title: string;
  summary?: string;
  docPath: string;
  source: 'curriculum' | 'lessons';
  extraFiles?: string[];
}

export interface CatalogData {
  totalPhases: number;
  totalModules: number;
  totalCurriculumHours: number;
  phases: PhaseItem[];
  projects: ResourceItem[];
  practice: ResourceItem[];
  cheatsheets: ResourceItem[];
  manuals: ResourceItem[];
  certifications: ResourceItem[];
  interviews: ResourceItem[];
  glossary: ResourceItem[];
  localLessons: ResourceItem[];
  figureProviders: Record<string, string[]>;
  figureScriptOrder: string[];
}

export function safeResolveUnder(baseDir: string, relPath: string): string | null {
  if (typeof relPath !== 'string' || !relPath || relPath.includes('\0')) return null;
  const normalizedBase = path.resolve(baseDir);
  const cleaned = relPath.replace(/^[/\\]+/, '');
  const resolved = path.resolve(normalizedBase, cleaned);
  const rel = path.relative(normalizedBase, resolved);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return resolved;
}

function extractMarkdownTitleAndSummary(filePath: string, fallback: string): { title: string; summary: string } {
  try {
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return { title: fallback, summary: '' };
    }
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(2048);
    const bytes = fs.readSync(fd, buf, 0, 2048, 0);
    fs.closeSync(fd);
    const head = buf.subarray(0, bytes).toString('utf8').replace(/\r\n/g, '\n');
    const h1 = head.match(/^#\s+(.+)$/m);
    const title = h1 ? h1[1].trim().replace(/`/g, '') : fallback;
    const lines = head.split('\n').map((l) => l.trim());
    let summary = '';
    for (const line of lines) {
      if (!line || line.startsWith('#') || line.startsWith('<!--') || line.startsWith('|') || line.startsWith('---')) continue;
      summary = line.replace(/^>\s*/, '').replace(/\*\*/g, '').slice(0, 180);
      if (summary.length > 15) break;
    }
    return { title, summary };
  } catch {
    return { title: fallback, summary: '' };
  }
}

function extractLessonMeta(docFullPath: string, fallbackTitle: string) {
  try {
    if (!fs.existsSync(docFullPath) || !fs.statSync(docFullPath).isFile()) {
      return { title: fallbackTitle, lessonType: 'Learn', languages: 'Python', estTime: '~60 min' };
    }
    const fd = fs.openSync(docFullPath, 'r');
    const buf = Buffer.alloc(2048);
    const bytes = fs.readSync(fd, buf, 0, 2048, 0);
    fs.closeSync(fd);
    const head = buf.subarray(0, bytes).toString('utf8').replace(/\r\n/g, '\n');
    const h1 = head.match(/^#\s+(.+)$/m);
    const typeMatch = head.match(/\*\*Type:\*\*\s*(.+)$/m);
    const langMatch = head.match(/\*\*Languages?:\*\*\s*(.+)$/m);
    const timeMatch = head.match(/\*\*Time:\*\*\s*(.+)$/m);
    return {
      title: h1 ? h1[1].trim() : fallbackTitle,
      lessonType: typeMatch ? typeMatch[1].trim() : 'Learn',
      languages: langMatch ? langMatch[1].trim() : 'Python',
      estTime: timeMatch ? timeMatch[1].trim() : '~60 min',
    };
  } catch {
    return { title: fallbackTitle, lessonType: 'Learn', languages: 'Python', estTime: '~60 min' };
  }
}

function collectCodeFilesRecursive(dirFull: string, relPrefix: string): string[] {
  if (!fs.existsSync(dirFull) || !fs.statSync(dirFull).isDirectory()) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirFull, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.') || entry.name === '__pycache__' || entry.name === 'node_modules') continue;
    const full = path.join(dirFull, entry.name);
    const rel = `${relPrefix}/${entry.name}`;
    if (entry.isDirectory()) {
      results.push(...collectCodeFilesRecursive(full, rel));
    } else if (entry.isFile()) {
      try {
        const st = fs.statSync(full);
        if (st.size <= 256 * 1024 && !/\.(pyc|pyo|so|dll|exe|bin|png|jpg|jpeg|webp|gif|pdf)$/i.test(entry.name)) {
          results.push(rel);
        }
      } catch {
        // skip unreadable file
      }
    }
  }
  return results;
}

export function humanizeSlug(slug: string): string {
  return slug
    .replace(/^\d+-/, '')
    .split('-')
    .map((w) => (w.length <= 3 && /^(ai|ml|nlp|llm|rag|mcp|rl|cv|dl|api|gpu|cpu|sql|csv)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

export function parseRoadmapPhases(roadmapMd: string): Map<number, { name: string; estHours: number }> {
  const map = new Map<number, { name: string; estHours: number }>();
  const lines = roadmapMd.replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    const m = line.match(/^##\s+Phase\s+(\d+):\s+(.+?)\s+—.*?\(~(\d+)\s*hours?\)/i);
    if (m) {
      map.set(Number(m[1]), { name: m[2].trim(), estHours: Number(m[3]) });
    }
  }
  return map;
}

function buildFigureRegistry(siteDir: string): { providers: Record<string, string[]>; order: string[] } {
  const providers: Record<string, string[]> = {};
  const order: string[] = [];
  if (!fs.existsSync(siteDir)) return { providers, order };

  const files = fs
    .readdirSync(siteDir)
    .filter((f) => /^figures(-[a-z0-9-]+)?\.js$/i.test(f))
    .sort((a, b) => (a === 'figures.js' ? -1 : b === 'figures.js' ? 1 : a.localeCompare(b)));

  for (const file of files) {
    const urlPath = `/curriculum-site/${file}`;
    order.push(urlPath);
    const content = fs.readFileSync(path.join(siteDir, file), 'utf8');
    const blockRegex = /(?:LF\.)?register\(\s*\{([\s\S]*?)\}\s*\)/g;
    let blockMatch: RegExpExecArray | null;
    while ((blockMatch = blockRegex.exec(content)) !== null) {
      const inner = blockMatch[1];
      const keyRegex = /['"]([a-z0-9][a-z0-9_-]*)['"]\s*:/gi;
      let keyMatch: RegExpExecArray | null;
      while ((keyMatch = keyRegex.exec(inner)) !== null) {
        const figName = keyMatch[1];
        if (!providers[figName]) providers[figName] = [];
        if (!providers[figName].includes(urlPath)) providers[figName].push(urlPath);
      }
    }
  }
  return { providers, order };
}

function collectMarkdownFilesRecursive(rootDir: string, currentDir: string, category: ResourceItem['category'], subPrefix = ''): ResourceItem[] {
  if (!fs.existsSync(currentDir)) return [];
  const items: ResourceItem[] = [];
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name.startsWith('_') || entry.name === 'AUTHORING.md') continue;
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      const nextSub = subPrefix ? `${subPrefix}/${entry.name}` : entry.name;
      items.push(...collectMarkdownFilesRecursive(rootDir, full, category, nextSub));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      const rel = path.relative(rootDir, full).split(path.sep).join('/');
      const fallback = humanizeSlug(entry.name.replace(/\.md$/, ''));
      const { title, summary } = extractMarkdownTitleAndSummary(full, fallback);
      items.push({
        id: rel,
        category,
        subCategory: subPrefix || 'general',
        title: entry.name === 'README.md' && subPrefix ? `${humanizeSlug(subPrefix.split('/').pop()!)} — Overview` : title,
        summary,
        docPath: rel,
        source: 'curriculum',
      });
    }
  }
  return items;
}

export function scanCurriculum(workspaceRoot: string): CatalogData {
  const currRoot = path.join(workspaceRoot, 'curriculum');
  const roadmapPath = path.join(currRoot, 'ROADMAP.md');
  const roadmapMap = fs.existsSync(roadmapPath)
    ? parseRoadmapPhases(fs.readFileSync(roadmapPath, 'utf8'))
    : new Map<number, { name: string; estHours: number }>();

  const phasesDir = path.join(currRoot, 'phases');
  const phases: PhaseItem[] = [];
  let totalModules = 0;
  let totalCurriculumHours = 0;

  if (fs.existsSync(phasesDir)) {
    const phaseFolders = fs
      .readdirSync(phasesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && /^\d+/.test(d.name))
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const pf of phaseFolders) {
      const phaseNum = Number.parseInt(pf.name.split('-')[0], 10);
      const rmInfo = roadmapMap.get(phaseNum);
      const phaseFull = path.join(phasesDir, pf.name);
      const lessonFolders = fs
        .readdirSync(phaseFull, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
        .sort((a, b) => a.name.localeCompare(b.name));

      const lessons: LessonItem[] = [];
      for (const lf of lessonFolders) {
        const lessonFull = path.join(phaseFull, lf.name);
        const enDoc = path.join(lessonFull, 'docs', 'en.md');
        const readmeDoc = path.join(lessonFull, 'README.md');
        const actualDoc = fs.existsSync(enDoc) ? enDoc : fs.existsSync(readmeDoc) ? readmeDoc : '';
        const relLessonDir = `phases/${pf.name}/${lf.name}`;
        const relDocPath = actualDoc ? path.relative(currRoot, actualDoc).split(path.sep).join('/') : '';
        const numMatch = lf.name.match(/^(\d+)/);
        const meta = actualDoc
          ? extractLessonMeta(actualDoc, humanizeSlug(lf.name))
          : { title: humanizeSlug(lf.name), lessonType: 'Learn', languages: 'Python', estTime: '~60 min' };

        const codeDir = path.join(lessonFull, 'code');
        const codeFiles = collectCodeFilesRecursive(codeDir, `${relLessonDir}/code`);

        lessons.push({
          id: relLessonDir,
          number: numMatch ? numMatch[1] : String(lessons.length + 1).padStart(2, '0'),
          slug: lf.name,
          title: meta.title,
          docPath: relDocPath,
          hasQuiz: fs.existsSync(path.join(lessonFull, 'quiz.json')),
          codeFiles,
          estTime: meta.estTime,
          lessonType: meta.lessonType,
          languages: meta.languages,
        });
      }

      const estHours = rmInfo?.estHours ?? Math.max(1, lessons.length);
      totalModules += lessons.length;
      totalCurriculumHours += estHours;

      phases.push({
        number: phaseNum,
        dirName: pf.name,
        name: rmInfo?.name ?? humanizeSlug(pf.name),
        estHours,
        lessons,
      });
    }
  }

  // Projects
  const projects: ResourceItem[] = [];
  const projectsDir = path.join(currRoot, 'projects');
  if (fs.existsSync(projectsDir)) {
    for (const d of fs.readdirSync(projectsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!d.isDirectory() || d.name.startsWith('.')) continue;
      const full = path.join(projectsDir, d.name);
      const readme = path.join(full, 'README.md');
      if (!fs.existsSync(readme)) continue;
      const { title, summary } = extractMarkdownTitleAndSummary(readme, humanizeSlug(d.name));
      const stagesDir = path.join(full, 'stages');
      const extraFiles: string[] = [];
      if (fs.existsSync(stagesDir) && fs.statSync(stagesDir).isDirectory()) {
        for (const st of fs.readdirSync(stagesDir).sort()) {
          const stDocsEn = path.join(stagesDir, st, 'docs', 'en.md');
          const stReadme = path.join(stagesDir, st, 'README.md');
          if (fs.existsSync(stDocsEn) && fs.statSync(stDocsEn).isFile()) {
            extraFiles.push(`projects/${d.name}/stages/${st}/docs/en.md`);
          } else if (fs.existsSync(stReadme) && fs.statSync(stReadme).isFile()) {
            extraFiles.push(`projects/${d.name}/stages/${st}/README.md`);
          }
        }
      }
      projects.push({
        id: `projects/${d.name}`,
        category: 'projects',
        subCategory: extraFiles.length ? `${extraFiles.length} stages` : 'project',
        title,
        summary,
        docPath: `projects/${d.name}/README.md`,
        source: 'curriculum',
        extraFiles,
      });
    }
  }

  // Practice Labs
  const practice: ResourceItem[] = [];
  const practiceDir = path.join(currRoot, 'practice');
  if (fs.existsSync(practiceDir)) {
    for (const d of fs.readdirSync(practiceDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!d.isDirectory() || d.name.startsWith('.')) continue;
      const full = path.join(practiceDir, d.name);
      const readme = path.join(full, 'README.md');
      const docTarget = fs.existsSync(readme)
        ? readme
        : fs
            .readdirSync(full)
            .filter((f) => f.endsWith('.md'))
            .map((f) => path.join(full, f))[0];
      if (!docTarget) continue;
      const { title, summary } = extractMarkdownTitleAndSummary(docTarget, humanizeSlug(d.name));
      const extraFiles = fs
        .readdirSync(full)
        .filter((f) => !f.startsWith('.') && (f.endsWith('.py') || f.endsWith('.ts') || f.endsWith('.js')))
        .map((f) => `practice/${d.name}/${f}`);
      practice.push({
        id: `practice/${d.name}`,
        category: 'practice',
        subCategory: 'coding lab',
        title,
        summary,
        docPath: path.relative(currRoot, docTarget).split(path.sep).join('/'),
        source: 'curriculum',
        extraFiles,
      });
    }
  }

  // Cheatsheets
  const cheatsheets: ResourceItem[] = [];
  const csDir = path.join(currRoot, 'cheatsheets');
  if (fs.existsSync(csDir)) {
    for (const f of fs.readdirSync(csDir).sort()) {
      if (!f.endsWith('.md') || f === 'AUTHORING.md' || f === 'README.md') continue;
      const full = path.join(csDir, f);
      const { title, summary } = extractMarkdownTitleAndSummary(full, humanizeSlug(f.replace(/\.md$/, '')));
      cheatsheets.push({
        id: `cheatsheets/${f}`,
        category: 'cheatsheets',
        subCategory: 'cheat sheet',
        title,
        summary,
        docPath: `cheatsheets/${f}`,
        source: 'curriculum',
      });
    }
  }

  // Manuals
  const manuals: ResourceItem[] = [];
  const manualsDir = path.join(currRoot, 'manuals');
  if (fs.existsSync(manualsDir)) {
    for (const d of fs.readdirSync(manualsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!d.isDirectory() || d.name.startsWith('.') || d.name.startsWith('_')) continue;
      const full = path.join(manualsDir, d.name);
      const readme = fs.existsSync(path.join(full, 'README.md')) ? path.join(full, 'README.md') : path.join(full, 'front.md');
      if (!fs.existsSync(readme)) continue;
      const { title, summary } = extractMarkdownTitleAndSummary(readme, humanizeSlug(d.name));
      const secDir = path.join(full, 'sections');
      const extraFiles = fs.existsSync(secDir)
        ? fs
            .readdirSync(secDir)
            .filter((f) => f.endsWith('.md'))
            .sort()
            .map((f) => `manuals/${d.name}/sections/${f}`)
        : [];
      manuals.push({
        id: `manuals/${d.name}`,
        category: 'manuals',
        subCategory: `${extraFiles.length} sections`,
        title,
        summary,
        docPath: path.relative(currRoot, readme).split(path.sep).join('/'),
        source: 'curriculum',
        extraFiles,
      });
    }
  }

  // Certifications & Interviews & Glossary
  const certifications = collectMarkdownFilesRecursive(currRoot, path.join(currRoot, 'certifications'), 'certifications');
  const interviews = collectMarkdownFilesRecursive(currRoot, path.join(currRoot, 'interviews'), 'interviews');
  const glossary = collectMarkdownFilesRecursive(currRoot, path.join(currRoot, 'glossary'), 'glossary');

  // Local workspace lessons/
  const localLessons: ResourceItem[] = [];
  const localLessonsDir = path.join(workspaceRoot, 'lessons');
  if (fs.existsSync(localLessonsDir)) {
    for (const f of fs.readdirSync(localLessonsDir).sort()) {
      if (!/\.(md|svg|html)$/i.test(f)) continue;
      const full = path.join(localLessonsDir, f);
      const { title, summary } = f.endsWith('.md')
        ? extractMarkdownTitleAndSummary(full, f)
        : { title: f, summary: 'Local visual lesson file' };
      localLessons.push({
        id: `lessons/${f}`,
        category: 'lessons',
        subCategory: 'workspace lesson',
        title,
        summary,
        docPath: f,
        source: 'lessons',
      });
    }
  }

  const figReg = buildFigureRegistry(path.join(currRoot, 'site'));

  return {
    totalPhases: phases.length,
    totalModules,
    totalCurriculumHours,
    phases,
    projects,
    practice,
    cheatsheets,
    manuals,
    certifications,
    interviews,
    glossary,
    localLessons,
    figureProviders: figReg.providers,
    figureScriptOrder: figReg.order,
  };
}

export function parsePlacementQuizQuestions(skillMd: string) {
  const lines = skillMd.replace(/\r\n/g, '\n').split('\n');
  const rounds: Array<{
    round: number;
    area: string;
    questions: Array<{ id: string; prompt: string; options: Array<{ letter: string; text: string }> }>;
  }> = [];
  let currentRound: (typeof rounds)[number] | null = null;
  let currentQ: (typeof rounds)[number]['questions'][number] | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^##\s+After All 5 Rounds/i.test(line)) break;
    const rMatch = line.match(/^###\s+Round\s+(\d+)\s+--\s+(.+)$/);
    if (rMatch) {
      currentRound = { round: Number(rMatch[1]), area: rMatch[2].trim(), questions: [] };
      rounds.push(currentRound);
      currentQ = null;
      continue;
    }
    if (!currentRound) continue;
    const qMatch = line.match(/^\*\*(Q\d+)\.\*\*\s+(.+)$/);
    if (qMatch) {
      currentQ = { id: qMatch[1], prompt: qMatch[2].trim(), options: [] };
      currentRound.questions.push(currentQ);
      continue;
    }
    const optMatch = line.match(/^-\s+([A-D])\)\s+(.+)$/);
    if (optMatch && currentQ) {
      currentQ.options.push({ letter: optMatch[1], text: optMatch[2].trim() });
      continue;
    }
    if (currentQ && currentQ.options.length === 0 && line && !line.startsWith('---')) {
      currentQ.prompt += ' ' + line;
    }
  }
  return rounds;
}

export function parseAnswerKey(answerKeyMd: string): Record<string, { correct: string; explanation: string }> {
  const key: Record<string, { correct: string; explanation: string }> = {};
  const lines = answerKeyMd.replace(/\r\n/g, '\n').split('\n');
  let currentId = '';
  for (const raw of lines) {
    const line = raw.trim();
    const m = line.match(/^-\s+(Q\d+):\s+([A-D])\.\s+(.+)$/);
    if (m) {
      currentId = m[1];
      key[currentId] = { correct: m[2], explanation: m[3].trim() };
    } else if (currentId && line && !line.startsWith('#') && !line.startsWith('-')) {
      key[currentId].explanation += ' ' + line;
    } else if (line.startsWith('#') || !line) {
      currentId = '';
    }
  }
  return key;
}

export function gradePlacementAndGeneratePlan(
  answers: Record<string, string>,
  interview: { why?: string; hoursPerWeek?: string; buildGoal?: string },
  answerKey: Record<string, { correct: string; explanation: string }>,
  phases: PhaseItem[]
) {
  const areaDefs = [
    { id: 'math', name: 'Math & Statistics', qs: ['Q1', 'Q2'], reviewPhases: [1] },
    { id: 'ml', name: 'Classical ML', qs: ['Q3', 'Q4'], reviewPhases: [2] },
    { id: 'dl', name: 'Deep Learning', qs: ['Q5', 'Q6'], reviewPhases: [3] },
    { id: 'nlp', name: 'NLP & Transformers', qs: ['Q7', 'Q8'], reviewPhases: [5, 7] },
    { id: 'applied', name: 'Applied AI', qs: ['Q9', 'Q10'], reviewPhases: [14] },
  ];

  const details: Array<{ id: string; selected: string; correct: string; isCorrect: boolean; explanation: string }> = [];
  let totalScore = 0;

  for (let i = 1; i <= 10; i++) {
    const qId = `Q${i}`;
    const selected = (answers[qId] || '').toUpperCase();
    const k = answerKey[qId] || { correct: 'A', explanation: '' };
    const isCorrect = selected === k.correct;
    if (isCorrect) totalScore++;
    details.push({ id: qId, selected, correct: k.correct, isCorrect, explanation: k.explanation });
  }

  const areas = areaDefs.map((a) => {
    const score = a.qs.reduce((acc, qId) => acc + (details.find((d) => d.id === qId)?.isCorrect ? 1 : 0), 0);
    return { id: a.id, name: a.name, score, max: 2, reviewPhases: a.reviewPhases };
  });

  let entryPhase = 1;
  let recommendation = 'Mulai dari Phase 1: Math Foundations untuk membangun intuisi matematika dan ML dari dasar.';
  if (totalScore >= 10) {
    entryPhase = 14;
    recommendation = 'Fondasi ML, DL, dan LLM sangat kuat — langsung mulai membangun sistem agent di Phase 14.';
  } else if (totalScore >= 8) {
    entryPhase = 11;
    recommendation = 'Fondasi kuat — langsung masuk ke Phase 11: LLM Engineering untuk membangun aplikasi RAG, evaluasi, dan tool use.';
  } else if (totalScore >= 6) {
    entryPhase = 7;
    recommendation = 'Dasar ML & Deep Learning sudah dikuasai — mulai dari Phase 7: Transformers Deep Dive.';
  } else if (totalScore >= 4) {
    entryPhase = 3;
    recommendation = 'Dasar Matematika & Classical ML cukup — mulai dari Phase 3: Deep Learning Core.';
  }

  const reviewSet = new Set<number>();
  for (const area of areas) {
    if (area.score === 1) {
      for (const rp of area.reviewPhases) {
        if (rp < entryPhase) reviewSet.add(rp);
      }
    }
  }

  const entryPhaseObj = phases.find((p) => p.number === entryPhase);
  const entryPhaseName = `Phase ${entryPhase}: ${entryPhaseObj?.name ?? 'Math Foundations'}`;
  const whyText = (interview.why || '').trim() || 'Mempelajari AI Engineering secara menyeluruh dari fondasi hingga sistem produksi.';
  const goalText = (interview.buildGoal || '').trim() || 'Membangun aplikasi AI, model, dan sistem agent dari dasar.';
  const paceText = (interview.hoursPerWeek || '~5 h').trim();
  const today = new Date().toISOString().slice(0, 10);
  const breakdownStr = areas.map((a) => `${a.name} ${a.score}/${a.max}`).join(', ');

  const pathRows = phases.map((p) => {
    let status = 'Do';
    if (p.number === 0) status = 'Skip';
    else if (p.number < entryPhase) status = reviewSet.has(p.number) ? 'Review' : 'Skip';
    const hrs = status === 'Skip' ? '--' : String(p.estHours);
    return `| ${p.number} | ${p.name} | ${status} | ${hrs} |`;
  });

  const learningMd = [
    '# My AI Engineering Path',
    '<!-- Managed by the ai-engineering-from-scratch learning skills.',
    '     Repo: https://github.com/rohitg00/ai-engineering-from-scratch -->',
    '',
    '## Mission',
    `${whyText} Build goal: ${goalText}`,
    '',
    '## Placement',
    `- Date: ${today}`,
    `- Score: ${totalScore}/10 (${breakdownStr})`,
    `- Entry point: ${entryPhaseName}`,
    `- Pace: ${paceText}/week`,
    '',
    '## Path',
    '| Phase | Name | Status | Est. hours |',
    '|-------|------|--------|------------|',
    ...pathRows,
    '',
    '## Progress log',
    '| Date | Lesson | Quiz | Note |',
    '|------|--------|------|------|',
    '',
    '## Review queue',
    '',
  ].join('\n');

  const placementData = {
    schemaVersion: 2,
    source: 'find-your-level',
    submittedAt: new Date().toISOString(),
    gradedAt: new Date().toISOString(),
    graded: true,
    totalScore,
    maxScore: 10,
    entryPhase,
    entryPhaseName,
    recommendation,
    areas: areas.map(({ id, name, score, max }) => ({ id, name, score, max })),
    answers,
    details,
    interview: { why: whyText, hoursPerWeek: paceText, buildGoal: goalText },
  };

  return { placementData, learningMd, firstModuleId: entryPhaseObj?.lessons[0]?.id || 'phases/01-math-foundations/01-linear-algebra-intuition' };
}

export function getPythonVenvStatus(workspaceRoot: string) {
  const pyExe =
    process.platform === 'win32'
      ? path.join(workspaceRoot, '.venv', 'Scripts', 'python.exe')
      : path.join(workspaceRoot, '.venv', 'bin', 'python');
  if (!fs.existsSync(pyExe)) {
    return { exists: false, pythonVersion: null, path: '.venv', packages: [] as string[] };
  }
  try {
    const ver = execFileSync(pyExe, ['--version'], { encoding: 'utf8', timeout: 3000 }).trim();
    let packages: string[] = [];
    const sitePkgs =
      process.platform === 'win32'
        ? path.join(workspaceRoot, '.venv', 'Lib', 'site-packages')
        : '';
    if (sitePkgs && fs.existsSync(sitePkgs)) {
      packages = fs
        .readdirSync(sitePkgs)
        .filter((f) => f.endsWith('.dist-info'))
        .map((f) => f.replace(/\.dist-info$/, ''))
        .sort();
    }
    return { exists: true, pythonVersion: ver, path: '.venv', executable: pyExe, packages };
  } catch {
    return { exists: true, pythonVersion: 'Python (.venv)', path: '.venv', executable: pyExe, packages: [] as string[] };
  }
}
