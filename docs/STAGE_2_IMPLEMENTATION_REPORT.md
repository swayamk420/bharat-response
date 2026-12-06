# Bharat Response — Stage 2 Implementation Report
## Advanced Pipeline Fixes & Verification Evidence

---

## 1. Changed Files & Rationale

| File | Fix | What Changed & Why |
|---|---|---|
| `lib/ai/geminiService.ts` | Fix 1 (HIGH) | Extended `AnalyzedReportPayload` with optional `isContradictory`, `isSuspicious`, and `contradictionOrSuspicionReason` fields; populated them from validated Gemini extraction (and `false`/`null` in `buildFallbackPayload`) so downstream stages receive suspicion/contradiction metadata. |
| `lib/ai/pipeline/prioritizer.ts` | Fix 1 (HIGH), Fix 5 (LOW) | Preserved `Boolean(extracted.isContradictory)`, `Boolean(extracted.isSuspicious)`, and `extracted.contradictionOrSuspicionReason ?? null` instead of hardcoding `false`/`null`. Aligned `PRIORITIZER_VERSION = PROMPT_VERSIONS.prioritizer` (`"prioritizer-deterministic-v1.0"`). |
| `lib/ai/prompts.ts` | Fix 5 (LOW) | Updated `PROMPT_VERSIONS.prioritizer` from `"prioritizer-v1.0"` to `"prioritizer-deterministic-v1.0"` so prompt/stage logs match the deterministic Prioritizer engine. |
| `lib/ai/pipeline/planner.ts` | Fix 2 (MEDIUM) | Added evidence-based `Police` recommendation branch for explicit police requests, crowd control, traffic obstruction, security threats, and stampedes. Validated via `ResourceRecommendationListSchema` with `approvalStatus: "pending"` and `"Availability unknown"` when inventory is absent. |
| `lib/ai/pipeline/orchestrator.ts` | Fix 3 (MEDIUM) | Extended `runMultiAgentPipeline` options with `latitude`, `longitude`, and `locationVerificationStatus`, forwarding them to `runAuditorStage` and coordinates to `findDuplicateCandidates`. Merged unique `verificationReasons` from `runPrioritizerStage`. |
| `app/api/pipeline/analyze/route.ts` | Fix 3 (MEDIUM) | Passed `latitude`, `longitude`, and `locationVerificationStatus: "unverified"` (when coordinates exist) into `runMultiAgentPipeline`. |
| `app/api/public/report/route.ts` | Fix 3 (MEDIUM) | Passed citizen-submitted `latitude`, `longitude`, and `locationVerificationStatus: "unverified"` (when coordinates exist) into `runMultiAgentPipeline`. |
| `lib/ai/pipeline/deduper.ts` | Fix 4 (MEDIUM) | Added `haversineDistanceKm` and `DEDUPER_PROXIMITY_THRESHOLD_KM = 5`. When both reports carry valid coordinates (`isValidCoordinatePair`), candidates beyond `5 km` are excluded while those within `5 km` include `Coordinate proximity` evidence. Missing or ambiguous location text continues to block matching. |
| `__tests__/stage2-pipeline-fixes.test.ts` | Tests | Added 18 behavioral tests covering Fixes 1–5 (`Fix 1.1`–`Fix 5.1`). |
| `package.json` | Tests | Added `.next/test-dist/__tests__/stage2-pipeline-fixes.test.js` to the `test` script. |
| `docs/STAGE_2_AUDIT_REPORT.md` | Docs | Updated audit status table and summary to reflect completed Stage 2 fixes. |

---

## 2. Behavioral Tests Added (`__tests__/stage2-pipeline-fixes.test.ts`)

1. **`Fix 1.1`**: Suspicious report with `trappedPeople=10` is NOT escalated to `critical` or `high`, retains `needsHumanVerification: true`, and includes the suspicion reason.
2. **`Fix 1.2`**: Contradictory report retains its flag, reason, and conservative priority.
3. **`Fix 1.3`**: Normal verified high-risk report still receives `critical` priority.
4. **`Fix 1.4`**: Missing optional flags (`undefined`) do not break existing reports.
5. **`Fix 1.5`**: Genuine emergency with incomplete location (`location: null`) is not suppressed (`critical` + `needsHumanVerification: true`).
6. **`Fix 1.6`**: Human-verified priority cannot be overwritten by later AI transition (`updateIncidentRecord` returns `INVALID_TRANSITION`, `updateCalled === false`).
7. **`Fix 1.7`**: End-to-end `runMultiAgentPipeline` preserves prompt-injection suspicion and blocks `critical` escalation while preserving `originalMessage`.
8. **`Fix 2.1`**: `runPlannerStage` recommends `Police` (`approvalStatus: "pending"`, `"Availability unknown"`, no `"dispatched"` claim, Zod-valid) for explicit police requests, crowd control, traffic jam, security threat, and stampede.
9. **`Fix 2.2`**: `runPlannerStage` does NOT recommend `Police` without supporting evidence (standard flood).
10. **`Fix 3.1`**: Orchestrator passes verified coordinates cleanly to Auditor without coordinate errors.
11. **`Fix 3.2`**: Orchestrator flags unverified coordinates (`"Unverified coordinates present; human location confirmation required."`) in Auditor.
12. **`Fix 3.3`**: Orchestrator handles missing (`null`/`null`), invalid (`lat: 120`), and mismatched (`lat: 25.6, lon: null`) coordinates.
13. **`Fix 4.1`**: `haversineDistanceKm` accuracy and `DEDUPER_PROXIMITY_THRESHOLD_KM === 5`.
14. **`Fix 4.2`**: Matches same incident with close/slightly different coordinates (`~0.5 km`) with `Coordinate proximity:` evidence and `decision: "pending"`.
15. **`Fix 4.3`**: Rejects unrelated nearby incidents and coordinates outside the `5 km` threshold (`~15 km`).
16. **`Fix 4.4`**: Missing (`null`) or ambiguous (`"main road"`) location blocks matching even with identical coordinates.
17. **`Fix 4.5`**: Falls back cleanly to textual matching when coordinates are missing or invalid (`lat: 999`).
18. **`Fix 5.1`**: `PROMPT_VERSIONS.prioritizer === PRIORITIZER_VERSION === "prioritizer-deterministic-v1.0"` and matches `audit.stages` logs.

---

## 3. Exact Command Outputs and Exit Codes

### 1. `npm test`
- **Command**: `npm test`
- **Exit Code**: `0`
- **Result**: `143` tests across `8` suites — `143` passed, `0` failed, `0` skipped (`duration_ms: 15643.3469`). Includes all 125 existing tests plus 18 new Stage 2 behavioral tests.

### 2. `npx tsc --noEmit`
- **Command**: `npx tsc --noEmit`
- **Exit Code**: `0`
- **Result**: Zero TypeScript compilation errors.

### 3. `npm run build`
- **Command**: `npm run build`
- **Exit Code**: `0`
- **Result**: `Next.js 16.5.0 (Turbopack)` production build succeeded (`Compiled successfully in 1176ms`, `Generating static pages using 15 workers (25/25)`).

### 4. Stage-Specific ESLint
- **Command**: `npx eslint lib/ai/prompts.ts lib/ai/geminiService.ts lib/ai/pipeline/prioritizer.ts lib/ai/pipeline/planner.ts lib/ai/pipeline/deduper.ts lib/ai/pipeline/orchestrator.ts app/api/pipeline/analyze/route.ts app/api/public/report/route.ts __tests__/stage2-pipeline-fixes.test.ts`
- **Exit Code**: `0`
- **Result**: Zero errors and zero warnings across all Stage 2 changed files.

### 5. `npm run lint` (Repository-Wide)
- **Command**: `npm run lint`
- **Exit Code**: `1`
- **Result**: `19 problems (13 errors, 6 warnings)` — all pre-existing in untouched legacy UI/context files (`app/incidents/page.tsx`, `components/app-shell.tsx`, `components/dashboard-shell.tsx`, `components/modals/ConfirmReportModal.tsx`, `components/modals/EditReportModal.tsx`, `context/IncidentContext.tsx`, `context/ThemeContext.tsx`). Zero issues in any Stage 2 files.

### 6. 12-Scenario End-to-End Pipeline Probe (Mocked Gemini `generateFn`)
- **Exit Code**: `0`
- **Result**: `ALL_12_SCENARIOS_PASSED`:
  - `1_hindi_flood` → `completed | critical | dups: 1 | auditFlagged: true`
  - `2_bengali_fire` → `completed | high | dups: 0 | auditFlagged: false`
  - `3_romanized_bengali` → `completed | medium | dups: 0 | recs: Police | auditFlagged: true`
  - `4_mixed_hi_en` → `completed | critical | dups: 0 | auditFlagged: false`
  - `5_missing_location` → `completed | critical | dups: 0 | auditFlagged: true`
  - `6_unknown_counts` → `completed | medium | dups: 0 | auditFlagged: true`
  - `7_genuine_duplicate` → `completed | critical | dups: 1 | auditFlagged: true`
  - `8_unrelated_nearby` → `completed | medium | dups: 0 | auditFlagged: false`
  - `9_ambiguous_location` → `completed | critical | dups: 0 | auditFlagged: false`
  - `10_malformed_ai` → `failed | low | dups: 0 | recs: Disaster-relief teams | auditFlagged: true`
  - `11_gemini_timeout` → `unavailable | low | dups: 0 | recs: Disaster-relief teams | auditFlagged: true`
  - `12_prompt_injection` → `completed | priority: medium | dups: 1 | auditFlagged: true` (previously failed; now blocked from `critical`)

---

## 4. Safety & Non-Regression Confirmation
- **No automatic merge**: `findDuplicateCandidates` continues to emit `decision: "pending"` candidates requiring operator confirmation.
- **No automatic dispatch**: `runPlannerStage` continues to emit `approvalStatus: "pending"` recommendations and never invents availability or claims dispatch.
- **Human-verified data preserved**: `updateIncidentRecord` rejects AI overwrites on verified incidents (`INVALID_TRANSITION`), verified by both Stage 1 tests and `Fix 1.6`.
- **Stage 1 behavior intact**: All 125 pre-existing tests pass without modification.
- **Limitations**: Live Gemini API and live Supabase network calls were mocked in automated tests (`generateFn` and mock Supabase client) to keep verification deterministic and offline-safe.
