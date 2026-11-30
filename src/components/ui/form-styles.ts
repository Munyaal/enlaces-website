/**
 * form-styles.ts
 *
 * Clases compartidas de los controles de formulario del sitio. Igual que
 * `button-styles.ts` centraliza los botones, aquí viven las utilidades de
 * input, etiqueta, ayuda y error para que `ContactForm` y el wizard de
 * solicitud de cobertura no puedan divergir en borde, tipografía o foco.
 *
 * Los campos van sobre superficie clara (`bg-light`) aunque el card que los
 * contiene sea navy: el contraste se define por el borde (`line`) y el foco
 * cian de marca (`accent`), el mismo recurso visual que ya usa el formulario
 * de contacto.
 *
 * `aria-[invalid=true]` colorea el borde en rojo cuando el script marca el
 * campo inválido; sin `aria-invalid` el control no cambia, así que añadirlo
 * aquí es seguro para `ContactForm` (que hoy no lo usa).
 *
 * Hay dos tonos: los `*` por defecto para superficies oscuras (card navy de
 * `/contacto`) y los `*_ON_LIGHT` para superficies claras (wizard de
 * solicitud). `ContactForm` sigue con los oscuros; el wizard usa los claros.
 */
export const CONTROL_BASE_CLASSES =
  "w-full rounded-xl border border-line bg-light px-4 py-3 paragraph-md text-secondary placeholder-gray-400 transition-[border-color,box-shadow] duration-200 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40 aria-[invalid=true]:border-red-400 aria-[invalid=true]:focus:ring-red-300";

/** Etiqueta visible sobre el control. Pensada para superficies oscuras. */
export const FIELD_LABEL_CLASSES =
  "mb-1.5 block paragraph-sm font-semibold text-light/90";

/** Texto de ayuda bajo el control. */
export const FIELD_HELPER_CLASSES = "mt-1.5 block paragraph-xs text-light/75";

/** Mensaje de error por campo. Se muestra/oculta por JavaScript. */
export const FIELD_ERROR_CLASSES = "mt-1.5 block paragraph-xs text-red-300";

/** Control de texto sobre superficie clara (fondo crema `surface-1`). */
export const CONTROL_BASE_CLASSES_ON_LIGHT =
  "w-full rounded-xl border border-line bg-surface-1 px-4 py-3 paragraph-md text-secondary placeholder-gray-400 transition-[border-color,box-shadow] duration-200 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40 aria-[invalid=true]:border-red-400 aria-[invalid=true]:focus:ring-red-300";

/** Etiqueta sobre superficie clara. */
export const FIELD_LABEL_CLASSES_ON_LIGHT =
  "mb-1.5 block paragraph-sm font-semibold text-secondary";

/** Ayuda sobre superficie clara. */
export const FIELD_HELPER_CLASSES_ON_LIGHT =
  "mt-1.5 block paragraph-xs text-secondary/70";

/** Error sobre superficie clara. */
export const FIELD_ERROR_CLASSES_ON_LIGHT =
  "mt-1.5 block paragraph-xs text-red-600";
