# Bharat Response — Stage 1 Core Requirement Audit

## 1. Requirement Audit Matrix

| # | Core Requirement | Initial Status | Gap / Evidence |
|---|---|---|---|
| 1 | Gemini extraction | **IMPLEMENTED AND TESTED** | `lib/ai/geminiService.ts` + `GeminiExtractionSchema` (Zod); 20 tests in `gemini-phase2.test.js` |
| 2 | Single-message processing | **IMPLEMENTED AND TESTED** | `POST /api/public/report`, `POST /api/reports/analyze`, `POST /api/pipeline/analyze` |
| 3 | Bulk-message processing | **PARTIALLY IMPLEMENTED** | `POST /api/reports/analyze-bulk` & `NewReportModal` bulk tab exist, but lack idempotency, distributed rate limiting, and per-message error/progress UI |
| 4 | Language detection | **PARTIALLY IMPLEMENTED** | `lib/languageDetector.ts` handles Hindi, Bengali, Romanized Hindi/Bengali, English, Mixed, Unknown, but lacks `Mixed Hindi-English`, `Mixed Bengali-English`, `Mixed Hindi-Bengali-English` |
| 5 | Location extraction | **IMPLEMENTED AND TESTED** | Extracts explicit location only, keeps missing as `null`, never invents coordinates |
| 6 | Affected-person counts | **IMPLEMENTED AND TESTED** | Preserved as `null` when unknown; never converted to `0` |
| 7 | Injury counts | **IMPLEMENTED AND TESTED** | Preserved as `null` when unknown; never converted to `0` |
| 8 | Resources needed | **IMPLEMENTED AND TESTED** | Extracted as `string[]`, empty `[]` when unknown |
| 9 | Urgency | **IMPLEMENTED AND TESTED** | `immediate` / `high` / `moderate` / `low` / `unknown` |
| 10 | Confidence | **PARTIALLY IMPLEMENTED** | Normalized `0..1` score exists; missing explicit documentation clarifying it is not a calibrated probability |
| 11 | Explanation / reason | **PARTIALLY IMPLEMENTED** | `priorityExplanation` exists in backend/types, but is not displayed on Dashboard/Reports queue cards |
| 12 | Priority queue | **PARTIALLY IMPLEMENTED** | `app/reports/page.tsx` sorts by `createdAt` instead of deterministic priority order (`critical`→`high`→`medium`→`low`) and cards omit incident type, injured count, confidence, and priority reason |
| 13 | Needs human verification | **IMPLEMENTED AND TESTED** | `needsHumanVerification` & `"Needs Human Verification"` badge present on Dashboard and Reports |
| 14 | Confirm | **IMPLEMENTED AND TESTED** | `ConfirmReportModal` + `PATCH /api/incidents/[id]` (`action: "confirmed"`) persisted in Supabase |
| 15 | Edit | **IMPLEMENTED AND TESTED** | `EditReportModal` + `PATCH /api/incidents/[id]` (`action: "edited"`) with audit diff (`previous_data` -> `updated_data`) |
| 16 | Reject | **IMPLEMENTED AND TESTED** | `RejectReportModal` + `PATCH /api/incidents/[id]` (`action: "rejected"`) requires reason, preserves original message |

---

## 2. Targeted Fixes Planned for Stage 1
1. **Language Detection (`lib/languageDetector.ts`)**: Support `Mixed Hindi-English`, `Mixed Bengali-English`, `Mixed Hindi-Bengali-English`, and `Unknown` cleanly without translating or altering original text.
2. **Bulk Processing (`app/api/reports/analyze-bulk/route.ts`, `components/modals/NewReportModal.tsx`)**:
   - Wire `checkRateLimitDistributed` and idempotency key deduplication on `POST /api/reports/analyze-bulk`.
   - Enhance `NewReportModal` bulk mode with clear progress, per-message status/priority/language/error breakdown, and duplicate-submission protection.
3. **Priority Queue & Incident Cards (`components/dashboard-shell.tsx`, `app/reports/page.tsx`)**:
   - Sort `ReportsPage` deterministically by Priority (`critical` → `high` → `medium` → `low`, then newest `createdAt`).
   - Display Priority, Incident type, Location or `"Location unknown"`, known Affected/Injured/Trapped counts, Confidence (`0–100%` uncalibrated score), Priority reason (`priorityExplanation`), Verification status, and Original report access on every card.
4. **Confidence Documentation (`README.md`)**: Document that `confidenceScore` (`0..1`) is an uncalibrated extraction reliability score, not a calibrated statistical probability.
5. **Automated & Browser Tests**: Add `__tests__/stage1-core-closure.test.ts` covering all mixed-language/noisy inputs, bulk partial failures/idempotency/auth, priority queue ordering/reasons, and verification persistence, then run `tsc`, `npm test`, `npm run lint`, `npm run build`, and live Chrome browser verification.
