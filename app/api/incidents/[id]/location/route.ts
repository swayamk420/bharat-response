import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import {
  isValidCoordinatePair,
  NominatimGeocodingProvider
} from "@/lib/geocoding/nominatim";
import { saveLocationVerificationDb } from "@/lib/supabase/dbService";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import { VerifyLocationSchema } from "@/lib/validation/incidentSchemas";

const SuggestLocationSchema = z.object({
  locationName: z.string().trim().min(2).max(240),
  persist: z.boolean().default(false)
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`loc:suggest:${getClientIp(request.headers)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many geocoding requests." }, { status: 429 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = SuggestLocationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid location query." }, { status: 400 });
  }

  const provider = new NominatimGeocodingProvider();
  const suggestion = await provider.geocode(parsed.data.locationName);
  if (!suggestion) {
    return NextResponse.json(
      { suggestion: null, message: "Geocoding returned no suggestion; manual coordinates required." },
      { status: 200 }
    );
  }

  if (parsed.data.persist) {
    await saveLocationVerificationDb({
      incidentId: id,
      extractedLocation: parsed.data.locationName,
      suggestedLatitude: suggestion.suggestedLatitude,
      suggestedLongitude: suggestion.suggestedLongitude,
      status: "suggested",
      geocodingProvider: suggestion.provider
    });
  }

  return NextResponse.json({ suggestion }, { status: 200 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireOperatorApi(request);
  if (!auth.ok) return auth.response;

  const rl = await checkRateLimitDistributed(`loc:verify:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = VerifyLocationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid location verification payload." }, { status: 400 });
  }

  if (
    parsed.data.status === "verified" &&
    !isValidCoordinatePair(parsed.data.latitude, parsed.data.longitude)
  ) {
    return NextResponse.json(
      { error: "Valid latitude and longitude are required to verify location." },
      { status: 400 }
    );
  }

  if (parsed.data.persist) {
    const res = await saveLocationVerificationDb({
      incidentId: id,
      extractedLocation: parsed.data.extractedLocation ?? null,
      verifiedLatitude:
        parsed.data.status === "verified" ? parsed.data.latitude ?? null : null,
      verifiedLongitude:
        parsed.data.status === "verified" ? parsed.data.longitude ?? null : null,
      status: parsed.data.status,
      operatorDecision: parsed.data.operatorDecision,
      operatorId: auth.operator.email
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 503 });
    }
  }

  return NextResponse.json({
    ok: true,
    status: parsed.data.status,
    latitude: parsed.data.status === "verified" ? parsed.data.latitude : null,
    longitude: parsed.data.status === "verified" ? parsed.data.longitude : null
  });
}
