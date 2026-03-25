import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/AnimationUtils";
import { motion } from "framer-motion";
import { useState } from "react";
import { LifeBuoy, Send, MessageSquare, Mail, BookOpen, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

const categories = ["General", "Technical Issue", "Billing", "Feature Request", "Account", "Other"];
const faqs = [
  { q: "How do I reset my password?", a: "Go to the login screen and click 'Forgot password'. Enter your email and follow the reset link." },
  { q: "Can I change my tutor voice mid-session?", a: "Yes, click the settings icon in the top bar during an active session to change voice and other preferences." },
  { q: "How are attention scores calculated?", a: "Attention scores are measured through your interaction patterns — response times, hand raises, and engagement with MCQs." },
  { q: "Can I download my session notes?", a: "Yes! After every session, you'll see a 'Download Notes' button on the post-session summary screen." },
];

export default function SupportPage() {
  const [category, setCategory] = useState("General");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <AppLayout>
      <div className="p-5 lg:p-6 max-w-3xl mx-auto space-y-6">
        <FadeIn>
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-sm bg-primary/10 flex items-center justify-center text-primary">
              <LifeBuoy className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-lg font-display font-bold text-foreground">Support</h1>
              <p className="text-xs text-muted-foreground mt-0.5">We're here to help. Reach out anytime.</p>
            </div>
          </div>
        </FadeIn>

        <div className="grid lg:grid-cols-5 gap-5">
          {/* Contact Form */}
          <div className="lg:col-span-3">
            <FadeIn delay={0.1}>
              {submitted ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-sm border border-success/30 bg-success/5 p-8 text-center"
                >
                  <div className="h-10 w-10 rounded-full bg-success/20 flex items-center justify-center text-success mx-auto mb-3">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <h3 className="font-display font-semibold text-sm text-foreground">Message Sent!</h3>
                  <p className="text-xs text-muted-foreground mt-1">Our team will get back to you within 24 hours.</p>
                  <Button variant="outline" size="sm" className="mt-4" onClick={() => { setSubmitted(false); setSubject(""); setMessage(""); }}>
                    Send Another
                  </Button>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="rounded-sm border border-border bg-card p-4 space-y-4">
                  <h3 className="font-display font-semibold text-sm text-foreground">Contact Admin</h3>
                  
                  <div>
                    <p className="text-[11px] text-muted-foreground mb-1.5">Category</p>
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCategory(c)}
                          className={cn(
                            "rounded-sm border px-2.5 py-1 text-[11px] font-medium transition-all",
                            category === c ? "border-primary bg-primary/8 text-primary" : "border-border text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] text-muted-foreground mb-1">Subject</p>
                    <input
                      type="text"
                      placeholder="Brief description of your issue..."
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full h-8 rounded-sm border border-input bg-secondary/50 px-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30"
                    />
                  </div>

                  <div>
                    <p className="text-[11px] text-muted-foreground mb-1">Message</p>
                    <textarea
                      placeholder="Describe your issue or request in detail..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      rows={4}
                      className="w-full rounded-sm border border-input bg-secondary/50 p-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 resize-none"
                    />
                  </div>

                  <Button variant="premium" size="default" type="submit">
                    <Send className="h-3.5 w-3.5" />
                    Send Message
                  </Button>
                </form>
              )}
            </FadeIn>
          </div>

          {/* Quick Help */}
          <div className="lg:col-span-2 space-y-4">
            <FadeIn delay={0.15}>
              <div className="rounded-sm border border-border bg-card p-4 space-y-2">
                <h3 className="font-display font-semibold text-xs text-foreground">Quick Help</h3>
                <div className="space-y-1.5">
                  {[
                    { icon: Mail, label: "Email us", desc: "support@cognito.ai" },
                    { icon: MessageSquare, label: "Live Chat", desc: "Available 9am–9pm IST" },
                    { icon: BookOpen, label: "Help Center", desc: "Browse articles" },
                  ].map((item) => (
                    <button key={item.label} className="w-full flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-left bg-secondary/50 hover:bg-secondary transition-colors">
                      <item.icon className="h-3.5 w-3.5 text-primary shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-foreground">{item.label}</div>
                        <div className="text-[10px] text-muted-foreground">{item.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </FadeIn>

            <FadeIn delay={0.2}>
              <div className="rounded-sm border border-border bg-card p-4 space-y-2">
                <h3 className="font-display font-semibold text-xs text-foreground">FAQ</h3>
                <div className="space-y-2">
                  {faqs.map((faq, i) => (
                    <details key={i} className="group">
                      <summary className="text-xs font-medium text-foreground cursor-pointer hover:text-primary transition-colors list-none flex items-start gap-1.5">
                        <span className="text-muted-foreground shrink-0 mt-0.5">Q.</span>
                        {faq.q}
                      </summary>
                      <p className="text-[11px] text-muted-foreground mt-1 ml-4">{faq.a}</p>
                    </details>
                  ))}
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
