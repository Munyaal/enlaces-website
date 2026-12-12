/**
 * lead.ts
 *
 * Modelo canónico del lead de solicitud de cobertura y las funciones puras
 * que lo construyen, validan y convierten a mensaje de WhatsApp.
 *
 * Es client-safe (no importa `astro:content`): lo usa el `<script>` del
 * wizard. `Lead` es el modelo interno; `lead-sinks.ts` lo traduce al
 * contrato `CrmLeadPayload` que recibe la API Enlaces. `schemaVersion`
 * permite versionar el modelo sin romper la UI.
 *
 * Reglas de privacidad que no deben romperse:
 *   - El mensaje de WhatsApp y el POST son los únicos lugares donde viajan
 *     datos personales. Los eventos de analítica (GTM) solo llevan folio,
 *     ciudad, plan y origen; nunca nombre, teléfono ni dirección.
 *   - El consentimiento se guarda con su versión y fecha, no como booleano
 *     suelto.
 */
import { CRM } from "../data/crm";
import { SITE } from "../data/site";
import { CIUDADES, type CiudadId } from "../data/solicitud";
import { sanitizePhone } from "./helpers";

/** Origen del lead. Determina de dónde vino el usuario. */
export type LeadSource = "home" | "cobertura" | "plan" | "directa";

/** Ubicación del domicilio. `lat`/`lng`/`placeId` solo existen con Maps. */
export interface UbicacionLead {
  direccion: string;
  colonia: string;
  ciudad: CiudadId | "";
  referencias?: string;
  /** Dirección completa tal como la devuelve Places (`formatted_address`). */
  direccionCompleta?: string;
  lat?: number;
  lng?: number;
  placeId?: string;
}

/** Plan elegido. `null` = "quiero que me asesoren". */
export interface PlanSeleccionLead {
  tecnologiaId: string;
  tecnologiaLabel: string;
  planId: string;
  /** Key del catálogo del CRM (`fibra-conecta`, `antena-60`, …). */
  planKey: string;
  nombre: string;
  megas: number;
  prontoPago: string;
}

/** Modelo interno del wizard; de aquí salen el mensaje y el payload del CRM. */
export interface Lead {
  id: string;
  schemaVersion: number;
  createdAt: string;
  source: LeadSource;
  attribution: {
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    referrer?: string;
    landingPath: string;
  };
  contact: { nombre: string; whatsapp: string; email: string };
  location: UbicacionLead;
  plan: PlanSeleccionLead | null;
}

/** Errores de validación por campo (`id` del control). */
export type ErroresCampo = Record<string, string>;

/** Genera un folio corto, legible y suficientemente único. */
export const generarFolio = (): string =>
  `EP-${Date.now().toString(36).toUpperCase().slice(-6)}`;

/** Normaliza un WhatsApp a 10 dígitos (quita espacios y prefijo `52`). */
export const normalizarWhatsapp = (raw: string): string => {
  const digitos = sanitizePhone(raw);
  return digitos.length === 12 && digitos.startsWith("52")
    ? digitos.slice(2)
    : digitos;
};

/** Enlace de Google Maps a partir de coordenadas, para el asesor. */
export const buildMapLink = (lat: number, lng: number): string =>
  `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

/** Atribución de la URL actual, sin PII. */
const buildAttribution = (): Lead["attribution"] => {
  const landingPath =
    typeof window === "undefined" ? "/solicitar-cobertura" : window.location.pathname;

  if (typeof window === "undefined") return { landingPath };

  const params = new URLSearchParams(window.location.search);
  const pick = (key: string): string | undefined => params.get(key) ?? undefined;

  return {
    utmSource: pick("utm_source"),
    utmMedium: pick("utm_medium"),
    utmCampaign: pick("utm_campaign"),
    referrer: document.referrer || undefined,
    landingPath,
  };
};

/**
 * Crea un `Lead` listo para entregar, con folio y fecha.
 *
 * TODO(privacidad): reinstalar el campo `consent` (accepted/version/acceptedAt)
 * en el payload y en el formulario cuando el aviso de privacidad esté listo.
 */
export const crearLead = (input: {
  source: LeadSource;
  contact: { nombre: string; whatsapp: string; email: string };
  location: UbicacionLead;
  plan: PlanSeleccionLead | null;
}): Lead => {
  const ahora = new Date();
  const iso = ahora.toISOString();

  return {
    id: generarFolio(),
    schemaVersion: CRM.schemaVersion,
    createdAt: iso,
    source: input.source,
    attribution: buildAttribution(),
    contact: {
      nombre: input.contact.nombre.trim(),
      whatsapp: normalizarWhatsapp(input.contact.whatsapp),
      email: input.contact.email.trim(),
    },
    location: input.location,
    plan: input.plan,
  };
};

/** Etiqueta visible de una ciudad a partir de su id. */
export const etiquetaCiudad = (ciudad: CiudadId | ""): string =>
  CIUDADES.find((item) => item.value === ciudad)?.label ?? "";

/** Construye el enlace `wa.me` con el mensaje estructurado del lead. */
export const buildWhatsAppMessage = (lead: Lead): string => {
  const lineas: string[] = [
    "Hola, quiero contratar Internet con Enlaces Playa.",
    `Folio: ${lead.id}`,
    `Nombre: ${lead.contact.nombre}`,
    `WhatsApp: ${lead.contact.whatsapp}`,
  ];

  if (lead.contact.email) {
    lineas.push(`Correo: ${lead.contact.email}`);
  }

  lineas.push(
    lead.plan
      ? `Plan: ${lead.plan.nombre} ${lead.plan.megas} Megas (${lead.plan.tecnologiaLabel}) — ${lead.plan.prontoPago} pronto pago`
      : "Plan: quiero que me asesoren",
  );

  const domicilio = [
    lead.location.direccion,
    lead.location.colonia,
    etiquetaCiudad(lead.location.ciudad),
  ]
    .filter(Boolean)
    .join(", ");
  if (domicilio) {
    lineas.push(`Domicilio: ${domicilio}`);
  }

  if (lead.location.lat != null && lead.location.lng != null) {
    lineas.push(`Mapa: ${buildMapLink(lead.location.lat, lead.location.lng)}`);
  }
  if (lead.location.referencias) {
    lineas.push(`Referencias: ${lead.location.referencias}`);
  }

  return `${SITE.whatsapp}?text=${encodeURIComponent(lineas.join("\n"))}`;
};

/** Valida el paso de ubicación y devuelve errores por campo. */
export const validarUbicacion = (datos: {
  direccion: string;
  colonia: string;
  ciudad: string;
}): ErroresCampo => {
  const errores: ErroresCampo = {};

  if (datos.direccion.trim().length < 8) {
    errores.direccion = "Escribe tu calle y número.";
  }
  if (datos.colonia.trim().length < 2) {
    errores.colonia = "Indica tu colonia.";
  }
  if (!datos.ciudad) {
    errores.ciudad = "Selecciona tu ciudad.";
  }

  return errores;
};

/** Valida el paso de datos (nombre, correo y WhatsApp). */
export const validarDatos = (
  nombre: string,
  whatsapp: string,
  email: string,
): ErroresCampo => {
  const errores: ErroresCampo = {};
  const correo = email.trim();

  if (nombre.trim().length < 3) {
    errores.nombre = "Escribe tu nombre completo.";
  }
  if (!correo) {
    errores.correo = "Escribe tu correo electrónico.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    errores.correo = "Escribe un correo válido.";
  }
  if (normalizarWhatsapp(whatsapp).length !== 10) {
    errores.whatsapp = "Escribe un WhatsApp de 10 dígitos.";
  }

  return errores;
};

/**
 * Recupera el id de usuario desde el `code` ofuscado del query string.
 *
 * La app de Enlaces genera el enlace con `btoa(String(id))`, así que aquí se
 * aplica la operación inversa (`atob`) y se valida que el resultado sea un
 * entero positivo. Sin `code` (o con un valor inválido) devuelve `undefined`
 * y el payload del CRM simplemente omite `user`.
 */
export const usuarioDesdeQuery = (search: string): number | undefined => {
  const code = new URLSearchParams(search).get("code");
  if (!code) return undefined;

  try {
    const texto = atob(code).trim();
    if (!/^\d+$/.test(texto)) return undefined;

    const id = Number(texto);
    return Number.isSafeInteger(id) && id > 0 ? id : undefined;
  } catch {
    return undefined;
  }
};
