"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, X } from "lucide-react";
import { BrandCubeLogo } from "@/components/ui/BrandCubeLogo";
import { ApiError, loginUser } from "@/lib/api";
import { useAuthStore } from "@/store/useAuthStore";

interface QuickAuthModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Compact in-simulator quick login modal inspired by login design2.jpg:
 * crisp dark obsidian card framed by sharp electric-blue geometric vector arcs.
 */
export function QuickAuthModal({ open, onClose }: QuickAuthModalProps) {
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage(null);
    setSubmitting(true);

    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    try {
      const response = await loginUser(email, password);
      setSession(response.token, response.user);
      setSubmitted(true);
      closeTimerRef.current = window.setTimeout(() => {
        setSubmitted(false);
        setPassword("");
        setErrorMessage(null);
        onClose();
      }, 350);
    } catch (err) {
      if (err instanceof ApiError && err.offline) {
        setErrorMessage("Backend (:8000) is offline — start the API server to sign in.");
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Invalid email or password."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-auth-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[420px] overflow-hidden rounded-2xl border border-blue-500/30 bg-[#050811] p-7 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
          >
            {/* Sharp electric-blue geometric arcs inspired by login design2.jpg */}
            <svg
              aria-hidden="true"
              viewBox="0 0 420 460"
              className="pointer-events-none absolute inset-0 h-full w-full"
              fill="none"
            >
              <circle
                cx="355"
                cy="60"
                r="175"
                stroke="#1D75FF"
                strokeWidth="2.5"
                strokeOpacity="0.8"
              />
              <circle
                cx="355"
                cy="60"
                r="175"
                fill="url(#arcBlueTop)"
                fillOpacity="0.18"
              />
              <circle
                cx="42"
                cy="420"
                r="165"
                stroke="#1D75FF"
                strokeWidth="2.5"
                strokeOpacity="0.72"
              />
              <circle
                cx="42"
                cy="420"
                r="165"
                fill="url(#arcBlueBottom)"
                fillOpacity="0.16"
              />
              <line x1="0" y1="90" x2="420" y2="395" stroke="#2563EB" strokeOpacity="0.28" strokeWidth="1" />
              <defs>
                <radialGradient id="arcBlueTop" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(355 60) rotate(90) scale(175)">
                  <stop stopColor="#1D4ED8" />
                  <stop offset="1" stopColor="#020617" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="arcBlueBottom" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(42 420) rotate(90) scale(165)">
                  <stop stopColor="#1E40AF" />
                  <stop offset="1" stopColor="#020617" stopOpacity="0" />
                </radialGradient>
              </defs>
            </svg>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="absolute right-4 top-4 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-[#0a1020] text-muted-foreground transition-colors hover:border-white/30 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10">
              <div className="mb-6 flex flex-col items-center text-center">
                <BrandCubeLogo className="mb-3 h-9 w-9" />
                <h2 id="quick-auth-title" className="font-display text-2xl font-bold tracking-tight text-white">
                  Sign In
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Save datasets, trace runs, and scaling benchmarks to your lab workspace
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="quick-email" className="sr-only">
                    Email or username
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="quick-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className="h-11 w-full rounded-full border border-blue-400/25 bg-[#080d1a]/92 pl-11 pr-4 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-cyan-400"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="quick-pass" className="sr-only">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="quick-pass"
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="h-11 w-full rounded-full border border-blue-400/25 bg-[#080d1a]/92 pl-11 pr-11 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-cyan-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between px-1 text-xs text-slate-300">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="h-3.5 w-3.5 accent-cyan-400"
                    />
                    <span>Remember me</span>
                  </label>
                  <Link href="/auth/login" onClick={onClose} className="text-cyan-400 hover:underline">
                    Full portal
                  </Link>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-[#d95f43]/45 bg-[#231514]/90 px-3.5 py-2.5 text-xs text-[#f19b85]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-[#d95f43]" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-slate-950 transition-all hover:bg-cyan-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing In...
                    </>
                  ) : (
                    <>
                      {submitted ? "Session Ready" : "Login"}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-slate-400">
                Don&apos;t have an account?{" "}
                <Link href="/auth/signup" onClick={onClose} className="font-semibold text-white hover:text-cyan-300">
                  Register
                </Link>
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
