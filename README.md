# AI Engineering Study Studio

Local interactive study workspace built for the open-source [AI Engineering from Scratch](https://github.com/rohitg00/ai-engineering-from-scratch) curriculum (20 phases, 542 modules, projects, practice labs, certifications, and interview bank).

## Features

- **Interactive Data Dashboard**: Real-time progress synced locally with `LEARNING.md` and `progress.json` (auto-saved scroll & quiz checkpoints).
- **Full Curriculum & Visual Roadmap**: `roadmap.sh`-style interactive phase roadmap, Markdown/KaTeX/code reader with focus mode (hideable outline), and unified `<PaperDiagram />` flowcharts covering 100% of curriculum Mermaid diagrams and course figures.
- **Cited External Paper Figures & Live arXiv Hub**: Seminal paper figures (BERT, Transformer, ViT, ResNet, RAG, LoRA, Diffusion, RLHF) with Lightbox inspection + 1-click BibTeX/APA citation copy, paired with live `arxiv.org/list/cs.AI/new` syncing.
- **Runnable Python Playground & AI Quest Arena**: 4-world, 16-level LeetCode Quest-style Python AI kernel challenges graded locally against `.venv`, plus a full CodeMirror 6 IDE with inline `matplotlib` capture.
- **Certifications Hub**: Official AWS, Google Cloud, Anthropic Claude, and MCPA certification track showcase linked to local study guides.
- **Curated Tactile UI Sounds**: Sample-based Web Audio effects from Mixkit & Qvantor (CC0) with a header mute toggle (`public/sounds/CREDITS.md`).

## Quick Start

```powershell
# 1. Install Node dependencies
npm install

# 2. Clone the open-source curriculum into ./curriculum
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git curriculum

# 3. (Optional) Create local Python virtual environment for Playground & Quests
python -m venv .venv
.\.venv\Scripts\pip install numpy matplotlib

# 4. Launch Study Studio (auto-opens browser)
npm start
```

## Scripts

- `npm start` — Starts the unified Vite + local API middleware server and opens the browser.
- `npm test` — Runs backend API, curriculum indexer, Quest grader, Mermaid compiler, visual catalog, and sound manifest tests.
- `npm run build` — Runs TypeScript type-checking (`tsc --noEmit`) and builds production assets (`vite build`).
