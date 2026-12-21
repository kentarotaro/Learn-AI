// Semantic sample-based UI sound effects (Mixkit Free License + Qvantor CC0)
// served locally from public/sounds/ with zero-latency Web Audio buffer caching,
// per-action distinct timbres, subtle organic pitch variation on repeated taps,
// and synthesized Web Audio fallback on cold start.

const STORAGE_KEY = 'studio-sound-enabled';

export type SoundId =
  | 'click'
  | 'lesson-open'
  | 'image-open'
  | 'node-tap'
  | 'back'
  | 'toggle-on'
  | 'toggle-off'
  | 'checkpoint'
  | 'success'
  | 'complete'
  | 'error';

export const SOUND_MANIFEST: Record<
  SoundId,
  { url: string; gain: number; pitchJitter?: number }
> = {
  click: { url: '/sounds/click.mp3', gain: 0.42, pitchJitter: 0.05 },
  'lesson-open': { url: '/sounds/lesson-open.wav', gain: 0.34 },
  'image-open': { url: '/sounds/image-open.mp3', gain: 0.46 },
  'node-tap': { url: '/sounds/node-tap.mp3', gain: 0.48, pitchJitter: 0.06 },
  back: { url: '/sounds/back.wav', gain: 0.30 },
  'toggle-on': { url: '/sounds/toggle-on.mp3', gain: 0.46 },
  'toggle-off': { url: '/sounds/toggle-off.mp3', gain: 0.44 },
  checkpoint: { url: '/sounds/checkpoint.mp3', gain: 0.48 },
  success: { url: '/sounds/success.wav', gain: 0.40 },
  complete: { url: '/sounds/complete.wav', gain: 0.44 },
  error: { url: '/sounds/error.wav', gain: 0.36 },
};

let audioCtx: AudioContext | null = null;
const bufferCache = new Map<SoundId, AudioBuffer>();
const loadingMap = new Map<SoundId, Promise<AudioBuffer | null>>();
let preloaded = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!isSoundEnabled()) return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  if (enabled) playToggle(true);
}

async function loadBuffer(ctx: AudioContext, id: SoundId): Promise<AudioBuffer | null> {
  const existing = bufferCache.get(id);
  if (existing) return existing;
  const inflight = loadingMap.get(id);
  if (inflight) return inflight;

  const task = fetch(SOUND_MANIFEST[id].url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((arr) => ctx.decodeAudioData(arr))
    .then((buf) => {
      bufferCache.set(id, buf);
      return buf;
    })
    .catch(() => null)
    .finally(() => {
      loadingMap.delete(id);
    });

  loadingMap.set(id, task);
  return task;
}

function warmAllBuffers(ctx: AudioContext): void {
  if (preloaded) return;
  preloaded = true;
  for (const id of Object.keys(SOUND_MANIFEST) as SoundId[]) {
    void loadBuffer(ctx, id);
  }
}

function playBuffer(ctx: AudioContext, buf: AudioBuffer, volume: number, pitchJitter = 0): void {
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buf;
  if (pitchJitter > 0) {
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchJitter;
  }
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  src.connect(gain);
  gain.connect(ctx.destination);
  src.start(0);
}

function playSynthFallback(ctx: AudioContext, id: SoundId): void {
  const playTone = (
    freq: number,
    startOffset: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
    endFreq?: number
  ) => {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  };

  if (id === 'click') playTone(680, 0, 0.04, 0.045, 'triangle', 500);
  else if (id === 'lesson-open') {
    playTone(523.25, 0, 0.07, 0.045, 'sine');
    playTone(659.25, 0.055, 0.11, 0.05, 'sine');
  } else if (id === 'image-open') playTone(740, 0, 0.12, 0.045, 'sine', 980);
  else if (id === 'node-tap') playTone(420, 0, 0.05, 0.05, 'triangle', 320);
  else if (id === 'back') playTone(480, 0, 0.07, 0.045, 'sine', 300);
  else if (id === 'toggle-on') playTone(520, 0, 0.06, 0.045, 'sine', 740);
  else if (id === 'toggle-off') playTone(540, 0, 0.06, 0.045, 'sine', 360);
  else if (id === 'checkpoint') {
    playTone(587.33, 0, 0.06, 0.045, 'sine');
    playTone(880, 0.065, 0.09, 0.05, 'sine');
  } else if (id === 'success') {
    playTone(523.25, 0, 0.14, 0.055, 'triangle');
    playTone(659.25, 0.075, 0.16, 0.055, 'triangle');
    playTone(783.99, 0.15, 0.24, 0.06, 'sine');
  } else if (id === 'complete') {
    playTone(523.25, 0, 0.13, 0.06, 'triangle');
    playTone(659.25, 0.08, 0.13, 0.06, 'triangle');
    playTone(783.99, 0.16, 0.15, 0.065, 'triangle');
    playTone(1046.5, 0.24, 0.34, 0.07, 'sine');
  } else {
    playTone(260, 0, 0.1, 0.05, 'triangle', 220);
    playTone(200, 0.11, 0.15, 0.05, 'triangle', 165);
  }
}

function triggerSound(id: SoundId): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  warmAllBuffers(ctx);

  const meta = SOUND_MANIFEST[id];
  const cached = bufferCache.get(id);
  if (cached) {
    playBuffer(ctx, cached, meta.gain, meta.pitchJitter ?? 0);
    return;
  }

  void loadBuffer(ctx, id).then((buf) => {
    if (buf) playBuffer(ctx, buf, meta.gain, meta.pitchJitter ?? 0);
    else playSynthFallback(ctx, id);
  });
}

/** Crisp short click for tabs, filters, quiz options, and general buttons. */
export function playClick(): void {
  triggerSound('click');
}

/** Warm page-forward chime when opening a course, lesson, chapter, or study guide. */
export function playLessonOpen(): void {
  triggerSound('lesson-open');
}

/** Airy modal-open shimmer when inspecting an image, external paper figure, or fullscreen diagram. */
export function playImageOpen(): void {
  triggerSound('image-open');
}

/** Soft wooden tap when selecting a flowchart node, walkthrough step, roadmap phase, or Quest stage. */
export function playNodeTap(): void {
  triggerSound('node-tap');
}

/** Gentle downward return sound when closing a modal/Lightbox, going back, or stepping backwards. */
export function playBack(): void {
  triggerSound('back');
}

/** Physical switch on/off click for theme toggles, sound toggle, outline hide/show, and accordions. */
export function playToggle(on = true): void {
  triggerSound(on ? 'toggle-on' : 'toggle-off');
}

/** Soft bubble pop when saving checkpoints, notes, scaffolding, or copying citations/code. */
export function playCheckpoint(): void {
  triggerSound('checkpoint');
}

/** Clean positive interface chime when Python code runs cleanly or sample tests pass. */
export function playSuccess(): void {
  triggerSound('success');
}

/** Rewarding win chime when completing a lesson, passing a quiz, opening a chest, or submitting a Quest. */
export function playComplete(): void {
  triggerSound('complete');
}

/** Soft negative interface tap on execution error, failed test, or locked item. */
export function playError(): void {
  triggerSound('error');
}
