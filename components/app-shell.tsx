"use client";

import React, { useState, useRef, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Map as MapIcon,
  ShieldCheck,
  AlertTriangle,
  Bell,
  Activity,
  Menu,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { translateRole } from "@/lib/i18n/translations";
import { useTheme } from "@/context/ThemeContext";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Sun, Moon, LogOut } from "lucide-react";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    notifications,
    dbStatus,
    dbError,
    mutationError,
    clearMutationError,
    hasLocalStorageToMigrate,
    isMigrating,
    migrationResult,
    runLocalStorageMigration,
    dismissMigrationBanner,
    markNotificationRead,
    markAllRead,
    deleteNotification,
    clearAllNotifications,
    clearDemoNotifications
  } = useEmergency();
  const hasDemoNotifications = notifications.some(n => n.isDemo);
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authState, setAuthState] = useState<"loading" | "authorized" | "denied">("loading");
  const [operatorInfo, setOperatorInfo] = useState<{ email: string; role: string } | null>(null);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.replace("/login?reason=session_expired");
          return;
        }
        if (res.status === 403) {
          setAuthState("denied");
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data?.operator && active) {
            setOperatorInfo({
              email: data.operator.email,
              role: data.operator.role
            });
            setAuthState("authorized");
            return;
          }
        }
        router.replace("/login");
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleLogout = async () => {
    setAuthState("loading");
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  };
  const unread = notifications.filter(n => !n.read).length;
  const color = (l: string) => l === 'critical' ? 'bg-error' : l === 'warning' ? 'bg-warning' : 'bg-info';

  const navItems = [
    { href: "/", label: t.navDashboard, icon: LayoutDashboard },
    { href: "/reports", label: t.navReports, icon: FileText },
    { href: "/incidents", label: t.navIncidents, icon: AlertTriangle },
    { href: "/operations", label: t.navOperations, icon: Activity },
    { href: "/map", label: t.navMap, icon: MapIcon },
    { href: "/trust", label: t.navTrust, icon: ShieldCheck }
  ];

  if (authState === "loading") {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-canvas-soft">
        <div className="rounded-md border border-hairline bg-canvas px-6 py-5 text-center space-y-2 shadow-sm">
          <p className="text-xs font-mono uppercase tracking-wider text-mute">
            {t.commonOperatorControlRoom}
          </p>
          <p className="text-sm font-medium text-ink">{t.shellVerifyingSession}</p>
        </div>
      </div>
    );
  }

  if (authState === "denied") {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-canvas-soft p-6">
        <div className="max-w-md w-full rounded-md border border-error/30 bg-canvas p-6 text-center space-y-4 shadow-sm">
          <p className="text-xs font-mono uppercase tracking-wider text-error">
            {t.shellAccessDeniedCode}
          </p>
          <h1 className="text-lg font-semibold text-ink">
            {t.shellAccessDeniedTitle}
          </h1>
          <p className="text-xs text-body">
            {t.shellAccessDeniedDesc}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full bg-foreground text-background text-sm font-medium py-2 rounded-sm hover:opacity-90 transition-opacity"
          >
            {t.shellSignOutReturn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full flex-col bg-canvas-soft overflow-hidden">
      <nav className="flex h-16 w-full items-center justify-between border-b border-hairline bg-canvas px-3 sm:px-6 sticky top-0 z-50">
        <div className="flex items-center gap-2 sm:gap-4 lg:gap-8 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label={t.shellOpenNavMenu}
            aria-expanded={mobileMenuOpen}
            aria-controls="operator-mobile-drawer"
            className="lg:hidden p-2 -ml-1 text-body hover:text-ink hover:bg-canvas-soft-2 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-ink shrink-0"
          >
            <Menu size={20} />
          </button>

          <Link href="/" className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-sm bg-primary flex items-center justify-center text-white font-bold shrink-0">
              BR
            </div>
            <span className="text-sm sm:text-lg font-semibold tracking-tight text-ink uppercase truncate">
              {t.commonBrandName}
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-1">
            {navItems.map(item => (
              <NavLink key={item.href} href={item.href} active={pathname === item.href}>
                <item.icon size={16} />
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>
          <div ref={ref} className="relative">
            <button
              type="button"
              onClick={() => setOpen(o=>!o)}
              className="p-2 text-body hover:bg-canvas-soft-2 rounded-full transition-colors relative"
              aria-label={t.shellNotifications}
              aria-expanded={open}
              aria-haspopup="true"
            >
              <Bell size={20} />
              {mounted && unread > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-error text-white text-[10px] flex items-center justify-center">{unread}</span>
              )}
            </button>
            {open && (
              <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-lg border border-hairline bg-canvas shadow-lg z-50">
                <div className="flex items-center justify-between p-3 border-b border-hairline">
                  <span className="font-semibold text-ink">{t.shellNotifications}</span>
                  <div className="flex gap-2 text-xs">
                    {hasDemoNotifications && (
                      <button type="button" onClick={clearDemoNotifications} className="text-body hover:text-ink">{t.shellClearDemo}</button>
                    )}
                    <button type="button" onClick={markAllRead} className="text-body hover:text-ink">{t.shellMarkAllRead}</button>
                    <button type="button" onClick={clearAllNotifications} className="text-body hover:text-ink">{t.shellClearAll}</button>
                  </div>
                </div>
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-mute text-sm">{t.shellNoNotifications}</div>
                ) : (
                  <ul>
                    {notifications.slice().sort((a,b)=> new Date(b.timestamp).getTime()-new Date(a.timestamp).getTime()).map(n => (
                      <li key={n.id} className={`p-3 border-b border-hairline cursor-pointer hover:bg-canvas-soft-2 ${n.read?'opacity-60':''}`} onClick={() => { markNotificationRead(n.id); if (n.relatedType==='incident') router.push('/incidents'); else router.push('/reports'); setOpen(false); }}>
                        <div className="flex items-start gap-2">
                          <span className={`mt-1 h-2 w-2 rounded-full ${color(n.level)}`} />
                          <div className="flex-1">
                            <div className={`text-sm ${n.read?'':'font-bold'} text-ink flex items-center gap-1.5 flex-wrap`}>
                              <span>{n.title}</span>
                              {n.isDemo && (
                                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-canvas-soft-2 text-mute border border-hairline">
                                  {t.shellDemoBadge}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-body">{n.description}</div>
                            <div className="text-xs text-mute mt-1">{new Date(n.timestamp).toLocaleString()}{n.relatedId?` · ${n.relatedId}`:''}</div>
                          </div>
                          <button onClick={(e)=>{e.stopPropagation(); deleteNotification(n.id);}} className="text-xs text-mute hover:text-error">✕</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <button
            onClick={toggleTheme}
            aria-label={theme === "light" ? t.shellSwitchToDark : t.shellSwitchToLight}
            title={theme === "light" ? t.shellSwitchToDark : t.shellSwitchToLight}
            className="p-2 text-body hover:bg-canvas-soft-2 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-ink"
          >
            {theme === "light" ? <Moon size={20} /> : <Sun size={20} />}
          </button>
          <div className="h-8 w-8 rounded-full bg-canvas-soft-2 border border-hairline flex items-center justify-center text-xs font-medium text-body uppercase">
            {operatorInfo?.email ? operatorInfo.email.slice(0, 2) : "OP"}
          </div>
          <div className="hidden lg:block">
            <p className="text-sm font-medium text-ink">
              {operatorInfo?.email || t.shellAuthenticatedOperator}
            </p>
            <p className="text-xs text-mute leading-none uppercase font-mono">
              {translateRole(t, operatorInfo?.role)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title={t.shellSignOut}
            aria-label={t.shellSignOut}
            className="p-2 text-body hover:text-error hover:bg-canvas-soft-2 rounded-full transition-colors"
          >
            <LogOut size={18} />
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            id="operator-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t.shellOpenNavMenu}
            className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-canvas border-r border-hairline shadow-xl flex flex-col z-10"
          >
            <div className="flex h-16 items-center justify-between px-4 border-b border-hairline">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2"
              >
                <div className="h-8 w-8 rounded-sm bg-primary flex items-center justify-center text-white font-bold">
                  BR
                </div>
                <span className="text-base font-semibold tracking-tight text-ink uppercase">
                  {t.commonBrandName}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={t.shellCloseNavMenu}
                className="p-2 text-body hover:text-ink hover:bg-canvas-soft-2 rounded-sm transition-colors focus:outline-none focus:ring-2 focus:ring-ink"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm transition-colors",
                      active
                        ? "bg-canvas-soft-2 text-ink font-semibold border-l-2 border-ink"
                        : "text-body hover:bg-canvas-soft-2 hover:text-ink font-medium"
                    )}
                  >
                    <item.icon size={18} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="border-t border-hairline p-4 space-y-3 bg-canvas-soft">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono uppercase text-mute">
                  {t.languageLabel}
                </span>
                <LanguageSwitcher />
              </div>
              <div className="text-xs">
                <p className="font-medium text-ink truncate">
                  {operatorInfo?.email || t.shellAuthenticatedOperator}
                </p>
                <p className="text-[11px] text-mute uppercase font-mono">
                  {translateRole(t, operatorInfo?.role)}
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="mx-auto max-w-7xl">
            {dbStatus === "unavailable" && dbError && (
              <div className="mb-4 rounded-sm border border-warning/30 bg-warning/10 px-4 py-2.5 text-xs text-ink flex items-center justify-between gap-4">
                <span>
                  <strong>{t.shellDbNotice}:</strong> {dbError}
                </span>
                <span className="font-mono text-[10px] text-mute shrink-0">{t.shellLocalFallbackActive}</span>
              </div>
            )}
            {mutationError && (
              <div
                role="alert"
                className="mb-4 rounded-sm border border-error/30 bg-error/10 px-4 py-2.5 text-xs text-ink flex items-center justify-between gap-4"
              >
                <span>{mutationError}</span>
                <button
                  type="button"
                  onClick={clearMutationError}
                  className="font-mono text-[10px] text-error underline shrink-0 cursor-pointer"
                >
                  {t.commonClose}
                </button>
              </div>
            )}
            {dbStatus === "connected" && (hasLocalStorageToMigrate || migrationResult) && (
              <div className="mb-4 rounded-sm border border-hairline bg-canvas px-4 py-2.5 text-xs text-ink flex flex-wrap items-center justify-between gap-3">
                {migrationResult ? (
                  <span>
                    <strong>{t.shellMigrationComplete}:</strong> {t.navReports} ({migrationResult.reports.imported}/{migrationResult.reports.skipped}/{migrationResult.reports.failed}) · {t.shellNotifications} ({migrationResult.notifications.imported}/{migrationResult.notifications.skipped}/{migrationResult.notifications.failed})
                  </span>
                ) : (
                  <span>
                    {t.shellMigrationDetected}
                  </span>
                )}
                <div className="flex items-center gap-2">
                  {!migrationResult && (
                    <button
                      type="button"
                      disabled={isMigrating}
                      onClick={() => { void runLocalStorageMigration(); }}
                      className="px-3 py-1 rounded-sm bg-foreground text-background font-medium hover:opacity-90 disabled:opacity-50"
                    >
                      {isMigrating ? t.shellMigrating : t.shellImportSupabase}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={dismissMigrationBanner}
                    className="px-2 py-1 text-mute hover:text-ink"
                  >
                    {t.shellDismiss}
                  </button>
                </div>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
      <footer className="border-t border-hairline bg-canvas px-4 py-2 text-center text-[11px] text-mute">
        {t.prototypeDisclaimer}
      </footer>
    </div>
  );
}

function NavLink({ href, children, active = false }: { href: string, children: React.ReactNode, active?: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-colors",
        active
          ? "bg-canvas-soft-2 text-ink"
          : "text-body hover:bg-canvas-soft-2 hover:text-ink"
      )}
    >
      {children}
    </Link>
  );
}