/**
 * WhiteboardCanvas — visual presentation layer for the live session.
 *
 * Renders live session text with word-by-word blur-in animation.
 * Whiteboard events (equations, diagrams, notes) shown as compact chips at the bottom.
 */
import { memo, useMemo, useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { ActiveWhiteboardItem, TutorEmotion } from "@/types";
import "katex/dist/katex.min.css";
import katex from "katex";
import { cn } from "@/lib/utils";

// ── Emotion accent — thin indicator stripe only, no background flood ──────

const EMOTION_DOT: Record<TutorEmotion, string> = {
  warm: "bg-amber-400", excited: "bg-yellow-400", calm: "bg-blue-400",
  curious: "bg-violet-400", serious: "bg-slate-400", friendly: "bg-emerald-400", neutral: "bg-primary",
};
const EMOTION_LABEL: Record<TutorEmotion, string> = {
  warm: "text-amber-600 dark:text-amber-400", excited: "text-yellow-600 dark:text-yellow-400",
  calm: "text-blue-600 dark:text-blue-400", curious: "text-violet-600 dark:text-violet-400",
  serious: "text-slate-500 dark:text-slate-300", friendly: "text-emerald-600 dark:text-emerald-400",
  neutral: "text-primary",
};

// ── Word-by-word animated text (blur-in per word) ────────────────────────

function AnimatedText({ text }: { text: string }) {
  // Split preserving **bold** as single tokens
  const tokens = useMemo(() => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    const out: Array<{ text: string; bold: boolean; i: number }> = [];
    let idx = 0;
    for (const part of parts) {
      if (part.startsWith("**") && part.endsWith("**")) {
        out.push({ text: part.slice(2, -2), bold: true, i: idx++ });
      } else {
        for (const w of part.split(/\s+/)) {
          if (w) out.push({ text: w, bold: false, i: idx++ });
        }
      }
    }
    return out;
  }, [text]);

  return (
    <span>
      {tokens.map((t) => (
        <motion.span
          key={t.i}
          initial={{ opacity: 0, y: 4, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ delay: t.i * 0.038, duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          className={cn("inline-block mr-[0.26em]", t.bold && "font-semibold text-primary")}
        >
          {t.text}
        </motion.span>
      ))}
    </span>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────

/** Strip surrounding single/double quotes that GPT wraps descriptions in. */
const cleanDesc = (d: string) => d.replace(/^['"]|['"]$/g, "").trim();

function tryRenderKatexInline(text: string): string | null {
  const math = /[=\-*/^_{}\\∫∑∏√∆∂∇≈≠≤≥∞αβγδεθλμπσφω]|\\frac|\\sqrt|\\int|\\sum|\\lim|\\sin|\\cos|\\tan/;
  if (!math.test(text)) return null;
  try {
    return katex.renderToString(text, { throwOnError: true, displayMode: false });
  } catch {
    try {
      return katex.renderToString(text.replace(/\^(\w)/g, "^{$1}"), { throwOnError: true, displayMode: false });
    } catch { return null; }
  }
}

function isCode(text: string): boolean {
  return /[{}();=].*[{}();=]/.test(text) || /^\s*(def |class |function |const |let |var )/.test(text);
}

// ── Whiteboard chip — compact annotation card ─────────────────────────────

type ChipKind = "math" | "visual" | "code" | "note";

const CHIP_STYLE: Record<ChipKind, { label: string; dot: string; card: string }> = {
  math:   { label: "Formula", dot: "bg-blue-500",    card: "border-blue-500/20 bg-blue-500/5 text-blue-700 dark:text-blue-300" },
  visual: { label: "Visual",  dot: "bg-amber-500",   card: "border-amber-500/20 bg-amber-500/5 text-amber-700 dark:text-amber-300" },
  code:   { label: "Code",    dot: "bg-emerald-500", card: "border-emerald-500/20 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300" },
  note:   { label: "Note",    dot: "bg-muted-foreground", card: "border-border bg-secondary/60 text-foreground" },
};

function WhiteboardChip({ item, index }: { item: ActiveWhiteboardItem; index: number }) {
  const desc = cleanDesc(item.description);
  let kind: ChipKind = "note";
  if (item.content_type === "equation" || tryRenderKatexInline(desc)) kind = "math";
  else if (item.content_type === "code" || isCode(desc)) kind = "code";
  else if (item.content_type === "diagram" || item.content_type === "chart" || item.content_type === "image") kind = "visual";

  const style = CHIP_STYLE[kind];
  const katexHtml = kind === "math" ? tryRenderKatexInline(desc) : null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 4 }}
      transition={{ delay: index * 0.06, duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={cn("shrink-0 border rounded-lg px-2.5 py-2 max-w-[200px] min-w-0", style.card)}
    >
      <div className="flex items-center gap-1.5 mb-1">
        <div className={cn("h-1 w-1 rounded-full shrink-0", style.dot)} />
        <span className="text-[9px] font-bold uppercase tracking-wider opacity-60">{style.label}</span>
      </div>
      {katexHtml ? (
        <div
          className="text-xs overflow-x-auto [&_.katex]:text-[11px] [&_.katex]:leading-tight"
          dangerouslySetInnerHTML={{ __html: katexHtml }}
        />
      ) : kind === "code" ? (
        <pre className="text-[10px] font-mono leading-snug truncate">{desc}</pre>
      ) : (
        <p className="text-[11px] leading-snug line-clamp-2 opacity-85">{desc}</p>
      )}
    </motion.div>
  );
}

// ── Echo opacity levels: index 0 = newest completed line (most visible) ────
const ECHO_OPACITY = [0.55, 0.32, 0.15];

// ── Main component ─────────────────────────────────────────────────────────

type WhiteboardCanvasProps = {
  items: ActiveWhiteboardItem[];
  streamingText: string;
  sessionTitle: string;
  isPaused: boolean;
  emotion?: TutorEmotion;
  recentLines?: { time: string; text: string }[];
};

export const WhiteboardCanvas = memo(function WhiteboardCanvas({
  items,
  streamingText,
  sessionTitle,
  isPaused,
  emotion = "neutral",
  recentLines = [],
}: WhiteboardCanvasProps) {
  const dot = EMOTION_DOT[emotion] ?? EMOTION_DOT.neutral;
  const label = EMOTION_LABEL[emotion] ?? EMOTION_LABEL.neutral;

  const [historyOpen, setHistoryOpen] = useState(false);
  const chipsRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateChipsScroll = useCallback(() => {
    const el = chipsRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(updateChipsScroll);
    return () => cancelAnimationFrame(id);
  }, [items, updateChipsScroll]);

  // Last 3 completed lines shown above streaming text (fading, oldest → newest)
  const echoSlice = recentLines.slice(-3);
console.log(recentLines, ' ffffffff')
  return (
    <div className="w-full h-full flex flex-col bg-background relative overflow-hidden">

      {/* Emotion accent stripe */}
      <motion.div
        animate={{ opacity: isPaused ? 0.25 : [0.5, 1, 0.5] }}
        transition={{ duration: 2.5, repeat: isPaused ? 0 : Infinity, ease: "easeInOut" }}
        className={cn("h-[2px] w-full shrink-0", dot)}
      />

      {/* Header */}
      <div className="flex items-center gap-2 px-4 pt-2 pb-1.5 shrink-0">
        <motion.div
          animate={isPaused ? { opacity: 0.3 } : { opacity: [1, 0.25, 1] }}
          transition={{ duration: 1.8, repeat: isPaused ? 0 : Infinity }}
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", dot)}
        />
        <span className={cn("text-[10px] font-semibold tabular-nums", label)}>
          {isPaused ? "Paused" : "Live"}
        </span>
        <span className="text-[10px] text-muted-foreground/60 truncate flex-1">{sessionTitle}</span>

        {/* Transcript history button — shown once we have any lines */}
        <AnimatePresence>
          {recentLines.length > 0 && (
            <motion.button
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              whileHover={{ scale: 1.15 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setHistoryOpen(true)}
              className="h-5 w-5 rounded flex items-center justify-center text-muted-foreground/45 hover:text-muted-foreground hover:bg-secondary transition-colors shrink-0"
              title="View full transcript"
            >
              <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15.5 12" />
              </svg>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Center — stacked transcript lines + active streaming text */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 sm:px-12 pb-2 min-h-0 overflow-hidden">
        <div className="w-full max-w-xl flex flex-col items-center gap-2">

          {/* Fading echo lines: oldest at top, most-recent completed nearest streaming */}
          <AnimatePresence>
            {echoSlice.map((line, i) => {
              const rankFromNewest = echoSlice.length - 1 - i; // 0 = most-recently completed
              const op = ECHO_OPACITY[Math.min(rankFromNewest, ECHO_OPACITY.length - 1)];
              const fontClass = rankFromNewest === 0 ? "text-xs sm:text-sm" : "text-[11px]";
              return (
                <motion.p
                  key={line.time}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: op, y: 0 }}
                  exit={{ opacity: 0, y: -4, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.38, ease: "easeOut" }}
                  className={cn(
                    "text-foreground text-center leading-relaxed w-full",
                    fontClass,
                  )}
                >
                  {line.text.replace(/\*\*([^*]+)\*\*/g, "$1")}
                </motion.p>
              );
            })}
          </AnimatePresence>

          {/* Thin separator between echo and active text */}
          <AnimatePresence>
            {echoSlice.length > 0 && !!streamingText && (
              <motion.div
                key="divider"
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 0.2 }}
                exit={{ scaleX: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className={cn("h-px w-8 rounded-full origin-center", dot)}
              />
            )}
          </AnimatePresence>

          {/* Active streaming text */}
          <AnimatePresence mode="wait">
            {streamingText ? (
              <motion.div
                key="streaming"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                className="w-full text-center"
              >
                <p className="text-sm sm:text-[15px] font-medium text-foreground leading-loose tracking-wide">
                  <AnimatedText text={streamingText} />
                  <motion.span
                    animate={{ opacity: [1, 0, 1] }}
                    transition={{ duration: 0.7, repeat: Infinity }}
                    className={cn("inline-block w-px h-[1em] ml-1 align-[-1px] rounded-full", dot)}
                  />
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-1.5"
              >
                {isPaused ? (
                  <span className="text-xs text-muted-foreground">Session paused</span>
                ) : (
                  [0, 1, 2].map((i) => (
                    <motion.div
                      key={i}
                      className={cn("h-1.5 w-1.5 rounded-full", dot)}
                      animate={{ scale: [1, 1.6, 1], opacity: [0.3, 0.7, 0.3] }}
                      transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.22 }}
                    />
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Chips strip with left/right scroll-fade indicators */}
      <AnimatePresence>
        {items.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.35 }}
            className="shrink-0 pb-3 pt-1 relative"
          >
            {/* Left fade gradient when scrolled right */}
            <AnimatePresence>
              {canScrollLeft && (
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="absolute left-0 inset-y-0 w-10 bg-gradient-to-r from-background to-transparent pointer-events-none z-10"
                />
              )}
            </AnimatePresence>

            <div
              ref={chipsRef}
              onScroll={updateChipsScroll}
              className="flex items-start gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden justify-center"
            >
              {items.map((item, i) => (
                <WhiteboardChip key={item.id} item={item} index={i} />
              ))}
            </div>

            {/* Right fade gradient when more chips are hidden */}
            <AnimatePresence>
              {canScrollRight && (
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="absolute right-0 inset-y-0 w-10 bg-gradient-to-l from-background to-transparent pointer-events-none z-10"
                />
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Transcript history overlay ─────────────────────────────────────── */}
      <AnimatePresence>
        {historyOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 z-40 bg-background/75 backdrop-blur-sm"
              onClick={() => setHistoryOpen(false)}
            />

            {/* Panel */}
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-3 bottom-3 top-3 z-50 flex flex-col rounded-xl border border-border bg-background/96 shadow-2xl overflow-hidden"
            >
              {/* Panel header */}
              <div className="flex items-center justify-between px-4 pt-3 pb-2.5 border-b border-border shrink-0">
                <div className="flex items-center gap-2">
                  <div className={cn("h-1.5 w-1.5 rounded-full", dot)} />
                  <span className="text-xs font-semibold text-foreground">Transcript</span>
                  <span className="text-[10px] text-muted-foreground bg-secondary rounded-full px-2 py-0.5 font-medium">
                    {recentLines.length} line{recentLines.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setHistoryOpen(false)}
                  className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </motion.button>
              </div>

              {/* Scrollable lines */}
              <div className="flex-1 overflow-y-auto min-h-0 px-4 py-3 space-y-3">
                {recentLines.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center pt-6">No transcript yet.</p>
                ) : (
                  recentLines.map((line, i) => (
                    <motion.div
                      key={line.time + i}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: Math.min(i, 15) * 0.025, duration: 0.22 }}
                      className="flex gap-2.5 items-start"
                    >
                      <span className="text-[9px] text-muted-foreground/40 font-mono tabular-nums pt-[2px] shrink-0 w-10 text-right">
                        {line.time}
                      </span>
                      <p className="text-xs text-foreground/75 leading-relaxed flex-1">
                        {line.text.replace(/\*\*([^*]+)\*\*/g, "$1")}
                      </p>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
});

export default WhiteboardCanvas;
