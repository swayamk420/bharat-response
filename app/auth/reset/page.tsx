"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, CheckCircle2, AlertCircle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function PasswordRecoveryPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [mode, setMode] = useState<"request" | "update">("request");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<{ type: "idle" | "success" | "error"; text: string }>({
    type: "idle",
    text: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    let active = true;
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && active) {
        setMode("update");
        setStatus({ type: "idle", text: "" });
      }
    });

    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const hasRecoveryHash = window.location.hash.includes("type=recovery");

    if (code) {
      void supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
        if (!active) return;
        if (error) {
          setStatus({
            type: "error",
            text: "Recovery link is invalid or expired. Please request a new reset link."
          });
        } else {
          setMode("update");
          setStatus({ type: "idle", text: "" });
        }
      });
    } else if (hasRecoveryHash) {
      queueMicrotask(() => {
        if (active) setMode("update");
      });
    }

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setStatus({ type: "idle", text: "" });

    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ type: "error", text: data.error || t.resetFailed });
      } else {
        setStatus({
          type: "success",
          text: data.message || t.resetSuccessDefault
        });
      }
    } catch {
      setStatus({ type: "error", text: t.resetServerUnreachable });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setStatus({ type: "idle", text: "" });

    if (newPassword.length < 8) {
      setStatus({ type: "error", text: "Password must be at least 8 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus({ type: "error", text: "Passwords do not match." });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setStatus({ type: "error", text: "Authentication service is not configured." });
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setStatus({ type: "error", text: error.message || "Unable to update password." });
      } else {
        await supabase.auth.signOut().catch(() => {});
        setStatus({
          type: "success",
          text: "Password updated successfully. Redirecting to sign in..."
        });
        setTimeout(() => {
          router.replace("/login");
        }, 1200);
      }
    } catch {
      setStatus({ type: "error", text: "Unable to update password. Please retry." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas-soft p-6">
      <div className="w-full max-w-md bg-canvas rounded-md border border-hairline p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-mute mb-1">
              <KeyRound size={14} /> {t.resetEyebrow}
            </div>
            <h1 className="text-xl font-semibold text-ink">
              {mode === "update" ? "Set New Password" : t.resetTitle}
            </h1>
            <p className="text-xs text-body mt-1">
              {mode === "update"
                ? "Enter a new password (minimum 8 characters) for your operator account."
                : t.resetSubtitle}
            </p>
          </div>
          <LanguageSwitcher />
        </div>

        {status.type !== "idle" && (
          <div
            className={
              status.type === "success"
                ? "p-3 rounded-sm bg-success/10 border border-success/20 text-xs text-success flex items-center gap-2"
                : "p-3 rounded-sm bg-error/10 border border-error/20 text-xs text-error flex items-center gap-2"
            }
          >
            {status.type === "success" ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            <span>{status.text}</span>
          </div>
        )}

        {mode === "update" ? (
          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <label
                htmlFor="reset-new-password"
                className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
              >
                New Password
              </label>
              <input
                id="reset-new-password"
                name="newPassword"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              />
            </div>
            <div>
              <label
                htmlFor="reset-confirm-password"
                className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
              >
                Confirm Password
              </label>
              <input
                id="reset-confirm-password"
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-foreground text-background text-sm font-medium py-2.5 rounded-sm hover:opacity-90 disabled:opacity-50"
            >
              {isSubmitting ? "Updating..." : "Update Password"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div>
              <label
                htmlFor="reset-operator-email"
                className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
              >
                {t.loginEmailLabel}
              </label>
              <input
                id="reset-operator-email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.loginEmailPlaceholder}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-foreground text-background text-sm font-medium py-2.5 rounded-sm hover:opacity-90 disabled:opacity-50"
            >
              {isSubmitting ? t.resetSending : t.resetSendLink}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-hairline text-xs">
          <Link href="/login" className="text-link hover:underline">
            {t.resetBackToLogin}
          </Link>
        </div>
      </div>
    </div>
  );
}
