import { isValidCoordinatePair } from "../../lib/geocoding/nominatim";
import type { Priority } from "@/types/emergency";

export interface VerifiedMapPoint {
  id: string;
  title: string;
  locationName: string;
  priority: Priority;
  status: string;
  affectedCount: number;
  latitude: number;
  longitude: number;
}

export function filterVerifiedMapPoints<
  T extends {
    id: string;
    status?: string;
    mergedIntoId?: string | null;
    locationVerificationStatus?: string;
    latitude?: number | null;
    longitude?: number | null;
  }
>(items: T[]): T[] {
  return items.filter(
    (item) =>
      item.status !== "rejected" &&
      !item.mergedIntoId &&
      item.locationVerificationStatus === "verified" &&
      isValidCoordinatePair(item.latitude, item.longitude)
  );
}
