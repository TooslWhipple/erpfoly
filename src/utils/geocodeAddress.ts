import { googleMapsBrowserApiKey } from "@/config/maps";
import { geocodeFirstResult } from "@/utils/load-google-maps";

const API_KEY = googleMapsBrowserApiKey;

export interface GeocodeAddressInput {
  street: string;
  externalNumber?: string;
  neighborhoodName?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  formattedAddress: string;
}

export async function geocodeAddress(
  input: GeocodeAddressInput
): Promise<GeocodeResult | null> {
  if (!API_KEY) return null;

  const addressParts = [
    input.street,
    input.externalNumber,
    input.neighborhoodName,
    input.city,
    input.state,
    input.postalCode,
  ]
    .filter(Boolean)
    .join(", ");

  if (!addressParts.trim()) return null;

  try {
    const result = await geocodeFirstResult({ address: addressParts });
    const location = result?.geometry?.location;

    if (!result || !location) {
      return null;
    }

    const lat = location.lat();
    const lng = location.lng();

    if (!lat || !lng) {
      return null;
    }

    return {
      lat,
      lng,
      formattedAddress: result.formatted_address,
    };
  } catch {
    return null;
  }
}
