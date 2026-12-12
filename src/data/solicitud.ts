/**
 * Contenido y catálogos de la solicitud de cobertura (`/solicitar-cobertura`).
 *
 * Vive en `src/data/` por la misma razón que el resto de los datos del sitio:
 * etiquetas, placeholders, ciudades, pisos y opciones de plan no se repiten
 * inline en el markup. Los planes salen de `data/internet-hogar/plans.ts`
 * (`TECNOLOGIAS`) para que el tarifario y el wizard no puedan divergir.
 *
 * Este módulo es client-safe (no importa `astro:content`): lo consume tanto
 * el frontmatter del componente como el `<script>` del wizard.
 */
import { CRM_ENABLED } from "./crm";
import {
  TECNOLOGIAS,
  type PlanCrmKey,
  type PlanTechnology,
} from "./internet-hogar/plans";

/** Ciudades del select de ubicación, en orden de lectura. */
export const CIUDADES = [
  { value: "playa-del-carmen", label: "Playa del Carmen" },
  { value: "tulum", label: "Tulum" },
  { value: "puerto-morelos", label: "Puerto Morelos" },
] as const;

export type CiudadId = (typeof CIUDADES)[number]["value"];

/**
 * Mapea el nombre legible de una ciudad (de Places/Geocoder) a su id.
 * Devuelve `undefined` cuando no coincide con una de las zonas atendidas.
 */
export const ciudadDesdeNombre = (nombre: string): CiudadId | undefined => {
  const normalizado = nombre.trim().toLowerCase();
  return CIUDADES.find(
    (ciudad) => ciudad.label.toLowerCase() === normalizado,
  )?.value;
};

/** Icono que ilustra cada tecnología, igual que el tarifario. */
export const PLAN_ICONO: Record<PlanTechnology, string> = {
  fibra: "wifi",
  inalambrico: "broadcast-tower",
};

/** Una opción de plan lista para renderizar como tarjeta seleccionable. */
export interface PlanOpcion {
  tecnologiaId: PlanTechnology;
  tecnologiaLabel: string;
  planId: string;
  /** Key del catálogo comercial que recibe el CRM. */
  crmKey: PlanCrmKey;
  /** Nombre completo del plan (p. ej. "PLAN POTENCIA"). */
  nombre: string;
  /** Prefijo del plan para el badge (p. ej. "PLAN"). */
  etiqueta: string;
  /** Nombre corto del plan para el badge (p. ej. "POTENCIA"). */
  nombreCorto: string;
  megas: number;
  prontoPago: string;
  precioRegular: string;
  instalacion: string;
  destacado: boolean;
  /** Valor del radio: `<tecnologia>:<planId>`. */
  value: string;
}

/** Aplana `TECNOLOGIAS` en opciones de plan para el paso 1. */
export const PLAN_OPCIONES: PlanOpcion[] = TECNOLOGIAS.flatMap((tecnologia) =>
  tecnologia.planes.map((plan) => ({
    tecnologiaId: tecnologia.id,
    tecnologiaLabel: tecnologia.label,
    planId: plan.id,
    crmKey: plan.crmKey,
    nombre: `${plan.etiqueta} ${plan.nombre}`.trim(),
    etiqueta: plan.etiqueta,
    nombreCorto: plan.nombre,
    megas: plan.megas,
    prontoPago: plan.prontoPago,
    precioRegular: plan.precioRegular,
    instalacion: plan.instalacion,
    destacado: plan.destacado ?? false,
    value: `${tecnologia.id}:${plan.id}`,
  })),
);

/** Planes agrupados por tecnología, en el mismo orden que los tabs. */
export const PLANES_POR_TECNOLOGIA = TECNOLOGIAS.map((tecnologia) => ({
  tecnologia,
  opciones: PLAN_OPCIONES.filter(
    (opcion) => opcion.tecnologiaId === tecnologia.id,
  ),
}));

/** Etiqueta del botón de envío según el estado de la captura. */
export const SUBMIT_LABEL = CRM_ENABLED
  ? "Enviar solicitud"
  : "Solicitar por WhatsApp";

/** Copias del wizard. Se referencian desde el script, no se duplican. */
export const SOLICITUD_COPY = {
  pasos: ["Ubicación", "Paquete", "Datos"],
  titulos: {
    ubicacion: "¿Dónde instalamos?",
    paquete: "Elige tu paquete",
    datos: "Tus datos",
  },
  continuar: "Continuar",
  atras: "Atrás",
  labels: {
    direccion: "Calle y número",
    colonia: "Colonia",
    ciudad: "Ciudad",
    referencias: "Referencias (opcional)",
    nombre: "Nombre completo",
    correo: "Correo electrónico",
    whatsapp: "WhatsApp",
    plan: "¿Qué paquete quieres?",
  },
  placeholders: {
    direccion: "Ej. Calle 12 Norte 345",
    colonia: "Ej. Centro",
    referencias: "Entre calles, color de la fachada…",
    nombre: "Tu nombre completo",
    correo: "tucorreo@dominio.com",
    whatsapp: "984 123 4567",
  },
  helpers: {
    correo: "Ahí te enviamos la confirmación de tu solicitud.",
    whatsapp: "A este número te escribimos para confirmar.",
    plan: "Precios de pronto pago. Confirmamos la viabilidad en tu domicilio.",
    planSujeto: "Sujeto a cobertura en tu domicilio · puedes cambiarlo después.",
    referencias:
      "Si vives en departamento, anota el número o letra aquí.",
    zonaDentro: "Revisaremos la viabilidad exacta en tu domicilio.",
  },
  busqueda: {
    label: "Buscar dirección",
    placeholder: "Buscar calle y número…",
  },
  ubicacionActual: "Usar mi ubicación actual",
  tarjeta: {
    etiqueta: "Dirección",
    vacio: "Mueve el mapa o busca tu dirección",
    buscando: "Buscando dirección…",
    sinResultado: "No pudimos ubicar esta dirección.",
    ajustar: "Mueve el mapa para ajustar",
    fueraZona: "Aún no cubrimos esta zona",
  },
  manual: {
    enlace: "Escribir la dirección manualmente",
    usarMapa: "Volver al mapa",
  },
  mapaError: "Ubica tu domicilio en el mapa o escríbelo manualmente.",
  asesoria: {
    titulo: "No sé cuál elegir",
    descripcion: "Te recomendamos según tu domicilio y tu uso.",
  },
  resumen: {
    domicilio: "Domicilio",
    plan: "Paquete",
    contacto: "Contacto",
    editar: "Editar",
  },
  exito: {
    titulo: "¡Tu solicitud está lista!",
    folio: "Folio",
    detalle:
      "Abrimos WhatsApp con tu solicitud. Si no se abrió, usa el botón de abajo.",
    whatsapp: "Abrir WhatsApp",
    otra: "Hacer otra solicitud",
  },
} as const;
