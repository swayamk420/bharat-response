import type { UiLanguage } from "./types";

const EXACT_EXPLANATION_MAP: Record<string, { hi: string; bn: string }> = {
  "Location is unclear or missing.": {
    hi: "स्थान अस्पष्ट या अनुपस्थित है।",
    bn: "অবস্থান অস্পষ্ট বা অনুপস্থিত।"
  },
  "Incident type is missing.": {
    hi: "घटना का प्रकार अनुपस्थित है।",
    bn: "ঘটনার ধরন অনুপস্থিত।"
  },
  "Number of affected, injured, or trapped people is unknown.": {
    hi: "प्रभावित, घायल या फंसे लोगों की संख्या अज्ञात है।",
    bn: "ক্ষতিগ্রস্ত, আহত বা আটকে পড়া মানুষের সংখ্যা অজানা।"
  },
  "Extracted information contains contradictory details.": {
    hi: "निकाली गई जानकारी में परस्पर विरोधी विवरण हैं।",
    bn: "সংগৃহীত তথ্যে পরস্পরবিরোধী বিবরণ রয়েছে।"
  },
  "Message appears suspicious or unreliable.": {
    hi: "संदेश संदिग्ध या अविश्वसनीय प्रतीत होता है।",
    bn: "বার্তাটি সন্দেহজনক বা অবিশ্বাস্য বলে মনে হচ্ছে।"
  },
  "Insufficient supporting text evidence for key extracted fields.": {
    hi: "मुख्य फ़ील्ड के लिए पर्याप्त सहायक पाठ प्रमाण नहीं है।",
    bn: "মূল ফিল্ডগুলোর জন্য পর্যাপ্ত পাঠ্য প্রমাণ নেই।"
  },
  "Contradictory counts: trapped people exceeds total affected people.": {
    hi: "विरोधाभासी संख्या: फंसे लोगों की संख्या कुल प्रभावित लोगों से अधिक है।",
    bn: "পরস্পরবিরোধী সংখ্যা: আটকে পড়া মানুষের সংখ্যা মোট ক্ষতিগ্রস্তের চেয়ে বেশি।"
  },
  "Contradictory counts: injured people exceeds total affected people.": {
    hi: "विरोधाभासी संख्या: घायल लोगों की संख्या कुल प्रभावित लोगों से अधिक है।",
    bn: "পরস্পরবিরোধী সংখ্যা: আহত মানুষের সংখ্যা মোট ক্ষতিগ্রস্তের চেয়ে বেশি।"
  },
  "High priority assigned due to validated injuries, significant affected population (>=10), or high-confidence immediate urgency.": {
    hi: "मान्य चोटों, अधिक प्रभावित जनसंख्या (>=10), या उच्च-विश्वास तत्काल तात्कालिकता के आधार पर उच्च प्राथमिकता दी गई।",
    bn: "যাচাইকৃত আহত, উল্লেখযোগ্য ক্ষতিগ্রস্ত জনসংখ্যা (>=10), বা উচ্চ-আস্থার জরুরি অবস্থার কারণে উচ্চ অগ্রাধিকার নির্ধারিত হয়েছে।"
  },
  "Medium priority assigned based on moderate urgency, resource request, or limited affected count.": {
    hi: "मध्यम तात्कालिकता, संसाधन अनुरोध, या सीमित प्रभावित संख्या के आधार पर मध्यम प्राथमिकता दी गई।",
    bn: "মাঝারি জরুরি অবস্থা, সম্পদের অনুরোধ বা সীমিত ক্ষতিগ্রস্তের সংখ্যার ভিত্তিতে মাঝারি অগ্রাধিকার নির্ধারিত হয়েছে।"
  },
  "Low priority assigned because no immediate threat to life, injuries, or trapped persons were substantiated.": {
    hi: "जीवन के लिए किसी तत्काल खतरे, चोट या फंसे लोगों की पुष्टि न होने के कारण कम प्राथमिकता दी गई।",
    bn: "জীবনের তাৎক্ষণिक ঝুঁকি, আহত বা আটকে পড়ার প্রমাণ না থাকায় নিম্ন অগ্রাধিকার নির্ধারিত হয়েছে।"
  }
};

/**
 * Presentation-layer localization for deterministic system explanations.
 * Never mutates stored database records or original citizen/AI evidence.
 */
export function translateSystemExplanation(text: string, lang: UiLanguage): string {
  if (lang === "en" || !text) return text;

  const exact = EXACT_EXPLANATION_MAP[text];
  if (exact) return exact[lang];

  const critMatch = text.match(
    /^Critical priority assigned by deterministic rules based on validated life-safety indicators \((.+)\)\.$/
  );
  if (critMatch) {
    return lang === "hi"
      ? `मान्य जीवन-सुरक्षा संकेतकों (${critMatch[1]}) के आधार पर नियतात्मक नियमों द्वारा गंभीर प्राथमिकता दी गई।`
      : `যাচাইকৃত জীবন-নিরাপত্তা সূচকগুলোর (${critMatch[1]}) ভিত্তিতে নির্ধারিত নিয়ম দ্বারা জরুরি অগ্রাধিকার দেওয়া হয়েছে।`;
  }

  const confMatch = text.match(
    /^AI confidence \(([\d.]+)\) is below threshold \(([\d.]+)\)\.$/
  );
  if (confMatch) {
    return lang === "hi"
      ? `AI विश्वास स्कोर (${confMatch[1]}) निर्धारित सीमा (${confMatch[2]}) से कम है।`
      : `AI আত্মবিশ্বাস (${confMatch[1]}) নির্ধারিত সীমা (${confMatch[2]})-এর নিচে।`;
  }

  return text;
}
