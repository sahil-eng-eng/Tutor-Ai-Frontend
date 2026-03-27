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

// ── Render node builder — groups list_item entries between markers ─────────

type RenderNode =
  | { kind: "section"; heading: string }
  | { kind: "visual_hint"; text: string }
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

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0">
      {nodes.map((node, i) => {
        if (node.kind === "section") {
          return (
            <motion.div key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="pt-1 text-center">
              <p className="text-sm font-semibold text-foreground/80 leading-snug">{node.heading}</p>
              <div className={cn("h-px w-10 mx-auto mt-1.5 rounded-full opacity-35", dot)} />
            </motion.div>
          );
        }
        if (node.kind === "visual_hint") {
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="rounded-xl border border-amber-400/40 bg-amber-50 dark:bg-amber-950/40 overflow-hidden shadow-sm"
            >
              <div className="flex items-center gap-2 px-3.5 py-1.5 border-b border-amber-400/25 bg-amber-100/60 dark:bg-amber-900/25">
                <span className="text-sm">💡</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Visual Hint</span>
              </div>
              <p className="text-[13px] text-amber-800 dark:text-amber-200 leading-relaxed px-3.5 py-3">{node.text}</p>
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
                    <div key={i} className="rounded-lg border border-amber-400/30 bg-amber-50 dark:bg-amber-950/30 overflow-hidden">
                      <div className="flex items-center gap-1.5 px-2.5 py-1 border-b border-amber-400/20 bg-amber-100/50 dark:bg-amber-900/20">
                        <span className="text-xs">💡</span>
                        <span className="text-[9px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Visual Hint</span>
                      </div>
                      <p className="text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed px-2.5 py-2">{node.text}</p>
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

function BlockReferenceTree({ blocks }: { blocks: StreamBlock[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [nodePositions, setNodePositions] = useState<Record<string, { x: number; y: number; w: number; h: number }>>({});
  const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Build the tree structure
  const { layers, refCountMap, blockMap } = useMemo(() => {
    const bMap = new Map<string, StreamBlock>();
    const referencedBy = new Map<string, string[]>(); // blockId -> list of blocks that reference it
    const refCounts = new Map<string, number>();

    blocks.forEach((b) => {
      bMap.set(b.id, b);
      refCounts.set(b.id, 0);
    });

    // Count how many blocks reference each block
    blocks.forEach((b) => {
      (b.references || []).forEach((refId) => {
        refCounts.set(refId, (refCounts.get(refId) || 0) + 1);
        const existing = referencedBy.get(refId) || [];
        existing.push(b.id);
        referencedBy.set(refId, existing);
      });
    });

    // Identify root blocks (no references) and arrange in layers by depth
    const depths = new Map<string, number>();
    const visited = new Set<string>();

    function computeDepth(id: string): number {
      if (depths.has(id)) return depths.get(id)!;
      if (visited.has(id)) return 0; // cycle guard
      visited.add(id);
      const block = bMap.get(id);
      const refs = block?.references || [];
      if (refs.length === 0) {
        depths.set(id, 0);
        return 0;
      }
      const maxParent = Math.max(...refs.map((r) => (bMap.has(r) ? computeDepth(r) : -1)));
      const d = maxParent + 1;
      depths.set(id, d);
      return d;
    }

    blocks.forEach((b) => computeDepth(b.id));

    // Group into layers
    const layerMap = new Map<number, StreamBlock[]>();
    blocks.forEach((b) => {
      const d = depths.get(b.id) || 0;
      if (!layerMap.has(d)) layerMap.set(d, []);
      layerMap.get(d)!.push(b);
    });

    const sortedLayers: StreamBlock[][] = [];
    const maxDepth = Math.max(...Array.from(layerMap.keys()), 0);
    for (let d = 0; d <= maxDepth; d++) {
      sortedLayers.push(layerMap.get(d) || []);
    }

    return { layers: sortedLayers, refCountMap: refCounts, blockMap: bMap };
  }, [blocks]);

  // Measure node positions after render
  useEffect(() => {
    const measure = () => {
      const container = containerRef.current;
      if (!container) return;
      const containerRect = container.getBoundingClientRect();
      const positions: Record<string, { x: number; y: number; w: number; h: number }> = {};
      Object.entries(nodeRefs.current).forEach(([id, el]) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        positions[id] = {
          x: rect.left - containerRect.left + rect.width / 2,
          y: rect.top - containerRect.top + rect.height / 2,
          w: rect.width,
          h: rect.height,
        };
      });
      setNodePositions(positions);
    };
    // Measure after layout + animation
    const timer = setTimeout(measure, 350);
    return () => clearTimeout(timer);
  }, [layers, expandedId]);

  // Compute all edges: arrow from referenced block → block that references it
  const edges = useMemo(() => {
    const result: { from: string; to: string }[] = [];
    blocks.forEach((b) => {
      (b.references || []).forEach((refId) => {
        if (blockMap.has(refId)) {
          result.push({ from: refId, to: b.id });
        }
      });
    });
    return result;
  }, [blocks, blockMap]);

  const hasReferences = edges.length > 0;

  if (blocks.length === 0) {
    return <p className="text-xs text-muted-foreground text-center pt-6">No blocks recorded.</p>;
  }

  // If no references at all, fall back to simple accordion list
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
    <div ref={containerRef} className="relative w-full min-h-[200px]">
      {/* SVG layer for bezier arrows */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-0" style={{ overflow: "visible" }}>
        {edges.map(({ from, to }) => {
          const fromPos = nodePositions[from];
          const toPos = nodePositions[to];
          if (!fromPos || !toPos) return null;
          // Bezier from bottom of parent to top of child
          const x1 = fromPos.x;
          const y1 = fromPos.y + fromPos.h / 2;
          const x2 = toPos.x;
          const y2 = toPos.y - toPos.h / 2;
          const midY = (y1 + y2) / 2;
          return (
            <g key={`${from}-${to}`}>
              <path
                d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                fill="none"
                stroke="currentColor"
                className="text-primary/30"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
              {/* Arrow head */}
              <polygon
                points={`${x2 - 4},${y2 - 6} ${x2 + 4},${y2 - 6} ${x2},${y2}`}
                fill="currentColor"
                className="text-primary/40"
              />
            </g>
          );
        })}
      </svg>

      {/* Node layers */}
      <div className="relative z-10 space-y-6 py-2">
        {layers.map((layer, layerIdx) => (
          <div key={layerIdx} className="flex flex-wrap justify-center gap-3">
            {layer.map((blk) => {
              const rc = refCountMap.get(blk.id) || 0;
              const isExpanded = expandedId === blk.id;
              const isRoot = (blk.references || []).length === 0;
              const nodes = buildRenderNodes(blk.content);
              const previewText = nodes.find((n) => n.kind === "text")
                ? (nodes.find((n) => n.kind === "text") as { kind: "text"; value: string }).value.slice(0, 80) + "..."
                : "";

              return (
                <motion.div
                  key={blk.id}
                  ref={(el) => { nodeRefs.current[blk.id] = el; }}
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: layerIdx * 0.08 + 0.02, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    "rounded-xl border overflow-hidden shadow-sm cursor-pointer transition-all duration-200",
                    isRoot ? "border-primary/30 bg-primary/5" : "border-border bg-card",
                    rc > 1 && "ring-1 ring-primary/20",
                    isExpanded ? "w-full max-w-md" : "w-fit max-w-md ",
                  )}
                  onClick={() => setExpandedId(isExpanded ? null : blk.id)}
                >
                  {/* Node header */}
                  <div className={cn(
                    "px-3 py-2 flex items-center gap-2",
                    isRoot ? "bg-primary/8 border-b border-primary/15" : "bg-secondary/30 border-b border-border/50",
                  )}>
                    <div className={cn(
                      "h-5 w-5 rounded-full border flex items-center justify-center shrink-0 text-[9px] font-bold",
                      isRoot ? "border-primary/40 bg-primary/15 text-primary" : "border-success/40 bg-success/15 text-success",
                    )}>
                      {isRoot ? (
                        <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                          <circle cx="12" cy="12" r="3" />
                          <path d="M12 2v4m0 12v4m-10-10h4m12 0h4" />
                        </svg>
                      ) : (
                        <svg className="h-2.5 w-2.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn("text-[11px] font-semibold truncate", isRoot ? "text-primary" : "text-foreground")}>
                        {blk.title}
                      </p>
                      <p className="text-[8px] text-muted-foreground/50 font-mono">{blk.id}</p>
                    </div>
                    {rc > 0 && (
                      <span className="shrink-0 text-[8px] font-bold bg-primary/15 text-primary rounded-full px-1.5 py-0.5">
                        {rc} ref{rc > 1 ? "s" : ""}
                      </span>
                    )}
                    <motion.svg
                      animate={{ rotate: isExpanded ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="h-3 w-3 text-muted-foreground shrink-0"
                      fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </motion.svg>
                  </div>

                  {/* Collapsed preview */}
                  {!isExpanded && previewText && (
                    <p className="px-3 py-1.5 text-[10px] text-muted-foreground/60 leading-snug line-clamp-2">
                      {previewText}
                    </p>
                  )}

                  {/* References badge (collapsed) */}
                  {!isExpanded && (blk.references || []).length > 0 && (
                    <div className="px-3 pb-1.5 flex gap-1 flex-wrap">
                      {(blk.references || []).map((refId) => (
                        <span key={refId} className="text-[8px] bg-secondary/80 text-muted-foreground/60 rounded px-1.5 py-0.5 font-mono">
                          ← {refId}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Expanded content */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-3 pb-3 pt-1.5 space-y-2 border-t border-border/50 max-h-[300px] overflow-y-auto">
                          {/* Show references links */}
                          {(blk.references || []).length > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap pb-1">
                              <span className="text-[9px] text-muted-foreground/50 font-medium">Depends on:</span>
                              {(blk.references || []).map((refId) => {
                                const refBlock = blockMap.get(refId);
                                return (
                                  <button
                                    key={refId}
                                    onClick={(e) => { e.stopPropagation(); setExpandedId(refId); }}
                                    className="text-[9px] bg-primary/10 text-primary rounded-full px-2 py-0.5 font-medium hover:bg-primary/20 transition-colors"
                                  >
                                    ← {refBlock?.title || refId}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                          {nodes.map((node, ni) => {
                            if (node.kind === "section") return <p key={ni} className="text-[11px] font-semibold text-foreground/70 pt-0.5">{node.heading}</p>;
                            if (node.kind === "visual_hint") {
                              return (
                                <div key={ni} className="rounded-lg border border-amber-400/30 bg-amber-50 dark:bg-amber-950/30 overflow-hidden">
                                  <div className="flex items-center gap-1.5 px-2.5 py-1 border-b border-amber-400/20 bg-amber-100/50 dark:bg-amber-900/20">
                                    <span className="text-xs">💡</span>
                                    <span className="text-[9px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Visual Hint</span>
                                  </div>
                                  <p className="text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed px-2.5 py-2">{node.text}</p>
                                </div>
                              );
                            }
                            if (node.kind === "text") return <p key={ni} className="text-[11px] text-foreground/70 leading-relaxed">{node.value.replace(/\*\*([^*]+)\*\*/g, "$1")}</p>;
                            if (node.kind === "list") {
                              return (
                                <div key={ni} className="space-y-1.5">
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
                              return <QuestionCard key={ni} question={node.question} options={node.options} answer={node.answer} />;
                            }
                            return null;
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        ))}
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
  onAddNote?: (text: string) => void;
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

  const handleAddNote = useCallback(() => {
    const text = noteInput.trim();
    if (!text || !onAddNote) return;
    onAddNote(text);
    setNoteInput("");
  }, [noteInput, onAddNote]);

  const handleBlockNavOpen = useCallback(() => {
    setBlockNavOpen(true);
    if (!isPaused) onPauseRequest?.();
  }, [isPaused, onPauseRequest]);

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
      <div className="shrink-0 px-3 pt-2 pb-1.5 flex items-center gap-2 border-b border-border/50 overflow-hidden">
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
      </div>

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
        <div className="flex-1 relative min-w-0 overflow-hidden">
          <AnimatePresence mode="wait">
            {activeBlock ? (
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
                </div>
                <BlockContentRenderer content={activeBlock.content} streamingText={streamingText} dot={dot} />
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
      <div className="shrink-0 border-t border-border/50 bg-secondary/15">
        {/* Notes cards — horizontal scroll row */}
        <AnimatePresence>
          {notes.length > 0 && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28 }}
              className="overflow-hidden"
            >
              <div className="flex gap-2.5 overflow-x-auto px-3 pt-2.5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {notes.map((note) => (
                  <motion.div
                    key={note.id}
                    initial={{ opacity: 0, scale: 0.9, x: 8 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    transition={{ duration: 0.25 }}
                    className={cn(
                      "shrink-0 rounded-xl border px-3 py-2.5 max-w-[176px] min-w-[120px]",
                      note.type === "user" ? "border-primary/20 bg-primary/5" : "border-amber-500/20 bg-amber-500/5",
                    )}
                  >
                    <div className="flex items-center gap-1 mb-1">
                      <span className={cn(
                        "text-[8px] font-bold uppercase tracking-wider",
                        note.type === "user" ? "text-primary/60" : "text-amber-600/60 dark:text-amber-400/60",
                      )}>
                        {note.type === "user" ? "My Note" : "AI Note"}
                      </span>
                    </div>
                    <p className="text-[11px] text-foreground/75 leading-snug line-clamp-3">{note.text}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Note input row */}
        <div className="flex items-center gap-2 px-3 py-1.5">
          <input
            ref={noteInputRef}
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleAddNote(); }}
            placeholder="Add a note..."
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
        </div>
      </div>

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
    </div>
  );
});

export default WhiteboardCanvas;

