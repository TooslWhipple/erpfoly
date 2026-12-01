import { googleMapsBrowserApiKey } from "@/config/maps";
import type { GeoPoint } from "@/types/shipping-costs.types";
import { geocodeFirstResult } from "@/utils/load-google-maps";

const geocodeCache = new Map<string, GeoPoint>();

export function clearMunicipalityGeocodeCache(): void {
  geocodeCache.clear();
}

export async function geocodeMunicipality(
  municipalityName: string,
  stateName: string
): Promise<GeoPoint> {
  const cacheKey = `${municipalityName}__${stateName}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  if (!googleMapsBrowserApiKey) {
    throw new Error("Configura NEXT_PUBLIC_GOOGLE_MAPS_API_KEY para geocodificar.");
  }

  const address = `${municipalityName}, ${stateName}, México`;
  const result = await geocodeFirstResult({ address, region: "mx" });

  if (!result?.geometry?.location) {
    throw new Error(`No se pudo geocodificar ${municipalityName} (${stateName}).`);
  }

  const { location } = result.geometry;
  const point = { lat: location.lat(), lng: location.lng() };
  geocodeCache.set(cacheKey, point);
  return point;
}
