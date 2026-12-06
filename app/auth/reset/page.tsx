"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound, CheckCircle2, AlertCircle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export default function PasswordRecoveryPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<{ type: "idle" | "success" | "error"; text: string }>({
    type: "idle",
    text: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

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
          text:
            data.message ||
            t.resetSuccessDefault
        });
      }
    } catch {
      setStatus({ type: "error", text: t.resetServerUnreachable });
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
            <h1 className="text-xl font-semibold text-ink">{t.resetTitle}</h1>
            <p className="text-xs text-body mt-1">
              {t.resetSubtitle}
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

        <form onSubmit={handleRequestReset} className="space-y-4">
          <div>
            <label htmlFor="reset-operator-email" className="block text-xs font-medium text-mute uppercase tracking-wider mb-1">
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

        <div className="pt-2 border-t border-hairline text-xs">
          <Link href="/login" className="text-link hover:underline">
            {t.resetBackToLogin}
          </Link>
        </div>
      </div>
    </div>
  );
}
