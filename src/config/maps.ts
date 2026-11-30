/**
 * Google Maps JavaScript API key para el navegador. Solo sale de
 * NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: cualquier variable sin prefijo quedaría
 * publicada en el bundle.
 */
export const googleMapsBrowserApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

/**
 * Google Maps Map ID required for AdvancedMarkerElement.
 */
export const googleMapsMapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID ?? "";
