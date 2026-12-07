import type { DuplicateCandidate, Report } from "@/types/emergency";
import { isValidCoordinatePair } from "../../geocoding/nominatim";

export const DEDUPER_VERSION = "deduper-v1.0";
export const DEDUPER_PROXIMITY_THRESHOLD_KM = 5;

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const AMBIGUOUS_LOCATIONS = new Set([
  "unknown",
  "area",
  "main road",
  "road",
  "street",
  "city",
  "village",
  "town",
  "sector",
  "near station",
  "railway station",
  "bus stand",
  "near hospital",
  "hospital",
  "main market",
  "market",
  "bridge",
  "junction",
  "chowk",
  "crossing",
  "highway",
  "bypass",
  "colony",
  "mohalla",
  "ward",
  "block",
  "here",
  "location"
]);

export function isClearLocation(location: string | null | undefined): boolean {
  if (!location) return false;
  const norm = location.trim().toLowerCase();
  if (norm.length < 3) return false;
  if (AMBIGUOUS_LOCATIONS.has(norm)) return false;
  return true;
}

function normalizeTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3)
  );
}

function tokenJaccard(a: string, b: string): number {
  const setA = normalizeTokens(a);
  const setB = normalizeTokens(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function locationsMatch(locA: string, locB: string): boolean {
  const a = locA.trim().toLowerCase();
  const b = locB.trim().toLowerCase();
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;

  const tokensA = normalizeTokens(a);
  const tokensB = normalizeTokens(b);
  if (tokensA.size === 0 || tokensB.size === 0) return false;
  let shared = 0;
  for (const token of tokensA) {
    if (tokensB.has(token) && !AMBIGUOUS_LOCATIONS.has(token)) {
      shared += 1;
    }
  }
  const minTokens = Math.min(tokensA.size, tokensB.size);
  return minTokens >= 2 && shared >= minTokens;
}

/**
 * Finds duplicate incident candidates.
 * NON-NEGOTIABLE RULE: Never generate duplicate candidates or auto-merge
 * when location evidence is missing, unknown, or ambiguous.
 */
export function findDuplicateCandidates(
  target: Pick<
    Report,
    "id" | "originalMessage" | "location" | "incidentType" | "createdAt" | "evidence"
  > &
    Partial<Pick<Report, "latitude" | "longitude">>,
  existingReports: Report[],
  windowHours = 24
): DuplicateCandidate[] {
  if (!isClearLocation(target.location)) {
    return [];
  }

  const targetTime = new Date(target.createdAt).getTime();
  const candidates: DuplicateCandidate[] = [];

  for (const other of existingReports) {
    if (other.id === target.id) continue;
    if (other.status === "rejected" || other.mergedIntoId) continue;
    if (!isClearLocation(other.location)) continue;

    // Must share location evidence — never match on message similarity alone
    if (!locationsMatch(target.location!, other.location!)) continue;

    // Require incident type compatibility if both are known
    const typeA = target.incidentType?.trim().toLowerCase() || "";
    const typeB = other.incidentType?.trim().toLowerCase() || "";
    if (typeA && typeB && typeA !== typeB) continue;

    const otherTime = new Date(other.createdAt).getTime();
    const hoursApart = Math.abs(targetTime - otherTime) / (1000 * 60 * 60);
    if (Number.isFinite(hoursApart) && hoursApart > windowHours) continue;

    // Evaluate Haversine coordinate proximity when both reports carry valid coordinates
    let coordinateDistanceKm: number | null = null;
    if (
      isValidCoordinatePair(target.latitude, target.longitude) &&
      isValidCoordinatePair(other.latitude, other.longitude)
    ) {
      coordinateDistanceKm = haversineDistanceKm(
        target.latitude as number,
        target.longitude as number,
        other.latitude as number,
        other.longitude as number
      );
      if (coordinateDistanceKm > DEDUPER_PROXIMITY_THRESHOLD_KM) {
        continue;
      }
    }

    const msgSim = tokenJaccard(target.originalMessage, other.originalMessage);
    const sameType = Boolean(typeA && typeB && typeA === typeB);
    const matchingEvidence: string[] = [
      `Location match: "${target.location}" ~ "${other.location}"`
    ];
    if (coordinateDistanceKm !== null) {
      matchingEvidence.push(
        `Coordinate proximity: ${coordinateDistanceKm.toFixed(2)} km apart (<= ${DEDUPER_PROXIMITY_THRESHOLD_KM} km)`
      );
    }
    if (sameType) {
      matchingEvidence.push(`Incident type match: "${target.incidentType}"`);
    }
    if (Number.isFinite(hoursApart)) {
      matchingEvidence.push(`Time proximity: ${hoursApart.toFixed(1)}h apart`);
    }
    if (msgSim > 0.15) {
      matchingEvidence.push(`Message similarity: ${(msgSim * 100).toFixed(0)}%`);
    }

    const confidence = Math.min(
      0.98,
      Number(
        (
          0.45 +
          (sameType ? 0.25 : 0.05) +
          msgSim * 0.3 +
          (coordinateDistanceKm !== null ? 0.1 : 0)
        ).toFixed(2)
      )
    );

    if (confidence >= 0.55) {
      candidates.push({
        id: `DUP-${target.id}-${other.id}`,
        incidentId: target.id,
        candidateIncidentId: other.id,
        candidateMessage: other.originalMessage,
        candidateLocation: other.location,
        candidateIncidentType: other.incidentType,
        matchConfidence: confidence,
        matchingEvidence,
        explanation: `Both reports reference "${target.location}"${
          sameType ? ` and "${target.incidentType}"` : ""
        } within ${windowHours}h. Requires operator confirmation before linking.`,
        decision: "pending"
      });
    }
  }

  return candidates.sort((a, b) => b.matchConfidence - a.matchConfidence);
}
