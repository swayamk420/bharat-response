import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PublicReportSubmissionSchema } from "../lib/validation/incidentSchemas";
import { TRANSLATIONS } from "../lib/i18n/translations";
import {
  appendTranscriptSafely,
  createSpeechSessionTracker,
  type BrowserSpeechRecognitionEvent
} from "../lib/voice/speechRecognition";

describe("Mandatory Location & Voice Dictation Deduplication Fixes", () => {
  // --- FIX 1: Mandatory Location / Landmark ---
  it("L1: Empty location is rejected by PublicReportSubmissionSchema", () => {
    const res = PublicReportSubmissionSchema.safeParse({
      message: "Flood in sector 4",
      locationName: ""
    });
    assert.equal(res.success, false);
    if (!res.success) {
      assert.equal(
        res.error.issues[0]?.message,
        "Location or landmark is required to submit a report."
      );
    }
  });

  it("L2: Whitespace-only location is rejected by PublicReportSubmissionSchema", () => {
    const res = PublicReportSubmissionSchema.safeParse({
      message: "Flood in sector 4",
      locationName: "    "
    });
    assert.equal(res.success, false);
    if (!res.success) {
      assert.equal(
        res.error.issues[0]?.message,
        "Location or landmark is required to submit a report."
      );
    }
  });

  it("L3: Missing or null location is rejected by PublicReportSubmissionSchema", () => {
    const resMissing = PublicReportSubmissionSchema.safeParse({
      message: "Flood in sector 4"
    });
    assert.equal(resMissing.success, false);

    const resNull = PublicReportSubmissionSchema.safeParse({
      message: "Flood in sector 4",
      locationName: null
    });
    assert.equal(resNull.success, false);
  });

  it("L4: Map coordinates without textual location do NOT bypass validation", () => {
    const res = PublicReportSubmissionSchema.safeParse({
      message: "Flood water rising",
      locationName: "  ",
      latitude: 25.5941,
      longitude: 85.1376
    });
    assert.equal(res.success, false);
  });

  it("L5: Valid textual location passes schema validation and preserves trimmed landmark", () => {
    const parsed = PublicReportSubmissionSchema.safeParse({
      message: "Flood water rising",
      locationName: "  Near Kankarbagh Main Road, Patna  ",
      latitude: 25.5941,
      longitude: 85.1376
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.locationName, "Near Kankarbagh Main Road, Patna");
    }
    assert.equal(
      TRANSLATIONS.en.locationPlaceholder,
      "Enter area, street, landmark, village, city, or nearby identifiable place"
    );
    assert.ok(TRANSLATIONS.hi.validationLocationRequired.length > 0);
    assert.ok(TRANSLATIONS.bn.validationLocationRequired.length > 0);
  });

  // --- FIX 2: Voice Dictation Deduplication ---
  it("V1–V10: Speech session tracker deduplicates repeated/interim events and preserves manual text", () => {
    const tracker = createSpeechSessionTracker();
    let transcript = "Urgent:";

    // 3. Interim result is preview-only, NOT committed
    const interimOnly: BrowserSpeechRecognitionEvent = {
      resultIndex: 0,
      results: [{ isFinal: false, length: 1, 0: { transcript: "How are" } }]
    };
    const r1 = tracker.processResultEvent(interimOnly);
    assert.equal(r1.newlyCommitted, "");
    assert.equal(r1.interimPreview, "How are");

    // 1 & 4. Interim followed by final result commits once
    const firstFinal: BrowserSpeechRecognitionEvent = {
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: "How are you?" } }]
    };
    const r2 = tracker.processResultEvent(firstFinal);
    assert.equal(r2.newlyCommitted, "How are you?");
    assert.equal(r2.interimPreview, "");
    transcript = appendTranscriptSafely(transcript, r2.newlyCommitted);
    assert.equal(transcript, "Urgent: How are you?");

    // 2 & 6. Repeated onresult for the same final index does NOT duplicate text
    const repeatedFinal: BrowserSpeechRecognitionEvent = {
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: "How are you?" } }]
    };
    const r3 = tracker.processResultEvent(repeatedFinal);
    assert.equal(r3.newlyCommitted, "");
    transcript = appendTranscriptSafely(transcript, r3.newlyCommitted);
    assert.equal(transcript, "Urgent: How are you?");

    // 5. Second distinct final result is appended once in order
    const secondFinal: BrowserSpeechRecognitionEvent = {
      resultIndex: 1,
      results: [
        { isFinal: true, length: 1, 0: { transcript: "How are you?" } },
        { isFinal: true, length: 1, 0: { transcript: "Send rescue boat." } }
      ]
    };
    const r4 = tracker.processResultEvent(secondFinal);
    assert.equal(r4.newlyCommitted, "Send rescue boat.");
    transcript = appendTranscriptSafely(transcript, r4.newlyCommitted);
    assert.equal(transcript, "Urgent: How are you? Send rescue boat.");

    // 7 & 8. Clear / new session resets deduplication state without reusing old results
    tracker.reset();
    transcript = "";
    const newSessionFinal: BrowserSpeechRecognitionEvent = {
      resultIndex: 0,
      results: [{ isFinal: true, length: 1, 0: { transcript: "New report." } }]
    };
    const r5 = tracker.processResultEvent(newSessionFinal);
    assert.equal(r5.newlyCommitted, "New report.");
    transcript = appendTranscriptSafely(transcript, r5.newlyCommitted);
    assert.equal(transcript, "New report.");

    // 9 & 10. No automatic report submission in VoiceDictationButton
    const voiceSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "VoiceDictationButton.tsx"),
      "utf8"
    );
    assert.equal(/\bfetch\s*\(/.test(voiceSrc), false);
    assert.equal(/\.submit\s*\(/.test(voiceSrc), false);
  });
});
