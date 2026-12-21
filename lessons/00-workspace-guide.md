# Workspace Guide

Dokumen ini memastikan **Lesson Reader** merender Markdown, persamaan matematika (KaTeX), kode dengan syntax highlighting, dan diagram SVG berbasis `course-style` secara sinkron di mode terang maupun gelap.

## 1. Alur Belajar di Workspace Ini

<svg viewBox="0 0 640 164" role="img" aria-labelledby="fig-0-1-title fig-0-1-desc" font-family="JetBrains Mono, ui-monospace, monospace" fill="var(--m-ink, #1a1a1a)">
  <title id="fig-0-1-title">FIG_000 · WORKSPACE LOOP</title>
  <desc id="fig-0-1-desc">Flow diagram showing four stages from Placement Quiz in browser, to LEARNING.md roadmap, to Lesson Reader and Playground practice with mentor review in chat.</desc>
  <defs>
    <marker id="fig-0-1-head-ink" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--m-ink, #1a1a1a)"/>
    </marker>
    <marker id="fig-0-1-head-teal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--m-teal-ink, #18696a)"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="640" height="164" fill="var(--m-panel, #f3f1e8)" stroke="var(--m-panel-edge, #e4e1d4)" stroke-width="1"/>
  <text x="20" y="24" font-size="11" letter-spacing="1.2" fill="var(--m-ink-mute, #6f6f6a)">FIG_000 · WORKSPACE LOOP</text>
  <line x1="20" y1="34" x2="620" y2="34" stroke="var(--m-rule, rgba(26,26,26,0.16))" stroke-width="1"/>

  <g transform="translate(20, 56)">
    <rect x="0" y="0" width="128" height="72" fill="var(--m-amber-fill, #f5ecd9)" stroke="var(--m-amber-ink, #85590c)" stroke-width="1.2"/>
    <text x="12" y="26" font-size="12.5" font-weight="700" fill="var(--m-amber-ink, #85590c)">PLACEMENT</text>
    <text x="12" y="46" font-size="11" class="m-serif" font-family="Source Serif 4, Georgia, serif" fill="var(--m-ink-soft, #4a4a4a)">5 rounds quiz</text>
    <text x="12" y="61" font-size="11" class="m-serif" font-family="Source Serif 4, Georgia, serif" fill="var(--m-ink-soft, #4a4a4a)">saves JSON</text>
  </g>

  <line x1="148" y1="92" x2="175" y2="92" stroke="var(--m-teal-ink, #18696a)" stroke-width="1.2" marker-end="url(#fig-0-1-head-teal)"/>

  <g transform="translate(176, 56)">
    <rect x="0" y="0" width="128" height="72" fill="var(--m-teal-fill, #e1efee)" stroke="var(--m-teal-ink, #18696a)" stroke-width="1.2"/>
    <text x="12" y="26" font-size="12.5" font-weight="700" fill="var(--m-teal-ink, #18696a)">LEARNING.MD</text>
    <text x="12" y="46" font-size="11" class="m-serif" font-family="Source Serif 4, Georgia, serif" fill="var(--m-ink-soft, #4a4a4a)">20-phase plan</text>
    <text x="12" y="61" font-size="11" class="m-serif" font-family="Source Serif 4, Georgia, serif" fill="var(--m-ink-soft, #4a4a4a)">source of truth</text>
  </g>

  <line x1="304" y1="92" x2="331" y2="92" stroke="var(--m-ink, #1a1a1a)" stroke-width="1.2" marker-end="url(#fig-0-1-head-ink)"/>

  <g transform="translate(332, 56)">
    <rect x="0" y="0" width="128" height="72" fill="var(--m-blue-fill, #e6edf6)" stroke="var(--m-blue-ink, #2f5d9a)" stroke-width="1.2"/>
    <text x="12" y="26" font-size="12.5" font-weight="700" fill="var(--m-blue-ink, #2f5d9a)">LESSONS/</text>
    <text x="12" y="46" font-size="11" class="m-serif" font-family="Source Serif 4, Georgia, serif" fill="var(--m-ink-soft, #4a4a4a)">Markdown + SVG</text>
    <text x="12" y="61" font-size="11" class="m-serif" font-family="Source Serif 4, Georgia, serif" fill="var(--m-ink-soft, #4a4a4a)">read in browser</text>
  </g>

  <line x1="460" y1="92" x2="487" y2="92" stroke="var(--m-ink, #1a1a1a)" stroke-width="1.2" marker-end="url(#fig-0-1-head-ink)"/>

  <g transform="translate(488, 56)">
    <rect x="0" y="0" width="132" height="72" fill="var(--m-green-fill, #e5f0e4)" stroke="var(--m-green-ink, #336b40)" stroke-width="1.2"/>
    <text x="12" y="26" font-size="12.5" font-weight="700" fill="var(--m-green-ink, #336b40)">PLAYGROUND/</text>
    <text x="12" y="46" font-size="11" class="m-serif" font-family="Source Serif 4, Georgia, serif" fill="var(--m-ink-soft, #4a4a4a)">write your code</text>
    <text x="12" y="61" font-size="11" class="m-serif" font-family="Source Serif 4, Georgia, serif" fill="var(--m-ink-soft, #4a4a4a)">mentor in chat</text>
  </g>
</svg>

**Alur kerja memisahkan bacaan visual di browser dari diskusi mentoring di chat.** Baca dari kiri ke kanan. Kotak teal menandakan berkas status permanen (`LEARNING.md`).

## 2. Contoh Persamaan Matematika

Persamaan inline seperti dot product $a \cdot b = \sum_{i=1}^{n} a_i b_i$ maupun persamaan blok seperti Scaled Dot-Product Attention dirender otomatis dengan KaTeX:

$$
\text{Attention}(Q, K, V) = \text{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V
$$

## 3. Contoh Kode Python

```python
def dot(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b, strict=True))
```

Saat kamu masuk ke sesi `learn`, file materi dan diagram baru akan disimpan ke folder `lessons/` dan langsung muncul di daftar sebelah kiri.
