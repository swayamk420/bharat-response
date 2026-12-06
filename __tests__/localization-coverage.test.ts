import test from "node:test";
import assert from "node:assert/strict";
import {
  TRANSLATIONS,
  UI_LANGUAGE_STORAGE_KEY,
  translatePriority,
  translateReportStatus,
  translateIncidentStatus,
  translateLocationStatus,
  translateRole,
  type UiLanguage
} from "../lib/i18n/translations";

test("Localization Coverage: EN, HI, and BN define all keys with non-empty strings", () => {
  assert.equal(UI_LANGUAGE_STORAGE_KEY, "bharat_response_ui_lang");
  const enKeys = Object.keys(TRANSLATIONS.en) as Array<keyof typeof TRANSLATIONS.en>;
  assert.ok(enKeys.length >= 180, `Expected comprehensive dictionary, got ${enKeys.length} keys`);

  for (const lang of ["en", "hi", "bn"] as UiLanguage[]) {
    const dict = TRANSLATIONS[lang];
    for (const key of enKeys) {
      assert.equal(typeof dict[key], "string", `${lang}.${key} must be a string`);
      assert.ok(dict[key].trim().length > 0, `${lang}.${key} must not be empty`);
    }
  }
});

test("Localization Quality: Hindi uses Devanagari and Bengali uses Bengali script on core UI", () => {
  const coreKeys: Array<keyof typeof TRANSLATIONS.en> = [
    "dashTitle",
    "dashActiveFeedTitle",
    "dashQueueTitle",
    "reportsTitle",
    "incidentsTitle",
    "opsTitle",
    "mapTitle",
    "trustTitle",
    "loginTitle",
    "modalConfirmTitle",
    "modalRejectTitle",
    "modalEditTitle",
    "modalNewTitle"
  ];

  for (const key of coreKeys) {
    assert.match(TRANSLATIONS.hi[key], /[\u0900-\u097F]/, `hi.${key} should contain Devanagari`);
    assert.match(TRANSLATIONS.bn[key], /[\u0980-\u09FF]/, `bn.${key} should contain Bengali script`);
  }
});

test("Localization Helpers: Display labels translate enums cleanly for EN, HI, and BN", () => {
  assert.equal(translatePriority(TRANSLATIONS.en, "critical"), "Critical");
  assert.match(translatePriority(TRANSLATIONS.hi, "critical"), /[\u0900-\u097F]/);
  assert.match(translatePriority(TRANSLATIONS.bn, "critical"), /[\u0980-\u09FF]/);

  assert.equal(translateReportStatus(TRANSLATIONS.en, "awaiting_verification"), "Awaiting Verification");
  assert.match(translateReportStatus(TRANSLATIONS.hi, "awaiting_verification"), /[\u0900-\u097F]/);
  assert.match(translateReportStatus(TRANSLATIONS.bn, "awaiting_verification"), /[\u0980-\u09FF]/);

  assert.equal(translateIncidentStatus(TRANSLATIONS.en, "in_progress"), "In Progress");
  assert.match(translateIncidentStatus(TRANSLATIONS.hi, "in_progress"), /[\u0900-\u097F]/);
  assert.match(translateIncidentStatus(TRANSLATIONS.bn, "in_progress"), /[\u0980-\u09FF]/);

  assert.equal(translateLocationStatus(TRANSLATIONS.en, "verified"), "Location Verified");
  assert.match(translateLocationStatus(TRANSLATIONS.hi, "verified"), /[\u0900-\u097F]/);
  assert.match(translateLocationStatus(TRANSLATIONS.bn, "verified"), /[\u0980-\u09FF]/);

  assert.equal(translateRole(TRANSLATIONS.en, "operator"), "Operator");
  assert.match(translateRole(TRANSLATIONS.hi, "operator"), /[\u0900-\u097F]/);
  assert.match(translateRole(TRANSLATIONS.bn, "operator"), /[\u0980-\u09FF]/);
});
