/**
 * lead-sinks.ts
 *
 * Capa de entrega del lead: separa la captura (CRM) del canal de contacto
 * (WhatsApp). El wizard solo conoce `dispatchLead`, de modo que el formulario
 * y la UI no dependen del estado del endpoint.
 *
 * Orden deliberado: WhatsApp se abre **primero**, dentro del gesto del
 * usuario, porque los navegadores bloquean `window.open` tras cualquier
 * espera. El POST al CRM corre después, en segundo plano y con `keepalive`
 * para que la navegación a WhatsApp no lo cancele. Si el endpoint falla,
 * tarda o rechaza el lead, no hay reintentos ni mensajes de error: la
 * solicitud por WhatsApp ya quedó en manos del usuario.
 */
import { CRM, CRM_ENABLED } from "../data/crm";
import {
  buildMapLink,
  buildWhatsAppMessage,
  etiquetaCiudad,
  usuarioDesdeQuery,
  type Lead,
} from "./lead";

/**
 * Cuerpo que recibe `POST /system/lead` en la API Enlaces.
 *
 * Los campos nullable del backend se omiten cuando no hay dato: `user` solo
 * existe si la URL trae un `code` válido y `maps` solo si el wizard capturó
 * coordenadas (modo mapa).
 */
export interface CrmLeadPayload {
  folio: string;
  from: "website";
  canal?: string;
  name: string;
  whatsapp: string;
  email: string;
  /** Key del catálogo (`fibra-conecta`, `antena-60`, …) o `"custom"`. */
  plan: string;
  address?: string;
  maps?: string;
  user?: { id: number };
}

/** Domicilio completo: Places primero; si no, calle + colonia + ciudad. */
const direccionCompleta = (lead: Lead): string =>
  (
    lead.location.direccionCompleta ||
    [
      lead.location.direccion,
      lead.location.colonia,
      etiquetaCiudad(lead.location.ciudad),
    ]
      .filter(Boolean)
      .join(", ")
  ).trim();

/** Convierte el modelo interno del wizard al contrato del backend. */
export const toCrmPayload = (lead: Lead): CrmLeadPayload => {
  const payload: CrmLeadPayload = {
    folio: lead.id,
    from: "website",
    canal:
      typeof window === "undefined" ? undefined : window.location.hostname,
    name: lead.contact.nombre,
    whatsapp: lead.contact.whatsapp,
    email: lead.contact.email,
    plan: lead.plan?.planKey ?? "custom",
  };

  const address = direccionCompleta(lead);
  if (address) payload.address = address;

  if (lead.location.lat != null && lead.location.lng != null) {
    payload.maps = buildMapLink(lead.location.lat, lead.location.lng);
  }

  if (typeof window !== "undefined") {
    const userId = usuarioDesdeQuery(window.location.search);
    if (userId) payload.user = { id: userId };
  }

  return payload;
};

/** Abre WhatsApp con el mensaje prellenado. Devuelve si la pestaña abrió. */
export const openWhatsApp = (lead: Lead): boolean => {
  const ventana = window.open(
    buildWhatsAppMessage(lead),
    "_blank",
    "noopener,noreferrer",
  );
  return ventana !== null;
};

/** Envía el lead al CRM. `true` si responde 2xx dentro del timeout. */
export const sendToCrm = async (lead: Lead): Promise<boolean> => {
  if (!CRM_ENABLED) return false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CRM.timeoutMs);

  try {
    const response = await fetch(CRM.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toCrmPayload(lead)),
      keepalive: true,
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Entrega el lead: abre WhatsApp (sincrónico, dentro del gesto del usuario) y
 * dispara el alta en el CRM sin esperar su respuesta. El valor de retorno
 * solo indica si la pestaña de WhatsApp abrió.
 */
export const dispatchLead = (lead: Lead): boolean => {
  const abierto = openWhatsApp(lead);
  void sendToCrm(lead);
  return abierto;
};
