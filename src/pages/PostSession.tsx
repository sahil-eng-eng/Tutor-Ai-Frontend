import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/AnimationUtils";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  Trophy,
  Download,
  ArrowRight,
  Clock,
  Target,
  BookOpen,
  Star,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const topicsCovered = [
  "Faraday's Law of Electromagnetic Induction",
  "Lenz's Law and Direction of Induced EMF",
  "Motional EMF and Applications",
  "Self and Mutual Inductance",
];

const engagementData = [65, 72, 80, 88, 92, 85, 78, 90, 95, 88, 82, 91, 87, 93, 90];

function Confetti() {
  const colors = ["hsl(168, 72%, 36%)", "hsl(32, 85%, 52%)", "hsl(152, 60%, 42%)", "hsl(202, 78%, 46%)"];
  const pieces = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    delay: Math.random() * 0.5,
    color: colors[Math.floor(Math.random() * colors.length)],
    size: 3 + Math.random() * 5,
    rotation: Math.random() * 360,
  }));

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {pieces.map((p) => (
        <motion.div
          key={p.id}
          initial={{ y: -20, x: `${p.x}vw`, opacity: 1, rotate: 0 }}
          animate={{ y: "100vh", opacity: 0, rotate: p.rotation + 720 }}
          transition={{ duration: 2 + Math.random(), delay: p.delay, ease: "easeIn" }}
          style={{
            position: "absolute",
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            borderRadius: Math.random() > 0.5 ? "50%" : "1px",
          }}
        />
      ))}
    </div>
  );
}

export default function PostSession() {
  const navigate = useNavigate();
  const [showConfetti, setShowConfetti] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AppLayout>
      {showConfetti && <Confetti />}
      <div className="p-5 lg:p-6 max-w-2xl mx-auto space-y-6 pb-16">
        {/* Header */}
        <FadeIn>
          <div className="text-center space-y-2">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 200, delay: 0.2 }}
              className="inline-flex items-center justify-center h-12 w-12 rounded-sm bg-accent/15 text-accent mx-auto"
            >
              <Trophy className="h-6 w-6" />
            </motion.div>
            <h1 className="text-lg font-display font-bold text-foreground">Session Complete! 🎉</h1>
            <p className="text-xs text-muted-foreground">Great job, Alex! You've made excellent progress today.</p>
          </div>
        </FadeIn>

        {/* Stats */}
        <StaggerContainer className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { label: "Duration", value: 35, suffix: " min", icon: Clock },
            { label: "Attention", value: 87, suffix: "%", icon: Target },
            { label: "Topics", value: 4, suffix: "", icon: BookOpen },
            { label: "Score", value: 92, suffix: "%", icon: Star },
          ].map((stat) => (
            <StaggerItem key={stat.label}>
              <div className="rounded-sm border border-border bg-card p-3 text-center">
                <stat.icon className="h-4 w-4 text-primary mx-auto mb-1.5" />
                <div className="font-display text-lg font-bold text-foreground">
                  <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                </div>
                <p className="text-[11px] text-muted-foreground">{stat.label}</p>
              </div>
            </StaggerItem>
          ))}
        </StaggerContainer>

        {/* Engagement */}
        <FadeIn delay={0.3}>
          <div className="rounded-sm border border-border bg-card p-4">
            <h3 className="font-display font-semibold text-xs text-foreground mb-3">Engagement Timeline</h3>
            <div className="flex items-end gap-0.5 h-24">
              {engagementData.map((val, i) => (
                <motion.div
                  key={i}
                  initial={{ height: 0 }}
                  animate={{ height: `${val}%` }}
                  transition={{ duration: 0.5, delay: 0.4 + i * 0.03, ease: "easeOut" }}
                  className="flex-1 rounded-t-sm bg-primary/20 hover:bg-primary/35 transition-colors relative group"
                >
                  <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                    {val}%
                  </div>
                </motion.div>
              ))}
            </div>
            <div className="flex justify-between mt-1.5">
              <span className="text-[9px] text-muted-foreground">Start</span>
              <span className="text-[9px] text-muted-foreground">End</span>
            </div>
          </div>
        </FadeIn>

        {/* Topics */}
        <FadeIn delay={0.4}>
          <div className="rounded-sm border border-border bg-card p-4">
            <h3 className="font-display font-semibold text-xs text-foreground mb-2">Topics Covered</h3>
            <div className="space-y-1">
              {topicsCovered.map((topic, i) => (
                <motion.div
                  key={topic}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.05 }}
                  className="flex items-center gap-2 rounded-sm bg-success/5 px-2.5 py-1.5"
                >
                  <div className="h-4 w-4 rounded-full bg-success/20 flex items-center justify-center shrink-0">
                    <svg className="h-2.5 w-2.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <span className="text-xs text-foreground">{topic}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* Actions */}
        <FadeIn delay={0.5}>
          <div className="space-y-2">
            <Button variant="premium" size="lg" className="w-full">
              <Download className="h-3.5 w-3.5" />
              Download Session Notes
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="default" onClick={() => navigate("/create-session")}>
                <Sparkles className="h-3.5 w-3.5" />
                New Session
              </Button>
              <Button variant="outline" size="default" onClick={() => navigate("/")}>
                Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </FadeIn>
      </div>
    </AppLayout>
  );
}
