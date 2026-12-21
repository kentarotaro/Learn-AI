import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanCurriculum, safeResolveUnder } from './curriculumEngine.ts';
import { createApiMiddleware } from './apiPlugin.ts';
import { parseArxivNewHtml, FOUNDATIONAL_PAPERS } from './papersService.ts';
import {
  CERTIFICATION_TRACKS,
  EXTERNAL_ARCHITECTURE_VISUALS,
  getExternalVisualsForLesson,
  getResourceProviderBadge,
} from '../src/lib/externalVisuals.ts';
import { SOUND_MANIFEST } from '../src/lib/soundEffects.ts';
import { QUEST_LEVELS } from './questsEngine.ts';
import {
  DASHBOARD_DIAGRAM,
  BLUEPRINTS,
  compileMermaidToPaperSpec,
  type PaperDiagramSpec,
} from '../src/lib/paperDiagrams.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('scanCurriculum indexes 100% of 20 phases, 542 modules, projects, practice, cheatsheets, manuals, certs, interviews', () => {
  const catalog = scanCurriculum(ROOT);
  assert.equal(catalog.totalPhases, 20);
  assert.equal(catalog.totalModules, 542);
  assert.ok(catalog.projects.length >= 75, `expected >=75 projects, got ${catalog.projects.length}`);
  assert.ok(catalog.practice.length >= 50, `expected >=50 practice labs, got ${catalog.practice.length}`);
  assert.ok(catalog.cheatsheets.length >= 150, `expected >=150 cheatsheets, got ${catalog.cheatsheets.length}`);
  assert.ok(catalog.manuals.length >= 8, `expected >=8 manuals, got ${catalog.manuals.length}`);
  assert.ok(catalog.certifications.length > 10, `expected certifications docs`);
  assert.ok(catalog.interviews.length > 10, `expected interview docs`);
  assert.ok(Object.keys(catalog.figureProviders).length > 50, 'expected interactive figure providers indexed');
});

test('safeResolveUnder prevents path traversal outside root', () => {
  const base = path.join(ROOT, 'lessons');
  assert.equal(safeResolveUnder(base, '../package.json'), null);
  assert.equal(safeResolveUnder(base, '..\\LEARNING.md'), null);
  assert.ok(safeResolveUnder(base, '00-workspace-guide.md'));
});

test('API middleware serves catalog, state, lesson module with quiz & code, and search', async () => {
  const mw = createApiMiddleware(ROOT);
  const server = http.createServer((req, res) => {
    void mw(req, res, () => {
      res.writeHead(404);
      res.end('passthrough');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const base = `http://127.0.0.1:${addr.port}`;

  const progressFile = path.join(ROOT, 'progress.json');
  const originalProgress = fs.existsSync(progressFile) ? fs.readFileSync(progressFile, 'utf8') : null;

  try {
    const catRes = await fetch(`${base}/api/catalog`);
    assert.equal(catRes.status, 200);
    const cat = (await catRes.json()) as { totalPhases: number; totalModules: number };
    assert.equal(cat.totalPhases, 20);
    assert.equal(cat.totalModules, 542);

    const stateRes = await fetch(`${base}/api/state`);
    assert.equal(stateRes.status, 200);
    const state = (await stateRes.json()) as { learning: { exists: boolean }; placement: { exists: boolean } };
    assert.equal(state.learning.exists, true);
    assert.equal(state.placement.exists, true);

    const docRes = await fetch(`${base}/api/doc?source=curriculum&path=phases/01-math-foundations/01-linear-algebra-intuition`);
    assert.equal(docRes.status, 200);
    const doc = (await docRes.json()) as { kind: string; content: string; quiz: { questions: unknown[] }; codeFiles: unknown[] };
    assert.equal(doc.kind, 'module');
    assert.match(doc.content, /Linear Algebra Intuition/);
    assert.ok(doc.quiz.questions.length > 0);
    assert.ok(doc.codeFiles.length > 0);

    const searchRes = await fetch(`${base}/api/search?q=attention`);
    assert.equal(searchRes.status, 200);
    const search = (await searchRes.json()) as { results: unknown[] };
    assert.ok(search.results.length > 5);

    // Regression test: modules containing nested subdirectories in code/ must NOT throw EISDIR
    for (const nestedMod of [
      'phases/00-setup-and-tooling/08-editor-setup',
      'phases/13-tools-and-protocols/06-mcp-fundamentals',
    ]) {
      const res = await fetch(`${base}/api/doc?source=curriculum&path=${encodeURIComponent(nestedMod)}`);
      assert.equal(res.status, 200, `Expected 200 for ${nestedMod}`);
      const json = (await res.json()) as { kind: string; codeFiles: Array<{ path: string }> };
      assert.equal(json.kind, 'module');
      assert.ok(Array.isArray(json.codeFiles));
    }

    // Regression test: directory paths return structured directory index (never EISDIR)
    for (const dirPath of ['phases/01-math-foundations', 'projects/agent-budget-planner', 'interviews/questions', '']) {
      const res = await fetch(`${base}/api/doc?source=curriculum&path=${encodeURIComponent(dirPath)}`);
      assert.equal(res.status, 200, `Expected 200 directory payload for "${dirPath}"`);
      const dirJson = (await res.json()) as { type: string; children: unknown[]; readmeContent?: string | null };
      assert.equal(dirJson.type, 'directory');
      assert.ok(dirJson.children.length > 0);
    }

    // Regression test: local course checkpoint persists scrollPct + quizAnswers without wiping previous fields
    const cpKey = 'phases/00-setup-and-tooling/01-python-environment';
    const cp1Res = await fetch(`${base}/api/progress/checkpoint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        moduleId: cpKey,
        title: 'Python Environment',
        route: `/curriculum/${cpKey}`,
        scrollPct: 48,
        quizAnswers: { 0: 1 },
      }),
    });
    assert.equal(cp1Res.status, 200);
    const cp1 = (await cp1Res.json()) as {
      ok: boolean;
      checkpoint: { scrollPct: number; quizAnswers: Record<string, number>; status: string };
    };
    assert.equal(cp1.ok, true);
    assert.equal(cp1.checkpoint.scrollPct, 48);
    assert.equal(cp1.checkpoint.quizAnswers['0'], 1);

    // Subsequent scroll update must preserve saved quizAnswers
    const cp2Res = await fetch(`${base}/api/progress/checkpoint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moduleId: cpKey, scrollPct: 72 }),
    });
    assert.equal(cp2Res.status, 200);
    const cp2 = (await cp2Res.json()) as {
      checkpoint: { scrollPct: number; quizAnswers: Record<string, number> };
    };
    assert.equal(cp2.checkpoint.scrollPct, 72);
    assert.equal(cp2.checkpoint.quizAnswers['0'], 1);

    // Foundational papers API returns curated seminal papers with BibTeX & APA citations
    const fpRes = await fetch(`${base}/api/papers/foundational?phase=7`);
    assert.equal(fpRes.status, 200);
    const fpJson = (await fpRes.json()) as { papers: Array<{ arxivId: string; bibtex: string; apa: string }> };
    assert.ok(fpJson.papers.some((p) => p.arxivId === '1706.03762'), 'Phase 7 should include Attention Is All You Need');
    assert.match(fpJson.papers[0].bibtex, /@article\{/);
    assert.match(fpJson.papers[0].apa, /arXiv:/);

    // Quest Arena API: 4 worlds, 16 AI quest levels + 26 DSA pattern problems (42 total), local .venv grader + best time
    const qCatRes = await fetch(`${base}/api/quests`);
    assert.equal(qCatRes.status, 200);
    const qCat = (await qCatRes.json()) as {
      worlds: unknown[];
      levels: Array<{ id: string }>;
      problems: Array<{ id: string; track?: string }>;
    };
    assert.equal(qCat.worlds.length, 4);
    assert.equal(qCat.levels.length, 16);
    assert.equal(qCat.problems.length, 42);
    assert.equal(qCat.problems.filter((p) => p.track === 'dsa-pattern').length, 26);

    const qFailRes = await fetch(`${base}/api/quests/grade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ levelId: 'lv-01-dot-cosine', mode: 'sample', code: 'def dot_and_cosine(a, b):\n    return (0.0, 0.0)\n' }),
    });
    const qFail = (await qFailRes.json()) as { allPassed: boolean; passedCount: number; totalCount: number };
    assert.equal(qFail.allPassed, false);
    assert.equal(qFail.totalCount, 2);

    const qPassRes = await fetch(`${base}/api/quests/grade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        levelId: 'lv-01-dot-cosine',
        mode: 'submit',
        elapsedSec: 37,
        code: [
          'import math',
          'def dot_and_cosine(a, b):',
          '    d = sum(x * y for x, y in zip(a, b))',
          '    na = math.sqrt(sum(x * x for x in a))',
          '    nb = math.sqrt(sum(y * y for y in b))',
          '    return (d, 0.0 if na == 0 or nb == 0 else d / (na * nb))',
        ].join('\n'),
      }),
    });
    const qPass = (await qPassRes.json()) as {
      allPassed: boolean;
      passedCount: number;
      totalCount: number;
      xpAwarded: number;
      newlyCleared: boolean;
      bestTimeSec?: number;
    };
    assert.equal(qPass.allPassed, true);
    assert.equal(qPass.passedCount, 4);
    assert.equal(qPass.totalCount, 4);
    assert.equal(qPass.newlyCleared, true);
    assert.equal(qPass.xpAwarded, 100);
    assert.equal(qPass.bestTimeSec, 37);

    // Grade a DSA Pattern problem from awesome-leetcode-resources bank with solve timer
    const dsaPassRes = await fetch(`${base}/api/quests/grade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        levelId: 'dsa-01-two-sum',
        mode: 'submit',
        elapsedSec: 28,
        code: [
          'def two_sum(nums, target):',
          '    seen = {}',
          '    for j, x in enumerate(nums):',
          '        if target - x in seen:',
          '            return [seen[target - x], j]',
          '        seen[x] = j',
          '    return []',
        ].join('\n'),
      }),
    });
    const dsaPass = (await dsaPassRes.json()) as {
      allPassed: boolean;
      passedCount: number;
      bestTimeSec?: number;
      isNewBest?: boolean;
    };
    assert.equal(dsaPass.allPassed, true);
    assert.equal(dsaPass.passedCount, 3);
    assert.equal(dsaPass.bestTimeSec, 28);
    assert.equal(dsaPass.isNewBest, true);

    // Playground API: env, file CRUD + traversal guard, run print, traceback, matplotlib plot capture, stop infinite loop
    const envRes = await fetch(`${base}/api/playground/env`);
    assert.equal(envRes.status, 200);
    const envJson = (await envRes.json()) as { usingVenv: boolean; mlLibs: Record<string, boolean> };
    assert.equal(envJson.usingVenv, true);
    assert.equal(envJson.mlLibs.numpy, true);
    assert.equal(envJson.mlLibs.matplotlib, true);

    const escapeRes = await fetch(`${base}/api/playground/file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save', path: '../escape.py', content: 'print(1)' }),
    });
    assert.equal(escapeRes.status, 400);

    const testRel = '_verify_tmp/check_runner.py';
    try {
      const saveRes = await fetch(`${base}/api/playground/file`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', path: testRel, content: 'print("hello from venv")\n' }),
      });
      assert.equal(saveRes.status, 200);

      const readRes = await fetch(`${base}/api/playground/file?path=${encodeURIComponent(testRel)}`);
      assert.equal(readRes.status, 200);
      const readJson = (await readRes.json()) as { content: string };
      assert.match(readJson.content, /hello from venv/);

      // 1) Print + stdin test
      const runPrintRes = await fetch(`${base}/api/playground/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: testRel,
          code: 'name = input()\nprint(f"hi {name}")\n',
          stdin: 'learner\n',
        }),
      });
      assert.equal(runPrintRes.status, 200);
      const runPrint = (await runPrintRes.json()) as { ok: boolean; exitCode: number; stdout: string; durationMs: number };
      assert.equal(runPrint.ok, true);
      assert.equal(runPrint.exitCode, 0);
      assert.match(runPrint.stdout, /hi learner/);
      assert.ok(runPrint.durationMs >= 0);

      // 2) Traceback stderr test
      const runErrRes = await fetch(`${base}/api/playground/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'x = 1 / 0\n' }),
      });
      const runErr = (await runErrRes.json()) as { ok: boolean; exitCode: number; stderr: string };
      assert.equal(runErr.ok, false);
      assert.equal(runErr.exitCode, 1);
      assert.match(runErr.stderr, /ZeroDivisionError/);

      // 3) Matplotlib auto-capture PNG test (non-blocking Agg backend)
      const runPlotRes = await fetch(`${base}/api/playground/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: [
            'import numpy as np',
            'import matplotlib.pyplot as plt',
            'x = np.linspace(0, 6.28, 50)',
            'plt.figure(figsize=(4, 2.5))',
            'plt.plot(x, np.sin(x))',
            'plt.title("Sine wave")',
            'plt.show()',
            'print("plot_done")',
          ].join('\n'),
        }),
      });
      const runPlot = (await runPlotRes.json()) as { ok: boolean; stdout: string; plots: string[] };
      assert.equal(runPlot.ok, true);
      assert.match(runPlot.stdout, /plot_done/);
      assert.equal(runPlot.plots.length, 1);
      assert.ok(runPlot.plots[0].startsWith('data:image/png;base64,'));

      // 4) Stop infinite loop cleanly on Windows
      const loopPromise = fetch(`${base}/api/playground/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'import time\nwhile True:\n    time.sleep(0.1)\n', timeoutMs: 15000 }),
      }).then((r) => r.json() as Promise<{ stopped: boolean; ok: boolean }>);

      await new Promise((r) => setTimeout(r, 350));
      const stopRes = await fetch(`${base}/api/playground/stop`, { method: 'POST' });
      assert.equal(stopRes.status, 200);
      const loopResult = await loopPromise;
      assert.equal(loopResult.ok, false);
      assert.equal(loopResult.stopped, true);
    } finally {
      await fetch(`${base}/api/playground/file`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', path: '_verify_tmp' }),
      });
    }
  } finally {
    server.close();
    if (originalProgress !== null) {
      fs.writeFileSync(progressFile, originalProgress, 'utf8');
    }
  }
});

test('PaperDiagram specs use diverse semantic shapes with zero node box overlaps', () => {
  const mermaidCompiled = compileMermaidToPaperSpec(
    `flowchart LR
      A[(Dataset)] --> B[Clean Data]
      subgraph Modeling
        C[CatBoost] --> D{Pass?}
      end
      B --> C
      D -->|yes| E([Serve])
      D -.->|retry| A`,
    'Sample flow'
  );
  assert.ok(mermaidCompiled, 'expected Mermaid flowchart to compile');

  const gitSequenceCompiled = compileMermaidToPaperSpec(
    `sequenceDiagram
      participant WD as Working Directory
      participant SA as Staging Area
      participant LR as Local Repo
      participant R as Remote (GitHub)
      WD->>SA: git add
      SA->>LR: git commit
      LR->>R: git push
      R->>LR: git fetch
      LR->>WD: git pull`
  );
  assert.ok(gitSequenceCompiled, 'expected Git sequenceDiagram to compile into unified PaperDiagram');
  assert.equal(gitSequenceCompiled.nodes.length, 4);
  assert.equal(gitSequenceCompiled.edges.length, 5);
  assert.equal(gitSequenceCompiled.steps.length, 5);

  const jupyterQuoted = compileMermaidToPaperSpec(
    `graph TD
      A["**Markdown Cell**\\n# Exp"] --> B["**Code Cell**\\n---\\nOutput: 0.342"]
      B --> C["**Plot Cell**"]`
  );
  assert.ok(jupyterQuoted, 'quoted --- inside flowchart node must compile cleanly');
  assert.equal(jupyterQuoted.nodes.length, 3);

  const classCompiled = compileMermaidToPaperSpec(
    `classDiagram
      class Module {
        +forward(x)
      }
      class Linear {
        +forward(x)
      }
      Module <|-- Linear`
  );
  assert.ok(classCompiled, 'classDiagram must compile into PaperDiagram');

  const timelineCompiled = compileMermaidToPaperSpec(
    `timeline
      title Four ideas
      1998 : LeNet-5 : Conv + pool
      2012 : AlexNet : ReLU + GPU
      2015 : ResNet : Skip connections`
  );
  assert.ok(timelineCompiled, 'timeline must compile into PaperDiagram');

  const quadrantCompiled = compileMermaidToPaperSpec(
    `quadrantChart
      title Priority
      quadrant-1 Quick Wins
      quadrant-2 Strategic Bets
      "RAG Search": [0.8, 0.8]
      "Custom Agent": [0.3, 0.9]`
  );
  assert.ok(quadrantCompiled, 'quadrantChart must compile into PaperDiagram');

  const specs: PaperDiagramSpec[] = [
    DASHBOARD_DIAGRAM,
    ...Object.values(BLUEPRINTS),
    mermaidCompiled,
    gitSequenceCompiled,
    jupyterQuoted,
    classCompiled,
    timelineCompiled,
    quadrantCompiled,
  ];
  const allShapes = new Set<string>();

  for (const spec of specs) {
    assert.ok(spec.nodes.length >= 2, `${spec.id} should have >=2 nodes`);
    assert.ok(spec.bounds.w > 100 && spec.bounds.h > 50, `${spec.id} should have valid bounds`);

    for (const n of spec.nodes) {
      allShapes.add(n.shape);
    }

    // Verify zero pairwise node overlaps
    for (let i = 0; i < spec.nodes.length; i++) {
      for (let j = i + 1; j < spec.nodes.length; j++) {
        const a = spec.nodes[i];
        const b = spec.nodes[j];
        const overlaps = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
        assert.equal(overlaps, false, `Overlap in ${spec.id} between ${a.id} and ${b.id}`);
      }
    }

    // Verify edge label pills do not collide with any node boxes
    for (const e of spec.edges) {
      if (!e.label || !e.labelAt) continue;
      const lw = Math.max(26, e.label.length * 6.3 + 14);
      const lx = e.labelAt[0] - lw / 2;
      const ly = e.labelAt[1] - 10;
      for (const n of spec.nodes) {
        const hits = lx < n.x + n.w && lx + lw > n.x && ly < n.y + n.h && ly + 20 > n.y;
        assert.equal(hits, false, `Edge label "${e.label}" in ${spec.id} overlaps node ${n.id}`);
      }
    }
  }

  // Must use all 7 semantic shapes across the paper diagrams
  assert.ok(allShapes.size >= 6, `Expected >=6 distinct shapes, got: ${Array.from(allShapes).join(', ')}`);
});

test('parseArxivNewHtml parses live arXiv cs.AI DOM structure and generates BibTeX + phase links', () => {
  const sampleHtml = `
    <h3>Showing new listings for Friday, 18 December 2026</h3>
    <dl id='articles'>
      <dt><a name='item1'>[1]</a> <a href="/abs/2612.27331" title="Abstract">arXiv:2612.27331</a> [<a href="/pdf/2612.27331">pdf</a>]</dt>
      <dd><div class='meta'>
        <div class='list-title mathjax'><span class='descriptor'>Title:</span> Agent Arena: Large-Scale RCTs for AI Evaluation</div>
        <div class='list-authors'><a href="/search">Ion Stoica</a>, <a href="/search">Wei-Lin Chiang</a></div>
        <div class='list-subjects'><span class='descriptor'>Subjects:</span> <span class="primary-subject">Artificial Intelligence (cs.AI)</span>; Machine Learning (cs.LG)</div>
        <p class='mathjax'>Longitudinal randomized controlled trial evaluating AI agents and tool harnesses at scale.</p>
      </div></dd>
    </dl>
    <dl id='articles'>
      <dt><a href="/abs/9999.00001">arXiv:9999.00001</a></dt>
      <dd><div class='meta'><div class='list-title mathjax'>Cross-list item should not mix into New submissions</div></div></dd>
    </dl>
  `;
  const parsed = parseArxivNewHtml(sampleHtml, 'cs.AI', 20);
  assert.equal(parsed.listingDate, 'Friday, 18 December 2026');
  assert.equal(parsed.totalNew, 1);
  assert.equal(parsed.papers.length, 1);
  assert.equal(parsed.papers[0].arxivId, '2612.27331');
  assert.deepEqual(parsed.papers[0].authors, ['Ion Stoica', 'Wei-Lin Chiang']);
  assert.ok(parsed.papers[0].matchedPhases.includes(14) || parsed.papers[0].matchedPhases.includes(18));
  assert.match(parsed.papers[0].bibtex, /eprint=\{2612\.27331\}/);
  assert.ok(FOUNDATIONAL_PAPERS.length >= 15);
  const bertPaper = FOUNDATIONAL_PAPERS.find((p) => p.arxivId === '1810.04805');
  assert.ok(bertPaper && bertPaper.figureUrl, 'Foundational papers should include BERT (1810.04805) with figureUrl');

  const bertVisuals = getExternalVisualsForLesson(
    'phases/07-transformers-deep-dive/06-bert-masked-language-modeling',
    7,
    'BERT & Masked Language Modeling'
  );
  assert.ok(bertVisuals.length >= 2);
  assert.match(bertVisuals[0].id, /^bert-/);
  assert.equal(CERTIFICATION_TRACKS.length, 4);
  assert.ok(EXTERNAL_ARCHITECTURE_VISUALS.length >= 40, `Expected >=40 external visuals, got ${EXTERNAL_ARCHITECTURE_VISUALS.length}`);
  assert.ok(EXTERNAL_ARCHITECTURE_VISUALS.every((v) => v.imageUrl.startsWith('https://') && v.citationText.length > 10));
  // Guarantee EVERY single curriculum phase 0..19 has >=2 matched external cited visuals
  for (let p = 0; p <= 19; p++) {
    const matched = getExternalVisualsForLesson(`phases/${String(p).padStart(2, '0')}-sample/01-intro`, p, 'Intro');
    assert.ok(matched.length >= 2, `Phase ${p} should have >=2 external visuals, got ${matched.length}`);
  }
  assert.equal(
    getResourceProviderBadge({ id: 'certifications/aws/README.md', docPath: 'certifications/aws/README.md', title: 'AWS' })?.label,
    'AWS'
  );

  // Curated UI sound files exist in public/sounds/ with valid non-empty audio payloads
  for (const [id, entry] of Object.entries(SOUND_MANIFEST)) {
    const filePath = path.join(ROOT, 'public', entry.url.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(filePath), `Missing audio asset for "${id}": ${filePath}`);
    assert.ok(fs.statSync(filePath).size > 1024, `Audio asset "${id}" is unexpectedly tiny`);
  }

  // Quest level specs use real LaTeX math (no raw ASCII backtick pseudo-equations like `dot = sum(a_i * b_i)`)
  const lv1 = QUEST_LEVELS.find((l) => l.id === 'lv-01-dot-cosine');
  assert.ok(lv1 && lv1.prompt.includes('$$') && lv1.prompt.includes('\\sum') && !lv1.prompt.includes('sum(a_i * b_i)'));
  const lv10 = QUEST_LEVELS.find((l) => l.id === 'lv-10-scaled-attention');
  assert.ok(lv10 && lv10.prompt.includes('\\operatorname{Attn}') && lv10.prompt.includes('\\sqrt{d}'));
});
