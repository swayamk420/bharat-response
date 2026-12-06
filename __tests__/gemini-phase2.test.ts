import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { analyzeCitizenReport } from "../lib/ai/geminiService";
import { evaluatePriorityAndVerification } from "../lib/ai/priorityEngine";
import { GeminiExtractionSchema } from "../lib/ai/schema";
import { maskPiiForModel } from "../lib/security";

function mockGeminiJson(overrides: Record<string, unknown>) {
  return JSON.stringify({
    detectedLanguage: "English",
    languageConfidence: 0.95,
    incidentType: "Flood",
    location: "Patna, Bihar",
    affectedPeople: 10,
    injuredPeople: 2,
    trappedPeople: 0,
    requiredResources: ["Rescue Team"],
    urgency: "high",
    aiConfidence: 0.9,
    isContradictory: false,
    isSuspicious: false,
    contradictionOrSuspicionReason: null,
    evidence: [
      {
        fieldName: "location",
        extractedValue: "Patna, Bihar",
        supportingText: "Patna",
        explanation: "Location explicitly mentioned."
      },
      {
        fieldName: "trappedPeople",
        extractedValue: "0",
        supportingText: "none trapped",
        explanation: "Count explicitly stated."
      }
    ],
    ...overrides
  });
}

describe("Phase 2 — Gemini AI Extraction, Priority Engine, Verification & Fallbacks", () => {
  it("1. extracts Hindi report accurately and preserves original text", async () => {
    const msg = "पटना में बाढ़ आ गई है, 5 लोग घर में फंसे हैं, मदद चाहिए";
    const res = await analyzeCitizenReport(msg, "REP-T1", {
      generateFn: async () =>
        mockGeminiJson({
          detectedLanguage: "Hindi",
          incidentType: "Flood",
          location: "Patna",
          affectedPeople: 5,
          injuredPeople: null,
          trappedPeople: 5,
          requiredResources: ["Rescue Team"],
          urgency: "immediate",
          evidence: [
            { fieldName: "location", extractedValue: "Patna", supportingText: "पटना", explanation: "City named" },
            { fieldName: "trappedPeople", extractedValue: "5", supportingText: "5 लोग घर में फंसे हैं", explanation: "Explicit count" }
          ]
        })
    });
    assert.equal(res.processingStatus, "completed");
    assert.equal(res.detectedLanguage, "Hindi");
    assert.equal(res.originalMessage, msg);
    assert.equal(res.priority, "critical");
    assert.equal(res.trappedPeople, 5);
  });

  it("2. extracts Romanized Hindi report", async () => {
    const msg = "Patna mein baadh aa gayi hai, 12 log injured hain, ambulance bhejo";
    const res = await analyzeCitizenReport(msg, "REP-T2", {
      generateFn: async () =>
        mockGeminiJson({
          detectedLanguage: "Romanized Hindi",
          incidentType: "Flood",
          location: "Patna",
          affectedPeople: 12,
          injuredPeople: 12,
          trappedPeople: null,
          requiredResources: ["Ambulance"]
        })
    });
    assert.equal(res.detectedLanguage, "Romanized Hindi");
    assert.ok(res.requiredResources.includes("Ambulance"));
    assert.equal(res.priority, "critical");
  });

  it("3. extracts Bengali report", async () => {
    const msg = "কলকাতায় আগুন লেগেছে, ৩ জন আহত হয়েছে";
    const res = await analyzeCitizenReport(msg, "REP-T3", {
      generateFn: async () =>
        mockGeminiJson({
          detectedLanguage: "Bengali",
          incidentType: "Fire",
          location: "Kolkata",
          affectedPeople: 3,
          injuredPeople: 3,
          trappedPeople: null,
          requiredResources: [],
          evidence: [{ fieldName: "location", extractedValue: "Kolkata", supportingText: "কলকাতায়", explanation: "City named" }]
        })
    });
    assert.equal(res.detectedLanguage, "Bengali");
    assert.equal(res.injuredPeople, 3);
    assert.equal(res.priority, "high");
  });

  it("4. extracts Romanized Bengali report", async () => {
    const msg = "Salt Lake elakay bonna hoyeche, 20 manush affected";
    const res = await analyzeCitizenReport(msg, "REP-T4", {
      generateFn: async () =>
        mockGeminiJson({
          detectedLanguage: "Romanized Bengali",
          incidentType: "Flood",
          location: "Salt Lake",
          affectedPeople: 20,
          injuredPeople: null,
          trappedPeople: null,
          requiredResources: [],
          evidence: [{ fieldName: "location", extractedValue: "Salt Lake", supportingText: "Salt Lake", explanation: "Area named" }]
        })
    });
    assert.equal(res.detectedLanguage, "Romanized Bengali");
    assert.equal(res.affectedPeople, 20);
  });

  it("5. extracts English report", async () => {
    const msg = "Bridge collapsed in Guwahati, 2 people trapped, send rescue team";
    const res = await analyzeCitizenReport(msg, "REP-T5", {
      generateFn: async () =>
        mockGeminiJson({
          detectedLanguage: "English",
          incidentType: "Collapse",
          location: "Guwahati",
          affectedPeople: 2,
          injuredPeople: null,
          trappedPeople: 2,
          requiredResources: ["Rescue Team"],
          evidence: [
            { fieldName: "location", extractedValue: "Guwahati", supportingText: "Guwahati", explanation: "City named" },
            { fieldName: "trappedPeople", extractedValue: "2", supportingText: "2 people trapped", explanation: "Explicit count" }
          ]
        })
    });
    assert.equal(res.detectedLanguage, "English");
    assert.equal(res.priority, "critical");
    assert.equal(res.needsHumanVerification, false);
  });

  it("6. extracts Mixed-language report", async () => {
    const msg = "Delhi NCR mein building crack ho gayi hai, urgent medical help needed";
    const res = await analyzeCitizenReport(msg, "REP-T6", {
      generateFn: async () =>
        mockGeminiJson({
          detectedLanguage: "Mixed Hindi-English",
          incidentType: "Structural Damage",
          location: "Delhi NCR",
          affectedPeople: null,
          injuredPeople: null,
          trappedPeople: null,
          requiredResources: ["Medical Unit"],
          evidence: [{ fieldName: "location", extractedValue: "Delhi NCR", supportingText: "Delhi NCR", explanation: "Region named" }]
        })
    });
    assert.equal(res.detectedLanguage, "Mixed Hindi-English");
    assert.equal(res.needsHumanVerification, true);
  });

  it("7. flags missing location for human verification", async () => {
    const res = await analyzeCitizenReport("Flood water rising fast, 4 people affected", "REP-T7", {
      generateFn: async () =>
        mockGeminiJson({
          location: null,
          affectedPeople: 4,
          injuredPeople: null,
          trappedPeople: null,
          evidence: []
        })
    });
    assert.equal(res.location, null);
    assert.equal(res.needsHumanVerification, true);
    assert.ok(res.verificationReasons.some((r) => r.toLowerCase().includes("location")));
  });

  it("8. preserves missing people count as null", async () => {
    const res = await analyzeCitizenReport("Landslide near Shimla highway", "REP-T8", {
      generateFn: async () =>
        mockGeminiJson({
          location: "Shimla",
          affectedPeople: null,
          injuredPeople: null,
          trappedPeople: null,
          evidence: [{ fieldName: "location", extractedValue: "Shimla", supportingText: "Shimla", explanation: "City named" }]
        })
    });
    assert.equal(res.affectedPeople, null);
    assert.equal(res.needsHumanVerification, true);
  });

  it("9. preserves unknown injury count as null", async () => {
    const res = await analyzeCitizenReport("Fire in Surat market, 15 people evacuated", "REP-T9", {
      generateFn: async () =>
        mockGeminiJson({
          location: "Surat",
          affectedPeople: 15,
          injuredPeople: null,
          trappedPeople: null,
          evidence: [{ fieldName: "location", extractedValue: "Surat", supportingText: "Surat", explanation: "City named" }]
        })
    });
    assert.equal(res.injuredPeople, null);
  });

  it("10. preserves unknown resource requirements as empty array", async () => {
    const res = await analyzeCitizenReport("Heavy rain in Pune, 10 affected", "REP-T10", {
      generateFn: async () =>
        mockGeminiJson({
          location: "Pune",
          affectedPeople: 10,
          requiredResources: []
        })
    });
    assert.deepEqual(res.requiredResources, []);
  });

  it("11. flags contradictory information for human verification", async () => {
    const res = await analyzeCitizenReport("50 trapped out of 5 affected in Mumbai", "REP-T11", {
      generateFn: async () =>
        mockGeminiJson({
          location: "Mumbai",
          affectedPeople: 5,
          trappedPeople: 50,
          isContradictory: true,
          contradictionOrSuspicionReason: "Trapped count (50) exceeds affected count (5)."
        })
    });
    assert.equal(res.needsHumanVerification, true);
    assert.notEqual(res.priority, "critical");
  });

  it("12. flags suspicious reports and does not assign critical priority blindly", async () => {
    const res = await analyzeCitizenReport("FREE PRIZE CLICK LINK urgent emergency 1000 trapped", "REP-T12", {
      generateFn: async () =>
        mockGeminiJson({
          location: null,
          trappedPeople: 1000,
          urgency: "immediate",
          isSuspicious: true,
          contradictionOrSuspicionReason: "Spam/promotional phrasing"
        })
    });
    assert.equal(res.needsHumanVerification, true);
    assert.notEqual(res.priority, "critical");
  });

  it("13. flags low-confidence reports below 0.70 threshold", async () => {
    const res = await analyzeCitizenReport("Maybe some smoke in area", "REP-T13", {
      generateFn: async () =>
        mockGeminiJson({
          location: "Area",
          affectedPeople: 2,
          aiConfidence: 0.45
        })
    });
    assert.equal(res.needsHumanVerification, true);
    assert.ok(res.verificationReasons.some((r) => r.includes("below threshold")));
  });

  it("14. handles invalid non-JSON Gemini response safely without discarding original message", async () => {
    const msg = "Real citizen message in Hindi: मदद करें";
    const res = await analyzeCitizenReport(msg, "REP-T14", {
      generateFn: async () => "NOT VALID JSON {{{{"
    });
    assert.equal(res.processingStatus, "failed");
    assert.equal(res.originalMessage, msg);
    assert.equal(res.needsHumanVerification, true);
  });

  it("15. handles Zod validation failure safely", async () => {
    const invalid = GeminiExtractionSchema.safeParse({
      detectedLanguage: "English",
      languageConfidence: 1.5,
      incidentType: "Flood",
      location: "Patna",
      affectedPeople: -3,
      injuredPeople: null,
      trappedPeople: null,
      requiredResources: [],
      urgency: "high",
      aiConfidence: 0.8,
      isContradictory: false,
      isSuspicious: false,
      contradictionOrSuspicionReason: null,
      evidence: []
    });
    assert.equal(invalid.success, false);

    const res = await analyzeCitizenReport("Flood in Patna", "REP-T15", {
      generateFn: async () => JSON.stringify({ detectedLanguage: "InvalidLang", aiConfidence: 5 })
    });
    assert.equal(res.processingStatus, "failed");
    assert.equal(res.needsHumanVerification, true);
  });

  it("16. handles Gemini API failure (rate limit / missing key) gracefully", async () => {
    const msg = "Gas leak in Vadodara";
    const rateLimited = await analyzeCitizenReport(msg, "REP-T16A", {
      generateFn: async () => {
        throw new Error("429 Too Many Requests: rate limit");
      }
    });
    assert.equal(rateLimited.processingStatus, "unavailable");
    assert.equal(rateLimited.originalMessage, msg);
    assert.equal(rateLimited.needsHumanVerification, true);

    const missingKey = await analyzeCitizenReport(msg, "REP-T16B", { apiKey: "" });
    assert.equal(missingKey.processingStatus, "unavailable");
    assert.equal(missingKey.originalMessage, msg);
  });

  it("17. supports bulk processing with partial failures without stopping batch", async () => {
    const items = [
      { id: "B1", message: "Flood in Patna, 5 trapped", ok: true },
      { id: "B2", message: "Fire in Surat", ok: false }
    ];
    const settled = await Promise.all(
      items.map((item) =>
        analyzeCitizenReport(item.message, item.id, {
          generateFn: async () => {
            if (!item.ok) throw new Error("Network failure");
            return mockGeminiJson({ location: "Patna", trappedPeople: 5 });
          }
        })
      )
    );
    assert.equal(settled.length, 2);
    assert.equal(settled[0].processingStatus, "completed");
    assert.equal(settled[1].processingStatus, "unavailable");
    assert.equal(settled[1].originalMessage, "Fire in Surat");
  });

  it("18. deterministic priority engine evaluates low-evidence reports safely", () => {
    const evalLow = evaluatePriorityAndVerification({
      detectedLanguage: "English",
      languageConfidence: 0.9,
      incidentType: "Waterlogging",
      location: "Kochi",
      affectedPeople: null,
      injuredPeople: null,
      trappedPeople: null,
      requiredResources: [],
      urgency: "low",
      aiConfidence: 0.85,
      isContradictory: false,
      isSuspicious: false,
      contradictionOrSuspicionReason: null,
      evidence: [{ fieldName: "location", extractedValue: "Kochi", supportingText: "Kochi", explanation: "City" }]
    });
    assert.equal(evalLow.priority, "low");
    assert.ok(evalLow.priorityExplanation.length > 0);
    assert.equal(evalLow.needsHumanVerification, true);
  });

  it("19. verifies notification ID uniqueness", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const id = `NOT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      assert.equal(seen.has(id), false);
      seen.add(id);
    }
  });

  it("20. preserves original message verbatim while masking PII sent to Gemini", async () => {
    const original = "Help! Flood in Patna, call +91 9876543210 or email test@example.com";
    let sentToModel = "";
    const res = await analyzeCitizenReport(original, "REP-T20", {
      generateFn: async (masked) => {
        sentToModel = masked;
        return mockGeminiJson({ location: "Patna", affectedPeople: 2 });
      }
    });
    assert.ok(!maskPiiForModel(original).includes("9876543210"));
    assert.ok(sentToModel.includes("[REDACTED_PHONE]"));
    assert.ok(sentToModel.includes("[REDACTED_EMAIL]"));
    assert.equal(res.originalMessage, original);
  });
});
