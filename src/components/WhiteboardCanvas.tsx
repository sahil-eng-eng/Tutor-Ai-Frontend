/**
 * WhiteboardCanvas — structured streaming presentation for live sessions.
 *
 * Three-part layout:
 *   TOP_PART    — live indicator, segment title, block navigation chips
 *   MIDDLE_PART — active block "TV screen" + completed block accordion sidebar
 *   BOTTOM_PART — notes panel (user-written + AI-generated, horizontal scroll)
 *
 * Block lifecycle:
 *   block_start  → expanding card opens and fills the MIDDLE_PART center screen
 *   [content streams in live — section, visual_hint, text, list, question]
 *   block_end    → card collapses into accordion, moves to left sidebar
 */
import { memo, useMemo, useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { TutorEmotion, StreamBlock, BlockContentItem, NoteItem } from "@/types";
import { cn } from "@/lib/utils";

// ── Emotion accent ─────────────────────────────────────────────────────────

const EMOTION_DOT: Record<TutorEmotion, string> = {
  warm: "bg-amber-400",
  excited: "bg-yellow-400",
  calm: "bg-blue-400",
  curious: "bg-violet-400",
  serious: "bg-slate-400",
  friendly: "bg-emerald-400",
  neutral: "bg-primary",
};
const EMOTION_LABEL: Record<TutorEmotion, string> = {
  warm: "text-amber-600 dark:text-amber-400",
  excited: "text-yellow-600 dark:text-yellow-400",
  calm: "text-blue-600 dark:text-blue-400",
  curious: "text-violet-600 dark:text-violet-400",
  serious: "text-slate-500 dark:text-slate-300",
  friendly: "text-emerald-600 dark:text-emerald-400",
  neutral: "text-primary",
};

// ── Word-by-word animated text (blur-in per word) ────────────────────────

function AnimatedText({ text }: { text: string }) {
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
          transition={{ delay: t.i * 0.035, duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={cn("inline-block mr-[0.24em]", t.bold && "font-semibold text-primary")}
        >
          {t.text}
        </motion.span>
      ))}
    </span>
  );
}

// ── Simple markdown renderer — handles **bold**, *italic*, `code`, headings, lists ──

function SimpleMarkdown({ text, className }: { text: string; className?: string }) {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];

  function renderInline(line: string, key: string): React.ReactNode {
    // Split by bold, italic, code spans
    const parts: React.ReactNode[] = [];
    const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let pIdx = 0;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(<span key={`${key}-${pIdx++}`}>{line.slice(lastIndex, match.index)}</span>);
      }
      const m = match[0];
      if (m.startsWith("**")) {
        parts.push(<strong key={`${key}-${pIdx++}`} className="font-semibold">{m.slice(2, -2)}</strong>);
      } else if (m.startsWith("`")) {
        parts.push(<code key={`${key}-${pIdx++}`} className="bg-secondary/60 px-1 py-0.5 rounded text-[10px] font-mono">{m.slice(1, -1)}</code>);
      } else if (m.startsWith("*")) {
        parts.push(<em key={`${key}-${pIdx++}`} className="italic">{m.slice(1, -1)}</em>);
      }
      lastIndex = match.index + m.length;
    }
    if (lastIndex < line.length) {
      parts.push(<span key={`${key}-${pIdx}`}>{line.slice(lastIndex)}</span>);
    }
    return parts.length > 0 ? <>{parts}</> : line;
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("### ")) {
      elements.push(<p key={i} className="text-[11px] font-semibold text-foreground/80 mt-1.5 mb-0.5">{renderInline(line.slice(4), `h3-${i}`)}</p>);
    } else if (line.startsWith("## ")) {
      elements.push(<p key={i} className="text-[12px] font-bold text-foreground/85 mt-2 mb-0.5">{renderInline(line.slice(3), `h2-${i}`)}</p>);
    } else if (line.startsWith("# ")) {
      elements.push(<p key={i} className="text-[13px] font-bold text-foreground mt-2 mb-1">{renderInline(line.slice(2), `h1-${i}`)}</p>);
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      elements.push(
        <div key={i} className="flex gap-1.5 ml-2">
          <span className="text-muted-foreground/50 shrink-0">•</span>
          <span>{renderInline(line.slice(2), `li-${i}`)}</span>
        </div>
      );
    } else if (line.trim() === "") {
      elements.push(<div key={i} className="h-1" />);
    } else {
      elements.push(<p key={i}>{renderInline(line, `p-${i}`)}</p>);
    }
  }

  return <div className={cn("text-[11px] text-foreground/75 leading-snug space-y-0.5", className)}>{elements}</div>;
}

// ── Time formatter ────────────────────────────────────────────────────

function formatNoteTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ── Render node builder — groups list_item entries between markers ─────────

type RenderNode =
  | { kind: "section"; heading: string }
  | { kind: "visual_hint"; text: string; image_url?: string | null }
  | { kind: "text"; value: string }
  | { kind: "list"; items: string[] }
  | { kind: "question"; question: string; options: string[]; answer: string };

function buildRenderNodes(content: BlockContentItem[]): RenderNode[] {
  const nodes: RenderNode[] = [];
  let i = 0;
  while (i < content.length) {
    const c = content[i];
    if (c.kind === "list_start") {
      const items: string[] = [];
      i++;
      while (i < content.length && content[i].kind !== "list_end") {
        if (content[i].kind === "list_item") {
          items.push((content[i] as { kind: "list_item"; value: string }).value);
        }
        i++;
      }
      nodes.push({ kind: "list", items });
      i++; // skip list_end
    } else if (c.kind !== "list_item" && c.kind !== "list_end") {
      nodes.push(c as RenderNode);
      i++;
    } else {
      i++;
    }
  }
  return nodes;
}

// ── MCQ Question card (manages its own local answer state) ────────────────

type McqState = { selected: number | null; answered: boolean; isCorrect: boolean | null };

function QuestionCard({
  question,
  options,
  answer,
}: {
  question: string;
  options: string[];
  answer: string;
}) {
  const [state, setState] = useState<McqState>({ selected: null, answered: false, isCorrect: null });
  const correctIdx = answer.toUpperCase().charCodeAt(0) - 65;

  const handleSelect = (idx: number) => {
    if (state.answered) return;
    setState({ selected: idx, answered: true, isCorrect: idx === correctIdx });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-xl border border-primary/20 bg-card overflow-hidden shadow-sm"
    >
      <div className="px-3.5 py-2 border-b border-border/60 bg-primary/5 flex items-center gap-2">
        <svg className="h-3 w-3 text-primary shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        <span className="text-[10px] font-semibold text-primary uppercase tracking-wide">Practice Question</span>
      </div>
      <div className="px-3.5 pt-3 pb-2">
        <p className="text-[13px] font-medium text-foreground leading-snug">{question}</p>
      </div>
      <div className="px-3.5 pb-3.5 space-y-1.5">
        {options.map((opt, j) => {
          const letter = String.fromCharCode(65 + j);
          const isSelected = state.selected === j;
          const isCorrectOpt = j === correctIdx;
          const answered = state.answered;
          return (
            <motion.button
              key={j}
              whileHover={!answered ? { x: 2 } : {}}
              whileTap={!answered ? { scale: 0.98 } : {}}
              onClick={() => handleSelect(j)}
              disabled={answered}
              className={cn(
                "w-full text-left rounded-lg border px-3 py-2 text-xs transition-all duration-200 flex items-center gap-2.5",
                answered && isCorrectOpt ? "border-success bg-success/10 text-success" :
                answered && isSelected && !isCorrectOpt ? "border-destructive bg-destructive/10 text-destructive" :
                isSelected && !answered ? "border-primary bg-primary/10 text-primary" :
                "border-border text-foreground hover:border-primary/40 hover:bg-secondary/60",
              )}
            >
              <span className={cn(
                "h-4 w-4 rounded-full border flex items-center justify-center text-[9px] font-bold shrink-0",
                answered && isCorrectOpt ? "border-success bg-success/20 text-success" :
                answered && isSelected && !isCorrectOpt ? "border-destructive bg-destructive/20 text-destructive" :
                isSelected && !answered ? "border-primary bg-primary/15 text-primary" :
                "border-border bg-background text-muted-foreground",
              )}>
                {answered && isCorrectOpt ? (
                  <svg className="h-2 w-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : answered && isSelected && !isCorrectOpt ? (
                  <svg className="h-2 w-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                ) : letter}
              </span>
              <span className="flex-1 leading-snug">{opt.replace(/^[A-Ea-e][).\s]\s*/, "")}</span>
            </motion.button>
          );
        })}
      </div>
      <AnimatePresence>
        {state.answered && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className={cn(
              "px-3.5 py-2.5 border-t text-xs leading-relaxed",
              state.isCorrect ? "border-success/30 bg-success/5 text-success" : "border-amber-500/30 bg-amber-500/5 text-foreground",
            )}>
              <span className="font-medium">
                {state.isCorrect ? "Correct! " : `The correct answer is ${answer.toUpperCase()}. `}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Image lightbox overlay ────────────────────────────────────────────────

function ImageLightbox({ src, alt, onClose }: { src: string; alt?: string; onClose: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.85, opacity: 0 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative max-w-[90vw] max-h-[85vh] flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={alt || "Educational diagram"}
          className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl"
        />
        {alt && (
          <p className="mt-2 text-xs text-white/70 text-center max-w-md leading-snug">{alt}</p>
        )}
      </motion.div>
      <button
        onClick={onClose}
        className="absolute top-4 right-4 h-8 w-8 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </motion.div>
  );
}

// ── Image carousel for multiple images in a block ─────────────────────────

function ImageCarousel({
  images,
}: {
  images: { url: string; alt: string }[];
}) {
  const [current, setCurrent] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  if (images.length === 0) return null;

  if (images.length === 1) {
    const img = images[0];
    return (
      <>
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative rounded-lg overflow-hidden border border-border/40 bg-secondary/20 cursor-pointer group"
          onClick={() => setLightboxIdx(0)}
        >
          <img
            src={img.url}
            alt={img.alt}
            className="w-full max-h-[280px] object-contain"
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
            <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 rounded-full p-2">
              <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
              </svg>
            </div>
          </div>
        </motion.div>
        <AnimatePresence>
          {lightboxIdx !== null && (
            <ImageLightbox src={img.url} alt={img.alt} onClose={() => setLightboxIdx(null)} />
          )}
        </AnimatePresence>
      </>
    );
  }

  // Multiple images — carousel with dots
  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative rounded-lg overflow-hidden border border-border/40 bg-secondary/20"
      >
        <div className="relative cursor-pointer group" onClick={() => setLightboxIdx(current)}>
          <AnimatePresence mode="wait">
            <motion.img
              key={current}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              src={images[current].url}
              alt={images[current].alt}
              className="w-full max-h-[280px] object-contain"
            />
          </AnimatePresence>
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
            <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 rounded-full p-2">
              <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
              </svg>
            </div>
          </div>
        </div>

        {/* Navigation arrows */}
        <button
          onClick={(e) => { e.stopPropagation(); setCurrent((c) => (c - 1 + images.length) % images.length); }}
          className="absolute left-1.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 transition-colors"
        >
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); setCurrent((c) => (c + 1) % images.length); }}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 transition-colors"
        >
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>

        {/* Dots indicator */}
        <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5">
          {images.map((_, i) => (
            <button
              key={i}
              onClick={(e) => { e.stopPropagation(); setCurrent(i); }}
              className={cn(
                "h-1.5 w-1.5 rounded-full transition-all",
                i === current ? "bg-white w-3" : "bg-white/50 hover:bg-white/70",
              )}
            />
          ))}
        </div>
      </motion.div>
      <AnimatePresence>
        {lightboxIdx !== null && (
          <ImageLightbox
            src={images[lightboxIdx].url}
            alt={images[lightboxIdx].alt}
            onClose={() => setLightboxIdx(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

// ── Block image panel (right side of active block) ────────────────────────

function BlockImagePanel({ imageUrl, blockTitle }: { imageUrl?: string | null; blockTitle: string }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  if (!imageUrl && imageUrl !== null) return null;

  // No visual_hint — don't show panel at all
  // imageUrl === null means hint exists but image not ready yet (shimmer)
  // imageUrl === undefined means no visual_hint in this block

  return (
    <>
      <div className="w-[260px] shrink-0 border-l border-border/40 flex flex-col items-center justify-center p-3 bg-secondary/10">
        <AnimatePresence mode="wait">
          {imageUrl && !imgError ? (
            <motion.div
              key="image"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="w-full h-full flex items-center justify-center cursor-pointer group"
              onClick={() => setLightboxOpen(true)}
            >
              <img
                src={imageUrl}
                alt={blockTitle}
                className="max-w-full max-h-full object-contain rounded-lg shadow-md group-hover:shadow-lg transition-shadow"
                onError={() => setImgError(true)}
              />
            </motion.div>
          ) : imageUrl === null ? (
            /* Shimmer placeholder — image generating */
            <motion.div
              key="shimmer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full flex flex-col items-center justify-center gap-3"
            >
              <motion.div
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                className="w-[90%] aspect-[16/9] rounded-lg bg-gradient-to-br from-primary/10 via-primary/5 to-secondary/20 border border-primary/10"
              />
              <span className="text-[9px] text-muted-foreground/40 font-medium">Generating image...</span>
            </motion.div>
          ) : (
            /* Fallback — generation failed */
            <motion.div
              key="fallback"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full h-full flex flex-col items-center justify-center gap-2 text-muted-foreground/30"
            >
              <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
              <span className="text-[9px]">Image unavailable</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {lightboxOpen && imageUrl && (
          <ImageLightbox src={imageUrl} onClose={() => setLightboxOpen(false)} />
        )}
      </AnimatePresence>
    </>
  );
}

// ── Image float panel (right-floated inside active block, text wraps around) ─

type ImageFloatEntry = { url: string | null; alt: string };

// Default dimensions for the floating image panel
const IMG_FLOAT_DEFAULT_W = 340;
const IMG_FLOAT_DEFAULT_H = 240;
const IMG_FLOAT_MIN_W = 160;
const IMG_FLOAT_MIN_H = 120;
const IMG_FLOAT_MAX_W = 640;
const IMG_FLOAT_MAX_H = 560;

function BlockImageFloat({ images }: { images: ImageFloatEntry[] }) {
  const [merged, setMerged] = useState(false);
  const [sliderIdx, setSliderIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // ── Resizable state ────────────────────────────────────────────────────
  const [dims, setDims] = useState({ width: IMG_FLOAT_DEFAULT_W, height: IMG_FLOAT_DEFAULT_H });
  const [isResizing, setIsResizing] = useState(false);
  const dragOrigin = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

  const startResize = useCallback((e: React.MouseEvent, kind: "sw" | "w" | "s") => {
    e.preventDefault();
    e.stopPropagation();
    dragOrigin.current = { x: e.clientX, y: e.clientY, w: dims.width, h: dims.height };
    setIsResizing(true);

    const onMove = (ev: MouseEvent) => {
      if (!dragOrigin.current) return;
      // Horizontal: panel is right-floated, so dragging LEFT (negative dx) expands it
      const dx = ev.clientX - dragOrigin.current.x;
      const dy = ev.clientY - dragOrigin.current.y;
      setDims((prev) => ({
        width: kind === "s" ? prev.width : Math.max(IMG_FLOAT_MIN_W, Math.min(IMG_FLOAT_MAX_W, dragOrigin.current!.w - dx)),
        height: kind === "w" ? prev.height : Math.max(IMG_FLOAT_MIN_H, Math.min(IMG_FLOAT_MAX_H, dragOrigin.current!.h + dy)),
      }));
    };
    const onUp = () => {
      dragOrigin.current = null;
      setIsResizing(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [dims.width, dims.height]);

  // Clamp slider index if the images array shrinks
  useEffect(() => {
    if (images.length > 0 && sliderIdx >= images.length) {
      setSliderIdx(images.length - 1);
    }
  }, [images.length, sliderIdx]);

  if (images.length === 0) return null;

  const hasMultiple = images.length > 1;
  const showMergePrompt = hasMultiple && !merged;
  const currentImg = images[sliderIdx];

  // Resolve lightbox src safely
  const lightboxSrc =
    lightboxIdx !== null && typeof images[lightboxIdx]?.url === "string"
      ? (images[lightboxIdx].url as string)
      : null;

  // Per-image height: in stacked mode divide evenly so all images fit, with a cap
  const stackImgH = Math.min(dims.height, Math.floor(dims.height / Math.max(1, images.length)));

  return (
    <div
      className="float-right ml-4 mb-3 space-y-1.5 relative select-none"
      style={{ width: dims.width }}
    >
      {/* Merge into Slider prompt — appears once 2+ images exist */}
      <AnimatePresence>
        {showMergePrompt && (
          <motion.button
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            onClick={() => setMerged(true)}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-[10px] font-medium text-primary hover:bg-primary/10 transition-colors"
          >
            <svg className="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
            Merge into Slider
          </motion.button>
        )}
      </AnimatePresence>

      {/* ── Merged slider mode ── */}
      {merged ? (
        <div
          className="relative rounded-lg overflow-hidden border border-border/40 bg-secondary/20"
          style={{ height: dims.height }}
        >
          <AnimatePresence mode="wait">
            {typeof currentImg?.url === "string" ? (
              <motion.img
                key={`slide-${sliderIdx}`}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.22 }}
                src={currentImg.url}
                alt={currentImg.alt}
                className="w-full h-full object-contain cursor-pointer"
                onClick={() => setLightboxIdx(sliderIdx)}
              />
            ) : (
              <motion.div
                key={`shimmer-${sliderIdx}`}
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                className="w-full h-full bg-gradient-to-br from-primary/10 via-primary/5 to-secondary/20"
              />
            )}
          </AnimatePresence>

          {/* Navigation arrows */}
          {images.length > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); setSliderIdx((c) => (c - 1 + images.length) % images.length); }}
                className="absolute left-1.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 transition-colors"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setSliderIdx((c) => (c + 1) % images.length); }}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 transition-colors"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>

              {/* Dot indicators */}
              <div className="absolute bottom-2 inset-x-0 flex items-center justify-center gap-1.5">
                {images.map((_, i) => (
                  <button
                    key={i}
                    onClick={(e) => { e.stopPropagation(); setSliderIdx(i); }}
                    className={cn(
                      "rounded-full transition-all",
                      i === sliderIdx ? "h-1.5 w-3 bg-white" : "h-1.5 w-1.5 bg-white/50 hover:bg-white/70",
                    )}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        /* ── Stacked mode — one tile per visual hint ── */
        <div className="space-y-2">
          {images.map((img, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.08, duration: 0.3 }}
              className="relative rounded-lg overflow-hidden border border-border/40 bg-secondary/20"
              style={{ height: stackImgH }}
            >
              {typeof img.url === "string" ? (
                <div className="w-full h-full cursor-pointer group" onClick={() => setLightboxIdx(i)}>
                  <img
                    src={img.url}
                    alt={img.alt}
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 rounded-full p-1.5">
                      <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                      </svg>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1.5">
                  <motion.div
                    animate={{ opacity: [0.3, 0.6, 0.3] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="w-full h-full absolute inset-0 bg-gradient-to-br from-primary/10 via-primary/5 to-secondary/20"
                  />
                  <span className="relative text-[9px] text-muted-foreground/40 font-medium">Generating...</span>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* ── Resize handles ─────────────────────────────────────────────────
           • Bottom-left corner  → resize both width + height   (sw)
           • Left edge           → resize width only             (w)
           • Bottom edge         → resize height only            (s)
           Panel is right-floated: dragging left expands width.
      ──────────────────────────────────────────────────────────────────── */}
      {/* Left-edge drag strip */}
      <div
        className="absolute top-0 left-0 w-1.5 cursor-ew-resize hover:bg-primary/20 active:bg-primary/40 transition-colors rounded-l"
        onMouseDown={(e) => startResize(e, "w")}
        style={{ bottom: 12 }}
      />
      {/* Bottom-edge drag strip */}
      <div
        className="absolute bottom-0 h-1.5 cursor-ns-resize hover:bg-primary/20 active:bg-primary/40 transition-colors rounded-b"
        onMouseDown={(e) => startResize(e, "s")}
        style={{ left: 12, right: 0 }}
      />
      {/* Corner handle — drag to resize both */}
      <div
        className={cn(
          "absolute bottom-0 left-0 h-4 w-4 cursor-sw-resize rounded-bl flex items-end justify-start p-0.5 transition-opacity",
          isResizing ? "opacity-100" : "opacity-40 hover:opacity-100",
        )}
        onMouseDown={(e) => startResize(e, "sw")}
      >
        <svg viewBox="0 0 8 8" className="h-2.5 w-2.5 text-muted-foreground/60" fill="currentColor">
          <rect x="1" y="0" width="2" height="8" rx="1" />
          <rect x="0" y="5" width="8" height="2" rx="1" />
          <rect x="1" y="5" width="2" height="2" rx="0.5" />
        </svg>
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxSrc && (
          <ImageLightbox
            src={lightboxSrc}
            alt={lightboxIdx !== null ? images[lightboxIdx]?.alt : undefined}
            onClose={() => setLightboxIdx(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Block content renderer (lives inside the open "TV screen" card) ────────

function BlockContentRenderer({
  content,
  streamingText,
  dot,
}: {
  content: BlockContentItem[];
  streamingText?: string;
  dot: string;
}) {
  const nodes = useMemo(() => buildRenderNodes(content), [content]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [nodes.length, streamingText]);

  // Separate visual hints (→ right-float panel) from other content (→ inline flow)
  const visualHints = useMemo(
    () => nodes.filter((n): n is Extract<RenderNode, { kind: "visual_hint" }> => n.kind === "visual_hint"),
    [nodes],
  );
  const contentNodes = useMemo(
    () => nodes.filter((n) => n.kind !== "visual_hint"),
    [nodes],
  );
  const imageEntries = useMemo(
    () => visualHints.map((vh) => ({ url: vh.image_url ?? null, alt: vh.text })),
    [visualHints],
  );

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 min-h-0">
      {/* Float panel anchored to the right — text content wraps around it */}
      {visualHints.length > 0 && <BlockImageFloat images={imageEntries} />}

      <div className="space-y-3">
        {contentNodes.map((node, i) => {
          if (node.kind === "section") {
            return (
              <motion.div key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="pt-1 text-center">
                <p className="text-sm font-semibold text-foreground/80 leading-snug">{node.heading}</p>
                <div className={cn("h-px w-10 mx-auto mt-1.5 rounded-full opacity-35", dot)} />
              </motion.div>
            );
          }
          if (node.kind === "text") {
            return (
              <motion.p key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="text-[13px] text-foreground/85 leading-relaxed">
                {node.value.replace(/\*\*([^*]+)\*\*/g, "$1")}
              </motion.p>
            );
          }
          if (node.kind === "list") {
            return (
              <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 px-1 pb-0.5">Key Points</p>
                {node.items.map((item, j) => (
                  <motion.div
                    key={j}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: j * 0.07, duration: 0.28 }}
                    className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/6 px-3.5 py-2.5 shadow-sm"
                  >
                    <span className="h-5 w-5 rounded-full bg-primary/15 border border-primary/30 text-[10px] font-bold text-primary flex items-center justify-center shrink-0 mt-0.5">
                      {j + 1}
                    </span>
                    <p className="text-[12.5px] text-foreground/90 leading-snug flex-1">{item.replace(/^[•\-*]\s*/, "")}</p>
                  </motion.div>
                ))}
              </motion.div>
            );
          }
          if (node.kind === "question") {
            return <QuestionCard key={i} question={node.question} options={node.options} answer={node.answer} />;
          }
          return null;
        })}

        {/* TTS-synced streaming text — animated while the current chunk is being spoken */}
        {streamingText && (
          <motion.div
            key="streaming-text"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-[13px] text-foreground leading-relaxed"
          >
            <AnimatedText text={streamingText} />
            <motion.span
              animate={{ opacity: [1, 0, 1] }}
              transition={{ duration: 0.65, repeat: Infinity }}
              className={cn("inline-block w-[2px] h-[1em] ml-1 align-[-1px] rounded-full", dot)}
            />
          </motion.div>
        )}
      </div>

      {/* Clear the float so the container expands past the image panel */}
      <div style={{ clear: "both" }} />
    </div>
  );
}

// ── Completed block accordion (left sidebar tile) ─────────────────────────

function CompletedBlockAccordion({ block, index }: { block: StreamBlock; index: number }) {
  const [open, setOpen] = useState(false);
  const nodes = useMemo(() => buildRenderNodes(block.content), [block.content]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: index * 0.05, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="border border-border rounded-xl bg-card overflow-hidden shadow-sm"
    >
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-secondary/40 transition-colors"
      >
        <div className="h-4 w-4 rounded-full bg-success/15 border border-success/30 flex items-center justify-center shrink-0">
          <svg className="h-2.5 w-2.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <span className="text-[11px] font-medium text-foreground flex-1 truncate leading-snug">{block.title}</span>
        {block.imageUrl && (
          <img src={block.imageUrl} alt="" className="h-6 w-6 rounded object-cover border border-border/50 shrink-0" />
        )}
        <motion.svg
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="h-3 w-3 text-muted-foreground shrink-0"
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </motion.svg>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 pt-1.5 space-y-2 border-t border-border/50">
              {nodes.map((node, i) => {
                if (node.kind === "section") return <p key={i} className="text-[11px] font-semibold text-foreground/70 pt-0.5">{node.heading}</p>;
                if (node.kind === "visual_hint") {
                  return (
                    <div key={i} className="rounded-lg overflow-hidden">
                      {node.image_url ? (
                        <img src={node.image_url} alt={node.text} className="w-full max-h-36 object-contain rounded-md border border-border/30" />
                      ) : (
                        <div className="rounded border border-amber-400/30 bg-amber-50 dark:bg-amber-950/30 overflow-hidden">
                          <p className="text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed px-2.5 py-2">{node.text}</p>
                        </div>
                      )}
                    </div>
                  );
                }
                if (node.kind === "text") return <p key={i} className="text-[11px] text-foreground/70 leading-relaxed">{node.value.replace(/\*\*([^*]+)\*\*/g, "$1")}</p>;
                if (node.kind === "list") {
                  return (
                    <div key={i} className="space-y-1.5">
                      <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/50 px-0.5 pb-0.5">Key Points</p>
                      {node.items.map((item, j) => (
                        <div key={j} className="flex items-start gap-2 rounded-lg border border-primary/15 bg-primary/5 px-2.5 py-2">
                          <span className="h-4 w-4 rounded-full bg-primary/15 border border-primary/25 text-[9px] font-bold text-primary flex items-center justify-center shrink-0 mt-0.5">
                            {j + 1}
                          </span>
                          <p className="text-[11px] text-foreground/80 leading-snug flex-1">{item.replace(/^[•\-*]\s*/, "")}</p>
                        </div>
                      ))}
                    </div>
                  );
                }
                if (node.kind === "question") {
                  return <QuestionCard key={i} question={node.question} options={node.options} answer={node.answer} />;
                }
                return null;
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Block Reference Tree — dynamic relationship graph ─────────────────────

type TreeNode = {
  block: StreamBlock;
  /** How many blocks reference this block (higher = more prominent) */
  refCount: number;
  /** Depth level in the tree (0 = root) */
  depth: number;
};

// ── Vibrant color palette for tree nodes ──────────────────────────────────

const TREE_NODE_COLORS = [
  { bg: "bg-blue-50 dark:bg-blue-950/40", border: "border-blue-300/50 dark:border-blue-700/50", accent: "bg-blue-500", text: "text-blue-700 dark:text-blue-300", arrow: "#3b82f6" },
  { bg: "bg-violet-50 dark:bg-violet-950/40", border: "border-violet-300/50 dark:border-violet-700/50", accent: "bg-violet-500", text: "text-violet-700 dark:text-violet-300", arrow: "#8b5cf6" },
  { bg: "bg-emerald-50 dark:bg-emerald-950/40", border: "border-emerald-300/50 dark:border-emerald-700/50", accent: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-300", arrow: "#10b981" },
  { bg: "bg-amber-50 dark:bg-amber-950/40", border: "border-amber-300/50 dark:border-amber-700/50", accent: "bg-amber-500", text: "text-amber-700 dark:text-amber-300", arrow: "#f59e0b" },
  { bg: "bg-rose-50 dark:bg-rose-950/40", border: "border-rose-300/50 dark:border-rose-700/50", accent: "bg-rose-500", text: "text-rose-700 dark:text-rose-300", arrow: "#f43f5e" },
  { bg: "bg-cyan-50 dark:bg-cyan-950/40", border: "border-cyan-300/50 dark:border-cyan-700/50", accent: "bg-cyan-500", text: "text-cyan-700 dark:text-cyan-300", arrow: "#06b6d4" },
  { bg: "bg-orange-50 dark:bg-orange-950/40", border: "border-orange-300/50 dark:border-orange-700/50", accent: "bg-orange-500", text: "text-orange-700 dark:text-orange-300", arrow: "#f97316" },
  { bg: "bg-pink-50 dark:bg-pink-950/40", border: "border-pink-300/50 dark:border-pink-700/50", accent: "bg-pink-500", text: "text-pink-700 dark:text-pink-300", arrow: "#ec4899" },
];

function BlockReferenceTree({ blocks }: { blocks: StreamBlock[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ id: string } | { canvas: true } | null>(null);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const [nodeOffsets, setNodeOffsets] = useState<Record<string, { dx: number; dy: number }>>({});

  // Color assignment per block (stable via index)
  const colorMap = useMemo(() => {
    const m = new Map<string, typeof TREE_NODE_COLORS[0]>();
    blocks.forEach((b, i) => m.set(b.id, TREE_NODE_COLORS[i % TREE_NODE_COLORS.length]));
    return m;
  }, [blocks]);

  // Build tree structure — layers by depth (horizontal: column = depth)
  const { columns, blockMap, edges } = useMemo(() => {
    const bMap = new Map<string, StreamBlock>();
    blocks.forEach((b) => bMap.set(b.id, b));

    const depths = new Map<string, number>();
    const visited = new Set<string>();

    function computeDepth(id: string): number {
      if (depths.has(id)) return depths.get(id)!;
      if (visited.has(id)) return 0;
      visited.add(id);
      const block = bMap.get(id);
      const refs = block?.references || [];
      if (refs.length === 0) { depths.set(id, 0); return 0; }
      const maxParent = Math.max(...refs.map((r) => (bMap.has(r) ? computeDepth(r) : -1)));
      const d = maxParent + 1;
      depths.set(id, d);
      return d;
    }
    blocks.forEach((b) => computeDepth(b.id));

    const colMap = new Map<number, StreamBlock[]>();
    blocks.forEach((b) => {
      const d = depths.get(b.id) || 0;
      if (!colMap.has(d)) colMap.set(d, []);
      colMap.get(d)!.push(b);
    });
    const maxDepth = Math.max(...Array.from(colMap.keys()), 0);
    const cols: StreamBlock[][] = [];
    for (let d = 0; d <= maxDepth; d++) cols.push(colMap.get(d) || []);

    const edgeList: { from: string; to: string }[] = [];
    blocks.forEach((b) => {
      (b.references || []).forEach((refId) => {
        if (bMap.has(refId)) edgeList.push({ from: refId, to: b.id });
      });
    });

    return { columns: cols, blockMap: bMap, edges: edgeList };
  }, [blocks]);

  // Node positions — computed from column/row index + offsets from dragging
  const NODE_W = 200;
  const NODE_H_COLLAPSED = 72;
  const NODE_H_EXPANDED = 280;
  const COL_GAP = 80;
  const ROW_GAP = 24;

  const nodePositions = useMemo(() => {
    const positions: Record<string, { x: number; y: number; w: number; h: number }> = {};
    columns.forEach((col, colIdx) => {
      const totalH = col.reduce((sum, b) => {
        const h = expandedId === b.id ? NODE_H_EXPANDED : NODE_H_COLLAPSED;
        return sum + h + ROW_GAP;
      }, -ROW_GAP);
      let y = -totalH / 2;
      col.forEach((b) => {
        const h = expandedId === b.id ? NODE_H_EXPANDED : NODE_H_COLLAPSED;
        const off = nodeOffsets[b.id] || { dx: 0, dy: 0 };
        positions[b.id] = {
          x: colIdx * (NODE_W + COL_GAP) + off.dx,
          y: y + off.dy,
          w: NODE_W,
          h,
        };
        y += h + ROW_GAP;
      });
    });
    return positions;
  }, [columns, expandedId, nodeOffsets]);

  // Canvas bounds for centering
  const canvasBounds = useMemo(() => {
    const vals = Object.values(nodePositions);
    if (vals.length === 0) return { minX: 0, minY: 0, maxX: 400, maxY: 300 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    vals.forEach(({ x, y, w, h }) => {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x + w > maxX) maxX = x + w;
      if (y + h > maxY) maxY = y + h;
    });
    return { minX, minY, maxX, maxY };
  }, [nodePositions]);

  // Auto-center on first render
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const { minX, minY, maxX, maxY } = canvasBounds;
    const cw = el.clientWidth, ch = el.clientHeight;
    const tw = maxX - minX + 80, th = maxY - minY + 80;
    const fitZoom = Math.min(cw / tw, ch / th, 1);
    setZoom(fitZoom);
    setPan({ x: (cw - tw * fitZoom) / 2 - minX * fitZoom + 40 * fitZoom, y: (ch - th * fitZoom) / 2 - minY * fitZoom + 40 * fitZoom });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocks.length]);

  // Wheel zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.001;
    setZoom((z) => Math.max(0.2, Math.min(3, z + delta)));
  }, []);

  // Pointer events for dragging
  const handlePointerDown = useCallback((e: React.PointerEvent, nodeId?: string) => {
    if (nodeId) {
      setDragging({ id: nodeId });
      dragStart.current = { x: e.clientX, y: e.clientY, panX: (nodeOffsets[nodeId]?.dx || 0), panY: (nodeOffsets[nodeId]?.dy || 0) };
    } else {
      setDragging({ canvas: true });
      dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    }
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }, [nodeOffsets, pan]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    if ("canvas" in dragging) {
      setPan({ x: dragStart.current.panX + dx, y: dragStart.current.panY + dy });
    } else {
      setNodeOffsets((prev) => ({
        ...prev,
        [dragging.id]: { dx: dragStart.current.panX + dx / zoom, dy: dragStart.current.panY + dy / zoom },
      }));
    }
  }, [dragging, zoom]);

  const handlePointerUp = useCallback(() => {
    setDragging(null);
  }, []);

  const hasReferences = edges.length > 0;

  if (blocks.length === 0) {
    return <p className="text-xs text-muted-foreground text-center pt-6">No blocks recorded.</p>;
  }

  if (!hasReferences) {
    return (
      <div className="space-y-2">
        {blocks.map((blk, i) => (
          <CompletedBlockAccordion key={blk.id} block={blk} index={i} />
        ))}
      </div>
    );
  }

  return (
    <div
      ref={canvasRef}
      className="relative w-full h-full overflow-hidden cursor-grab active:cursor-grabbing select-none"
      onWheel={handleWheel}
      onPointerDown={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg) handlePointerDown(e); }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* Transformed canvas layer */}
      <div
        data-canvas-bg="true"
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "0 0" }}
        className="absolute inset-0"
      >
        {/* SVG layer for bezier arrows */}
        <svg className="absolute pointer-events-none" style={{ overflow: "visible", width: 1, height: 1 }}>
          {edges.map(({ from, to }) => {
            const fp = nodePositions[from];
            const tp = nodePositions[to];
            if (!fp || !tp) return null;
            const fromColor = colorMap.get(from);
            const x1 = fp.x + fp.w;
            const y1 = fp.y + fp.h / 2;
            const x2 = tp.x;
            const y2 = tp.y + tp.h / 2;
            const cpOffset = Math.max(40, Math.abs(x2 - x1) * 0.4);
            return (
              <g key={`${from}-${to}`}>
                <path
                  d={`M ${x1} ${y1} C ${x1 + cpOffset} ${y1}, ${x2 - cpOffset} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={fromColor?.arrow || "#3b82f6"}
                  strokeWidth={2}
                  opacity={0.5}
                />
                <polygon
                  points={`${x2 - 8},${y2 - 4} ${x2},${y2} ${x2 - 8},${y2 + 4}`}
                  fill={fromColor?.arrow || "#3b82f6"}
                  opacity={0.6}
                />
              </g>
            );
          })}
        </svg>

        {/* Node cards */}
        {blocks.map((blk) => {
          const pos = nodePositions[blk.id];
          if (!pos) return null;
          const color = colorMap.get(blk.id)!;
          const isExpanded = expandedId === blk.id;
          const isRoot = (blk.references || []).length === 0;
          const nodes = buildRenderNodes(blk.content);
          const previewText = nodes.find((n) => n.kind === "text")
            ? (nodes.find((n) => n.kind === "text") as { kind: "text"; value: string }).value.slice(0, 60) + "..."
            : "";

          return (
            <motion.div
              key={blk.id}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              style={{ position: "absolute", left: pos.x, top: pos.y, width: pos.w, height: pos.h }}
              className={cn(
                "rounded-xl border-2 overflow-hidden shadow-md cursor-grab active:cursor-grabbing transition-shadow hover:shadow-lg",
                color.bg, color.border,
              )}
              onPointerDown={(e) => { e.stopPropagation(); handlePointerDown(e, blk.id); }}
            >
              {/* Color accent strip */}
              <div className={cn("h-1 w-full", color.accent)} />

              {/* Header */}
              <div className="px-3 py-2 flex items-center gap-2">
                <div className={cn("h-5 w-5 rounded-full shrink-0 flex items-center justify-center", color.accent)}>
                  {isRoot ? (
                    <svg className="h-3 w-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                      <circle cx="12" cy="12" r="3" /><path d="M12 2v4m0 12v4m-10-10h4m12 0h4" />
                    </svg>
                  ) : (
                    <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  )}
                </div>
                <p className={cn("text-[11px] font-bold flex-1 truncate", color.text)}>{blk.title}</p>
                {blk.imageUrl && (
                  <img src={blk.imageUrl} alt="" className="h-6 w-6 rounded object-cover border border-border/30 shrink-0" />
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); setExpandedId(isExpanded ? null : blk.id); }}
                  className="h-5 w-5 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/20 transition-colors shrink-0"
                >
                  <motion.svg
                    animate={{ rotate: isExpanded ? 90 : 0 }}
                    transition={{ duration: 0.15 }}
                    className="h-3 w-3 text-muted-foreground"
                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </motion.svg>
                </button>
              </div>

              {/* Collapsed preview */}
              {!isExpanded && previewText && (
                <p className="px-3 pb-2 text-[10px] text-muted-foreground/60 leading-snug line-clamp-2">{previewText}</p>
              )}

              {/* Expanded content */}
              {isExpanded && (
                <div className="px-3 pb-2 pt-1 space-y-1.5 border-t border-border/30 overflow-y-auto" style={{ maxHeight: pos.h - 50 }}>
                  {(blk.references || []).length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap pb-0.5">
                      <span className="text-[8px] text-muted-foreground/50">Refs:</span>
                      {(blk.references || []).map((refId) => (
                        <span key={refId} className="text-[8px] bg-black/5 dark:bg-white/10 rounded-full px-1.5 py-0.5 font-mono">{blockMap.get(refId)?.title || refId}</span>
                      ))}
                    </div>
                  )}
                  {nodes.map((node, ni) => {
                    if (node.kind === "section") return <p key={ni} className="text-[10px] font-semibold text-foreground/70">{node.heading}</p>;
                    if (node.kind === "visual_hint") {
                      return (
                        <div key={ni} className="rounded overflow-hidden">
                          {node.image_url ? (
                            <img src={node.image_url} alt={node.text} className="w-full max-h-24 object-contain rounded" />
                          ) : (
                            <div className="rounded border border-amber-400/30 bg-amber-50 dark:bg-amber-950/30 p-2">
                              <p className="text-[10px] text-amber-800 dark:text-amber-200 leading-snug">{node.text}</p>
                            </div>
                          )}
                        </div>
                      );
                    }
                    if (node.kind === "text") return <p key={ni} className="text-[10px] text-foreground/70 leading-snug">{node.value.replace(/\*\*([^*]+)\*\*/g, "$1")}</p>;
                    if (node.kind === "list") {
                      return (
                        <div key={ni} className="space-y-1">
                          {node.items.map((item, j) => (
                            <div key={j} className="flex items-start gap-1.5">
                              <span className="text-[8px] font-bold text-muted-foreground/50 mt-0.5">{j + 1}.</span>
                              <p className="text-[10px] text-foreground/70 leading-snug flex-1">{item.replace(/^[•\-*]\s*/, "")}</p>
                            </div>
                          ))}
                        </div>
                      );
                    }
                    if (node.kind === "question") return <QuestionCard key={ni} question={node.question} options={node.options} answer={node.answer} />;
                    return null;
                  })}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Zoom controls */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-card/90 border border-border/50 rounded-lg px-1.5 py-1 shadow-sm z-10">
        <button onClick={() => setZoom((z) => Math.max(0.2, z - 0.15))} className="h-6 w-6 flex items-center justify-center rounded hover:bg-secondary/60 text-xs font-bold text-muted-foreground">−</button>
        <span className="text-[9px] font-mono text-muted-foreground/60 w-8 text-center">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom((z) => Math.min(3, z + 0.15))} className="h-6 w-6 flex items-center justify-center rounded hover:bg-secondary/60 text-xs font-bold text-muted-foreground">+</button>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

type WhiteboardCanvasProps = {
  sessionTitle: string;
  isPaused: boolean;
  emotion?: TutorEmotion;
  /** Title of the currently active segment (from segment_start) */
  segmentTitle?: string;
  /** All blocks seen in the current segment so far (populated by block_start events) */
  segmentBlocks?: { id: string; title: string }[];
  /** Currently streaming block — null while between blocks */
  activeBlock: StreamBlock | null;
  /** All blocks that have received block_end and are now completed */
  completedBlocks: StreamBlock[];
  /** Current TTS-synchronized sentence being spoken (word-by-word animation) */
  streamingText: string;
  /** User-written and AI-generated notes for the bottom panel */
  notes?: NoteItem[];
  /** Called when the user confirms a new note */
  onAddNote?: (text: string, title?: string) => void;
  /** Called when the block-nav overlay opens (signals parent to pause) */
  onPauseRequest?: () => void;
  /** True once segment_end TTS drains — shows the Continue prompt */
  segmentComplete?: boolean;
  /** All segments completed and reviewed so far (shown as chips in TOP_PART) */
  completedSegments?: { id: string; title: string; blocks: StreamBlock[] }[];
  /** Called when user clicks Continue on the segment-complete prompt */
  onContinue?: () => void;
};

export const WhiteboardCanvas = memo(function WhiteboardCanvas({
  sessionTitle,
  isPaused,
  emotion = "neutral",
  segmentTitle,
  segmentBlocks = [],
  activeBlock,
  completedBlocks,
  streamingText,
  notes = [],
  onAddNote,
  onPauseRequest,
  segmentComplete = false,
  completedSegments = [],
  onContinue,
}: WhiteboardCanvasProps) {
  const dot = EMOTION_DOT[emotion] ?? EMOTION_DOT.neutral;
  const label = EMOTION_LABEL[emotion] ?? EMOTION_LABEL.neutral;

  const [blockNavOpen, setBlockNavOpen] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [completedSegDetailIdx, setCompletedSegDetailIdx] = useState<number | null>(null);
  const noteInputRef = useRef<HTMLInputElement>(null);

  // Note detail & editor modals
  const [detailNote, setDetailNote] = useState<NoteItem | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTitle, setEditorTitle] = useState("");
  const [editorBody, setEditorBody] = useState("");

  // ── Resizable left sidebar ───────────────────────────────────────────
  const [sidebarWidth, setSidebarWidth] = useState(208);
  const [isSidebarDragging, setIsSidebarDragging] = useState(false);

  const handleSidebarDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    setIsSidebarDragging(true);

    const onMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - startX;
      const newWidth = Math.min(450, Math.max(120, startWidth + delta));
      setSidebarWidth(newWidth);
    };

    const onMouseUp = () => {
      setIsSidebarDragging(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, [sidebarWidth]);

  // ── Resizable + collapsible TOP_PART ─────────────────────────────────
  const [topPartHeight, setTopPartHeight] = useState(44);
  const [topCollapsed, setTopCollapsed] = useState(false);
  const [isTopDragging, setIsTopDragging] = useState(false);

  const handleTopDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = topPartHeight;
    setIsTopDragging(true);

    const onMouseMove = (ev: MouseEvent) => {
      const delta = ev.clientY - startY;
      setTopPartHeight(Math.min(200, Math.max(32, startH + delta)));
    };
    const onMouseUp = () => {
      setIsTopDragging(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, [topPartHeight]);

  // ── Resizable + collapsible BOTTOM_PART ──────────────────────────────
  const [bottomPartHeight, setBottomPartHeight] = useState(120);
  const [bottomCollapsed, setBottomCollapsed] = useState(false);
  const [isBottomDragging, setIsBottomDragging] = useState(false);

  // ── Mini player ──────────────────────────────────────────────────────
  const [miniPlayerActive, setMiniPlayerActive] = useState(false);

  const handleBottomDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = bottomPartHeight;
    setIsBottomDragging(true);

    const onMouseMove = (ev: MouseEvent) => {
      const delta = startY - ev.clientY; // inverted: dragging up = bigger
      setBottomPartHeight(Math.min(400, Math.max(50, startH + delta)));
    };
    const onMouseUp = () => {
      setIsBottomDragging(false);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, [bottomPartHeight]);

  const handleAddNote = useCallback(() => {
    const text = noteInput.trim();
    if (!text || !onAddNote) return;
    onAddNote(text);
    setNoteInput("");
  }, [noteInput, onAddNote]);

  const handleEditorSave = useCallback(() => {
    const body = editorBody.trim();
    if (!body || !onAddNote) return;
    onAddNote(body, editorTitle.trim() || undefined);
    setEditorOpen(false);
    setEditorTitle("");
    setEditorBody("");
  }, [editorBody, editorTitle, onAddNote]);

  const handleBlockNavOpen = useCallback(() => {
    setBlockNavOpen(true);
    if (!isPaused) onPauseRequest?.();
  }, [isPaused, onPauseRequest]);

  // Reset mini player when active block changes
  useEffect(() => {
    setMiniPlayerActive(false);
  }, [activeBlock?.id]);

  const hasAnyContent = activeBlock !== null || completedBlocks.length > 0 || !!segmentTitle;
  const isStreamingActive = !!activeBlock || !!streamingText;

  return (
    <div className="w-full h-full flex flex-col bg-background relative overflow-hidden">
      {/* Emotion accent stripe */}
      <motion.div
        animate={{ opacity: isPaused ? 0.25 : [0.5, 1, 0.5] }}
        transition={{ duration: 2.5, repeat: isPaused ? 0 : Infinity, ease: "easeInOut" }}
        className={cn("h-[2px] w-full shrink-0", dot)}
      />

      {/* ── Completed segment chips ── */}
      <AnimatePresence>
        {completedSegments.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden border-b border-border/40"
          >
            <div className="flex gap-1.5 overflow-x-auto px-3 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {completedSegments.map((seg, i) => (
                <motion.button
                  key={seg.id}
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.04 }}
                  onClick={() => setCompletedSegDetailIdx(i)}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/8 px-2.5 py-0.5 text-[10px] font-medium text-success hover:bg-success/15 transition-colors"
                >
                  <svg className="h-2 w-2 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="max-w-[80px] truncate">{seg.title}</span>
                  <svg className="h-2 w-2 shrink-0 text-success/60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─────────────────────── TOP_PART ─────────────────────────────────── */}
      <AnimatePresence initial={false}>
        {topCollapsed ? (
          /* Collapsed tab — click to restore */
          <motion.button
            key="top-collapsed-tab"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 20, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setTopCollapsed(false)}
            className="shrink-0 w-full flex items-center justify-center gap-1 bg-secondary/30 border-b border-border/40 text-muted-foreground/50 hover:bg-secondary/50 transition-colors cursor-pointer"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
            <span className="text-[8px] font-medium uppercase tracking-wider">Show Header</span>
          </motion.button>
        ) : (
          <motion.div
            key="top-part"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: topPartHeight, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={isTopDragging ? { duration: 0 } : { duration: 0.25 }}
            className="shrink-0 relative overflow-hidden border-b border-border/50"
          >
            <div className="h-full px-3 pt-2 pb-1.5 flex items-center gap-2 overflow-hidden">
        <motion.div
          animate={isPaused ? { opacity: 0.3 } : { opacity: [1, 0.25, 1] }}
          transition={{ duration: 1.8, repeat: isPaused ? 0 : Infinity }}
          className={cn("h-1.5 w-1.5 rounded-full shrink-0", dot)}
        />
        <span className={cn("text-[10px] font-semibold shrink-0", label)}>
          {isPaused ? "Paused" : "Live"}
        </span>

        {segmentTitle && (
          <>
            <div className="h-3 w-px bg-border shrink-0" />
            <span className="text-[10px] text-muted-foreground truncate shrink-0 max-w-[100px]" title={segmentTitle}>
              {segmentTitle}
            </span>
          </>
        )}

        {segmentBlocks.length > 0 && (
          <>
            <div className="h-3 w-px bg-border shrink-0" />
            <div className="flex items-center gap-1.5 flex-1 min-w-0 overflow-hidden">
              <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {segmentBlocks.map((blk, i) => {
                  const isDone = completedBlocks.some((c) => c.id === blk.id);
                  const isActive = activeBlock?.id === blk.id;
                  return (
                    <motion.span
                      key={blk.id}
                      initial={{ opacity: 0, scale: 0.88 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.05, duration: 0.2 }}
                      className={cn(
                        "shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium leading-none",
                        isDone ? "border-success/30 bg-success/8 text-success" :
                        isActive ? "border-primary/40 bg-primary/8 text-primary" :
                        "border-border bg-secondary/60 text-muted-foreground/60",
                      )}
                    >
                      {isDone && (
                        <svg className="h-2 w-2 text-success shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                      {isActive && (
                        <motion.span
                          animate={{ opacity: [1, 0.3, 1] }}
                          transition={{ duration: 1.2, repeat: Infinity }}
                          className={cn("h-1 w-1 rounded-full shrink-0", dot)}
                        />
                      )}
                      <span className="max-w-[72px] truncate">{blk.title}</span>
                    </motion.span>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {segmentBlocks.length > 0 && (
          <motion.button
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleBlockNavOpen}
            title="Block navigation"
            className="h-5 w-5 shrink-0 ml-auto rounded flex items-center justify-center text-muted-foreground/45 hover:text-muted-foreground hover:bg-secondary transition-colors"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
          </motion.button>
        )}

              {/* Collapse button */}
              <button
                onClick={() => setTopCollapsed(true)}
                title="Collapse header"
                className="h-5 w-5 shrink-0 rounded flex items-center justify-center text-muted-foreground/35 hover:text-muted-foreground hover:bg-secondary transition-colors"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                </svg>
              </button>
            </div>

            {/* Resize handle at bottom edge */}
            <div
              onMouseDown={handleTopDragStart}
              className="absolute bottom-0 left-0 right-0 h-1 cursor-row-resize hover:bg-primary/30 active:bg-primary/50 transition-colors z-10"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─────────────────────── MIDDLE_PART ──────────────────────────────── */}
      <div className="flex-1 flex min-h-0 overflow-hidden">

        {/* Left sidebar — completed block accordions */}
        <AnimatePresence>
          {completedBlocks.length > 0 && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: sidebarWidth, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={isSidebarDragging ? { duration: 0 } : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              className="shrink-0 overflow-hidden border-r border-border/50 relative"
            >
              <div className="w-full h-full overflow-y-auto px-2 py-2 space-y-2">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40 px-1 pb-0.5">
                  Completed
                </p>
                {completedBlocks.map((blk, i) => (
                  <CompletedBlockAccordion key={blk.id} block={blk} index={i} />
                ))}
              </div>
              {/* Resize handle — drag horizontally to resize the sidebar */}
              <div
                onMouseDown={handleSidebarDragStart}
                className="absolute inset-y-0 right-0 w-1 cursor-col-resize hover:bg-primary/30 active:bg-primary/50 transition-colors z-10"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main screen — active block TV or idle */}
        <div className="flex-1 relative min-w-[200px] overflow-hidden">
          <AnimatePresence mode="wait">
            {activeBlock && !miniPlayerActive ? (
              /* ── ACTIVE BLOCK: fills the main screen like a TV ── */
              <motion.div
                key={activeBlock.id}
                initial={{ opacity: 0, scale: 0.97, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -10 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 flex flex-col bg-card border border-primary/10 overflow-hidden"
              >
                <div className="shrink-0 px-4 py-2.5 border-b border-border/50 bg-secondary/30 flex items-center gap-2.5">
                  <motion.div
                    animate={{ opacity: [1, 0.3, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className={cn("h-1.5 w-1.5 rounded-full shrink-0", dot)}
                  />
                  <p className="text-sm font-semibold text-foreground truncate flex-1">{activeBlock.title}</p>
                  <span className="text-[10px] text-muted-foreground/40 shrink-0 font-mono">streaming</span>
                  <button
                    onClick={() => setMiniPlayerActive(true)}
                    title="Minimize to mini player"
                    className="h-5 w-5 shrink-0 rounded flex items-center justify-center text-muted-foreground/40 hover:text-muted-foreground hover:bg-secondary transition-colors"
                  >
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 14H5M19 10H5" />
                    </svg>
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto">
                    <BlockContentRenderer content={activeBlock.content} streamingText={streamingText} dot={dot} />
                </div>
              </motion.div>
            ) : segmentComplete ? (
              /* ── SEGMENT COMPLETE ── */
              <motion.div
                key="segment-complete"
                initial={{ opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -8 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-6 text-center"
              >
                <motion.div
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.1, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="h-14 w-14 rounded-full bg-success/10 border-2 border-success/30 flex items-center justify-center shadow-lg"
                >
                  <svg className="h-7 w-7 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.3 }}
                  className="space-y-2"
                >
                  <p className="text-lg font-bold text-foreground">Segment Complete!</p>
                  <p className="text-xs text-muted-foreground leading-relaxed max-w-[180px]">
                    Ready for the next one?
                  </p>
                  {segmentTitle && (
                    <p className="text-[10px] text-muted-foreground/50 font-medium truncate max-w-[160px] bg-secondary/50 rounded-full px-3 py-1">
                      {segmentTitle}
                    </p>
                  )}
                </motion.div>
                <motion.button
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3, duration: 0.3 }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={onContinue}
                  className="h-10 px-8 rounded-full bg-primary text-primary-foreground text-sm font-semibold shadow-md hover:opacity-90 transition-opacity"
                >
                  Continue →
                </motion.button>
              </motion.div>
            ) : hasAnyContent ? (
              /* ── BETWEEN BLOCKS ── */
              <motion.div
                key="between-blocks"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center gap-2"
              >
                <div className="flex gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <motion.div
                      key={i}
                      className={cn("h-1.5 w-1.5 rounded-full", dot)}
                      animate={{ scale: [1, 1.5, 1], opacity: [0.3, 0.8, 0.3] }}
                      transition={{ duration: 1.0, repeat: Infinity, delay: i * 0.22 }}
                    />
                  ))}
                </div>
                {segmentTitle && (
                  <p className="text-[11px] text-muted-foreground/60 text-center px-4 max-w-[200px] leading-snug mt-1">
                    {segmentTitle}
                  </p>
                )}
              </motion.div>
            ) : (
              /* ── IDLE — no content yet ── */
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4"
              >
                {isPaused ? (
                  <span className="text-xs text-muted-foreground">Session paused</span>
                ) : isStreamingActive ? (
                  /* Fallback: streaming text outside any block (old-format compatibility) */
                  <div className="w-full max-w-xs text-center">
                    <p className="text-[13px] text-foreground leading-relaxed">
                      <AnimatedText text={streamingText} />
                      {streamingText && (
                        <motion.span
                          animate={{ opacity: [1, 0, 1] }}
                          transition={{ duration: 0.65, repeat: Infinity }}
                          className={cn("inline-block w-[2px] h-[1em] ml-1 align-[-1px] rounded-full", dot)}
                        />
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="flex gap-1.5">
                    {[0, 1, 2].map((i) => (
                      <motion.div
                        key={i}
                        className={cn("h-1.5 w-1.5 rounded-full", dot)}
                        animate={{ scale: [1, 1.6, 1], opacity: [0.3, 0.7, 0.3] }}
                        transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.22 }}
                      />
                    ))}
                  </div>
                )}
                {!isPaused && !isStreamingActive && (
                  <p className="text-[11px] text-muted-foreground/40 text-center">{sessionTitle}</p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ─────────────────────── BOTTOM_PART ──────────────────────────────── */}
      <AnimatePresence initial={false}>
        {bottomCollapsed ? (
          /* Collapsed tab — click to restore */
          <motion.button
            key="bottom-collapsed-tab"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 20, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setBottomCollapsed(false)}
            className="shrink-0 w-full flex items-center justify-center gap-1 bg-secondary/30 border-t border-border/40 text-muted-foreground/50 hover:bg-secondary/50 transition-colors cursor-pointer"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
            </svg>
            <span className="text-[8px] font-medium uppercase tracking-wider">Show Notes</span>
          </motion.button>
        ) : (
          <motion.div
            key="bottom-part"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: bottomPartHeight, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={isBottomDragging ? { duration: 0 } : { duration: 0.25 }}
            className="shrink-0 relative border-t border-border/50 bg-secondary/15 overflow-hidden"
          >
            {/* Resize handle at top edge */}
            <div
              onMouseDown={handleBottomDragStart}
              className="absolute top-0 left-0 right-0 h-1 cursor-row-resize hover:bg-primary/30 active:bg-primary/50 transition-colors z-10"
            />

            <div className="h-full flex flex-col pt-1">
              {/* Header row with collapse + count */}
              <div className="shrink-0 flex items-center justify-between px-3 pb-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground/40">Notes</span>
                  {notes.length > 0 && (
                    <span className="text-[8px] text-muted-foreground/30 font-medium">{notes.length}</span>
                  )}
                </div>
                <button
                  onClick={() => setBottomCollapsed(true)}
                  title="Collapse notes"
                  className="h-4 w-4 rounded flex items-center justify-center text-muted-foreground/35 hover:text-muted-foreground hover:bg-secondary transition-colors"
                >
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>

              {/* Notes cards — grouped by block, clickable for detail */}
              <AnimatePresence>
                {notes.length > 0 && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.28 }}
                    className="overflow-hidden flex-1 min-h-0"
                  >
                    <div className="overflow-x-auto px-3 pt-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {/* Segment notes (merged, completed) */}
                      {notes.filter((n) => n.isSegmentNote).length > 0 && (
                        <div className="mb-2 space-y-1.5">
                          {notes.filter((n) => n.isSegmentNote).map((note) => (
                            <motion.button
                              key={note.id}
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              onClick={() => setDetailNote(note)}
                              className={cn(
                                "w-full text-left rounded-lg border px-3 py-2 cursor-pointer hover:shadow-sm transition-shadow",
                                note.type === "user"
                                  ? "border-emerald-500/25 bg-emerald-500/5 hover:border-emerald-500/40"
                                  : "border-violet-500/25 bg-violet-500/5 hover:border-violet-500/40",
                              )}
                            >
                              <div className="flex items-center gap-1.5 mb-1">
                                <div className={cn(
                                  "h-3 w-3 rounded-full flex items-center justify-center shrink-0",
                                  note.type === "user" ? "bg-emerald-500/20" : "bg-violet-500/20",
                                )}>
                                  <svg className={cn("h-2 w-2", note.type === "user" ? "text-emerald-600" : "text-violet-600")} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                  </svg>
                                </div>
                                <span className={cn(
                                  "text-[8px] font-bold uppercase tracking-wider truncate",
                                  note.type === "user" ? "text-emerald-600/70" : "text-violet-600/70",
                                )} title={note.segmentTitle}>
                                  {note.segmentTitle || "Segment"} · {note.type === "user" ? "My Notes" : "AI Notes"}
                                </span>
                              </div>
                              {note.title && (
                                <p className="text-[11px] font-semibold text-foreground/80 truncate mb-0.5" title={note.title}>{note.title}</p>
                              )}
                              <p className="text-[10px] text-foreground/60 leading-snug line-clamp-2">{note.text}</p>
                            </motion.button>
                          ))}
                        </div>
                      )}

                      {/* Active block-level notes */}
                      {(() => {
                        const blockNotes = notes.filter((n) => !n.isSegmentNote);
                        const groups: { blockId: string | undefined; blockTitle: string | undefined; notes: typeof blockNotes }[] = [];
                        const grouped = new Map<string, typeof blockNotes>();
                        const ungrouped: typeof blockNotes = [];
                        for (const n of blockNotes) {
                          if (n.blockId) {
                            const arr = grouped.get(n.blockId) || [];
                            arr.push(n);
                            grouped.set(n.blockId, arr);
                          } else {
                            ungrouped.push(n);
                          }
                        }
                        for (const [blockId, gNotes] of grouped) {
                          groups.push({ blockId, blockTitle: gNotes[0].blockTitle, notes: gNotes });
                        }
                        if (ungrouped.length > 0) {
                          groups.push({ blockId: undefined, blockTitle: undefined, notes: ungrouped });
                        }
                        if (groups.length === 0) return null;

                        return (
                          <div className="flex gap-2.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {groups.map((group) => (
                              <div key={group.blockId || "ungrouped"} className="shrink-0 min-w-[160px] max-w-[240px]">
                                {group.blockTitle && (
                                  <p className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground/40 mb-1 truncate px-0.5" title={group.blockTitle}>
                                    {group.blockTitle}
                                  </p>
                                )}
                                <div className="space-y-1.5">
                                  {group.notes.map((note) => (
                                    <motion.button
                                      key={note.id}
                                      initial={{ opacity: 0, scale: 0.9, x: 8 }}
                                      animate={{ opacity: 1, scale: 1, x: 0 }}
                                      transition={{ duration: 0.25 }}
                                      onClick={() => setDetailNote(note)}
                                      className={cn(
                                        "w-full text-left rounded-xl border px-3 py-2 cursor-pointer hover:shadow-sm transition-all",
                                        note.type === "user"
                                          ? "border-primary/20 bg-primary/5 hover:border-primary/40"
                                          : "border-amber-500/20 bg-amber-500/5 hover:border-amber-500/40",
                                      )}
                                    >
                                      <div className="flex items-center justify-between gap-1 mb-0.5">
                                        <span className={cn(
                                          "text-[8px] font-bold uppercase tracking-wider shrink-0",
                                          note.type === "user" ? "text-primary/60" : "text-amber-600/60 dark:text-amber-400/60",
                                        )}>
                                          {note.type === "user" ? "My Note" : "AI Note"}
                                        </span>
                                        {note.createdAt && (
                                          <span className="text-[7px] text-muted-foreground/35 shrink-0">{formatNoteTime(note.createdAt)}</span>
                                        )}
                                      </div>
                                      {note.title && (
                                        <p className="text-[11px] font-semibold text-foreground/80 truncate mb-0.5" title={note.title}>{note.title}</p>
                                      )}
                                      <p className="text-[10px] text-foreground/60 leading-snug line-clamp-2">{note.text}</p>
                                    </motion.button>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Note input row with Editor button */}
              <div className="shrink-0 flex items-center gap-2 px-3 py-1.5">
                <input
                  ref={noteInputRef}
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleAddNote(); }}
                  placeholder="Quick note..."
                  className="flex-1 h-6 rounded-md border border-input bg-transparent px-2 text-[11px] text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary/30 min-w-0"
                />
                <AnimatePresence>
                  {noteInput && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      onClick={handleAddNote}
                      className="h-6 px-2 rounded-md bg-primary/10 border border-primary/20 text-[10px] text-primary font-medium hover:bg-primary/20 transition-colors shrink-0"
                    >
                      Add
                    </motion.button>
                  )}
                </AnimatePresence>
                <button
                  onClick={() => {
                    setEditorTitle(activeBlock?.title || "");
                    setEditorBody("");
                    setEditorOpen(true);
                  }}
                  title="Open note editor"
                  className="h-6 px-2 rounded-md border border-border text-[10px] text-muted-foreground font-medium hover:bg-secondary hover:text-foreground transition-colors shrink-0 flex items-center gap-1"
                >
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Editor
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─────────────────── NOTE DETAIL MODAL ──────────────────────────── */}
      <AnimatePresence>
        {detailNote && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 z-40 bg-background/75 backdrop-blur-sm"
              onClick={() => setDetailNote(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-6 top-[15%] bottom-[15%] z-50 flex flex-col rounded-xl border border-border bg-background/98 shadow-2xl overflow-hidden max-w-lg mx-auto"
            >
              {/* Header */}
              <div className="shrink-0 px-4 pt-3 pb-2.5 border-b border-border flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  {detailNote.title && (
                    <p className="text-sm font-semibold text-foreground leading-snug mb-0.5">{detailNote.title}</p>
                  )}
                  <div className="flex items-center gap-2 text-[9px] text-muted-foreground/60">
                    <span className={cn(
                      "font-bold uppercase tracking-wider",
                      detailNote.type === "user" ? "text-primary/70" : "text-amber-600/70 dark:text-amber-400/70",
                    )}>
                      {detailNote.type === "user" ? "My Note" : "AI Note"}
                    </span>
                    {detailNote.blockTitle && (
                      <>
                        <span>·</span>
                        <span className="truncate max-w-[120px]" title={detailNote.blockTitle}>{detailNote.blockTitle}</span>
                      </>
                    )}
                    {detailNote.segmentTitle && (
                      <>
                        <span>·</span>
                        <span className="truncate max-w-[120px]" title={detailNote.segmentTitle}>{detailNote.segmentTitle}</span>
                      </>
                    )}
                    {detailNote.createdAt && (
                      <>
                        <span>·</span>
                        <span>{formatNoteTime(detailNote.createdAt)}</span>
                      </>
                    )}
                  </div>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setDetailNote(null)}
                  className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors shrink-0"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </motion.button>
              </div>
              {/* Body — rendered with markdown */}
              <div className="flex-1 overflow-y-auto px-4 py-3">
                <SimpleMarkdown text={detailNote.text} />
              </div>
              {/* Footer */}
              <div className="shrink-0 px-4 pb-3 pt-2 border-t border-border">
                <button
                  onClick={() => setDetailNote(null)}
                  className="w-full h-8 rounded-lg bg-secondary border border-border text-foreground text-xs font-medium hover:bg-secondary/80 transition-colors"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ─────────────────── NOTE EDITOR MODAL ─────────────────────────── */}
      <AnimatePresence>
        {editorOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 z-40 bg-background/75 backdrop-blur-sm"
              onClick={() => setEditorOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-6 top-[10%] bottom-[10%] z-50 flex flex-col rounded-xl border border-border bg-background/98 shadow-2xl overflow-hidden max-w-lg mx-auto"
            >
              {/* Header */}
              <div className="shrink-0 px-4 pt-3 pb-2.5 border-b border-border flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">New Note</span>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setEditorOpen(false)}
                  className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </motion.button>
              </div>
              {/* Title input */}
              <div className="shrink-0 px-4 pt-3 pb-1">
                <input
                  type="text"
                  value={editorTitle}
                  onChange={(e) => setEditorTitle(e.target.value)}
                  placeholder="Note title (optional)"
                  className="w-full h-8 rounded-md border border-input bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary/30"
                  autoFocus
                />
              </div>
              {/* Body textarea */}
              <div className="flex-1 px-4 py-2 min-h-0">
                <textarea
                  value={editorBody}
                  onChange={(e) => setEditorBody(e.target.value)}
                  placeholder="Write your note... (supports **bold**, *italic*, `code`, headings with #, and lists with -)"
                  className="w-full h-full rounded-md border border-input bg-transparent px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-primary/30 resize-none"
                />
              </div>
              {/* Footer */}
              <div className="shrink-0 px-4 pb-3 pt-2 border-t border-border flex items-center justify-end gap-2">
                <button
                  onClick={() => setEditorOpen(false)}
                  className="h-8 px-4 rounded-lg border border-border text-foreground text-xs font-medium hover:bg-secondary transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleEditorSave}
                  disabled={!editorBody.trim()}
                  className="h-8 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Save Note
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ─────────────────────── BLOCK NAVIGATION OVERLAY ─────────────────── */}
      {/* Slides in when user clicks the grid icon in TOP_PART.
          Shows all blocks in the current segment with their status.
          Opening this overlay triggers a session pause. */}
      <AnimatePresence>
        {blockNavOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 z-40 bg-background/75 backdrop-blur-sm"
              onClick={() => setBlockNavOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-3 bottom-3 top-3 z-50 flex flex-col rounded-xl border border-border bg-background/96 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 pt-3 pb-2.5 border-b border-border shrink-0">
                <div className="flex items-center gap-2">
                  <div className={cn("h-1.5 w-1.5 rounded-full", dot)} />
                  <span className="text-xs font-semibold text-foreground">Block Navigation</span>
                  {segmentTitle && (
                    <span className="text-[10px] text-muted-foreground bg-secondary rounded-full px-2 py-0.5 font-medium truncate max-w-[140px]">
                      {segmentTitle}
                    </span>
                  )}
                </div>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setBlockNavOpen(false)}
                  className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </motion.button>
              </div>

              <div className="flex-1 overflow-y-auto min-h-0 px-4 py-3 space-y-2">
                {segmentBlocks.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center pt-6">No blocks yet.</p>
                ) : (
                  segmentBlocks.map((blk, i) => {
                    const isDone = completedBlocks.some((c) => c.id === blk.id);
                    const isActive = activeBlock?.id === blk.id;
                    return (
                      <motion.div
                        key={blk.id}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: Math.min(i, 10) * 0.04 }}
                        className={cn(
                          "flex items-center gap-3 rounded-xl border px-4 py-3",
                          isActive ? "border-primary/30 bg-primary/5" :
                          isDone ? "border-success/20 bg-success/5" :
                          "border-border bg-secondary/30",
                        )}
                      >
                        <div className={cn(
                          "h-6 w-6 rounded-full border flex items-center justify-center shrink-0",
                          isDone ? "border-success/40 bg-success/15" :
                          isActive ? "border-primary/40 bg-primary/10" :
                          "border-border bg-background",
                        )}>
                          {isDone ? (
                            <svg className="h-3 w-3 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          ) : isActive ? (
                            <motion.div
                              animate={{ scale: [1, 1.5, 1] }}
                              transition={{ duration: 1.2, repeat: Infinity }}
                              className={cn("h-1.5 w-1.5 rounded-full", dot)}
                            />
                          ) : (
                            <span className="text-[9px] text-muted-foreground font-bold">{i + 1}</span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={cn(
                            "text-xs font-medium truncate",
                            isActive ? "text-primary" : isDone ? "text-success" : "text-muted-foreground",
                          )}>
                            {blk.title}
                          </p>
                          <p className="text-[9px] text-muted-foreground/50 mt-0.5">
                            {isDone ? "Completed" : isActive ? "In progress" : "Upcoming"}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>

              <div className="px-4 pb-4 pt-2 border-t border-border shrink-0">
                <button
                  onClick={() => setBlockNavOpen(false)}
                  className="w-full h-8 rounded-lg bg-primary/10 border border-primary/20 text-primary text-xs font-medium hover:bg-primary/15 transition-colors"
                >
                  Resume Session
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ─────────────────── COMPLETED SEGMENT DETAIL OVERLAY ───────────── */}
      <AnimatePresence>
        {completedSegDetailIdx !== null && completedSegments[completedSegDetailIdx] != null && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 z-40 bg-background/75 backdrop-blur-sm"
              onClick={() => setCompletedSegDetailIdx(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-3 bottom-3 top-3 z-50 flex flex-col rounded-xl border border-border bg-background/96 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 pt-3 pb-2.5 border-b border-border shrink-0">
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 rounded-full bg-success/15 border border-success/30 flex items-center justify-center shrink-0">
                    <svg className="h-2.5 w-2.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <span className="text-xs font-semibold text-foreground truncate max-w-[180px]">
                    {completedSegments[completedSegDetailIdx].title}
                  </span>
                </div>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => setCompletedSegDetailIdx(null)}
                  className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </motion.button>
              </div>
              <div className="flex-1 overflow-y-auto min-h-0 px-3 py-3">
                <BlockReferenceTree blocks={completedSegments[completedSegDetailIdx].blocks} />
              </div>
              <div className="px-4 pb-4 pt-2 border-t border-border shrink-0">
                <button
                  onClick={() => setCompletedSegDetailIdx(null)}
                  className="w-full h-8 rounded-lg bg-secondary border border-border text-foreground text-xs font-medium hover:bg-secondary/80 transition-colors"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ─────────────────────── MINI PLAYER ──────────────────────────────── */}
      <AnimatePresence>
        {miniPlayerActive && activeBlock && (
          <motion.div
            key="mini-player"
            initial={{ opacity: 0, y: 40, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.9 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-4 left-4 z-50 w-[340px] max-h-[200px] rounded-xl border-2 border-primary/20 bg-card shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="shrink-0 px-3 py-1.5 border-b border-border/40 bg-secondary/30 flex items-center gap-2">
              <motion.div
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className={cn("h-1.5 w-1.5 rounded-full shrink-0", dot)}
              />
              <p className="text-[11px] font-semibold text-foreground truncate flex-1">{activeBlock.title}</p>
              <button
                onClick={() => setMiniPlayerActive(false)}
                title="Expand back to full size"
                className="h-5 w-5 shrink-0 rounded flex items-center justify-center text-muted-foreground/40 hover:text-muted-foreground hover:bg-secondary transition-colors"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 14h6m0 0v6m0-6L3 21M20 10h-6m0 0V4m0 6l7-7" />
                </svg>
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-1.5">
              {activeBlock.content.map((c, i) => {
                if (c.kind === "text") return <p key={i} className="text-[10px] text-foreground/70 leading-snug">{c.value}</p>;
                if (c.kind === "section") return <p key={i} className="text-[10px] font-semibold text-foreground/60">{c.heading}</p>;
                if (c.kind === "visual_hint") return <p key={i} className="text-[10px] text-amber-700 dark:text-amber-300 italic">💡 {c.text}</p>;
                return null;
              })}
              {streamingText && (
                <p className="text-[10px] text-foreground/60 leading-snug">{streamingText}<motion.span animate={{ opacity: [1, 0] }} transition={{ duration: 0.5, repeat: Infinity }} className="text-primary">▊</motion.span></p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

export default WhiteboardCanvas;

