export const MAX_REPORT_MESSAGE_LENGTH = 2000;
export const MAX_BULK_REPORTS = 25;

/**
 * Normalizes control characters and enforces maximum input length without
 * translating or altering the citizen's original wording.
 */
export function sanitizeCitizenMessage(raw: string): string {
  if (typeof raw !== "string") return "";
  // Strip ASCII control characters except tab/newline/carriage return
  const cleaned = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  return cleaned.trim().slice(0, MAX_REPORT_MESSAGE_LENGTH);
}

/**
 * Masks unnecessary personal identifiers (phone numbers, emails, Aadhaar-like 12-digit IDs)
 * before sending untrusted citizen text to an external AI model.
 */
export function maskPiiForModel(message: string): string {
  return message
    // Email addresses
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]")
    // Indian mobile numbers (+91 or 10-digit starting 6-9)
    .replace(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, "[REDACTED_PHONE]")
    // 12-digit Aadhaar-like numbers (with optional spaces/hyphens)
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[REDACTED_ID]");
}

export async function readJsonWithSizeLimit(
  request: Request,
  maxBytes: number
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; error: string }
> {
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return { ok: false, status: 400, error: "Unable to read request body." };
  }

  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: "Request payload exceeds maximum allowed size."
    };
  }

  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON request body." };
  }
}
