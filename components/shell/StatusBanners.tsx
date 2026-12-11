"use client";

import React from "react";
import { useEmergency } from "@/context/EmergencyContext";
import { useLanguage } from "@/context/LanguageContext";

/**
 * Renders DB fallback notices, mutation error alerts, and localStorage migration banners.
 */
export function StatusBanners() {
  const {
    dbStatus,
    dbError,
    mutationError,
    clearMutationError,
    hasLocalStorageToMigrate,
    isMigrating,
    migrationResult,
    runLocalStorageMigration,
    dismissMigrationBanner
  } = useEmergency();
  const { t } = useLanguage();

  return (
    <>
      {dbStatus === "unavailable" && dbError && (
        <div className="mb-4 rounded-sm border border-warning/30 bg-warning/10 px-4 py-2.5 text-xs text-ink flex items-center justify-between gap-4">
          <span>
            <strong>{t.shellDbNotice}:</strong> {dbError}
          </span>
          <span className="font-mono text-[10px] text-mute shrink-0">
            {t.shellLocalFallbackActive}
          </span>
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
              <strong>{t.shellMigrationComplete}:</strong> {t.navReports} (
              {migrationResult.reports.imported}/{migrationResult.reports.skipped}/
              {migrationResult.reports.failed}) · {t.shellNotifications} (
              {migrationResult.notifications.imported}/{migrationResult.notifications.skipped}/
              {migrationResult.notifications.failed})
            </span>
          ) : (
            <span>{t.shellMigrationDetected}</span>
          )}
          <div className="flex items-center gap-2">
            {!migrationResult && (
              <button
                type="button"
                disabled={isMigrating}
                onClick={() => {
                  void runLocalStorageMigration();
                }}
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
    </>
  );
}
