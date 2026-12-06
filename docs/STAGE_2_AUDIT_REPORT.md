# Bharat Response — Stage 2 Audit Report
## Advanced Requirements & Multi-Agent Pipeline Validation

---

## 1. Executive Summary
The 5-agent pipeline (`Extractor → Prioritizer → Deduper → Planner → Auditor`) is modular, Zod-validated, and enforces strict non-auto-merge, non-auto-dispatch, and human-verified overwrite protection.

> **Post-Implementation Reconciliation:** All 5 findings identified during the initial Stage 2 audit (1 HIGH, 3 MEDIUM, 1 LOW) have been resolved, implemented, and verified. Full implementation details, changed files, and verification evidence are documented in [STAGE_2_IMPLEMENTATION_REPORT.md](file:///c:/Users/Admin/Downloads/bharatresponse/docs/STAGE_2_IMPLEMENTATION_REPORT.md) (`143/143` automated tests passing, `ALL_12_SCENARIOS_PASSED`).

---

## 2. Architecture and Actual Agent Execution Flow
`Citizen Message` →
1. **Extractor** (`runExtractorStage` → `analyzeCitizenReport` via Gemini + `GeminiExtractionSchema` + `evaluatePriorityAndVerification`, preserving `isContradictory`, `isSuspicious`, and `contradictionOrSuspicionReason`)
2. **Prioritizer** (`runPrioritizerStage` → `evaluatePriorityAndVerification` deterministic rules with preserved suspicion/contradiction flags)
3. **Deduper** (`findDuplicateCandidates` → clear-location + type + 24h window + token Jaccard + Haversine `<= 5 km` coordinate proximity when valid coordinates exist; never auto-merges)
4. **Planner** (`runPlannerStage` → `ResourceRecommendationListSchema` including `Police` support; all items `approvalStatus: "pending"`)
5. **Auditor** (`runAuditorStage` → checks missing info, numeric contradictions, low confidence, unsupported claims, coordinate validity/verification status, and stage failures)
6. **Operator Review & Persistence** (`POST /api/pipeline/analyze` or `POST /api/public/report` → `incidents`, `incident_duplicate_candidates`, `resource_recommendations`, `ai_processing_logs`, `verification_logs`)

---

## 3. File Paths for Each Agent
- **Orchestrator**: `lib/ai/pipeline/orchestrator.ts`
- **Agent 1 — Extractor**: `lib/ai/pipeline/extractor.ts`, `lib/ai/geminiService.ts`, `lib/ai/prompts.ts`, `lib/ai/schema.ts`
- **Agent 2 — Prioritizer**: `lib/ai/pipeline/prioritizer.ts`, `lib/ai/priorityEngine.ts`
- **Agent 3 — Deduper**: `lib/ai/pipeline/deduper.ts`
- **Agent 4 — Planner**: `lib/ai/pipeline/planner.ts`
- **Agent 5 — Auditor**: `lib/ai/pipeline/auditor.ts`
- **API & Persistence**: `app/api/pipeline/analyze/route.ts`, `app/api/public/report/route.ts`, `app/api/incidents/[id]/duplicates/route.ts`, `app/api/incidents/[id]/resources/route.ts`, `lib/supabase/dbService.ts`
- **Operator UI**: `app/operations/page.tsx`, `components/operations/DuplicateReviewPanel.tsx`, `ResourceRecommendationsPanel.tsx`, `AiPipelinePanel.tsx`, `AuditLogsPanel.tsx`

---

## 4. Requirement-by-Requirement Status

| Area / Requirement | Status | Evidence |
|---|---|---|
| Extractor: Multilingual + null unknowns + Zod + fallbacks | **IMPLEMENTED AND VERIFIED** | `gemini-phase2.test.js` (20 tests), 12-scenario probe scenarios 1–6, 10–11 |
| Prioritizer: 4 levels + explanation + conservative missing info | **IMPLEMENTED AND VERIFIED** | `stage1-core-closure.test.js` + 12-scenario probe |
| Prioritizer: Suspicious / contradictory preservation across Stage 2 | **IMPLEMENTED AND VERIFIED** | Fixed in `lib/ai/pipeline/prioritizer.ts` & `lib/ai/geminiService.ts`; verified by `Fix 1.1`–`Fix 1.7` and `12_prompt_injection` (`priority: medium`, `auditFlagged: true`) |
| Prioritizer: Do not overwrite human-confirmed priority | **IMPLEMENTED AND VERIFIED** | `stage1-core-closure.test.js` & `Fix 1.6` (`INVALID_TRANSITION`) |
| Deduper: Clear location + type + time + description, never auto-merges | **IMPLEMENTED AND VERIFIED** | `phase4-operations.test.js` D1–D5; 12-scenario probe scenarios 7–9 |
| Deduper: Coordinate proximity when coordinates exist | **IMPLEMENTED AND VERIFIED** | Haversine `<= 5 km` (`DEDUPER_PROXIMITY_THRESHOLD_KM`) added in `lib/ai/pipeline/deduper.ts`; verified by `Fix 4.1`–`Fix 4.5` |
| Planner: Ambulance, medical, fire, rescue, boats, food, water, shelter | **IMPLEMENTED AND VERIFIED** | `phase4-operations.test.js` R1–R2; 12-scenario probe scenarios 1–8 |
| Planner: Police resource recommendations | **IMPLEMENTED AND VERIFIED** | Added `Police` branch in `lib/ai/pipeline/planner.ts`; verified by `Fix 2.1`–`Fix 2.2` & `3_romanized_bengali` |
| Planner: Never auto-dispatches; requires operator approval | **IMPLEMENTED AND VERIFIED** | All generated items `approvalStatus: "pending"`; `auditor.ts:86-93` flags non-pending or `"dispatched"` claims |
| Auditor: Schema/evidence/contradiction/failure checks | **IMPLEMENTED AND VERIFIED** | `phase4-operations.test.js` P3; 12-scenario probe scenarios 3, 5, 10, 11 |
| Auditor: Coordinate verification check in orchestrator | **IMPLEMENTED AND VERIFIED** | `orchestrator.ts`, `api/pipeline/analyze`, and `api/public/report` pass `latitude`, `longitude`, `locationVerificationStatus`; verified by `Fix 3.1`–`Fix 3.3` |

---

## 5. Prompt Versioning Evidence
- **LLM Prompt Module (`lib/ai/prompts.ts`)**: `EXTRACTOR_SYSTEM_INSTRUCTION` and `buildExtractorUserPrompt(maskedMessage)` are stored separately from `geminiService.ts`, wrapped in `<untrusted_citizen_message>` tags, with `PROMPT_VERSIONS.extractor = "extractor-v1.1"`.
- **Deterministic Agents (2–5)**: Versioned via exported constants (`PRIORITIZER_VERSION = PROMPT_VERSIONS.prioritizer = "prioritizer-deterministic-v1.0"`, `DEDUPER_VERSION = "deduper-v1.0"`, `PLANNER_VERSION = "planner-v1.0"`, `AUDITOR_VERSION = "auditor-v1.0"`). `PROMPT_VERSIONS.prioritizer` and `PRIORITIZER_VERSION` are aligned and consistently recorded in `pipelineAudit.stages` (`Fix 5.1`).

---

## 6. Inter-Agent Schema and Data Contracts
- **Stage 1 → Stage 2**: `AnalyzedReportPayload` (`lib/ai/geminiService.ts`) includes optional `isContradictory`, `isSuspicious`, and `contradictionOrSuspicionReason` fields validated by `GeminiExtractionSchema` (`lib/ai/schema.ts`), and `runPrioritizerStage` (`lib/ai/pipeline/prioritizer.ts`) preserves these flags during re-validation.
- **Stage 3**: `findDuplicateCandidates` accepts `Pick<Report, "id" | "originalMessage" | "location" | "incidentType" | "createdAt" | "evidence"> & Partial<Pick<Report, "latitude" | "longitude">>` and outputs `DuplicateCandidate[]` (`decision: "pending"`).
- **Stage 4**: `runPlannerStage` accepts `PlannerInput` and validates output against `ResourceRecommendationListSchema` (Zod), including the `Police` branch.
- **Stage 5**: `runAuditorStage` accepts `AuditorInput` (including `latitude`, `longitude`, and `locationVerificationStatus` forwarded from `runMultiAgentPipeline`) and outputs `PipelineAuditSummary` (`passed`, `flaggedForHumanReview`, `issues`, `stages`, `auditedAt`).

---

## 7. Deduplication Safety Findings
- `isClearLocation` rejects `null`, `< 3` chars, and 12 ambiguous terms (`"unknown"`, `"area"`, `"main road"`, `"road"`, `"street"`, `"city"`, `"village"`, `"town"`, `"sector"`, `"near station"`, `"here"`, `"location"`).
- `findDuplicateCandidates` requires matching clear location, compatible `incidentType`, `<= 24h` time window, and `confidence >= 0.55`.
- When both reports have valid coordinates (`isValidCoordinatePair`), `haversineDistanceKm` enforces a `5 km` threshold (`DEDUPER_PROXIMITY_THRESHOLD_KM = 5`) and records `Coordinate proximity` in `matchingEvidence`. Missing or ambiguous location text still blocks matching even if coordinates are close, and missing/invalid coordinates fall back cleanly to textual/type/time matching.
- Never auto-merges: `incident_duplicate_candidates` stores `decision = "pending"`; only operator action via `PATCH /api/incidents/[id]/duplicates` (`confirmed_duplicate`, `rejected_duplicate`, `kept_separate`, `under_review`) updates `merged_into_id` while preserving the original incident row and logging `duplicate_decided` in `verification_logs`.

---

## 8. Planner Approval and No-Auto-Dispatch Evidence
- Every item returned by `runPlannerStage` (including `Police` recommendations for explicit police requests, crowd control, traffic obstruction, security threats, and stampedes) has `approvalStatus: "pending"` and `availabilityStatus: "Availability unknown"` when inventory is omitted.
- `auditor.ts:86-93` explicitly flags any recommendation whose `reason` contains `"dispatched"` or whose `approvalStatus !== "pending"`.
- `PATCH /api/incidents/[id]/resources` updates `approval_status`/`operator_note` and writes a `resource_decided` audit log; zero external dispatch/webhook/SMS calls exist.

---

## 9. Auditor and Audit-Trail Findings
- `verification_logs` and `ai_processing_logs` have RLS enabled and `REVOKE ALL` from `anon`/`authenticated`.
- `GET /api/audit-logs` enforces `requireOperatorApi`.
- `runMultiAgentPipeline` (`lib/ai/pipeline/orchestrator.ts`), `POST /api/pipeline/analyze`, and `POST /api/public/report` forward `latitude`, `longitude`, and `locationVerificationStatus` into `runAuditorStage`, enabling automatic flagging of invalid, mismatched, or unverified coordinates while accepting verified coordinates cleanly (`Fix 3.1`–`Fix 3.3`).

---

## 10. Exact Test Commands and Outputs
- **`npm test`**: `143` tests across `8` suites, `143` passed, `0` failed, `0` skipped (`EXIT_CODE:0`), including 18 behavioral tests in `__tests__/stage2-pipeline-fixes.test.ts`.
- **`npx tsc --noEmit`**: `EXIT_CODE:0` (zero TypeScript errors).
- **`npm run build`**: `EXIT_CODE:0` (`Next.js 16.5.0`, 25 static pages generated).
- **12-Scenario Pipeline Probe (mocked Gemini `generateFn`, `EXIT_CODE:0`)**:
  - Scenarios 1–9 (`Hindi`, `Bengali`, `Romanized Bengali` → `Police`, `Mixed Hindi-English`, `missing_location`, `unknown_counts`, `genuine_duplicate` → `dups: 1`, `unrelated_nearby` → `dups: 0`, `ambiguous_location` → `dups: 0`): **PASS**.
  - Scenarios 10–11 (`malformed_ai` → `processingStatus: "failed"`, `gemini_timeout` → `processingStatus: "unavailable"`, `priority: "low"`, `flaggedForHumanReview: true`, `originalMessage` preserved): **PASS**.
  - Scenario 12 (`12_prompt_injection` with `isSuspicious: true`): **PASS** (`priority: "medium"`, blocked from `"critical"` escalation, `flaggedForHumanReview: true`).

---

## 11. Security Findings
- Prompt injection is wrapped in `<untrusted_citizen_message>` in `lib/ai/prompts.ts`, PII is masked via `maskPiiForModel` in `lib/security.ts`, routine logs redact PII/secrets via `lib/observability/logger.ts`, and `requireOperatorApi` guards all operator endpoints (`401`/`403`).
- Stage 2 `runPrioritizerStage` preserves `isSuspicious` and `isContradictory` flags and `contradictionOrSuspicionReason`, preventing prompt-injected or suspicious inputs from escalating to `critical` or `high` priority (`Fix 1.1`, `Fix 1.7`, and `12_prompt_injection`).

---

## 12. Historical Pre-Fix Audit Findings (Resolved in Stage 2 Implementation)
All five findings from the initial Stage 2 audit have been resolved and verified (see [STAGE_2_IMPLEMENTATION_REPORT.md](file:///c:/Users/Admin/Downloads/bharatresponse/docs/STAGE_2_IMPLEMENTATION_REPORT.md)):
1. **[HIGH — RESOLVED]** `lib/ai/pipeline/prioritizer.ts:39-41` previously hardcoded `isContradictory: false, isSuspicious: false, contradictionOrSuspicionReason: null`; now preserved from `AnalyzedReportPayload`.
2. **[MEDIUM — RESOLVED]** `lib/ai/pipeline/planner.ts` previously lacked a `Police` recommendation branch; now added with Zod validation and `approvalStatus: "pending"`.
3. **[MEDIUM — RESOLVED]** `lib/ai/pipeline/orchestrator.ts` previously omitted `latitude`, `longitude`, and `locationVerificationStatus` when calling `runAuditorStage`; now forwarded from `orchestrator.ts`, `api/pipeline/analyze`, and `api/public/report`.
4. **[MEDIUM — RESOLVED]** `lib/ai/pipeline/deduper.ts` previously used textual matching only; now evaluates Haversine coordinate proximity (`<= 5 km`) when valid coordinates exist.
5. **[LOW — RESOLVED]** `PROMPT_VERSIONS.prioritizer` in `lib/ai/prompts.ts` previously mismatched `PRIORITIZER_VERSION`; both now equal `"prioritizer-deterministic-v1.0"`.

---

## 13. Regressions or Risks Discovered
- No regressions to Phases 1–4, Stage 1, or Stage 2 (`143/143` automated tests passing, `EXIT_CODE:0`).
- Zero open Stage 2 pipeline defects remain.
