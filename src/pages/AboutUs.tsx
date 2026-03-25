import { AppLayout } from "@/components/AppLayout";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/AnimationUtils";
import { motion } from "framer-motion";
import {
  Sparkles,
  Target,
  Users,
  Globe,
  Lightbulb,
  Heart,
  ArrowRight,
  BookOpen,
  Brain,
  Zap,
  Shield,
  TrendingUp,
  Star,
} from "lucide-react";

const milestones = [
  { year: "2024", title: "The Idea", desc: "Founded with a vision to make world-class tutoring accessible to every student." },
  { year: "2025", title: "First Launch", desc: "Launched our AI tutor platform with personalized session technology." },
  { year: "2026", title: "Growing Impact", desc: "Helping thousands of students learn smarter, not harder." },
  { year: "Future", title: "Global Reach", desc: "Expanding to 50+ languages and partnering with top institutions worldwide." },
];

const values = [
  { icon: Heart, title: "Student First", desc: "Every decision we make starts with the student experience." },
  { icon: Lightbulb, title: "Innovation", desc: "We push the boundaries of what AI-powered education can do." },
  { icon: Shield, title: "Trust", desc: "Building a platform students and parents can rely on completely." },
  { icon: Users, title: "Inclusivity", desc: "Making premium education accessible regardless of background." },
];

const teamAreas = [
  { icon: Brain, title: "AI Research", desc: "Building models that understand how students learn and adapt in real-time.", count: "15+" },
  { icon: BookOpen, title: "Education Design", desc: "Curriculum experts crafting the most effective learning experiences.", count: "10+" },
  { icon: Zap, title: "Engineering", desc: "Building a platform that's fast, reliable, and beautiful.", count: "20+" },
  { icon: Star, title: "Student Success", desc: "Dedicated team ensuring every student gets the support they need.", count: "8+" },
];

export default function AboutUs() {
  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-10 p-4 sm:p-5 lg:p-6 pb-16">
        {/* Hero */}
        <FadeIn>
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-sm bg-primary/10 text-primary text-[11px] font-medium">
              <Sparkles className="h-3 w-3" />
              About Cognito
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-foreground">
              Reimagining Education with AI
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
              We believe every student deserves a world-class tutor — one that understands them, adapts to them, and is always there when they need help.
            </p>
          </div>
        </FadeIn>

        {/* Mission & Vision - Visual Diagram */}
        <FadeIn delay={0.1}>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-sm border border-border bg-card p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-bl-full" />
              <div className="relative">
                <Target className="h-5 w-5 text-primary mb-3" />
                <h2 className="font-display font-bold text-sm text-foreground mb-2">Our Mission</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  To democratize high-quality education by making an intelligent, empathetic AI tutor accessible to every student on the planet — regardless of their location, language, or economic background.
                </p>
              </div>
            </div>
            <div className="rounded-sm border border-border bg-card p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-accent/5 rounded-bl-full" />
              <div className="relative">
                <Globe className="h-5 w-5 text-accent mb-3" />
                <h2 className="font-display font-bold text-sm text-foreground mb-2">Our Vision</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  A world where every student has a personal tutor that knows exactly how they learn, what they struggle with, and how to help them reach their full potential.
                </p>
              </div>
            </div>
          </div>
        </FadeIn>

        {/* How It Works - Flow Diagram */}
        <FadeIn delay={0.15}>
          <div className="rounded-sm border border-border bg-card p-5">
            <h2 className="font-display font-bold text-sm text-foreground mb-4 text-center">How Cognito Works</h2>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-0">
              {[
                { step: "1", label: "Setup", desc: "Configure your session" },
                { step: "2", label: "Learn", desc: "AI teaches with visuals" },
                { step: "3", label: "Interact", desc: "Ask doubts in real-time" },
                { step: "4", label: "Review", desc: "Track your progress" },
              ].map((item, i) => (
                <div key={item.step} className="flex items-center gap-2 sm:gap-0">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.2 + i * 0.1, type: "spring" }}
                    className="flex flex-col items-center text-center min-w-[80px]"
                  >
                    <div className="h-10 w-10 rounded-sm bg-primary/10 flex items-center justify-center text-primary font-display font-bold text-sm mb-1.5">
                      {item.step}
                    </div>
                    <p className="text-xs font-semibold text-foreground">{item.label}</p>
                    <p className="text-[10px] text-muted-foreground">{item.desc}</p>
                  </motion.div>
                  {i < 3 && (
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/30 shrink-0 hidden sm:block mx-3" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </FadeIn>

        {/* Values */}
        <div className="space-y-3">
          <FadeIn delay={0.2}>
            <h2 className="font-display font-bold text-sm text-foreground text-center">Our Core Values</h2>
          </FadeIn>
          <StaggerContainer className="grid grid-cols-2 sm:grid-cols-4 gap-2" delay={0.25}>
            {values.map((v) => (
              <StaggerItem key={v.title}>
                <motion.div
                  whileHover={{ y: -2 }}
                  className="rounded-sm border border-border bg-card p-4 text-center transition-all"
                >
                  <div className="h-8 w-8 rounded-sm bg-primary/10 flex items-center justify-center text-primary mx-auto mb-2">
                    <v.icon className="h-4 w-4" />
                  </div>
                  <h3 className="font-display font-semibold text-xs text-foreground mb-1">{v.title}</h3>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">{v.desc}</p>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>

        {/* Timeline */}
        <FadeIn delay={0.3}>
          <div className="rounded-sm border border-border bg-card p-5">
            <h2 className="font-display font-bold text-sm text-foreground mb-4 text-center">Our Journey</h2>
            <div className="relative">
              <div className="absolute left-4 sm:left-1/2 top-0 bottom-0 w-px bg-border sm:-translate-x-px" />
              <div className="space-y-4">
                {milestones.map((m, i) => (
                  <motion.div
                    key={m.year}
                    initial={{ opacity: 0, x: i % 2 === 0 ? -20 : 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.35 + i * 0.1 }}
                    className={`relative flex items-start gap-4 ${i % 2 === 0 ? "sm:flex-row" : "sm:flex-row-reverse"} flex-row`}
                  >
                    <div className="hidden sm:block sm:flex-1" />
                    <div className="absolute left-4 sm:left-1/2 sm:-translate-x-1/2 h-3 w-3 rounded-full bg-primary border-2 border-background z-10 mt-1" />
                    <div className="flex-1 pl-10 sm:pl-0">
                      <div className="rounded-sm border border-border bg-secondary/30 p-3">
                        <span className="text-[10px] font-semibold text-primary">{m.year}</span>
                        <h3 className="font-display font-semibold text-xs text-foreground">{m.title}</h3>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{m.desc}</p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </FadeIn>

        {/* Team Areas */}
        <div className="space-y-3">
          <FadeIn delay={0.35}>
            <h2 className="font-display font-bold text-sm text-foreground text-center">Built by Experts</h2>
            <p className="text-xs text-muted-foreground text-center">Our team combines expertise across AI, education, and engineering.</p>
          </FadeIn>
          <StaggerContainer className="grid grid-cols-2 sm:grid-cols-4 gap-2" delay={0.4}>
            {teamAreas.map((area) => (
              <StaggerItem key={area.title}>
                <motion.div
                  whileHover={{ y: -2 }}
                  className="rounded-sm border border-border bg-card p-4 transition-all"
                >
                  <area.icon className="h-4 w-4 text-primary mb-2" />
                  <p className="font-display font-bold text-lg text-foreground">{area.count}</p>
                  <h3 className="font-display font-semibold text-xs text-foreground">{area.title}</h3>
                  <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">{area.desc}</p>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>

        {/* Impact Numbers */}
        <FadeIn delay={0.45}>
          <div className="rounded-sm border border-primary/20 bg-primary/5 p-5">
            <h2 className="font-display font-bold text-sm text-foreground mb-3 text-center">Our Impact So Far</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              {[
                { label: "Students Helped", value: "10,000+" },
                { label: "Sessions Delivered", value: "250,000+" },
                { label: "Hours of Learning", value: "500,000+" },
                { label: "Countries", value: "45+" },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-display font-bold text-base text-primary">{stat.value}</p>
                  <p className="text-[10px] text-muted-foreground">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </FadeIn>
      </div>
    </AppLayout>
  );
}
