/**
 * Configuración de la captura de leads (CRM).
 *
 * El sitio es 100% estático y hoy **no tiene backend**, así que la captura
 * real del lado de la empresa no existe todavía. Este archivo es el "espacio"
 * donde se enchufa el CRM sin tocar ni un campo del formulario ni la UI:
 *
 *   - Con `endpoint` vacío, `dispatchLead` solo abre WhatsApp con el mensaje
 *     ya armado. El lead se crea con su folio y viaja dentro del mensaje,
 *     pero no se persiste en la empresa.
 *   - Al pegar aquí la URL de intake del CRM, `CRM_ENABLED` pasa a `true` y
 *     `dispatchLead` hace un `POST` en paralelo a la apertura de WhatsApp.
 *     Si el POST falla, el lead queda en la cola local (`lead-outbox.ts`) y
 *     se reintenta en la siguiente visita del mismo dispositivo.
 *
 * TODO(CRM): cuando exista el endpoint, actualizar también el texto de
 * `/aviso-de-privacidad` (finalidades, transferencias y encargados del
 * tratamiento) y reinstalar el campo `consent` en el lead.
 *
 * TODO(privacidad): el formulario ya no pide aceptación del aviso de
 * privacidad (aún no está listo). Al publicarlo, reinstalar el checkbox y el
 * campo `consent` en `Lead` (accepted/version/acceptedAt).
 *
 * Seguridad: `endpoint` es una URL pública sujeta a CORS y rate limit del
 * lado del receptor. **Nunca** poner una API key secreta aquí: viaja en el
 * bundle del cliente.
 */
export const CRM = {
  /** URL de intake del CRM. Vacío = captura deshabilitada. */
  endpoint: "",
  /** Contrato del payload. Subir cuando cambie la forma de `Lead`. */
  schemaVersion: 3,
  /** Tiempo máximo de espera del POST antes de encolar el lead. */
  timeoutMs: 8000,
} as const;

/** `true` cuando hay un endpoint configurado y la captura está activa. */
export const CRM_ENABLED = CRM.endpoint.length > 0;
