import { AppLayout } from "@/components/AppLayout";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/AnimationUtils";
import { motion } from "framer-motion";
import {
  Sparkles,
  BookOpen,
  Brain,
  Hand,
  BarChart3,
  Volume2,
  Mic,
  Upload,
  MessageSquare,
  Target,
  Clock,
  Shield,
  Palette,
  ArrowRight,
  ArrowDown,
  Layers,
  Zap,
  Eye,
  FileText,
  ListMusic,
  Settings,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

const coreFeatures = [
  {
    icon: Brain,
    title: "AI-Powered Sessions",
    desc: "Each session adapts in real-time based on your responses, attention level, and learning style. The AI tutor creates a personalized curriculum on the fly.",
    impact: "Ensures every minute of study time is maximally effective.",
  },
  {
    icon: Hand,
    title: "Hand Raise & Doubt Resolution",
    desc: "Pause your session anytime by raising your hand. The AI tutor stops, listens, and addresses your doubt conversationally before continuing.",
    impact: "No more unanswered questions — instant, personalized doubt support.",
  },
  {
    icon: Eye,
    title: "Attention Pulse Meter",
    desc: "Real-time engagement tracking that monitors your interaction patterns. When focus drops, the AI naturally adjusts — changing pace, adding examples, or inserting interactive questions.",
    impact: "Prevents passive learning and keeps engagement consistently high.",
  },
  {
    icon: Volume2,
    title: "Multi-Voice AI Tutor",
    desc: "Choose from multiple voice personalities — warm, authoritative, energetic, or calm. Each voice delivers content with natural intonation and emphasis.",
    impact: "Students learn better when they connect with their tutor's voice.",
  },
  {
    icon: MessageSquare,
    title: "Live Chat & Transcription",
    desc: "Full real-time transcription of every session alongside an interactive chat panel. Ask follow-up questions, take notes, and review everything later.",
    impact: "Complete session capture means you never miss a concept.",
  },
  {
    icon: BarChart3,
    title: "Progress Analytics",
    desc: "Detailed reports on attention patterns, topic mastery, study streaks, and performance trends. Visual graphs and insights help you optimize your study habits.",
    impact: "Data-driven insights that turn good students into great ones.",
  },
];

const sessionFlowSteps = [
  { step: "1", label: "Choose Background", desc: "School, College, Professional, or Competitive" },
  { step: "2", label: "Select Topic", desc: "Board → Class → Subject → Chapter" },
  { step: "3", label: "Customize Session", desc: "Mood, personality, depth, voice, duration" },
  { step: "4", label: "Live Learning", desc: "Visual canvas + voice + real-time interaction" },
  { step: "5", label: "Review & Track", desc: "Summary, notes, analytics, next session" },
];

const architectureLayers = [
  { label: "User Interface", desc: "React + Framer Motion for fluid, responsive interactions", icon: Palette, color: "bg-primary/10 text-primary" },
  { label: "Session Engine", desc: "Real-time AI orchestration managing content, voice, and visuals", icon: Zap, color: "bg-accent/10 text-accent" },
  { label: "Learning Model", desc: "Adaptive algorithms that personalize difficulty and pacing", icon: Brain, color: "bg-success/10 text-success" },
  { label: "Analytics Layer", desc: "Attention tracking, performance scoring, progress reporting", icon: BarChart3, color: "bg-info/10 text-info" },
];

const additionalFeatures = [
  { icon: ListMusic, title: "Session Playlists", desc: "Create multi-session playlists for comprehensive topic coverage. The AI plans an optimal learning sequence." },
  { icon: Upload, title: "Material Upload", desc: "Upload PDFs, notes, and question banks. The AI references your materials during sessions." },
  { icon: FileText, title: "Auto Notes", desc: "Session notes generated automatically with key concepts, formulas, and examples covered." },
  { icon: Mic, title: "Voice Interaction", desc: "Speak your doubts instead of typing. Natural language processing understands context and intent." },
  { icon: Clock, title: "Smart Duration", desc: "Let AI decide session length based on topic complexity and your current focus level." },
  { icon: Shield, title: "MCQ Checkpoints", desc: "Quick knowledge checks between segments ensure concepts are understood before moving forward." },
];

export default function PlatformPage() {
  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-10 p-4 sm:p-5 lg:p-6 pb-16">
        {/* Hero */}
        <FadeIn>
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-sm bg-primary/10 text-primary text-[11px] font-medium">
              <Layers className="h-3 w-3" />
              Platform Overview
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-foreground">
              Every Feature, Explained
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
              A deep dive into every capability of the Cognito platform — how each feature works, why it matters, and how it transforms your learning experience.
            </p>
          </div>
        </FadeIn>

        {/* Session Flow - Tree Diagram */}
        <FadeIn delay={0.1}>
          <div className="rounded-sm border border-border bg-card p-5">
            <h2 className="font-display font-bold text-sm text-foreground mb-1 text-center">Session Flow</h2>
            <p className="text-[11px] text-muted-foreground text-center mb-4">End-to-end journey from setup to review</p>
            <div className="flex flex-col items-center space-y-2">
              {sessionFlowSteps.map((item, i) => (
                <div key={item.step} className="flex flex-col items-center">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.08 }}
                    className="flex items-center gap-3 w-full max-w-sm rounded-sm border border-border bg-secondary/30 p-3"
                  >
                    <div className="h-8 w-8 rounded-sm bg-primary/10 flex items-center justify-center text-primary font-display font-bold text-xs shrink-0">
                      {item.step}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground">{item.label}</p>
                      <p className="text-[10px] text-muted-foreground">{item.desc}</p>
                    </div>
                  </motion.div>
                  {i < sessionFlowSteps.length - 1 && (
                    <ArrowDown className="h-3.5 w-3.5 text-muted-foreground/30 my-0.5" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* Core Features */}
        <div className="space-y-3">
          <FadeIn delay={0.15}>
            <h2 className="font-display font-bold text-sm text-foreground text-center">Core Features</h2>
            <p className="text-[11px] text-muted-foreground text-center">The pillars of the Cognito learning experience</p>
          </FadeIn>
          <StaggerContainer className="space-y-2" delay={0.2}>
            {coreFeatures.map((feature) => (
              <StaggerItem key={feature.title}>
                <motion.div
                  whileHover={{ x: 2 }}
                  className="rounded-sm border border-border bg-card p-4 transition-all"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-8 w-8 rounded-sm bg-primary/10 flex items-center justify-center text-primary shrink-0 mt-0.5">
                      <feature.icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display font-semibold text-[13px] text-foreground">{feature.title}</h3>
                      <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">{feature.desc}</p>
                      <div className="mt-2 flex items-start gap-1.5 px-2.5 py-1.5 rounded-sm bg-primary/5 border border-primary/10">
                        <Target className="h-3 w-3 text-primary shrink-0 mt-0.5" />
                        <p className="text-[10px] text-primary font-medium">{feature.impact}</p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>

        {/* Architecture - Layer Diagram */}
        <FadeIn delay={0.25}>
          <div className="rounded-sm border border-border bg-card p-5">
            <h2 className="font-display font-bold text-sm text-foreground mb-1 text-center">Platform Architecture</h2>
            <p className="text-[11px] text-muted-foreground text-center mb-4">How the layers work together</p>
            <div className="space-y-1.5 max-w-md mx-auto">
              {architectureLayers.map((layer, i) => (
                <motion.div
                  key={layer.label}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + i * 0.08 }}
                  className="flex items-center gap-3 rounded-sm border border-border p-3"
                >
                  <div className={cn("h-8 w-8 rounded-sm flex items-center justify-center shrink-0", layer.color)}>
                    <layer.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">{layer.label}</p>
                    <p className="text-[10px] text-muted-foreground">{layer.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* Additional Features Grid */}
        <div className="space-y-3">
          <FadeIn delay={0.3}>
            <h2 className="font-display font-bold text-sm text-foreground text-center">More Features</h2>
          </FadeIn>
          <StaggerContainer className="grid sm:grid-cols-2 gap-2" delay={0.35}>
            {additionalFeatures.map((f) => (
              <StaggerItem key={f.title}>
                <motion.div
                  whileHover={{ y: -1 }}
                  className="rounded-sm border border-border bg-card p-4 transition-all"
                >
                  <div className="flex items-start gap-2.5">
                    <f.icon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-display font-semibold text-xs text-foreground">{f.title}</h3>
                      <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">{f.desc}</p>
                    </div>
                  </div>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>

        {/* Data Flow Diagram */}
        <FadeIn delay={0.35}>
          <div className="rounded-sm border border-border bg-card p-5">
            <h2 className="font-display font-bold text-sm text-foreground mb-1 text-center">Data Flow</h2>
            <p className="text-[11px] text-muted-foreground text-center mb-4">How information flows during a session</p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2">
              {[
                { label: "Student Input", sub: "Voice, text, clicks" },
                { label: "AI Engine", sub: "Process & adapt" },
                { label: "Content Delivery", sub: "Visuals, voice, MCQs" },
                { label: "Analytics", sub: "Track & report" },
              ].map((node, i) => (
                <div key={node.label} className="flex items-center gap-1 sm:gap-2">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.4 + i * 0.1, type: "spring" }}
                    className="rounded-sm border border-border bg-secondary/30 p-2.5 text-center min-w-[90px]"
                  >
                    <p className="text-[11px] font-semibold text-foreground">{node.label}</p>
                    <p className="text-[9px] text-muted-foreground">{node.sub}</p>
                  </motion.div>
                  {i < 3 && <ChevronRight className="h-3 w-3 text-muted-foreground/30 shrink-0 hidden sm:block" />}
                </div>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* CTA */}
        <FadeIn delay={0.4}>
          <div className="rounded-sm border border-primary/20 bg-primary/5 p-6 text-center space-y-3">
            <Sparkles className="h-5 w-5 text-primary mx-auto" />
            <h2 className="font-display font-bold text-sm text-foreground">Ready to Experience It?</h2>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Start your first session and see how every feature comes together to create the most effective learning experience.
            </p>
          </div>
        </FadeIn>
      </div>
    </AppLayout>
  );
}
