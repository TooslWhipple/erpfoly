import { googleMapsBrowserApiKey } from "@/config/maps";

/**
 * Carga compartida de la Google Maps JavaScript API para el navegador.
 *
 * Las utilidades que geocodifican antes de que haya un mapa montado
 * (`geocodeMunicipality`, `geocodeAddress`) la necesitan por su cuenta: el
 * servicio web `geocode/json` rechaza la clave restringida por referrer, el
 * `google.maps.Geocoder` de la API JS no.
 *
 * Convive con `google-map-react` (que carga Maps con `@googlemaps/js-api-loader`):
 * - si Maps ya está cargado, o otro cargador ya instaló `google.maps.importLibrary`,
 *   se reutiliza y no se inserta otro script;
 * - si se carga aquí primero, se instala el mismo `importLibrary` del cargador
 *   dinámico oficial, así que `js-api-loader` lo detecta y no duplica el script.
 */

const MAPS_JS_URL = "https://maps.googleapis.com/maps/api/js";
const MAPS_SCRIPT_ID = "foly-google-maps-js";
const MAPS_LOADED_CALLBACK = "__folyGoogleMapsLoaded";

export interface GoogleMapsLatLng {
  lat: () => number;
  lng: () => number;
}

export interface GoogleMapsGeocoderResult {
  formatted_address: string;
  geometry: {
    location: GoogleMapsLatLng;
  };
}

export interface GoogleMapsGeocoderRequest {
  address: string;
  region?: string;
}

interface GoogleMapsGeocoder {
  geocode: (request: GoogleMapsGeocoderRequest) => Promise<{ results: GoogleMapsGeocoderResult[] }>;
}

export interface GoogleMapsApi {
  Geocoder: new () => GoogleMapsGeocoder;
}

interface GoogleMapsNamespace extends Partial<GoogleMapsApi> {
  importLibrary?: (libraryName: string) => Promise<unknown>;
  [MAPS_LOADED_CALLBACK]?: () => void;
}

interface GoogleMapsGlobal {
  google?: {
    maps?: GoogleMapsNamespace;
  };
}

let googleMapsPromise: Promise<GoogleMapsApi> | null = null;

function getMapsNamespace(): GoogleMapsNamespace | undefined {
  return (globalThis as GoogleMapsGlobal).google?.maps;
}

function hasGeocoder(maps: GoogleMapsNamespace | undefined): maps is GoogleMapsNamespace & GoogleMapsApi {
  return typeof maps?.Geocoder === "function";
}

/**
 * Instala `google.maps.importLibrary` como lo hace el cargador dinámico oficial:
 * el primer `importLibrary` inserta el script una sola vez y, al cargar, la API
 * real reemplaza este `importLibrary` en el mismo objeto `google.maps`.
 */
function installMapsBootstrap(apiKey: string): GoogleMapsNamespace {
  const mapsGlobal = globalThis as GoogleMapsGlobal;
  const googleGlobal = mapsGlobal.google ?? (mapsGlobal.google = {});
  const maps = googleGlobal.maps ?? (googleGlobal.maps = {});

  if (maps.importLibrary) {
    return maps;
  }

  const requestedLibraries = new Set<string>();
  let scriptPromise: Promise<void> | null = null;

  const loadScript = (): Promise<void> => {
    if (scriptPromise) {
      return scriptPromise;
    }

    scriptPromise = new Promise<void>((resolve, reject) => {
      const params = new URLSearchParams({
        key: apiKey,
        libraries: [...requestedLibraries].join(","),
        callback: `google.maps.${MAPS_LOADED_CALLBACK}`,
      });
      const script = document.createElement("script");
      script.id = MAPS_SCRIPT_ID;
      script.async = true;
      script.src = `${MAPS_JS_URL}?${params.toString()}`;
      script.onerror = () => {
        scriptPromise = null;
        script.remove();
        reject(new Error("No se pudo cargar Google Maps."));
      };
      maps[MAPS_LOADED_CALLBACK] = resolve;
      document.head.append(script);
    });

    return scriptPromise;
  };

  const bootstrapImportLibrary = async (libraryName: string): Promise<unknown> => {
    requestedLibraries.add(libraryName);
    await loadScript();
    if (!maps.importLibrary || maps.importLibrary === bootstrapImportLibrary) {
      throw new Error("Google Maps cargó sin importLibrary.");
    }
    return maps.importLibrary(libraryName);
  };

  maps.importLibrary = bootstrapImportLibrary;
  return maps;
}

async function resolveGoogleMaps(): Promise<GoogleMapsApi> {
  const loadedMaps = getMapsNamespace();
  if (hasGeocoder(loadedMaps)) {
    return loadedMaps;
  }

  if (!googleMapsBrowserApiKey) {
    throw new Error("Configura NEXT_PUBLIC_GOOGLE_MAPS_API_KEY para cargar Google Maps.");
  }

  const maps = installMapsBootstrap(googleMapsBrowserApiKey);
  if (!maps.importLibrary) {
    throw new Error("Google Maps importLibrary no está disponible.");
  }
  await maps.importLibrary("geocoding");

  const readyMaps = getMapsNamespace();
  if (!hasGeocoder(readyMaps)) {
    throw new Error("Google Maps cargó sin Geocoder.");
  }
  return readyMaps;
}

/**
 * Resuelve con `window.google.maps` (con `Geocoder` disponible). Si Maps aún no
 * está cargado, inserta el script una sola vez; las llamadas concurrentes
 * comparten la misma promesa. Si la carga falla, la siguiente llamada reintenta.
 */
export function loadGoogleMaps(): Promise<GoogleMapsApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps solo se carga en el navegador."));
  }

  const loadedMaps = getMapsNamespace();
  if (hasGeocoder(loadedMaps)) {
    return Promise.resolve(loadedMaps);
  }

  if (!googleMapsPromise) {
    googleMapsPromise = resolveGoogleMaps().catch((error: unknown) => {
      googleMapsPromise = null;
      throw error;
    });
  }
  return googleMapsPromise;
}

/**
 * Geocodifica con `google.maps.Geocoder` y devuelve el primer resultado, o
 * `null` si Google no encuentra la dirección. Un fallo al cargar Maps se propaga.
 */
export async function geocodeFirstResult(
  request: GoogleMapsGeocoderRequest
): Promise<GoogleMapsGeocoderResult | null> {
  const maps = await loadGoogleMaps();
  const geocoder = new maps.Geocoder();

  try {
    const { results } = await geocoder.geocode(request);
    return results[0] ?? null;
  } catch {
    return null;
  }
}
