import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimitDistributed, getClientIp } from "@/lib/rateLimit";
import {
  isValidCoordinatePair,
  NominatimGeocodingProvider
} from "@/lib/geocoding/nominatim";
import { saveLocationVerificationDb } from "@/lib/supabase/dbService";
import { requireOperatorApi } from "@/lib/auth/operatorAuth";
import {
  isValidIdentifier,
  VerifyLocationSchema
} from "@/lib/validation/incidentSchemas";
import { parseJsonBodyWithSchema } from "@/lib/security";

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
  if (!isValidIdentifier(id)) {
    return NextResponse.json({ error: "Invalid incident ID." }, { status: 400 });
  }

  const bodyParsed = await parseJsonBodyWithSchema(request, 16_384, SuggestLocationSchema, {
    fallbackError: "Invalid location query."
  });
  if (!bodyParsed.ok) return bodyParsed.response;

  const provider = new NominatimGeocodingProvider();
  const suggestion = await provider.geocode(bodyParsed.data.locationName);
  if (!suggestion) {
    return NextResponse.json(
      { suggestion: null, message: "Geocoding returned no suggestion; manual coordinates required." },
      { status: 200 }
    );
  }

  if (bodyParsed.data.persist) {
    await saveLocationVerificationDb({
      incidentId: id.trim(),
      extractedLocation: bodyParsed.data.locationName,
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
  if (!isValidIdentifier(id)) {
    return NextResponse.json({ error: "Invalid incident ID." }, { status: 400 });
  }

  const bodyParsed = await parseJsonBodyWithSchema(request, 16_384, VerifyLocationSchema, {
    fallbackError: "Invalid location verification payload."
  });
  if (!bodyParsed.ok) return bodyParsed.response;

  if (
    bodyParsed.data.status === "verified" &&
    !isValidCoordinatePair(bodyParsed.data.latitude, bodyParsed.data.longitude)
  ) {
    return NextResponse.json(
      { error: "Valid latitude and longitude are required to verify location." },
      { status: 400 }
    );
  }

  if (bodyParsed.data.persist) {
    const res = await saveLocationVerificationDb({
      incidentId: id.trim(),
      extractedLocation: bodyParsed.data.extractedLocation ?? null,
      verifiedLatitude:
        bodyParsed.data.status === "verified" ? bodyParsed.data.latitude ?? null : null,
      verifiedLongitude:
        bodyParsed.data.status === "verified" ? bodyParsed.data.longitude ?? null : null,
      status: bodyParsed.data.status,
      operatorDecision: bodyParsed.data.operatorDecision,
      operatorId: auth.operator.email
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 503 });
    }
  }

  return NextResponse.json({
    ok: true,
    status: bodyParsed.data.status,
    latitude: bodyParsed.data.status === "verified" ? bodyParsed.data.latitude : null,
    longitude: bodyParsed.data.status === "verified" ? bodyParsed.data.longitude : null
  });
}
