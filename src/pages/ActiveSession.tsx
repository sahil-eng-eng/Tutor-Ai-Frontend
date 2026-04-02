import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/AnimationUtils";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  Camera,
  Settings,
  ChevronRight,
  Send,
  Play,
  Pause,
  SkipForward,
  X,
  FileText,
  List,
  StickyNote,
  HelpCircle,
  Maximize2,
  Minimize2,
  ScrollText,
  Info,
  Menu,
  PanelLeftClose,
  PanelRightClose,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  useSessionDetailQuery,
  useStartSessionMutation,
  usePauseSessionMutation,
  useEndSessionMutation,
} from "@/lib/api/endpoints/sessions";
import {
  useRecordActivityMutation,
  usePulseQuery,
  useGenerateMcqMutation,
  useSubmitMcqMutation,
  useHandRaiseMutation,
  interactionsApi,
} from "@/lib/api/endpoints/interactions";
import { contentApi } from "@/lib/api/endpoints/content";
import { useSessionWebSocket } from "@/hooks/useSessionWebSocket";
import { useAudioQueue, stripTTSMarkup } from "@/hooks/useAudioQueue";
import { ROUTES, STORAGE_KEYS, INACTIVITY_THRESHOLD_SECONDS, INACTIVITY_CHECK_INTERVAL_MS } from "@/lib/constants";
import env from "@/lib/env";
import { WhiteboardCanvas } from "@/components/WhiteboardCanvas";
import type { McqQuestion, ActivityType, SSEEvent, ActiveWhiteboardItem, TutorEmotion, DoubtSSEEvent, StreamBlock, NoteItem } from "@/types";

type RightPanelMode = "outline" | "mcq" | "chat" | "notes";

type TranscriptLine = {
  time: string;
  text: string;
};

export default function ActiveSession() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id") ?? "";

  // â”€â”€ API hooks â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const { data: sessionData } = useSessionDetailQuery(sessionId);
  const session = sessionData?.data;

  const startMutation = useStartSessionMutation();
  const pauseMutation = usePauseSessionMutation();
  const endMutation = useEndSessionMutation();

  const recordActivityMutation = useRecordActivityMutation(sessionId);
  const generateMcqMutation = useGenerateMcqMutation(sessionId);
  const submitMcqMutation = useSubmitMcqMutation();
  const handRaiseMutation = useHandRaiseMutation();

  const audioQueue = useAudioQueue();

  const ws = useSessionWebSocket(sessionId, {
    onHandRaiseAck: ({ message }) => {
      setChatHistory((prev) => [...prev, { role: "ai", text: message }]);
    },
    onDoubtResponse: ({ response, doubt_id }) => {
      setActiveDoubtId(doubt_id);
      setChatHistory((prev) => [...prev, { role: "ai", text: response }]);
    },
    onChatResponse: ({ response }) => {
      setChatHistory((prev) => [...prev, { role: "ai", text: response }]);
    },
    onDoubtResolved: ({ message }) => {
      if (message) {
        setChatHistory((prev) => [...prev, { role: "ai", text: message }]);
      }
    },
  });

  const { data: pulseData } = usePulseQuery(sessionId);

  // â”€â”€ SSE tracking â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [currentSegmentOrder, setCurrentSegmentOrder] = useState(1);
  const [transcriptLines, setTranscriptLines] = useState<TranscriptLine[]>([]);
  const [streamingText, setStreamingText] = useState(""); // current spoken sentence
  const [sessionEnded, setSessionEnded] = useState(false);
  const [goodbyeMessage, setGoodbyeMessage] = useState<string | null>(null);
  const [currentEmotion, setCurrentEmotion] = useState<TutorEmotion>("neutral");
  const [whiteboardItems, setWhiteboardItems] = useState<ActiveWhiteboardItem[]>([]);
  const sseRef = useRef<EventSource | null>(null);

  // ── Structured block state (new streaming format) ────────────────────
  const [segmentTitle, setSegmentTitle] = useState("");
  const [segmentBlocks, setSegmentBlocks] = useState<{ id: string; title: string }[]>([]);
  const [blockState, setBlockState] = useState<{
    activeBlock: StreamBlock | null;
    completedBlocks: StreamBlock[];
  }>({ activeBlock: null, completedBlocks: [] });
  const [userNotes, setUserNotes] = useState<NoteItem[]>([]);
  const [aiNotes, setAiNotes] = useState<NoteItem[]>([]);
  const userNotesRef = useRef<NoteItem[]>([]);
  const aiNotesRef = useRef<NoteItem[]>([]);
  useEffect(() => { userNotesRef.current = userNotes; }, [userNotes]);
  useEffect(() => { aiNotesRef.current = aiNotes; }, [aiNotes]);
  const [completedSegments, setCompletedSegments] = useState<
    { id: string; title: string; blocks: StreamBlock[] }[]
  >([]);
  const [segmentComplete, setSegmentComplete] = useState(false);

  // â”€â”€ Interaction state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [elapsed, setElapsed] = useState(0);
  const [micOn, setMicOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [showHandRaiseTip, setShowHandRaiseTip] = useState(true);
  const [showMcq, setShowMcq] = useState(false);
  const [mcqQuestion, setMcqQuestion] = useState<McqQuestion | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [mcqResult, setMcqResult] = useState<{ isCorrect: boolean; explanation: string; celebration: string | null } | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [rightPanel, setRightPanel] = useState<RightPanelMode>("outline");
  const [chatMessage, setChatMessage] = useState("");
  const [chatHistory, setChatHistory] = useState<{ role: "user" | "ai"; text: string }[]>([{
    role: "ai",
    text: "Feel free to ask any questions during the session!",
  }]);
  const [noteText, setNoteText] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [hoveredSegment, setHoveredSegment] = useState<number | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"canvas" | "left" | "right">("canvas");
  const [activeDoubtId, setActiveDoubtId] = useState<string | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // ── Doubt overlay state ──────────────────────────────────────────────
  // Dedicated Q&A space that shows when hand is raised
  const [doubtChatHistory, setDoubtChatHistory] = useState<{ role: "user" | "ai"; text: string; mcq?: { question: string; options: string[]; correct_answer: string; explanation: string } }[]>([]);
  const [doubtInputText, setDoubtInputText] = useState("");
  const [isDoubtStreaming, setIsDoubtStreaming] = useState(false);
  const [doubtStreamingText, setDoubtStreamingText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const doubtAbortRef = useRef<(() => void) | null>(null);
  const doubtAccumulatedRef = useRef(""); // accumulates streamed text chunks per query
  // Pending MCQ being assembled during stream
  const pendingMcqRef = useRef<{ question: string; options: string[]; correct_answer: string; explanation: string } | null>(null);
  // Per-MCQ answer state keyed by chat-history index
  const [doubtMcqAnswers, setDoubtMcqAnswers] = useState<Record<number, { selected: number | null; answered: boolean; isCorrect: boolean | null }>>({});
  const doubtTranscriptEndRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const speechRecognitionRef = useRef<any>(null);
  // Track last received SSE chunk (updated on every SSE event)
  const lastChunkRef = useRef(0);
  // ── Client-side event buffer for pause/resume ───────────────────────
  // The backend streams ALL events instantly (reads from DB). We buffer them
  // and replay from the buffer so pause/resume never hits the backend again.
  const sseBufferRef = useRef<SSEEvent[]>([]);
  // Index into sseBufferRef: the next event the TTS queue should process.
  // On pause, this is saved; on resume, replay continues from here.
  const playbackIndexRef = useRef(0);
  // Accumulates MCQ data from session-stream mcq_* events
  const pendingSessionMcqRef = useRef<{ question: string; options: string[]; correct_answer: string; explanation: string } | null>(null);

  // â”€â”€ Derived values â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const segments = session?.segments ?? [];

  // Map real segments to timeline items
  const timelineSegments = segments.map((seg) => ({
    id: seg.id,
    title: seg.title,
    duration: Math.round(seg.duration_seconds / 60) || 1,
    status: seg.status === "completed" ? ("completed" as const) : seg.segment_order === currentSegmentOrder ? ("active" as const) : ("upcoming" as const),
    order: seg.segment_order,
  }));

  const totalDuration = timelineSegments.reduce((s, seg) => s + seg.duration, 0) || 1;

  const outlineItems = segments.map((seg) => ({
    title: seg.title,
    done: seg.status === "completed",
    active: seg.segment_order === currentSegmentOrder,
  }));

  const attentionLevel = pulseData?.data?.pulse_percentage ?? 85;
  const attColor = attentionLevel > 70 ? "text-success" : attentionLevel > 50 ? "text-warning" : "text-destructive";
  const attBg = attentionLevel > 70 ? "bg-success" : attentionLevel > 50 ? "bg-warning" : "bg-destructive";

  const sessionTitle = session?.concept_name ?? "Loading...";
  const sessionSubtitle = session ? `${session.study_level?.replace(/_/g, " ")} Â· ${session.entire_session_type?.replace(/_/g, " ")}` : "";

  // â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Refs that mirror frequently-changing values so SSE handler closures
  // can always read the current value without being recreated.
  const elapsedRef = useRef(0);
  useEffect(() => { elapsedRef.current = elapsed; });
  const segmentsLengthRef = useRef(0);
  useEffect(() => { segmentsLengthRef.current = segments.length; });
  const segmentTitleRef = useRef("");
  useEffect(() => { segmentTitleRef.current = segmentTitle; });
  const blockStateRef = useRef<{ activeBlock: StreamBlock | null; completedBlocks: StreamBlock[] }>({ activeBlock: null, completedBlocks: [] });
  useEffect(() => { blockStateRef.current = blockState; });
  // Track whether session data has loaded at least once so the SSE useEffect
  // can guard on it without putting `session` in its deps array.
  const sessionLoadedRef = useRef(false);
  useEffect(() => {
    if (session) {
      sessionLoadedRef.current = true;
      if (session.model_personality) {
        audioQueue.setPersonality(session.model_personality);
      }
    }
  });

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const recordActivity = useCallback((activityType: ActivityType) => {
    if (!sessionId) return;
    recordActivityMutation.mutate({ activity_type: activityType, timestamp_in_session_seconds: elapsed });
  }, [sessionId, elapsed]);

  const handleAddNote = useCallback((text: string, title?: string) => {
    const currentBlock = blockStateRef.current.activeBlock;
    setUserNotes((prev) => [
      ...prev,
      {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title: title || undefined,
        text,
        type: "user",
        blockId: currentBlock?.id,
        blockTitle: currentBlock?.title,
        createdAt: new Date().toISOString(),
      },
    ]);
  }, []);

  const handleContinue = useCallback(() => {
    const snapshotTitle = segmentTitleRef.current;
    const snapshotBlocks = blockStateRef.current.completedBlocks;
    const segOrder = currentSegmentOrder;

    setCompletedSegments((prev) => [
      ...prev,
      { id: `seg-${Date.now()}-${Math.random().toString(36).slice(2)}`, title: snapshotTitle, blocks: snapshotBlocks },
    ]);

    // Merge current block-level notes into a single structured segment note per type
    const blockIds = new Set(snapshotBlocks.map((b) => b.id));

    const buildSegmentMarkdown = (segNotes: NoteItem[]): string => {
      // Group notes by blockId
      const groups = new Map<string | undefined, NoteItem[]>();
      for (const n of segNotes) {
        const key = n.blockId || "__ungrouped__";
        const arr = groups.get(key) || [];
        arr.push(n);
        groups.set(key, arr);
      }
      const parts: string[] = [];
      for (const [, gNotes] of groups) {
        const blockTitle = gNotes[0]?.blockTitle;
        if (blockTitle) parts.push(`## ${blockTitle}`);
        for (const n of gNotes) {
          if (n.title) parts.push(`### ${n.title}`);
          parts.push(n.text);
          parts.push("");
        }
      }
      return parts.join("\n").trim();
    };

    setUserNotes((prev) => {
      const segNotes = prev.filter((n) => n.blockId && blockIds.has(n.blockId));
      const otherNotes = prev.filter((n) => !n.blockId || !blockIds.has(n.blockId));
      if (segNotes.length === 0) return prev;
      const merged: NoteItem = {
        id: `seg-note-user-${Date.now()}`,
        title: `Segment ${segOrder} — ${snapshotTitle}`,
        text: buildSegmentMarkdown(segNotes),
        type: "user",
        segmentOrder: segOrder,
        segmentTitle: snapshotTitle,
        isSegmentNote: true,
        createdAt: new Date().toISOString(),
      };
      return [...otherNotes, merged];
    });
    setAiNotes((prev) => {
      const segNotes = prev.filter((n) => n.blockId && blockIds.has(n.blockId));
      const otherNotes = prev.filter((n) => !n.blockId || !blockIds.has(n.blockId));
      if (segNotes.length === 0) return prev;
      const merged: NoteItem = {
        id: `seg-note-ai-${Date.now()}`,
        title: `Segment ${segOrder} — ${snapshotTitle}`,
        text: buildSegmentMarkdown(segNotes),
        type: "ai",
        segmentOrder: segOrder,
        segmentTitle: snapshotTitle,
        isSegmentNote: true,
        createdAt: new Date().toISOString(),
      };
      return [...otherNotes, merged];
    });

    // Persist segment notes to backend (fire-and-forget)
    if (sessionId) {
      const allSegNotes = [...userNotesRef.current, ...aiNotesRef.current]
        .filter((n) => n.blockId && blockIds.has(n.blockId));
      if (allSegNotes.length > 0) {
        contentApi.consolidateSegmentNotes(sessionId, {
          segment_order: segOrder,
          segment_title: snapshotTitle,
          notes: allSegNotes.map((n) => ({
            title: n.title,
            text: n.text,
            type: n.type,
            block_title: n.blockTitle,
          })),
        }).catch(() => { /* non-fatal */ });
      }
    }

    setSegmentComplete(false);
    setElapsed(0);
    setCurrentSegmentOrder((prev) => {
      const next = prev + 1;
      return next <= segmentsLengthRef.current ? next : prev;
    });
  }, [currentSegmentOrder, sessionId]);

  // â”€â”€ On mount: start session â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (!sessionId) return;
    startMutation.mutate(sessionId);
  }, [sessionId]);

  // â”€â”€ Timer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (isPaused || handRaised || sessionEnded || segmentComplete) return;
    const timer = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(timer);
  }, [isPaused, handRaised, sessionEnded, segmentComplete]);

  // â”€â”€ Inactivity tracker â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const lastInteractionRef = useRef(0);
  useEffect(() => {
    lastInteractionRef.current = elapsed;
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const idleSeconds = elapsed - lastInteractionRef.current;
      if (idleSeconds >= INACTIVITY_THRESHOLD_SECONDS && !isPaused && !handRaised) {
        recordActivity("inactivity");
      }
    }, INACTIVITY_CHECK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [elapsed, isPaused, handRaised, recordActivity]);

  // -- SSE streaming -- buffer-replay architecture ---------------------
  // The backend yields ALL events instantly from DB. We buffer them first,
  // then replay into the audio queue. On pause/resume we replay from the
  // saved playbackIndexRef -- no backend re-hit needed.

  // Feed one buffered event into audio queue / UI state.
  //
  // ══════════════════════════════════════════════════════════════════════════════
  // UNIVERSAL READING ORDER
  // ══════════════════════════════════════════════════════════════════════════════
  // If a chunk has readable_text, we stream it word-by-word via enqueueText
  // BEFORE rendering the rich UI for that chunk. This makes every content type
  // feel like a teacher speaking before showing the visual.
  // ══════════════════════════════════════════════════════════════════════════════
  const processBufferEvent = useCallback((ev: SSEEvent, idx: number) => {
    switch (ev.type) {
      case "segment_start":
        setWhiteboardItems([]);
        setSegmentTitle(ev.title);
        setSegmentBlocks([]);
        setBlockState({ activeBlock: null, completedBlocks: [] });
        setSegmentComplete(false);
        break;
      case "emotion":
        setCurrentEmotion(ev.value);
        audioQueue.setEmotion(ev.value);
        break;
      case "text": {
        // Skip text chunks with is_visual_hint=true — the visual_hint chunk now
        // carries its own readable_text so the duplicate is no longer needed
        if (ev.is_visual_hint) {
          break;
        }
        const textDisplay = ev.readable_text || ev.value;
        const textTts = ev.hinglish || textDisplay;
        const textIsHinglish = !!ev.hinglish;
        audioQueue.enqueueText(
          textTts,
          (cleanText) => setStreamingText(textIsHinglish ? textDisplay : cleanText),
          (cleanText) => {
            // Save progress: next event to resume from
            playbackIndexRef.current = idx + 1;
            setStreamingText("");
            const shownText = textIsHinglish ? textDisplay : cleanText;
            setTranscriptLines((prev) => [
              ...prev,
              { time: formatTime(elapsedRef.current), text: shownText },
            ]);
            // Also add completed text to the active block content
            setBlockState((prev) =>
              !prev.activeBlock
                ? prev
                : {
                    ...prev,
                    activeBlock: {
                      ...prev.activeBlock,
                      content: [
                        ...prev.activeBlock.content,
                        { kind: "text", value: shownText },
                      ],
                    },
                  }
            );
          },
        );
        break;
      }
      case "pause":
        audioQueue.enqueueSilence(ev.duration);
        break;
      case "whiteboard":
        setWhiteboardItems((prev) => [
          ...prev,
          { id: ev.id, action: ev.action, content_type: ev.content_type, description: ev.description },
        ]);
        break;
      case "segment_end":
        audioQueue.markSegmentEnd().then(() => {
          setStreamingText("");
          setSegmentComplete(true);
        });
        return false; // stop iteration
      case "session_end":
        setSessionEnded(true);
        setStreamingText("");
        return false;
      case "error":
        return false;
      case "mcq_start":
        pendingSessionMcqRef.current = null;
        break;
      case "mcq_data":
        pendingSessionMcqRef.current = {
          question: ev.question,
          options: ev.options,
          correct_answer: ev.correct_answer,
          explanation: ev.explanation,
        };
        break;
      case "mcq_end": {
        const mcqPayload = pendingSessionMcqRef.current;
        if (mcqPayload) {
          const q: McqQuestion = { id: "session_mcq", question: mcqPayload.question, options: mcqPayload.options, correct_answer: mcqPayload.correct_answer, explanation: mcqPayload.explanation };
          setMcqQuestion(q);
          setShowMcq(true);
          setAnswered(false);
          setSelectedAnswer(null);
          setMcqResult(null);
          setRightPanel("mcq");
        }
        break;
      }
      // ── New structured streaming events ──────────────────────────────
      case "block_start": {
        const blockId = ev.blockId;
        const blockTitle = ev.title;
        // NOTE: Must be enqueued — NOT synchronous. If block_start ran synchronously
        // during buffer replay, b2's state would overwrite b1 before b1's TTS callbacks
        // fire, causing b1's content to be added to b2, and b1 to never complete correctly.
        setSegmentBlocks((prev) => [...prev, { id: blockId, title: blockTitle }]);
        audioQueue.enqueueCallback(() => {
          setBlockState((prev) => ({
            ...prev,
            activeBlock: { id: blockId, title: blockTitle, content: [] },
          }));
        });
        break;
      }
      case "block_end": {
        const blockRefs = ev.references || [];
        const blockNext = ev.next || [];
        audioQueue.enqueueCallback(() => {
          setBlockState((prev) => {
            if (!prev.activeBlock) return prev;
            return {
              activeBlock: null,
              completedBlocks: [
                ...prev.completedBlocks,
                { ...prev.activeBlock, references: blockRefs, next: blockNext },
              ],
            };
          });
        });
        break;
      }
      case "section_start": {
        const heading = ev.heading;
        const sectionReadable = ev.readable_text;
        const sectionTts = ev.hinglish || sectionReadable;
        if (sectionReadable) {
          // Stream the section heading word-by-word, then render the heading UI
          audioQueue.enqueueText(
            sectionTts!,
            () => setStreamingText(sectionReadable),
            () => {
              setStreamingText("");
              setBlockState((prev) =>
                !prev.activeBlock
                  ? prev
                  : {
                      ...prev,
                      activeBlock: {
                        ...prev.activeBlock,
                        content: [...prev.activeBlock.content, { kind: "section", heading }],
                      },
                    }
              );
            },
          );
        } else {
          audioQueue.enqueueCallback(() => {
            setBlockState((prev) =>
              !prev.activeBlock
                ? prev
                : {
                    ...prev,
                    activeBlock: {
                      ...prev.activeBlock,
                      content: [...prev.activeBlock.content, { kind: "section", heading }],
                    },
                  }
            );
          });
        }
        break;
      }
      case "visual_hint": {
        const hintText = ev.text;
        const hintImageUrl = ev.image_url || null;
        // Do NOT speak visual_hint text via TTS — it's an image generation prompt,
        // not teaching content. Just render the visual hint card silently.
        audioQueue.enqueueCallback(() => {
          playbackIndexRef.current = idx + 1;
          setStreamingText("");
          const currentBlock = blockStateRef.current.activeBlock;
          setBlockState((prev) =>
            !prev.activeBlock
              ? prev
              : {
                  ...prev,
                  activeBlock: {
                    ...prev.activeBlock,
                    content: [...prev.activeBlock.content, { kind: "visual_hint", text: hintText, image_url: hintImageUrl }],
                    // Store image on the block itself for the right-side panel
                    imageUrl: hintImageUrl || prev.activeBlock.imageUrl,
                  },
                }
          );
          setAiNotes((prev) => [
            ...prev,
            {
              id: `ai-${Date.now()}-${Math.random().toString(36).slice(2)}`,
              title: `Visual: ${currentBlock?.title || "Diagram"}`,
              text: hintText,
              type: "ai",
              blockId: currentBlock?.id,
              blockTitle: currentBlock?.title,
              createdAt: new Date().toISOString(),
            },
          ]);
        });
        break;
      }
      case "image_ready": {
        // Late-arriving image — update IMMEDIATELY (don't queue behind TTS).
        // This ensures the shimmer placeholder is replaced with the actual image
        // as soon as the backend delivers it, regardless of audio playback state.
        const imgBlockId = ev.blockId;
        const imgUrl = ev.image_url;
        setBlockState((prev) => {
          const patchContent = (content: StreamBlock["content"]) =>
            content.map((c) =>
              c.kind === "visual_hint" && !c.image_url
                ? { ...c, image_url: imgUrl }
                : c
            );
          // Check if it's the active block
          if (prev.activeBlock && prev.activeBlock.id === imgBlockId) {
            return {
              ...prev,
              activeBlock: {
                ...prev.activeBlock,
                imageUrl: imgUrl,
                content: patchContent(prev.activeBlock.content),
              },
            };
          }
          // Check completed blocks
          const updated = prev.completedBlocks.map((blk) =>
            blk.id === imgBlockId
              ? { ...blk, imageUrl: imgUrl, content: patchContent(blk.content) }
              : blk
          );
          return { ...prev, completedBlocks: updated };
        });
        break;
      }
      case "list_start":
        audioQueue.enqueueCallback(() => {
          setBlockState((prev) =>
            !prev.activeBlock
              ? prev
              : {
                  ...prev,
                  activeBlock: {
                    ...prev.activeBlock,
                    content: [...prev.activeBlock.content, { kind: "list_start" }],
                  },
                }
          );
        });
        break;
      case "list_item": {
        const itemValue = ev.value;
        const itemReadable = ev.readable_text || itemValue;
        const itemTts = ev.hinglish || itemReadable;
        // Stream readable_text word-by-word, then render the styled list card
        audioQueue.enqueueText(
          itemTts,
          () => setStreamingText(itemReadable),
          () => {
            playbackIndexRef.current = idx + 1;
            setStreamingText("");
            setBlockState((prev) =>
              !prev.activeBlock
                ? prev
                : {
                    ...prev,
                    activeBlock: {
                      ...prev.activeBlock,
                      content: [...prev.activeBlock.content, { kind: "list_item", value: itemValue }],
                    },
                  }
            );
          },
        );
        break;
      }
      case "list_end":
        audioQueue.enqueueCallback(() => {
          setBlockState((prev) =>
            !prev.activeBlock
              ? prev
              : {
                  ...prev,
                  activeBlock: {
                    ...prev.activeBlock,
                    content: [...prev.activeBlock.content, { kind: "list_end" }],
                  },
                }
          );
        });
        break;
      case "question": {
        const { question, options, answer } = ev;
        const qReadable = ev.readable_text;
        const qTts = ev.hinglish || qReadable;
        if (qReadable) {
          // Stream the question + options text word-by-word, then render the MCQ card
          audioQueue.enqueueText(
            qTts!,
            () => setStreamingText(qReadable),
            () => {
              playbackIndexRef.current = idx + 1;
              setStreamingText("");
              setBlockState((prev) =>
                !prev.activeBlock
                  ? prev
                  : {
                      ...prev,
                      activeBlock: {
                        ...prev.activeBlock,
                        content: [...prev.activeBlock.content, { kind: "question", question, options, answer }],
                      },
                    }
              );
            },
          );
        } else {
          audioQueue.enqueueCallback(() => {
            setBlockState((prev) =>
              !prev.activeBlock
                ? prev
                : {
                    ...prev,
                    activeBlock: {
                      ...prev.activeBlock,
                      content: [...prev.activeBlock.content, { kind: "question", question, options, answer }],
                    },
                  }
            );
          });
        }
        break;
      }
      default:
        break;
    }
    return true; // continue
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Replay buffered events starting at `fromIndex` into the audio queue.
  const replayFromBuffer = useCallback((fromIndex: number) => {
    const buf = sseBufferRef.current;
    // Calibrate speech rate using total remaining words and segment duration
    const segStart = buf.find((e) => e.type === "segment_start");
    if (segStart && segStart.type === "segment_start") {
      const dur = segStart.duration_seconds;
      if (dur > 0) {
        const words = buf
          .slice(fromIndex)
          .filter((e): e is SSEEvent & { type: "text"; value: string } => e.type === "text")
          .reduce((n, e) => n + e.value.split(/\s+/).length, 0);
        audioQueue.calibrateRate(words, dur);
      }
    }
    for (let i = fromIndex; i < buf.length; i++) {
      if (!processBufferEvent(buf[i], i)) break;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processBufferEvent]);

  // Open SSE, buffer everything, then replay through TTS.
  const connectSSE = useCallback(() => {
    if (!sessionId || sessionEnded) return;
    sseRef.current?.close();
    sseRef.current = null;
    audioQueue.clear();
    setStreamingText("");

    // Fresh buffer for this segment
    sseBufferRef.current = [];
    playbackIndexRef.current = 0;
    lastChunkRef.current = 0;

    const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const base = `${env.API_BASE_URL}/sessions/${sessionId}/segments/${currentSegmentOrder}/stream`;
    const params = new URLSearchParams();
    if (token) params.set("token", token);
    const sseUrl = `${base}?${params.toString()}`;
    const es = new EventSource(sseUrl);

    let replayStarted = false;

    es.onmessage = (event: MessageEvent) => {
      let parsed: SSEEvent;
      try {
        parsed = JSON.parse(event.data as string) as SSEEvent;
      } catch {
        return;
      }
      sseBufferRef.current.push(parsed);

      // Track chunk for page-refresh resilience
      const chunkVal = (parsed as Record<string, unknown>)["chunk"];
      if (typeof chunkVal === "number") lastChunkRef.current = chunkVal;

      // Once we've received the final event, close and replay
      if (parsed.type === "segment_end" || parsed.type === "session_end" || parsed.type === "error") {
        es.close();
        sseRef.current = null;
        if (!replayStarted) {
          replayStarted = true;
          replayFromBuffer(0);
        }
      }
    };

    es.onerror = () => {
      es.close();
      sseRef.current = null;
      // If we haven't replayed yet and we have events, replay now
      if (!replayStarted && sseBufferRef.current.length > 0) {
        replayStarted = true;
        replayFromBuffer(0);
      }
    };

    sseRef.current = es;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, currentSegmentOrder, sessionEnded, replayFromBuffer]);

  // Connect SSE when segment changes (and session is available).
  useEffect(() => {
    if (!sessionId || !sessionLoadedRef.current) return;
    connectSSE();
    return () => {
      sseRef.current?.close();
    };
  }, [sessionId, currentSegmentOrder, connectSSE]);

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcriptLines, streamingText]);

  // Auto-scroll doubt overlay transcript
  useEffect(() => {
    doubtTranscriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [doubtChatHistory, doubtStreamingText]);



  // â”€â”€ MCQ trigger from pulse â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (!showMcq && pulseData?.data?.pulse_percentage !== undefined && pulseData.data.pulse_percentage < 50) {
      handleGenerateMcq();
    }
  }, [pulseData?.data?.pulse_percentage]);

  useEffect(() => {
    if (showMcq) setRightPanel("mcq");
  }, [showMcq]);

  useEffect(() => {
    if (handRaised) {
      setRightPanel("chat");
      setShowHandRaiseTip(false);
      if (isMobile) setMobilePanel("right");
      else setShowRightPanel(true);
    }
  }, [handRaised, isMobile]);

  useEffect(() => {
    const timer = setTimeout(() => setShowHandRaiseTip(false), 8000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // â”€â”€ Actions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleHandRaise = async () => {
    if (handRaised) {
      // -- Lower hand: resume from buffer, no backend SSE re-hit --
      doubtAbortRef.current?.();
      doubtAbortRef.current = null;
      if (isListening) {
        speechRecognitionRef.current?.stop();
        setIsListening(false);
      }
      setHandRaised(false);
      setIsDoubtStreaming(false);
      setDoubtStreamingText("");
      recordActivity("go_ahead");
      try {
        await startMutation.mutateAsync(sessionId);
      } catch {
        // already in_progress is fine
      }
      // Replay from saved buffer position
      replayFromBuffer(playbackIndexRef.current);
      return;
    }

    // -- Raise hand: pause session --
    sseRef.current?.close();
    sseRef.current = null;
    audioQueue.clear();   // clears queue + discards drainResolve
    setStreamingText("");

    setHandRaised(true);
    setDoubtChatHistory([]);
    setDoubtMcqAnswers({});
    recordActivity("hand_raise");

    // Pause the session on backend (idempotent — already paused is fine)
    try {
      await pauseMutation.mutateAsync(sessionId);
    } catch {
      // non-fatal
    }

    // Get AI acknowledgement via REST hand-raise endpoint
    try {
      const res = await handRaiseMutation.mutateAsync({
        session_id: sessionId,
        timestamp_in_session_seconds: elapsedRef.current,
      });
      const ackMessage = res.data.acknowledgement;
      if (ackMessage) {
        audioQueue.enqueueText(ackMessage);
        setDoubtChatHistory([{ role: "ai", text: ackMessage }]);
      } else {
        setDoubtChatHistory([{ role: "ai", text: "I see you have a question! Go ahead — what's on your mind?" }]);
      }
    } catch {
      setDoubtChatHistory([{ role: "ai", text: "I see you have a question! Go ahead — what's on your mind?" }]);
    }

    ws.sendHandRaise(elapsed);
  };

  const handleSendMessage = async () => {
    const msg = chatMessage.trim();
    if (!msg) return;
    setChatMessage("");
    setChatHistory((prev) => [...prev, { role: "user", text: msg }]);
    lastInteractionRef.current = elapsed;
    // Regular chat via WebSocket (only available outside hand-raise)
    recordActivity("chat_message");
    ws.sendChat(msg, false);
  };

  // ── Doubt overlay query handler ─────────────────────────────────────
  const handleDoubtQuery = (queryText: string) => {
    const text = queryText.trim();
    if (!text || isDoubtStreaming) return;

    setDoubtChatHistory((prev) => [...prev, { role: "user", text }]);
    setDoubtInputText("");
    setIsDoubtStreaming(true);
    setDoubtStreamingText("");
    doubtAccumulatedRef.current = "";
    pendingMcqRef.current = null;

    // Abort any previous stream
    doubtAbortRef.current?.();

    const abort = interactionsApi.streamDoubtAnswer(
      sessionId,
      { query_text: text, segment_order: currentSegmentOrder },
      (event) => {
        if (event.type === "text") {
          // Strip markup before accumulating for display; speak raw (TTS hook strips internally)
          const cleanChunk = stripTTSMarkup(event.value);
          doubtAccumulatedRef.current = doubtAccumulatedRef.current
            ? doubtAccumulatedRef.current + " " + cleanChunk
            : cleanChunk;
          setDoubtStreamingText(doubtAccumulatedRef.current);
          audioQueue.enqueueText(event.value);
        } else if (event.type === "mcq_start") {
          // MCQ incoming — reset pending MCQ holder
          pendingMcqRef.current = null;
          setDoubtStreamingText(""); // hide text streamer while MCQ comes in
        } else if (event.type === "mcq_data") {
          pendingMcqRef.current = {
            question: event.question,
            options: event.options,
            correct_answer: event.correct_answer,
            explanation: event.explanation,
          };
        } else if (event.type === "mcq_end") {
          const mcq = pendingMcqRef.current;
          pendingMcqRef.current = null;
          doubtAccumulatedRef.current = "";
          if (mcq) {
            setDoubtChatHistory((prev) => [
              ...prev,
              { role: "ai", text: mcq.question, mcq },
            ]);
          }
          setIsDoubtStreaming(false);
          setDoubtStreamingText("");
          doubtAbortRef.current = null;
          recordActivity("doubt_raised");
        } else if (event.type === "doubt_end") {
          const finalText = doubtAccumulatedRef.current.trim();
          doubtAccumulatedRef.current = "";
          if (finalText) {
            setDoubtChatHistory((prev) => [...prev, { role: "ai", text: finalText }]);
          }
          setIsDoubtStreaming(false);
          setDoubtStreamingText("");
          doubtAbortRef.current = null;
          recordActivity("doubt_raised");
        } else if (event.type === "doubt_start") {
          // acknowledged — streaming started
        } else if (event.type === "error") {
          pendingMcqRef.current = null;
          doubtAccumulatedRef.current = "";
          setDoubtChatHistory((prev) => [
            ...prev,
            { role: "ai", text: "Sorry, I encountered an error. Please try again." },
          ]);
          setIsDoubtStreaming(false);
          setDoubtStreamingText("");
          doubtAbortRef.current = null;
        }
      }
    );
    doubtAbortRef.current = abort;
  };

  // ── Mic STT for doubt input ────────────────────────────────────────
  const handleMicToggle = () => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const w = window as any;
    const SpeechRecognitionAPI = w.SpeechRecognition || w.webkitSpeechRecognition;
    /* eslint-enable @typescript-eslint/no-explicit-any */

    if (!SpeechRecognitionAPI) {
      alert("Speech recognition is not supported in your browser. Please use Chrome or Edge.");
      return;
    }

    if (isListening) {
      speechRecognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join("");
      setDoubtInputText(transcript);
      if (event.results[event.results.length - 1].isFinal) {
        handleDoubtQuery(transcript);
        setIsListening(false);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    speechRecognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleGenerateMcq = async () => {
    if (!session?.concept_name) return;
    try {
      const res = await generateMcqMutation.mutateAsync(session.concept_name);
      const firstQuestion = res.data.questions[0];
      if (firstQuestion) {
        setMcqQuestion(firstQuestion);
        setSelectedAnswer(null);
        setAnswered(false);
        setMcqResult(null);
        setShowMcq(true);
      }
    } catch {
      // Non-fatal
    }
  };

  const handleAnswer = async (idx: number) => {
    if (answered || !mcqQuestion) return;
    setSelectedAnswer(idx);
    const userAnswer = String.fromCharCode(65 + idx);
    try {
      const res = await submitMcqMutation.mutateAsync({
        session_id: sessionId,
        question_id: mcqQuestion.id,
        user_answer: userAnswer,
      });
      setMcqResult({
        isCorrect: res.data.is_correct,
        explanation: res.data.explanation,
        celebration: res.data.celebration_message,
      });
      recordActivity(res.data.is_correct ? "mcq_correct" : "mcq_incorrect");
    } catch {
      // Mark as answered anyway using local check
      const correct = mcqQuestion.correct_answer.charCodeAt(0) - 65;
      setMcqResult({
        isCorrect: idx === correct,
        explanation: mcqQuestion.explanation,
        celebration: null,
      });
    }
    setTimeout(() => setAnswered(true), 300);
  };

  const handlePause = async () => {
    if (isPaused) {
      // -- Resume: resume TTS from where it paused --
      setIsPaused(false);
      try {
        await startMutation.mutateAsync(sessionId);
      } catch {
        // already in_progress is fine
      }
      audioQueue.resume();
    } else {
      // -- Pause: freeze TTS queue + current utterance in place --
      sseRef.current?.close();
      sseRef.current = null;
      audioQueue.pause();
      setIsPaused(true);
      try {
        await pauseMutation.mutateAsync(sessionId);
      } catch {
        // non-fatal
      }
    }
  };

  const handleEndSession = async () => {
    audioQueue.destroy();
    sseRef.current?.close();
    sseRef.current = null;
    try {
      const res = await endMutation.mutateAsync(sessionId);
      setGoodbyeMessage(res.data.goodbye_message ?? "Session complete!");
    } catch {
      // Navigate anyway
    }
    navigate(ROUTES.POST_SESSION);
  };

  const handleExpand = () => {
    if (isMobile) return;
    setIsExpanded(!isExpanded);
    if (!isExpanded) {
      setShowLeftPanel(false);
      setShowRightPanel(false);
    } else {
      setShowLeftPanel(true);
      setShowRightPanel(true);
    }
  };

  // â”€â”€ Right panel content renderer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // ── Doubt overlay — Tutor Board ──────────────────────────────────────────
  // Full-screen interactive space that replaces the chat-bubble approach with
  // a clean question-and-answer board where the AI tutor delivers explanations.
  const renderDoubtOverlay = () => {
    // Build structured exchange list from flat chat history.
    // Index 0 is the AI greeting (no MCQ); subsequent entries are user/ai pairs.
    const firstIsGreeting = doubtChatHistory[0]?.role === "ai" && !doubtChatHistory[0]?.mcq;
    const greeting = firstIsGreeting ? doubtChatHistory[0].text : null;
    const rest = firstIsGreeting ? doubtChatHistory.slice(1) : doubtChatHistory;
    const restBase = firstIsGreeting ? 1 : 0;

    type Exchange = {
      q: string;
      a: string | null;
      mcq: { question: string; options: string[]; correct_answer: string; explanation: string } | null;
      aiHistIdx: number | null;
    };
    const exchanges: Exchange[] = [];
    for (let i = 0; i < rest.length; i++) {
      if (rest[i].role === "user") {
        const next = rest[i + 1];
        const aiHistIdx = next?.role === "ai" ? restBase + i + 1 : null;
        exchanges.push({
          q: rest[i].text,
          a: next?.role === "ai" ? next.text : null,
          mcq: next?.role === "ai" ? (next.mcq ?? null) : null,
          aiHistIdx,
        });
        if (next?.role === "ai") i++;
      }
    }

    const activeQ =
      isDoubtStreaming && exchanges.length > 0 && exchanges[exchanges.length - 1].a === null
        ? exchanges[exchanges.length - 1].q
        : null;
    const completedExchanges = activeQ !== null ? exchanges.slice(0, -1) : exchanges;

    // MCQ answer handler within the doubt overlay
    const handleOverlayMcqAnswer = (histIdx: number, optIdx: number, correctLetter: string) => {
      if (doubtMcqAnswers[histIdx]?.answered) return;
      const correctIdx = correctLetter.toUpperCase().charCodeAt(0) - 65;
      const isCorrect = optIdx === correctIdx;
      setDoubtMcqAnswers((prev) => ({
        ...prev,
        [histIdx]: { selected: optIdx, answered: true, isCorrect },
      }));
      recordActivity(isCorrect ? "mcq_correct" : "mcq_incorrect");
    };

    return (
      <AnimatePresence>
        {handRaised && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="absolute inset-0 z-50 flex flex-col bg-background overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-card/50 shrink-0">
              <div className="flex items-center gap-3">
                <div className="relative h-9 w-9">
                  <div className="h-9 w-9 rounded-full bg-accent/10 flex items-center justify-center">
                    <Hand className="h-4 w-4 text-accent" />
                  </div>
                  <motion.div
                    animate={{ scale: [1, 1.6, 1], opacity: [0.4, 0, 0.4] }}
                    transition={{ duration: 2.5, repeat: Infinity }}
                    className="absolute inset-0 rounded-full bg-accent/20 pointer-events-none"
                  />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Doubt Solving</h3>
                  <p className="text-[10px] text-muted-foreground">Session paused · Ask as many questions as you need</p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5 font-medium"
                onClick={handleHandRaise}
                disabled={handRaiseMutation.isPending || startMutation.isPending}
              >
                Continue Session
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* Board content */}
            <div className="flex-1 overflow-auto">
              <div className="max-w-2xl mx-auto w-full px-5 sm:px-8 py-5 space-y-6">

                {/* AI greeting */}
                {greeting && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-3 pb-2 border-b border-border/50"
                  >
                    <div className="h-7 w-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                      <Hand className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed pt-0.5">{greeting}</p>
                  </motion.div>
                )}

                {/* Completed exchanges */}
                {completedExchanges.map((exchange, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.06, 0.4) }}
                    className="space-y-3"
                  >
                    {/* User question row */}
                    <div className="flex items-start gap-2.5">
                      <div className="h-5 w-5 rounded-full bg-secondary border border-border flex items-center justify-center shrink-0 mt-0.5">
                        <span className="text-[9px] font-bold text-muted-foreground">Q</span>
                      </div>
                      <p className="text-sm font-medium text-foreground leading-snug">{exchange.q}</p>
                    </div>

                    {/* MCQ answer card */}
                    {exchange.mcq && exchange.aiHistIdx !== null && (() => {
                      const mcq = exchange.mcq;
                      const histIdx = exchange.aiHistIdx;
                      const mcqState = doubtMcqAnswers[histIdx];
                      const correctIdx = mcq.correct_answer.toUpperCase().charCodeAt(0) - 65;
                      return (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="ml-7 rounded-2xl border border-primary/20 bg-card overflow-hidden shadow-sm"
                        >
                          {/* MCQ header badge */}
                          <div className="px-4 py-3 border-b border-border/60 bg-primary/5 flex items-center gap-2">
                            <HelpCircle className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span className="text-[11px] font-semibold text-primary uppercase tracking-wide">Practice Question</span>
                          </div>
                          {/* Question text */}
                          <div className="px-4 pt-4 pb-3">
                            <p className="text-[13px] font-semibold text-foreground leading-snug">{mcq.question}</p>
                          </div>
                          {/* Options */}
                          <div className="px-4 pb-4 space-y-2">
                            {mcq.options.map((opt, j) => {
                              const letter = String.fromCharCode(65 + j);
                              const isDoNotKnow = opt.toLowerCase().includes("do not know");
                              const isSelected = mcqState?.selected === j;
                              const isCorrectOpt = j === correctIdx;
                              const answered = mcqState?.answered ?? false;
                              return (
                                <motion.button
                                  key={j}
                                  whileHover={!answered ? { x: 3 } : {}}
                                  whileTap={!answered ? { scale: 0.98 } : {}}
                                  onClick={() => !answered && handleOverlayMcqAnswer(histIdx, j, mcq.correct_answer)}
                                  disabled={answered}
                                  className={cn(
                                    "w-full text-left rounded-xl border px-3.5 py-2.5 text-xs transition-all duration-200 flex items-center gap-2.5",
                                    answered && isCorrectOpt
                                      ? "border-success bg-success/10 text-success"
                                      : answered && isSelected && !isCorrectOpt
                                      ? "border-destructive bg-destructive/10 text-destructive"
                                      : isSelected && !answered
                                      ? "border-primary bg-primary/8 text-primary"
                                      : "border-border text-foreground hover:border-primary/40 hover:bg-primary/3",
                                    isDoNotKnow && !answered && "border-dashed text-muted-foreground",
                                  )}
                                >
                                  <span className={cn(
                                    "h-5 w-5 rounded-full border flex items-center justify-center text-[10px] font-bold shrink-0",
                                    answered && isCorrectOpt ? "border-success bg-success/20 text-success" :
                                    answered && isSelected && !isCorrectOpt ? "border-destructive bg-destructive/20 text-destructive" :
                                    isSelected && !answered ? "border-primary bg-primary/20 text-primary" :
                                    "border-border bg-background text-muted-foreground",
                                  )}>
                                    {answered && isCorrectOpt ? (
                                      <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                      </svg>
                                    ) : answered && isSelected && !isCorrectOpt ? (
                                      <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                      </svg>
                                    ) : letter}
                                  </span>
                                  <span className={cn("flex-1", isDoNotKnow && "italic")}>{opt.replace(/^[A-Ea-e][).\s]\s*/, "")}</span>
                                </motion.button>
                              );
                            })}
                          </div>
                          {/* Result feedback */}
                          <AnimatePresence>
                            {mcqState?.answered && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                              >
                                <div className={cn(
                                  "px-4 py-3 border-t text-xs leading-relaxed",
                                  mcqState.isCorrect
                                    ? "border-success/30 bg-success/5 text-success"
                                    : "border-destructive/30 bg-destructive/5 text-foreground",
                                )}>
                                  <span className="font-semibold">
                                    {mcqState.isCorrect
                                      ? "Correct! "
                                      : `Not quite — the correct answer is ${mcq.correct_answer}. `}
                                  </span>
                                  {mcq.explanation}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      );
                    })()}

                    {/* Plain text answer card */}
                    {!exchange.mcq && exchange.a && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="ml-7 rounded-xl bg-primary/5 border border-primary/12 p-4"
                      >
                        <p className="text-sm text-foreground leading-relaxed">{exchange.a}</p>
                      </motion.div>
                    )}
                  </motion.div>
                ))}

                {/* Active question + streaming answer */}
                {activeQ && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="h-5 w-5 rounded-full bg-secondary border border-border flex items-center justify-center shrink-0 mt-0.5">
                        <span className="text-[9px] font-bold text-muted-foreground">Q</span>
                      </div>
                      <p className="text-sm font-medium text-foreground leading-snug">{activeQ}</p>
                    </div>
                    <div className="ml-7 rounded-xl bg-primary/5 border border-primary/12 p-4 min-h-[72px]">
                      {doubtStreamingText ? (
                        <p className="text-sm text-foreground leading-relaxed">
                          {doubtStreamingText}
                          <motion.span
                            animate={{ opacity: [1, 0, 1] }}
                            transition={{ duration: 0.8, repeat: Infinity }}
                            className="inline-block w-0.5 h-4 bg-primary ml-0.5 align-[-3px] rounded-full"
                          />
                        </p>
                      ) : (
                        <div className="flex items-center gap-2.5">
                          <div className="flex gap-1">
                            {[0, 1, 2].map((j) => (
                              <motion.div
                                key={j}
                                className="h-2 w-2 rounded-full bg-primary/40"
                                animate={{ y: [0, -6, 0] }}
                                transition={{ duration: 0.7, repeat: Infinity, delay: j * 0.14 }}
                              />
                            ))}
                          </div>
                          <span className="text-xs text-muted-foreground">Your tutor is thinking...</span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* Empty state */}
                {!greeting && exchanges.length === 0 && !isDoubtStreaming && (
                  <div className="py-10 text-center space-y-2">
                    <Hand className="h-8 w-8 text-muted-foreground/40 mx-auto" />
                    <p className="text-sm text-muted-foreground">What would you like to understand better?</p>
                  </div>
                )}

                <div ref={doubtTranscriptEndRef} />
              </div>
            </div>

            {/* Input */}
            <div className="border-t border-border bg-card/40 px-5 sm:px-8 py-3 shrink-0">
              <div className="flex items-end gap-2 max-w-2xl mx-auto">
                <div className="flex-1 relative">
                  <textarea
                    value={doubtInputText}
                    onChange={(e) => setDoubtInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        if (!isDoubtStreaming && doubtInputText.trim()) handleDoubtQuery(doubtInputText);
                      }
                    }}
                    placeholder={isListening ? "Listening to your question..." : "Type your question here..."}
                    disabled={isDoubtStreaming || isListening}
                    rows={1}
                    className={cn(
                      "w-full resize-none rounded-xl border border-input bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 transition-all min-h-[44px]",
                      (isDoubtStreaming || isListening) && "opacity-60 cursor-not-allowed"
                    )}
                  />
                  {isListening && (
                    <motion.div
                      animate={{ opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 1, repeat: Infinity }}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5"
                    >
                      <div className="h-2 w-2 rounded-full bg-destructive" />
                      <span className="text-[10px] text-destructive font-semibold">REC</span>
                    </motion.div>
                  )}
                </div>
                <Button
                  variant={isListening ? "destructive" : "outline"}
                  size="icon"
                  className="h-[44px] w-[44px] shrink-0 rounded-xl"
                  onClick={handleMicToggle}
                  disabled={isDoubtStreaming}
                  title={isListening ? "Stop recording" : "Speak your question"}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </Button>
                <Button
                  size="icon"
                  className="h-[44px] w-[44px] shrink-0 rounded-xl"
                  onClick={() => { if (!isDoubtStreaming && doubtInputText.trim()) handleDoubtQuery(doubtInputText); }}
                  disabled={isDoubtStreaming || !doubtInputText.trim()}
                  title="Send question"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground text-center mt-2 max-w-2xl mx-auto">
                {isDoubtStreaming
                  ? "Your tutor is thinking..."
                  : 'Press Enter to send · Try "ask me a question" to get a practice MCQ'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  const renderRightPanelContent = () => (
    <AnimatePresence mode="wait">
      {rightPanel === "outline" && (
        <motion.div key="outline" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-3 space-y-1">
          <p className="text-[11px] text-muted-foreground mb-2 font-medium">Session Outline</p>
          {outlineItems.map((item, i) => (
            <div
              key={i}
              className={cn(
                "flex items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs transition-all",
                item.active ? "bg-primary/8 text-primary font-medium" :
                item.done ? "text-muted-foreground line-through" :
                "text-foreground"
              )}
            >
              <div className={cn(
                "h-4 w-4 rounded-full border flex items-center justify-center shrink-0",
                item.done ? "border-success bg-success/20" :
                item.active ? "border-primary bg-primary/20" :
                "border-border"
              )}>
                {item.done && (
                  <svg className="h-2.5 w-2.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
                {item.active && <div className="h-1.5 w-1.5 rounded-full bg-primary" />}
              </div>
              {item.title}
            </div>
          ))}
        </motion.div>
      )}

      {rightPanel === "mcq" && (
        <motion.div key="mcq" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-3">
          {showMcq && mcqQuestion ? (
            <div className="space-y-3">
              <p className="text-[11px] text-primary font-medium">Quick Check</p>
              <h3 className="font-display font-semibold text-[13px] text-foreground">{mcqQuestion.question}</h3>
              <div className="space-y-1.5">
                {mcqQuestion.options.map((opt, i) => {
                  const correctIdx = mcqQuestion.correct_answer.charCodeAt(0) - 65;
                  return (
                    <motion.button
                      key={i}
                      whileHover={{ x: 2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => !answered && handleAnswer(i)}
                      disabled={answered}
                      className={cn(
                        "w-full text-left rounded-sm px-3 py-2 text-xs border transition-all duration-200",
                        answered && i === correctIdx ? "border-success bg-success/10 text-success" :
                        answered && i === selectedAnswer && i !== correctIdx ? "border-destructive bg-destructive/10 text-destructive" :
                        selectedAnswer === i ? "border-primary bg-primary/5 text-primary" :
                        "border-border text-foreground hover:border-primary/30"
                      )}
                    >
                      <span className="font-medium mr-1.5">{String.fromCharCode(65 + i)}.</span>
                      {opt.replace(/^[A-Ea-e][).\s]\s*/, "")}
                    </motion.button>
                  );
                })}
              </div>
              {answered && mcqResult && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <p className={cn("text-xs font-medium", mcqResult.isCorrect ? "text-success" : "text-destructive")}>
                    {mcqResult.isCorrect ? (mcqResult.celebration ?? "ðŸŽ‰ Correct!") : `Not quite â€” ${mcqResult.explanation}`}
                  </p>
                  <Button variant="default" size="sm" className="mt-2" onClick={() => { setShowMcq(false); setMcqQuestion(null); setSelectedAnswer(null); setAnswered(false); setMcqResult(null); setRightPanel("outline"); }}>
                    Continue
                  </Button>
                </motion.div>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground py-6 text-center">No questions right now</p>
          )}
        </motion.div>
      )}

      {rightPanel === "chat" && (
        <motion.div key="chat" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="flex flex-col h-full">
          <div className="m-2.5 p-2 rounded-sm bg-secondary/50 border border-border">
            <p className="text-[11px] text-muted-foreground">
              General session chat. To ask doubts about the topic, use the <span className="text-accent font-semibold">Hand Raise</span> button.
            </p>
          </div>
          <div className="flex-1 p-3 space-y-2 overflow-auto">
            {chatHistory.map((msg, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "rounded-sm p-2.5 max-w-[90%] text-xs",
                  msg.role === "ai"
                    ? "bg-primary/8 rounded-tl-none text-foreground"
                    : "bg-secondary ml-auto rounded-tr-none text-foreground"
                )}
              >
                {msg.text}
              </motion.div>
            ))}
          </div>
          <div className="p-2.5 border-t border-border">
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Type a message..."
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }}
                disabled={handRaised}
                className={cn(
                  "flex-1 h-7 rounded-sm border border-input bg-secondary/50 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30",
                  handRaised && "opacity-50 cursor-not-allowed"
                )}
              />
              <Button size="icon" className="h-7 w-7 shrink-0" onClick={handleSendMessage} disabled={!chatMessage.trim() || handRaised}>
                <Send className="h-3 w-3" />
              </Button>
            </div>
          </div>
        </motion.div>
      )}

      {rightPanel === "notes" && (
        <motion.div key="notes" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-3 h-full flex flex-col">
          <p className="text-[11px] text-muted-foreground mb-2 font-medium">Quick Notes</p>
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Jot down notes here..."
            className="flex-1 w-full rounded-sm border border-input bg-secondary/30 p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 resize-none min-h-[120px]"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Right panel tabs
  const renderRightPanelTabs = () => (
    <div className="flex border-b border-border shrink-0">
      {([
        { id: "outline" as const, icon: List, label: "Outline" },
        { id: "mcq" as const, icon: HelpCircle, label: "MCQ" },
        { id: "chat" as const, icon: MessageSquare, label: "Chat" },
        { id: "notes" as const, icon: StickyNote, label: "Notes" },
      ]).map((tab) => (
        <button
          key={tab.id}
          onClick={() => setRightPanel(tab.id)}
          className={cn(
            "flex-1 flex items-center justify-center gap-1 py-2 text-[11px] font-medium transition-all",
            rightPanel === tab.id ? "text-primary border-b-2 border-primary" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <tab.icon className="h-3 w-3" />
          <span className="hidden sm:inline">{tab.label}</span>
        </button>
      ))}
    </div>
  );

  // Segment timeline
  const renderTimeline = () => (
    <div className="relative w-full h-7 flex rounded-sm overflow-hidden bg-secondary cursor-pointer">
      {timelineSegments.map((seg, i) => {
        const widthPct = (seg.duration / totalDuration) * 100;
        return (
          <div
            key={seg.id}
            className="relative group"
            style={{ width: `${widthPct}%` }}
            onMouseEnter={() => setHoveredSegment(i)}
            onMouseLeave={() => setHoveredSegment(null)}
          >
            <div
              className={cn(
                "h-full transition-colors duration-200",
                seg.status === "completed" ? "bg-success/40" :
                seg.status === "active" ? "bg-primary/50" :
                "bg-secondary",
                i > 0 && "border-l border-background/50"
              )}
            />
            <AnimatePresence>
              {hoveredSegment === i && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 px-2 py-1 rounded-sm bg-foreground text-background text-[10px] font-medium whitespace-nowrap z-10"
                >
                  {seg.title.substring(0, 10)}{seg.title.length > 10 ? "..." : ""}
                </motion.div>
              )}
            </AnimatePresence>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-[9px] font-medium text-foreground/60">{seg.duration}m</span>
            </div>
          </div>
        );
      })}
    </div>
  );

  // Bottom controls
  const renderControls = () => (
    <div className="flex items-center justify-center gap-1.5 sm:gap-2 p-2 rounded-sm bg-card border border-border max-w-lg mx-auto relative flex-wrap">
      <div className="relative">
        <Button
          variant={handRaised ? "warm" : "outline"}
          size="icon"
          className="h-7 w-7 sm:h-8 sm:w-8"
          onClick={handleHandRaise}
          disabled={false}
        >
          <Hand className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </Button>
        <AnimatePresence>
          {showHandRaiseTip && !isMobile && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.95 }}
              className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 rounded-sm bg-accent text-accent-foreground text-[10px] text-center z-30 shadow-lg"
            >
              <button onClick={() => setShowHandRaiseTip(false)} className="absolute top-1 right-1">
                <X className="h-2.5 w-2.5" />
              </button>
              <Hand className="h-3.5 w-3.5 mx-auto mb-1" />
              <p className="font-semibold">Raise your hand!</p>
              <p className="mt-0.5 opacity-90">Pause the session anytime to ask doubts. Your AI tutor will respond personally.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <Button
        variant={rightPanel === "chat" ? "default" : "outline"}
        size="icon"
        className="h-7 w-7 sm:h-8 sm:w-8"
        disabled={handRaised}
        onClick={() => {
          if (handRaised) return;
          setRightPanel(rightPanel === "chat" ? "outline" : "chat");
          if (isMobile) setMobilePanel("right");
          else setShowRightPanel(true);
        }}
        title={handRaised ? "Chat disabled during doubt mode" : "Chat"}
      >
        <MessageSquare className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
      </Button>
      <Button
        variant={micOn ? "default" : "outline"}
        size="icon"
        className="h-7 w-7 sm:h-8 sm:w-8"
        disabled={handRaised}
        onClick={() => { if (!handRaised) setMicOn(!micOn); }}
        title={handRaised ? "Mic disabled during doubt mode (use the doubt overlay)" : "Toggle mic"}
      >
        {micOn ? <Mic className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <MicOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
      </Button>
      <Button variant="outline" size="icon" className="h-7 w-7 sm:h-8 sm:w-8">
        <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
      </Button>
      <div className="w-px h-5 bg-border" />
      <Button
        variant={isPaused ? "warm" : "outline"}
        size="icon"
        className="h-7 w-7 sm:h-8 sm:w-8"
        onClick={handlePause}
        disabled={pauseMutation.isPending}
      >
        {isPaused ? <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
      </Button>
      <Button variant="outline" size="icon" className="h-7 w-7 sm:h-8 sm:w-8" onClick={() => { handleGenerateMcq(); setRightPanel("mcq"); }}>
        <SkipForward className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
      </Button>
      <div className="w-px h-5 bg-border" />
      <Button variant="destructive" size="sm" className="h-7 text-[11px] px-2" onClick={handleEndSession} disabled={endMutation.isPending}>
        End
      </Button>
    </div>
  );

  // ===== MOBILE LAYOUT =====
  if (isMobile) {
    return (
      <div className="h-screen flex flex-col bg-background overflow-hidden">
        {/* Mobile Top Bar */}
        <motion.header
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="h-10 flex items-center justify-between px-2 border-b border-border bg-background/80 backdrop-blur-sm shrink-0 z-20"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Button variant="ghost" size="sm" onClick={() => navigate("/")} className="h-7 w-7 p-0 shrink-0">
              <X className="h-3.5 w-3.5" />
            </Button>
            <div className="min-w-0">
              <h2 className="text-[12px] font-display font-semibold text-foreground truncate">{sessionTitle}</h2>
              <p className="text-[9px] text-muted-foreground truncate">{sessionSubtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-sm border border-border bg-card">
              <motion.div
                animate={{ scale: [1, 1.3, 1], opacity: [0.6, 1, 0.6] }}
                transition={{ duration: 2, repeat: Infinity }}
                className={cn("h-1.5 w-1.5 rounded-full", attBg)}
              />
              <span className={cn("text-[10px] font-semibold", attColor)}>{attentionLevel}%</span>
            </div>
            <span className="text-[10px] text-muted-foreground font-mono">{formatTime(elapsed)}</span>
          </div>
        </motion.header>

        {/* Mobile Panel Switcher */}
        <div className="flex border-b border-border shrink-0">
          {[
            { id: "left" as const, label: "Transcript", icon: ScrollText },
            { id: "canvas" as const, label: "Canvas", icon: Maximize2 },
            { id: "right" as const, label: "Panel", icon: List },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setMobilePanel(tab.id)}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] font-medium transition-all",
                mobilePanel === tab.id ? "text-primary border-b-2 border-primary" : "text-muted-foreground"
              )}
            >
              <tab.icon className="h-3 w-3" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Mobile Content */}
        <div className="flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            {mobilePanel === "left" && (
              <motion.div key="m-left" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full overflow-auto p-3 space-y-2">
                <div className="flex items-center gap-2 mb-1">
                  <ScrollText className="h-3.5 w-3.5 text-primary" />
                  <span className="text-[11px] font-semibold text-foreground">Live Transcription</span>
                </div>
                {transcriptLines.map((line, i) => (
                  <div key={i} className="text-xs">
                    <span className="text-[10px] text-muted-foreground font-mono mr-1.5">{line.time}</span>
                    <span className="text-foreground/80">{line.text}</span>
                  </div>
                ))}
                {streamingText && (
                  <div className="text-xs">
                    <span className="text-[10px] text-muted-foreground font-mono mr-1.5">{formatTime(elapsed)}</span>
                    <span className="text-foreground/60 italic">{streamingText}</span>
                    <motion.span animate={{ opacity: [0, 1] }} transition={{ duration: 0.6, repeat: Infinity }} className="inline-block w-1 h-3 bg-primary ml-0.5 align-middle" />
                  </div>
                )}
                <div ref={transcriptEndRef} />
              </motion.div>
            )}

            {mobilePanel === "canvas" && (
              <motion.div key="m-canvas" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full flex flex-col">
                <div className="flex-1 flex items-center justify-center p-3">
                  <div className="w-full h-full rounded-sm bg-card border border-border overflow-hidden relative">
                    <WhiteboardCanvas
                      sessionTitle={sessionTitle}
                      isPaused={isPaused}
                      emotion={currentEmotion}
                      segmentTitle={segmentTitle}
                      segmentBlocks={segmentBlocks}
                      activeBlock={blockState.activeBlock}
                      completedBlocks={blockState.completedBlocks}
                      streamingText={streamingText}
                      notes={[...userNotes, ...aiNotes]}
                      onAddNote={handleAddNote}
                      onPauseRequest={handlePause}
                      segmentComplete={segmentComplete}
                      completedSegments={completedSegments}
                      onContinue={handleContinue}
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {mobilePanel === "right" && (
              <motion.div key="m-right" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full flex flex-col">
                {renderRightPanelTabs()}
                <div className="flex-1 overflow-auto">
                  {renderRightPanelContent()}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Mobile Timeline */}
        <div className="px-2 pb-1 shrink-0">
          {renderTimeline()}
        </div>

        {/* Mobile Controls */}
        <div className="px-2 pb-2 shrink-0">
          {renderControls()}
        </div>

        {/* Mobile Hand Raise Tip */}
        <AnimatePresence>
          {showHandRaiseTip && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="fixed bottom-20 left-4 right-4 p-3 rounded-sm bg-accent text-accent-foreground text-[11px] text-center z-30 shadow-lg"
            >
              <button onClick={() => setShowHandRaiseTip(false)} className="absolute top-1.5 right-1.5">
                <X className="h-3 w-3" />
              </button>
              <Hand className="h-4 w-4 mx-auto mb-1" />
              <p className="font-semibold">Raise your hand anytime!</p>
              <p className="mt-0.5 opacity-90">Pause the session to ask doubts. Your AI tutor responds personally.</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Full-screen Doubt Overlay for mobile */}
        {renderDoubtOverlay()}
      </div>
    );
  }

  // ===== DESKTOP LAYOUT =====
  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden relative">
      {/* Top Bar */}
      <motion.header
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="h-10 flex items-center justify-between px-3 border-b border-border bg-background/80 backdrop-blur-sm shrink-0 z-20"
      >
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/")} className="h-7 w-7 p-0">
            <X className="h-3.5 w-3.5" />
          </Button>
          <div>
            <h2 className="text-[13px] font-display font-semibold text-foreground">{sessionTitle}</h2>
            <p className="text-[10px] text-muted-foreground">{sessionSubtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Toggle sidebars */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowLeftPanel(!showLeftPanel)}>
                  <PanelLeftClose className={cn("h-3.5 w-3.5", !showLeftPanel && "opacity-40")} />
                </Button>
              </TooltipTrigger>
              <TooltipContent><p className="text-xs">Toggle Transcription</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Attention Pulse Meter */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-2 px-2.5 py-1 rounded-sm border border-border bg-card">
                  <div className="flex items-center gap-1.5">
                    <motion.div
                      animate={{ scale: [1, 1.3, 1], opacity: [0.6, 1, 0.6] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                      className={cn("h-2 w-2 rounded-full", attBg)}
                    />
                    <span className={cn("text-[11px] font-semibold", attColor)}>{attentionLevel}%</span>
                  </div>
                  <div className="w-16 h-1.5 rounded-full bg-secondary overflow-hidden">
                    <motion.div
                      animate={{ width: `${attentionLevel}%` }}
                      transition={{ duration: 0.5 }}
                      className={cn("h-full rounded-full", attBg)}
                    />
                  </div>
                  <span className="text-[9px] text-muted-foreground">Focus</span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-xs">Your real-time attention level. The AI tutor adjusts pacing when engagement drops.</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <span className="text-[11px] text-muted-foreground font-mono">{formatTime(elapsed)}</span>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowRightPanel(!showRightPanel)}>
                  <PanelRightClose className={cn("h-3.5 w-3.5", !showRightPanel && "opacity-40")} />
                </Button>
              </TooltipTrigger>
              <TooltipContent><p className="text-xs">Toggle Side Panel</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <Button variant="ghost" size="icon" className="h-7 w-7">
            <Settings className="h-3.5 w-3.5" />
          </Button>
        </div>
      </motion.header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Transcription */}
        <AnimatePresence>
          {showLeftPanel && !isExpanded && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 220, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="border-r border-border bg-card flex flex-col shrink-0 overflow-hidden"
            >
              <div className="p-2.5 border-b border-border flex items-center gap-2">
                <ScrollText className="h-3.5 w-3.5 text-primary" />
                <span className="text-[11px] font-semibold text-foreground">Live Transcription</span>
              </div>
              <div className="flex-1 overflow-auto p-2.5 space-y-2">
                {transcriptLines.map((line, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(i * 0.05, 0.3) }}
                    className="text-xs"
                  >
                    <span className="text-[10px] text-muted-foreground font-mono mr-1.5">{line.time}</span>
                    <span className="text-foreground/80">{line.text}</span>
                  </motion.div>
                ))}
                {streamingText && (
                  <div className="text-xs">
                    <span className="text-[10px] text-muted-foreground font-mono mr-1.5">{formatTime(elapsed)}</span>
                    <span className="text-foreground/60 italic">{streamingText}</span>
                    <motion.span animate={{ opacity: [0, 1] }} transition={{ duration: 0.6, repeat: Infinity }} className="inline-block w-1 h-3 bg-primary ml-0.5 align-middle" />
                  </div>
                )}
                <div ref={transcriptEndRef} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Canvas */}
        <div className="flex-1 flex flex-col relative min-w-0">
          <div className="flex-1 flex items-center justify-center p-2 h-[-webkit-fill-available]">
            <motion.div
              layout
              className="w-full h-full rounded-sm bg-card border border-border overflow-hidden relative"
            >
              <WhiteboardCanvas
                sessionTitle={sessionTitle}
                isPaused={isPaused}
                emotion={currentEmotion}
                segmentTitle={segmentTitle}
                segmentBlocks={segmentBlocks}
                activeBlock={blockState.activeBlock}
                completedBlocks={blockState.completedBlocks}
                streamingText={streamingText}
                notes={[...userNotes, ...aiNotes]}
                onAddNote={handleAddNote}
                onPauseRequest={handlePause}
                segmentComplete={segmentComplete}
                completedSegments={completedSegments}
                onContinue={handleContinue}
              />

              <button
                onClick={handleExpand}
                className="absolute top-2 right-2 h-7 w-7 rounded-sm bg-secondary/80 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors z-10"
              >
                {isExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
            </motion.div>
          </div>

          {/* Segment Timeline */}
          <div className="px-2 pb-1">
            {renderTimeline()}
          </div>

          {/* Bottom Controls */}
          <div className="px-2 pb-2">
            {renderControls()}
          </div>
        </div>

        {/* Right Panel */}
        <AnimatePresence>
          {showRightPanel && !isExpanded && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 260, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
              className="border-l border-border bg-card flex flex-col shrink-0 overflow-hidden"
            >
              {renderRightPanelTabs()}
              <div className="flex-1 overflow-auto">
                {renderRightPanelContent()}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Full-screen Doubt Overlay — sits above everything in desktop layout */}
      {renderDoubtOverlay()}
    </div>
  );
}
