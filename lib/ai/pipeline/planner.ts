import { z } from "zod";
import type { Priority, ResourceRecommendation } from "@/types/emergency";

export const PLANNER_VERSION = "planner-v1.0";

export const ResourceRecommendationSchema = z.object({
  resourceName: z.string().trim().min(1),
  reason: z.string().trim().min(1),
  requiredQuantity: z.number().int().min(1).nullable(),
  availabilityStatus: z.string().trim().min(1),
  confidence: z.number().min(0).max(1),
  approvalStatus: z.literal("pending"),
  missingInfo: z.array(z.string())
});

export const ResourceRecommendationListSchema = z.array(ResourceRecommendationSchema);

export interface PlannerInput {
  incidentId: string;
  incidentType: string | null;
  priority: Priority;
  verifiedLocation: string | null;
  affectedPeople: number | null;
  injuredPeople: number | null;
  trappedPeople: number | null;
  requiredResources: string[];
  availableResources?: Record<string, number>;
}

function normalizeInventoryKey(name: string): string {
  return name.trim().toLowerCase().replace(/s\b/g, "").replace(/\s+/g, " ");
}

function getAvailability(
  resourceName: string,
  availableResources?: Record<string, number>
): string {
  if (!availableResources) return "Availability unknown";
  const targetLower = resourceName.toLowerCase();
  const targetNorm = normalizeInventoryKey(resourceName);
  const key = Object.keys(availableResources).find((k) => {
    const kl = k.toLowerCase();
    return kl === targetLower || normalizeInventoryKey(k) === targetNorm;
  });
  if (!key) return "Availability unknown";
  const count = availableResources[key];
  if (typeof count !== "number" || !Number.isFinite(count)) {
    return "Availability unknown";
  }
  return count > 0 ? `${count} unit(s) reported available` : "0 units available";
}

/**
 * Generates operator-reviewable resource recommendations.
 * Never invents availability and never claims a team has been dispatched.
 */
export function runPlannerStage(input: PlannerInput): ResourceRecommendation[] {
  const missingInfo: string[] = [];
  if (!input.verifiedLocation) missingInfo.push("Verified location is missing");
  if (input.affectedPeople === null) missingInfo.push("Affected people count unknown");
  if (input.injuredPeople === null) missingInfo.push("Injured people count unknown");
  if (input.trappedPeople === null) missingInfo.push("Trapped people count unknown");

  const suggestions: Array<Omit<ResourceRecommendation, "id" | "incidentId">> = [];
  const typeLower = (input.incidentType || "").toLowerCase();
  const trapped = input.trappedPeople ?? 0;
  const injured = input.injuredPeople ?? 0;
  const affected = input.affectedPeople ?? 0;

  if (injured > 0 || typeLower.includes("medical") || typeLower.includes("fire") || typeLower.includes("collapse")) {
    suggestions.push({
      resourceName: "Ambulances",
      reason:
        injured > 0
          ? `${injured} injured person(s) reported; emergency medical transport recommended.`
          : `Incident type (${input.incidentType || "emergency"}) carries injury risk.`,
      requiredQuantity: injured > 0 ? Math.max(1, Math.ceil(injured / 2)) : null,
      availabilityStatus: getAvailability("Ambulances", input.availableResources),
      confidence: injured > 0 ? 0.9 : 0.72,
      approvalStatus: "pending",
      missingInfo
    });
    suggestions.push({
      resourceName: "Medical teams",
      reason: "On-site triage and trauma stabilization recommended.",
      requiredQuantity: injured >= 5 ? 2 : injured > 0 ? 1 : null,
      availabilityStatus: getAvailability("Medical teams", input.availableResources),
      confidence: injured > 0 ? 0.88 : 0.7,
      approvalStatus: "pending",
      missingInfo
    });
  }

  if (typeLower.includes("flood") || typeLower.includes("water")) {
    suggestions.push({
      resourceName: "Rescue boats",
      reason:
        trapped > 0
          ? `Flood incident with ${trapped} trapped person(s) requires water rescue.`
          : "Flooding reported; water evacuation capability recommended.",
      requiredQuantity: trapped > 0 ? Math.max(1, Math.ceil(trapped / 4)) : null,
      availabilityStatus: getAvailability("Rescue boats", input.availableResources),
      confidence: trapped > 0 ? 0.92 : 0.78,
      approvalStatus: "pending",
      missingInfo
    });
  }

  if (
    typeLower.includes("fire") ||
    typeLower.includes("collapse") ||
    typeLower.includes("hazmat") ||
    typeLower.includes("gas") ||
    trapped > 0
  ) {
    suggestions.push({
      resourceName: "Fire and rescue teams",
      reason:
        trapped > 0
          ? `${trapped} trapped person(s) require structural/technical rescue.`
          : `Incident type (${input.incidentType}) requires fire/rescue response.`,
      requiredQuantity: trapped >= 5 ? 2 : 1,
      availabilityStatus: getAvailability("Fire and rescue teams", input.availableResources),
      confidence: trapped > 0 ? 0.9 : 0.76,
      approvalStatus: "pending",
      missingInfo
    });
  }

  if (affected >= 10 || typeLower.includes("flood") || typeLower.includes("landslide")) {
    suggestions.push({
      resourceName: "Food and water supplies",
      reason:
        affected >= 10
          ? `${affected} affected people may require emergency rations and drinking water.`
          : "Disaster-affected residents may require basic relief supplies.",
      requiredQuantity: null,
      availabilityStatus: getAvailability("Food and water supplies", input.availableResources),
      confidence: affected >= 10 ? 0.82 : 0.65,
      approvalStatus: "pending",
      missingInfo
    });
  }

  if (affected >= 25 || typeLower.includes("collapse") || typeLower.includes("flood")) {
    suggestions.push({
      resourceName: "Temporary shelters",
      reason: "Displaced residents may require safe temporary shelter.",
      requiredQuantity: null,
      availabilityStatus: getAvailability("Temporary shelters", input.availableResources),
      confidence: affected >= 25 ? 0.8 : 0.62,
      approvalStatus: "pending",
      missingInfo
    });
  }

  const resourcesText = input.requiredResources.join(" ").toLowerCase();
  const policeKeywordRegex =
    /\b(police|law enforcement|patrol|crowd|crowd control|traffic|roadblock|road block|jam|congestion|security|threat|looting|riot|unrest|protest|stampede|crush|violence|assault)\b/;
  const hasPoliceEvidence =
    policeKeywordRegex.test(typeLower) || policeKeywordRegex.test(resourcesText);

  if (hasPoliceEvidence) {
    const explicitPolice =
      /\b(police|law enforcement|patrol)\b/.test(resourcesText) ||
      /\bpolice\b/.test(typeLower);
    suggestions.push({
      resourceName: "Police",
      reason: explicitPolice
        ? "Citizen report explicitly requests police assistance or law enforcement support."
        : `Incident indicators (${input.incidentType || input.requiredResources.join(", ")}) require crowd control, traffic management, or security support.`,
      requiredQuantity: null,
      availabilityStatus: getAvailability("Police", input.availableResources),
      confidence: explicitPolice ? 0.88 : 0.78,
      approvalStatus: "pending",
      missingInfo
    });
  }

  if (suggestions.length === 0 || input.priority === "critical" || input.priority === "high") {
    suggestions.push({
      resourceName: "Disaster-relief teams",
      reason:
        input.requiredResources.length > 0
          ? `Citizen report requested: ${input.requiredResources.join(", ")}.`
          : `General assessment and coordination recommended (${input.priority} priority).`,
      requiredQuantity: null,
      availabilityStatus: getAvailability("Disaster-relief teams", input.availableResources),
      confidence: input.requiredResources.length > 0 ? 0.82 : 0.65,
      approvalStatus: "pending",
      missingInfo
    });
  }

  // Deduplicate by resourceName and validate with Zod
  const unique = Array.from(
    new Map(suggestions.map((s) => [s.resourceName, s])).values()
  );
  const validated = ResourceRecommendationListSchema.parse(unique);

  return validated.map((item, idx) => ({
    ...item,
    id: `REC-${input.incidentId}-${idx + 1}`,
    incidentId: input.incidentId
  }));
}
