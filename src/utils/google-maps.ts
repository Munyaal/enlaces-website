/**
 * google-maps.ts
 *
 * Carga del SDK de Google Maps y mapa interactivo de "pin fijo" para el
 * paso 1 del wizard (`SolicitudWizard`). Es client-safe y solo hace trabajo
 * real cuando `MAPS_INTERACTIVE_ENABLED` es `true`; en cualquier otro caso
 * `initAddressMap` devuelve `null` y el wizard queda en modo manual.
 *
 * Modelo de interacción (tipo Rappi):
 *   - El pin es un elemento DOM fijo en el centro del contenedor; el usuario
 *     mueve el mapa, no el pin. Al soltar (`dragend`) se hace geocoding
 *     inverso del `map.getCenter()`.
 *   - La búsqueda usa `AutocompleteSuggestion` (Places API New) con
 *     `AutocompleteSessionToken` y guarda anti-condiciones de carrera.
 *   - `moveTo`/`geolocate` permiten al wizard centrar el mapa desde un lugar
 *     elegido o desde el GPS del navegador.
 *
 * El SDK no incluye tipos en el repo, así que la frontera con `google.*` se
 * trata como `any` y el resto del módulo se tipa con interfaces propias.
 */
import {
  GOOGLE_MAPS_API_KEY,
  MAPS_INTERACTIVE_ENABLED,
  MAPS_MAP_ID,
  MAPS_OPTIONS,
} from "../data/maps";

declare global {
  interface Window {
    google?: any;
  }
}

const SCRIPT_ID = "ep-google-maps-bootstrap";
const DRAG_GEOCODE_DEBOUNCE_MS = 400;
const SEARCH_ZOOM = 17;

/** Bootstrap oficial de Google (dynamic library import), ya parametrizado. */
const bootstrapSource = (): string => `(g=>{var h,a,k,p="The Google Maps JavaScript API",c="google",l="importLibrary",q="__ib__",m=document,b=window;b=b[c]||(b[c]={});var d=b.maps||(b.maps={}),r=new Set,e=new URLSearchParams,u=()=>h||(h=new Promise(async(f,n)=>{await (a=m.createElement("script"));e.set("libraries",[...r]+"");for(k in g)e.set(k.replace(/[A-Z]/g,t=>"_"+t[0].toLowerCase()),g[k]);e.set("callback",c+".maps."+q);a.src=\`https://maps.\${c}apis.com/maps/api/js?\`+e;d[q]=f;a.onerror=()=>h=n(Error(p+" could not load."));a.nonce=m.querySelector("script[nonce]")?.nonce||"";m.head.append(a)}));d[l]?console.warn(p+" only loads once. Ignoring:",g):d[l]=(f,...n)=>r.add(f)&&u().then(()=>d[l](f,...n))})({key:"${GOOGLE_MAPS_API_KEY}",v:"weekly",language:"${MAPS_OPTIONS.language}",region:"${MAPS_OPTIONS.region}"});`;

/** Inyecta el bootstrap una sola vez y resuelve cuando `importLibrary` existe. */
const loadGoogleMaps = (): Promise<any | null> => {
  if (!MAPS_INTERACTIVE_ENABLED || typeof window === "undefined") {
    return Promise.resolve(null);
  }
  if (window.google?.maps?.importLibrary) {
    return Promise.resolve(window.google);
  }

  if (!document.getElementById(SCRIPT_ID)) {
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.textContent = bootstrapSource();
    document.head.appendChild(script);
  }

  return new Promise((resolve) => {
    const started = Date.now();
    const check = (): void => {
      const lib = window.google?.maps?.importLibrary;
      if (lib) {
        resolve(window.google);
      } else if (Date.now() - started > 10000) {
        resolve(null);
      } else {
        setTimeout(check, 25);
      }
    };
    check();
  });
};

/** Actualización de dirección que llega del mapa al formulario. */
export interface MapAddressUpdate {
  estado: "buscando" | "ok" | "sin-resultado";
  formattedAddress: string;
  /** Calle y número (p. ej. "Calle 12 Norte 345"). */
  calle?: string;
  colonia?: string;
  /** Nombre legible de la ciudad (p. ej. "Playa del Carmen"). */
  ciudad?: string;
  lat: number;
  lng: number;
  placeId?: string;
}

/** API que el wizard usa para controlar el mapa tras la inicialización. */
export interface AddressMapApi {
  moveTo: (lat: number, lng: number, zoom?: number, geocode?: boolean) => void;
  geolocate: () => void;
  resize: () => void;
}

export interface AddressMapOptions {
  /** Input de búsqueda sobre el que actúa el autocompletado. */
  input: HTMLInputElement;
  /** Contenedor del mapa interactivo (debe estar visible al inicializar). */
  mapElement: HTMLElement;
  /** Se invoca con cada actualización de dirección (búsqueda, arrastre, GPS). */
  onAddress: (update: MapAddressUpdate) => void;
}

/** Tipos de componente de dirección que se mapean a los campos del form. */
interface AddressComponent {
  types: string[];
  longText: string;
  shortText: string;
}

const find = (
  components: AddressComponent[],
  ...types: string[]
): AddressComponent | undefined => components.find((c) => types.some((t) => c.types.includes(t)));

/** Convierte los `address_components` de un lugar en un `MapAddressUpdate`. */
const toUpdate = (
  components: AddressComponent[],
  formattedAddress: string,
  lat: number,
  lng: number,
  placeId?: string,
): MapAddressUpdate => {
  const numero = find(components, "street_number");
  const calle = find(components, "route");
  const colonia = find(components, "sublocality_level_1", "sublocality", "neighborhood");
  const ciudad = find(components, "locality", "postal_town");

  const calleTexto = [numero?.longText, calle?.longText].filter(Boolean).join(" ");

  return {
    estado: "ok",
    formattedAddress,
    calle: calleTexto || undefined,
    colonia: colonia?.longText,
    ciudad: ciudad?.longText,
    lat,
    lng,
    placeId,
  };
};

/**
 * Activa el mapa interactivo. Devuelve la API de control o `null` si no se
 * puede usar (sin key, sin Map ID, SDK fallido o cuota agotada).
 */
export const initAddressMap = async (
  options: AddressMapOptions,
): Promise<AddressMapApi | null> => {
  const g = await loadGoogleMaps();
  if (!g) return null;

  try {
    const [{ Map }, { Geocoder }, places] = await Promise.all([
      g.maps.importLibrary("maps"),
      g.maps.importLibrary("geocoding"),
      g.maps.importLibrary("places"),
    ]);

    const mapOptions: any = {
      center: MAPS_OPTIONS.center,
      zoom: MAPS_OPTIONS.zoom,
      gestureHandling: "greedy",
      scrollwheel: false,
      disableDefaultUI: true,
      zoomControl: true,
      fullscreenControl: false,
      streetViewControl: false,
      clickableIcons: false,
    };
    if (MAPS_MAP_ID) mapOptions.mapId = MAPS_MAP_ID;

    const map = new Map(options.mapElement, mapOptions);
    const geocoder = new Geocoder();

    let geocodeTimer: number | undefined;
    let requestId = 0;
    let lastKey = "";

    const readCenter = (): { lat: number; lng: number } => {
      const center = map.getCenter();
      return center ? { lat: center.lat(), lng: center.lng() } : MAPS_OPTIONS.center;
    };

    const geocodeCenter = (): void => {
      const { lat, lng } = readCenter();
      const key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
      if (key === lastKey) return;
      lastKey = key;

      const id = ++requestId;
      options.onAddress({ estado: "buscando", formattedAddress: "", lat, lng });

      geocoder.geocode({ location: { lat, lng } }, (results: any, status: string) => {
        if (id !== requestId) return;
        const first = results?.[0];
        if (status === "OK" && first) {
          options.onAddress(
            toUpdate(first.address_components ?? [], first.formatted_address ?? "", lat, lng, first.place_id),
          );
        } else {
          options.onAddress({ estado: "sin-resultado", formattedAddress: "", lat, lng });
        }
      });
    };

    const scheduleGeocode = (): void => {
      if (geocodeTimer) window.clearTimeout(geocodeTimer);
      geocodeTimer = window.setTimeout(geocodeCenter, DRAG_GEOCODE_DEBOUNCE_MS);
    };

    map.addListener("dragend", scheduleGeocode);

    const moveTo = (lat: number, lng: number, zoom = SEARCH_ZOOM, geocode = true): void => {
      map.setCenter({ lat, lng });
      if (zoom) map.setZoom(zoom);
      if (geocode) scheduleGeocode();
    };

    const geolocate = (): void => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        (position) => moveTo(position.coords.latitude, position.coords.longitude),
        () => {
          /* permiso denegado o sin señal: se omite */
        },
        { timeout: 8000, maximumAge: 60000 },
      );
    };

    const resize = (): void => {
      g.maps.event?.trigger?.(map, "resize");
    };

    /* ---------- autocompletado (Places API New) ---------- */

    const { AutocompleteSessionToken, AutocompleteSuggestion } = places;

    /** Estado del desplegable de sugerencias (strings de UI, site es-ES). */
    const BUSQUEDA_COPY = {
      buscando: "Buscando…",
      vacio: "No encontramos esa dirección.",
      error: "No pudimos buscar direcciones. Inténtalo de nuevo.",
    } as const;

    let sessionToken: any = new AutocompleteSessionToken();
    let newestRequestId = 0;
    let debounceTimer: number | undefined;

    const dropdown = document.createElement("div");
    dropdown.className =
      "absolute left-0 right-0 top-full z-40 mt-1 hidden max-h-64 overflow-y-auto rounded-xl border border-line bg-light shadow-lg";
    dropdown.setAttribute("role", "listbox");
    options.input.parentElement?.appendChild(dropdown);

    let optionButtons: HTMLButtonElement[] = [];
    let activeIndex = -1;

    const clearDropdown = (): void => {
      dropdown.replaceChildren();
      dropdown.classList.add("hidden");
      optionButtons = [];
      activeIndex = -1;
    };

    const refreshToken = (): void => {
      sessionToken = new AutocompleteSessionToken();
    };

    // Restricción a la zona de servicio (PDC · Tulum · Puerto Morelos), sin
    // `includedPrimaryTypes` para no filtrar predicciones de tipo `geocode`.
    const request: any = {
      input: "",
      includedRegionCodes: ["mx"],
      locationRestriction: {
        west: -87.6,
        south: 20.05,
        east: -86.75,
        north: 21.0,
      },
      origin: MAPS_OPTIONS.center,
      language: MAPS_OPTIONS.language,
      region: MAPS_OPTIONS.region,
      sessionToken,
    };

    const setActiveOption = (index: number): void => {
      optionButtons.forEach((button, i) => {
        const activo = i === index;
        button.classList.toggle("bg-surface-1", activo);
        button.setAttribute("aria-selected", String(activo));
      });
    };

    const optionButton = (prediction: any): HTMLButtonElement => {
      const button = document.createElement("button");
      button.type = "button";
      button.className =
        "flex w-full items-start gap-2 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-surface-1 focus-visible:bg-surface-1 focus-visible:outline-none";
      button.setAttribute("role", "option");

      const text = document.createElement("span");
      text.className = "flex-1";
      const main = document.createElement("span");
      main.className = "block paragraph-sm font-semibold text-secondary";
      main.textContent = prediction.mainText?.toString() ?? prediction.text.toString();
      text.appendChild(main);
      if (prediction.secondaryText) {
        const sub = document.createElement("span");
        sub.className = "block paragraph-xs text-secondary/60";
        sub.textContent = prediction.secondaryText.toString();
        text.appendChild(sub);
      }
      button.appendChild(text);

      button.addEventListener("click", () => {
        void onPlaceSelected(prediction.toPlace());
      });
      return button;
    };

    const statusRow = (message: string): void => {
      const row = document.createElement("div");
      row.className = "px-4 py-2.5 paragraph-sm text-secondary/70";
      row.textContent = message;
      dropdown.appendChild(row);
      dropdown.classList.remove("hidden");
    };

    const makeRequest = async (query: string): Promise<void> => {
      const currentId = ++newestRequestId;
      request.input = query;

      clearDropdown();
      statusRow(BUSQUEDA_COPY.buscando);

      let suggestions: any[];
      try {
        const response = await AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
        suggestions = response?.suggestions ?? [];
      } catch (error) {
        if (currentId !== newestRequestId) return;
        console.warn("[maps] Autocompletado falló:", error);
        clearDropdown();
        statusRow(BUSQUEDA_COPY.error);
        return;
      }

      if (currentId !== newestRequestId) return;
      clearDropdown();

      const items = suggestions
        .map((s: any) => s.placePrediction)
        .filter(Boolean);

      if (items.length === 0) {
        statusRow(BUSQUEDA_COPY.vacio);
        return;
      }

      optionButtons = items.map(optionButton);
      optionButtons.forEach((button) => dropdown.appendChild(button));
      dropdown.classList.remove("hidden");
    };

    const onPlaceSelected = async (place: any): Promise<void> => {
      clearDropdown();
      await place.fetchFields({
        fields: ["formattedAddress", "location", "addressComponents"],
      });

      const location = place.location;
      const lat = location?.lat ? location.lat() : MAPS_OPTIONS.center.lat;
      const lng = location?.lng ? location.lng() : MAPS_OPTIONS.center.lng;

      // Refleja la dirección elegida en el buscador y centra el mapa.
      if (place.formattedAddress) options.input.value = place.formattedAddress;

      moveTo(lat, lng, SEARCH_ZOOM, false);
      options.onAddress(
        toUpdate(place.addressComponents ?? [], place.formattedAddress ?? "", lat, lng, place.id),
      );
      refreshToken();
    };

    options.input.addEventListener("input", () => {
      const value = options.input.value.trim();
      if (debounceTimer) window.clearTimeout(debounceTimer);
      if (!value) {
        newestRequestId += 1;
        clearDropdown();
        return;
      }
      debounceTimer = window.setTimeout(() => {
        void makeRequest(value);
      }, 250);
    });

    options.input.addEventListener("keydown", (event) => {
      if (optionButtons.length === 0) {
        if (event.key === "Escape") clearDropdown();
        return;
      }

      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          activeIndex = (activeIndex + 1) % optionButtons.length;
          setActiveOption(activeIndex);
          break;
        case "ArrowUp":
          event.preventDefault();
          activeIndex =
            (activeIndex - 1 + optionButtons.length) % optionButtons.length;
          setActiveOption(activeIndex);
          break;
        case "Enter":
          // Enter selecciona (no debe disparar el submit del formulario).
          event.preventDefault();
          if (activeIndex >= 0 && optionButtons[activeIndex]) {
            optionButtons[activeIndex].click();
          } else if (optionButtons[0]) {
            optionButtons[0].click();
          }
          break;
        case "Escape":
          clearDropdown();
          break;
        default:
          break;
      }
    });

    document.addEventListener("click", (event) => {
      if (!dropdown.contains(event.target as Node) && event.target !== options.input) {
        clearDropdown();
      }
    });

    return { moveTo, geolocate, resize };
  } catch {
    return null;
  }
};
