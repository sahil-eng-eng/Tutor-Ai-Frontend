import { useRef, useEffect } from "react";
import type { TutorEmotion } from "@/types";
import env from "@/lib/env";
import { ELEVENLABS_DEFAULT_VOICE_ID } from "@/lib/constants";

// ── Strip TTS markup from text before display or speech ────────────────────
export function stripTTSMarkup(text: string): string {
  return text
    .replace(/\[[^\]]*\]/g, "")
    .replace(/<pause:\s*\d+(?:\.\d+)?ms>/gi, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function isControlLine(text: string): boolean {
  const t = text.trimStart().toUpperCase();
  return t.startsWith("WHITEBOARD:") || t.startsWith("ANIMATION:");
}

// ── Personality → ElevenLabs voice settings ───────────────────────────────
const PERSONALITY_VOICE_SETTINGS: Record<string, {
  stability: number;
  similarity_boost: number;
  style: number;
  use_speaker_boost: boolean;
}> = {
  strict:        { stability: 0.70, similarity_boost: 0.80, style: 0.10, use_speaker_boost: false },
  very_friendly: { stability: 0.40, similarity_boost: 0.85, style: 0.60, use_speaker_boost: true },
  attentive:     { stability: 0.50, similarity_boost: 0.80, style: 0.40, use_speaker_boost: true },
  funny:         { stability: 0.30, similarity_boost: 0.80, style: 0.75, use_speaker_boost: true },
  motivational:  { stability: 0.35, similarity_boost: 0.85, style: 0.65, use_speaker_boost: true },
  patient:       { stability: 0.65, similarity_boost: 0.75, style: 0.15, use_speaker_boost: false },
  storyteller:   { stability: 0.45, similarity_boost: 0.80, style: 0.55, use_speaker_boost: true },
  energetic:     { stability: 0.30, similarity_boost: 0.80, style: 0.75, use_speaker_boost: true },
  friendly:      { stability: 0.40, similarity_boost: 0.85, style: 0.60, use_speaker_boost: true },
  calm:          { stability: 0.65, similarity_boost: 0.75, style: 0.15, use_speaker_boost: false },
  formal:        { stability: 0.70, similarity_boost: 0.80, style: 0.10, use_speaker_boost: false },
  default:       { stability: 0.45, similarity_boost: 0.80, style: 0.40, use_speaker_boost: true },
};

// ── Personality → Web Speech API approximation ────────────────────────────
const PERSONALITY_SPEECH_SETTINGS: Record<string, { rate: number; pitch: number }> = {
  strict:        { rate: 0.95, pitch: 1.0 },
  very_friendly: { rate: 1.05, pitch: 1.1 },
  attentive:     { rate: 1.00, pitch: 1.05 },
  funny:         { rate: 1.10, pitch: 1.15 },
  motivational:  { rate: 1.15, pitch: 1.2 },
  patient:       { rate: 0.90, pitch: 0.95 },
  storyteller:   { rate: 0.95, pitch: 1.05 },
  energetic:     { rate: 1.15, pitch: 1.2 },
  friendly:      { rate: 1.05, pitch: 1.1 },
  calm:          { rate: 0.90, pitch: 0.9 },
  formal:        { rate: 0.95, pitch: 1.0 },
  default:       { rate: 1.00, pitch: 1.0 },
};

// ── Emotion → SpeechSynthesis tweaks ──────────────────────────────────────
const EMOTION_PITCH: Record<string, number> = {
  warm: 1.05, curious: 1.08, calm: 0.95, excited: 1.12,
  serious: 0.9, friendly: 1.05, neutral: 1.0,
};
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

// ── Sentence boundary detection ───────────────────────────────────────────
const SENTENCE_END_RE = /[.?!](?:\s|$)/;

function extractCompleteSentences(buffer: string): { sentences: string; remainder: string } {
  let lastBoundaryEnd = -1;
  const re = /[.?!](?:\s|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(buffer)) !== null) {
    lastBoundaryEnd = m.index + 1;
  }
  if (lastBoundaryEnd === -1) {
    return { sentences: "", remainder: buffer };
  }
  return {
    sentences: buffer.slice(0, lastBoundaryEnd).trim(),
    remainder: buffer.slice(lastBoundaryEnd).trim(),
  };
}

// ── ElevenLabs streaming player ───────────────────────────────────────────
class ElevenLabsPlayer {
  private audioContext: AudioContext | null = null;
  private currentSource: AudioBufferSourceNode | null = null;
  private abortController: AbortController | null = null;
  private _destroyed = false;
  private _paused = false;
  private _pausedAt = 0;
  private _startedAt = 0;
  private _currentBuffer: AudioBuffer | null = null;

  private readonly apiKey: string;
  private readonly modelId: string;
  private voiceId: string;
  private voiceSettings = PERSONALITY_VOICE_SETTINGS.default;

  constructor(apiKey: string, modelId: string, voiceId: string) {
    this.apiKey = apiKey;
    this.modelId = modelId;
    this.voiceId = voiceId;
  }

  setVoiceId(id: string) { this.voiceId = id; }
  setPersonality(p: string) {
    this.voiceSettings = PERSONALITY_VOICE_SETTINGS[p] || PERSONALITY_VOICE_SETTINGS.default;
  }

  private getAudioContext(): AudioContext {
    if (!this.audioContext || this.audioContext.state === "closed") {
      this.audioContext = new AudioContext();
    }
    return this.audioContext;
  }

  async speak(text: string): Promise<void> {
    if (this._destroyed || !text.trim()) return;

    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    const url = `https://api.elevenlabs.io/v1/text-to-speech/${this.voiceId}/stream`;
    let resp: Response;
    try {
      resp = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": this.apiKey,
        },
        body: JSON.stringify({
          text,
          model_id: this.modelId,
          voice_settings: this.voiceSettings,
        }),
        signal,
      });
    } catch (err) {
      if (signal.aborted) return;
      throw err;
    }

    if (!resp.ok || !resp.body) {
      console.warn("[ElevenLabs] TTS request failed:", resp.status);
      return;
    }

    const arrayBuffer = await resp.arrayBuffer();
    if (signal.aborted || this._destroyed) return;

    const ctx = this.getAudioContext();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    if (signal.aborted || this._destroyed) return;

    this._currentBuffer = audioBuffer;

    return new Promise<void>((resolve) => {
      if (this._destroyed) { resolve(); return; }

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      this.currentSource = source;
      this._startedAt = ctx.currentTime;
      this._pausedAt = 0;

      source.onended = () => {
        this.currentSource = null;
        this._currentBuffer = null;
        resolve();
      };
      source.start(0);
    });
  }

  pause() {
    if (this._paused || !this.currentSource || !this.audioContext) return;
    this._paused = true;
    this._pausedAt = this.audioContext.currentTime - this._startedAt;
    this.currentSource.stop();
    this.currentSource = null;
  }

  resume(): Promise<void> | undefined {
    if (!this._paused || !this._currentBuffer || !this.audioContext) {
      this._paused = false;
      return undefined;
    }
    this._paused = false;
    const ctx = this.audioContext;
    const buf = this._currentBuffer;
    const offset = this._pausedAt;

    return new Promise<void>((resolve) => {
      const source = ctx.createBufferSource();
      source.buffer = buf;
      source.connect(ctx.destination);
      this.currentSource = source;
      this._startedAt = ctx.currentTime - offset;
      source.onended = () => {
        this.currentSource = null;
        this._currentBuffer = null;
        resolve();
      };
      source.start(0, offset);
    });
  }

  cancelInFlight() {
    this.abortController?.abort();
    this.abortController = null;
  }

  stop() {
    this.cancelInFlight();
    try { this.currentSource?.stop(); } catch { /* already stopped */ }
    this.currentSource = null;
    this._currentBuffer = null;
    this._paused = false;
  }

  async destroy() {
    this._destroyed = true;
    this.stop();
    try { await this.audioContext?.close(); } catch { /* already closed */ }
    this.audioContext = null;
  }

  get isPaused() { return this._paused; }
}

// ── Controller — all mutable state ────────────────────────────────────────
type TtsService = "elevenlabs" | "webspeech";

type Controller = {
  service: TtsService;
  elevenPlayer: ElevenLabsPlayer | null;
  queue: TtsItem[];
  running: boolean;
  epoch: number;
  baseRate: number;
  emotionDelta: number;
  pitch: number;
  personalityRate: number;
  personalityPitch: number;
  textBuffer: string;
  pendingOnStart: ((c: string) => void) | null;
  pendingOnEnd: ((c: string) => void) | null;
  drainResolve: (() => void) | null;
  segmentEnded: boolean;
  paused: boolean;
  destroyed: boolean;
};

function createController(): Controller {
  const apiKey = env.ELEVENLABS_API_KEY;
  const hasElevenLabs = Boolean(apiKey && apiKey.trim());
  const service: TtsService = hasElevenLabs ? "elevenlabs" : "webspeech";

  let elevenPlayer: ElevenLabsPlayer | null = null;
  if (service === "elevenlabs" && apiKey) {
    elevenPlayer = new ElevenLabsPlayer(
      apiKey,
      env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2",
      ELEVENLABS_DEFAULT_VOICE_ID,
    );
  }

  return {
    service,
    elevenPlayer,
    queue: [],
    running: false,
    epoch: 0,
    baseRate: 1.0,
    emotionDelta: 0.0,
    pitch: 1.0,
    personalityRate: 1.0,
    personalityPitch: 1.0,
    textBuffer: "",
    pendingOnStart: null,
    pendingOnEnd: null,
    drainResolve: null,
    segmentEnded: false,
    paused: false,
    destroyed: false,
  };
}

// ── Drain check ───────────────────────────────────────────────────────────
function checkDrain(ctrl: Controller): void {
  if (
    ctrl.segmentEnded &&
    ctrl.queue.length === 0 &&
    !ctrl.running &&
    ctrl.textBuffer.trim() === "" &&
    ctrl.drainResolve
  ) {
    ctrl.segmentEnded = false;
    const resolve = ctrl.drainResolve;
    ctrl.drainResolve = null;
    resolve();
  }
}

// ── Flush sentence buffer → queue a single text TTS item ──────────────────
function flushBuffer(ctrl: Controller): void {
  const text = ctrl.textBuffer.trim();
  ctrl.textBuffer = "";
  if (!text || isControlLine(text)) return;
  ctrl.queue.push({
    kind: "text",
    text,
    onStart: ctrl.pendingOnStart || undefined,
    onEnd: ctrl.pendingOnEnd || undefined,
  });
  ctrl.pendingOnStart = null;
  ctrl.pendingOnEnd = null;
}

// ── Append text and flush complete sentences ──────────────────────────────
function appendAndFlushSentences(
  ctrl: Controller,
  rawText: string,
  onStart?: (c: string) => void,
  onEnd?: (c: string) => void,
): void {
  const clean = stripTTSMarkup(rawText);
  if (!clean || isControlLine(rawText)) {
    if (clean) { onStart?.(clean); onEnd?.(clean); }
    return;
  }

  ctrl.textBuffer += (ctrl.textBuffer ? " " : "") + clean;
  if (onStart) ctrl.pendingOnStart = onStart;
  if (onEnd) ctrl.pendingOnEnd = onEnd;

  if (SENTENCE_END_RE.test(ctrl.textBuffer)) {
    const { sentences, remainder } = extractCompleteSentences(ctrl.textBuffer);
    ctrl.textBuffer = remainder;
    if (sentences) {
      ctrl.queue.push({
        kind: "text",
        text: sentences,
        onStart: ctrl.pendingOnStart || undefined,
        onEnd: ctrl.pendingOnEnd || undefined,
      });
      ctrl.pendingOnStart = null;
      ctrl.pendingOnEnd = null;
    }
  }
}

// ── Playback loop ─────────────────────────────────────────────────────────
function runLoop(ctrl: Controller): void {
  if (ctrl.running || ctrl.paused || ctrl.destroyed) return;
  if (ctrl.queue.length === 0) { checkDrain(ctrl); return; }
  ctrl.running = true;
  const myEpoch = ctrl.epoch;

  function processNext(): void {
    if (ctrl.epoch !== myEpoch || ctrl.destroyed) {
      ctrl.running = false;
      checkDrain(ctrl);
      return;
    }
    if (ctrl.paused) {
      ctrl.running = false;
      return;
    }
    if (ctrl.queue.length === 0) {
      ctrl.running = false;
      checkDrain(ctrl);
      return;
    }

    const item = ctrl.queue.shift()!;

    if (item.kind === "silence") {
      setTimeout(() => {
        if (ctrl.epoch !== myEpoch || ctrl.destroyed) { ctrl.running = false; checkDrain(ctrl); return; }
        processNext();
      }, item.durationMs);
      return;
    }

    if (item.kind === "callback") {
      item.fn();
      processNext();
      return;
    }

    const clean = stripTTSMarkup(item.text);
    if (!clean || isControlLine(item.text)) { processNext(); return; }

    item.onStart?.(clean);

    if (ctrl.service === "elevenlabs" && ctrl.elevenPlayer) {
      ctrl.elevenPlayer.speak(clean).then(() => {
        if (ctrl.epoch !== myEpoch || ctrl.destroyed) { ctrl.running = false; checkDrain(ctrl); return; }
        item.onEnd?.(clean);
        processNext();
      }).catch(() => {
        if (ctrl.epoch === myEpoch && !ctrl.destroyed) {
          item.onEnd?.(clean);
          processNext();
        }
      });
    } else {
      // Web Speech API fallback
      if (typeof window === "undefined" || !window.speechSynthesis) {
        item.onEnd?.(clean);
        processNext();
        return;
      }

      const rate = Math.max(0.5, Math.min(2.5, ctrl.baseRate * ctrl.personalityRate + ctrl.emotionDelta));
      const pitch = Math.max(0.5, Math.min(2.0, ctrl.pitch * ctrl.personalityPitch));

      const u = new SpeechSynthesisUtterance(clean);
      u.rate = rate;
      u.pitch = pitch;
      u.volume = 1;
      u.onend = () => {
        if (ctrl.epoch !== myEpoch) return;
        item.onEnd?.(clean);
        processNext();
      };
      u.onerror = () => {
        if (ctrl.epoch === myEpoch && !ctrl.destroyed) {
          item.onEnd?.(clean);
          processNext();
        }
      };
      window.speechSynthesis.speak(u);
    }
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
  setPersonality: (personality: string) => void;
  calibrateRate: (totalWords: number, durationSeconds: number) => void;
  markSegmentEnd: () => Promise<void>;
  clear: () => void;
  pause: () => void;
  resume: () => void;
  destroy: () => void;
};

export function useAudioQueue(): UseAudioQueueReturn {
  const ctrlRef = useRef<Controller | null>(null);
  function getCtrl(): Controller {
    if (!ctrlRef.current) ctrlRef.current = createController();
    return ctrlRef.current;
  }

  const apiRef = useRef<UseAudioQueueReturn>({
    enqueueText(text, onStart?, onEnd?) {
      const ctrl = getCtrl();
      if (ctrl.destroyed || ctrl.paused) return;
      appendAndFlushSentences(ctrl, text, onStart, onEnd);
      runLoop(ctrl);
    },

    enqueueSilence(durationMs) {
      const ctrl = getCtrl();
      if (ctrl.destroyed) return;
      flushBuffer(ctrl);
      ctrl.queue.push({ kind: "silence", durationMs });
      runLoop(ctrl);
    },

    enqueueCallback(fn) {
      const ctrl = getCtrl();
      if (ctrl.destroyed) return;
      ctrl.queue.push({ kind: "callback", fn });
      runLoop(ctrl);
    },

    setEmotion(emotion) {
      const ctrl = getCtrl();
      ctrl.emotionDelta = EMOTION_RATE_DELTA[emotion] ?? 0;
      ctrl.pitch = EMOTION_PITCH[emotion] ?? 1.0;
    },

    setVoiceId(voiceId) {
      const ctrl = getCtrl();
      ctrl.elevenPlayer?.setVoiceId(voiceId);
    },

    setPersonality(personality) {
      const ctrl = getCtrl();
      ctrl.elevenPlayer?.setPersonality(personality);
      const ss = PERSONALITY_SPEECH_SETTINGS[personality] || PERSONALITY_SPEECH_SETTINGS.default;
      ctrl.personalityRate = ss.rate;
      ctrl.personalityPitch = ss.pitch;
    },

    calibrateRate(totalWords, durationSeconds) {
      const ctrl = getCtrl();
      if (durationSeconds <= 0 || totalWords <= 0) { ctrl.baseRate = 1.0; return; }
      const WPM_AT_RATE_1 = 180;
      const neededWpm = (totalWords / durationSeconds) * 60;
      const raw = neededWpm / WPM_AT_RATE_1;
      ctrl.baseRate = Math.max(0.7, Math.min(1.8, raw));
    },

    markSegmentEnd() {
      return new Promise<void>((resolve) => {
        const ctrl = getCtrl();
        flushBuffer(ctrl);
        runLoop(ctrl);
        ctrl.drainResolve = resolve;
        ctrl.segmentEnded = true;
        checkDrain(ctrl);
      });
    },

    clear() {
      const ctrl = getCtrl();
      ctrl.epoch++;
      ctrl.queue = [];
      ctrl.textBuffer = "";
      ctrl.pendingOnStart = null;
      ctrl.pendingOnEnd = null;
      ctrl.segmentEnded = false;
      ctrl.running = false;
      ctrl.paused = false;
      ctrl.drainResolve = null;
      ctrl.elevenPlayer?.stop();
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    },

    pause() {
      const ctrl = getCtrl();
      if (ctrl.paused || ctrl.destroyed) return;
      ctrl.paused = true;
      if (ctrl.service === "elevenlabs" && ctrl.elevenPlayer) {
        ctrl.elevenPlayer.cancelInFlight();
        ctrl.elevenPlayer.pause();
      } else if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.pause();
      }
    },

    resume() {
      const ctrl = getCtrl();
      if (!ctrl.paused || ctrl.destroyed) return;
      ctrl.paused = false;
      if (ctrl.service === "elevenlabs" && ctrl.elevenPlayer) {
        const p = ctrl.elevenPlayer.resume();
        if (p) { p.then(() => runLoop(ctrl)); } else { runLoop(ctrl); }
      } else if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.resume();
        runLoop(ctrl);
      } else {
        runLoop(ctrl);
      }
    },

    destroy() {
      const ctrl = getCtrl();
      if (ctrl.destroyed) return;
      ctrl.destroyed = true;
      ctrl.epoch++;
      ctrl.queue = [];
      ctrl.textBuffer = "";
      ctrl.pendingOnStart = null;
      ctrl.pendingOnEnd = null;
      ctrl.running = false;
      ctrl.paused = false;
      ctrl.segmentEnded = false;
      ctrl.drainResolve = null;
      ctrl.elevenPlayer?.destroy();
      ctrl.elevenPlayer = null;
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    },
  });

  useEffect(() => {
    return () => { apiRef.current.destroy(); };
  }, []);

  return apiRef.current;
}