import { Language } from "@/types/emergency";

export function detectLanguage(text: string): Language | "Unknown" {
  if (!text || !text.trim()) return "Unknown";

  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasBengali = /[\u0980-\u09FF]/.test(text);

  const lower = text.toLowerCase();

  // Romanized Bengali patterns
  const romBengaliKeywords = [
    "hoyeche", "atke", "ache", "achen", "barir", "bhitore", "bhitor",
    "bonna", "bonnar", "karone", "onek", "manush", "elakay", "amader", "amar", "jol"
  ];

  // Romanized Hindi patterns
  const romHindiKeywords = [
    "gaya", "hai", "hain", "fase", "ghar", "mein", "log", "ho gaya",
    "huye", "pani", "karne", "bachao", "madad", "baadh", "aag"
  ];

  // English indicators
  const englishKeywords = [
    "the", "is", "are", "trapped", "flood", "flooding", "building", "people",
    "rescue", "water", "fire", "emergency", "help", "road", "collapsed", "need", "urgent", "injured"
  ];

  const hasRomBengali = romBengaliKeywords.some((w) => new RegExp(`\\b${w}\\b`, "i").test(lower));
  const hasRomHindi = romHindiKeywords.some((w) => new RegExp(`\\b${w}\\b`, "i").test(lower));
  const hasEnglish = englishKeywords.some((w) => new RegExp(`\\b${w}\\b`, "i").test(lower));

  const hasHindiSignal = hasDevanagari || hasRomHindi;
  const hasBengaliSignal = hasBengali || hasRomBengali;

  if (hasHindiSignal && hasBengaliSignal && hasEnglish) {
    return "Mixed Hindi-Bengali-English";
  }
  if (hasDevanagari && hasBengali) {
    return "Mixed";
  }
  if (hasHindiSignal && hasEnglish) {
    return "Mixed Hindi-English";
  }
  if (hasBengaliSignal && hasEnglish) {
    return "Mixed Bengali-English";
  }
  if (hasHindiSignal && hasBengaliSignal) {
    return "Mixed";
  }
  if (hasDevanagari) return "Hindi";
  if (hasBengali) return "Bengali";
  if (hasRomBengali) return "Romanized Bengali";
  if (hasRomHindi) return "Romanized Hindi";
  if (hasEnglish) return "English";

  return "Unknown";
}
