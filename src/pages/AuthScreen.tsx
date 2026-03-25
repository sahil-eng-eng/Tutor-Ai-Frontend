import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Eye, EyeOff, ArrowRight, Mail, Lock, User, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  useLoginMutation,
  useRegisterMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
} from "@/lib/api/endpoints/auth";
import { useToast } from "@/hooks/use-toast";
import { ROUTES } from "@/lib/constants";
import type { ApiError } from "@/types";

type AuthMode = "login" | "register" | "forgot" | "reset";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = z
  .object({
    full_name: z.string().min(1, "Full name is required"),
    email: z.string().email("Invalid email address"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

const forgotSchema = z.object({
  email: z.string().email("Invalid email address"),
});

const resetSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type LoginFormData = z.infer<typeof loginSchema>;
type RegisterFormData = z.infer<typeof registerSchema>;
type ForgotFormData = z.infer<typeof forgotSchema>;
type ResetFormData = z.infer<typeof resetSchema>;

export default function AuthScreen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const [mode, setMode] = useState<AuthMode>("login");
  const [showPassword, setShowPassword] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);

  // Detect reset token in URL (user clicked email link)
  useEffect(() => {
    const token = searchParams.get("token");
    if (token) {
      setResetToken(token);
      setMode("reset");
    }
  }, [searchParams]);

  const loginMutation = useLoginMutation();
  const registerMutation = useRegisterMutation();
  const forgotPasswordMutation = useForgotPasswordMutation();
  const resetPasswordMutation = useResetPasswordMutation();

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { full_name: "", email: "", password: "", confirmPassword: "" },
  });

  const forgotForm = useForm<ForgotFormData>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  const resetForm = useForm<ResetFormData>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const isSubmitting =
    loginMutation.isPending ||
    registerMutation.isPending ||
    forgotPasswordMutation.isPending ||
    resetPasswordMutation.isPending;

  const handleLogin = loginForm.handleSubmit((data) => {
    loginMutation.mutate(data, {
      onSuccess: () => {
        navigate(ROUTES.DASHBOARD);
      },
      onError: (error: ApiError) => {
        toast({ variant: "destructive", title: "Login failed", description: error.message });
      },
    });
  });

  const handleRegister = registerForm.handleSubmit((data) => {
    registerMutation.mutate(
      { email: data.email, password: data.password, full_name: data.full_name, user_type: "self_learner" },
      {
        onSuccess: () => {
          navigate(ROUTES.DASHBOARD);
        },
        onError: (error: ApiError) => {
          toast({ variant: "destructive", title: "Registration failed", description: error.message });
        },
      }
    );
  });

  const handleForgot = forgotForm.handleSubmit((data) => {
    forgotPasswordMutation.mutate(
      { email: data.email },
      {
        onSuccess: () => {
          toast({
            title: "Email sent",
            description: "Check your email for password reset instructions.",
          });
        },
        onError: (error: ApiError) => {
          toast({
            variant: "destructive",
            title: "Request failed",
            description: error.message,
          });
        },
      }
    );
  });

  const handleReset = resetForm.handleSubmit((data) => {
    if (!resetToken) {
      toast({
        variant: "destructive",
        title: "Invalid link",
        description: "No reset token found. Please request a new password reset link.",
      });
      return;
    }
    resetPasswordMutation.mutate(
      { token: resetToken, new_password: data.password },
      {
        onSuccess: () => {
          toast({
            title: "Password reset",
            description: "Your password has been reset successfully.",
          });
          setMode("login");
          setResetToken(null);
        },
        onError: (error: ApiError) => {
          toast({
            variant: "destructive",
            title: "Reset failed",
            description: error.message,
          });
        },
      }
    );
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") handleLogin();
    else if (mode === "register") handleRegister();
    else if (mode === "forgot") handleForgot();
    else if (mode === "reset") handleReset();
  };

  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    loginForm.reset();
    registerForm.reset();
    forgotForm.reset();
    resetForm.reset();
  };

  // Get the correct form field values/handlers based on mode
  const getEmailProps = () => {
    if (mode === "login") return loginForm.register("email");
    if (mode === "register") return registerForm.register("email");
    if (mode === "forgot") return forgotForm.register("email");
    return undefined;
  };

  const getPasswordProps = () => {
    if (mode === "login") return loginForm.register("password");
    if (mode === "register") return registerForm.register("password");
    if (mode === "reset") return resetForm.register("password");
    return undefined;
  };

  const getEmailError = () => {
    if (mode === "login") return loginForm.formState.errors.email?.message;
    if (mode === "register") return registerForm.formState.errors.email?.message;
    if (mode === "forgot") return forgotForm.formState.errors.email?.message;
    return undefined;
  };

  const getPasswordError = () => {
    if (mode === "login") return loginForm.formState.errors.password?.message;
    if (mode === "register") return registerForm.formState.errors.password?.message;
    if (mode === "reset") return resetForm.formState.errors.password?.message;
    return undefined;
  };

  const getConfirmPasswordError = () => {
    if (mode === "register") return registerForm.formState.errors.confirmPassword?.message;
    if (mode === "reset") return resetForm.formState.errors.confirmPassword?.message;
    return undefined;
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* Left Side - Image/Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-primary/5 items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-accent/5 to-transparent" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="relative z-10 text-center px-12 max-w-lg"
        >
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-primary text-primary-foreground">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="font-display text-2xl font-bold text-foreground">Cognito</span>
          </div>
          <h2 className="font-display text-xl font-bold text-foreground mb-3">
            The smartest way to learn
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Your personal AI tutor that adapts to your learning style, pace, and goals. Experience the most premium learning platform built for serious students.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-4">
            {[
              { label: "AI-Powered", icon: "🧠" },
              { label: "Personalized", icon: "🎯" },
              { label: "Interactive", icon: "✨" },
            ].map((item) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="rounded-sm border border-border bg-card/50 p-3 text-center"
              >
                <div className="text-lg mb-1">{item.icon}</div>
                <div className="text-[11px] font-medium text-foreground">{item.label}</div>
              </motion.div>
            ))}
          </div>
        </motion.div>
        {/* Decorative circles */}
        <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-primary/5" />
        <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-accent/5" />
      </div>

      {/* Right Side - Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-sm"
        >
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold text-foreground">Cognito</span>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
            >
              <h1 className="text-lg font-display font-bold text-foreground">
                {mode === "login" && "Welcome back"}
                {mode === "register" && "Create your account"}
                {mode === "forgot" && "Forgot password?"}
                {mode === "reset" && "Reset password"}
              </h1>
              <p className="text-xs text-muted-foreground mt-1 mb-6">
                {mode === "login" && "Sign in to continue your learning journey"}
                {mode === "register" && "Join thousands of students learning smarter"}
                {mode === "forgot" && "Enter your email and we'll send a reset link"}
                {mode === "reset" && "Enter your new password below"}
              </p>

              <form onSubmit={onSubmit} className="space-y-3">
                {mode === "register" && (
                  <div>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder="Full name"
                        {...registerForm.register("full_name")}
                        className="w-full h-9 rounded-sm border border-input bg-card pl-9 pr-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
                      />
                    </div>
                    {registerForm.formState.errors.full_name && (
                      <p className="text-[11px] text-destructive mt-1">{registerForm.formState.errors.full_name.message}</p>
                    )}
                  </div>
                )}

                {(mode !== "reset") && (
                  <div>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <input
                        type="email"
                        placeholder="Email address"
                        {...getEmailProps()}
                        className="w-full h-9 rounded-sm border border-input bg-card pl-9 pr-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
                      />
                    </div>
                    {getEmailError() && (
                      <p className="text-[11px] text-destructive mt-1">{getEmailError()}</p>
                    )}
                  </div>
                )}

                {(mode === "login" || mode === "register" || mode === "reset") && (
                  <div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder={mode === "reset" ? "New password" : "Password"}
                        {...getPasswordProps()}
                        className="w-full h-9 rounded-sm border border-input bg-card pl-9 pr-9 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                        {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                    {getPasswordError() && (
                      <p className="text-[11px] text-destructive mt-1">{getPasswordError()}</p>
                    )}
                  </div>
                )}

                {(mode === "register" || mode === "reset") && (
                  <div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Confirm password"
                        {...(mode === "register" ? registerForm.register("confirmPassword") : resetForm.register("confirmPassword"))}
                        className="w-full h-9 rounded-sm border border-input bg-card pl-9 pr-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all"
                      />
                    </div>
                    {getConfirmPasswordError() && (
                      <p className="text-[11px] text-destructive mt-1">{getConfirmPasswordError()}</p>
                    )}
                  </div>
                )}

                {mode === "login" && (
                  <div className="flex justify-end">
                    <button type="button" onClick={() => switchMode("forgot")} className="text-[11px] text-primary hover:underline">
                      Forgot password?
                    </button>
                  </div>
                )}

                <Button variant="premium" size="lg" className="w-full" type="submit" disabled={isSubmitting}>
                  {mode === "login" && (isSubmitting ? "Signing In..." : "Sign In")}
                  {mode === "register" && (isSubmitting ? "Creating..." : "Create Account")}
                  {mode === "forgot" && "Send Reset Link"}
                  {mode === "reset" && "Reset Password"}
                  {!isSubmitting && <ArrowRight className="h-3.5 w-3.5" />}
                </Button>
              </form>

              <div className="mt-5 text-center">
                {mode === "login" && (
                  <p className="text-xs text-muted-foreground">
                    Don't have an account?{" "}
                    <button onClick={() => switchMode("register")} className="text-primary font-medium hover:underline">
                      Sign up
                    </button>
                  </p>
                )}
                {mode === "register" && (
                  <p className="text-xs text-muted-foreground">
                    Already have an account?{" "}
                    <button onClick={() => switchMode("login")} className="text-primary font-medium hover:underline">
                      Sign in
                    </button>
                  </p>
                )}
                {(mode === "forgot" || mode === "reset") && (
                  <p className="text-xs text-muted-foreground">
                    <button onClick={() => switchMode("login")} className="text-primary font-medium hover:underline">
                      Back to sign in
                    </button>
                  </p>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
