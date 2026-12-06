import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { computeDashboardStats } from "../lib/dashboardStats";
import {
  runTrustBenchmark,
  TRUST_BENCHMARK_VERSION,
  TRUST_EVALUATION_DATASET
} from "../lib/ai/trustBenchmark";
import { TRANSLATIONS, type UiLanguage } from "../lib/i18n/translations";
import {
  classifySpeechError,
  getSpeechRecognitionConstructor,
  uiLangToSpeechLang
} from "../lib/voice/speechRecognition";
import type { Report } from "../types/emergency";

function makeReport(overrides: Partial<Report>): Report {
  return {
    id: "REP-S3-1",
    originalMessage: "Flood in Patna",
    detectedLanguage: "English",
    incidentType: "Flood",
    location: "Patna",
    affectedPeople: 5,
    injuredPeople: 0,
    trappedPeople: 0,
    requiredResources: [],
    priority: "medium",
    status: "awaiting_verification",
    confidenceScore: 0.9,
    isSimulated: false,
    createdAt: new Date().toISOString(),
    auditTrail: [],
    ...overrides
  };
}

describe("Stage 3 — Dashboard Isolation, Trust Panel, i18n & Voice Input", () => {
  it("A1: computeDashboardStats reports all 4 priorities and excludes isSimulated records", () => {
    const reports: Report[] = [
      makeReport({ id: "R1", priority: "critical", status: "verified", isSimulated: false }),
      makeReport({ id: "R2", priority: "high", status: "awaiting_verification", isSimulated: false }),
      makeReport({ id: "R3", priority: "medium", status: "awaiting_verification", isSimulated: false }),
      makeReport({ id: "R4", priority: "low", status: "awaiting_verification", isSimulated: false }),
      makeReport({
        id: "SIM-1",
        priority: "critical",
        status: "verified",
        isSimulated: true,
        resourceRecommendations: [
          {
            id: "REC-SIM",
            incidentId: "SIM-1",
            resourceName: "Rescue boats",
            reason: "Simulated",
            requiredQuantity: 2,
            availabilityStatus: "Availability unknown",
            confidence: 0.9,
            approvalStatus: "approved",
            missingInfo: []
          }
        ]
      })
    ];

    const stats = computeDashboardStats(reports);
    assert.equal(stats.totalReports, 4);
    assert.equal(stats.criticalIncidents, 1);
    assert.equal(stats.highPriority, 1);
    assert.equal(stats.mediumPriority, 1);
    assert.equal(stats.lowPriority, 1);
    assert.equal(stats.criticalOrHigh, 2);
    assert.equal(stats.activeIncidents, 1);
    assert.equal(stats.activeResources, 0);
  });

  it("B1: Trust benchmark evaluates all 24 labelled multilingual cases without claiming 0% hallucinations", () => {
    assert.equal(TRUST_EVALUATION_DATASET.length, 24);
    const summary = runTrustBenchmark();
    assert.equal(summary.version, TRUST_BENCHMARK_VERSION);
    assert.equal(summary.sampleSize, 24);
    assert.equal(summary.schemaValidCount, 24);
    assert.equal(summary.cases.length, 24);
    assert.ok(summary.nonNullFieldsEvaluated > 0);
    assert.ok(summary.nullFieldsEvaluated > 0);
    assert.ok(summary.hallucinatedFields > 0);
    assert.ok(summary.hallucinationRate > 0);
    assert.ok(summary.fieldAccuracyRate > 80 && summary.fieldAccuracyRate <= 100);
    assert.ok(summary.nullPreservationRate > 80 && summary.nullPreservationRate <= 100);

    const trustPageSrc = fs.readFileSync(
      path.join(process.cwd(), "app", "trust", "page.tsx"),
      "utf8"
    );
    assert.match(trustPageSrc, /trustScopeBody/);
    assert.match(TRANSLATIONS.en.trustScopeBody, /synthetic/i);
    assert.match(TRANSLATIONS.en.trustScopeBody, /not proof of production accuracy/i);
  });

  it("C1: Localization dictionary defines complete en, hi, and bn translations", () => {
    const langs: UiLanguage[] = ["en", "hi", "bn"];
    const baseKeys = Object.keys(TRANSLATIONS.en) as Array<keyof typeof TRANSLATIONS.en>;
    for (const lang of langs) {
      for (const key of baseKeys) {
        const val = TRANSLATIONS[lang][key];
        assert.equal(typeof val, "string");
        assert.ok(val.trim().length > 0, `Missing translation ${lang}.${key}`);
      }
    }
    assert.notEqual(TRANSLATIONS.hi.submitReport, TRANSLATIONS.en.submitReport);
    assert.notEqual(TRANSLATIONS.bn.submitReport, TRANSLATIONS.en.submitReport);
  });

  it("D1: Voice helper maps UI languages to en-IN/hi-IN/bn-IN and handles unsupported & denied states", () => {
    assert.equal(uiLangToSpeechLang("en"), "en-IN");
    assert.equal(uiLangToSpeechLang("hi"), "hi-IN");
    assert.equal(uiLangToSpeechLang("bn"), "bn-IN");

    // Unsupported browser (no SpeechRecognition / webkitSpeechRecognition)
    assert.equal(getSpeechRecognitionConstructor({}), null);
    assert.equal(getSpeechRecognitionConstructor(undefined), null);

    // Supported browser (webkitSpeechRecognition)
    class FakeSpeech {}
    assert.equal(
      getSpeechRecognitionConstructor({ webkitSpeechRecognition: FakeSpeech }),
      FakeSpeech
    );

    // Permission denied, silence, and generic error classification
    assert.equal(classifySpeechError("not-allowed", "en"), TRANSLATIONS.en.voiceDenied);
    assert.equal(classifySpeechError("service-not-allowed", "hi"), TRANSLATIONS.hi.voiceDenied);
    assert.equal(classifySpeechError("no-speech", "bn"), TRANSLATIONS.bn.voiceNoSpeech);
    assert.equal(classifySpeechError("network", "en"), TRANSLATIONS.en.voiceError);

    // VoiceDictationButton never auto-submits or uploads audio
    const voiceBtnSrc = fs.readFileSync(
      path.join(process.cwd(), "components", "VoiceDictationButton.tsx"),
      "utf8"
    );
    assert.equal(/\bfetch\s*\(/.test(voiceBtnSrc), false);
    assert.equal(/\.submit\s*\(/.test(voiceBtnSrc), false);
  });

  it("E1: Prototype disclaimer is rendered in CitizenShell, AppShell, and OperatorLoginPage", () => {
    const root = process.cwd();
    const files = [
      path.join(root, "components", "citizen-shell.tsx"),
      path.join(root, "components", "app-shell.tsx"),
      path.join(root, "app", "login", "page.tsx")
    ];
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      assert.match(content, /prototypeDisclaimer/, `Expected prototypeDisclaimer in ${file}`);
    }
  });
});
