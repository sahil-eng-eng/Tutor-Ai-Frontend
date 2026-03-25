import { AppLayout } from "@/components/AppLayout";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { StaggerContainer, StaggerItem, FadeIn } from "@/components/AnimationUtils";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import {
  Sparkles,
  Clock,
  Flame,
  Target,
  BookOpen,
  ArrowRight,
  Play,
  TrendingUp,
  Calendar,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useSessionsListQuery } from "@/lib/api/endpoints/sessions";
import { useUserStatsQuery } from "@/lib/api/endpoints/auth";
import { ROUTES } from "@/lib/constants";
import { useMemo } from "react";

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const streakData = [true, true, true, false, true, true, true];

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: sessionsData } = useSessionsListQuery();
  const { data: statsData } = useUserStatsQuery();

  const recentSessions = useMemo(() => {
    if (!sessionsData?.data?.sessions) return [];
    return sessionsData.data.sessions.slice(0, 4).map((s) => ({
      id: s.id,
      title: s.concept_name,
      subject: s.subject_name || "General",
      date: new Date(s.created_at).toLocaleDateString(),
      progress: s.status === "completed" ? 100 : s.status === "in_progress" ? 50 : 0,
      duration: "—",
    }));
  }, [sessionsData]);

  const firstName = user?.full_name?.split(" ")[0] || "Learner";

  // Stats wired to real /users/me/stats endpoint
  const stats = [
    { label: "Hours Studied", value: statsData?.data?.hours_studied ?? 0, suffix: "h", icon: Clock, color: "text-primary" },
    { label: "Day Streak", value: statsData?.data?.day_streak ?? 0, suffix: "", icon: Flame, color: "text-accent" },
    { label: "Sessions Done", value: sessionsData?.data?.total ?? 0, suffix: "", icon: Target, color: "text-success" },
    { label: "Topics Mastered", value: statsData?.data?.topics_mastered ?? 0, suffix: "", icon: BookOpen, color: "text-info" },
  ];

  return (
    <AppLayout>
      <div className="p-5 lg:p-6 max-w-5xl mx-auto space-y-6">
        {/* Welcome */}
        <FadeIn>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-lg font-display font-bold text-foreground">
                Welcome back, {firstName} 👋
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Ready to continue learning?
              </p>
            </div>
            <Button variant="premium" size="default" onClick={() => navigate(ROUTES.CREATE_SESSION)}>
              <Sparkles className="h-3.5 w-3.5" />
              New Session
            </Button>
          </div>
        </FadeIn>

        {/* Stats */}
        <StaggerContainer className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {stats.map((stat) => (
            <StaggerItem key={stat.label}>
              <motion.div
                whileHover={{ y: -1 }}
                className="rounded-sm border border-border bg-card p-4 transition-all duration-200"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={`h-7 w-7 rounded-sm bg-secondary flex items-center justify-center ${stat.color}`}>
                    <stat.icon className="h-3.5 w-3.5" />
                  </div>
                </div>
                <div className="font-display text-xl font-bold text-foreground">
                  <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">{stat.label}</p>
              </motion.div>
            </StaggerItem>
          ))}
        </StaggerContainer>

        <div className="grid lg:grid-cols-3 gap-5">
          {/* Recent Sessions */}
          <div className="lg:col-span-2 space-y-3">
            <FadeIn delay={0.2}>
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-sm text-foreground">Recent Sessions</h2>
                <button className="text-[11px] text-primary hover:underline font-medium">View All</button>
              </div>
            </FadeIn>
            <StaggerContainer className="space-y-2" delay={0.3}>
              {recentSessions.map((session) => (
                <StaggerItem key={session.id}>
                  <motion.div
                    whileHover={{ x: 2 }}
                    className="flex items-center gap-3 rounded-sm border border-border bg-card p-3 cursor-pointer transition-all duration-200 hover:border-primary/20"
                  >
                    <div className="h-8 w-8 rounded-sm bg-primary/10 flex items-center justify-center text-primary shrink-0">
                      <Play className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[13px] font-medium text-foreground truncate">{session.title}</h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {session.subject} · {session.duration} · {session.date}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="w-16 h-1 rounded-full bg-secondary overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${session.progress}%` }}
                          transition={{ duration: 1, delay: 0.5, ease: "easeOut" }}
                          className="h-full rounded-full bg-primary"
                        />
                      </div>
                      <span className="text-[11px] text-muted-foreground w-7 text-right">{session.progress}%</span>
                    </div>
                  </motion.div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>

          {/* Right Column */}
          <div className="space-y-4">
            {/* Streak */}
            <FadeIn delay={0.3}>
              <div className="rounded-sm border border-border bg-card p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Flame className="h-3.5 w-3.5 text-accent" />
                  <h3 className="font-display font-semibold text-xs text-foreground">Study Streak</h3>
                </div>
                <div className="flex items-center justify-between gap-1">
                  {weekDays.map((day, i) => (
                    <div key={day} className="flex flex-col items-center gap-1">
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: 0.4 + i * 0.04, type: "spring", stiffness: 300 }}
                        className={`h-7 w-7 rounded-sm flex items-center justify-center text-[11px] font-medium transition-colors ${
                          streakData[i]
                            ? "bg-accent/15 text-accent"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {streakData[i] ? "🔥" : "—"}
                      </motion.div>
                      <span className="text-[9px] text-muted-foreground">{day}</span>
                    </div>
                  ))}
                </div>
              </div>
            </FadeIn>

            {/* Quick Actions */}
            <FadeIn delay={0.4}>
              <div className="rounded-sm border border-border bg-card p-4">
                <h3 className="font-display font-semibold text-xs text-foreground mb-2">Quick Actions</h3>
                <div className="space-y-1">
                  <button
                    onClick={() => navigate(ROUTES.CREATE_SESSION)}
                    className="w-full flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-[13px] text-foreground bg-secondary/50 hover:bg-secondary transition-colors duration-200"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <span>Start a new session</span>
                    <ArrowRight className="h-3 w-3 ml-auto text-muted-foreground" />
                  </button>
                  <button className="w-full flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-[13px] text-foreground bg-secondary/50 hover:bg-secondary transition-colors duration-200">
                    <TrendingUp className="h-3.5 w-3.5 text-success" />
                    <span>View progress report</span>
                    <ArrowRight className="h-3 w-3 ml-auto text-muted-foreground" />
                  </button>
                  <button className="w-full flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-[13px] text-foreground bg-secondary/50 hover:bg-secondary transition-colors duration-200">
                    <Calendar className="h-3.5 w-3.5 text-info" />
                    <span>Schedule study time</span>
                    <ArrowRight className="h-3 w-3 ml-auto text-muted-foreground" />
                  </button>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
