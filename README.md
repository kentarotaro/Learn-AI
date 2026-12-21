# Learn-AI — AI Engineering Study Studio

A local-first interactive study workspace built for the open-source [AI Engineering from Scratch](https://github.com/rohitg00/ai-engineering-from-scratch) curriculum (20 phases, 542 modules, 80 projects, 51 coding labs, 156 cheat sheets, technical manuals, certification tracks, and an interview bank).

Designed as a zero-friction localhost application (`npm start`) backed by your local filesystem, an isolated Python `.venv` execution engine, compiled KaTeX mathematics, interactive research-paper architecture diagrams, live `arXiv` paper syncing, and persistent local progress checkpoints.

![Dashboard Overview](docs/screenshots/01-dashboard-overview.png)

---

## Core Features

### 1. Dashboard Overview & Local Checkpoint Persistence
- **Run-Sheet Hero & Active Checkpoint**: Resumes your last active module at the exact scroll percentage and quiz draft stored in `progress.json` and `LEARNING.md`.
- **Real Telemetry (No Mock Metrics)**: Tracks completed modules across 20 phases, placement baseline scores by domain, practice bank counts, and Quest Arena XP.
- **Dual Theme System**: Crisp white light mode (`#F8F9FB` / `#FFFFFF`) and neutral obsidian dark mode (`#09090B` / `#111113`) calibrated to a shared 7-hue semantic flowchart palette.
- **Global Search (`Ctrl+K`) & Study Timer**: Instant full-text navigation across all curriculum files plus a top-bar **Pomodoro & Free Stopwatch Widget** (`25m` / `45m` Focus, `5m` / `15m` Break, free count-up timer, daily focus counter).

### 2. Interactive Curriculum Roadmap & 20-Phase Index
- **Vertical-Spine Learning Roadmap**: Interactive `roadmap.sh`-style phase progression with curved dotted branches, completion status orbs, stage filters, and direct lesson links.
- **Illustrated Phase Cards**: Every phase (`Phase 00` through `Phase 19`) displays a clickable, cited reference architecture thumbnail with full Lightbox inspection.

![Interactive Curriculum Roadmap](docs/screenshots/02-curriculum-roadmap.png)

![20-Phase Curriculum Index](docs/screenshots/03-curriculum-index.png)

### 3. Publication-Grade Lesson Reader, KaTeX & Unified `<PaperDiagram />`
- **100% Unified Flowchart Compiler**: Compiles all 545 inline Mermaid blocks (`flowchart`, `graph`, `sequenceDiagram`, `stateDiagram-v2`, `classDiagram`, `timeline`, `quadrantChart`) and styles all 1,619 embedded course figure widgets into one cohesive research-paper visual system with semantic node shapes (cylinder, stadium, parallelogram, diamond, hexagon, document, process), step-by-step Walkthrough mode, hover/click Inspector, and fullscreen zoom.
- **Compiled KaTeX Everywhere**: Renders all inline/display LaTeX (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`) as well as all 413 fenced ```` ```math ```` blocks across curriculum lessons, module quizzes, placement diagnostics, paper abstracts, and Quest specifications.
- **Focus Mode & Local Notes**: Collapsible right-hand *On this page* outline, per-module study notes, one-click *Open in Playground* on Python snippets, and module checkpoint quizzes synced directly to `LEARNING.md`.

![Lesson Reader and Unified PaperDiagram](docs/screenshots/04-lesson-paper-diagram.png)

### 4. Python Playground, AI Quest Arena & LeetCode Problem Set (42 Problems)
- **AI Engineering Quest (4 Worlds, 16 Levels)**: Gamified LeetCode Quest-style winding S-curve adventure map spanning *Math & Tensor Shoal*, *Neural Core Valley*, *Transformer Peaks*, and *RAG & Agent Summit*, complete with unlockable `+50 XP` treasure chests and milestone progress orbs.
- **Full LeetCode-Style Problem Set (42 Problems)**: Combines all 16 AI Engineering kernels with **26 canonical DSA pattern problems** (Two Pointers, Sliding Window, Prefix Sum, Hashing, Monotonic Stack/Deque, Binary Search, Heap/Top K, Intervals, Backtracking, Graphs/DFS/Topological Sort, Dijkstra, DP, Greedy, Bit Manipulation) adapted from [`ashishps1/awesome-leetcode-resources`](https://github.com/ashishps1/awesome-leetcode-resources), filterable by track, difficulty, pattern, and status, plus a **Pick Random** button.
- **Per-Problem Live Solve Timer & Personal Best Records**: Automatically times every coding attempt, freezes on Accepted Submit, and records your fastest solve time (`bestTimes`) locally in `progress.json`.
- **Local `.venv` Auto-Grader & Free Files IDE**: Sample + hidden test-case grading with progressive Mentor Hints, plus a full CodeMirror 6 scratch workspace (`playground/`) with `stdin` support, Windows-safe `Stop`, and headless `matplotlib` PNG capture (`MPLBACKEND=Agg`).

![AI Engineering Quest Adventure Map](docs/screenshots/05-quest-adventure-map.png)

![Quest Arena Split-Pane IDE with KaTeX](docs/screenshots/06-quest-arena-katex.png)

### 5. Research Papers Hub, Live arXiv Sync & 43 Cited Architecture Figures
- **Live arXiv Integration**: Fetches and locally caches new submissions from `arxiv.org/list/cs.AI/new` (`cs.AI`, `cs.LG`, `cs.CL`, `cs.CV`, `cs.IR`), automatically mapped to curriculum phases with 1-click BibTeX and APA citation copy.
- **Foundational Paper Anchors**: 20 seminal papers (including *Attention Is All You Need*, *BERT*, *ResNet*, *ViT*, *DDPM*, *RAG*, *LoRA*, *DPO*, *ReAct*, *FlashAttention*, and *PagedAttention*).
- **43 Verified External Architecture Figures**: Open-access figures from Wikimedia Commons and *Dive into Deep Learning (D2L)* spanning all 20 phases (Git, Docker, Kubernetes, Probability, PCA, SVM, Overfitting, Activation Functions, CNN, U-Net, Audio Spectrograms, Seq2Seq, BERT, Transformer, VAE, Diffusion, RAG, LoRA, RLHF, ROC Curves), filterable by category and linked directly to lessons and primary papers.

![Research Papers and Cited Architecture Figures](docs/screenshots/07-papers-architecture-figures.png)

### 6. Certifications Hub & Interview Bank
- **Official Certification Tracks**: Showcases AWS (`AIF-C01`, `MLA-C02`, `SAA-C03`, `DEA-C01`), Google Cloud (`GenAI Leader`, `PMLE`, `PCA`, `PDE`), Anthropic Claude (`CCAO-F`, `CCDV-F`, `CCAR-F`, `CCAR-P`), and Model Context Protocol Associate (`MCPA-F`) tracks with verified external badges, provider filters, official exam guide links, and local study guides.
- **Connected Reference Bank**: Projects, coding labs, cheat sheets, manuals, glossary entries, and system design interview banks paired with matched reference visuals and ecosystem badges.

![Certifications Hub](docs/screenshots/08-certifications-hub.png)

### 7. Semantic Tactile Audio Feedback
- 11 distinct, open-licensed UI sound samples stored locally in `public/sounds/` (Mixkit Sound Effects Free License & Qvantor CC0) mapped semantically by interaction type (lesson open, image Lightbox open, diagram node tap, back/close, switch on/off, checkpoint pop, code run pass, completion fanfare, and soft error tap) with zero-latency Web Audio `AudioBuffer` caching and a global header mute toggle.

---

## Architecture & Tech Stack

| Layer | Technology |
|---|---|
| Frontend UI | React 19, TypeScript, Vite 6, Tailwind CSS v4, Radix UI (`shadcn/ui`), React Router v7 |
| Visualization & Math | Custom SVG `<PaperDiagram />`, Recharts, KaTeX, `remark-math`, `rehype-katex`, Prism |
| Code Editor | CodeMirror 6 (`@uiw/react-codemirror`, `@codemirror/lang-python`) |
| Local Backend API | Custom Vite Node middleware (`server/apiPlugin.ts`) reading/writing local files safely |
| Python Execution | Local `.venv` subprocess runner with UTF-8 encoding, timeout guard, `taskkill` cleanup, and `matplotlib` hook |
| Persistence | Local-first `LEARNING.md`, `progress.json`, `placement-result.json`, and `papers-cache.json` |

---

## Project Structure

```text
Learn-AI/
├── curriculum/              # Cloned locally (git-ignored): rohitg00/ai-engineering-from-scratch
├── docs/screenshots/        # UI & feature showcase screenshots for README
├── lessons/                 # Custom workspace study notes & generated visual lessons
├── playground/              # Personal Python practice scripts scaffolded per module
├── public/sounds/           # 11 semantic UI audio samples + CREDITS.md
├── server/
│   ├── apiPlugin.ts         # Unified local REST API middleware (catalog, docs, progress, papers, quests)
│   ├── curriculumEngine.ts  # Dynamic filesystem indexer for all 20 phases & 542 modules
│   ├── papersService.ts     # Foundational papers registry & live arXiv HTML parser/cache
│   ├── playgroundRunner.ts  # Sandboxed local Python runner + matplotlib PNG auto-capture
│   ├── questsEngine.ts      # 4-world, 16-level Python AI kernel grader
│   └── api.test.ts          # Automated backend, diagram compiler, visual, and audio tests
├── src/
│   ├── components/          # Dashboard, Roadmap, LessonReader, PaperDiagram, QuestArena, Playground, Papers, ResourceHub
│   └── lib/                 # paperDiagrams.ts, externalVisuals.ts, soundEffects.ts
├── LEARNING.md              # Personal study roadmap & progress log (synced two-way)
├── progress.json            # Local checkpoints, scroll positions, quiz scores, and Quest XP
└── package.json             # Single-command launcher (`npm start`)
```

---

## Quick Start (Local Workspace)

### Prerequisites
- **Node.js 20+** and **npm**
- **Git**
- **Python 3.11 or 3.12** (recommended for Playground & Quest Arena)

### Setup & Launch (Windows PowerShell)

```powershell
# 1. Clone this repository
git clone https://github.com/kentarotaro/Learn-AI.git
cd Learn-AI

# 2. Install Node dependencies
npm install

# 3. Clone the open-source curriculum into ./curriculum
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git curriculum

# 4. Create the local Python virtual environment for Playground & Quests
python -m venv .venv
.\.venv\Scripts\pip install numpy matplotlib

# 5. Start Study Studio (starts API + UI and automatically opens your browser)
npm start
```

On macOS / Linux, replace step 4 with:
```bash
python3 -m venv .venv
./.venv/bin/pip install numpy matplotlib
```

---

## Available Scripts

| Command | Description |
|---|---|
| `npm start` | Launches Vite + local API middleware and opens `http://127.0.0.1:5173/` automatically |
| `npm test` | Runs Node test suite (`server/api.test.ts`) verifying curriculum indexing, API routes, Quest grading, Mermaid compilation, external visual coverage, and audio assets |
| `npm run build` | Runs strict TypeScript type-checking (`tsc --noEmit`) and builds production assets (`vite build`) |

---

## Local Progress & Persistence Model

This workspace is intentionally **local-first**:
- Reading checkpoints, scroll positions, module quiz drafts, Quest Arena XP/code, and personal notes are written directly to `progress.json` and `LEARNING.md`.
- Dynamic data files (`progress.json`, `placement-result.json`, `papers-cache.json`, `LEARNING.md`, `playground/`, `curriculum/`) are ignored by Vite's HMR watcher so saving progress never triggers spurious page reloads.
- The `curriculum/` directory is excluded from Git via `.gitignore` to keep this repository lightweight and cleanly separated from upstream curriculum content.

---

## Credits & Licenses

- **Curriculum Content**: [AI Engineering from Scratch](https://github.com/rohitg00/ai-engineering-from-scratch) by Rohit Ghumare (cloned locally into `curriculum/`).
- **External Architecture Figures**: Open-access diagrams from Wikimedia Commons and *Dive into Deep Learning* (Zhang, Lipton, Li & Smola), licensed under CC BY-SA 4.0 / CC BY 4.0 / MIT / CC0 — each figure carries inline attribution, license metadata, and source links.
- **Official Provider Marks**: AWS, Google Cloud, Anthropic / Claude, Model Context Protocol, Linux Foundation, PyTorch, Hugging Face, Docker, and Kubernetes marks belong to their respective owners and link directly to official documentation and exam guides.
- **DSA Problem Patterns**: Problem pattern taxonomy and 26 canonical interview problems adapted from [awesome-leetcode-resources](https://github.com/ashishps1/awesome-leetcode-resources) by Ashish Pratap Singh (GPL-3.0).
- **UI Sound Effects**: Curated open-licensed audio from Qvantor (CC0, Freesound Pack 46659) and Mixkit (Mixkit Sound Effects Free License). Full per-file attribution is listed in [`public/sounds/CREDITS.md`](public/sounds/CREDITS.md).
