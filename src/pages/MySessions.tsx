import { AppLayout } from "@/components/AppLayout";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/AnimationUtils";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { useState } from "react";
import {
  Search,
  Play,
  CheckCircle2,
  ListMusic,
  BookOpen,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { useSessionsListQuery } from "@/lib/api/endpoints/sessions";
import { ROUTES } from "@/lib/constants";
import type { SessionListItem } from "@/types";

// Static playlists — no backend list endpoint exists yet
const STATIC_PLAYLISTS = [
  { id: "p1", title: "Physics Complete", sessions: 12, completed: 8 },
  { id: "p2", title: "Math Fundamentals", sessions: 8, completed: 5 },
];

const ALL_SUBJECTS = ["All", "Physics", "Chemistry", "Mathematics", "Biology"] as const;

function formatDate(dateStr: string): string {
  const diffDays = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  const weeks = Math.floor(diffDays / 7);
  return `${weeks} week${weeks > 1 ? "s" : ""} ago`;
}

function formatDepth(level: string): string {
  return level.charAt(0).toUpperCase() + level.slice(1);
}

export default function MySessions() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSubject, setFilterSubject] = useState("All");

  const { data, isLoading } = useSessionsListQuery(1, 100);
  const sessions = data?.data?.sessions ?? [];

  const activeSessions = sessions.filter(
    (s) => s.status === "in_progress" || s.status === "paused"
  );
  const completedSessions = sessions.filter((s) => s.status === "completed");

  const filterFn = (session: SessionListItem) => {
    const matchesSearch = session.concept_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject =
      filterSubject === "All" ||
      (session.subject_name?.toLowerCase() === filterSubject.toLowerCase());
    return matchesSearch && matchesSubject;
  };

  const filteredActive = activeSessions.filter(filterFn);
  const filteredCompleted = completedSessions.filter(filterFn);

  return (
    <AppLayout>
      <div className="p-5 lg:p-6 max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <FadeIn>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-lg font-display font-bold text-foreground">My Sessions</h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                {activeSessions.length} active · {completedSessions.length} completed · {STATIC_PLAYLISTS.length} playlists
              </p>
            </div>
            <Button variant="premium" size="default" onClick={() => navigate("/create-session")}>
              New Session
            </Button>
          </div>
        </FadeIn>

        {/* Search & Filters */}
        <FadeIn delay={0.1}>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search sessions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-8 rounded-sm border border-input bg-secondary/50 pl-8 pr-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
              />
            </div>
            <div className="flex gap-1">
              {ALL_SUBJECTS.map((s) => (
                <button
                  key={s}
                  onClick={() => setFilterSubject(s)}
                  className={cn(
                    "rounded-sm px-2.5 py-1.5 text-[11px] font-medium border transition-all",
                    filterSubject === s
                      ? "border-primary bg-primary/8 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* Loading state */}
        {isLoading && (
          <FadeIn delay={0.15}>
            <div className="space-y-1.5">
              {[1, 2].map((i) => (
                <div key={i} className="h-14 rounded-sm border border-border bg-card animate-pulse" />
              ))}
            </div>
          </FadeIn>
        )}

        {/* Active Sessions */}
        {!isLoading && filteredActive.length > 0 && (
          <div className="space-y-2">
            <FadeIn delay={0.15}>
              <div className="flex items-center gap-2">
                <Play className="h-3 w-3 text-primary" />
                <h2 className="font-display font-semibold text-xs text-foreground uppercase tracking-wide">Active</h2>
              </div>
            </FadeIn>
            <StaggerContainer className="space-y-1.5" delay={0.2}>
              {filteredActive.map((session) => (
                <StaggerItem key={session.id}>
                  <motion.div
                    whileHover={{ x: 2 }}
                    onClick={() => navigate(`${ROUTES.ACTIVE_SESSION}?session_id=${session.id}`)}
                    className="flex items-center gap-3 rounded-sm border border-primary/20 bg-primary/3 p-3 cursor-pointer transition-all hover:border-primary/40"
                  >
                    <div className="h-8 w-8 rounded-sm bg-primary/15 flex items-center justify-center text-primary shrink-0">
                      <Play className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[13px] font-medium text-foreground truncate">{session.concept_name}</h3>
                      <p className="text-[11px] text-muted-foreground">{formatDepth(session.study_level)} · {formatDate(session.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="w-14 h-1 rounded-full bg-secondary overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${session.completion_percentage}%` }} />
                      </div>
                      <ArrowRight className="h-3 w-3 text-primary" />
                    </div>
                  </motion.div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>
        )}

        {/* Completed Sessions */}
        {!isLoading && filteredCompleted.length > 0 && (
          <div className="space-y-2">
            <FadeIn delay={0.2}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3 w-3 text-success" />
                <h2 className="font-display font-semibold text-xs text-foreground uppercase tracking-wide">Completed</h2>
              </div>
            </FadeIn>
            <StaggerContainer className="space-y-1.5" delay={0.25}>
              {filteredCompleted.map((session) => (
                <StaggerItem key={session.id}>
                  <motion.div
                    whileHover={{ x: 2 }}
                    className="flex items-center gap-3 rounded-sm border border-border bg-card p-3 cursor-pointer transition-all hover:border-primary/20"
                  >
                    <div className="h-8 w-8 rounded-sm bg-success/10 flex items-center justify-center text-success shrink-0">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[13px] font-medium text-foreground truncate">{session.concept_name}</h3>
                      <p className="text-[11px] text-muted-foreground">{formatDepth(session.study_level)} · {formatDate(session.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-[11px] font-medium text-foreground">{session.completion_percentage}%</div>
                    </div>
                  </motion.div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && filteredActive.length === 0 && filteredCompleted.length === 0 && (
          <FadeIn delay={0.15}>
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <BookOpen className="h-8 w-8 text-muted-foreground mb-3" />
              <p className="text-sm font-medium text-foreground">No sessions found</p>
              <p className="text-xs text-muted-foreground mt-1">Start a new session to see it here</p>
            </div>
          </FadeIn>
        )}

        {/* Playlists */}
        <div className="space-y-2">
          <FadeIn delay={0.3}>
            <div className="flex items-center gap-2">
              <ListMusic className="h-3 w-3 text-accent" />
              <h2 className="font-display font-semibold text-xs text-foreground uppercase tracking-wide">Playlists</h2>
            </div>
          </FadeIn>
          <StaggerContainer className="grid sm:grid-cols-2 gap-2" delay={0.35}>
            {STATIC_PLAYLISTS.map((pl) => (
              <StaggerItem key={pl.id}>
                <motion.div
                  whileHover={{ y: -1 }}
                  className="rounded-sm border border-border bg-card p-3 cursor-pointer transition-all hover:border-primary/20"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <ListMusic className="h-3.5 w-3.5 text-accent" />
                    <h3 className="text-[13px] font-medium text-foreground">{pl.title}</h3>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{pl.completed}/{pl.sessions} sessions</p>
                  <div className="w-full h-1 rounded-full bg-secondary mt-2 overflow-hidden">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${(pl.completed / pl.sessions) * 100}%` }} />
                  </div>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </div>
    </AppLayout>
  );
}