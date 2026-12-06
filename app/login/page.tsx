"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Shield, AlertCircle, Sun, Moon, Eye, EyeOff } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/context/LanguageContext";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export default function OperatorLoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reasonParam = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("reason"),
    () => null
  );
  const reasonNotice =
    reasonParam === "session_expired"
      ? t.loginSessionExpired
      : reasonParam === "access_denied"
      ? t.loginAccessDenied
      : "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t.loginFailed);
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get("redirectTo");
      const safeTarget =
        redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//")
          ? redirectTo
          : "/";
      router.push(safeTarget);
      router.refresh();
    } catch {
      setError(t.loginServerUnreachable);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas-soft">
      <header className="flex h-16 items-center justify-between border-b border-hairline bg-canvas px-6">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-sm bg-primary flex items-center justify-center text-white font-bold">
            BR
          </div>
          <span className="text-lg font-semibold tracking-tight text-ink uppercase">
            {t.commonBrandName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.loginToggleTheme}
            className="p-2 text-body hover:bg-canvas-soft-2 rounded-full transition-colors"
          >
            {theme === "light" ? <Moon size={20} /> : <Sun size={20} />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-canvas rounded-md border border-hairline p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-mute">
              <Shield size={14} /> {t.commonOperatorControlRoom}
            </div>
            <h1 className="text-2xl font-semibold text-ink">{t.loginTitle}</h1>
            <p className="text-xs text-body">
              {t.loginSubtitle}
            </p>
          </div>

          {reasonNotice && !error && (
            <div className="p-3 rounded-sm bg-warning/10 border border-warning/20 text-xs text-warning flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{reasonNotice}</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-sm bg-error/10 border border-error/20 text-xs text-error flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="operator-email"
                className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
              >
                {t.loginEmailLabel}
              </label>
              <input
                id="operator-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.loginEmailPlaceholder}
                className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
              />
            </div>

            <div>
              <label
                htmlFor="operator-password"
                className="block text-xs font-medium text-mute uppercase tracking-wider mb-1"
              >
                {t.loginPasswordLabel}
              </label>
              <div className="relative">
                <input
                  id="operator-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-canvas-soft-2 border border-hairline rounded-sm p-2.5 pr-10 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t.loginHidePassword : t.loginShowPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mute hover:text-ink transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-foreground text-background text-sm font-medium py-2.5 rounded-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {isSubmitting ? t.loginSigningIn : t.signInBtn}
            </button>
          </form>

          <div className="pt-2 border-t border-hairline flex items-center justify-between text-xs">
            <Link href="/auth/reset" className="text-link hover:underline">
              {t.loginForgotPassword}
            </Link>
            <span className="text-mute font-mono">{t.loginAdminProvisioned}</span>
          </div>
        </div>
      </main>

      <footer className="border-t border-hairline bg-canvas px-4 py-3 text-center text-[11px] text-mute">
        {t.prototypeDisclaimer}
      </footer>
    </div>
  );
}
