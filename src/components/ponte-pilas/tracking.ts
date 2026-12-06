/**
 * Tracking of deliveries and pickups: code, status flow and storage on this device.
 * Plain functions with no React, so they can be tested and later moved to a backend.
 */

export type DeliveryMode = "dropoff" | "pickup";

export type DeliveryStatus =
  | "registered"
  | "received"
  | "requested"
  | "scheduled"
  | "on_the_way"
  | "collected"
  | "handed_to_manager"
  | "cancelled";

/** Steps of each mode, in order. The last one never claims the waste was recycled. */
export const STATUS_FLOW: Record<DeliveryMode, DeliveryStatus[]> = {
  dropoff: ["registered", "received", "handed_to_manager"],
  pickup: ["requested", "scheduled", "on_the_way", "collected", "handed_to_manager"],
};

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  registered: "Registrada",
  received: "Recibida en el punto",
  requested: "Solicitada",
  scheduled: "Programada",
  on_the_way: "En camino",
  collected: "Recogida",
  handed_to_manager: "Entregada a gestor autorizado",
  cancelled: "Cancelada",
};

export const STATUS_HINT: Record<DeliveryStatus, string> = {
  registered: "Lleva tus residuos al punto en su horario y muestra este código.",
  received: "El punto de acopio recibió tus residuos.",
  requested: "Tu solicitud de recojo espera confirmación.",
  scheduled: "El recojo está confirmado para la fecha y franja indicadas.",
  on_the_way: "El recolector va en camino a tu dirección.",
  collected: "El recolector recogió tus residuos.",
  handed_to_manager: "Los residuos se entregaron a un gestor autorizado para su tratamiento.",
  cancelled: "La solicitud se canceló.",
};

export type TrackingEvent = {
  status: DeliveryStatus;
  at: string;
  /** True when the step was advanced with the demo button, not by a real operator. */
  simulated: boolean;
};

export type Delivery = {
  code: string;
  mode: DeliveryMode;
  wasteType: string;
  quantity: string;
  hazardous: boolean;
  citizenName: string;
  citizenCI: string;
  /** Drop-off point (dropoff mode). */
  pointId?: string;
  pointName?: string;
  barrio: string;
  /** Pickup details (pickup mode). */
  address?: string;
  date?: string;
  slot?: string;
  /** Pin placed by the citizen for the pickup. */
  location?: { lat: number; lng: number };
  createdAt: string;
  status: DeliveryStatus;
  history: TrackingEvent[];
  /** Example records shipped with the app. */
  demo: boolean;
};

export type NewDelivery = Omit<Delivery, "code" | "createdAt" | "status" | "history" | "demo">;

/* ---------------------------------------------------------------------------
 * Codes
 * ------------------------------------------------------------------------- */

/** No 0/O, 1/I/L: codes are read aloud and typed by hand. */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_LENGTH = 6;
const CODE_PATTERN = new RegExp(`^PP-[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

export function generateCode(taken: ReadonlySet<string>, random: () => number = Math.random): string {
  for (let attempt = 0; attempt < 1000; attempt++) {
    let body = "";
    for (let i = 0; i < CODE_LENGTH; i++) body += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
    const code = `PP-${body}`;
    if (!taken.has(code)) return code;
  }
  throw new Error("Could not generate a unique tracking code");
}

/** Accepts what people type: lowercase, spaces, a missing dash or prefix. */
export function normalizeCode(input: string): string {
  let value = input.toUpperCase().replace(/[\s_-]/g, "");
  if (value.startsWith("PP")) value = value.slice(2);
  return `PP-${value}`;
}

export function isValidCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}

/* ---------------------------------------------------------------------------
 * Status flow
 * ------------------------------------------------------------------------- */

export function createDelivery(
  input: NewDelivery,
  now: Date,
  taken: ReadonlySet<string>,
  random: () => number = Math.random,
): Delivery {
  const status = STATUS_FLOW[input.mode][0];
  const at = now.toISOString();
  return {
    ...input,
    code: generateCode(taken, random),
    createdAt: at,
    status,
    history: [{ status, at, simulated: false }],
    demo: false,
  };
}

export function isClosed(delivery: Delivery): boolean {
  return delivery.status === "cancelled" || delivery.status === "handed_to_manager";
}

export function nextStatus(delivery: Delivery): DeliveryStatus | null {
  if (isClosed(delivery)) return null;
  const flow = STATUS_FLOW[delivery.mode];
  return flow[flow.indexOf(delivery.status) + 1] ?? null;
}

/** Demo only: moves the delivery one step forward, as the point or collector would. */
export function simulateNextStep(delivery: Delivery, now: Date): Delivery {
  const status = nextStatus(delivery);
  if (!status) throw new Error(`Delivery ${delivery.code} has no next step`);
  return { ...delivery, status, history: [...delivery.history, { status, at: now.toISOString(), simulated: true }] };
}

/** The citizen can cancel until the waste leaves their hands. */
export function canCancel(delivery: Delivery): boolean {
  return ["registered", "requested", "scheduled"].includes(delivery.status);
}

export function cancelDelivery(delivery: Delivery, now: Date): Delivery {
  if (!canCancel(delivery)) throw new Error(`Delivery ${delivery.code} can no longer be cancelled`);
  return {
    ...delivery,
    status: "cancelled",
    history: [...delivery.history, { status: "cancelled", at: now.toISOString(), simulated: false }],
  };
}

/** 0 to 1, for progress bars. A cancelled delivery keeps the progress it had. */
export function progressOf(delivery: Delivery): number {
  const flow = STATUS_FLOW[delivery.mode];
  const reached = [...delivery.history].reverse().find((event) => flow.includes(event.status));
  const index = reached ? flow.indexOf(reached.status) : 0;
  return (index + 1) / flow.length;
}

/* ---------------------------------------------------------------------------
 * Examples
 * ------------------------------------------------------------------------- */

const HOUR = 60 * 60 * 1000;

function demo(
  now: Date,
  base: Omit<Delivery, "createdAt" | "status" | "history" | "demo">,
  steps: number,
  hoursAgo: number,
): Delivery {
  const flow = STATUS_FLOW[base.mode];
  const start = now.getTime() - hoursAgo * HOUR;
  const history = flow.slice(0, steps).map((status, i) => ({
    status,
    at: new Date(start + i * 5 * HOUR).toISOString(),
    simulated: i > 0,
  }));
  return { ...base, createdAt: history[0].at, status: history[history.length - 1].status, history, demo: true };
}

/** Fictitious citizen of the demo: never a real person. */
export const DEMO_CITIZEN = { name: "Vecina de ejemplo", ci: "0000000 SC" } as const;

/**
 * Example deliveries, one per stage, so the demo shows the whole journey without typing:
 * a drop-off just registered and a pickup just requested (ready for "Simular paso"),
 * a hazardous pickup in progress, and two already handed over (with their impact).
 */
export function demoDeliveries(now: Date): Delivery[] {
  return [
    demo(
      now,
      {
        code: "PP-DEMD56",
        mode: "dropoff",
        wasteType: "Pilas y baterías",
        quantity: "12 pilas AA y 2 de 9V",
        hazardous: false,
        citizenName: DEMO_CITIZEN.name,
        citizenCI: DEMO_CITIZEN.ci,
        pointId: "pt-centro",
        pointName: "Punto Verde Plaza 24 de Septiembre",
        barrio: "Centro",
      },
      1,
      2,
    ),
    demo(
      now,
      {
        code: "PP-DEME67",
        mode: "pickup",
        wasteType: "Focos / fluorescentes",
        quantity: "2 tubos fluorescentes quemados",
        hazardous: false,
        citizenName: DEMO_CITIZEN.name,
        citizenCI: DEMO_CITIZEN.ci,
        barrio: "Villa 1ro de Mayo",
        address: "Calle de ejemplo #45",
        date: new Date(now.getTime() + 48 * HOUR).toISOString().slice(0, 10),
        slot: "Tarde (14:30 - 18:00)",
        location: { lat: -17.7552, lng: -63.1405 },
      },
      1,
      1,
    ),
    demo(
      now,
      {
        code: "PP-DEMA23",
        mode: "pickup",
        wasteType: "Pilas y baterías",
        quantity: "1 batería de celular hinchada",
        hazardous: true,
        citizenName: DEMO_CITIZEN.name,
        citizenCI: DEMO_CITIZEN.ci,
        barrio: "Equipetrol",
        address: "Calle de ejemplo #12",
        date: new Date(now.getTime() + 24 * HOUR).toISOString().slice(0, 10),
        slot: "Mañana (08:30 - 12:00)",
        location: { lat: -17.7605, lng: -63.195 },
      },
      2,
      8,
    ),
    demo(
      now,
      {
        code: "PP-DEMB34",
        mode: "dropoff",
        wasteType: "Aparatos electrónicos",
        quantity: "2 celulares y 1 cargador",
        hazardous: false,
        citizenName: DEMO_CITIZEN.name,
        citizenCI: DEMO_CITIZEN.ci,
        pointId: "pt-centro",
        pointName: "Punto Verde Plaza 24 de Septiembre",
        barrio: "Centro",
      },
      2,
      30,
    ),
    demo(
      now,
      {
        code: "PP-DEMC45",
        mode: "dropoff",
        wasteType: "Aceite usado de cocina",
        quantity: "3 litros",
        hazardous: false,
        citizenName: DEMO_CITIZEN.name,
        citizenCI: DEMO_CITIZEN.ci,
        pointId: "pt-plan3000",
        pointName: "Centro de Acopio Subalcaldía D-8",
        barrio: "Plan 3000",
      },
      3,
      72,
    ),
  ];
}

/** Puts the examples back as new (fresh dates), keeping the citizen's own deliveries. */
export function restoreDemoDeliveries(current: Delivery[], now: Date): Delivery[] {
  const examples = demoDeliveries(now);
  const exampleCodes = new Set(examples.map((d) => d.code));
  return sortNewestFirst([...current.filter((d) => !d.demo && !exampleCodes.has(d.code)), ...examples]);
}

/* ---------------------------------------------------------------------------
 * Storage (this device only: there is no backend yet)
 * ------------------------------------------------------------------------- */

export const DELIVERIES_KEY = "ponte_pilas_scz_deliveries_v1";

type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

function isDelivery(value: unknown): value is Delivery {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Partial<Delivery>;
  return (
    typeof d.code === "string" &&
    (d.mode === "dropoff" || d.mode === "pickup") &&
    typeof d.status === "string" &&
    d.status in STATUS_LABEL &&
    Array.isArray(d.history) &&
    typeof d.createdAt === "string"
  );
}

/** Newest first. Seeds the examples the first time; a broken record is skipped, not fatal. */
export function loadDeliveries(storage: KeyValueStorage, now: Date): Delivery[] {
  const raw = storage.getItem(DELIVERIES_KEY);
  if (raw === null) {
    const seeded = demoDeliveries(now);
    saveDeliveries(storage, seeded);
    return sortNewestFirst(seeded);
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? sortNewestFirst(parsed.filter(isDelivery)) : [];
  } catch {
    return [];
  }
}

export function saveDeliveries(storage: KeyValueStorage, deliveries: Delivery[]): void {
  storage.setItem(DELIVERIES_KEY, JSON.stringify(deliveries));
}

export function sortNewestFirst(deliveries: Delivery[]): Delivery[] {
  return [...deliveries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
