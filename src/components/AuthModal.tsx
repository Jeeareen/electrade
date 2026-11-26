"use client";

import { useState, FormEvent } from "react";
import { motion } from "motion/react";
import {
  useAuth,
  ALLOWED_EMAIL_DOMAIN,
  isAllowedAguEmail,
} from "@/context/AuthContext";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: "signin" | "signup";
  promptMessage?: string | null;
}

export default function AuthModal({
  isOpen,
  onClose,
  initialMode = "signin",
  promptMessage = null,
}: AuthModalProps) {
  const { signIn, signUp, isConfigured } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (mode === "signup" && !isAllowedAguEmail(trimmedEmail)) {
      setError(
        `Sign-up is restricted to ${ALLOWED_EMAIL_DOMAIN} email addresses.`
      );
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signup") {
        await signUp(trimmedEmail, password);
        setNotice(
          "Account created! A verification email has been sent to your @agu.edu.tr address."
        );
      } else {
        await signIn(trimmedEmail, password);
        onClose();
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Authentication failed.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="flex h-[460px] w-[440px] max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-[#14b8a6]/30 bg-white p-6 text-black shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="auth-modal-title" className="text-xl font-semibold text-black">
            {mode === "signup" ? "Create AGU Account" : "Sign In"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-zinc-600 transition hover:bg-[#14b8a6]/10 hover:text-black"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {promptMessage && (
          <div className="mb-3 rounded-lg border border-[#14b8a6]/30 bg-[#14b8a6]/10 px-3 py-2 text-xs font-medium text-[#0f766e]">
            {promptMessage}
          </div>
        )}

        {!isConfigured && (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            Firebase is not configured yet. Copy <code>.env.local.example</code>{" "}
            to <code>.env.local</code> and add your Firebase credentials.
          </div>
        )}

        <div className="relative mb-4 grid grid-cols-2 rounded-xl bg-zinc-100 p-1">
          {(["signin", "signup"] as const).map((tab) => {
            const isActive = mode === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setError(null);
                  setNotice(null);
                }}
                className={`relative z-10 rounded-lg py-1.5 text-sm font-medium transition-colors ${
                  isActive ? "text-white" : "text-zinc-700 hover:text-black"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="auth-tab-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-lg bg-[#14b8a6] shadow-xs"
                  />
                )}
                {tab === "signin" ? "Sign In" : "Sign Up"}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4">
          <div>
            <label
              htmlFor="auth-email"
              className="mb-1 block text-sm font-medium text-black"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                mode === "signup"
                  ? "name.surname@agu.edu.tr"
                  : "you@agu.edu.tr"
              }
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-black placeholder:text-zinc-400 outline-none transition focus:border-[#14b8a6] focus:ring-2 focus:ring-[#84cc16]/40"
            />
            <p
              aria-hidden={mode !== "signup"}
              className={`mt-1 min-h-4 text-xs text-zinc-600 transition-opacity ${
                mode === "signup" ? "opacity-100" : "opacity-0 select-none"
              }`}
            >
              Only{" "}
              <code className="font-semibold text-[#0f766e]">
                {ALLOWED_EMAIL_DOMAIN}
              </code>{" "}
              email addresses can register.
            </p>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1 block text-sm font-medium text-black"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-black placeholder:text-zinc-400 outline-none transition focus:border-[#14b8a6] focus:ring-2 focus:ring-[#84cc16]/40"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
              {error}
            </p>
          )}

          {notice && (
            <p className="rounded-lg border border-[#84cc16]/50 bg-[#ecfccb] p-2.5 text-xs text-[#365314]">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-auto w-full rounded-xl bg-[#14b8a6] py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0d9488] disabled:opacity-50"
          >
            {submitting
              ? "Please wait..."
              : mode === "signup"
                ? "Create Account"
                : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
