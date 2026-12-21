import fs from 'node:fs';
import path from 'node:path';

export interface ResearchPaper {
  id: string;
  arxivId: string;
  title: string;
  authors: string[];
  year: number;
  venue?: string;
  subjects: string[];
  abstract: string;
  whyItMatters?: string;
  matchedPhases: number[];
  absUrl: string;
  pdfUrl: string;
  htmlUrl?: string;
  figureUrl?: string;
  figureCaption?: string;
  figureSourceUrl?: string;
  figureCredit?: string;
  source: 'foundational' | 'arxiv-live';
  bibtex: string;
  apa: string;
}

export interface ArxivFeedResponse {
  category: string;
  sourceUrl: string;
  listingDate: string;
  fetchedAt: string;
  cached: boolean;
  offlineFallback?: boolean;
  error?: string;
  totalNew: number;
  papers: ResearchPaper[];
}

const ALLOWED_CATEGORIES = new Set(['cs.AI', 'cs.LG', 'cs.CL', 'cs.CV', 'cs.IR']);
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

function decodeEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(Number.parseInt(h, 16)));
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildCitations(p: {
  arxivId: string;
  title: string;
  authors: string[];
  year: number;
  venue?: string;
  absUrl: string;
}): { bibtex: string; apa: string } {
  const firstAuthor = (p.authors[0] || 'unknown')
    .split(/\s+/)
    .slice(-1)[0]
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const idSlug = p.arxivId.replace(/[^a-zA-Z0-9]/g, '');
  const key = `${firstAuthor || 'arxiv'}${p.year}_${idSlug.slice(-5)}`;
  const bibAuthors = p.authors.slice(0, 8).join(' and ') + (p.authors.length > 8 ? ' and others' : '');
  const safeTitle = p.title.replace(/[{}]/g, '');

  const bibtex = [
    `@article{${key},`,
    `  title={${safeTitle}},`,
    `  author={${bibAuthors}},`,
    `  year={${p.year}},`,
    `  journal={${p.venue ? p.venue : `arXiv preprint arXiv:${p.arxivId}`}},`,
    `  eprint={${p.arxivId}},`,
    `  archivePrefix={arXiv},`,
    `  url={${p.absUrl}}`,
    `}`,
  ].join('\n');

  const apaAuthors =
    p.authors.length <= 3
      ? p.authors.join(', ')
      : `${p.authors.slice(0, 3).join(', ')}, et al.`;
  const venuePart = p.venue ? `${p.venue}. ` : '';
  const apa = `${apaAuthors} (${p.year}). ${p.title}. ${venuePart}arXiv:${p.arxivId}. ${p.absUrl}`;

  return { bibtex, apa };
}

export function inferMatchedPhases(title: string, abstract: string, subjects: string[]): number[] {
  const text = `${title} ${abstract} ${subjects.join(' ')}`.toLowerCase();
  const scores = new Map<number, number>();
  const add = (phase: number, pts: number) => scores.set(phase, (scores.get(phase) ?? 0) + pts);

  if (/\b(matrix|linear algebra|bayesian|probability|markov|mdp|stochastic|calculus|gradient|theorem|bound|convex)\b/.test(text)) add(1, 2);
  if (/\b(tabular|gradient boost|xgboost|catboost|random forest|svm|clustering|regression|classification|stat\.me|stat\.ap)\b/.test(text)) add(2, 2);
  if (/\b(backprop|optimization|adam|loss function|regularization|initialization|batch norm|layernorm|rmsnorm|residual)\b/.test(text)) add(3, 2);
  if (/\b(cnn|convolutional|vit|vision transformer|image|video|multimodal|vlm|cs\.cv|robotics|cs\.ro)\b/.test(text)) add(8, 2);
  if (/\b(diffusion|flow matching|score-based|generative image|denoising)\b/.test(text)) add(9, 3);
  if (/\b(tokenizer|tokenization|embedding|word2vec|subword|representation|cs\.cl)\b/.test(text)) add(5, 2);
  if (/\b(transformer|self-attention|multi-head|kv cache|rope|positional|context length|long-context)\b/.test(text)) add(7, 3);
  if (/\b(pretraining|scaling law|moe|mixture of experts|flashattention|llm architecture|foundation model)\b/.test(text)) add(10, 2);
  if (/\b(rag|retrieval|vector|bm25|rerank|memory|knowledge graph|grounding|fact-checking|verification|cs\.ir)\b/.test(text)) add(11, 3);
  if (/\b(fine-tun|lora|rlhf|dpo|grpo|alignment|steering|reinforcement learning|preference|policy)\b/.test(text)) add(12, 3);
  if (/\b(mcp|tool use|tool call|function call|protocol|skill|software engineering|cs\.se)\b/.test(text)) add(13, 3);
  if (/\b(agent|agentic|multi-agent|cs\.ma|planning|workflow|orchestrat|oversight|coworker|reasoning)\b/.test(text)) add(14, 3);
  if (/\b(quantiz|pruning|distillation|speculative decoding|vllm|inference|latency|throughput|serving|kv-cache)\b/.test(text)) add(15, 3);
  if (/\b(production|enterprise|governance|deployment|observability|cost|monitoring|scalable)\b/.test(text)) add(17, 2);
  if (/\b(eval|evaluation|benchmark|arena|red team|safety|honesty|refusal|jailbreak|hallucination|bias|audit)\b/.test(text)) add(18, 3);

  const ranked = Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 3)
    .map(([p]) => p);

  return ranked.length ? ranked : [14];
}

function makeFoundational(input: {
  arxivId: string;
  title: string;
  authors: string[];
  year: number;
  venue: string;
  subjects: string[];
  phases: number[];
  whyItMatters: string;
  abstract: string;
  figureUrl?: string;
  figureCaption?: string;
  figureSourceUrl?: string;
  figureCredit?: string;
}): ResearchPaper {
  const absUrl = `https://arxiv.org/abs/${input.arxivId}`;
  const pdfUrl = `https://arxiv.org/pdf/${input.arxivId}`;
  const { bibtex, apa } = buildCitations({
    arxivId: input.arxivId,
    title: input.title,
    authors: input.authors,
    year: input.year,
    venue: input.venue,
    absUrl,
  });
  return {
    id: `foundational:${input.arxivId}`,
    arxivId: input.arxivId,
    title: input.title,
    authors: input.authors,
    year: input.year,
    venue: input.venue,
    subjects: input.subjects,
    abstract: input.abstract,
    whyItMatters: input.whyItMatters,
    matchedPhases: input.phases,
    absUrl,
    pdfUrl,
    figureUrl: input.figureUrl,
    figureCaption: input.figureCaption,
    figureSourceUrl: input.figureSourceUrl,
    figureCredit: input.figureCredit,
    source: 'foundational',
    bibtex,
    apa,
  };
}

/** Curated seminal papers anchoring every phase in first-principles research. */
export const FOUNDATIONAL_PAPERS: ResearchPaper[] = [
  makeFoundational({
    arxivId: '1802.01528',
    title: 'The Matrix Calculus You Need For Deep Learning',
    authors: ['Terence Parr', 'Jeremy Howard'],
    year: 2018,
    venue: 'arXiv Tutorial',
    subjects: ['cs.LG', 'math.HO'],
    phases: [0, 1],
    whyItMatters: 'Derives vector/matrix Jacobians and reverse-mode differentiation cleanly without hand-waving.',
    abstract: 'Explains all matrix calculus needed to understand neural network training, from scalar derivatives to Jacobian matrix chain rules.',
  }),
  makeFoundational({
    arxivId: '1502.05767',
    title: 'Automatic Differentiation in Machine Learning: a Survey',
    authors: ['Atilim Gunes Baydin', 'Barak A. Pearlmutter', 'Alexey Andreyevich Radul', 'Jeffrey Mark Siskind'],
    year: 2018,
    venue: 'JMLR',
    subjects: ['cs.SC', 'cs.LG'],
    phases: [1, 3],
    whyItMatters: 'Clarifies why reverse-mode autodiff is not symbolic or numerical differentiation, and why it scales to millions of weights.',
    abstract: 'Surveys forward- and reverse-mode automatic differentiation, computational graphs, and tape-based implementations behind PyTorch and JAX.',
  }),
  makeFoundational({
    arxivId: '1603.02754',
    title: 'XGBoost: A Scalable Tree Boosting System',
    authors: ['Tianqi Chen', 'Carlos Guestrin'],
    year: 2016,
    venue: 'KDD 2016',
    subjects: ['cs.LG'],
    phases: [2],
    whyItMatters: 'Introduces second-order gradient boosting, sparsity-aware split finding, and regularized tree objectives still dominant on tabular data.',
    abstract: 'Presents an end-to-end scalable tree boosting system combining weighted quantile sketch and cache-aware block access.',
  }),
  makeFoundational({
    arxivId: '1706.09516',
    title: 'CatBoost: unbiased boosting with categorical features',
    authors: ['Liudmila Prokhorenkova', 'Gleb Gusev', 'Aleksandr Vorobev', 'Anna Veronika Dorogush', 'Andrey Gulin'],
    year: 2018,
    venue: 'NeurIPS 2018',
    subjects: ['cs.LG'],
    phases: [2],
    whyItMatters: 'Solves prediction shift and target leakage in gradient boosting via ordered target statistics and oblivious trees.',
    abstract: 'Introduces ordered boosting and a principled algorithm for processing categorical features without target leakage.',
  }),
  makeFoundational({
    arxivId: '1412.6980',
    title: 'Adam: A Method for Stochastic Optimization',
    authors: ['Diederik P. Kingma', 'Jimmy Ba'],
    year: 2015,
    venue: 'ICLR 2015',
    subjects: ['cs.LG'],
    phases: [3, 4],
    whyItMatters: 'Combines first- and second-moment adaptive estimates with bias correction — the backbone of AdamW in modern LLM training.',
    abstract: 'Proposes an efficient first-order gradient-based optimizer of stochastic objective functions based on adaptive lower-order moments.',
  }),
  makeFoundational({
    arxivId: '1512.03385',
    title: 'Deep Residual Learning for Image Recognition',
    authors: ['Kaiming He', 'Xiangyu Zhang', 'Shaoqing Ren', 'Jian Sun'],
    year: 2016,
    venue: 'CVPR 2016',
    subjects: ['cs.CV'],
    phases: [3, 4, 8],
    whyItMatters: 'Introduced the residual stream $y = x + F(x)$, enabling unobstructed gradient flow in deep CNNs and Transformers alike.',
    abstract: 'Formulates layers as learning residual functions with reference to the layer inputs, making very deep networks dramatically easier to optimize.',
    figureUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b3/ResNet_block.svg',
    figureCaption: 'Residual block showing identity shortcut $x + F(x)$ vs $1\\times 1$ projection shortcut.',
    figureSourceUrl: 'https://commons.wikimedia.org/wiki/File:ResNet_block.svg',
    figureCredit: 'Zhang, Lipton, Li & Smola (D2L) · CC BY-SA 4.0',
  }),
  makeFoundational({
    arxivId: '1301.3781',
    title: 'Efficient Estimation of Word Representations in Vector Space',
    authors: ['Tomas Mikolov', 'Kai Chen', 'Greg Corrado', 'Jeffrey Dean'],
    year: 2013,
    venue: 'ICLR 2013',
    subjects: ['cs.CL'],
    phases: [5, 6],
    whyItMatters: 'Demonstrated that dense learned embeddings capture syntactic and semantic geometry through simple dot-product objectives.',
    abstract: 'Introduces CBOW and Skip-gram architectures for computing continuous distributed vector representations of words at scale.',
    figureUrl: 'https://upload.wikimedia.org/wikipedia/commons/d/dd/Continuous_Bag_of_Words_model_%28CBOW%29.svg',
    figureCaption: 'Continuous Bag-of-Words (CBOW) model predicting a center word from surrounding context tokens.',
    figureSourceUrl: 'https://commons.wikimedia.org/wiki/File:Continuous_Bag_of_Words_model_(CBOW).svg',
    figureCredit: 'Zhang, Lipton, Li & Smola (D2L) · CC BY-SA 4.0',
  }),
  makeFoundational({
    arxivId: '1508.07909',
    title: 'Neural Machine Translation of Rare Words with Subword Units',
    authors: ['Rico Sennrich', 'Barry Haddow', 'Alexandra Birch'],
    year: 2016,
    venue: 'ACL 2016',
    subjects: ['cs.CL'],
    phases: [5, 6],
    whyItMatters: 'Adapted Byte Pair Encoding (BPE) into open-vocabulary subword tokenization used by GPT, Claude, and LLaMA.',
    abstract: 'Encodes rare and unknown words as sequences of subword units via Byte Pair Encoding so fixed vocabularies handle arbitrary text.',
  }),
  makeFoundational({
    arxivId: '1706.03762',
    title: 'Attention Is All You Need',
    authors: ['Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar', 'Jakob Uszkoreit', 'Llion Jones', 'Aidan N. Gomez', 'Lukasz Kaiser', 'Illia Polosukhin'],
    year: 2017,
    venue: 'NeurIPS 2017',
    subjects: ['cs.CL', 'cs.LG'],
    phases: [7, 10],
    whyItMatters: 'Replaces recurrence entirely with scaled dot-product multi-head self-attention, defining modern sequence modeling.',
    abstract: 'Proposes the Transformer architecture based solely on attention mechanisms, enabling parallel training and superior sequence modeling.',
    figureUrl: 'https://upload.wikimedia.org/wikipedia/commons/8/8f/The-Transformer-model-architecture.png',
    figureCaption: 'Original Encoder–Decoder Transformer architecture with Multi-Head Attention and Add & Norm stacks.',
    figureSourceUrl: 'https://commons.wikimedia.org/wiki/File:The-Transformer-model-architecture.png',
    figureCredit: 'After Vaswani et al. (2017) · Wikimedia Commons CC BY-SA 3.0',
  }),
  makeFoundational({
    arxivId: '1810.04805',
    title: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
    authors: ['Jacob Devlin', 'Ming-Wei Chang', 'Kenton Lee', 'Kristina Toutanova'],
    year: 2019,
    venue: 'NAACL 2019',
    subjects: ['cs.CL'],
    phases: [5, 7],
    whyItMatters: 'Introduced Masked Language Modeling (MLM) and deep bidirectional Transformer encoders that reshaped representation learning and fine-tuning.',
    abstract: 'Pre-trains deep bidirectional representations from unlabeled text by jointly conditioning on both left and right context in all layers.',
    figureUrl: 'https://upload.wikimedia.org/wikipedia/commons/c/c9/BERT_encoder-only_attention.svg',
    figureCaption: 'BERT deep bidirectional encoder-only attention compared with unidirectional autoregressive models.',
    figureSourceUrl: 'https://commons.wikimedia.org/wiki/File:BERT_encoder-only_attention.svg',
    figureCredit: 'Zhang, Lipton, Li & Smola (D2L) · CC BY-SA 4.0',
  }),
  makeFoundational({
    arxivId: '2104.09864',
    title: 'RoFormer: Enhanced Transformer with Rotary Position Embedding',
    authors: ['Jianlin Su', 'Yu Lu', 'Shengfeng Pan', 'Ahmed Murtadha', 'Bo Wen', 'Yunfeng Liu'],
    year: 2021,
    venue: 'Neurocomputing',
    subjects: ['cs.CL'],
    phases: [7, 10],
    whyItMatters: 'Encodes relative position by rotating Q and K vectors in complex planes — now standard across open-weight LLMs.',
    abstract: 'Introduces Rotary Position Embedding (RoPE) to inject relative positional dependency directly into self-attention inner products.',
  }),
  makeFoundational({
    arxivId: '2010.11929',
    title: 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale',
    authors: ['Alexey Dosovitskiy', 'Lucas Beyer', 'Alexander Kolesnikov', 'Dirk Weissenborn', 'Xiaohua Zhai', 'Thomas Unterthiner'],
    year: 2021,
    venue: 'ICLR 2021',
    subjects: ['cs.CV'],
    phases: [8],
    whyItMatters: 'Proved that splitting images into linear patch tokens lets a pure Transformer unify vision and language architectures.',
    abstract: 'Applies a standard Transformer directly to sequences of image patches, matching or beating CNNs when pre-trained at scale.',
    figureUrl: 'https://upload.wikimedia.org/wikipedia/commons/7/77/Vision_Transformer.svg',
    figureCaption: 'Vision Transformer (ViT) splitting an image into linear patch embeddings + [CLS] token fed into a Transformer encoder.',
    figureSourceUrl: 'https://commons.wikimedia.org/wiki/File:Vision_Transformer.svg',
    figureCredit: 'Zhang, Lipton, Li & Smola (D2L) · CC BY-SA 4.0',
  }),
  makeFoundational({
    arxivId: '2006.11239',
    title: 'Denoising Diffusion Probabilistic Models',
    authors: ['Jonathan Ho', 'Ajay Jain', 'Pieter Abbeel'],
    year: 2020,
    venue: 'NeurIPS 2020',
    subjects: ['cs.LG', 'stat.ML'],
    phases: [4, 8, 9],
    whyItMatters: 'Established the practical noise-prediction training objective behind modern image, audio, and video diffusion models.',
    abstract: 'Connects diffusion probabilistic models with denoising score matching to achieve high-fidelity sample synthesis.',
    figureUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Stable_Diffusion_architecture.png',
    figureCaption: 'Latent Diffusion pipeline pairing text conditioning, iterative U-Net denoising, and VAE latent decoding.',
    figureSourceUrl: 'https://commons.wikimedia.org/wiki/File:Stable_Diffusion_architecture.png',
    figureCredit: 'Wikimedia Commons · MIT License',
  }),
  makeFoundational({
    arxivId: '2205.14135',
    title: 'FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness',
    authors: ['Tri Dao', 'Daniel Y. Fu', 'Stefano Ermon', 'Atri Rudra', 'Christopher Ré'],
    year: 2022,
    venue: 'NeurIPS 2022',
    subjects: ['cs.LG'],
    phases: [7, 10, 15],
    whyItMatters: 'Makes exact attention $\\mathcal{O}(N)$ in HBM memory by tiling $Q, K, V$ inside GPU SRAM — a core systems lesson in hardware-aware ML.',
    abstract: 'Uses tiling and recomputation to reduce GPU HBM reads/writes, speeding up exact attention while enabling much longer contexts.',
  }),
  makeFoundational({
    arxivId: '2005.11401',
    title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
    authors: ['Patrick Lewis', 'Ethan Perez', 'Aleksandra Piktus', 'Fabio Petroni', 'Vladimir Karpukhin', 'Naman Goyal'],
    year: 2020,
    venue: 'NeurIPS 2020',
    subjects: ['cs.CL'],
    phases: [11],
    whyItMatters: 'Grounds parametric LLMs with non-parametric dense retrieval indices so factual knowledge can be updated and cited.',
    abstract: 'Combines pre-trained parametric sequence-to-sequence models with non-parametric dense Wikipedia retrieval for factual generation.',
    figureUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/14/RAG_diagram.svg',
    figureCaption: 'Retrieval-Augmented Generation workflow retrieving external evidence chunks before conditioned LLM generation.',
    figureSourceUrl: 'https://commons.wikimedia.org/wiki/File:RAG_diagram.svg',
    figureCredit: 'Turtlecrown · Wikimedia Commons CC BY-SA 4.0',
  }),
  makeFoundational({
    arxivId: '2106.09685',
    title: 'LoRA: Low-Rank Adaptation of Large Language Models',
    authors: ['Edward J. Hu', 'Yelong Shen', 'Phillip Wallis', 'Zeyuan Allen-Zhu', 'Yuanzhi Li', 'Shean Wang', 'Weizhu Chen'],
    year: 2022,
    venue: 'ICLR 2022',
    subjects: ['cs.CL'],
    phases: [11, 12],
    whyItMatters: 'Freezes base weights and trains tiny rank-decomposed adapters $\\Delta W = BA$ with zero extra inference latency after merge.',
    abstract: 'Reduces trainable parameters by orders of magnitude by injecting trainable low-rank decomposition matrices into Transformer layers.',
    figureUrl: 'https://upload.wikimedia.org/wikipedia/commons/2/2f/LoRA.svg',
    figureCaption: 'Low-Rank Adaptation keeping pretrained weights $W$ frozen while learning rank-$r$ matrices $A$ and $B$.',
    figureSourceUrl: 'https://commons.wikimedia.org/wiki/File:LoRA.svg',
    figureCredit: 'LauAI · Wikimedia Commons CC BY-SA 4.0',
  }),
  makeFoundational({
    arxivId: '2305.18290',
    title: 'Direct Preference Optimization: Your Language Model is Secretly a Reward Model',
    authors: ['Rafael Rafailov', 'Archit Sharma', 'Eric Mitchell', 'Stefano Ermon', 'Christopher D. Manning', 'Chelsea Finn'],
    year: 2023,
    venue: 'NeurIPS 2023',
    subjects: ['cs.LG'],
    phases: [12, 18],
    whyItMatters: 'Eliminates explicit reward-model PPO loops by optimizing preference pairs directly via a closed-form classification loss.',
    abstract: 'Derives a simple binary cross-entropy objective for aligning language models with human preferences without reinforcement learning instability.',
    figureUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b2/RLHF_diagram.svg',
    figureCaption: 'Preference alignment pipeline (SFT → reward modeling / preference optimization → aligned policy).',
    figureSourceUrl: 'https://commons.wikimedia.org/wiki/File:RLHF_diagram.svg',
    figureCredit: 'PopoDameron · Wikimedia Commons CC BY-SA 4.0',
  }),
  makeFoundational({
    arxivId: '2210.03629',
    title: 'ReAct: Synergizing Reasoning and Acting in Language Models',
    authors: ['Shunyu Yao', 'Jeffrey Zhao', 'Dian Yu', 'Nan Du', 'Izhak Shafran', 'Karthik Narasimhan', 'Yuan Cao'],
    year: 2023,
    venue: 'ICLR 2023',
    subjects: ['cs.CL', 'cs.AI'],
    phases: [13, 14],
    whyItMatters: 'Interleaves chain-of-thought reasoning traces with external tool actions and observations — the blueprint of modern tool-using agents.',
    abstract: 'Combines verbal reasoning traces and task-specific actions in an interleaved loop to ground reasoning and reduce hallucination.',
  }),
  makeFoundational({
    arxivId: '2309.06180',
    title: 'Efficient Memory Management for Large Language Model Serving with PagedAttention',
    authors: ['Woosuk Kwon', 'Zhuohan Li', 'Siyuan Zhuang', 'Ying Sheng', 'Lianmin Zheng', 'Cody Hao Yu', 'Joseph E. Gonzalez', 'Ion Stoica'],
    year: 2023,
    venue: 'SOSP 2023 (vLLM)',
    subjects: ['cs.LG', 'cs.DC'],
    phases: [15, 16, 17],
    whyItMatters: 'Applies OS virtual memory paging to KV caches, eliminating fragmentation and multiplying LLM serving throughput.',
    abstract: 'Introduces PagedAttention and vLLM to store non-contiguous KV-cache blocks with near-zero waste and flexible prefix sharing.',
  }),
  makeFoundational({
    arxivId: '2306.05685',
    title: 'Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena',
    authors: ['Lianmin Zheng', 'Wei-Lin Chiang', 'Ying Sheng', 'Siyuan Zhuang', 'Zhanghao Wu', 'Yonghao Zhuang', 'Ion Stoica'],
    year: 2023,
    venue: 'NeurIPS 2023',
    subjects: ['cs.CL', 'cs.AI'],
    phases: [18, 19],
    whyItMatters: 'Formalizes pairwise preference arenas, rubric judging, and failure modes (position/verbosity bias) in automated AI evaluation.',
    abstract: 'Examines using strong LLMs as automated judges against human preferences and introduces MT-Bench and Chatbot Arena evaluation.',
  }),
];

export function getFoundationalPapers(phase?: number): ResearchPaper[] {
  if (typeof phase === 'number' && !Number.isNaN(phase)) {
    return FOUNDATIONAL_PAPERS.filter((p) => p.matchedPhases.includes(phase));
  }
  return FOUNDATIONAL_PAPERS;
}

/**
 * Parses https://arxiv.org/list/<cat>/new HTML (first dl#articles = New submissions).
 * Verified against live DOM structure: dl#articles[0] -> adjacent dt/dd pairs.
 */
export function parseArxivNewHtml(html: string, category = 'cs.AI', limit = 40): {
  listingDate: string;
  totalNew: number;
  papers: ResearchPaper[];
} {
  const dateMatch = html.match(/Showing new listings for\s+([^<]+)/i);
  const listingDate = dateMatch ? stripTags(dateMatch[1]) : 'Latest arXiv listings';

  // Extract the FIRST <dl id='articles'> or <dl id="articles"> block (= New submissions)
  const dlMatch = html.match(/<dl[^>]*id=['"]articles['"][^>]*>([\s\S]*?)<\/dl>/i);
  const block = dlMatch ? dlMatch[1] : html;

  const dtMatches = Array.from(block.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>/gi)).map((m) => m[1]);
  const ddMatches = Array.from(block.matchAll(/<dd[^>]*>([\s\S]*?)<\/dd>/gi)).map((m) => m[1]);
  const totalNew = Math.min(dtMatches.length, ddMatches.length);
  const count = Math.min(totalNew, limit);

  const papers: ResearchPaper[] = [];

  for (let i = 0; i < count; i++) {
    const dt = dtMatches[i];
    const dd = ddMatches[i];

    const idMatch = dt.match(/href=['"]\/abs\/([^'"]+)['"]/i) || dt.match(/arXiv:([0-9]{4}\.[0-9]{4,5}(?:v\d+)?)/i);
    if (!idMatch) continue;
    const arxivId = idMatch[1].trim();
    const absUrl = `https://arxiv.org/abs/${arxivId}`;
    const pdfUrl = `https://arxiv.org/pdf/${arxivId}`;
    const htmlLinkMatch = dt.match(/href=['"](https:\/\/arxiv\.org\/html\/[^'"]+)['"]/i);
    const htmlUrl = htmlLinkMatch ? htmlLinkMatch[1] : undefined;

    const titleMatch = dd.match(/<div[^>]*class=['"][^'"]*list-title[^'"]*['"][^>]*>([\s\S]*?)<\/div>/i);
    const rawTitle = titleMatch
      ? titleMatch[1].replace(/<span[^>]*class=['"][^'"]*descriptor[^'"]*['"][^>]*>[\s\S]*?<\/span>/gi, '')
      : arxivId;
    const title = stripTags(rawTitle).replace(/^Title:\s*/i, '');

    const authorsMatch = dd.match(/<div[^>]*class=['"][^'"]*list-authors[^'"]*['"][^>]*>([\s\S]*?)<\/div>/i);
    const authors: string[] = [];
    if (authorsMatch) {
      for (const a of authorsMatch[1].matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)) {
        const name = stripTags(a[1]);
        if (name) authors.push(name);
      }
    }

    const subjMatch = dd.match(/<div[^>]*class=['"][^'"]*list-subjects[^'"]*['"][^>]*>([\s\S]*?)<\/div>/i);
    const rawSubj = subjMatch
      ? subjMatch[1].replace(/<span[^>]*class=['"][^'"]*descriptor[^'"]*['"][^>]*>[\s\S]*?<\/span>/gi, '')
      : category;
    const subjects = stripTags(rawSubj)
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    const absMatch = dd.match(/<p[^>]*class=['"][^'"]*mathjax[^'"]*['"][^>]*>([\s\S]*?)<\/p>/i);
    const abstract = absMatch ? stripTags(absMatch[1]) : '';

    // Extract 4-digit year from YYMM.NNNNN arXiv ID (e.g. 2612.27260 -> 2026)
    const yy = Number.parseInt(arxivId.slice(0, 2), 10);
    const year = !Number.isNaN(yy) && yy >= 7 && yy <= 99 ? 2000 + yy : new Date().getFullYear();

    const matchedPhases = inferMatchedPhases(title, abstract, subjects);
    const { bibtex, apa } = buildCitations({
      arxivId,
      title,
      authors: authors.length ? authors : ['Unknown'],
      year,
      absUrl,
    });

    papers.push({
      id: `arxiv:${arxivId}`,
      arxivId,
      title,
      authors,
      year,
      subjects,
      abstract,
      matchedPhases,
      absUrl,
      pdfUrl,
      htmlUrl,
      source: 'arxiv-live',
      bibtex,
      apa,
    });
  }

  return { listingDate, totalNew, papers };
}

interface CacheStore {
  byCategory: Record<string, ArxivFeedResponse>;
}

function readCache(cachePath: string): CacheStore {
  try {
    if (fs.existsSync(cachePath) && fs.statSync(cachePath).isFile()) {
      const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (parsed && typeof parsed.byCategory === 'object') return parsed as CacheStore;
    }
  } catch {
    // ignore corrupt cache
  }
  return { byCategory: {} };
}

function writeCache(cachePath: string, store: CacheStore) {
  try {
    fs.writeFileSync(cachePath, JSON.stringify(store, null, 2) + '\n', 'utf8');
  } catch {
    // non-fatal
  }
}

export async function fetchArxivNewPapers(
  workspaceRoot: string,
  rawCategory = 'cs.AI',
  forceRefresh = false
): Promise<ArxivFeedResponse> {
  const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'cs.AI';
  const sourceUrl = `https://arxiv.org/list/${category}/new`;
  const cachePath = path.join(workspaceRoot, 'papers-cache.json');
  const store = readCache(cachePath);
  const existing = store.byCategory[category];

  if (!forceRefresh && existing) {
    const age = Date.now() - Date.parse(existing.fetchedAt || '');
    if (Number.isFinite(age) && age < CACHE_TTL_MS && existing.papers.length > 0) {
      return { ...existing, cached: true };
    }
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(sourceUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'ai-engineering-study-studio/2.0 (local study workspace)',
        Accept: 'text/html',
      },
    });
    clearTimeout(timeout);

    if (!res.ok) throw new Error(`arXiv returned HTTP ${res.status}`);
    const html = await res.text();
    const parsed = parseArxivNewHtml(html, category, 40);

    const payload: ArxivFeedResponse = {
      category,
      sourceUrl,
      listingDate: parsed.listingDate,
      fetchedAt: new Date().toISOString(),
      cached: false,
      totalNew: parsed.totalNew,
      papers: parsed.papers,
    };

    store.byCategory[category] = payload;
    writeCache(cachePath, store);
    return payload;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch arXiv';
    if (existing && existing.papers.length > 0) {
      return { ...existing, cached: true, offlineFallback: true, error: msg };
    }
    return {
      category,
      sourceUrl,
      listingDate: 'Offline (unable to reach arxiv.org)',
      fetchedAt: new Date().toISOString(),
      cached: false,
      offlineFallback: true,
      error: msg,
      totalNew: 0,
      papers: [],
    };
  }
}
