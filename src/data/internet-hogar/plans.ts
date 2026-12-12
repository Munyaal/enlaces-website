/**
 * Tarifario de Internet para Hogar (`/internet-hogar`).
 *
 * A diferencia de `data/home/plans.ts` —que es una llamada a la acción
 * orientativa de la home— aquí viven los precios reales de los planes,
 * con su precio de contado, su precio regular y el costo de instalación.
 *
 * Los planes se agrupan por tecnología porque la sección los muestra
 * en dos pestañas (Fibra óptica / Inalámbrico). El `id` de la tecnología
 * es el que conecta la pestaña con su panel (`aria-controls`).
 */

/** Tecnologías disponibles para el servicio de Internet en el hogar. */
import { SITE } from "../site";

export type PlanTechnology = "fibra" | "inalambrico";

/**
 * Key del catálogo comercial que usa el CRM en el alta de leads.
 * Es un identificador estable y distinto del `id` interno del plan: la
 * etiqueta y el nombre visible pueden cambiar sin reescribir la analítica
 * ni los reportes del CRM.
 */
export type PlanCrmKey =
  | "fibra-conecta"
  | "fibra-potencia"
  | "fibra-ultra"
  | "antena-conecta"
  | "antena-potencia"
  | "antena-60";

/** Un plan concreto de una tecnología. */
export interface HogarPlan {
  /** Identificador estable dentro de su tecnología. */
  id: string;
  /** Key del catálogo del CRM (`system/lead`), nunca la etiqueta. */
  crmKey: PlanCrmKey;
  /**
   * Prefijo que acompaña al nombre del plan. Se muestra separado del
   * nombre para poder Loose los rótulos inconsistentes del tarifario
   * real ("PLAN CONECTA", "CONECTA ANTENA", "PLAN ANTENA 60") sin
   * reescribir el nombre de marca.
   */
  etiqueta: string;
  /** Nombre del plan tal como aparece en el tarifario. */
  nombre: string;
  /** Velocidad contratada en megas. */
  megas: number;
  /** Precio de contado (MXN). */
  prontoPago: string;
  /** Precio regular (MXN). */
  precioRegular: string;
  /** Costo de instalación (MXN). */
  instalacion: string;
  /**
   * Marca el plan destacado de su tecnología. En la referencia visual el
   * plan central es el que se presenta con fondo azul; aquí se replica
   * esa jerarquía, no una recomendación comercial.
   */
  destacado?: boolean;
}

/** Una tecnología con su etiqueta de pestaña y sus planes. */
export interface PlanTechnologyGroup {
  /** Id de la tecnología. Coincide con el `id` del panel que la muestra. */
  id: PlanTechnology;
  /** Etiqueta visible en la pestaña. */
  label: string;
  /** Texto corto que describe la tecnología bajo el encabezado. */
  descripcion: string;
  /** Planes de la tecnología, en el orden en que se muestran. */
  planes: HogarPlan[];
}

/**
 * Definición de las pestañas y sus planes.
 *
 * El orden de `tecnologias` es el orden de las pestañas y de los paneles:
 * la primera es la que queda activa por defecto.
 */
export const TECNOLOGIAS: PlanTechnologyGroup[] = [
  {
    id: "fibra",
    label: "Fibra óptica",
    descripcion:
      "Conexión por fibra óptica con la máxima velocidad y estabilidad para tu hogar.",
    planes: [
      {
        id: "conecta",
        crmKey: "fibra-conecta",
        etiqueta: "PLAN",
        nombre: "CONECTA",
        megas: 80,
        prontoPago: "$449",
        precioRegular: "$580",
        instalacion: "$219",
      },
      {
        id: "potencia",
        crmKey: "fibra-potencia",
        etiqueta: "PLAN",
        nombre: "POTENCIA",
        megas: 150,
        prontoPago: "$549",
        precioRegular: "$680",
        instalacion: "$219",
        destacado: true,
      },
      {
        id: "ultra",
        crmKey: "fibra-ultra",
        etiqueta: "PLAN",
        nombre: "ULTRA",
        megas: 200,
        prontoPago: "$649",
        precioRegular: "$780",
        instalacion: "$219",
      },
    ],
  },
  {
    id: "inalambrico",
    label: "Inalámbrico",
    descripcion:
      "Internet inalámbrico por antena, ideal para zonas donde la fibra todavía no llega.",
    planes: [
      {
        id: "conecta-antena",
        crmKey: "antena-conecta",
        etiqueta: "CONECTA",
        nombre: "ANTENA",
        megas: 30,
        prontoPago: "$499",
        precioRegular: "$630",
        instalacion: "$499",
      },
      {
        id: "potencia-antena",
        crmKey: "antena-potencia",
        etiqueta: "POTENCIA",
        nombre: "ANTENA",
        megas: 40,
        prontoPago: "$599",
        precioRegular: "$730",
        instalacion: "$499",
        destacado: true,
      },
      {
        id: "antena-60",
        crmKey: "antena-60",
        etiqueta: "PLAN",
        nombre: "ANTENA 60",
        megas: 60,
        prontoPago: "$699",
        precioRegular: "$830",
        instalacion: "$499",
      },
    ],
  },
];

/** Etiqueta del CTA "Quiero Contratar" de cada tarjeta. */
export const PLAN_CTA = {
  label: "Quiero Contratar",
} as const;

/**
 * Nombre completo del plan (etiqueta + nombre), p. ej. "PLAN CONECTA" o
 * "CONECTA ANTENA". La etiqueta es el prefijo inconsistente del tarifario
 * real, así que se muestra junto al nombre en lugar de reescribirlo.
 */
const nombreCompleto = (plan: HogarPlan): string =>
  `${plan.etiqueta} ${plan.nombre}`.trim();

/**
 * Destino de WhatsApp del CTA "Quiero Contratar" de cada tarjeta.
 *
 * Apunta a `SITE.whatsapp` (el número comercial `984 184 5726`) y precarga
 * un mensaje con la tecnología y el plan elegidos, para que el asesor sepa
 * de antemano qué contratación le interesa al usuario sin tener que
 * preguntarlo. Antes apuntaba a `/contacto`, que no identificaba el plan.
 */
export const planCtaHref = (
  plan: HogarPlan,
  tecnologia: PlanTechnologyGroup,
): string =>
  `${SITE.whatsapp}?text=${encodeURIComponent(
    `Hola, me interesa contratar ${nombreCompleto(plan)} de ${plan.megas} Megas de Internet ${tecnologia.label}.`,
  )}`;
