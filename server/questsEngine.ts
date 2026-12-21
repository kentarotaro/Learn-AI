import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { resolvePythonExecutable } from './playgroundRunner.ts';
import { DSA_PROBLEM_BANK } from './dsaProblems.ts';

export type QuestDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface QuestTestCase {
  name: string;
  inputPreview: string;
  /** Python expression evaluated inside the grader to produce kwargs or args tuple */
  argsExpr: string;
  expectedExpr: string;
  hidden?: boolean;
  tol?: number;
}

export interface QuestLevel {
  id: string;
  level: number;
  worldId: string;
  track?: 'ai-quest' | 'dsa-pattern';
  pattern?: string;
  leetcodeNum?: number;
  sourceCredit?: string;
  title: string;
  difficulty: QuestDifficulty;
  xp: number;
  phaseNumber: number;
  lessonLink: string;
  summary: string;
  prompt: string;
  constraints: string[];
  functionName: string;
  starterCode: string;
  hints: string[];
  examples: Array<{ input: string; output: string; note?: string }>;
  testCases: QuestTestCase[];
}

export interface QuestWorld {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  phasesLabel: string;
  accentTone: 'feature' | 'processing' | 'model' | 'serving';
}

export interface QuestCaseVerdict {
  index: number;
  name: string;
  hidden: boolean;
  passed: boolean;
  inputPreview: string;
  expected: string;
  actual: string;
  stdout: string;
  error?: string;
  durationMs: number;
}

export interface QuestGradeResult {
  ok: boolean;
  mode: 'sample' | 'submit';
  levelId: string;
  passedCount: number;
  totalCount: number;
  allPassed: boolean;
  durationMs: number;
  compileError?: string;
  cases: QuestCaseVerdict[];
  newlyCleared?: boolean;
  xpAwarded?: number;
}

export const QUEST_WORLDS: QuestWorld[] = [
  {
    id: 'math-shoal',
    order: 1,
    name: 'Math & Tensor Shoal',
    subtitle: 'Vectors, matrices, normalization, and numerical stability',
    phasesLabel: 'Phases 1–2',
    accentTone: 'feature',
  },
  {
    id: 'neural-valley',
    order: 2,
    name: 'Neural Core Valley',
    subtitle: 'Autodiff gradients, losses, RMSNorm, and BPE subwords',
    phasesLabel: 'Phases 3–6',
    accentTone: 'processing',
  },
  {
    id: 'transformer-peaks',
    order: 3,
    name: 'Transformer Peaks',
    subtitle: 'Causal masking, scaled dot-product attention, RoPE, and sampling',
    phasesLabel: 'Phases 7–10',
    accentTone: 'model',
  },
  {
    id: 'agent-summit',
    order: 4,
    name: 'RAG & Agent Summit',
    subtitle: 'Hybrid search, rank fusion, MCP tool validation, and Macro-F1',
    phasesLabel: 'Phases 11–18',
    accentTone: 'serving',
  },
];

export const QUEST_LEVELS: QuestLevel[] = [
  // ================= WORLD 1: MATH & TENSOR SHOAL =================
  {
    id: 'lv-01-dot-cosine',
    level: 1,
    worldId: 'math-shoal',
    title: 'Dot Product & Cosine Similarity',
    difficulty: 'Easy',
    xp: 100,
    phaseNumber: 1,
    lessonLink: '/curriculum/phases/01-math-foundations/01-linear-algebra-intuition',
    summary: 'Compute alignment between two embedding vectors $\\mathbf{a}, \\mathbf{b} \\in \\mathbb{R}^d$ from scratch.',
    prompt:
      'Implement `dot_and_cosine(a, b)` that takes two equal-length lists of floats $\\mathbf{a}, \\mathbf{b} \\in \\mathbb{R}^d$ and returns a tuple `(dot, cosine)`:\n$$\\mathbf{a} \\cdot \\mathbf{b} = \\sum_{i=1}^{d} a_i b_i, \\qquad \\cos(\\theta) = \\frac{\\mathbf{a} \\cdot \\mathbf{b}}{\\|\\mathbf{a}\\|_2 \\, \\|\\mathbf{b}\\|_2}$$\nIf either vector has zero norm ($\\|\\mathbf{a}\\|_2 = 0$ or $\\|\\mathbf{b}\\|_2 = 0$), return `0.0` for `cosine`.',
    constraints: ['$1 \\le \\operatorname{len}(a) = \\operatorname{len}(b) \\le 4096$', 'Avoid external ML libraries; standard `math` or `numpy` is fine.', 'Floating-point tolerance: $10^{-4}$.'],
    functionName: 'dot_and_cosine',
    starterCode: `import math\n\ndef dot_and_cosine(a: list[float], b: list[float]) -> tuple[float, float]:\n    """Return (dot_product, cosine_similarity) for two equal-length vectors."""\n    # TODO: compute dot product and L2 norms\n    pass\n`,
    hints: [
      'Dot product sums element-wise products: $\\sum_i a_i b_i$, e.g. `sum(x * y for x, y in zip(a, b))`.',
      'The $L_2$ norm is $\\|\\mathbf{a}\\|_2 = \\sqrt{\\sum_i a_i^2}$. Check for a zero denominator before dividing.',
    ],
    examples: [
      { input: 'a = [1, 0], b = [1, 0]', output: '(1.0, 1.0)', note: 'Identical direction $\\Rightarrow \\cos(\\theta) = 1.0$' },
      { input: 'a = [1, 0], b = [0, 2]', output: '(0.0, 0.0)', note: 'Orthogonal vectors $\\Rightarrow \\mathbf{a}\\cdot\\mathbf{b} = 0,\\; \\cos(\\theta) = 0$' },
    ],
    testCases: [
      { name: 'Parallel unit vectors', inputPreview: 'a=[1, 0], b=[1, 0]', argsExpr: '([1.0, 0.0], [1.0, 0.0])', expectedExpr: '[1.0, 1.0]' },
      { name: 'Orthogonal vectors', inputPreview: 'a=[1, 0], b=[0, 2]', argsExpr: '([1.0, 0.0], [0.0, 2.0])', expectedExpr: '[0.0, 0.0]' },
      { name: 'Opposite direction', inputPreview: 'a=[3, 4], b=[-3, -4]', argsExpr: '([3.0, 4.0], [-3.0, -4.0])', expectedExpr: '[-25.0, -1.0]', hidden: true },
      { name: 'Zero vector safety', inputPreview: 'a=[0, 0, 0], b=[1, 2, 3]', argsExpr: '([0.0, 0.0, 0.0], [1.0, 2.0, 3.0])', expectedExpr: '[0.0, 0.0]', hidden: true },
    ],
  },
  {
    id: 'lv-02-matmul',
    level: 2,
    worldId: 'math-shoal',
    title: 'Matrix Multiplication Kernel',
    difficulty: 'Easy',
    xp: 120,
    phaseNumber: 1,
    lessonLink: '/curriculum/phases/01-math-foundations/02-vectors-matrices-operations',
    summary: 'Multiply two 2D matrices $A \\in \\mathbb{R}^{m \\times k}$ and $B \\in \\mathbb{R}^{k \\times n}$ without calling `@` or `np.matmul`.',
    prompt:
      'Implement `matmul(A, B)` for 2D lists of floats $A \\in \\mathbb{R}^{m \\times k}$ and $B \\in \\mathbb{R}^{k \\times n}$. Return the product $C = AB \\in \\mathbb{R}^{m \\times n}$ where:\n$$C_{ij} = \\sum_{p=1}^{k} A_{ip} B_{pj}$$',
    constraints: ['$1 \\le m, k, n \\le 64$', 'Inner dimensions always match: `len(A[0]) == len(B)`.', 'Return nested Python lists of floats.'],
    functionName: 'matmul',
    starterCode: `def matmul(A: list[list[float]], B: list[list[float]]) -> list[list[float]]:\n    """Multiply matrix A (m x k) by B (k x n) and return (m x n) list of lists."""\n    # TODO: write the triple-loop or row-column dot product\n    pass\n`,
    hints: [
      'Output element $C_{ij}$ is the dot product of row $i$ of $A$ and column $j$ of $B$.',
      'Pre-allocate `C = [[0.0] * n for _ in range(m)]` where $m = \\operatorname{len}(A)$, $k = \\operatorname{len}(B)$, and $n = \\operatorname{len}(B[0])$.',
    ],
    examples: [
      { input: 'A = [[1, 2], [3, 4]], B = [[5, 6], [7, 8]]', output: '[[19.0, 22.0], [43.0, 50.0]]' },
    ],
    testCases: [
      { name: '2x2 square', inputPreview: '[[1,2],[3,4]] @ [[5,6],[7,8]]', argsExpr: '([[1, 2], [3, 4]], [[5, 6], [7, 8]])', expectedExpr: '[[19.0, 22.0], [43.0, 50.0]]' },
      { name: 'Rectangular 2x3 by 3x1', inputPreview: '[[1,0,2],[-1,3,1]] @ [[3],[2],[1]]', argsExpr: '([[1, 0, 2], [-1, 3, 1]], [[3], [2], [1]])', expectedExpr: '[[5.0], [4.0]]' },
      { name: 'Identity matrix', inputPreview: 'I_3 @ B', argsExpr: '([[1,0,0],[0,1,0],[0,0,1]], [[2,5],[-1,0],[4,3]])', expectedExpr: '[[2.0, 5.0], [-1.0, 0.0], [4.0, 3.0]]', hidden: true },
    ],
  },
  {
    id: 'lv-03-standardize',
    level: 3,
    worldId: 'math-shoal',
    title: 'Z-Score Feature Standardizer',
    difficulty: 'Easy',
    xp: 120,
    phaseNumber: 2,
    lessonLink: '/curriculum/phases/02-ml-fundamentals/01-what-is-machine-learning',
    summary: 'Zero-mean, unit-variance feature scaling with constant-column protection.',
    prompt:
      'Implement `standardize(X)` for a 2D matrix $X \\in \\mathbb{R}^{N \\times D}$. Standardize each feature column $j$ using its population mean $\\mu_j$ and population standard deviation $\\sigma_j$:\n$$z_{ij} = \\frac{x_{ij} - \\mu_j}{\\sigma_j}, \\qquad \\sigma_j = \\sqrt{\\frac{1}{N} \\sum_{i=1}^{N} (x_{ij} - \\mu_j)^2}$$\nIf $\\sigma_j = 0$ (constant column), set all values in column $j$ to `0.0`.',
    constraints: ['$N \\ge 1,\\; D \\ge 1$', 'Use population standard deviation $\\sigma_j = \\sqrt{\\frac{1}{N}\\sum_i (x_{ij} - \\mu_j)^2}$.', 'Do not mutate input `X` in place.'],
    functionName: 'standardize',
    starterCode: `import math\n\ndef standardize(X: list[list[float]]) -> list[list[float]]:\n    """Standardize each feature column to mean 0, std 1 (0.0 if constant column)."""\n    # TODO: compute per-column mean and population std\n    pass\n`,
    hints: [
      'Iterate per column `j` in `range(len(X[0]))` to collect `col = [row[j] for row in X]`.',
      'Guard against $\\sigma_j = 0$ so you never divide by zero on constant features.',
    ],
    examples: [
      { input: 'X = [[1, 5], [3, 5]]', output: '[[-1.0, 0.0], [1.0, 0.0]]', note: 'Column $1$ is constant ($\\sigma_1 = 0$) $\\Rightarrow 0.0$' },
    ],
    testCases: [
      { name: 'Simple + constant column', inputPreview: '[[1, 5], [3, 5]]', argsExpr: '([[1.0, 5.0], [3.0, 5.0]],)', expectedExpr: '[[-1.0, 0.0], [1.0, 0.0]]' },
      { name: '3 samples', inputPreview: '[[0], [2], [4]]', argsExpr: '([[0.0], [2.0], [4.0]],)', expectedExpr: '[[-1.22474487], [0.0], [1.22474487]]' },
      { name: 'Negative values', inputPreview: '[[-10, 2], [10, 6]]', argsExpr: '([[-10.0, 2.0], [10.0, 6.0]],)', expectedExpr: '[[-1.0, -1.0], [1.0, 1.0]]', hidden: true },
    ],
  },
  {
    id: 'lv-04-stable-softmax',
    level: 4,
    worldId: 'math-shoal',
    title: 'Numerically Stable Softmax',
    difficulty: 'Medium',
    xp: 150,
    phaseNumber: 1,
    lessonLink: '/curriculum/phases/01-math-foundations/06-probability-and-distributions',
    summary: 'Convert raw logits to probabilities without float64 overflow on extreme logits.',
    prompt:
      'Implement `stable_softmax(logits)` to convert logits $\\mathbf{z} \\in \\mathbb{R}^K$ into a probability distribution summing to $1$:\n$$\\operatorname{softmax}(\\mathbf{z})_i = \\frac{e^{z_i - m}}{\\sum_{j=1}^{K} e^{z_j - m}}, \\qquad m = \\max_j z_j$$\nMust not overflow even when `logits` is `[1000.0, 1001.0, 1002.0]` or `[-1000.0, -999.0]`.',
    constraints: ['$1 \\le K \\le 10000$', 'Output probabilities must sum to $1.0$ within $10^{-5}$.', 'Must handle large positive and negative logits without overflow or underflow.'],
    functionName: 'stable_softmax',
    starterCode: `import math\n\ndef stable_softmax(logits: list[float]) -> list[float]:\n    """Return numerically stable softmax probabilities for a 1D list of logits."""\n    # TODO: shift logits by max(logits) before calling math.exp\n    pass\n`,
    hints: [
      'Subtracting $m = \\max_j z_j$ leaves softmax mathematically identical: $\\frac{e^{z_i - m}}{\\sum_j e^{z_j - m}}$.',
      'Because $z_i - m \\le 0$, every term $e^{z_i - m} \\in (0, 1]$ can never overflow `float64`.',
    ],
    examples: [
      { input: 'logits = [1.0, 1.0]', output: '[0.5, 0.5]' },
      { input: 'logits = [1000.0, 1001.0]', output: '[0.26894, 0.73106]' },
    ],
    testCases: [
      { name: 'Uniform logits', inputPreview: '[1.0, 1.0]', argsExpr: '([1.0, 1.0],)', expectedExpr: '[0.5, 0.5]' },
      { name: 'Overflow trap [1000, 1001]', inputPreview: '[1000.0, 1001.0]', argsExpr: '([1000.0, 1001.0],)', expectedExpr: '[0.26894142, 0.73105858]' },
      { name: 'Underflow trap [-1000, -998]', inputPreview: '[-1000.0, -998.0]', argsExpr: '([-1000.0, -998.0],)', expectedExpr: '[0.11920292, 0.88079708]', hidden: true },
    ],
  },

  // ================= WORLD 2: NEURAL CORE VALLEY =================
  {
    id: 'lv-05-autodiff-neuron',
    level: 5,
    worldId: 'neural-valley',
    title: 'Reverse-Mode Autodiff Step',
    difficulty: 'Medium',
    xp: 180,
    phaseNumber: 1,
    lessonLink: '/curriculum/phases/01-math-foundations/05-chain-rule-and-automatic-differentiation',
    summary: 'Compute forward loss and exact analytical gradients via the chain rule.',
    prompt:
      'Given scalar inputs $x, w, b, y \\in \\mathbb{R}$, consider a single ReLU neuron with squared error loss:\n$$z = w x + b, \\qquad a = \\max(0, z), \\qquad \\mathcal{L} = (a - y)^2$$\nImplement `neuron_grad(x, w, b, y)` returning $(\\mathcal{L}, \\frac{\\partial \\mathcal{L}}{\\partial w}, \\frac{\\partial \\mathcal{L}}{\\partial b})$. For $z \\le 0$, treat $\\frac{\\partial a}{\\partial z} = 0$.',
    constraints: ['All inputs are floats.', 'Return a 3-tuple of floats: $(\\mathcal{L}, \\frac{\\partial \\mathcal{L}}{\\partial w}, \\frac{\\partial \\mathcal{L}}{\\partial b})$.'],
    functionName: 'neuron_grad',
    starterCode: `def neuron_grad(x: float, w: float, b: float, y: float) -> tuple[float, float, float]:\n    """Forward pass and backward gradients (L, dL/dw, dL/db) for L = (ReLU(wx+b) - y)^2."""\n    # TODO: forward pass -> local derivatives -> chain rule backward pass\n    pass\n`,
    hints: [
      'Upstream gradient from $\\mathcal{L} = (a - y)^2$ is $\\frac{\\partial \\mathcal{L}}{\\partial a} = 2(a - y)$.',
      'Through ReLU: $\\frac{\\partial a}{\\partial z} = \\mathbf{1}[z > 0]$, so $\\frac{\\partial \\mathcal{L}}{\\partial z} = \\frac{\\partial \\mathcal{L}}{\\partial a} \\cdot \\frac{\\partial a}{\\partial z}$.',
      'Finally, $\\frac{\\partial \\mathcal{L}}{\\partial w} = \\frac{\\partial \\mathcal{L}}{\\partial z} \\cdot x$ and $\\frac{\\partial \\mathcal{L}}{\\partial b} = \\frac{\\partial \\mathcal{L}}{\\partial z}$.',
    ],
    examples: [
      { input: 'x=2.0, w=1.5, b=-1.0, y=1.0', output: '(1.0, 4.0, 2.0)', note: '$z = 2.0,\\; a = 2.0,\\; \\mathcal{L} = 1.0,\\; \\frac{\\partial \\mathcal{L}}{\\partial a} = 2.0$' },
      { input: 'x=2.0, w=-1.0, b=0.0, y=1.0', output: '(1.0, 0.0, 0.0)', note: 'Dead ReLU ($z = -2.0 \\le 0$) blocks gradient flow' },
    ],
    testCases: [
      { name: 'Active ReLU', inputPreview: 'x=2, w=1.5, b=-1, y=1', argsExpr: '(2.0, 1.5, -1.0, 1.0)', expectedExpr: '[1.0, 4.0, 2.0]' },
      { name: 'Dead ReLU zone', inputPreview: 'x=2, w=-1, b=0, y=1', argsExpr: '(2.0, -1.0, 0.0, 1.0)', expectedExpr: '[1.0, 0.0, 0.0]' },
      { name: 'Exact match zero loss', inputPreview: 'x=3, w=2, b=1, y=7', argsExpr: '(3.0, 2.0, 1.0, 7.0)', expectedExpr: '[0.0, 0.0, 0.0]', hidden: true },
    ],
  },
  {
    id: 'lv-06-cross-entropy',
    level: 6,
    worldId: 'neural-valley',
    title: 'Cross-Entropy Loss (Log-Softmax)',
    difficulty: 'Medium',
    xp: 160,
    phaseNumber: 3,
    lessonLink: '/curriculum/phases/03-deep-learning-core/01-neural-networks-from-scratch',
    summary: 'Compute mean batch cross-entropy loss directly from raw logits and class IDs.',
    prompt:
      'Implement `cross_entropy_loss(logits_batch, targets)` where `logits_batch` has shape $(B, C)$ and `targets` contains integer class indices $0 \\le y_b < C$. Return the mean negative log-likelihood via the log-sum-exp trick:\n$$\\mathcal{L} = \\frac{1}{B} \\sum_{b=1}^{B} \\left[ m_b + \\log\\!\\left(\\sum_{c=1}^{C} e^{z_{b,c} - m_b}\\right) - z_{b, y_b} \\right], \\qquad m_b = \\max_c z_{b,c}$$',
    constraints: ['$1 \\le B \\le 256,\\; 2 \\le C \\le 1000$', 'Must remain numerically stable for large logits.'],
    functionName: 'cross_entropy_loss',
    starterCode: `import math\n\ndef cross_entropy_loss(logits_batch: list[list[float]], targets: list[int]) -> float:\n    """Compute mean cross-entropy loss over a batch of raw logits."""\n    # TODO: use log_softmax(row)[target] = (z_y - m) - log(sum(exp(z_j - m)))\n    pass\n`,
    hints: [
      'For one row $\\mathbf{z}$ and target $y$: let $m = \\max(\\mathbf{z})$ and $\\operatorname{LSE}(\\mathbf{z}) = m + \\log\\sum_j e^{z_j - m}$.',
      'The sample loss is $\\operatorname{LSE}(\\mathbf{z}) - z_y$. Average across all $B$ samples in the batch.',
    ],
    examples: [
      { input: 'logits=[[0.0, 0.0]], targets=[0]', output: '0.693147', note: '$-\\log(0.5) = \\ln 2 \\approx 0.693147$' },
    ],
    testCases: [
      { name: 'Uniform 2-class', inputPreview: '[[0,0]], [0]', argsExpr: '([[0.0, 0.0]], [0])', expectedExpr: '0.69314718' },
      { name: 'Confident batch', inputPreview: '[[10,0],[0,10]], [0,1]', argsExpr: '([[10.0, 0.0], [0.0, 10.0]], [0, 1])', expectedExpr: '0.00004540' },
      { name: 'Large logit stability', inputPreview: '[[1000,1000]], [1]', argsExpr: '([[1000.0, 1000.0]], [1])', expectedExpr: '0.69314718', hidden: true },
    ],
  },
  {
    id: 'lv-07-rmsnorm',
    level: 7,
    worldId: 'neural-valley',
    title: 'RMSNorm Layer (LLaMA Style)',
    difficulty: 'Medium',
    xp: 180,
    phaseNumber: 7,
    lessonLink: '/curriculum/phases/07-transformers-deep-dive/01-transformer-architecture',
    summary: 'Implement Root Mean Square Layer Normalization used in modern LLMs.',
    prompt:
      'Implement `rms_norm(x, weight, eps=1e-6)` for a hidden vector $\\mathbf{x} \\in \\mathbb{R}^d$ and learnable scale vector $\\mathbf{w} \\in \\mathbb{R}^d$:\n$$\\operatorname{RMS}(\\mathbf{x}) = \\sqrt{\\frac{1}{d}\\sum_{i=1}^{d} x_i^2 + \\varepsilon}, \\qquad y_i = \\frac{x_i}{\\operatorname{RMS}(\\mathbf{x})} \\cdot w_i$$',
    constraints: ['$1 \\le d \\le 4096$', 'Default $\\varepsilon = 10^{-6}$.'],
    functionName: 'rms_norm',
    starterCode: `import math\n\ndef rms_norm(x: list[float], weight: list[float], eps: float = 1e-6) -> list[float]:\n    """Apply RMSNorm to 1D vector x with scale vector weight."""\n    # TODO: compute rms = sqrt(mean(x_i^2) + eps) and scale\n    pass\n`,
    hints: [
      'Unlike LayerNorm, RMSNorm does **not** subtract the mean — it only normalizes by $\\operatorname{RMS}(\\mathbf{x})$.',
      'Compute `mean_sq = sum(v * v for v in x) / len(x)` and `inv_rms = 1.0 / math.sqrt(mean_sq + eps)`.',
    ],
    examples: [
      { input: 'x=[3.0, 4.0], weight=[1.0, 1.0]', output: '[0.84853, 1.13137]', note: '$\\operatorname{RMS}(\\mathbf{x}) = \\sqrt{12.5} \\approx 3.5355$' },
    ],
    testCases: [
      { name: 'Unit weights', inputPreview: 'x=[3,4], w=[1,1]', argsExpr: '([3.0, 4.0], [1.0, 1.0])', expectedExpr: '[0.8485281, 1.1313708]' },
      { name: 'Scaled weights', inputPreview: 'x=[2,2,2,2], w=[0.5,1,2,0]', argsExpr: '([2.0, 2.0, 2.0, 2.0], [0.5, 1.0, 2.0, 0.0])', expectedExpr: '[0.5, 1.0, 2.0, 0.0]' },
      { name: 'Zero vector eps safety', inputPreview: 'x=[0,0], w=[1,1]', argsExpr: '([0.0, 0.0], [1.0, 1.0])', expectedExpr: '[0.0, 0.0]', hidden: true },
    ],
  },
  {
    id: 'lv-08-bpe-merge',
    level: 8,
    worldId: 'neural-valley',
    title: 'BPE Tokenizer Merge Step',
    difficulty: 'Medium',
    xp: 180,
    phaseNumber: 5,
    lessonLink: '/curriculum/phases/05-nlp-foundations/01-tokenization-and-text-preprocessing',
    summary: 'Implement one Byte Pair Encoding merge pass over a sequence of token IDs.',
    prompt:
      'Implement `bpe_merge(ids, pair, new_id)` that scans a list of integer token IDs left-to-right and replaces every non-overlapping adjacent occurrence of `(pair[0], pair[1])` with `new_id`.',
    constraints: ['$0 \\le \\operatorname{len}(\\text{ids}) \\le 10000$', 'Left-to-right greedy: `[1, 1, 1]` merging `(1, 1)` $\\to$ `9` produces `[9, 1]`.'],
    functionName: 'bpe_merge',
    starterCode: `def bpe_merge(ids: list[int], pair: tuple[int, int], new_id: int) -> list[int]:\n    """Replace adjacent occurrences of pair=(a, b) in ids with new_id left-to-right."""\n    # TODO: scan with an index pointer i and jump by 2 on match\n    pass\n`,
    hints: [
      'Use a `while` loop with index `i = 0` so you advance `i += 2` when `ids[i] == pair[0]` and `ids[i + 1] == pair[1]`.',
      'Otherwise append `ids[i]` and advance `i += 1`.',
    ],
    examples: [
      { input: 'ids=[1, 2, 1, 2, 3], pair=(1, 2), new_id=99', output: '[99, 99, 3]' },
      { input: 'ids=[1, 1, 1], pair=(1, 1), new_id=9', output: '[9, 1]' },
    ],
    testCases: [
      { name: 'Two merges', inputPreview: '[1,2,1,2,3], (1,2)->99', argsExpr: '([1, 2, 1, 2, 3], (1, 2), 99)', expectedExpr: '[99, 99, 3]' },
      { name: 'Overlapping triple', inputPreview: '[1,1,1], (1,1)->9', argsExpr: '([1, 1, 1], (1, 1), 9)', expectedExpr: '[9, 1]' },
      { name: 'No match', inputPreview: '[4,5,6], (1,2)->9', argsExpr: '([4, 5, 6], (1, 2), 9)', expectedExpr: '[4, 5, 6]', hidden: true },
    ],
  },

  // ================= WORLD 3: TRANSFORMER PEAKS =================
  {
    id: 'lv-09-causal-mask',
    level: 9,
    worldId: 'transformer-peaks',
    title: 'Causal Attention Mask',
    difficulty: 'Easy',
    xp: 140,
    phaseNumber: 7,
    lessonLink: '/curriculum/phases/07-transformers-deep-dive/02-self-attention-from-scratch',
    summary: 'Prevent decoder tokens from peeking at future positions ($j > i$).',
    prompt:
      'Implement `apply_causal_mask(scores, mask_val=-1e9)` for an attention score matrix $S \\in \\mathbb{R}^{T \\times T}$, returning a new matrix $S^{\\prime}$:\n$$S^{\\prime}_{ij} = \\begin{cases} S_{ij} & \\text{if } j \\le i \\\\ \\text{mask\\_val} & \\text{if } j > i \\end{cases}$$',
    constraints: ['$1 \\le T \\le 128$', 'Do not mutate the input matrix `scores`.'],
    functionName: 'apply_causal_mask',
    starterCode: `def apply_causal_mask(scores: list[list[float]], mask_val: float = -1e9) -> list[list[float]]:\n    """Mask future positions (j > i) in a T x T attention score matrix."""\n    # TODO: build masked T x T matrix\n    pass\n`,
    hints: [
      'Position $i$ may attend to all past and self positions $j \\le i$, and must mask future positions $j > i$.',
    ],
    examples: [
      { input: 'scores=[[1, 2], [3, 4]], mask_val=-999', output: '[[1.0, -999.0], [3.0, 4.0]]' },
    ],
    testCases: [
      { name: '2x2 mask', inputPreview: '[[1,2],[3,4]], -999', argsExpr: '([[1.0, 2.0], [3.0, 4.0]], -999.0)', expectedExpr: '[[1.0, -999.0], [3.0, 4.0]]' },
      { name: '3x3 mask', inputPreview: 'ones(3,3), -100', argsExpr: '([[1,1,1],[1,1,1],[1,1,1]], -100.0)', expectedExpr: '[[1.0,-100.0,-100.0],[1.0,1.0,-100.0],[1.0,1.0,1.0]]' },
    ],
  },
  {
    id: 'lv-10-scaled-attention',
    level: 10,
    worldId: 'transformer-peaks',
    title: 'Scaled Dot-Product Attention',
    difficulty: 'Hard',
    xp: 250,
    phaseNumber: 7,
    lessonLink: '/curriculum/phases/07-transformers-deep-dive/02-self-attention-from-scratch',
    summary: 'Implement $\\operatorname{Attn}(Q, K, V) = \\operatorname{softmax}\\!\\left(\\frac{Q K^\\top}{\\sqrt{d_k}} + M\\right) V$ from scratch.',
    prompt:
      'Implement `scaled_attention(Q, K, V, causal=False)` for matrices $Q, K, V \\in \\mathbb{R}^{T \\times d}$:\n$$\\operatorname{Attn}(Q, K, V) = \\operatorname{softmax}\\!\\left(\\frac{Q K^\\top}{\\sqrt{d}} + M\\right) V$$\nWhen `causal=True`, set $M_{ij} = -10^9$ for $j > i$ before row-wise stable softmax.',
    constraints: ['$1 \\le T \\le 32,\\; 1 \\le d \\le 64$', 'Return a $(T, d)$ nested list of floats.'],
    functionName: 'scaled_attention',
    starterCode: `import math\n\ndef scaled_attention(\n    Q: list[list[float]],\n    K: list[list[float]],\n    V: list[list[float]],\n    causal: bool = False,\n) -> list[list[float]]:\n    """Compute Attn(Q, K, V) = softmax(Q K^T / sqrt(d_k) [+ causal_mask]) V."""\n    # TODO: 1) Q @ K^T / sqrt(d), 2) optional causal mask, 3) row softmax, 4) weights @ V\n    pass\n`,
    hints: [
      'The scaling factor is $\\frac{1}{\\sqrt{d}}$ (`1.0 / math.sqrt(len(Q[0]))`).',
      'When `causal=True`, set `scores[i][j] = -1e9` whenever $j > i$ **before** applying row-wise softmax.',
      'Row $0$ of causal attention can only attend to token $0$, so `output[0]` must equal `V[0]`.',
    ],
    examples: [
      { input: 'Causal attention on any Q, K, V', output: 'output[0] == V[0]', note: 'Token 0 only sees itself' },
    ],
    testCases: [
      {
        name: 'Uniform keys -> mean of V',
        inputPreview: 'Q=K=[[0,0],[0,0]], V=[[2,0],[0,4]], causal=False',
        argsExpr: '([[0.0, 0.0], [0.0, 0.0]], [[0.0, 0.0], [0.0, 0.0]], [[2.0, 0.0], [0.0, 4.0]], False)',
        expectedExpr: '[[1.0, 2.0], [1.0, 2.0]]',
      },
      {
        name: 'Causal first token sees only V[0]',
        inputPreview: 'Q=K=[[0,0],[0,0]], V=[[2,0],[0,4]], causal=True',
        argsExpr: '([[0.0, 0.0], [0.0, 0.0]], [[0.0, 0.0], [0.0, 0.0]], [[2.0, 0.0], [0.0, 4.0]], True)',
        expectedExpr: '[[2.0, 0.0], [1.0, 2.0]]',
      },
      {
        name: 'Identity Q/K non-causal',
        inputPreview: 'Q=K=I_2, V=[[1,0],[0,1]]',
        argsExpr: '([[1.0, 0.0], [0.0, 1.0]], [[1.0, 0.0], [0.0, 1.0]], [[1.0, 0.0], [0.0, 1.0]], False)',
        expectedExpr: '[[0.66976155, 0.33023845], [0.33023845, 0.66976155]]',
        hidden: true,
      },
    ],
  },
  {
    id: 'lv-11-rope-rotate',
    level: 11,
    worldId: 'transformer-peaks',
    title: 'Rotary Position Embedding (RoPE)',
    difficulty: 'Hard',
    xp: 240,
    phaseNumber: 7,
    lessonLink: '/curriculum/phases/07-transformers-deep-dive/03-positional-encoding',
    summary: 'Apply 2D pairwise rotations to a token vector $\\mathbf{x} \\in \\mathbb{R}^d$ at sequence index $\\text{pos}$.',
    prompt:
      'Implement `apply_rope(vec, pos, base=10000.0)` for an even-length vector $\\mathbf{x} \\in \\mathbb{R}^d$. For each pair index $i \\in \\{0, 1, \\dots, \\frac{d}{2} - 1\\}$, compute $\\theta_i$ and rotate $(x_{2i}, x_{2i+1})$:\n$$\\theta_i = \\frac{\\text{pos}}{\\text{base}^{2i/d}}, \\qquad \\begin{bmatrix} y_{2i} \\\\ y_{2i+1} \\end{bmatrix} = \\begin{bmatrix} \\cos\\theta_i & -\\sin\\theta_i \\\\ \\sin\\theta_i & \\cos\\theta_i \\end{bmatrix} \\begin{bmatrix} x_{2i} \\\\ x_{2i+1} \\end{bmatrix}$$',
    constraints: ['$d$ is even, $2 \\le d \\le 1024$', '$\\text{pos} \\ge 0$ integer'],
    functionName: 'apply_rope',
    starterCode: `import math\n\ndef apply_rope(vec: list[float], pos: int, base: float = 10000.0) -> list[float]:\n    """Apply 2D rotary positional embedding to even-length vector vec at index pos."""\n    # TODO: iterate over pairs (2*i, 2*i + 1) and rotate by theta\n    pass\n`,
    hints: [
      'At $\\text{pos} = 0$, $\\theta_i = 0$ for all pairs, so $\\cos 0 = 1,\\; \\sin 0 = 0$ and the vector is unchanged.',
      'RoPE is orthogonal and preserves $L_2$ norm: $\\|\\operatorname{RoPE}(\\mathbf{v}, \\text{pos})\\|_2 = \\|\\mathbf{v}\\|_2$.',
    ],
    examples: [
      { input: 'vec=[1.0, 0.0], pos=0', output: '[1.0, 0.0]' },
      { input: 'vec=[1.0, 0.0], pos=1', output: '[0.54030, 0.84147]', note: '$(\\cos 1,\\; \\sin 1)$' },
    ],
    testCases: [
      { name: 'pos=0 identity', inputPreview: '[1, 2, 3, 4], pos=0', argsExpr: '([1.0, 2.0, 3.0, 4.0], 0)', expectedExpr: '[1.0, 2.0, 3.0, 4.0]' },
      { name: 'd=2 pos=1', inputPreview: '[1, 0], pos=1', argsExpr: '([1.0, 0.0], 1)', expectedExpr: '[0.54030231, 0.84147098]' },
      { name: 'd=4 pos=2', inputPreview: '[1, 0, 0, 1], pos=2', argsExpr: '([1.0, 0.0, 0.0, 1.0], 2)', expectedExpr: '[-0.41614684, 0.90929743, -0.01999867, 0.99980001]', hidden: true },
    ],
  },
  {
    id: 'lv-12-topk-sampling',
    level: 12,
    worldId: 'transformer-peaks',
    title: 'Top-K Temperature Probabilities',
    difficulty: 'Medium',
    xp: 180,
    phaseNumber: 10,
    lessonLink: '/curriculum/phases/10-llm-architecture-and-training/05-decoding-and-sampling',
    summary: 'Scale logits by temperature $\\tau$, zero out tokens outside Top-$K$, and normalize.',
    prompt:
      'Implement `topk_probs(logits, k, temperature=1.0)` that scales logits by $1/\\tau$, keeps only the set $S_K$ of the $k$ largest logits (setting all other probabilities to $0$), and normalizes:\n$$p_i = \\begin{cases} \\dfrac{\\exp(z_i / \\tau)}{\\sum_{j \\in S_K} \\exp(z_j / \\tau)} & i \\in S_K \\\\[6pt] 0 & i \\notin S_K \\end{cases}$$',
    constraints: ['$1 \\le k \\le \\operatorname{len}(\\text{logits})$', 'Temperature $\\tau > 0$.', 'Break ties by keeping earliest indices up to $k$.'],
    functionName: 'topk_probs',
    starterCode: `import math\n\ndef topk_probs(logits: list[float], k: int, temperature: float = 1.0) -> list[float]:\n    """Apply temperature scaling and Top-K filtering, returning normalized probabilities."""\n    # TODO: select top-k indices, run stable softmax over them, return full-length probs\n    pass\n`,
    hints: [
      'Sort indices by `(-logits[i], i)` and take the first $k$ indices.',
      'Apply stable softmax over just the kept $k$ scaled logits $z_i / \\tau$, placing `0.0` elsewhere.',
    ],
    examples: [
      { input: 'logits=[1.0, 3.0, 2.0], k=1, temperature=1.0', output: '[0.0, 1.0, 0.0]' },
    ],
    testCases: [
      { name: 'Greedy k=1', inputPreview: '[1, 3, 2], k=1', argsExpr: '([1.0, 3.0, 2.0], 1, 1.0)', expectedExpr: '[0.0, 1.0, 0.0]' },
      { name: 'k=2 T=1.0', inputPreview: '[0, 2, 2], k=2, T=1.0', argsExpr: '([0.0, 2.0, 2.0], 2, 1.0)', expectedExpr: '[0.0, 0.5, 0.5]' },
      { name: 'Low temp sharpening', inputPreview: '[1, 2, 0], k=2, T=0.5', argsExpr: '([1.0, 2.0, 0.0], 2, 0.5)', expectedExpr: '[0.11920292, 0.88079708, 0.0]', hidden: true },
    ],
  },

  // ================= WORLD 4: RAG & AGENT SUMMIT =================
  {
    id: 'lv-13-hybrid-rag',
    level: 13,
    worldId: 'agent-summit',
    title: 'Hybrid RAG Retrieval Ranker',
    difficulty: 'Easy',
    xp: 140,
    phaseNumber: 11,
    lessonLink: '/curriculum/phases/11-rag-and-knowledge/01-rag-architecture',
    summary: 'Blend dense cosine scores and BM25 lexical scores to return top-$k$ doc IDs.',
    prompt:
      'Implement `hybrid_rank(dense_scores, bm25_scores, alpha=0.5, top_k=2)` where both dicts map `doc_id` $\\to \\mathbb{R}$. For every document $d$ in the union of both dicts (defaulting missing scores to $0$), compute:\n$$s(d) = \\alpha \\cdot s_{\\text{dense}}(d) + (1 - \\alpha) \\cdot s_{\\text{BM25}}(d)$$\nReturn the top `top_k` doc IDs sorted by descending $s(d)$ (tie-break alphabetically by `doc_id`).',
    constraints: ['$0 \\le \\alpha \\le 1$', '$\\text{top\\_k} \\ge 1$'],
    functionName: 'hybrid_rank',
    starterCode: `def hybrid_rank(\n    dense_scores: dict[str, float],\n    bm25_scores: dict[str, float],\n    alpha: float = 0.5,\n    top_k: int = 2,\n) -> list[str]:\n    """Return top_k doc IDs ranked by alpha * dense + (1 - alpha) * bm25."""\n    # TODO: union keys, compute blended score, sort descending (-score, doc_id)\n    pass\n`,
    hints: [
      'Collect `all_docs = set(dense_scores) | set(bm25_scores)`.',
      'Sort with `key=lambda d: (-score[d], d)` and slice `[:top_k]`.',
    ],
    examples: [
      { input: 'dense={"a":0.9,"b":0.2}, bm25={"b":1.0,"c":0.5}, alpha=0.5, top_k=2', output: '["b", "a"]' },
    ],
    testCases: [
      { name: 'Balanced blend', inputPreview: 'dense={a:.9,b:.2}, bm25={b:1,c:.5}', argsExpr: '({"a": 0.9, "b": 0.2}, {"b": 1.0, "c": 0.5}, 0.5, 2)', expectedExpr: '["b", "a"]' },
      { name: 'Pure dense alpha=1', inputPreview: 'alpha=1.0, top_k=2', argsExpr: '({"a": 0.4, "b": 0.8}, {"a": 10.0}, 1.0, 2)', expectedExpr: '["b", "a"]' },
      { name: 'Tie-break alphabetical', inputPreview: 'tied scores -> a before b', argsExpr: '({"b": 0.5, "a": 0.5}, {}, 0.5, 2)', expectedExpr: '["a", "b"]', hidden: true },
    ],
  },
  {
    id: 'lv-14-rrf-fusion',
    level: 14,
    worldId: 'agent-summit',
    title: 'Reciprocal Rank Fusion (RRF)',
    difficulty: 'Medium',
    xp: 180,
    phaseNumber: 11,
    lessonLink: '/curriculum/phases/11-rag-and-knowledge/03-hybrid-search-and-reranking',
    summary: 'Fuse multiple ranked retrieval lists without needing score calibration.',
    prompt:
      'Implement `rrf_fuse(rankings, k=60)` where `rankings` is a list of ranked doc-ID lists using 1-based rank $r_m(d) \\in \\{1, 2, \\dots\\}$. Each document accumulates:\n$$\\operatorname{RRF}(d) = \\sum_{m} \\frac{1}{k + r_m(d)}$$\nReturn all unique doc IDs sorted by descending $\\operatorname{RRF}(d)$ (tie-break alphabetically).',
    constraints: ['$k \\ge 1$', 'Rankings may have different lengths or partial overlap.'],
    functionName: 'rrf_fuse',
    starterCode: `def rrf_fuse(rankings: list[list[str]], k: int = 60) -> list[str]:\n    """Fuse multiple ranked document lists via Reciprocal Rank Fusion: sum(1 / (k + rank))."""\n    # TODO: accumulate 1.0 / (k + rank) with 1-based rank\n    pass\n`,
    hints: [
      'Use `enumerate(ranking, start=1)` so the top-ranked document has rank $r = 1$ contributing $\\frac{1}{k + 1}$.',
    ],
    examples: [
      { input: 'rankings=[["d1", "d2"], ["d2", "d3"]], k=60', output: '["d2", "d1", "d3"]', note: 'd2 appears in both lists!' },
    ],
    testCases: [
      { name: 'Consensus winner d2', inputPreview: '[["d1","d2"],["d2","d3"]], k=60', argsExpr: '([["d1", "d2"], ["d2", "d3"]], 60)', expectedExpr: '["d2", "d1", "d3"]' },
      { name: 'Single list preserves order', inputPreview: '[["x","y","z"]]', argsExpr: '([["x", "y", "z"]], 10)', expectedExpr: '["x", "y", "z"]' },
      { name: 'Three rankers', inputPreview: '3 rankers', argsExpr: '([["a","b"],["c","a"],["b","a"]], 60)', expectedExpr: '["a", "b", "c"]', hidden: true },
    ],
  },
  {
    id: 'lv-15-mcp-validator',
    level: 15,
    worldId: 'agent-summit',
    title: 'MCP Tool Argument Validator',
    difficulty: 'Medium',
    xp: 180,
    phaseNumber: 13,
    lessonLink: '/curriculum/phases/13-tools-and-protocols/06-mcp-fundamentals',
    summary: 'Validate an agent tool call payload against a JSON schema before execution.',
    prompt:
      'Implement `validate_tool_args(schema, args)` where `schema` is `{"required": [...], "types": {"field": "str"|"int"|"float"|"bool"}}` and `args` is a dict. Return a sorted list of error strings:\n- `"missing:<field>"` for each required field not in `args`\n- `"type:<field>"` if a field present in both `args` and `schema["types"]` has the wrong type (note: in Python `isinstance(True, int)` is True, so `bool` must NOT pass as `"int"`!). Return `[]` if valid.',
    constraints: ['Check missing fields and type mismatches; sort the resulting error list.'],
    functionName: 'validate_tool_args',
    starterCode: `def validate_tool_args(schema: dict, args: dict) -> list[str]:\n    """Return sorted list of validation errors ("missing:<k>" or "type:<k>") for MCP tool args."""\n    # TODO: check required keys and strict Python types (watch bool vs int!)\n    pass\n`,
    hints: [
      'In Python, bool is a subclass of int! Check `type(val) is int` (or `isinstance(val, int) and not isinstance(val, bool)`) for "int".',
      'For "float", accept either `int` (not bool) or `float`.',
    ],
    examples: [
      { input: 'schema={"required":["q"],"types":{"q":"str","limit":"int"}}, args={"limit":True}', output: '["missing:q", "type:limit"]' },
    ],
    testCases: [
      {
        name: 'Valid call',
        inputPreview: 'valid q + limit',
        argsExpr: '({"required": ["q"], "types": {"q": "str", "limit": "int"}}, {"q": "attention", "limit": 5})',
        expectedExpr: '[]',
      },
      {
        name: 'Missing + bool-as-int trap',
        inputPreview: 'missing q, limit=True',
        argsExpr: '({"required": ["q"], "types": {"q": "str", "limit": "int"}}, {"limit": True})',
        expectedExpr: '["missing:q", "type:limit"]',
      },
      {
        name: 'Int accepted for float',
        inputPreview: 'temp=1 for float',
        argsExpr: '({"required": ["temp"], "types": {"temp": "float"}}, {"temp": 1})',
        expectedExpr: '[]',
        hidden: true,
      },
    ],
  },
  {
    id: 'lv-16-macro-f1',
    level: 16,
    worldId: 'agent-summit',
    title: 'Macro-F1 Classification Evaluator',
    difficulty: 'Medium',
    xp: 200,
    phaseNumber: 18,
    lessonLink: '/curriculum/phases/18-evaluation-and-safety/01-evaluation-fundamentals',
    summary: 'Compute Macro-averaged $F_1$ across imbalanced multi-class predictions.',
    prompt:
      'Implement `macro_f1(y_true, y_pred)` for equal-length integer label lists. Let $\\mathcal{C} = \\operatorname{set}(y_{\\text{true}}) \\cup \\operatorname{set}(y_{\\text{pred}})$. For each class $c \\in \\mathcal{C}$, compute:\n$$\\operatorname{F1}_c = \\frac{2\\,\\mathrm{TP}_c}{2\\,\\mathrm{TP}_c + \\mathrm{FP}_c + \\mathrm{FN}_c}, \\qquad \\text{Macro-F1} = \\frac{1}{|\\mathcal{C}|} \\sum_{c \\in \\mathcal{C}} \\operatorname{F1}_c$$\nTreat $\\operatorname{F1}_c = 0.0$ if its denominator is $0$.',
    constraints: ['$1 \\le \\operatorname{len}(y_{\\text{true}}) = \\operatorname{len}(y_{\\text{pred}}) \\le 10000$', 'Must not divide by zero when a class has zero $\\mathrm{TP}, \\mathrm{FP}, \\mathrm{FN}$.'],
    functionName: 'macro_f1',
    starterCode: `def macro_f1(y_true: list[int], y_pred: list[int]) -> float:\n    """Compute unweighted Macro-F1 across all unique classes in y_true and y_pred."""\n    # TODO: for each class c, count TP, FP, FN and average per-class F1\n    pass\n`,
    hints: [
      'Using $\\operatorname{F1}_c = \\frac{2\\,\\mathrm{TP}_c}{2\\,\\mathrm{TP}_c + \\mathrm{FP}_c + \\mathrm{FN}_c}$ avoids separate precision/recall zero-division edge cases.',
      'Loop over `classes = set(y_true) | set(y_pred)`.',
    ],
    examples: [
      { input: 'y_true=[0, 1, 1], y_pred=[0, 1, 0]', output: '0.66667', note: '$\\operatorname{F1}_0 = \\frac{2}{3},\\; \\operatorname{F1}_1 = \\frac{2}{3} \\Rightarrow \\text{Macro-F1} = \\frac{2}{3}$' },
    ],
    testCases: [
      { name: 'Perfect predictions', inputPreview: '[0,1,2] vs [0,1,2]', argsExpr: '([0, 1, 2], [0, 1, 2])', expectedExpr: '1.0' },
      { name: 'Imbalanced partial', inputPreview: '[0,1,1] vs [0,1,0]', argsExpr: '([0, 1, 1], [0, 1, 0])', expectedExpr: '0.66666667' },
      { name: 'Missing predicted class', inputPreview: '[0,0,1] vs [0,0,0]', argsExpr: '([0, 0, 1], [0, 0, 0])', expectedExpr: '0.4', hidden: true },
    ],
  },
];

const AI_QUEST_PATTERNS: Record<string, string> = {
  'lv-01-dot-cosine': 'Vectors & Similarity',
  'lv-02-matmul': 'Matrix Kernel',
  'lv-03-standardize': 'Feature Scaling',
  'lv-04-stable-softmax': 'Numerical Stability',
  'lv-05-autodiff-neuron': 'Autodiff & Chain Rule',
  'lv-06-cross-entropy': 'Loss Functions',
  'lv-07-rmsnorm': 'Layer Normalization',
  'lv-08-bpe-merge': 'BPE Tokenization',
  'lv-09-causal-mask': 'Attention Masking',
  'lv-10-scaled-attention': 'Self-Attention',
  'lv-11-rope-rotate': 'Rotary Position (RoPE)',
  'lv-12-topk-sampling': 'LLM Decoding',
  'lv-13-hybrid-rag': 'Hybrid RAG',
  'lv-14-rrf-fusion': 'Rank Fusion (RRF)',
  'lv-15-mcp-validator': 'MCP Tool Schema',
  'lv-16-macro-f1': 'Evaluation Metrics',
};

export const ALL_PROBLEMS: QuestLevel[] = [
  ...QUEST_LEVELS.map((lv) => ({
    ...lv,
    track: 'ai-quest' as const,
    pattern: lv.pattern || AI_QUEST_PATTERNS[lv.id] || 'AI Kernel',
  })),
  ...DSA_PROBLEM_BANK,
];

function toPublicProblem(lv: QuestLevel) {
  return {
    ...lv,
    sampleCount: lv.testCases.filter((tc) => !tc.hidden).length,
    totalCases: lv.testCases.length,
    testCases: lv.testCases.map((tc) => ({
      name: tc.name,
      inputPreview: tc.hidden ? 'Hidden test case' : tc.inputPreview,
      hidden: Boolean(tc.hidden),
    })),
  };
}

export function getPublicQuestCatalog() {
  const publicAll = ALL_PROBLEMS.map(toPublicProblem);
  return {
    worlds: QUEST_WORLDS,
    levels: publicAll.filter((p) => p.track === 'ai-quest'),
    problems: publicAll,
  };
}

const GRADER_HARNESS = `
import io
import json
import math
import os
import sys
import time
import traceback
import contextlib

CODE_PATH = os.environ["QUEST_CODE_PATH"]
CASES_PATH = os.environ["QUEST_CASES_PATH"]
RESULT_PATH = os.environ["QUEST_RESULT_PATH"]
FN_NAME = os.environ["QUEST_FN_NAME"]

def _to_plain(val):
    if hasattr(val, "tolist"):
        return _to_plain(val.tolist())
    if isinstance(val, tuple):
        return [_to_plain(x) for x in val]
    if isinstance(val, list):
        return [_to_plain(x) for x in val]
    if isinstance(val, dict):
        return {k: _to_plain(v) for k, v in val.items()}
    return val

def _approx_equal(a, b, tol=1e-4):
    a = _to_plain(a)
    b = _to_plain(b)
    if isinstance(a, bool) or isinstance(b, bool):
        return type(a) is type(b) and a == b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        if math.isnan(a) or math.isnan(b) or math.isinf(a) or math.isinf(b):
            return False
        return abs(float(a) - float(b)) <= tol
    if isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            return False
        return all(_approx_equal(x, y, tol) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        if set(a.keys()) != set(b.keys()):
            return False
        return all(_approx_equal(a[k], b[k], tol) for k in a)
    return a == b

def _fmt(val):
    try:
        s = repr(_to_plain(val))
        return s if len(s) <= 240 else s[:237] + "..."
    except Exception:
        return str(val)[:240]

with open(CASES_PATH, "r", encoding="utf-8") as fh:
    cases = json.load(fh)

ns = {"__name__": "__quest__"}
compile_error = None
try:
    with open(CODE_PATH, "r", encoding="utf-8") as fh:
        src = fh.read()
    exec(compile(src, "<solution.py>", "exec"), ns, ns)
    if FN_NAME not in ns or not callable(ns[FN_NAME]):
        compile_error = f"Function '{FN_NAME}' not found. Keep the exact starter function name."
except BaseException:
    tb = traceback.extract_tb(sys.exc_info()[2])
    filtered = [f for f in tb if os.path.abspath(f.filename) != os.path.abspath(__file__)]
    compile_error = "".join(traceback.format_list(filtered) + traceback.format_exception_only(sys.exc_info()[0], sys.exc_info()[1]))

results = []
if compile_error is None:
    fn = ns[FN_NAME]
    for idx, c in enumerate(cases):
        buf = io.StringIO()
        t0 = time.perf_counter()
        passed = False
        actual_str = ""
        err_str = None
        expected_val = eval(c["expectedExpr"], {"__builtins__": {}}, {})
        expected_str = _fmt(expected_val)
        try:
            args = eval(c["argsExpr"], {"__builtins__": {}}, {})
            with contextlib.redirect_stdout(buf):
                actual_val = fn(*args)
            actual_str = _fmt(actual_val)
            passed = _approx_equal(actual_val, expected_val, float(c.get("tol", 1e-4)))
        except BaseException:
            tb = traceback.extract_tb(sys.exc_info()[2])
            filtered = [f for f in tb if os.path.abspath(f.filename) != os.path.abspath(__file__)]
            err_str = "".join(traceback.format_list(filtered) + traceback.format_exception_only(sys.exc_info()[0], sys.exc_info()[1]))
        dur = int((time.perf_counter() - t0) * 1000)
        hidden = bool(c.get("hidden", False))
        results.append({
            "index": idx,
            "name": c["name"],
            "hidden": hidden,
            "passed": passed,
            "inputPreview": "Hidden test case" if (hidden and not passed) else c["inputPreview"],
            "expected": "Hidden" if (hidden and not passed) else expected_str,
            "actual": actual_str,
            "stdout": buf.getvalue()[:4000],
            "error": err_str,
            "durationMs": dur,
        })

with open(RESULT_PATH, "w", encoding="utf-8") as fh:
    json.dump({"compileError": compile_error, "cases": results}, fh)
`;

export async function gradeQuestSubmission(
  workspaceRoot: string,
  levelId: string,
  code: string,
  mode: 'sample' | 'submit'
): Promise<QuestGradeResult> {
  const level = ALL_PROBLEMS.find((l) => l.id === levelId);
  if (!level) {
    return {
      ok: false,
      mode,
      levelId,
      passedCount: 0,
      totalCount: 0,
      allPassed: false,
      durationMs: 0,
      compileError: `Unknown quest level: ${levelId}`,
      cases: [],
    };
  }

  const selectedCases = mode === 'sample' ? level.testCases.filter((tc) => !tc.hidden) : level.testCases;
  const { pythonPath } = resolvePythonExecutable(workspaceRoot);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-ai-quest-'));
  const harnessPath = path.join(tmpDir, '_grader.py');
  const codePath = path.join(tmpDir, 'solution.py');
  const casesPath = path.join(tmpDir, 'cases.json');
  const resultPath = path.join(tmpDir, 'result.json');

  fs.writeFileSync(harnessPath, GRADER_HARNESS, 'utf8');
  fs.writeFileSync(codePath, code, 'utf8');
  fs.writeFileSync(casesPath, JSON.stringify(selectedCases), 'utf8');

  const t0 = Date.now();
  return new Promise<QuestGradeResult>((resolve) => {
    const child = spawn(pythonPath, [harnessPath], {
      cwd: workspaceRoot,
      windowsHide: true,
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        QUEST_CODE_PATH: codePath,
        QUEST_CASES_PATH: casesPath,
        QUEST_RESULT_PATH: resultPath,
        QUEST_FN_NAME: level.functionName,
      },
    });

    let stderr = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
    }, 12000);

    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderr.length < 32768) stderr += chunk.toString('utf8');
    });

    const finalize = () => {
      clearTimeout(timer);
      const durationMs = Date.now() - t0;
      let parsed: { compileError?: string | null; cases?: QuestCaseVerdict[] } | null = null;
      try {
        if (fs.existsSync(resultPath)) {
          parsed = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
        }
      } catch {
        parsed = null;
      } finally {
        try {
          fs.rmSync(tmpDir, { recursive: true, force: true });
        } catch {
          // ignore
        }
      }

      if (timedOut) {
        resolve({
          ok: false,
          mode,
          levelId,
          passedCount: 0,
          totalCount: selectedCases.length,
          allPassed: false,
          durationMs,
          compileError: 'Time Limit Exceeded (12s). Check for infinite loops or slow O(n^3) paths.',
          cases: [],
        });
        return;
      }

      if (!parsed) {
        resolve({
          ok: false,
          mode,
          levelId,
          passedCount: 0,
          totalCount: selectedCases.length,
          allPassed: false,
          durationMs,
          compileError: stderr.trim() || 'Grader process failed without output.',
          cases: [],
        });
        return;
      }

      const cases = parsed.cases || [];
      const passedCount = cases.filter((c) => c.passed).length;
      const allPassed = !parsed.compileError && cases.length === selectedCases.length && passedCount === selectedCases.length;

      resolve({
        ok: allPassed,
        mode,
        levelId,
        passedCount,
        totalCount: selectedCases.length,
        allPassed,
        durationMs,
        compileError: parsed.compileError || undefined,
        cases,
      });
    };

    child.on('error', () => finalize());
    child.on('close', () => finalize());
  });
}
