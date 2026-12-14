/**
 * Configuración de la captura de leads (CRM) de `/solicitar-cobertura`.
 *
 * El sitio es 100% estático, así que el alta del lead se hace desde el
 * navegador con un `fetch` POST silencioso contra la API Enlaces
 * (`system/lead`). La UI nunca depende de esa respuesta: WhatsApp se abre
 * primero y el POST corre en segundo plano (ver `utils/lead-sinks.ts`).
 *
 * El endpoint es público y vive aquí como un único literal, igual que
 * `LEAD_ENDPOINT` en `data/lead.ts`: no hay lógica por entorno ni variable
 * de entorno. Para probar contra el backend local, cambia temporalmente el
 * valor a `http://localhost:4500/api/system/lead` y revíertelo antes de
 * commitear.
 *
 * Seguridad: la URL es pública por diseño y viaja en el bundle del cliente.
 * No poner aquí llaves secretas; la protección real vive en el backend
 * (CORS, rate limit y validación).
 */
export const LEAD_ENDPOINT =
  "https://api-ingresos-enlaces-playa.munyaal.app/api/system/lead";

export const CRM = {
  /** URL de intake del CRM. */
  endpoint: LEAD_ENDPOINT,
  /** Contrato del payload interno. Subir cuando cambie la forma de `Lead`. */
  schemaVersion: 4,
  /** Tiempo máximo de espera del POST antes de abandonarlo en silencio. */
  timeoutMs: 8000,
} as const;
