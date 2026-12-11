import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { clearOperatorLocalStorage } from "../context/emergencyHelpers";

describe("Phase B — Operator Logout LocalStorage Privacy", () => {
  it("clearOperatorLocalStorage removes both report and notification keys", () => {
    const store = new Map<string, string>([
      ["bharat_response_reports", JSON.stringify([{ id: "REP-1", originalMessage: "PII text" }])],
      ["bharat_response_notifications", JSON.stringify([{ id: "NOT-1", title: "Alert" }])],
      ["bharat_response_theme", "dark"]
    ]);

    const prevWindow = (globalThis as unknown as { window?: unknown }).window;
    const prevLocalStorage = (globalThis as unknown as { localStorage?: unknown }).localStorage;

    (globalThis as unknown as { window: unknown }).window = {};
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: (idx: number) => Array.from(store.keys())[idx] ?? null,
      get length() {
        return store.size;
      }
    };

    try {
      clearOperatorLocalStorage();
      assert.equal(store.has("bharat_response_reports"), false);
      assert.equal(store.has("bharat_response_notifications"), false);
      assert.equal(store.get("bharat_response_theme"), "dark");
    } finally {
      (globalThis as unknown as { window?: unknown }).window = prevWindow;
      (globalThis as unknown as { localStorage?: unknown }).localStorage = prevLocalStorage;
    }
  });

  it("AppShell calls clearOperatorCache on logout and EmergencyContext disables hydration flag", () => {
    const shellSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "app-shell.tsx"),
      "utf8"
    );
    assert.match(shellSrc, /clearOperatorCache\(\)/);

    const ctxSrc = fs.readFileSync(
      path.join(process.cwd(), "context", "EmergencyContext.tsx"),
      "utf8"
    );
    assert.match(ctxSrc, /hasHydratedLocalRef\.current\s*=\s*false/);
    assert.match(ctxSrc, /clearOperatorLocalStorage\(\)/);

    const syncSrc = fs.readFileSync(
      path.join(process.cwd(), "context", "useOperatorSync.ts"),
      "utf8"
    );
    assert.match(syncSrc, /if\s*\(isIsolatedOperatorRoute\(\)\)\s*\{[\s\S]*hasHydratedLocalRef\.current\s*=\s*false/);
  });
});
