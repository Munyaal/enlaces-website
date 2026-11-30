/**
 * Configuración única de Google Maps.
 *
 * Es el único lugar donde se configura la key, el Map ID y los parámetros
 * de los mapas del sitio. La consumen:
 *   - `UbicacionSection` (iframe de `/contacto`) a través de `buildMapEmbedSrc`.
 *   - El wizard de solicitud (`SolicitudWizard` + `utils/google-maps.ts`) para
 *     el mapa interactivo, el autocompletado y el geocoding inverso.
 *
 * Reglas de seguridad (ver AGENTS / decisión de una sola key):
 *   - La key es pública por diseño: viaja en el bundle del cliente. La
 *     protección real son las restricciones en Google Cloud (HTTP referrers,
 *     APIs permitidas, presupuesto y cuotas), no este archivo.
 *   - Una sola key cubre: Maps Embed API, Maps JavaScript API, Places API
 *     (New) y Geocoding API.
 *   - `MAPS_MAP_ID` no es una key ni un permiso: es el identificador del
 *     mapa (JavaScript, vector) requerido por `AdvancedMarkerElement`. Sin él
 *     el mapa interactivo no se activa y el wizard queda en modo manual.
 */

/** API key pública. Vacío = mapas en modo manual (iframe sin key). */
export const GOOGLE_MAPS_API_KEY = "AIzaSyDSG3IhQmNRyIzplY1sdgLeFm0FIuJEB2M";

/** Map ID de la consola (JavaScript, vector). Requerido por el mapa interactivo. */
export const MAPS_MAP_ID = "d6f366416719759714a176e7";

/** Parámetros compartidos por los mapas del sitio. */
export const MAPS_OPTIONS = {
  language: "es",
  region: "MX",
  /** Centro inicial del mapa (Playa del Carmen). */
  center: { lat: 20.6296, lng: -87.0739 },
  /** Radio del sesgo de búsqueda del autocompletado, en metros. */
  radiusMeters: 60000,
  zoom: 16,
  /** Geocoding inverso al soltar el pin (nunca durante el arrastre). */
  reverseGeocodeOnDragEnd: true,
} as const;

/** `true` cuando hay key y los mapas pueden cargar el SDK. */
export const MAPS_ENABLED = GOOGLE_MAPS_API_KEY.length > 0;

/** `true` cuando el mapa interactivo (mapa + autocompletado) puede activarse. */
export const MAPS_INTERACTIVE_ENABLED = MAPS_ENABLED && MAPS_MAP_ID.length > 0;

/**
 * URL del iframe de un mapa, con o sin key.
 *
 * Con key usa el endpoint oficial de Embed API; sin key cae al embed clásico
 * sin key (`?output=embed`), que funciona sin autenticación. Ambos sirven
 * como confirmación visual; la selección en el mapa solo existe con la key.
 */
export const buildMapEmbedSrc = (query: string): string => {
  const q = encodeURIComponent(query);
  return MAPS_ENABLED
    ? `https://www.google.com/maps/embed/v1/place?key=${GOOGLE_MAPS_API_KEY}&q=${q}&language=${MAPS_OPTIONS.language}&region=${MAPS_OPTIONS.region}`
    : `https://www.google.com/maps?q=${q}&output=embed&hl=${MAPS_OPTIONS.language}`;
};
