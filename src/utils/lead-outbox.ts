/**
 * lead-outbox.ts
 *
 * Cola local de respaldo para leads que no se pudieron registrar en el CRM.
 * Es **una red de seguridad**, no el sistema de registro: vive en el
 * `localStorage` del dispositivo del usuario, así que un lead encolado aquí
 * no es un lead en la empresa hasta que `flushOutbox()` lo confirme.
 *
 * Comportamiento:
 *   - Solo encola cuando el CRM está activo y el POST falla (o sin red).
 *   - `flushOutbox()` reintenta al cargar la página y al volver a estar
 *     online, con un máximo de intentos y una vida útil acotada.
 *   - El `id` del lead hace de clave, así que reintentar no duplica.
 */
import { CRM_ENABLED } from "../data/crm";
import type { Lead } from "./lead";

const STORAGE_KEY = "ep.solicitud.outbox.v1";
const MAX_ENTRIES = 20;
const MAX_ATTEMPTS = 3;
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface OutboxEntry {
  lead: Lead;
  status: "pending";
  attempts: number;
  lastAttemptAt: string;
}

type Outbox = Record<string, OutboxEntry>;

const read = (): Outbox => {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Outbox) : {};
  } catch {
    return {};
  }
};

const write = (outbox: Outbox): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(outbox));
  } catch {
    // Sin cuota o en modo privado: se descarta silenciosamente.
  }
};

/** Elimina entradas vencidas o fuera del límite de capacidad. */
const prune = (outbox: Outbox): Outbox => {
  const ahora = Date.now();
  const vigentes = Object.entries(outbox).filter(
    ([, entry]) => ahora - new Date(entry.lastAttemptAt).getTime() < TTL_MS,
  );
  return Object.fromEntries(vigentes.slice(-MAX_ENTRIES));
};

/** Encola un lead para reintentar después. */
export const enqueue = (lead: Lead): void => {
  const outbox = prune(read());
  outbox[lead.id] = {
    lead,
    status: "pending",
    attempts: 0,
    lastAttemptAt: new Date().toISOString(),
  };
  write(outbox);
};

/** Retira un lead de la cola (confirmado por el CRM). */
const remove = (id: string): void => {
  const outbox = read();
  delete outbox[id];
  write(outbox);
};

/**
 * Reintenta los leads pendientes. Se llama al cargar la página y al volver
 * a estar online. `send` se inyecta para no acoplar este módulo al fetch.
 */
export const flushOutbox = async (
  send: (lead: Lead) => Promise<boolean>,
): Promise<void> => {
  if (!CRM_ENABLED || typeof navigator !== "undefined" && !navigator.onLine) {
    return;
  }

  const outbox = prune(read());
  const pendientes = Object.values(outbox).filter(
    (entry) => entry.status === "pending" && entry.attempts < MAX_ATTEMPTS,
  );

  for (const entry of pendientes) {
    const ok = await send(entry.lead);
    if (ok) {
      remove(entry.lead.id);
      continue;
    }

    entry.attempts += 1;
    entry.lastAttemptAt = new Date().toISOString();
    outbox[entry.lead.id] = entry;
    write(outbox);
  }
};
