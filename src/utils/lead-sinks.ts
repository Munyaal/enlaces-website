/**
 * lead-sinks.ts
 *
 * Capa de entrega del lead: separa la captura (CRM) del canal de contacto
 * (WhatsApp). El wizard solo conoce `dispatchLead`, de modo que activar el
 * CRM no requiere tocar el formulario ni la UI.
 *
 * Orden deliberado (acordado): se abre WhatsApp **primero**, dentro del gesto
 * del usuario (antes de cualquier `await`), porque los navegadores bloquean
 * `window.open` si se llama tras una espera. El POST al CRM corre después, en
 * paralelo, con `keepalive` para que la navegación a WhatsApp no lo cancele.
 */
import { CRM, CRM_ENABLED } from "../data/crm";
import { buildWhatsAppMessage, type Lead } from "./lead";

/** Resultado de la entrega, para que la UI refleje el estado real. */
export type DeliveryStatus = "registered" | "queued" | "whatsapp-only";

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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CRM.timeoutMs);

  try {
    const response = await fetch(CRM.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": lead.id,
      },
      body: JSON.stringify(lead),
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
 * Entrega el lead a todos los destinos activos. Con el CRM apagado solo abre
 * WhatsApp; con el CRM encendido, además hace el POST y encola si falla.
 */
export const dispatchLead = async (lead: Lead): Promise<DeliveryStatus> => {
  openWhatsApp(lead);

  if (!CRM_ENABLED) {
    return "whatsapp-only";
  }

  const registered = await sendToCrm(lead);
  if (registered) {
    return "registered";
  }

  const { enqueue } = await import("./lead-outbox");
  enqueue(lead);
  return "queued";
};
