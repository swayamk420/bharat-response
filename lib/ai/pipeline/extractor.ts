import {
  analyzeCitizenReport,
  AnalyzedReportPayload,
  GeminiServiceOptions
} from "../geminiService";

import { PROMPT_VERSIONS } from "../prompts";

export const EXTRACTOR_PROMPT_VERSION = PROMPT_VERSIONS.extractor;

export interface ExtractorStageResult {
  ok: boolean;
  payload: AnalyzedReportPayload;
  error?: string;
}

export async function runExtractorStage(
  message: string,
  reportId: string,
  options: GeminiServiceOptions = {}
): Promise<ExtractorStageResult> {
  const payload = await analyzeCitizenReport(message, reportId, options);
  const ok = payload.processingStatus === "completed";
  return {
    ok,
    payload,
    error: ok ? undefined : payload.processingError || "Extraction failed"
  };
}
