import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/AnimationUtils";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  GraduationCap,
  School,
  Briefcase,
  Search,
  Upload,
  Play,
  Pause,
  Clock,
  Smile,
  Zap,
  Brain,
  Coffee,
  Heart,
  Shield,
  Laugh,
  Sun,
  Volume2,
  ArrowRight,
  Check,
  Info,
  Award,
  BookOpen,
  Plus,
  Eye,
  X,
  Star,
  Timer,
  BookMarked,
  Layers,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import {
  useCreateSessionMutation,
  useSessionDetailQuery,
  useStartSessionMutation,
} from "@/lib/api/endpoints/sessions";
import { useBoardsQuery } from "@/lib/api/endpoints/curriculum";
import { ROUTES } from "@/lib/constants";
import type {
  CreateSessionRequest,
  UserProfession,
  SessionMood,
  ModelPersonality,
  StudyLevel,
  SessionType,
  SessionEvaluationSegment,
} from "@/types";

const backgrounds = [
  { id: "school", label: "School Student", icon: School, desc: "Class 6–12, Board exams" },
  { id: "college", label: "College Student", icon: GraduationCap, desc: "Undergraduate & above" },
  { id: "professional", label: "Working Professional", icon: Briefcase, desc: "Upskilling & certifications" },
  { id: "competitive", label: "Competitive Exams", icon: Award, desc: "JEE, NEET, UPSC & more" },
];

const boards = ["CBSE", "ICSE", "State Board (MH)", "State Board (KA)", "State Board (TN)", "IB", "Cambridge"];
const classes = ["6th", "7th", "8th", "9th", "10th", "11th", "12th"];
const subjects = [
  { name: "Physics", icon: "⚡" },
  { name: "Chemistry", icon: "🧪" },
  { name: "Mathematics", icon: "📐" },
  { name: "Biology", icon: "🧬" },
  { name: "English", icon: "📖" },
  { name: "History", icon: "🏛️" },
];

const chapters: Record<string, string[]> = {
  Physics: ["Electromagnetic Induction", "Newton's Laws of Motion", "Thermodynamics", "Optics", "Wave Motion", "Electrostatics", "Current Electricity", "Magnetism"],
  Chemistry: ["Organic Chemistry", "Chemical Bonding", "Periodic Table", "Acids & Bases", "Electrochemistry", "Polymers"],
  Mathematics: ["Quadratic Equations", "Calculus", "Trigonometry", "Probability", "Linear Algebra", "Coordinate Geometry"],
  Biology: ["Cell Division", "Genetics", "Evolution", "Ecology", "Human Physiology", "Plant Biology"],
  English: ["Grammar", "Literature Analysis", "Essay Writing", "Comprehension"],
  History: ["Ancient Civilizations", "World Wars", "Indian Independence", "Renaissance"],
};

const universities = ["Delhi University", "Mumbai University", "Anna University", "JNTU", "Pune University", "Bangalore University", "Calcutta University", "Other"];
const semesters = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];
const professionalBgs = ["Engineering", "Finance", "Marketing", "Data Science", "Design", "Healthcare", "Law", "Management"];

const moods = [
  { id: "focused", label: "Very Focused", emoji: "🎯" },
  { id: "somewhat", label: "Somewhat Focused", emoji: "🤔" },
  { id: "distracted", label: "Distracted", emoji: "😵‍💫" },
  { id: "tired", label: "Tired", emoji: "😴" },
];

const personalities = [
  { id: "friendly", label: "Friendly", desc: "Warm & encouraging", icon: Smile },
  { id: "strict", label: "Strict", desc: "Disciplined approach", icon: Shield },
  { id: "funny", label: "Funny", desc: "Humor-driven", icon: Laugh },
  { id: "motivating", label: "Motivating", desc: "Pushes your best", icon: Heart },
  { id: "calm", label: "Calm", desc: "Zen-like teaching", icon: Sun },
];

const languages = ["English", "Hinglish", "Hindi", "Tamil", "Telugu", "Kannada", "Malayalam", "Bengali"];
const levels = ["Beginner", "Intermediate", "Advanced"];
const depths = [
  { id: "overview", label: "Overview", desc: "Quick concept summary" },
  { id: "intermediate", label: "Intermediate", desc: "Balanced with examples" },
  { id: "indepth", label: "In-Depth", desc: "Comprehensive deep dive" },
];

const voices = [
  { id: "aria", label: "Aria", desc: "Warm & friendly" },
  { id: "marcus", label: "Marcus", desc: "Calm & clear" },
  { id: "priya", label: "Priya", desc: "Energetic & bright" },
  { id: "james", label: "James", desc: "Deep & authoritative" },
];

// ── API MAPPING CONSTANTS ──────────────────────────────────
// These map the UI's local option IDs to the backend API enum values.

const PROFESSION_MAP: Record<string, UserProfession> = {
  school: "student",
  college: "college_student",
  professional: "working_professional",
  competitive: "competitive_exams",
} as const;

const MOOD_MAP: Record<string, SessionMood> = {
  focused: "very_focused",
  somewhat: "focused",
  distracted: "non_attentive",
  tired: "tired",
} as const;

const PERSONALITY_MAP: Record<string, ModelPersonality> = {
  friendly: "very_friendly",
  strict: "strict",
  funny: "funny",
  motivating: "motivational",
  calm: "patient",
} as const;

const LEVEL_MAP: Record<string, StudyLevel> = {
  Beginner: "beginner",
  Intermediate: "intermediate",
  Advanced: "advanced",
} as const;

const DEPTH_MAP: Record<string, SessionType> = {
  overview: "basic_overview",
  intermediate: "intermediate",
  indepth: "in_depth",
} as const;

function InfoTooltip({ text }: { text: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" className="inline-flex items-center justify-center h-4 w-4 rounded-full text-muted-foreground hover:text-foreground transition-colors ml-1.5">
            <Info className="h-3 w-3" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-[220px] text-xs">
          {text}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function Chip({ selected, onClick, children, className }: { selected: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={cn(
        "rounded-sm border px-3 py-1.5 text-[13px] font-medium transition-all duration-200",
        selected ? "border-primary bg-primary/8 text-primary" : "border-border bg-card text-foreground hover:border-primary/30",
        className,
      )}
    >
      {children}
    </motion.button>
  );
}

function CompactCard({ selected, onClick, children, className }: { selected: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={cn(
        "relative rounded-sm border p-3 text-left transition-all duration-200",
        selected ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/25",
        className,
      )}
    >
      {children}
      {selected && (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-2 right-2 h-4 w-4 rounded-full bg-primary flex items-center justify-center">
          <Check className="h-2.5 w-2.5 text-primary-foreground" strokeWidth={3} />
        </motion.div>
      )}
    </motion.button>
  );
}

function SearchSelect({ items, value, onChange, placeholder, label }: {
  items: string[]; value: string | null; onChange: (v: string) => void; placeholder: string; label?: string;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const filtered = items.filter((i) => i.toLowerCase().includes(search.toLowerCase()));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div
        className="flex items-center gap-2 w-full h-8 rounded-sm border border-input bg-secondary/50 px-2.5 cursor-pointer"
        onClick={() => setOpen(!open)}
      >
        <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <input
          type="text"
          value={open ? search : (value || "")}
          onChange={(e) => { setSearch(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="flex-1 bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        {value && !open && <Check className="h-3 w-3 text-primary shrink-0" />}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-sm shadow-lg z-20 max-h-48 overflow-auto"
          >
            {filtered.length === 0 ? (
              <p className="text-xs text-muted-foreground p-3 text-center">No results found</p>
            ) : (
              filtered.map((item) => (
                <button
                  key={item}
                  onClick={() => { onChange(item); setSearch(""); setOpen(false); }}
                  className={cn(
                    "w-full text-left px-3 py-2 text-[13px] transition-colors hover:bg-secondary",
                    value === item ? "text-primary font-medium bg-primary/5" : "text-foreground"
                  )}
                >
                  {item}
                </button>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Section({ visible, title, subtitle, tooltip, delay = 0, children, sectionRef }: {
  visible: boolean; title: string; subtitle?: string; tooltip?: string; delay?: number; children: React.ReactNode; sectionRef?: React.RefObject<HTMLDivElement>;
}) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          ref={sectionRef}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.35, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="space-y-2.5"
        >
          <div className="flex items-center">
            <h3 className="font-display font-semibold text-[13px] text-foreground">{title}</h3>
            {tooltip && <InfoTooltip text={tooltip} />}
          </div>
          {subtitle && <p className="text-xs text-muted-foreground -mt-1.5">{subtitle}</p>}
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function useAutoScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const scrollTo = () => {
    setTimeout(() => {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  };
  return { ref, scrollTo };
}

// ── SESSION PREVIEW MODAL ──────────────────────────────────

const SEGMENT_TYPE_LABELS: Record<string, string> = {
  introduction: "Intro",
  core_teaching: "Core",
  example: "Example",
  qa_check: "Q&A",
  recap: "Recap",
  summary: "Summary",
  deep_dive: "Deep Dive",
  exercise: "Exercise",
  assessment: "Assessment",
};

const SEGMENT_TYPE_COLORS: Record<string, string> = {
  introduction: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  core_teaching: "bg-primary/10 text-primary",
  example: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  qa_check: "bg-purple-500/10 text-purple-500",
  recap: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
  summary: "bg-success/10 text-success",
  deep_dive: "bg-rose-500/10 text-rose-500",
  exercise: "bg-orange-500/10 text-orange-500",
  assessment: "bg-indigo-500/10 text-indigo-500",
};

function SegmentTypeChip({ type }: { type: string }) {
  const label = SEGMENT_TYPE_LABELS[type] ?? type.replace(/_/g, " ");
  const colorClass = SEGMENT_TYPE_COLORS[type] ?? "bg-secondary text-muted-foreground";
  return (
    <span className={cn("inline-flex items-center rounded-sm px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider", colorClass)}>
      {label}
    </span>
  );
}

function DifficultyStars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={cn("h-3 w-3", i < Math.round(rating) ? "text-amber-400 fill-amber-400" : "text-muted-foreground/30")}
        />
      ))}
      <span className="text-[11px] text-muted-foreground ml-1">{rating}/5</span>
    </div>
  );
}

type SessionPreviewModalProps = {
  sessionId: string;
  onClose: () => void;
  onStart: () => void;
  isStarting: boolean;
};

function SessionPreviewModal({ sessionId, onClose, onStart, isStarting }: SessionPreviewModalProps) {
  const { data, isLoading, isError } = useSessionDetailQuery(sessionId);
  const session = data?.data;
  const evaluation = session?.session_evaluation;
  const overview = evaluation?.session_overview;
  const segments = evaluation?.segments ?? [];

  const formatDuration = (seconds: number) => {
    const mins = Math.round(seconds / 60);
    return mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/60 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="relative w-full max-w-2xl max-h-[90vh] bg-card border border-border rounded-sm shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Decorative gradient header bar */}
        <div className="h-1 shrink-0 bg-gradient-to-r from-primary via-purple-500 to-primary" />

        {/* Header */}
        <div className="flex items-start justify-between p-5 pb-4 shrink-0 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-sm bg-primary/10 flex items-center justify-center shrink-0">
              <Sparkles className="h-4.5 w-4.5 text-primary" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-[15px] text-foreground truncate">
                {isLoading ? "Loading session plan..." : (session?.concept_name ?? "Session Plan")}
              </h2>
              {session && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {session.study_level?.replace(/_/g, " ")} · {session.language}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-7 w-7 rounded-sm flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors shrink-0 ml-2"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-auto p-5 space-y-5">
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
                className="h-8 w-8 rounded-full border-2 border-primary/20 border-t-primary"
              />
              <p className="text-xs text-muted-foreground">Loading session plan...</p>
            </div>
          )}

          {isError && (
            <div className="text-center py-8">
              <p className="text-sm text-destructive">Could not load session details. Please try again.</p>
            </div>
          )}

          {session && evaluation && overview && (
            <>
              {/* Overview Card */}
              <div className="rounded-sm border border-border bg-secondary/30 p-4 space-y-3">
                <div className="flex items-center gap-2 mb-1">
                  <BookMarked className="h-3.5 w-3.5 text-primary" />
                  <h3 className="text-[12px] font-semibold text-foreground uppercase tracking-wider">Session Overview</h3>
                </div>
                <p className="text-[13px] text-foreground/80 leading-relaxed">{overview.description}</p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                  <div className="rounded-sm bg-card border border-border p-2.5">
                    <p className="text-[10px] text-muted-foreground mb-1">Difficulty</p>
                    <DifficultyStars rating={overview.difficulty_rating} />
                  </div>
                  <div className="rounded-sm bg-card border border-border p-2.5">
                    <p className="text-[10px] text-muted-foreground mb-1">Duration</p>
                    <div className="flex items-center gap-1">
                      <Timer className="h-3 w-3 text-primary" />
                      <span className="text-[12px] font-semibold text-foreground">
                        {formatDuration(overview.estimated_total_duration_seconds)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-sm bg-card border border-border p-2.5 col-span-2 sm:col-span-1">
                    <p className="text-[10px] text-muted-foreground mb-1">Target</p>
                    <p className="text-[11px] text-foreground truncate">{overview.target_audience}</p>
                  </div>
                </div>

                {overview.prerequisites.length > 0 && (
                  <div>
                    <p className="text-[10px] text-muted-foreground mb-1.5">Prerequisites</p>
                    <div className="flex flex-wrap gap-1">
                      {overview.prerequisites.map((pre) => (
                        <span key={pre} className="text-[11px] rounded-sm border border-border bg-card px-2 py-0.5 text-foreground/70">
                          {pre}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Session Config Pills */}
              {session.config && (
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: "Mood", value: session.config.mood.replace(/_/g, " ") },
                    { label: "Tutor", value: session.config.personality.replace(/_/g, " ") },
                    { label: "Level", value: session.config.study_level.replace(/_/g, " ") },
                    { label: "Language", value: session.config.language },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1.5">
                      <span className="text-[10px] text-muted-foreground">{label}:</span>
                      <span className="text-[11px] font-medium text-foreground capitalize">{value}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Segments List */}
              {segments.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Layers className="h-3.5 w-3.5 text-primary" />
                    <h3 className="text-[12px] font-semibold text-foreground uppercase tracking-wider">
                      Session Segments ({segments.length})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {segments.map((seg: SessionEvaluationSegment, idx: number) => (
                      <motion.div
                        key={seg.segment_order}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className="rounded-sm border border-border bg-card p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="h-5 w-5 rounded-sm bg-primary/10 flex items-center justify-center shrink-0">
                              <span className="text-[10px] font-bold text-primary">{seg.segment_order}</span>
                            </div>
                            <span className="font-display font-semibold text-[13px] text-foreground truncate">{seg.title}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <SegmentTypeChip type={seg.segment_type} />
                            <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                              {formatDuration(seg.duration_seconds)}
                            </span>
                          </div>
                        </div>
                        {seg.key_points.length > 0 && (
                          <div className="flex flex-wrap gap-1 pl-7">
                            {seg.key_points.slice(0, 4).map((kp, ki) => (
                              <span key={ki} className="text-[10px] text-muted-foreground flex items-center gap-1">
                                <span className="h-1 w-1 rounded-full bg-muted-foreground/40 shrink-0" />
                                {kp}
                              </span>
                            ))}
                            {seg.key_points.length > 4 && (
                              <span className="text-[10px] text-muted-foreground">+{seg.key_points.length - 4} more</span>
                            )}
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-border p-4 flex items-center justify-between gap-3 bg-card/50">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isStarting}>
            Back to Setup
          </Button>
          <Button
            variant="premium"
            size="default"
            onClick={onStart}
            disabled={isLoading || isStarting || isError}
            className="gap-2"
          >
            {isStarting ? (
              <>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
                  className="h-3.5 w-3.5 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground"
                />
                Starting...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Start Session
                <ChevronRight className="h-3.5 w-3.5" />
              </>
            )}
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── MAIN PAGE ──────────────────────────────────────────────

export default function CreateSession() {
  const navigate = useNavigate();
  const createSessionMutation = useCreateSessionMutation();
  const startSessionMutation = useStartSessionMutation();
  // Boards are fetched to resolve board_id UUID for school students
  const { data: boardsData } = useBoardsQuery();

  // After creation: holds the newly-created session id; drives loader → preview flow
  const [createdSessionId, setCreatedSessionId] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [background, setBackground] = useState<string | null>(null);
  // School
  const [board, setBoard] = useState<string | null>(null);
  const [classLevel, setClassLevel] = useState<string | null>(null);
  // College
  const [university, setUniversity] = useState<string | null>(null);
  const [semester, setSemester] = useState<string | null>(null);
  // Professional
  const [profBg, setProfBg] = useState<string | null>(null);
  const [profTopic, setProfTopic] = useState("");
  // Shared
  const [subject, setSubject] = useState<string | null>(null);
  const [chapter, setChapter] = useState<string | null>(null);
  const [customTopic, setCustomTopic] = useState("");
  const [useCustomTopic, setUseCustomTopic] = useState(false);
  const [topicSearch, setTopicSearch] = useState("");
  const [description, setDescription] = useState("");
  const [mood, setMood] = useState<string | null>(null);
  const [personality, setPersonality] = useState<string | null>(null);
  const [language, setLanguage] = useState("English");
  const [duration, setDuration] = useState(30);
  const [aiDecideDuration, setAiDecideDuration] = useState(false);
  const [level, setLevel] = useState<string | null>(null);
  const [depth, setDepth] = useState<string | null>(null);
  const [voice, setVoice] = useState<string | null>(null);
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  // Competitive
  const [competitiveTopic, setCompetitiveTopic] = useState("");

  const boardRef = useAutoScroll();
  const classRef = useAutoScroll();
  const subjectRef = useAutoScroll();
  const chapterRef = useAutoScroll();
  const descRef = useAutoScroll();
  const moodRef = useAutoScroll();
  const personalityRef = useAutoScroll();
  const prefsRef = useAutoScroll();
  const levelRef = useAutoScroll();
  const depthRef = useAutoScroll();
  const voiceRef = useAutoScroll();
  const uniRef = useAutoScroll();
  const semRef = useAutoScroll();
  const profBgRef = useAutoScroll();
  const profTopicRef = useAutoScroll();

  const filteredChapters = subject && chapters[subject]
    ? chapters[subject].filter((t) => t.toLowerCase().includes(topicSearch.toLowerCase()))
    : [];

  const selectedTopic = background === "professional"
    ? profTopic
    : useCustomTopic ? customTopic : chapter;

  const hasTopicForFlow = () => {
    if (background === "competitive") return competitiveTopic.length > 0;
    if (background === "professional") return profTopic.length > 0;
    return !!selectedTopic;
  };

  const isReady = hasTopicForFlow() && mood && personality && level && depth;

  const handleStartSession = async () => {
    if (!isReady || !background || !mood || !personality || !level || !depth) return;

    // Resolve the concept name from whichever flow is active
    const conceptName =
      background === "professional"
        ? profTopic
        : background === "competitive"
        ? competitiveTopic
        : useCustomTopic
        ? customTopic
        : chapter || "";

    // For school students, attempt to match the selected board name to a UUID
    // from the curriculum API. Falls back to null if no match found.
    let boardId: string | null = null;
    if (background === "school" && board && boardsData?.data) {
      const matched = boardsData.data.find(
        (b) => b.name.toLowerCase() === board.toLowerCase()
      );
      boardId = matched?.id ?? null;
    }

    // Convert semester ordinal string to integer ("1st" → 1, "2nd" → 2, ...)
    const semesterNum = semester ? parseInt(semester, 10) : null;

    const payload: CreateSessionRequest = {
      user_profession: PROFESSION_MAP[background],
      concept_name: conceptName,
      description: description || undefined,
      mood: MOOD_MAP[mood] ?? "focused",
      model_personality: PERSONALITY_MAP[personality] ?? "very_friendly",
      language: language.toLowerCase(),
      duration_type: aiDecideDuration ? "ai_determined" : "user_defined",
      duration_minutes: aiDecideDuration ? undefined : duration,
      // Voice IDs in the UI are static labels, not real backend UUIDs.
      // voice_id is null until the voice picker is wired to GET /voices.
      voice_id: null,
      session_mode: "single_session",
      study_level: LEVEL_MAP[level] ?? "intermediate",
      entire_session_type: DEPTH_MAP[depth] ?? "intermediate",
      board_id: boardId,
      class_name: background === "school" ? classLevel : null,
      university: background === "college" ? university : null,
      // The college flow uses the subject picker as the course field
      course: background === "college" ? subject : null,
      semester: background === "college" ? semesterNum : null,
      professional_background: background === "professional" ? profBg : null,
    };

    try {
      const result = await createSessionMutation.mutateAsync(payload);
      const sessionId = result.data.id;
      // Session created — show preview modal, do NOT navigate yet.
      // The active session page is responsible for calling POST /sessions/{id}/start.
      setCreatedSessionId(sessionId);
      setShowPreviewModal(true);
    } catch {
      toast.error("Failed to create session. Please try again.");
    }
  };

  const handlePlayVoice = (voiceId: string) => {
    if (playingVoice === voiceId) {
      setPlayingVoice(null);
    } else {
      setPlayingVoice(voiceId);
      setVoice(voiceId);
      setTimeout(() => setPlayingVoice(null), 2000);
    }
  };

  const resetSelections = () => {
    setBoard(null); setClassLevel(null); setUniversity(null); setSemester(null);
    setProfBg(null); setSubject(null); setChapter(null); setCustomTopic("");
    setUseCustomTopic(false); setCompetitiveTopic(""); setProfTopic("");
  };

  // Determine which sections appear
  const showBoard = background === "school";
  const showClass = background === "school" && !!board;
  const showUniversity = background === "college";
  const showSemester = background === "college" && !!university;
  // Professional: background -> topic -> description (no subject/chapter)
  const showProfBg = background === "professional";
  const showProfTopic = background === "professional" && !!profBg;
  // School & College need subject then chapter
  const showSubject = (background === "school" && !!classLevel) || (background === "college" && !!semester);
  const showChapter = showSubject && !!subject;
  const showCompetitiveTopic = background === "competitive";
  const showDescription = hasTopicForFlow();
  const showMood = showDescription;
  const showPersonality = !!mood;
  const showPrefs = !!personality;
  const showLevel = !!personality;
  const showDepth = !!level;
  const showVoice = !!depth;

  return (
    <AppLayout>
      <div className="p-4 sm:p-5 lg:p-8 mx-auto space-y-6 pb-20">
        <FadeIn>
          <div>
            <h1 className="text-lg font-display font-bold text-foreground">Create Study Session</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Let's set up your personalized learning experience</p>
          </div>
        </FadeIn>

        {/* Background */}
        <FadeIn delay={0.1}>
          <div className="space-y-2.5">
            <div className="flex items-center">
              <h3 className="font-display font-semibold text-[13px] text-foreground">I am a...</h3>
              <InfoTooltip text="Your background helps the AI tutor adapt the teaching style, complexity, and examples to suit your level." />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {backgrounds.map((bg) => (
                <CompactCard
                  key={bg.id}
                  selected={background === bg.id}
                  onClick={() => { setBackground(bg.id); resetSelections(); boardRef.scrollTo(); }}
                >
                  <bg.icon className="h-4 w-4 text-primary mb-1.5" />
                  <div className="font-display font-semibold text-xs text-foreground">{bg.label}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{bg.desc}</div>
                </CompactCard>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* SCHOOL FLOW: Board (searchable) -> Class */}
        <Section visible={showBoard} title="Select your Board" tooltip="Your board determines the syllabus structure and question patterns the AI tutor will follow." sectionRef={boardRef.ref}>
          <SearchSelect items={boards} value={board} onChange={(v) => { setBoard(v); setClassLevel(null); setSubject(null); setChapter(null); classRef.scrollTo(); }} placeholder="Search boards..." />
        </Section>

        <Section visible={showClass} title="Select your Class" tooltip="Choosing your class ensures content matches your curriculum level." sectionRef={classRef.ref} delay={0.05}>
          <div className="flex flex-wrap gap-1.5">
            {classes.map((c) => (
              <Chip key={c} selected={classLevel === c} onClick={() => { setClassLevel(c); setSubject(null); setChapter(null); subjectRef.scrollTo(); }}>
                {c}
              </Chip>
            ))}
          </div>
        </Section>

        {/* COLLEGE FLOW: University (searchable) -> Semester */}
        <Section visible={showUniversity} title="Select your University" tooltip="University selection helps match exam patterns and recommended materials for your institution." sectionRef={uniRef.ref}>
          <SearchSelect items={universities} value={university} onChange={(v) => { setUniversity(v); setSemester(null); setSubject(null); setChapter(null); semRef.scrollTo(); }} placeholder="Search universities..." />
        </Section>

        <Section visible={showSemester} title="Select your Semester" tooltip="Semester selection determines which subjects and syllabus units are available." sectionRef={semRef.ref} delay={0.05}>
          <div className="flex flex-wrap gap-1.5">
            {semesters.map((s) => (
              <Chip key={s} selected={semester === s} onClick={() => { setSemester(s); setSubject(null); setChapter(null); subjectRef.scrollTo(); }}>
                {s}
              </Chip>
            ))}
          </div>
        </Section>

        {/* PROFESSIONAL FLOW: Background (searchable) -> Topic Input -> Description */}
        <Section visible={showProfBg} title="Select your Background" tooltip="Your professional domain helps the AI tutor use relevant real-world examples and industry context." sectionRef={profBgRef.ref}>
          <SearchSelect items={professionalBgs} value={profBg} onChange={(v) => { setProfBg(v); profTopicRef.scrollTo(); }} placeholder="Search backgrounds..." />
        </Section>

        <Section visible={showProfTopic} title="What topic do you want to learn?" tooltip="Enter the specific topic or skill you want the AI tutor to teach you." sectionRef={profTopicRef.ref} delay={0.05}>
          <input
            type="text"
            placeholder="e.g. Advanced React Patterns, Financial Modeling..."
            value={profTopic}
            onChange={(e) => { setProfTopic(e.target.value); if (e.target.value.length > 2) descRef.scrollTo(); }}
            className="w-full h-8 rounded-sm border border-input bg-secondary/50 px-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
          />
        </Section>

        {/* SHARED: Subject (School & College only) */}
        <Section visible={showSubject} title="Pick a Subject" tooltip="The subject determines what content library and teaching approach the AI will use." sectionRef={subjectRef.ref} delay={0.05}>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {subjects.map((s) => (
              <CompactCard
                key={s.name}
                selected={subject === s.name}
                onClick={() => { setSubject(s.name); setChapter(null); setUseCustomTopic(false); chapterRef.scrollTo(); }}
                className="text-center"
              >
                <div className="text-lg mb-0.5">{s.icon}</div>
                <div className="font-medium text-xs text-foreground">{s.name}</div>
              </CompactCard>
            ))}
          </div>
        </Section>

        {/* SHARED: Chapter / Custom Topic (School & College only) */}
        <Section visible={showChapter} title="Choose a Chapter" tooltip="Select a chapter from the syllabus, or add your own custom topic if it's not listed." sectionRef={chapterRef.ref} delay={0.05}>
          <div className="space-y-2">
            <div className="relative mb-1.5">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search chapters..."
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                className="w-full h-8 rounded-sm border border-input bg-secondary/50 pl-8 pr-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
              />
            </div>
            {!useCustomTopic && (
              <div className="space-y-0.5 max-h-40 overflow-auto">
                {filteredChapters.map((t) => (
                  <motion.button
                    key={t}
                    whileHover={{ x: 2 }}
                    onClick={() => { setChapter(t); descRef.scrollTo(); }}
                    className={cn(
                      "w-full text-left rounded-sm px-3 py-2 text-[13px] transition-all duration-200",
                      chapter === t ? "bg-primary/8 text-primary font-medium" : "text-foreground hover:bg-secondary"
                    )}
                  >
                    {t}
                  </motion.button>
                ))}
              </div>
            )}
            <div className="border-t border-border pt-2">
              <button
                onClick={() => { setUseCustomTopic(!useCustomTopic); setChapter(null); }}
                className={cn(
                  "flex items-center gap-2 text-xs font-medium transition-colors",
                  useCustomTopic ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Plus className="h-3 w-3" />
                {useCustomTopic ? "Back to chapters" : "Add Custom Topic / Chapter"}
              </button>
              {useCustomTopic && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-2">
                  <input
                    type="text"
                    placeholder="Type your custom topic name..."
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value)}
                    className="w-full h-8 rounded-sm border border-input bg-secondary/50 px-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
                  />
                </motion.div>
              )}
            </div>
          </div>
        </Section>

        {/* COMPETITIVE: Topic Input */}
        <Section visible={showCompetitiveTopic} title="What topic or concept?" tooltip="Enter any topic, concept, or question you want to study. The AI tutor will adapt to teach it comprehensively." sectionRef={chapterRef.ref}>
          <input
            type="text"
            placeholder="e.g. Organic Chemistry for JEE, Indian Polity for UPSC..."
            value={competitiveTopic}
            onChange={(e) => { setCompetitiveTopic(e.target.value); if (e.target.value.length > 2) descRef.scrollTo(); }}
            className="w-full h-8 rounded-sm border border-input bg-secondary/50 px-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
          />
        </Section>

        {/* Description */}
        <Section visible={showDescription} title="What do you want to focus on?" subtitle="Optional — describe specific areas" tooltip="Tell the AI what specific parts you find difficult or want extra focus on. This makes the session more targeted." sectionRef={descRef.ref} delay={0.05}>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. I struggle with understanding Lenz's law..."
            rows={2}
            className="w-full rounded-sm border border-input bg-card p-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 resize-none transition-all"
          />
        </Section>

        {/* Mood */}
        <Section visible={showMood} title="How are you feeling?" tooltip="Your current mood helps the AI tutor adjust pacing — slower and more patient if you're tired, faster if you're focused." sectionRef={moodRef.ref} delay={0.08}>
          <div className="flex flex-wrap gap-1.5">
            {moods.map((m) => (
              <Chip key={m.id} selected={mood === m.id} onClick={() => { setMood(m.id); personalityRef.scrollTo(); }}>
                <span className="mr-1">{m.emoji}</span> {m.label}
              </Chip>
            ))}
          </div>
        </Section>

        {/* Personality */}
        <Section visible={showPersonality} title="Choose your tutor" subtitle="Pick a teaching style that works for you" tooltip="The tutor personality defines how the AI communicates — from warm encouragement to strict discipline." sectionRef={personalityRef.ref} delay={0.05}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {personalities.map((p) => (
              <CompactCard key={p.id} selected={personality === p.id} onClick={() => { setPersonality(p.id); prefsRef.scrollTo(); }} className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-sm bg-primary/10 flex items-center justify-center text-primary shrink-0">
                  <p.icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-xs text-foreground">{p.label}</div>
                  <div className="text-[11px] text-muted-foreground truncate">{p.desc}</div>
                </div>
              </CompactCard>
            ))}
          </div>
        </Section>

        {/* Language & Duration */}
        <Section visible={showPrefs} title="Session preferences" tooltip="Language sets the teaching language. Duration controls how long the AI teaches — or let it decide based on topic complexity." sectionRef={prefsRef.ref} delay={0.05}>
          <div className="space-y-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1.5">Language</p>
              <div className="flex flex-wrap gap-1.5">
                {languages.map((l) => (
                  <Chip key={l} selected={language === l} onClick={() => setLanguage(l)}>{l}</Chip>
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs text-muted-foreground">Duration</p>
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <input type="checkbox" checked={aiDecideDuration} onChange={(e) => setAiDecideDuration(e.target.checked)} className="rounded-sm border-input accent-primary h-3 w-3" />
                  Let AI decide
                </label>
              </div>
              {!aiDecideDuration && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-1">
                  <input type="range" min={10} max={120} step={5} value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="w-full accent-primary h-1" />
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>10 min</span>
                    <span className="font-medium text-foreground text-xs">{duration} min</span>
                    <span>120 min</span>
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </Section>

        {/* Level */}
        <Section visible={showLevel} title="Study Level" tooltip="Study level tells the AI how much you already know — beginner gets more basics, advanced skips to deeper concepts." sectionRef={levelRef.ref} delay={0.08}>
          <div className="flex gap-1.5">
            {levels.map((l) => (
              <Chip key={l} selected={level === l} onClick={() => { setLevel(l); depthRef.scrollTo(); }} className="flex-1 text-center">{l}</Chip>
            ))}
          </div>
        </Section>

        {/* Depth */}
        <Section visible={showDepth} title="Session Depth" tooltip="Depth controls how detailed the session is — overview for quick revision, in-depth for thorough understanding." sectionRef={depthRef.ref} delay={0.05}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {depths.map((d) => (
              <CompactCard key={d.id} selected={depth === d.id} onClick={() => { setDepth(d.id); voiceRef.scrollTo(); }}>
                <div className="font-semibold text-xs text-foreground">{d.label}</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">{d.desc}</div>
              </CompactCard>
            ))}
          </div>
        </Section>

        {/* Voice */}
        <Section visible={showVoice} title="Voice Selection" tooltip="Choose the voice your AI tutor speaks in. Click play to hear a preview — clicking play also selects that voice." sectionRef={voiceRef.ref} delay={0.05}>
          <div className="grid grid-cols-2 gap-1.5">
            {voices.map((v) => (
              <CompactCard
                key={v.id}
                selected={voice === v.id}
                onClick={() => setVoice(v.id)}
                className="flex items-center gap-2.5"
              >
                <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                  <Volume2 className="h-3 w-3" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-xs text-foreground">{v.label}</div>
                  <div className="text-[11px] text-muted-foreground">{v.desc}</div>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); handlePlayVoice(v.id); }}
                  className={cn(
                    "h-6 w-6 rounded-full flex items-center justify-center transition-all shrink-0",
                    playingVoice === v.id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-primary"
                  )}
                >
                  {playingVoice === v.id ? <Pause className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                </button>
              </CompactCard>
            ))}
          </div>
        </Section>

        {/* Upload */}
        <Section visible={showVoice} title="Upload Study Material" subtitle="Optional — drop your notes or question banks" tooltip="Upload your own notes, PDFs, or question banks. The AI tutor will reference these during your session." delay={0.08}>
          <div className="rounded-sm border border-dashed border-border bg-secondary/30 p-5 text-center hover:border-primary/30 transition-colors duration-200 cursor-pointer">
            <Upload className="h-5 w-5 text-muted-foreground mx-auto mb-1" />
            <p className="text-xs text-muted-foreground">PDF, DOCX, PNG, JPG up to 20MB</p>
          </div>
        </Section>

        {/* Start / Loader / Preview */}
        <AnimatePresence mode="wait">
          {/* Loader — while API is in-flight */}
          {createSessionMutation.isPending && (
            <motion.div
              key="loader"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
              className="pt-2"
            >
              <div className="rounded-sm border border-primary/20 bg-primary/5 p-5">
                <div className="flex items-center gap-4">
                  {/* Spinner */}
                  <div className="shrink-0 relative h-10 w-10">
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
                      className="h-10 w-10 rounded-full border-2 border-primary/20 border-t-primary"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Sparkles className="h-4 w-4 text-primary" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-display font-semibold text-foreground">Creating your session...</p>
                    <motion.p
                      animate={{ opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 2, repeat: Infinity }}
                      className="text-xs text-muted-foreground mt-0.5"
                    >
                      AI is analysing your topic and building a personalised session plan
                    </motion.p>
                  </div>
                </div>
                {/* Animated progress bar */}
                <div className="mt-4 h-1 rounded-full bg-primary/10 overflow-hidden">
                  <motion.div
                    initial={{ x: "-100%" }}
                    animate={{ x: "100%" }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                    className="h-full w-1/3 rounded-full bg-primary"
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["Evaluating topic depth", "Designing segments", "Structuring content"].map((step, i) => (
                    <motion.span
                      key={step}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.4 }}
                      className="text-[11px] text-muted-foreground flex items-center gap-1"
                    >
                      <motion.div
                        animate={{ scale: [1, 1.4, 1], opacity: [0.4, 1, 0.4] }}
                        transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.5 }}
                        className="h-1 w-1 rounded-full bg-primary"
                      />
                      {step}
                    </motion.span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* Preview button — shown after successful creation */}
          {!createSessionMutation.isPending && createdSessionId && (
            <motion.div
              key="preview"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="pt-2 space-y-2"
            >
              <div className="rounded-sm border border-success/30 bg-success/5 px-4 py-2.5 flex items-center gap-2.5">
                <div className="h-5 w-5 rounded-full bg-success/20 flex items-center justify-center shrink-0">
                  <Check className="h-3 w-3 text-success" strokeWidth={3} />
                </div>
                <p className="text-[13px] font-medium text-foreground">Session plan ready!</p>
              </div>
              <Button
                variant="premium"
                size="lg"
                className="w-full"
                onClick={() => setShowPreviewModal(true)}
              >
                <Eye className="h-4 w-4" />
                Preview Session
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </motion.div>
          )}

          {/* Default start button — before creation */}
          {!createSessionMutation.isPending && !createdSessionId && isReady && (
            <motion.div
              key="start"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="pt-2"
            >
              <Button
                variant="premium"
                size="lg"
                className="w-full"
                onClick={handleStartSession}
                disabled={createSessionMutation.isPending}
              >
                <Sparkles className="h-4 w-4" />
                Start Session
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Session Preview Modal */}
        <AnimatePresence>
          {showPreviewModal && createdSessionId && (
            <SessionPreviewModal
              sessionId={createdSessionId}
              onClose={() => setShowPreviewModal(false)}
              onStart={async () => {
                try {
                  await startSessionMutation.mutateAsync(createdSessionId);
                } catch {
                  // If start fails (e.g. already started) navigate anyway
                }
                navigate(`${ROUTES.ACTIVE_SESSION}?session_id=${createdSessionId}`);
              }}
              isStarting={startSessionMutation.isPending}
            />
          )}
        </AnimatePresence>
      </div>
    </AppLayout>
  );
}
