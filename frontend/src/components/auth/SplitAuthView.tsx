"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sun,
  User,
} from "lucide-react";
import { BrandCubeLogo } from "@/components/ui/BrandCubeLogo";
import { OpticalFiberSplit3D } from "@/components/scene3d/OpticalFiberSplit3D";
import { ApiError, loginUser, signupUser } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";
import { useThemeStore } from "@/store/useThemeStore";

interface SplitAuthViewProps {
  initialMode: "login" | "signup";
}

/**
 * Full-page Split Authentication Portal synthesizing:
 * - login design3.jpg (rounded obsidian split-screen frame)
 * - Login design1.jpg (crisp 1px bordered inputs, isometric cube mark, Google + GitHub OAuth)
 * - Live Login1.mp4 (clean inline Sign In | Join tab switch — zero chrome blobs)
 * - SomeWhere_1.mp4 (razor-sharp vertical electric cobalt optical fibers on the left panel)
 */
export function SplitAuthView({ initialMode }: SplitAuthViewProps) {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isLight = theme === "light";
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const isSignup = mode === "signup";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);

    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }

    try {
      const response = isSignup
        ? await signupUser(name, email, password)
        : await loginUser(email, password);
      setSession(response.token, response.user);
      setStatusMessage(
        isSignup
          ? `Welcome, ${response.user.name} — opening your AlgoVerse workspace...`
          : `Signed in as ${response.user.name} — opening workspace...`
      );
      redirectTimerRef.current = window.setTimeout(() => {
        router.push("/simulator/quicksort");
      }, 450);
    } catch (err) {
      if (err instanceof ApiError && err.offline) {
        setStatusMessage(
          "Backend server (:8000) is offline — continuing in local preview mode..."
        );
        redirectTimerRef.current = window.setTimeout(() => {
          router.push("/simulator/quicksort");
        }, 900);
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Authentication failed. Please check your credentials."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="theme-backdrop relative flex min-h-screen items-center justify-center px-4 py-20 sm:px-6 lg:px-8">
      {/* Subtle hairline architectural grid backdrop */}
      <div aria-hidden="true" className="bg-hairline-grid pointer-events-none absolute inset-0 opacity-60" />

      <div className="relative z-10 w-full max-w-[1040px]">
        <div className="mb-5 flex items-center justify-between">
          <Link
            href="/"
            className="glass-subtle inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-blue-400/45 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to AlgoVerse
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? "Switch to Dark Mode" : "Switch to Light Mode"}
            className="glass-subtle inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 font-mono text-[11px] text-slate-300 transition-colors hover:border-blue-400/45 hover:text-white"
          >
            {isLight ? (
              <>
                <Moon className="h-3.5 w-3.5 text-[#2563eb]" />
                Light Glass
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-[#e6b333]" />
                Dark Glass
              </>
            )}
          </button>
        </div>

        <div className="glass-panel relative grid overflow-hidden rounded-2xl md:grid-cols-12">

          {/* LEFT VISUAL PANEL: Sharp Optical Fiber Data Streams */}
          <div
            data-preserve-dark="true"
            className="relative hidden min-h-[560px] flex-col justify-between overflow-hidden border-r border-white/10 bg-[#020408] p-7 md:col-span-6 md:flex lg:p-8"
          >
            <div className="absolute inset-0">
              <OpticalFiberSplit3D />
            </div>

            {/* Top brand mark */}
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BrandCubeLogo className="h-7 w-7" />
                <span className="font-display text-base font-semibold tracking-tight text-white">
                  AlgoVerse
                </span>
              </div>
            </div>

            {/* Bottom clean architectural overlay */}
            <div className="relative z-10 space-y-4">
              <div className="rounded-xl border border-white/10 bg-[#07090e]/90 p-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    Algorithm Lab
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Step-by-step analysis
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-3 font-mono">
                  <div>
                    <div className="text-[10px] text-slate-500">AVERAGE CASE</div>
                    <div className="text-xs font-semibold text-slate-200">O(n log n)</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">BUILD HEAP</div>
                    <div className="text-xs font-semibold text-slate-200">O(n)</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">WORST CASE</div>
                    <div className="text-xs font-semibold text-[#d95f43]">O(n²)</div>
                  </div>
                </div>
              </div>

              <p className="max-w-sm text-sm leading-relaxed text-slate-400">
                Upload your own data, watch Quick Sort and Heap Sort step by step, and compare Best Case against Worst-Case scenarios.
              </p>
            </div>
          </div>

          {/* RIGHT FORM PANEL: Crisp Obsidian Precision Form (Login design1 + design3 + inline toggle) */}
          <div className="flex flex-col justify-center bg-[#090c12] p-7 sm:p-9 md:col-span-6 lg:p-12">
            <div className="mx-auto w-full max-w-[380px]">
              {/* Wireframe 3D Cube Emblem + Inline Sign In | Join Tab Toggle */}
              <div className="mb-7 flex flex-col items-center text-center">
                <BrandCubeLogo className="mb-4 h-11 w-11" />

                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="inline-flex items-center gap-6 border-b border-white/10 pb-2.5"
                >
                  <button
                    role="tab"
                    type="button"
                    aria-selected={!isSignup}
                    onClick={() => {
                      setMode("login");
                      setErrorMessage(null);
                      setStatusMessage(null);
                    }}
                    className={`relative cursor-pointer font-display text-lg font-semibold tracking-tight transition-colors ${
                      !isSignup ? "text-white" : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    Sign In
                    {!isSignup && (
                      <motion.span
                        layoutId="auth-tab-underline"
                        className="absolute -bottom-[11px] inset-x-0 h-[2px] bg-[#5ea4ff]"
                      />
                    )}
                  </button>
                  <button
                    role="tab"
                    type="button"
                    aria-selected={isSignup}
                    onClick={() => {
                      setMode("signup");
                      setErrorMessage(null);
                      setStatusMessage(null);
                    }}
                    className={`relative cursor-pointer font-display text-lg font-semibold tracking-tight transition-colors ${
                      isSignup ? "text-white" : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    Join
                    {isSignup && (
                      <motion.span
                        layoutId="auth-tab-underline"
                        className="absolute -bottom-[11px] inset-x-0 h-[2px] bg-[#5ea4ff]"
                      />
                    )}
                  </button>
                </div>

                <p className="mt-3 text-xs text-slate-400">
                  {isSignup
                    ? "Create your AlgoVerse workspace to persist custom datasets and traces."
                    : "Welcome back. Enter your credentials to resume your lab."}
                </p>
              </div>

              {/* OAuth Row (Google + GitHub inspired by Login design1 & design3) */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setStatusMessage("Google OAuth is not configured in local mode — please use email & password.");
                  }}
                  className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/12 bg-[#0d121b] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:bg-[#131a26]"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                    <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
                    <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z" />
                    <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                  </svg>
                  Google
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setStatusMessage("GitHub OAuth is not configured in local mode — please use email & password.");
                  }}
                  className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/12 bg-[#0d121b] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:bg-[#131a26]"
                >
                  <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
                  </svg>
                  GitHub
                </button>
              </div>

              {/* Hairline divider */}
              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-white/10" />
                <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
                  or continue with email
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {isSignup && (
                  <div>
                    <label htmlFor="auth-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Full name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ada Lovelace"
                        className="h-11 w-full rounded-lg border border-white/12 bg-[#0d1119] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-blue-500"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="h-11 w-full rounded-lg border border-white/12 bg-[#0d1119] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                      Password
                    </label>
                    {!isSignup && (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMessage(null);
                          setStatusMessage("Use your registered password or switch to Join to create a new local account.");
                        }}
                        className="cursor-pointer text-xs text-[#5ea4ff] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isSignup ? "At least 6 characters" : "Enter your password"}
                      className="h-11 w-full rounded-lg border border-white/12 bg-[#0d1119] pl-10 pr-10 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-500 hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  data-keep-white={isLight ? "true" : undefined}
                  className="mt-2 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-white text-sm font-semibold text-slate-950 transition-all hover:bg-blue-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {isSignup ? "Creating Account..." : "Signing In..."}
                    </>
                  ) : (
                    <>
                      {isSignup ? "Start Visualizing" : "Login to Lab"}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-4 flex items-center gap-2 rounded-lg border border-[#d95f43]/45 bg-[#231514] px-3.5 py-2.5 text-xs text-[#f19b85]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#d95f43]" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {statusMessage && (
                <div
                  role="status"
                  className="mt-4 flex items-center gap-2 rounded-lg border border-blue-500/25 bg-blue-500/10 px-3.5 py-2.5 text-xs text-[#93c5fd]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5ea4ff]" />
                  <span>{statusMessage}</span>
                </div>
              )}

              <p className="mt-6 text-center text-xs text-slate-500">
                {isSignup ? "Already have an account?" : "Don't have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode(isSignup ? "login" : "signup");
                    setErrorMessage(null);
                    setStatusMessage(null);
                  }}
                  className="cursor-pointer font-semibold text-white hover:text-[#5ea4ff]"
                >
                  {isSignup ? "Log in" : "Sign up"}
                </button>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
