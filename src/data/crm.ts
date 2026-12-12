/**
 * Configuración de la captura de leads (CRM) de `/solicitar-cobertura`.
 *
 * El sitio es 100% estático, así que el alta del lead se hace desde el
 * navegador con un `fetch` POST silencioso contra la API Enlaces
 * (`system/lead`). La UI nunca depende de esa respuesta: WhatsApp se abre
 * primero y el POST corre en segundo plano (ver `utils/lead-sinks.ts`).
 *
 * El endpoint se elige por entorno:
 *   - `astro dev` apunta al backend local (`http://localhost:4500/api`).
 *   - `astro build` apunta a producción
 *     (`https://api-ingresos-enlaces-playa.munyaal.app/api`).
 *   - `PUBLIC_ENLACES_API_URL` permite sobreescribir la base en build
 *     (staging, túneles, etc.) sin tocar este archivo.
 *
 * Seguridad: la base es pública por diseño y viaja en el bundle del cliente.
 * No poner aquí llaves secretas; la protección real vive en el backend
 * (CORS, rate limit y validación).
 */
const CRM_API = {
  /** Backend local (`enlaces-backend` vía Docker en el puerto 4500). */
  dev: "http://localhost:4500/api",
  /** API Enlaces en producción. */
  prod: "https://api-ingresos-enlaces-playa.munyaal.app/api",
} as const;

/** Ruta del alta de leads en la API Enlaces. */
const CRM_PATH = "/system/lead";

/** Override opcional de la base, definido en tiempo de build. */
const OVERRIDE = import.meta.env.PUBLIC_ENLACES_API_URL?.trim();

/** Base de la API Enlaces (sin slash final). */
export const API_ENLACES_URL = (
  OVERRIDE || (import.meta.env.DEV ? CRM_API.dev : CRM_API.prod)
).replace(/\/+$/, "");

/** Endpoint final del alta silenciosa de leads. */
export const LEAD_ENDPOINT = `${API_ENLACES_URL}${CRM_PATH}`;

export const CRM = {
  /** URL de intake del CRM. */
  endpoint: LEAD_ENDPOINT,
  /** Contrato del payload interno. Subir cuando cambie la forma de `Lead`. */
  schemaVersion: 4,
  /** Tiempo máximo de espera del POST antes de abandonarlo en silencio. */
  timeoutMs: 8000,
} as const;

/** `true` cuando hay un endpoint configurado y la captura está activa. */
export const CRM_ENABLED = CRM.endpoint.length > 0;
