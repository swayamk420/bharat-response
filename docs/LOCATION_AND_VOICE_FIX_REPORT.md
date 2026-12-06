# Bharat Response — Mandatory Location & Voice Dictation Fix Report

**Date:** 2026-12-05  
**Project:** `C:\Users\Admin\Downloads\bharatresponse`

---

## 1. Root Cause Analysis

### A. Location Validation Defect
- `PublicReportSubmissionSchema` in `lib/validation/incidentSchemas.ts` previously defined `locationName: z.string().trim().max(240).nullable().optional()`, allowing missing, `null`, empty, or whitespace-only locations on `POST /api/public/report`.
- `app/report/page.tsx` marked the input optional, lacked `required`, and did not validate `!locationText.trim()` before submission.
- `app/api/public/report/route.ts` fell back to `pipeline.extracted.location || null` when `parsed.data.locationName` was omitted.

### B. Voice Dictation Duplication Defect
- `VoiceDictationButton.tsx` iterated `for (let i = 0; i < event.results.length; i += 1)` on every `onresult` event instead of starting at `event.resultIndex`, did not check `result.isFinal`, and did not track already-committed result indices.
- Consequently, every interim/repeated `onresult` event re-appended the entire accumulated transcript (`"How are you? How are you? How are you?"`).

---

## 2. Files Modified / Added

| File | Change Summary |
|---|---|
| `lib/validation/incidentSchemas.ts` | Made `PublicReportSubmissionSchema.locationName` mandatory, trimmed, nonempty (`min(1, "Location or landmark is required to submit a report.")`, `max(240)`). Left `CreateIncidentSchema` optional for operator/historical workflows. |
| `app/api/public/report/route.ts` | Persisted `parsed.data.locationName` directly without inventing location from coordinates, IP, or AI. |
| `lib/i18n/translations.ts` | Updated `locationLabel` (`Location / Landmark *`), `locationPlaceholder`, `validationLocationRequired`, and `clearBtn` across `en`, `hi`, and `bn`. |
| `app/report/page.tsx` | Made `#report-location-text` `required`, enforced `!locationText.trim()` validation even when map coordinates exist, and wired `appendTranscriptSafely` + `onClear`. |
| `lib/voice/speechRecognition.ts` | Added `resultIndex`/`isFinal` types, `appendTranscriptSafely`, and `createSpeechSessionTracker` to commit each final result index once while keeping interim results as preview only. |
| `components/VoiceDictationButton.tsx` | Used single-session `isActiveRef` guard, `trackerRef` (`createSpeechSessionTracker`), `interimResults = true` live preview, `Stop`, `Clear`, and `id`/`name` on the language `<select>`. |
| `__tests__/phase4-unified-sync.test.ts` | Updated existing `PublicReportSubmissionSchema` fixture to include required `locationName`. |
| `__tests__/location-and-voice-fix.test.ts` | Added 6 tests (`L1`–`L5`, `V1`–`V10`) covering mandatory location validation and all 10 voice deduplication scenarios. |
| `package.json` | Added `.next/test-dist/__tests__/location-and-voice-fix.test.js` to `npm test`. |

---

## 3. Verification Results

### Automated Regression Commands
| Check | Command | Exit Code | Output Summary |
|---|---|---|---|
| Automated Test Suite | `npm test` | `0` | **`163` tests across `11` suites — `163` passed, `0` failed, `0` skipped** (`16628ms`) |
| TypeScript Check | `npx tsc --noEmit` | `0` | Zero compilation errors |
| Production Build | `npm run build` | `0` | `Next.js 16.5.0 (Turbopack)`, 25 static pages generated |
| Repo-Wide ESLint | `npm run lint` | `0` | **0 errors, 0 warnings** |

### Live HTTP Validation (`POST http://127.0.0.1:3000/api/public/report`, `HTTP_PROBE_EXIT:0`)
- Empty `locationName: ""` → **`400`** (`Location or landmark is required to submit a report.`)
- Whitespace `locationName: "   "` → **`400`** (`Location or landmark is required to submit a report.`)
- Missing `locationName` → **`400`** (`Location or landmark is required to submit a report.`)
- Coordinates (`25.5941, 85.1376`) with whitespace `locationName: "  "` → **`400`** (`Location or landmark is required to submit a report.`)

### Browser Verification (`http://127.0.0.1:3000/report`, isolated clean Chrome, server stopped after QA)
- **Mandatory Location UI**: Verified `Location / Landmark *`, placeholder, whitespace block (`"Location or landmark is required to submit a report."`), Hindi & Bengali translations, and valid submission (`POST /api/public/report` → `201 Created`, `REP-MXAM97JB-68K9`).
- **Voice Dictation (Mocked `window.SpeechRecognition`)**:
  - Interim `"How are"` + final `"How are you?"` + duplicate final `"How are you?"` → textarea **`"How are you?"`** (once).
  - Second distinct final `"Send rescue boat."` → textarea **`"How are you? Send rescue boat."`**.
  - `Stop Listening` → `Clear` → new session `"Fresh session."` → textarea **`"Fresh session."`**, no auto-submit.
- **Console**: **0 errors** (and 0 hydration errors).

---

## 4. Physical Microphone Testing & Remaining Limitations
- **Physical Microphone Transcription**: **Not tested** in headless automated Chrome (voice tests used mocked `window.SpeechRecognition` and `createSpeechSessionTracker`). Live browser support depends on the user's browser and OS microphone permissions.
- **Deployment**: Not deployed or published.
