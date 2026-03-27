import { useRef } from "react";
import type { TutorEmotion } from "@/types";

// ── Strip TTS markup from text before display or speech ────────────────────
export function stripTTSMarkup(text: string): string {
  return text
    .replace(/\[[^\]]*\]/g, "")
    .replace(/<pause:\s*\d+(?:\.\d+)?ms>/gi, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1") // strip **bold** markers — spoken naturally
    .replace(/\s+/g, " ")
    .trim();
}

// Returns true if text is a metadata/control line (never displayed or spoken).
export function isControlLine(text: string): boolean {
  const t = text.trimStart().toUpperCase();
  return t.startsWith("WHITEBOARD:") || t.startsWith("ANIMATION:");
}

// ── Emotion → SpeechSynthesis pitch (rate is managed per-segment) ─────────
const EMOTION_PITCH: Record<string, number> = {
  warm: 1.05, curious: 1.08, calm: 0.95, excited: 1.12,
  serious: 0.9, friendly: 1.05, neutral: 1.0,
};

// Emotion only adjusts a small delta on top of the calibrated base rate.
const EMOTION_RATE_DELTA: Record<string, number> = {
  warm: -0.04, curious: 0.0, calm: -0.08, excited: 0.06,
  serious: -0.05, friendly: -0.02, neutral: 0.0,
};

// ── Queue item types ──────────────────────────────────────────────────────
type TtsTextItem = {
  kind: "text";
  text: string;
  onStart?: (cleanText: string) => void;
  onEnd?: (cleanText: string) => void;
};
type TtsSilenceItem = { kind: "silence"; durationMs: number };
type TtsCallbackItem = { kind: "callback"; fn: () => void };
type TtsItem = TtsTextItem | TtsSilenceItem | TtsCallbackItem;

// ── Controller — mutable state outside React renders ──────────────────────
type Controller = {
  queue: TtsItem[];
  running: boolean;
  epoch: number;
  baseRate: number;          // calibrated per-segment rate
  emotionDelta: number;      // emotion offset on top of baseRate
  pitch: number;
  drainResolve: (() => void) | null;
  segmentEnded: boolean;
};

function createController(): Controller {
  return {
    queue: [], running: false, epoch: 0,
    baseRate: 1.0, emotionDelta: 0.0, pitch: 1.0,
    drainResolve: null, segmentEnded: false,
  };
}

function checkDrain(ctrl: Controller): void {
  if (ctrl.segmentEnded && ctrl.queue.length === 0 && !ctrl.running && ctrl.drainResolve) {
    ctrl.segmentEnded = false;
    const resolve = ctrl.drainResolve;
    ctrl.drainResolve = null;
    resolve();
  }
}

// ── Playback loop — batches consecutive text items for gapless speech ─────
function runLoop(ctrl: Controller): void {
  if (ctrl.running) return;
  ctrl.running = true;
  const myEpoch = ctrl.epoch;

  function processNext(): void {
    if (ctrl.epoch !== myEpoch) { ctrl.running = false; checkDrain(ctrl); return; }
    if (ctrl.queue.length === 0) { ctrl.running = false; checkDrain(ctrl); return; }

    const item = ctrl.queue.shift()!;

    if (item.kind === "silence") {
      setTimeout(() => {
        if (ctrl.epoch !== myEpoch) { ctrl.running = false; checkDrain(ctrl); return; }
        processNext();
      }, item.durationMs);
      return;
    }

    if (item.kind === "callback") {
      item.fn();
      processNext();
      return;
    }

    // No Web Speech API (SSR / test)
    if (typeof window === "undefined" || !window.speechSynthesis) {
      const clean = stripTTSMarkup(item.text);
      if (clean && !isControlLine(item.text)) { item.onStart?.(clean); item.onEnd?.(clean); }
      while (ctrl.queue.length > 0 && ctrl.queue[0].kind === "text") {
        const n = ctrl.queue.shift() as TtsTextItem;
        const nc = stripTTSMarkup(n.text);
        if (nc && !isControlLine(n.text)) { n.onStart?.(nc); n.onEnd?.(nc); }
      }
      processNext();
      return;
    }

    // Batch all consecutive text items into the browser speech queue for gapless playback.
    type PendingU = { u: SpeechSynthesisUtterance; item: TtsTextItem; clean: string };
    const batch: PendingU[] = [];
    const rate = Math.max(0.5, Math.min(2.5, ctrl.baseRate + ctrl.emotionDelta));
    const pitch = ctrl.pitch;

    const firstClean = stripTTSMarkup(item.text);
    if (firstClean && !isControlLine(item.text)) {
      const u = new SpeechSynthesisUtterance(firstClean);
      u.rate = rate; u.pitch = pitch; u.volume = 1;
      batch.push({ u, item, clean: firstClean });
    }

    while (ctrl.queue.length > 0 && ctrl.queue[0].kind === "text") {
      const next = ctrl.queue.shift() as TtsTextItem;
      const nc = stripTTSMarkup(next.text);
      if (!nc || isControlLine(next.text)) continue;
      const u2 = new SpeechSynthesisUtterance(nc);
      u2.rate = rate; u2.pitch = pitch; u2.volume = 1;
      batch.push({ u: u2, item: next, clean: nc });
    }

    if (batch.length === 0) { processNext(); return; }

    batch.forEach(({ u, item: bi, clean: bc }, idx) => {
      const isLast = idx === batch.length - 1;
      u.onstart = () => { if (ctrl.epoch === myEpoch) bi.onStart?.(bc); };
      u.onend = () => {
        if (ctrl.epoch !== myEpoch) return;
        bi.onEnd?.(bc);
        if (isLast) processNext();
      };
      u.onerror = () => { if (ctrl.epoch === myEpoch && isLast) processNext(); };
    });

    batch.forEach(({ u }) => window.speechSynthesis.speak(u));
  }

  processNext();
}

// ── Public API ────────────────────────────────────────────────────────────
export type UseAudioQueueReturn = {
  enqueueText: (text: string, onStart?: (c: string) => void, onEnd?: (c: string) => void) => void;
  enqueueSilence: (durationMs: number) => void;
  enqueueCallback: (fn: () => void) => void;
  setEmotion: (emotion: TutorEmotion) => void;
  setVoiceId: (voiceId: string) => void;
  /** Calibrate speech rate so that `totalWords` fills `durationSeconds`. */
  calibrateRate: (totalWords: number, durationSeconds: number) => void;
  markSegmentEnd: () => Promise<void>;
  clear: () => void;
};

/**
 * Browser Web Speech API TTS queue.
 *
 * Key features:
 *  - Batches consecutive text items -> gapless playback
 *  - calibrateRate() adjusts speech speed so a segment fills its duration
 *  - Emotion adjusts a small delta on top of the calibrated rate
 *  - Epoch-based cancellation for clean pause/clear
 */
export function useAudioQueue(): UseAudioQueueReturn {
  const ctrlRef = useRef<Controller | null>(null);
  function getCtrl(): Controller {
    if (!ctrlRef.current) ctrlRef.current = createController();
    return ctrlRef.current;
  }

  const apiRef = useRef<UseAudioQueueReturn>({
    enqueueText(text, onStart?, onEnd?) {
      const ctrl = getCtrl();
      ctrl.queue.push({ kind: "text", text, onStart, onEnd });
      runLoop(ctrl);
    },

    enqueueSilence(durationMs) {
      const ctrl = getCtrl();
      ctrl.queue.push({ kind: "silence", durationMs });
      runLoop(ctrl);
    },

    enqueueCallback(fn) {
      const ctrl = getCtrl();
      ctrl.queue.push({ kind: "callback", fn });
      runLoop(ctrl);
    },

    setEmotion(emotion) {
      const ctrl = getCtrl();
      ctrl.emotionDelta = EMOTION_RATE_DELTA[emotion] ?? 0;
      ctrl.pitch        = EMOTION_PITCH[emotion]      ?? 1.0;
    },

    setVoiceId(_v) { /* reserved */ },

    calibrateRate(totalWords, durationSeconds) {
      const ctrl = getCtrl();
      if (durationSeconds <= 0 || totalWords <= 0) {
        ctrl.baseRate = 1.0;
        return;
      }
      // Web Speech API rate 1.0 ~ 180 WPM (browser-dependent average)
      const WPM_AT_RATE_1 = 180;
      const neededWpm = (totalWords / durationSeconds) * 60;
      const raw = neededWpm / WPM_AT_RATE_1;
      // Clamp to reasonable range (0.7 - 1.8)
      ctrl.baseRate = Math.max(0.7, Math.min(1.8, raw));
    },

    markSegmentEnd() {
      return new Promise<void>((resolve) => {
        const ctrl = getCtrl();
        ctrl.drainResolve = resolve;
        ctrl.segmentEnded = true;
        checkDrain(ctrl);
      });
    },

    clear() {
      const ctrl = getCtrl();
      ctrl.epoch++;
      ctrl.queue = [];
      ctrl.segmentEnded = false;
      ctrl.running = false;
      ctrl.drainResolve = null;   // discard - never resolve stale drain
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    },
  });

  return apiRef.current;
}