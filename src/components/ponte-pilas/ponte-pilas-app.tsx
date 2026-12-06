"use client";

/**
 * Ponte Pilas, citizen app of Santa Cruz de la Sierra: a faithful React port of the
 * reference HTML (ponte_pilas_app_ciudadana_santa_cruz.html). Same screens, texts, data,
 * classes and behavior: splash, home with notices, side menu, ring map, settings with
 * night mode, delivery bottom sheet and campaign modals. The only addition: campaigns can
 * show promotional images under them.
 *
 * Works the same in a desktop browser and on a phone, where it installs as an app (PWA).
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  APP_DATA,
  BRAND_LOGO_HEADER,
  BRAND_LOGO_SPLASH,
  PRESET_AVATARS,
  WASTE_META,
  type Campaign,
  type CampaignImage,
  type WasteKey,
} from "./data";
import {
  DEMO_CITIZEN,
  STATUS_FLOW,
  STATUS_HINT,
  STATUS_LABEL,
  cancelDelivery,
  canCancel,
  createDelivery,
  isClosed,
  isValidCode,
  loadDeliveries,
  nextStatus,
  normalizeCode,
  progressOf,
  restoreDemoDeliveries,
  saveDeliveries,
  simulateNextStep,
  sortNewestFirst,
  type Delivery,
  type DeliveryStatus,
  type NewDelivery,
} from "./tracking";
import { AssistantPanel, type DeliveryPrefill } from "./assistant-panel";
import { impactOf, wasteKeyOf } from "./impact";
import { DeliveryImpactBubble, ImpactBubble, upcomingImpact } from "./impact-bubble";
import { directionsUrl, distanceKm, formatDistance, isNearSantaCruz, mapPinUrl, sortByDistance, type LatLng } from "./geo";
import { LANGS, LOCALE, type Lang } from "./i18n";
import { LangProvider, useLang } from "./lang-context";

/* Leaflet needs the browser: the maps load on the client only. */
function MapLoading() {
  const { tr } = useLang();
  return (
    <div className="h-full w-full flex items-center justify-center bg-[#edf3e4] dark:bg-[#0c1a0f] text-xs font-bold text-[#3d5943] dark:text-[#b8ccb9]">
      {tr("Cargando mapa...")}
    </div>
  );
}
const PointsMap = dynamic(() => import("./points-map"), { ssr: false, loading: MapLoading });
const LocationPickerMap = dynamic(() => import("./points-map").then((m) => m.LocationPickerMap), {
  ssr: false,
  loading: MapLoading,
});

/** Asks the browser for the current position (the user decides in the permission prompt). */
function requestPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}

function DirectionsLink({ to, className = "" }: { to: LatLng; className?: string }) {
  const { tr } = useLang();
  return (
    <a
      href={directionsUrl(to)}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1 text-xs font-extrabold text-[#265820] dark:text-[#b6de44] underline underline-offset-2 ${className}`}
    >
      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="3 11 22 2 13 21 11 13 3 11" />
      </svg>
      {tr("Cómo llegar")}
    </a>
  );
}

/* =====================================================================
   STATE AND LOCALSTORAGE PERSISTENCE (same key and shape as the reference)
====================================================================== */
const STORAGE_KEY = "ponte_pilas_scz_v1";
/** "off" hides the example deliveries (they are kept, so turning it on brings them back). */
const DEMO_MODE_KEY = "ponte_pilas_scz_demo_v1";

type View = "home" | "map" | "deliveries" | "settings";
type User = { name: string; ci: string; avatarType: "preset" | "custom"; avatarValue: string };

const DEFAULT_USER: User = { name: "", ci: "", avatarType: "preset", avatarValue: "av-pila" };

function loadSaved(): { darkMode: boolean; user: User } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { darkMode: Boolean(parsed.darkMode), user: { ...DEFAULT_USER, ...(parsed.user || {}) } };
    }
  } catch (err) {
    console.warn("No se pudo leer localStorage:", err);
  }
  return { darkMode: false, user: DEFAULT_USER };
}

function persist(darkMode: boolean, user: User) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ darkMode, user }));
  } catch (err) {
    console.warn("No se pudo guardar en localStorage:", err);
  }
}

/** Renders one of the reference's static SVG snippets (constants of this app, never user input). */
function Svg({ html, className }: { html: string; className?: string }) {
  return <span className={className ?? "contents"} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Keeps a panel mounted while it animates out, like the reference's hidden + opacity classes. */
function usePanel(closeMs: number) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const open = useCallback(() => {
    setMounted(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
  }, []);
  const close = useCallback(() => {
    setShown(false);
    setTimeout(() => setMounted(false), closeMs);
  }, [closeMs]);
  return { mounted, shown, open, close };
}

/* =====================================================================
   ICONS (same paths as the reference)
====================================================================== */
const IconX = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);
const IconHome = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);
const IconPin = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);
const GEAR_PATH =
  "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z";
const IconGear = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d={GEAR_PATH} />
  </svg>
);
const IconTrack = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="7" width="13" height="10" rx="1.5" />
    <path d="M16 10h3l2 3v4h-5" />
    <circle cx="7.5" cy="18" r="1.6" />
    <circle cx="17.5" cy="18" r="1.6" />
  </svg>
);
const IconCheck = ({ className, width = "2.6" }: { className: string; width?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/* =====================================================================
   BUTTON CLASSES THAT SWITCH WITH STATE (copied from the reference)
====================================================================== */
const navBtnClass = (active: boolean) =>
  active
    ? "bottom-nav-btn min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[#265820] dark:text-[#d7f36f] font-bold text-[11px] bg-[#f5fdcd] dark:bg-[#244029] transition-colors"
    : "bottom-nav-btn min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[#3d5943] dark:text-[#b8ccb9] font-semibold text-[11px] transition-colors";
const desktopNavClass = (active: boolean) =>
  active
    ? "min-h-[40px] px-3.5 rounded-xl text-sm font-bold bg-[#d7f36f] text-[#14301a] transition-colors"
    : "min-h-[40px] px-3.5 rounded-xl text-sm font-semibold text-[#3d5943] dark:text-[#b8ccb9] hover:bg-[#e4f1c5]/60 dark:hover:bg-[#1c3521] hover:text-[#14301a] dark:hover:text-[#f2f7f0] transition-colors";
const DESKTOP_NAV: { view: View; label: string }[] = [
  { view: "home", label: "Inicio" },
  { view: "map", label: "Puntos" },
  { view: "deliveries", label: "Mis entregas" },
  { view: "settings", label: "Configuración" },
];
const drawerItemClass = (active: boolean) =>
  active
    ? "drawer-nav-item w-full min-h-[48px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold text-[#14301a] dark:text-[#f2f7f0] bg-[#e4f1c5] dark:bg-[#244029] transition-colors"
    : "drawer-nav-item w-full min-h-[48px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold text-[#14301a] dark:text-[#f2f7f0] hover:bg-[#e4f1c5]/50 dark:hover:bg-[#162b1a] transition-colors";
const homeFilterClass = (active: boolean) =>
  active
    ? "home-filter-btn min-h-[44px] px-4 rounded-xl text-xs font-bold whitespace-nowrap transition-all bg-[#265820] text-white dark:bg-[#b6de44] dark:text-[#0f1f12]"
    : "home-filter-btn min-h-[44px] px-4 rounded-xl text-xs font-bold whitespace-nowrap transition-all bg-white dark:bg-[#162b1a] text-[#14301a] dark:text-[#f2f7f0] border border-[#e2e8d8] dark:border-[#244029]";
const wasteFilterClass = (active: boolean) =>
  active
    ? "waste-filter-btn min-h-[44px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap bg-[#265820] text-white dark:bg-[#b6de44] dark:text-[#0f1f12]"
    : "waste-filter-btn min-h-[44px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap bg-white dark:bg-[#162b1a] text-[#14301a] dark:text-[#f2f7f0] border border-[#e2e8d8] dark:border-[#244029] flex items-center gap-1.5";
const modeBtnClass = (active: boolean) =>
  active
    ? "min-h-[38px] px-3 rounded-lg text-xs font-bold bg-[#265820] text-white dark:bg-[#b6de44] dark:text-[#0f1f12] transition-all"
    : "min-h-[38px] px-3 rounded-lg text-xs font-bold text-[#14301a] dark:text-[#f2f7f0] transition-all";
const segBtnClass = (active: boolean) =>
  active
    ? "min-h-[46px] rounded-xl text-xs font-extrabold bg-[#265820] text-white dark:bg-[#b6de44] dark:text-[#0f1f12] shadow-sm transition-all"
    : "min-h-[46px] rounded-xl text-xs font-bold text-[#14301a] dark:text-[#f2f7f0] transition-all";

/* =====================================================================
   SHARED PIECES
====================================================================== */
function WasteChips({ keys }: { keys: WasteKey[] }) {
  const { tr } = useLang();
  return (
    <>
      {keys.map((key) => {
        const meta = WASTE_META[key];
        if (!meta) return null;
        return (
          <span
            key={key}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#e4f1c5] text-[#14301a]"
          >
            <Svg html={meta.svg} />
            <span>{tr(meta.short)}</span>
          </span>
        );
      })}
    </>
  );
}

function AvatarView({ user }: { user: User }) {
  const { tr } = useLang();
  if (user.avatarType === "custom" && user.avatarValue) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={user.avatarValue} alt={tr("Foto de perfil")} className="w-full h-full object-cover" />;
  }
  const preset = PRESET_AVATARS.find((a) => a.id === user.avatarValue) || PRESET_AVATARS[2];
  return <Svg html={preset.svg} className="contents" />;
}

/**
 * Promotional images under a campaign (the one addition to the reference): one image
 * fills the width, several scroll sideways. Tapping one opens it full size.
 */
function CampaignImages({ images, onOpen }: { images: CampaignImage[]; onOpen: (index: number) => void }) {
  const { tr } = useLang();
  if (!images || images.length === 0) return null;
  const single = images.length === 1;
  return (
    <div
      className={`flex gap-2.5 ${single ? "" : "overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-1 px-1 pb-1"}`}
      aria-label={tr("Imágenes promocionales de la campaña")}
    >
      {images.map((image, index) => (
        <button
          key={index}
          type="button"
          onClick={() => onOpen(index)}
          aria-label={tr("Ver imagen {n} de {total}: {alt}", { n: index + 1, total: images.length, alt: tr(image.alt) })}
          className={`${single ? "w-full md:w-1/2" : "w-[78%] md:w-[calc(50%-5px)] shrink-0 snap-start"} block rounded-xl overflow-hidden border border-[#b6de44]/60 dark:border-[#2f5737] bg-white dark:bg-[#0f1f12]`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.src} alt={tr(image.alt)} loading="lazy" className="w-full h-auto block" />
        </button>
      ))}
    </div>
  );
}

/** Español / English. Compact on phones (one button with the other language). */
function LangSwitch({ full = false }: { full?: boolean }) {
  const { lang, setLang, tr } = useLang();
  const segment = (id: Lang, label: string) => (
    <button
      key={id}
      type="button"
      lang={id}
      aria-pressed={lang === id}
      onClick={() => setLang(id)}
      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-extrabold transition-colors ${
        lang === id ? "bg-[#265820] text-white dark:bg-[#b6de44] dark:text-[#0f1f12]" : "text-[#14301a] dark:text-[#f2f7f0]"
      }`}
    >
      {label}
    </button>
  );
  const other = LANGS.find((l) => l.id !== lang)!;
  return (
    <>
      {!full && (
        <button
          type="button"
          lang={other.id}
          onClick={() => setLang(other.id)}
          aria-label={tr("Cambiar idioma a {lang}", { lang: other.label })}
          title={tr("Cambiar idioma a {lang}", { lang: other.label })}
          className="sm:hidden min-w-[44px] min-h-[44px] px-2 rounded-xl border border-[#e2e8d8] dark:border-[#244029] text-xs font-extrabold text-[#14301a] dark:text-[#f2f7f0]"
        >
          {other.short}
        </button>
      )}
      <div
        role="group"
        aria-label={tr("Idioma")}
        className={`${full ? "inline-flex" : "hidden sm:inline-flex"} p-1 rounded-xl bg-[#e4f1c5]/70 dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029]`}
      >
        {LANGS.map((l) => segment(l.id, full ? l.label : l.short))}
      </div>
    </>
  );
}

/** Simulated data: a switch to show or hide the examples, and a reset to start the demo again. */
function DemoControls({
  on,
  onToggle,
  onReset,
  stacked = false,
  className = "",
}: {
  on: boolean;
  onToggle: () => void;
  onReset: () => void;
  stacked?: boolean;
  className?: string;
}) {
  const { tr } = useLang();
  return (
    <div className={`${stacked ? "flex flex-col gap-2" : "items-center gap-1.5"} ${className}`}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={onToggle}
        title={tr("Mostrar u ocultar los datos de ejemplo (ficticios)")}
        className={`min-h-[40px] pl-2.5 pr-3 rounded-xl border flex items-center justify-between gap-2 text-xs font-bold transition-colors ${
          on
            ? "bg-[#f5fdcd] dark:bg-[#1c3521] border-[#b6de44] dark:border-[#2f5737] text-[#14301a] dark:text-[#d7f36f]"
            : "bg-white dark:bg-[#0f1f12] border-[#e2e8d8] dark:border-[#244029] text-[#3d5943] dark:text-[#b8ccb9]"
        }`}
      >
        <span className="flex items-center gap-2">
          <span className={`w-8 h-5 rounded-full p-0.5 flex transition-colors ${on ? "bg-[#265820] dark:bg-[#87b92a] justify-end" : "bg-[#cbd5c0] dark:bg-[#2d4d33] justify-start"}`}>
            <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
          </span>
          {tr("Datos simulados")}
        </span>
        <span className="text-[11px] font-extrabold">{on ? tr("Sí") : tr("No")}</span>
      </button>
      <button
        type="button"
        onClick={onReset}
        title={tr("Reiniciar los datos simulados: entregas de ejemplo desde el primer paso y perfil ficticio")}
        className="min-h-[40px] px-3 rounded-xl border border-[#e2e8d8] dark:border-[#244029] bg-white dark:bg-[#0f1f12] text-[#14301a] dark:text-[#f2f7f0] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#e4f1c5]/60 dark:hover:bg-[#1c3521]"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        {tr("Reiniciar")}
      </button>
    </div>
  );
}

/* =====================================================================
   APP
====================================================================== */
type ModalContent =
  | { kind: "detail"; campaignId: string }
  | { kind: "volunteer"; campaignId: string }
  | { kind: "volunteer-done"; name: string; barrio: string; avail: string }
  | { kind: "image"; campaignId: string; index: number };

type SheetSuccess = {
  trackingCode: string;
  citizenName: string;
  citizenCI: string;
  wasteType: string;
  quantity: string;
  modeSummary: ReactNode;
  isHazardous: boolean;
  barrio: string;
};

type Toast = { id: number; message: string; visible: boolean };

export function PontePilasApp(props: { initialTrackingCode?: string } = {}) {
  return (
    <LangProvider>
      <App {...props} />
    </LangProvider>
  );
}

function App({ initialTrackingCode }: { initialTrackingCode?: string }) {
  const { tr, trn, lang } = useLang();
  /* ---- global state ---- */
  const [currentView, setCurrentView] = useState<View>(initialTrackingCode ? "deliveries" : "home");
  const [homeFilter, setHomeFilter] = useState<"all" | "campaign" | "point">("all");
  const [wasteFilter, setWasteFilterState] = useState<"all" | WasteKey>("all");
  const [mapViewMode, setMapViewMode] = useState<"map" | "list">("map");
  const [selectedPointId, setSelectedPointId] = useState("pt-equipetrol");
  const [darkMode, setDarkMode] = useState(false);
  const [user, setUser] = useState<User>(DEFAULT_USER);
  const [cfgName, setCfgName] = useState("");
  const [cfgCI, setCfgCI] = useState("");

  /* ---- splash ---- */
  // A tracking link goes straight to the delivery, without the splash.
  const [splash, setSplash] = useState<"shown" | "fading" | "gone">(initialTrackingCode ? "gone" : "shown");
  const finishSplash = useCallback(() => {
    setSplash((s) => {
      if (s !== "shown") return s;
      setTimeout(() => setSplash("gone"), 480);
      return "fading";
    });
  }, []);

  /* ---- toasts ---- */
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);
  const showToast = useCallback((message: string) => {
    const id = ++toastId.current;
    setToasts((list) => [...list, { id, message, visible: false }]);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => setToasts((list) => list.map((t) => (t.id === id ? { ...t, visible: true } : t)))),
    );
    setTimeout(() => {
      setToasts((list) => list.map((t) => (t.id === id ? { ...t, visible: false } : t)));
      setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 280);
    }, 2600);
  }, []);

  /* ---- deliveries and tracking ---- */
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  /** A tracking link whose code is not on this device. */
  const [trackingNotFound, setTrackingNotFound] = useState<string | null>(null);

  const updateDeliveries = (next: Delivery[]) => {
    const sorted = sortNewestFirst(next);
    setDeliveries(sorted);
    try {
      saveDeliveries(localStorage, sorted);
    } catch (err) {
      console.warn("No se pudo guardar en localStorage:", err);
    }
  };
  const replaceDelivery = (updated: Delivery) =>
    updateDeliveries(deliveries.map((d) => (d.code === updated.code ? updated : d)));

  /* ---- simulated data (demo): shown or hidden, never mixed up with real deliveries ---- */
  const [showDemo, setShowDemo] = useState(true);
  const visibleDeliveries = showDemo ? deliveries : deliveries.filter((d) => !d.demo);
  const saveDemoMode = (on: boolean) => {
    setShowDemo(on);
    try {
      localStorage.setItem(DEMO_MODE_KEY, on ? "on" : "off");
    } catch (err) {
      console.warn("No se pudo guardar en localStorage:", err);
    }
  };
  /** Fills only the empty profile fields with the fictitious citizen (on) or clears them (off). */
  const demoProfile = (on: boolean) => {
    const next = on
      ? { ...user, name: user.name.trim() || DEMO_CITIZEN.name, ci: user.ci.trim() || DEMO_CITIZEN.ci }
      : { ...user, name: user.name === DEMO_CITIZEN.name ? "" : user.name, ci: user.ci === DEMO_CITIZEN.ci ? "" : user.ci };
    setUser(next);
    persist(darkMode, next);
    syncSettingsForm(next);
  };
  const toggleDemo = () => {
    const on = !showDemo;
    saveDemoMode(on);
    demoProfile(on);
    if (on && !deliveries.some((d) => d.demo)) updateDeliveries(restoreDemoDeliveries(deliveries, new Date()));
    if (!on && deliveries.find((d) => d.code === selectedCode)?.demo) setSelectedCode(null);
    showToast(on ? tr("Datos simulados activados") : tr("Datos simulados ocultos: solo ves tus datos reales"));
  };
  const resetDemo = () => {
    saveDemoMode(true);
    demoProfile(true);
    updateDeliveries(restoreDemoDeliveries(deliveries, new Date()));
    showToast(tr("Datos simulados reiniciados"));
  };

  /** Opens the tracking of a code typed by the citizen. Returns false when it is not here. */
  const trackCode = (input: string): boolean => {
    const code = normalizeCode(input);
    if (!visibleDeliveries.some((d) => d.code === code)) {
      showToast(
        isValidCode(code)
          ? tr("No encontramos {code} en este dispositivo", { code })
          : tr("Revisa el código: tiene la forma PP-XXXXXX"),
      );
      return false;
    }
    setTrackingNotFound(null);
    setSelectedCode(code);
    navigateTo("deliveries");
    return true;
  };

  const simulateStep = (delivery: Delivery) => {
    const updated = simulateNextStep(delivery, new Date());
    const next = deliveries.map((d) => (d.code === updated.code ? updated : d));
    updateDeliveries(next);
    showToast(tr("Demo: {code} pasó a \"{status}\"", { code: delivery.code, status: tr(STATUS_LABEL[updated.status]) }));
    if (!impactOf(delivery) && impactOf(updated)) showToast(tr("Entrega confirmada: el asistente te cuenta lo que lograste"));
  };
  const cancelTracked = (delivery: Delivery) => {
    replaceDelivery(cancelDelivery(delivery, new Date()));
    showToast(tr("Solicitud {code} cancelada", { code: delivery.code }));
  };
  const shareTracking = async (code: string) => {
    const locale = window.location.pathname.split("/")[1] || "es";
    const url = `${window.location.origin}/${locale}/seguimiento/${code}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(tr("Enlace de seguimiento copiado"));
    } catch {
      showToast(url);
    }
  };

  /* ---- init: load localStorage, then the splash leaves after 2 s ---- */
  useEffect(() => {
    const saved = loadSaved();
    // Browser storage is only readable after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDarkMode(saved.darkMode);
    setUser(saved.user);
    setCfgName(saved.user.name);
    setCfgCI(saved.user.ci);
    const loaded = loadDeliveries(localStorage, new Date());
    setDeliveries(loaded);
    setShowDemo(localStorage.getItem(DEMO_MODE_KEY) !== "off");
    if (initialTrackingCode) {
      const code = normalizeCode(initialTrackingCode);
      if (loaded.some((d) => d.code === code)) setSelectedCode(code);
      else setTrackingNotFound(code);
    }
    const timer = setTimeout(finishSplash, 2000);
    return () => clearTimeout(timer);
  }, [finishSplash, initialTrackingCode]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  /* ---- navigation ---- */
  const navigateTo = useCallback((view: View) => {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  /* ---- user / settings sync ---- */
  const syncSettingsForm = (u: User) => {
    setCfgName(u.name);
    setCfgCI(u.ci);
  };
  // The fictitious demo name is translated; a real name is shown as typed.
  const displayName = user.name.trim() ? (user.name === DEMO_CITIZEN.name ? tr(user.name) : user.name.trim()) : tr("Ciudadano/a");
  const displayCI = user.ci.trim() ? `CI: ${user.ci.trim()}` : "CI: Sin registrar";

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    persist(next, user);
    showToast(next ? tr("Modo noche activado") : tr("Modo día activado"));
  };

  const selectPresetAvatar = (avatarId: string) => setUser((u) => ({ ...u, avatarType: "preset", avatarValue: avatarId }));

  const handleAvatarUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      setUser((u) => ({ ...u, avatarType: "custom", avatarValue: String(e.target?.result ?? "") }));
      showToast(tr("Imagen cargada. Presiona Guardar para conservarla."));
    };
    reader.readAsDataURL(file);
  };

  const saveSettings = (event: FormEvent) => {
    event.preventDefault();
    const next = { ...user, name: cfgName.trim(), ci: cfgCI.trim() };
    setUser(next);
    persist(darkMode, next);
    syncSettingsForm(next);
    showToast(tr("Configuración guardada correctamente"));
  };

  /* ---- drawer ---- */
  const drawer = usePanel(280);
  const goFromDrawer = (view: View) => {
    drawer.close();
    navigateTo(view);
    if (view === "settings") syncSettingsForm(user);
  };

  /* ---- map ---- */
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  /** "Cerca de mí": sorts the points by distance and selects the nearest one. */
  const locateMe = async () => {
    setLocating(true);
    try {
      const at = await requestPosition();
      setUserLocation(at);
      if (!isNearSantaCruz(at)) {
        showToast(tr("Tu ubicación parece estar fuera de Santa Cruz: las distancias serán grandes"));
      } else {
        const nearest = sortByDistance(filteredPoints, at)[0];
        if (nearest) setSelectedPointId(nearest.id);
        showToast(tr("Puntos ordenados por cercanía"));
      }
    } catch {
      showToast(tr("No pudimos obtener tu ubicación. Revisa el permiso del navegador."));
    } finally {
      setLocating(false);
    }
  };
  const distanceTo = (pt: { location: LatLng }) => (userLocation ? formatDistance(distanceKm(userLocation, pt.location), lang) : null);
  const filteredPoints = sortByDistance(
    wasteFilter === "all" ? APP_DATA.points : APP_DATA.points.filter((p) => p.wastes.includes(wasteFilter)),
    userLocation,
  );
  const setWasteFilter = (key: "all" | WasteKey) => {
    setWasteFilterState(key);
    const filtered = key === "all" ? APP_DATA.points : APP_DATA.points.filter((p) => p.wastes.includes(key));
    if (filtered.length > 0 && !filtered.some((p) => p.id === selectedPointId)) setSelectedPointId(filtered[0].id);
  };
  const focusPointOnMap = (pointId: string) => {
    setSelectedPointId(pointId);
    setWasteFilterState("all");
    navigateTo("map");
    setMapViewMode("map");
  };
  /** On large screens the list sits beside the map: bring the chosen point into view. */
  const selectPointFromMap = (pointId: string) => {
    setSelectedPointId(pointId);
    if (window.matchMedia("(min-width: 1024px)").matches) {
      document.getElementById(`point-list-${pointId}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  };
  const mapPoint = filteredPoints.find((p) => p.id === selectedPointId) || filteredPoints[0];

  /* ---- campaign modal ---- */
  const modal = usePanel(240);
  const [modalContent, setModalContent] = useState<ModalContent | null>(null);
  const openCampaignModal = (content: ModalContent) => {
    setModalContent(content);
    if (!modal.mounted) modal.open();
  };
  const closeCampaignModal = () => modal.close();

  /* ---- point sheet ---- */
  const sheet = usePanel(320);
  const [sheetPointId, setSheetPointId] = useState("pt-equipetrol");
  const [deliveryMode, setDeliveryMode] = useState<"dropoff" | "pickup">("dropoff");
  const [sheetKey, setSheetKey] = useState(0);
  const [sheetSuccess, setSheetSuccess] = useState<SheetSuccess | null>(null);
  /** Waste type and hazard flag suggested by the assistant, if the sheet comes from it. */
  const [sheetPrefill, setSheetPrefill] = useState<Omit<DeliveryPrefill, "pointId"> | null>(null);

  const openPointSheet = (pointId: string | null, prefill?: Omit<DeliveryPrefill, "pointId">) => {
    setSheetPointId(pointId || selectedPointId || APP_DATA.points[0].id);
    setDeliveryMode("dropoff");
    setSheetSuccess(null);
    setSheetPrefill(prefill ?? null);
    setSheetKey((k) => k + 1);
    sheet.open();
  };

  /* ---- assistant ---- */
  const assistant = usePanel(240);
  const [assistantKey, setAssistantKey] = useState(0);
  const openAssistant = () => {
    drawer.close();
    setAssistantKey((k) => k + 1);
    assistant.open();
  };

  /* ---- Escape closes the open panel (keyboard users on desktop) ---- */
  const anyPanelOpen = sheet.mounted || modal.mounted || drawer.mounted || assistant.mounted;
  const { close: closeSheet } = sheet;
  const { close: closeModal } = modal;
  const { close: closeDrawer } = drawer;
  const { close: closeAssistant } = assistant;
  useEffect(() => {
    if (!anyPanelOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      closeSheet();
      closeModal();
      closeDrawer();
      closeAssistant();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [anyPanelOpen, closeSheet, closeModal, closeDrawer, closeAssistant]);

  const copyTrackingCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(tr("Código {code} copiado al portapapeles", { code }));
    } catch {
      showToast(tr("Código: {code}", { code }));
    }
  };

  /* =====================================================================
     RENDER
  ====================================================================== */
  return (
    <div className="pp-root antialiased selection:bg-[#d7f36f] selection:text-[#14301a]">
      <div id="app-shell">
        {/* 1. SPLASH SCREEN */}
        {splash !== "gone" && (
          <section
            id="splash-screen"
            onClick={finishSplash}
            className={`fixed inset-0 z-50 bg-[#f5fdcd] flex flex-col items-center justify-between px-6 py-12 cursor-pointer transition-opacity duration-500 ${
              splash === "fading" ? "opacity-0 pointer-events-none" : ""
            }`}
          >
            <div className="w-full flex justify-end">
              <span className="text-xs font-semibold tracking-wide uppercase text-[#3d5943] bg-[#e4f1c5] px-3 py-1.5 rounded-full">
                Santa Cruz de la Sierra
              </span>
            </div>
            <div className="flex flex-col items-center text-center my-auto">
              <div className="animate-mascot mb-4 drop-shadow-sm" id="splash-logo-container">
                <Svg html={BRAND_LOGO_SPLASH} className="block" />
              </div>
              <p className="mt-3 text-sm font-semibold text-[#3d5943] max-w-[260px]">
                {tr("Acopio y recojo ciudadano de residuos especiales")}
              </p>
            </div>
            <div className="w-full max-w-[240px] flex flex-col items-center gap-2.5">
              <div className="w-full h-2.5 bg-[#e4f1c5] rounded-full overflow-hidden p-0.5 border border-[#b6de44]/40">
                <div className="h-full bg-[#265820] rounded-full animate-progress"></div>
              </div>
              <span className="text-xs font-semibold text-[#3d5943]">{tr("Cargando puntos de acopio...")}</span>
            </div>
          </section>
        )}

        {/* STICKY HEADER */}
        <header
          id="main-header"
          className="sticky top-0 z-30 bg-[#fafbf7]/95 dark:bg-[#0f1f12]/95 backdrop-blur-md border-b border-[#e2e8d8] dark:border-[#244029] transition-colors"
        >
          <div className="mx-auto w-full max-w-6xl px-4 md:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateTo("home")}
            aria-label={tr("Ir al inicio de Ponte Pilas")}
            className="flex items-center gap-2 text-left min-h-[44px] focus:outline-none"
          >
            <div id="header-logo-container" className="flex items-center">
              <Svg html={BRAND_LOGO_HEADER} className="contents" />
            </div>
          </button>
          <nav aria-label={tr("Navegación principal")} className="hidden md:flex items-center gap-1 mr-auto ml-4">
            {DESKTOP_NAV.map(({ view, label }) => (
              <button
                key={view}
                type="button"
                aria-current={currentView === view ? "page" : undefined}
                onClick={() => {
                  navigateTo(view);
                  if (view === "settings") syncSettingsForm(user);
                }}
                className={desktopNavClass(currentView === view)}
              >
                {tr(label)}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-1.5">
            <DemoControls on={showDemo} onToggle={toggleDemo} onReset={resetDemo} className="hidden lg:flex" />
            <LangSwitch />
            <button
              type="button"
              onClick={() => navigateTo("map")}
              title={tr("Ver mapa de puntos")}
              className="md:hidden min-h-[44px] px-3 rounded-xl bg-[#e4f1c5] dark:bg-[#1c3521] text-[#14301a] dark:text-[#d7f36f] font-bold text-xs flex items-center gap-1.5 hover:bg-[#d7f36f] dark:hover:bg-[#24462b] transition-colors"
            >
              <IconPin className="w-4 h-4 shrink-0" />
              <span>{tr("Mapa")}</span>
            </button>
            <button
              type="button"
              id="menu-btn"
              onClick={drawer.open}
              aria-label={tr("Abrir menú principal")}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#14301a] dark:text-[#f2f7f0] hover:bg-[#e4f1c5]/60 dark:hover:bg-[#1c3521] active:scale-95 transition-all"
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            </button>
          </div>
          </div>
        </header>

        <main className="flex-1 flex flex-col">
          {/* 2. HOME WITH NOTICES */}
          {currentView === "home" && (
            <section id="view-home" className="view-section mx-auto w-full max-w-6xl px-4 md:px-6 lg:px-8 pt-4 md:pt-8 pb-24 md:pb-12 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#3d5943] dark:text-[#b8ccb9]">Santa Cruz de la Sierra</p>
                  <h1 className="text-xl md:text-3xl font-extrabold text-[#14301a] dark:text-[#f2f7f0] leading-tight">
                    {trn("Hola, {name}", { name: <span id="home-user-name">{displayName}</span> })}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => openPointSheet(null)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-bold text-xs shadow-sm hover:opacity-95 active:scale-[0.98] transition-all flex items-center gap-1.5 shrink-0"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  <span>{tr("Entregar residuo")}</span>
                </button>
              </div>

              <div className="rounded-2xl bg-[#265820] dark:bg-[#1a331f] text-white p-4 md:p-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#d7f36f]">{tr("Asistente con IA")}</p>
                  <h2 className="text-base md:text-lg font-extrabold leading-snug">{tr("¿No sabes qué es o dónde llevarlo?")}</h2>
                  <p className="text-xs text-white/80">{tr("Descríbelo o sácale una foto y te decimos el punto más adecuado.")}</p>
                </div>
                <button
                  type="button"
                  onClick={openAssistant}
                  className="min-h-[46px] px-4 rounded-xl bg-[#d7f36f] text-[#14301a] font-extrabold text-sm shrink-0 hover:opacity-95"
                >
                  {tr("Preguntar al asistente")}
                </button>
              </div>

              <TrackingSearch onTrack={trackCode} onOpenList={() => navigateTo("deliveries")} />

              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label={tr("Filtrar avisos")}>
                <button type="button" onClick={() => setHomeFilter("all")} className={homeFilterClass(homeFilter === "all")}>
                  {tr("Todos los avisos")}
                </button>
                <button type="button" onClick={() => setHomeFilter("campaign")} className={homeFilterClass(homeFilter === "campaign")}>
                  {tr("Campañas")}
                </button>
                <button type="button" onClick={() => setHomeFilter("point")} className={homeFilterClass(homeFilter === "point")}>
                  {tr("Puntos abiertos hoy")}
                </button>
              </div>

              <div id="home-feed-container" className="space-y-4 md:space-y-6">
                {(homeFilter === "all" || homeFilter === "campaign") && (
                  <div className="grid gap-4 md:grid-cols-2 md:gap-5 items-start">
                  {APP_DATA.campaigns.map((camp) => (
                    <article
                      key={camp.id}
                      className="rounded-2xl bg-[#f5fdcd] dark:bg-[#1a331f] border border-[#b6de44] dark:border-[#2f5737] p-4 shadow-sm space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-[#d7f36f] text-[#14301a]">
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                          {tr("Campaña Ciudadana")}
                        </span>
                        <span className="text-xs font-bold text-[#14301a] dark:text-[#d7f36f] bg-white/80 dark:bg-[#0f1f12]/70 px-2.5 py-1 rounded-lg">
                          {camp.barrio}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <h2 className="text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0] leading-snug">{tr(camp.title)}</h2>
                        <p className="text-xs text-[#3d5943] dark:text-[#c8dcc9] leading-relaxed">{tr(camp.summary)}</p>
                      </div>

                      <div className="space-y-1 text-xs font-semibold text-[#14301a] dark:text-[#e4f1c5] bg-white/75 dark:bg-[#0f1f12]/60 p-3 rounded-xl">
                        <div className="flex items-center gap-2">
                          <svg className="w-4 h-4 text-[#265820] dark:text-[#b6de44] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <rect x="3" y="4" width="18" height="18" rx="2" />
                            <line x1="16" y1="2" x2="16" y2="6" />
                            <line x1="8" y1="2" x2="8" y2="6" />
                            <line x1="3" y1="10" x2="21" y2="10" />
                          </svg>
                          <span>
                            {tr(camp.date)} • {tr(camp.time)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <svg className="w-4 h-4 text-[#265820] dark:text-[#b6de44] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                          <span>{camp.place}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => openCampaignModal({ kind: "detail", campaignId: camp.id })}
                          className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#0f1f12] text-[#14301a] dark:text-[#f2f7f0] border border-[#265820]/30 dark:border-[#87b92a]/50 font-bold text-xs hover:bg-[#e4f1c5] transition-colors"
                        >
                          {tr("Saber más")}
                        </button>
                        <button
                          type="button"
                          onClick={() => openCampaignModal({ kind: "volunteer", campaignId: camp.id })}
                          className="min-h-[44px] px-3 rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-bold text-xs shadow-sm hover:opacity-95 transition-all"
                        >
                          {tr("Quiero ser voluntario")}
                        </button>
                      </div>

                      <CampaignImages
                        images={camp.images}
                        onOpen={(index) => openCampaignModal({ kind: "image", campaignId: camp.id, index })}
                      />
                    </article>
                  ))}
                  </div>
                )}

                {(homeFilter === "all" || homeFilter === "point") && (
                  <>
                    {homeFilter === "all" && (
                      <div className="pt-2 flex items-center justify-between">
                        <div>
                          <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#3d5943] dark:text-[#b8ccb9]">{tr("Puntos de Acopio Hoy")}</h2>
                          <p className="text-[11px] font-semibold text-[#3d5943] dark:text-[#b8ccb9]">{tr("Puntos de ejemplo, no oficiales")}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigateTo("map")}
                          className="min-h-[44px] px-2 text-xs font-extrabold text-[#265820] dark:text-[#b6de44] underline underline-offset-2"
                        >
                          {tr("Ver todos en mapa")}
                        </button>
                      </div>
                    )}
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 md:gap-5">
                    {APP_DATA.points.map((pt) => {
                      const isOpen = pt.status === "open";
                      return (
                        <article key={pt.id} className="card-brand p-4 flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#265820] dark:text-[#87b92a]">
                                {tr("Barrio {name}", { name: pt.barrio })}
                              </span>
                              <h3 className="text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0] leading-snug">{pt.name}</h3>
                            </div>
                            {isOpen ? (
                              <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#d7f36f] text-[#14301a]">
                                <span className="w-2 h-2 rounded-full bg-[#265820]"></span> {tr(pt.statusText)}
                              </span>
                            ) : (
                              <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#fff3eb] text-[#d95d1e] border border-[#f5b995]">
                                <span className="w-2 h-2 rounded-full bg-[#d95d1e]"></span> {tr(pt.statusText)}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-xs font-semibold text-[#3d5943] dark:text-[#b8ccb9]">
                            <svg className="w-4 h-4 shrink-0 text-[#265820] dark:text-[#87b92a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                              <circle cx="12" cy="12" r="10" />
                              <polyline points="12 6 12 12 16 14" />
                            </svg>
                            <span>{tr("Horario hoy: {hours}", { hours: pt.hours })}</span>
                            <DirectionsLink to={pt.location} className="ml-auto" />
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            <WasteChips keys={pt.wastes} />
                          </div>

                          <div className="pt-1 mt-auto flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => focusPointOnMap(pt.id)}
                              className="min-h-[44px] px-3.5 rounded-xl bg-[#fafbf7] dark:bg-[#0f1f12] text-[#14301a] dark:text-[#f2f7f0] border border-[#e2e8d8] dark:border-[#244029] font-bold text-xs flex-1 hover:bg-[#e4f1c5]/50 transition-colors"
                            >
                              {tr("Ver en mapa")}
                            </button>
                            <button
                              type="button"
                              onClick={() => openPointSheet(pt.id)}
                              className="min-h-[44px] px-4 rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-bold text-xs flex-1 hover:opacity-95 transition-all"
                            >
                              {tr("Registrar entrega")}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                    </div>
                  </>
                )}
              </div>
            </section>
          )}

          {/* 4. MAP ("PUNTOS PONTE PILAS") */}
          {currentView === "map" && (
            <section id="view-map" className="view-section flex-1 flex flex-col">
              <div className="bg-[#fafbf7] dark:bg-[#0f1f12] border-b border-[#e2e8d8] dark:border-[#244029]">
              <div className="mx-auto w-full max-w-6xl px-4 md:px-6 lg:px-8 pt-3 md:pt-6 pb-2.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h1 className="text-lg md:text-2xl font-extrabold text-[#14301a] dark:text-[#f2f7f0]">Puntos Ponte Pilas</h1>
                    <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">{tr("Toca un marcador para ver el punto y cómo llegar")}</p>
                    <p className="text-[11px] font-semibold text-[#3d5943] dark:text-[#b8ccb9]">{tr("Puntos de ejemplo para la demostración: no son puntos oficiales.")}</p>
                  </div>
                  <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-2">
                  <button
                    type="button"
                    onClick={locateMe}
                    disabled={locating}
                    aria-pressed={userLocation !== null}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                      userLocation
                        ? "bg-[#d7f36f] text-[#14301a]"
                        : "bg-white dark:bg-[#162b1a] text-[#14301a] dark:text-[#f2f7f0] border border-[#e2e8d8] dark:border-[#244029] hover:bg-[#e4f1c5]/60"
                    }`}
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="3" />
                      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                      <circle cx="12" cy="12" r="7" />
                    </svg>
                    {locating ? tr("Buscando...") : tr("Cerca de mí")}
                  </button>
                  <div className="lg:hidden inline-flex rounded-xl p-1 bg-[#e4f1c5]/70 dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029]">
                    <button type="button" id="btn-mode-map" onClick={() => setMapViewMode("map")} className={modeBtnClass(mapViewMode === "map")}>
                      {tr("Mapa")}
                    </button>
                    <button type="button" id="btn-mode-list" onClick={() => setMapViewMode("list")} className={modeBtnClass(mapViewMode === "list")}>
                      {tr("Lista")}
                    </button>
                  </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button type="button" onClick={() => setWasteFilter("all")} className={wasteFilterClass(wasteFilter === "all")}>
                    {tr("Todos")}
                  </button>
                  <button type="button" onClick={() => setWasteFilter("pilas")} className={wasteFilterClass(wasteFilter === "pilas")}>
                    {tr("Pilas y baterías")}
                  </button>
                  <button type="button" onClick={() => setWasteFilter("electronicos")} className={wasteFilterClass(wasteFilter === "electronicos")}>
                    {tr("Electrónicos")}
                  </button>
                  <button type="button" onClick={() => setWasteFilter("focos")} className={wasteFilterClass(wasteFilter === "focos")}>
                    {tr("Focos")}
                  </button>
                  <button type="button" onClick={() => setWasteFilter("aceite")} className={wasteFilterClass(wasteFilter === "aceite")}>
                    {tr("Aceite usado")}
                  </button>
                </div>
              </div>
              </div>

              <div className="flex-1 flex flex-col lg:flex-row lg:items-start lg:gap-6 mx-auto w-full max-w-6xl lg:px-8 lg:py-6">
                <div
                  id="map-canvas-wrapper"
                  className={`${mapViewMode === "map" ? "block" : "hidden"} lg:block relative isolate lg:flex-1 h-[calc(100dvh-250px)] min-h-[440px] lg:min-h-0 lg:h-[calc(100dvh-230px)] lg:max-h-[680px] lg:rounded-2xl lg:border lg:border-[#e2e8d8] dark:lg:border-[#244029] bg-[#edf3e4] dark:bg-[#0c1a0f] overflow-hidden select-none`}
                >
                  <PointsMap
                    points={filteredPoints}
                    selectedPointId={mapPoint?.id ?? ""}
                    onSelect={selectPointFromMap}
                    userLocation={userLocation}
                    dark={darkMode}
                  />

                  <div className="absolute z-[500] top-3 right-3 bg-white/90 dark:bg-[#162b1a]/90 backdrop-blur-sm border border-[#e2e8d8] dark:border-[#244029] rounded-xl px-3 py-1.5 shadow-sm flex items-center gap-3 text-[11px] font-semibold">
                    <span className="flex items-center gap-1.5 text-[#14301a] dark:text-[#f2f7f0]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#87b92a] inline-block"></span> Abierto
                    </span>
                    <span className="flex items-center gap-1.5 text-[#3d5943] dark:text-[#b8ccb9]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#9ca3af] inline-block"></span> Cerrado
                    </span>
                  </div>

                  <div id="map-selected-card" className="lg:hidden absolute z-[500] bottom-6 left-3 right-3 md:right-auto md:w-[360px] card-brand p-4 shadow-xl transition-all duration-300">
                    {!mapPoint ? (
                      <p className="text-xs font-bold text-center text-[#3d5943]">{tr("No hay puntos con ese filtro.")}</p>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-extrabold uppercase text-[#265820] dark:text-[#87b92a]">{mapPoint.barrio}</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                  mapPoint.status === "open" ? "bg-[#d7f36f] text-[#14301a]" : "bg-[#fff3eb] text-[#d95d1e]"
                                }`}
                              >
                                {tr(mapPoint.statusText)}
                              </span>
                            </div>
                            <h2 className="text-sm font-extrabold text-[#14301a] dark:text-[#f2f7f0] mt-0.5">{mapPoint.name}</h2>
                            <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">
                              {tr("Horario: {hours}", { hours: mapPoint.hours })}
                              {distanceTo(mapPoint) && <> · {tr("a {distance}", { distance: distanceTo(mapPoint)! })}</>}
                            </p>
                          </div>
                          <DirectionsLink to={mapPoint.location} className="shrink-0 min-h-[32px]" />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <WasteChips keys={mapPoint.wastes} />
                        </div>
                        <button
                          type="button"
                          onClick={() => openPointSheet(mapPoint.id)}
                          className="w-full min-h-[46px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-xs shadow-sm hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
                        >
                          <span>{tr("Ir al punto / Más info")}</span>
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  id="map-list-wrapper"
                  className={`${mapViewMode === "list" ? "block" : "hidden"} lg:block px-4 md:px-6 lg:px-0 py-4 lg:py-0 pb-24 lg:pb-0 lg:w-[380px] lg:shrink-0 lg:h-[calc(100dvh-230px)] lg:max-h-[680px] lg:overflow-y-auto`}
                >
                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-1">
                  {filteredPoints.length === 0 && (
                    <p className="text-xs font-bold text-center text-[#3d5943] py-6">{tr("No hay puntos con ese filtro.")}</p>
                  )}
                  {filteredPoints.map((pt) => {
                    const isOpen = pt.status === "open";
                    const selected = pt.id === mapPoint?.id;
                    return (
                      <div
                        key={pt.id}
                        id={`point-list-${pt.id}`}
                        className={`card-brand p-4 space-y-3 ${selected ? "lg:outline-2 lg:outline-solid lg:outline-[#265820] dark:lg:outline-[#b6de44]" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPointId(pt.id)}
                            aria-pressed={selected}
                            title={tr("Ubicar en el mapa")}
                            className="text-left lg:cursor-pointer"
                          >
                            <span className="text-[11px] font-extrabold uppercase text-[#265820] dark:text-[#87b92a]">{pt.barrio}</span>
                            <h3 className="text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0]">{pt.name}</h3>
                            <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9] mt-0.5">{pt.address}</p>
                            {distanceTo(pt) && (
                              <p className="text-xs font-bold text-[#265820] dark:text-[#b6de44] mt-0.5">{tr("A {distance} en línea recta", { distance: distanceTo(pt)! })}</p>
                            )}
                          </button>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                              isOpen ? "bg-[#d7f36f] text-[#14301a]" : "bg-[#fff3eb] text-[#d95d1e]"
                            }`}
                          >
                            {isOpen ? tr("Abierto") : tr("Cerrado")}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <WasteChips keys={pt.wastes} />
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openPointSheet(pt.id)}
                            className="flex-1 min-h-[46px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-xs"
                          >
                            {tr("Registrar entrega")}
                          </button>
                          <DirectionsLink to={pt.location} className="min-h-[46px] px-1" />
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* MY DELIVERIES AND TRACKING */}
          {currentView === "deliveries" && (
            <DeliveriesView
              deliveries={visibleDeliveries}
              selectedCode={selectedCode}
              notFoundCode={trackingNotFound}
              onSelect={(code) => {
                setTrackingNotFound(null);
                setSelectedCode(code);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onTrack={trackCode}
              onSimulate={simulateStep}
              onCancel={cancelTracked}
              onCopy={copyTrackingCode}
              onShare={shareTracking}
              onRemoveExamples={toggleDemo}
              onNew={() => openPointSheet(null)}
            />
          )}

          {/* 3B. SETTINGS */}
          {currentView === "settings" && (
            <section id="view-settings" className="view-section mx-auto w-full max-w-2xl px-4 md:px-6 pt-5 md:pt-8 pb-24 md:pb-12 space-y-5">
              <div>
                <h1 className="text-xl font-extrabold text-[#14301a] dark:text-[#f2f7f0]">{tr("Configuración")}</h1>
                <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9] mt-0.5">
                  {tr("Personaliza tu apariencia y tus datos para agilizar tus entregas y recojos.")}
                </p>
              </div>

              <div className="card-brand p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#f5fdcd] dark:bg-[#244029] text-[#14301a] dark:text-[#d7f36f] flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5 dark:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                    </svg>
                    <svg className="w-5 h-5 hidden dark:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#14301a] dark:text-[#f2f7f0]">{tr("Modo Día / Modo Noche")}</p>
                    <p id="theme-status-label" className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">
                      {darkMode ? tr("Tema oscuro verde bosque activado") : tr("Tema claro activado")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  id="dark-mode-toggle"
                  role="switch"
                  aria-checked={darkMode}
                  aria-label={tr("Modo Día / Modo Noche")}
                  onClick={toggleDarkMode}
                  className="min-w-[60px] min-h-[44px] flex items-center justify-center focus:outline-none"
                >
                  <span id="toggle-track" className="w-14 h-8 rounded-full bg-[#e2e8d8] dark:bg-[#87b92a] p-1 flex items-center transition-colors duration-200">
                    <span
                      id="toggle-thumb"
                      className="w-6 h-6 rounded-full bg-white dark:bg-[#0f1f12] shadow-sm transform transition-transform duration-200 translate-x-0 dark:translate-x-6"
                    ></span>
                  </span>
                </button>
              </div>

              <div className="card-brand p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#14301a] dark:text-[#f2f7f0]">{tr("Idioma")}</p>
                  <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">{tr("Toda la app, el asistente y sus mensajes.")}</p>
                </div>
                <LangSwitch full />
              </div>

              <form id="settings-form" onSubmit={saveSettings} className="card-brand p-4 space-y-4">
                <h2 className="text-sm font-extrabold text-[#14301a] dark:text-[#f2f7f0] border-b border-[#e2e8d8] dark:border-[#244029] pb-2.5">
                  {tr("Perfil Ciudadano")}
                </h2>

                <div className="space-y-3">
                  <label className="block text-xs font-bold text-[#3d5943] dark:text-[#b8ccb9]">{tr("Foto de perfil")}</label>
                  <div className="flex items-center gap-4">
                    <div
                      id="settings-avatar-preview"
                      className="w-16 h-16 rounded-2xl bg-[#f5fdcd] border-2 border-[#87b92a] overflow-hidden flex items-center justify-center shrink-0"
                    >
                      <AvatarView user={user} />
                    </div>
                    <div className="flex-1 space-y-2">
                      <label
                        htmlFor="avatar-file-input"
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#d7f36f] font-bold text-xs inline-flex items-center gap-2 cursor-pointer hover:bg-[#d7f36f] transition-colors"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="17 8 12 3 7 8" />
                          <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                        <span>{tr("Subir foto del dispositivo")}</span>
                      </label>
                      <input
                        type="file"
                        id="avatar-file-input"
                        accept="image/*"
                        onChange={(e) => {
                          handleAvatarUpload(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                      <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">{tr("O elige un avatar ilustrado:")}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-1" id="preset-avatars-grid">
                    {PRESET_AVATARS.map((av) => {
                      const selected = user.avatarType === "preset" && user.avatarValue === av.id;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          onClick={() => selectPresetAvatar(av.id)}
                          className={`min-h-[56px] p-1.5 rounded-xl border-2 flex flex-col items-center gap-1 transition-all ${
                            selected
                              ? "border-[#265820] dark:border-[#b6de44] bg-[#f5fdcd] dark:bg-[#244029]"
                              : "border-[#e2e8d8] dark:border-[#244029] bg-[#fafbf7] dark:bg-[#0f1f12]"
                          }`}
                        >
                          <Svg html={av.svg} className="w-9 h-9 rounded-lg overflow-hidden block" />
                          <span className="text-[10px] font-bold text-[#14301a] dark:text-[#f2f7f0]">{tr(av.label)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cfg-name" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
                    {tr("Nombre completo")}
                  </label>
                  <input
                    type="text"
                    id="cfg-name"
                    value={cfgName}
                    onChange={(e) => setCfgName(e.target.value)}
                    placeholder={tr("Ej. Mariana Justiniano")}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-sm font-medium text-[#14301a] dark:text-[#f2f7f0] focus:outline-none focus:border-[#265820] dark:focus:border-[#b6de44]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="cfg-ci" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
                    {tr("CI (Carnet de Identidad)")}
                  </label>
                  <input
                    type="text"
                    id="cfg-ci"
                    value={cfgCI}
                    onChange={(e) => setCfgCI(e.target.value)}
                    placeholder={tr("Ej. 8945123 SC")}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-sm font-medium text-[#14301a] dark:text-[#f2f7f0] focus:outline-none focus:border-[#265820] dark:focus:border-[#b6de44]"
                  />
                  <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">{tr("Se usará automáticamente al registrar entregas o solicitar recojo.")}</p>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-sm shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
                >
                  {tr("Guardar")}
                </button>
              </form>
            </section>
          )}
        </main>

        {/* BOTTOM TAB BAR */}
        <nav
          aria-label={tr("Navegación rápida")}
          className="md:hidden sticky bottom-0 z-20 bg-[#ffffff]/95 dark:bg-[#162b1a]/95 backdrop-blur-md border-t border-[#e2e8d8] dark:border-[#244029] px-3 py-1.5 grid grid-cols-4 gap-1"
        >
          <button type="button" onClick={() => navigateTo("home")} className={navBtnClass(currentView === "home")}>
            <IconHome className="w-5 h-5" />
            <span>{tr("Inicio")}</span>
          </button>
          <button type="button" onClick={() => navigateTo("map")} className={navBtnClass(currentView === "map")}>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
              <line x1="9" y1="3" x2="9" y2="18" />
              <line x1="15" y1="6" x2="15" y2="21" />
            </svg>
            <span>{tr("Puntos")}</span>
          </button>
          <button type="button" onClick={() => navigateTo("deliveries")} className={navBtnClass(currentView === "deliveries")}>
            <IconTrack className="w-5 h-5" />
            <span>{tr("Entregas")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              navigateTo("settings");
              syncSettingsForm(user);
            }}
            className={navBtnClass(currentView === "settings")}
          >
            <IconGear className="w-5 h-5" />
            <span>{tr("Configuración")}</span>
          </button>
        </nav>

        {/* 3A. SIDE MENU (DRAWER) */}
        {drawer.mounted && (
          <div id="drawer-overlay" className="fixed inset-0 z-40">
            <div onClick={drawer.close} className={`drawer-backdrop fixed inset-0 bg-black/50 ${drawer.shown ? "" : "opacity-0"}`}></div>
            <aside
              className={`drawer-panel fixed top-0 right-0 bottom-0 w-[295px] max-w-[84vw] bg-[#fafbf7] dark:bg-[#0f1f12] border-l border-[#e2e8d8] dark:border-[#244029] shadow-2xl flex flex-col justify-between ${
                drawer.shown ? "" : "translate-x-full"
              }`}
            >
              <div>
                <div className="p-4 flex items-center justify-between border-b border-[#e2e8d8] dark:border-[#244029]">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#3d5943] dark:text-[#b8ccb9]">{tr("Menú Ciudadano")}</span>
                  <button
                    type="button"
                    onClick={drawer.close}
                    aria-label={tr("Cerrar menú")}
                    className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#14301a] dark:text-[#f2f7f0] hover:bg-[#e4f1c5] dark:hover:bg-[#162b1a]"
                  >
                    <IconX />
                  </button>
                </div>

                <div className="p-4">
                  <div
                    onClick={() => goFromDrawer("settings")}
                    className="p-3.5 rounded-2xl bg-[#f5fdcd] dark:bg-[#162b1a] border border-[#b6de44]/60 dark:border-[#244029] flex items-center gap-3 cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white border border-[#87b92a] overflow-hidden flex items-center justify-center shrink-0">
                      <AvatarView user={user} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-[#14301a] dark:text-[#f2f7f0] truncate">{displayName}</p>
                      <p className="text-xs font-semibold text-[#3d5943] dark:text-[#b8ccb9] truncate">{displayCI}</p>
                    </div>
                    <svg className="w-4 h-4 text-[#265820] dark:text-[#d7f36f] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </div>
                </div>

                <div className="px-3 space-y-1.5">
                  <button type="button" onClick={() => goFromDrawer("home")} className={drawerItemClass(currentView === "home")}>
                    <IconHome className="w-5 h-5 text-[#265820] dark:text-[#d7f36f]" />
                    <span>{tr("Inicio")}</span>
                  </button>
                  <button type="button" onClick={() => goFromDrawer("map")} className={drawerItemClass(currentView === "map")}>
                    <IconPin className="w-5 h-5 text-[#265820] dark:text-[#d7f36f]" />
                    <span>Puntos Ponte Pilas</span>
                  </button>
                  <button type="button" onClick={() => goFromDrawer("deliveries")} className={drawerItemClass(currentView === "deliveries")}>
                    <IconTrack className="w-5 h-5 text-[#265820] dark:text-[#d7f36f]" />
                    <span>{tr("Mis entregas")}</span>
                  </button>
                  <button type="button" onClick={openAssistant} className={drawerItemClass(false)}>
                    <svg className="w-5 h-5 text-[#265820] dark:text-[#d7f36f]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" />
                      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
                    </svg>
                    <span>{tr("Asistente: ¿dónde lo llevo?")}</span>
                  </button>
                  <button type="button" onClick={() => goFromDrawer("settings")} className={drawerItemClass(currentView === "settings")}>
                    <IconGear className="w-5 h-5 text-[#265820] dark:text-[#d7f36f]" />
                    <span>{tr("Configuración")}</span>
                  </button>
                </div>
              </div>

              <div className="px-4 pt-3 space-y-3 border-t border-[#e2e8d8] dark:border-[#244029]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#3d5943] dark:text-[#b8ccb9]">{tr("Idioma")}</span>
                  <LangSwitch full />
                </div>
                <DemoControls on={showDemo} onToggle={toggleDemo} onReset={resetDemo} stacked />
              </div>

              <div className="p-4 border-t border-[#e2e8d8] dark:border-[#244029] text-center space-y-1 mt-3">
                <p className="text-xs font-bold text-[#265820] dark:text-[#87b92a]">Ponte Pilas Santa Cruz</p>
                <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">{tr("Gestión responsable de residuos especiales")}</p>
              </div>
            </aside>
          </div>
        )}

        {/* 5. POINT BOTTOM SHEET */}
        {sheet.mounted && (
          <div id="point-sheet-overlay" className="fixed inset-0 z-40">
            <div onClick={sheet.close} className={`sheet-backdrop fixed inset-0 bg-black/55 ${sheet.shown ? "" : "opacity-0"}`}></div>
            <div
              className={`sheet-panel fixed bottom-0 left-0 right-0 max-w-[480px] md:max-w-xl mx-auto max-h-[91dvh] bg-[#fafbf7] dark:bg-[#0f1f12] rounded-t-3xl border-t border-[#e2e8d8] dark:border-[#244029] shadow-2xl flex flex-col ${
                sheet.shown ? "" : "translate-y-full"
              }`}
            >
              <div className="pt-3 pb-2 px-5 flex items-center justify-between border-b border-[#e2e8d8] dark:border-[#244029] shrink-0">
                <div className="w-10 h-1.5 rounded-full bg-[#cbd5c0] dark:bg-[#2d4d33] mx-auto"></div>
                <button
                  type="button"
                  onClick={sheet.close}
                  aria-label={tr("Cerrar panel")}
                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#14301a] dark:text-[#f2f7f0] hover:bg-[#e4f1c5] dark:hover:bg-[#162b1a] -mr-2"
                >
                  <IconX />
                </button>
              </div>
              <div id="point-sheet-body" className="p-5 overflow-y-auto space-y-4">
                {sheetSuccess ? (
                  <SheetSuccessView
                    success={sheetSuccess}
                    onCopy={copyTrackingCode}
                    onTrack={(code) => {
                      sheet.close();
                      setSelectedCode(code);
                      navigateTo("deliveries");
                    }}
                    onBack={() => {
                      sheet.close();
                      navigateTo("home");
                    }}
                  />
                ) : (
                  <DeliveryForm
                    key={sheetKey}
                    prefill={sheetPrefill}
                    pointId={sheetPointId}
                    onPointChange={setSheetPointId}
                    mode={deliveryMode}
                    onModeChange={setDeliveryMode}
                    user={user}
                    dark={darkMode}
                    showToast={showToast}
                    onConfirm={(input, modeSummary) => {
                      // Save name and CI when they were empty in settings.
                      const next = {
                        ...user,
                        name: user.name || input.citizenName,
                        ci: user.ci || input.citizenCI,
                      };
                      setUser(next);
                      persist(darkMode, next);
                      syncSettingsForm(next);
                      const delivery = createDelivery(input, new Date(), new Set(deliveries.map((d) => d.code)));
                      updateDeliveries([delivery, ...deliveries]);
                      setSheetSuccess({
                        trackingCode: delivery.code,
                        citizenName: delivery.citizenName,
                        citizenCI: delivery.citizenCI,
                        wasteType: delivery.wasteType,
                        quantity: delivery.quantity,
                        modeSummary,
                        isHazardous: delivery.hazardous,
                        barrio: delivery.barrio,
                      });
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* CAMPAIGN DETAIL AND VOLUNTEER MODAL */}
        {modal.mounted && modalContent && (
          <div id="campaign-modal-overlay" className="fixed inset-0 z-40">
            <div onClick={closeCampaignModal} className={`fixed inset-0 bg-black/55 transition-opacity ${modal.shown ? "" : "opacity-0"}`}></div>
            <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-none">
              <div
                className={`pointer-events-auto w-full max-w-[480px] md:max-w-xl max-h-[90dvh] bg-[#fafbf7] dark:bg-[#0f1f12] rounded-t-3xl sm:rounded-3xl border border-[#e2e8d8] dark:border-[#244029] shadow-2xl overflow-y-auto p-5 transform transition-all duration-250 ${
                  modal.shown ? "" : "translate-y-6 opacity-0"
                }`}
              >
                <CampaignModalContent
                  content={modalContent}
                  user={user}
                  onClose={closeCampaignModal}
                  onShow={setModalContent}
                />
              </div>
            </div>
          </div>
        )}

        {/* ASSISTANT */}
        {assistant.mounted && (
          <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={tr("Asistente")}>
            <div onClick={assistant.close} className={`fixed inset-0 bg-black/55 transition-opacity ${assistant.shown ? "" : "opacity-0"}`}></div>
            <div className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-none">
              <div
                className={`pointer-events-auto w-full max-w-[480px] md:max-w-xl max-h-[92dvh] bg-[#fafbf7] dark:bg-[#0f1f12] rounded-t-3xl sm:rounded-3xl border border-[#e2e8d8] dark:border-[#244029] shadow-2xl overflow-y-auto p-5 transform transition-all duration-250 ${
                  assistant.shown ? "" : "translate-y-6 opacity-0"
                }`}
              >
                <AssistantPanel
                  key={assistantKey}
                  userLocation={userLocation}
                  showToast={showToast}
                  onClose={assistant.close}
                  onRegister={({ pointId, ...prefill }) => {
                    assistant.close();
                    openPointSheet(pointId, prefill);
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* TOASTS */}
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[420px] pointer-events-none flex flex-col items-center gap-2" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-4 py-3 rounded-xl bg-[#14301a] dark:bg-[#d7f36f] text-white dark:text-[#14301a] text-xs font-extrabold shadow-lg border border-[#87b92a]/40 transition-all duration-300 ${
                toast.visible ? "" : "opacity-0 translate-y-2"
              }`}
            >
              {toast.message}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   DELIVERY FORM (bottom sheet): "Lo llevo yo" / "Que vengan a recoger",
   hazardous waste stamp, name and CI from settings, tracking code.
====================================================================== */
function DeliveryForm({
  pointId,
  onPointChange,
  mode,
  onModeChange,
  user,
  dark,
  prefill,
  showToast,
  onConfirm,
}: {
  dark: boolean;
  prefill: { wasteType: string; hazardous: boolean } | null;
  pointId: string;
  onPointChange: (id: string) => void;
  mode: "dropoff" | "pickup";
  onModeChange: (mode: "dropoff" | "pickup") => void;
  user: User;
  showToast: (message: string) => void;
  onConfirm: (input: NewDelivery, modeSummary: ReactNode) => void;
}) {
  const { tr, trn } = useLang();
  const pt = APP_DATA.points.find((p) => p.id === pointId) || APP_DATA.points[0];
  const [tomorrow] = useState(() => new Date(Date.now() + 86400000).toISOString().split("T")[0]);
  const [wasteType, setWasteType] = useState(prefill?.wasteType ?? "Pilas y baterías");
  const [quantity, setQuantity] = useState("");
  const [hazardous, setHazardous] = useState(prefill?.hazardous ?? false);
  const [address, setAddress] = useState("");
  const [barrio, setBarrio] = useState("Equipetrol");
  const [date, setDate] = useState(tomorrow);
  const [slot, setSlot] = useState("Mañana (08:30 - 12:00)");
  const [citizenName, setCitizenName] = useState(user.name);
  const [citizenCI, setCitizenCI] = useState(user.ci);
  const [pickupLocation, setPickupLocation] = useState<LatLng | null>(null);
  const [locatingPickup, setLocatingPickup] = useState(false);
  const addressRef = useRef<HTMLInputElement>(null);

  const useMyLocation = async () => {
    setLocatingPickup(true);
    try {
      const at = await requestPosition();
      setPickupLocation(at);
      if (!isNearSantaCruz(at)) showToast(tr("Esa ubicación parece estar fuera de Santa Cruz: ajusta el punto en el mapa"));
    } catch {
      showToast(tr("No pudimos obtener tu ubicación: marca el punto tocando el mapa"));
    } finally {
      setLocatingPickup(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    let modeSummary: ReactNode;
    if (mode === "dropoff") {
      modeSummary = trn("Entrega presencial en {point} ({barrio})", { point: <strong>{pt.name}</strong>, barrio: pt.barrio });
    } else {
      if (!address.trim()) {
        showToast(tr("Por favor ingresa tu dirección exacta para el recojo"));
        addressRef.current?.focus();
        return;
      }
      modeSummary = trn("Recojo a domicilio en {barrio} ({address}) el {date} en horario {slot}", {
        barrio: <strong>{barrio}</strong>,
        address: address.trim(),
        date: <strong>{date}</strong>,
        slot: <strong>{tr(slot)}</strong>,
      });
    }
    const common = {
      wasteType,
      quantity: quantity.trim(),
      hazardous,
      citizenName: citizenName.trim(),
      citizenCI: citizenCI.trim(),
    };
    // The tracking code is assigned by the app when it saves the delivery.
    onConfirm(
      mode === "dropoff"
        ? { ...common, mode, pointId: pt.id, pointName: pt.name, barrio: pt.barrio }
        : { ...common, mode, barrio, address: address.trim(), date, slot, location: pickupLocation ?? undefined },
      modeSummary,
    );
  };

  const inputBase = "w-full min-h-[46px] px-3 rounded-xl";

  return (
    <div className="space-y-4 pb-6">
      <div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#d7f36f] text-[#14301a]">{tr("Registro Ciudadano")}</span>
        <h2 className="text-lg font-extrabold text-[#14301a] dark:text-[#f2f7f0] mt-1">{tr("Entrega o Recojo de Residuos")}</h2>
      </div>

      <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#e4f1c5]/70 dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029]">
        <button type="button" id="seg-dropoff" onClick={() => onModeChange("dropoff")} className={segBtnClass(mode === "dropoff")}>
          {tr("Lo llevo yo")}
        </button>
        <button type="button" id="seg-pickup" onClick={() => onModeChange("pickup")} className={segBtnClass(mode === "pickup")}>
          {tr("Que vengan a recoger")}
        </button>
      </div>

      {mode === "dropoff" && (
        <div id="dropoff-point-info" className="p-3.5 rounded-2xl bg-[#f5fdcd] dark:bg-[#162b1a] border border-[#b6de44]/70 dark:border-[#244029] space-y-2.5">
          <label htmlFor="sheet-point-select" className="block text-[11px] font-extrabold uppercase tracking-wide text-[#265820] dark:text-[#87b92a]">
            {tr("Punto de Acopio Destino")}
          </label>
          <select
            id="sheet-point-select"
            value={pt.id}
            onChange={(e) => onPointChange(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]"
          >
            {APP_DATA.points.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} - {p.barrio}
              </option>
            ))}
          </select>
          <div id="dropoff-point-details">
            <p className="text-xs font-extrabold text-[#14301a] dark:text-[#f2f7f0]">
              {pt.name} ({pt.barrio})
            </p>
            <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9] mt-0.5">{pt.address}</p>
            <p className="text-[11px] font-semibold text-[#265820] dark:text-[#87b92a] mt-1">
              {tr("Horario: {hours} • Ref: {reference}", { hours: pt.hours, reference: tr(pt.reference) })}
            </p>
            <DirectionsLink to={pt.location} className="mt-1.5" />
          </div>
        </div>
      )}

      <form id="delivery-request-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="req-waste-type" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
              {tr("Tipo de residuo *")}
            </label>
            <select
              id="req-waste-type"
              required
              value={wasteType}
              onChange={(e) => setWasteType(e.target.value)}
              className={`${inputBase} bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]`}
            >
              <option value="Pilas y baterías">{tr("Pilas y baterías")}</option>
              <option value="Aparatos electrónicos">{tr("Aparatos electrónicos")}</option>
              <option value="Focos / fluorescentes">{tr("Focos / fluorescentes")}</option>
              <option value="Aceite usado de cocina">{tr("Aceite usado de cocina")}</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="req-quantity" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
              {tr("Cantidad estimada *")}
            </label>
            <input
              type="text"
              id="req-quantity"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={tr("Ej. 12 pilas / 2 litros / 1 CPU")}
              className={`${inputBase} bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029] text-xs font-medium text-[#14301a] dark:text-[#f2f7f0]`}
            />
          </div>
        </div>

        <label
          htmlFor="chk-hazardous"
          className="flex items-start gap-3 p-3.5 rounded-xl bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029] cursor-pointer min-h-[48px]"
        >
          <input
            type="checkbox"
            id="chk-hazardous"
            checked={hazardous}
            onChange={(e) => setHazardous(e.target.checked)}
            className="w-5 h-5 mt-0.5 rounded accent-[#d95d1e] shrink-0"
          />
          <span className="text-xs font-bold text-[#14301a] dark:text-[#f2f7f0] leading-snug">
            {tr("¿Incluye alguna batería hinchada, sulfatada o con fugas?")}
          </span>
        </label>

        {hazardous && (
          <div id="hazardous-warning-banner" className="rounded-2xl overflow-hidden border-2 border-[#141414] shadow-md">
            <div className="hazard-tape px-3 py-2 flex items-center justify-center">
              <span className="bg-[#141414] text-[#facc15] px-3 py-1 rounded-md text-xs font-extrabold tracking-wider uppercase flex items-center gap-1.5">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                {tr("RESIDUO PELIGROSO")}
              </span>
            </div>
            <div className="bg-[#fff3eb] p-3.5 text-[#14301a] space-y-1">
              <p className="text-xs font-extrabold text-[#d95d1e]">{tr("Protocolo obligatorio de seguridad:")}</p>
              <p className="text-xs leading-relaxed font-medium text-[#14301a]">
                {trn(
                  "Aísla los polos con cinta adhesiva, guarda la batería dañada en una bolsa plástica individual bien cerrada y {warning}. Entrégala en mano al operador.",
                  { warning: <strong>{tr("no la perfores ni la aplastes")}</strong> },
                )}
              </p>
            </div>
          </div>
        )}

        {mode === "pickup" && (
          <div id="pickup-conditional-fields" className="space-y-3 p-3.5 rounded-2xl bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029]">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#265820] dark:text-[#87b92a]">{tr("Datos para recojo a domicilio")}</p>
            <div className="space-y-1">
              <label htmlFor="req-address" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
                {tr("Dirección exacta y referencia *")}
              </label>
              <input
                ref={addressRef}
                type="text"
                id="req-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={tr("Ej. Calle Las Begonias #45, portón verde")}
                className={`${inputBase} bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-xs font-medium text-[#14301a] dark:text-[#f2f7f0]`}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">{tr("Ubicación en el mapa (opcional)")}</span>
                <button
                  type="button"
                  onClick={useMyLocation}
                  disabled={locatingPickup}
                  className="min-h-[36px] px-3 rounded-lg bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#d7f36f] text-[11px] font-bold disabled:opacity-60"
                >
                  {locatingPickup ? tr("Buscando...") : tr("Usar mi ubicación")}
                </button>
              </div>
              <div className="relative isolate h-48 rounded-xl overflow-hidden border border-[#e2e8d8] dark:border-[#244029]">
                <LocationPickerMap value={pickupLocation} onChange={setPickupLocation} dark={dark} />
              </div>
              <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">
                {pickupLocation
                  ? tr("Listo: el recolector verá este punto. Puedes arrastrar el marcador para ajustarlo.")
                  : tr("Toca el mapa para marcar tu casa: ayuda al recolector a encontrarte.")}
              </p>
            </div>
            <div className="space-y-1">
              <label htmlFor="req-barrio" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
                {tr("Barrio / Zona *")}
              </label>
              <select
                id="req-barrio"
                value={barrio}
                onChange={(e) => setBarrio(e.target.value)}
                className={`${inputBase} bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]`}
              >
                <option value="Equipetrol">Equipetrol</option>
                <option value="Centro">Centro</option>
                <option value="Plan 3000">Plan 3000</option>
                <option value="Pampa de la Isla">Pampa de la Isla</option>
                <option value="Villa 1ro de Mayo">Villa 1ro de Mayo</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="req-date" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
                  {tr("Fecha de recojo *")}
                </label>
                <input
                  type="date"
                  id="req-date"
                  value={date}
                  min={tomorrow}
                  onChange={(e) => setDate(e.target.value)}
                  className={`${inputBase} bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]`}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="req-slot" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
                  {tr("Franja horaria *")}
                </label>
                <select
                  id="req-slot"
                  value={slot}
                  onChange={(e) => setSlot(e.target.value)}
                  className={`${inputBase} bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]`}
                >
                  <option value="Mañana (08:30 - 12:00)">{tr("Mañana (08:30 - 12:00)")}</option>
                  <option value="Tarde (14:30 - 18:00)">{tr("Tarde (14:30 - 18:00)")}</option>
                </select>
              </div>
            </div>
          </div>
        )}

        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#14301a] dark:text-[#f2f7f0]">{tr("Datos del ciudadano")}</span>
            <span className="text-[10px] font-bold text-[#265820] dark:text-[#87b92a]">{tr("Sincronizado con perfil")}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="req-citizen-name" className="block text-xs font-bold text-[#3d5943] dark:text-[#b8ccb9]">
                {tr("Nombre completo *")}
              </label>
              <input
                type="text"
                id="req-citizen-name"
                required
                value={citizenName}
                onChange={(e) => setCitizenName(e.target.value)}
                placeholder={tr("Tu nombre completo")}
                className={`${inputBase} bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]`}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="req-citizen-ci" className="block text-xs font-bold text-[#3d5943] dark:text-[#b8ccb9]">
                {tr("CI (Carnet) *")}
              </label>
              <input
                type="text"
                id="req-citizen-ci"
                required
                value={citizenCI}
                onChange={(e) => setCitizenCI(e.target.value)}
                placeholder={tr("Ej. 8945123 SC")}
                className={`${inputBase} bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]`}
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="w-full min-h-[50px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-sm shadow-md hover:opacity-95 active:scale-[0.99] transition-all"
        >
          {tr("Confirmar")}
        </button>
      </form>
    </div>
  );
}

function SheetSuccessView({
  success,
  onCopy,
  onTrack,
  onBack,
}: {
  success: SheetSuccess;
  onCopy: (code: string) => void;
  onTrack: (code: string) => void;
  onBack: () => void;
}) {
  const { tr } = useLang();
  return (
    <div className="py-4 text-center space-y-4">
      <div className="w-16 h-16 rounded-2xl bg-[#d7f36f] text-[#14301a] mx-auto flex items-center justify-center shadow-sm">
        <IconCheck className="w-9 h-9" width="2.8" />
      </div>
      <div className="space-y-1">
        <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase bg-[#e4f1c5] text-[#14301a]">{tr("Solicitud Registrada")}</span>
        <h2 className="text-xl font-extrabold text-[#14301a] dark:text-[#f2f7f0] pt-1">{tr("¡Gracias por ponerte pilas!")}</h2>
        <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">{tr("Tu código de seguimiento ciudadano es:")}</p>
      </div>
      <div className="p-4 rounded-2xl bg-[#f5fdcd] dark:bg-[#162b1a] border-2 border-dashed border-[#87b92a] flex items-center justify-between gap-3">
        <span id="tracking-code-text" className="text-xl font-extrabold tracking-wider text-[#14301a] dark:text-[#d7f36f]">
          {success.trackingCode}
        </span>
        <button
          type="button"
          onClick={() => onCopy(success.trackingCode)}
          className="min-h-[44px] px-3.5 rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] text-xs font-extrabold flex items-center gap-1.5 shrink-0"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <rect x="9" y="9" width="13" height="13" rx="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          <span>{tr("Copiar")}</span>
        </button>
      </div>
      <div className="text-left p-4 rounded-2xl bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029] space-y-2 text-xs text-[#14301a] dark:text-[#f2f7f0]">
        <p>
          <strong>{tr("Ciudadano:")}</strong> {success.citizenName} ({tr("CI")}: {success.citizenCI})
        </p>
        <p>
          <strong>{tr("Residuo:")}</strong> {tr(success.wasteType)} ({success.quantity})
        </p>
        <p>
          <strong>{tr("Modalidad:")}</strong> {success.modeSummary}
        </p>
        {success.isHazardous && (
          <p className="text-[#d95d1e] font-extrabold pt-1">{tr("Incluye alerta de Residuo Peligroso (batería con daño/fuga).")}</p>
        )}
      </div>
      {(() => {
        const waste = wasteKeyOf(success.wasteType);
        return waste ? (
          <ImpactBubble
            title={tr("Cuando lo entregues")}
            request={upcomingImpact(waste, success.quantity, success.isHazardous, success.barrio)}
          />
        ) : null;
      })()}
      <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">
        {tr("Guarda este código: con él sigues tu entrega en \"Mis entregas\" y lo muestras al entregar.")}
      </p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onTrack(success.trackingCode)}
          className="w-full min-h-[48px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-sm"
        >
          {tr("Ver seguimiento")}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="w-full min-h-[48px] rounded-xl bg-white dark:bg-[#162b1a] text-[#14301a] dark:text-[#f2f7f0] border border-[#e2e8d8] dark:border-[#244029] font-extrabold text-sm"
        >
          {tr("Volver al inicio")}
        </button>
      </div>
    </div>
  );
}

/* =====================================================================
   TRACKING: code search on the home, "Mis entregas" list and detail
====================================================================== */
const dateTimeFormats = {
  es: new Intl.DateTimeFormat(LOCALE.es, { dateStyle: "medium", timeStyle: "short", timeZone: "America/La_Paz" }),
  en: new Intl.DateTimeFormat(LOCALE.en, { dateStyle: "medium", timeStyle: "short", timeZone: "America/La_Paz" }),
};
const formatDateTime = (iso: string, lang: Lang) => dateTimeFormats[lang].format(new Date(iso));
const formatDay = (day: string, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

function statusBadgeClass(status: DeliveryStatus) {
  if (status === "cancelled") return "bg-[#fef3f2] text-[#b42318] border border-[#f5c2bd]";
  if (status === "handed_to_manager") return "bg-[#265820] text-white";
  return "bg-[#d7f36f] text-[#14301a]";
}

function TrackingSearch({ onTrack, onOpenList }: { onTrack: (code: string) => boolean; onOpenList: () => void }) {
  const { tr } = useLang();
  const [value, setValue] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim() && onTrack(value)) setValue("");
      }}
      className="card-brand p-4 flex flex-col gap-3 md:flex-row md:items-center"
    >
      <div className="md:flex-1">
        <label htmlFor="track-code-input" className="text-sm font-extrabold text-[#14301a] dark:text-[#f2f7f0]">
          {tr("Sigue tu entrega o recojo")}
        </label>
        <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">{tr("Escribe el código que recibiste al registrarla.")}</p>
      </div>
      <div className="flex gap-2 md:w-[420px]">
        <input
          id="track-code-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="PP-XXXXXX"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-sm font-bold uppercase tracking-wider text-[#14301a] dark:text-[#f2f7f0] placeholder:normal-case placeholder:tracking-normal placeholder:font-medium focus:outline-none focus:border-[#265820] dark:focus:border-[#b6de44]"
        />
        <button
          type="submit"
          className="min-h-[44px] px-4 rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-bold text-xs shrink-0"
        >
          {tr("Seguir")}
        </button>
      </div>
      <button
        type="button"
        onClick={onOpenList}
        className="text-left md:text-center min-h-[44px] text-xs font-extrabold text-[#265820] dark:text-[#b6de44] underline underline-offset-2"
      >
        {tr("Ver mis entregas")}
      </button>
    </form>
  );
}

function DeliveriesView({
  deliveries,
  selectedCode,
  notFoundCode,
  onSelect,
  onTrack,
  onSimulate,
  onCancel,
  onCopy,
  onShare,
  onRemoveExamples,
  onNew,
}: {
  deliveries: Delivery[];
  selectedCode: string | null;
  notFoundCode: string | null;
  onSelect: (code: string | null) => void;
  onTrack: (code: string) => boolean;
  onSimulate: (delivery: Delivery) => void;
  onCancel: (delivery: Delivery) => void;
  onCopy: (code: string) => void;
  onShare: (code: string) => void;
  onRemoveExamples: () => void;
  onNew: () => void;
}) {
  const { tr, lang } = useLang();
  const [query, setQuery] = useState("");
  const selected = deliveries.find((d) => d.code === selectedCode) ?? null;
  const hasExamples = deliveries.some((d) => d.demo);

  return (
    <section id="view-deliveries" className="view-section mx-auto w-full max-w-6xl px-4 md:px-6 lg:px-8 pt-4 md:pt-8 pb-24 md:pb-12 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-3xl font-extrabold text-[#14301a] dark:text-[#f2f7f0]">{tr("Mis entregas")}</h1>
          <p className="text-xs md:text-sm text-[#3d5943] dark:text-[#b8ccb9] mt-0.5">
            {tr("Sigue cada entrega o recojo con su código. Se guardan en este dispositivo.")}
          </p>
        </div>
        <button
          type="button"
          onClick={onNew}
          className="min-h-[44px] px-3.5 rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-bold text-xs flex items-center gap-1.5"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          {tr("Nueva entrega")}
        </button>
      </div>

      {notFoundCode && (
        <div role="alert" className="rounded-2xl border border-[#f5c2bd] bg-[#fef3f2] p-4 text-xs text-[#14301a]">
          <p className="font-extrabold text-[#b42318]">{tr("No encontramos {code} en este dispositivo.", { code: notFoundCode })}</p>
          <p className="mt-1">
            {tr("Por ahora el seguimiento funciona en el teléfono o computadora donde se registró la entrega. Revisa el código o búscalo abajo.")}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
        {/* List */}
        <div className={`space-y-3 ${selected ? "hidden lg:block" : ""}`}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (query.trim() && onTrack(query)) setQuery("");
            }}
            className="flex gap-2"
          >
            <label htmlFor="deliveries-search" className="sr-only">
              {tr("Buscar por código")}
            </label>
            <input
              id="deliveries-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("Buscar código PP-XXXXXX")}
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029] text-sm font-bold uppercase text-[#14301a] dark:text-[#f2f7f0] placeholder:normal-case placeholder:font-medium focus:outline-none focus:border-[#265820]"
            />
            <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#d7f36f] font-bold text-xs">
              {tr("Buscar")}
            </button>
          </form>

          {deliveries.length === 0 ? (
            <div className="card-brand p-6 text-center space-y-2">
              <p className="text-sm font-extrabold text-[#14301a] dark:text-[#f2f7f0]">{tr("Aún no registraste entregas")}</p>
              <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">{tr("Cuando registres una, aparecerá aquí con su código.")}</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {deliveries.map((d) => {
                const active = d.code === selectedCode;
                return (
                  <li key={d.code}>
                    <button
                      type="button"
                      onClick={() => onSelect(d.code)}
                      aria-current={active ? "true" : undefined}
                      className={`card-brand w-full text-left p-4 space-y-2.5 hover:-translate-y-px ${
                        active ? "outline-2 outline-solid outline-[#265820] dark:outline-[#b6de44]" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold tracking-wider text-[#14301a] dark:text-[#f2f7f0]">{d.code}</p>
                          <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9] truncate">
                            {tr(d.wasteType)} · {d.mode === "dropoff" ? tr("Lo llevo yo") : tr("Recojo a domicilio")}
                          </p>
                        </div>
                        <span className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-extrabold ${statusBadgeClass(d.status)}`}>
                          {tr(STATUS_LABEL[d.status])}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#e2e8d8] dark:bg-[#244029] overflow-hidden" aria-hidden>
                        <div
                          className={`h-full rounded-full ${d.status === "cancelled" ? "bg-[#cbd5c0]" : "bg-[#87b92a]"}`}
                          style={{ width: `${Math.round(progressOf(d) * 100)}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#3d5943] dark:text-[#b8ccb9]">
                        <span>{formatDateTime(d.createdAt, lang)}</span>
                        {d.hazardous && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ffcc00] text-[#1a1a1a] font-extrabold">{tr("Manejo especial")}</span>
                        )}
                        {d.demo && (
                          <span className="px-2 py-0.5 rounded-full border border-[#e2e8d8] dark:border-[#244029] font-bold">{tr("Ejemplo")}</span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {hasExamples && (
            <button
              type="button"
              onClick={onRemoveExamples}
              className="min-h-[44px] text-xs font-bold text-[#3d5943] dark:text-[#b8ccb9] underline underline-offset-2"
            >
              {tr("Quitar entregas de ejemplo")}
            </button>
          )}
        </div>

        {/* Detail */}
        <div className={selected ? "" : "hidden lg:block"}>
          {selected ? (
            <DeliveryDetail
              delivery={selected}
              onBack={() => onSelect(null)}
              onSimulate={onSimulate}
              onCancel={onCancel}
              onCopy={onCopy}
              onShare={onShare}
            />
          ) : (
            <div className="card-brand p-8 text-center text-sm font-semibold text-[#3d5943] dark:text-[#b8ccb9]">
              {tr("Elige una entrega para ver su seguimiento.")}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function DeliveryDetail({
  delivery: d,
  onBack,
  onSimulate,
  onCancel,
  onCopy,
  onShare,
}: {
  delivery: Delivery;
  onBack: () => void;
  onSimulate: (delivery: Delivery) => void;
  onCancel: (delivery: Delivery) => void;
  onCopy: (code: string) => void;
  onShare: (code: string) => void;
}) {
  const { tr, lang } = useLang();
  /** Example deliveries carry fictitious texts that are translated; real ones are shown as typed. */
  const typed = (text: string) => (d.demo ? tr(text) : text);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const next = nextStatus(d);
  const flow = STATUS_FLOW[d.mode];
  const reached = new Map(d.history.map((event) => [event.status, event]));
  const cancelled = d.status === "cancelled" ? reached.get("cancelled") : undefined;
  // A cancelled delivery only shows the steps it reached.
  const steps = cancelled ? flow.filter((status) => reached.has(status)) : flow;

  return (
    <article className="card-brand p-4 md:p-6 space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="lg:hidden min-h-[44px] -mt-1 text-xs font-extrabold text-[#265820] dark:text-[#b6de44] flex items-center gap-1"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        {tr("Volver a mis entregas")}
      </button>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#265820] dark:text-[#87b92a]">{tr("Código de seguimiento")}</p>
          <p className="text-2xl font-extrabold tracking-wider text-[#14301a] dark:text-[#d7f36f]">{d.code}</p>
          <span className={`mt-1 inline-block px-2.5 py-1 rounded-full text-[11px] font-extrabold ${statusBadgeClass(d.status)}`}>
            {tr(STATUS_LABEL[d.status])}
          </span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onCopy(d.code)}
            className="min-h-[40px] px-3 rounded-xl bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#d7f36f] font-bold text-xs"
          >
            {tr("Copiar código")}
          </button>
          <button
            type="button"
            onClick={() => onShare(d.code)}
            className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029] text-[#14301a] dark:text-[#f2f7f0] font-bold text-xs"
          >
            {tr("Copiar enlace")}
          </button>
        </div>
      </header>

      <p className="text-sm text-[#14301a] dark:text-[#f2f7f0]">{tr(STATUS_HINT[d.status])}</p>

      {d.hazardous && !isClosed(d) && (
        <div className="rounded-2xl overflow-hidden border-2 border-[#141414]">
          <div className="hazard-tape px-3 py-1.5 flex justify-center">
            <span className="bg-[#141414] text-[#facc15] px-3 py-0.5 rounded-md text-[11px] font-extrabold tracking-wider uppercase">
              {tr("Residuo peligroso · manejo especial")}
            </span>
          </div>
          <p className="bg-[#fff3eb] p-3 text-xs font-medium text-[#14301a]">
            {tr("Mantén la batería aislada en su bolsa, lejos del calor, y entrégala en mano.")} <strong>{tr("No la perfores ni la abras.")}</strong>
          </p>
        </div>
      )}

      {/* Timeline */}
      <ol className="relative space-y-0" aria-label={tr("Seguimiento")}>
        {steps.map((status, index) => {
          const event = reached.get(status);
          const current = !cancelled && status === d.status;
          const last = index === steps.length - 1 && !cancelled;
          return (
            <li key={status} className="relative flex gap-3 pb-5 last:pb-0">
              {!last && (
                <span
                  className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${event ? "bg-[#87b92a]" : "bg-[#e2e8d8] dark:bg-[#244029]"}`}
                  aria-hidden
                />
              )}
              <span
                className={`relative z-10 w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[11px] font-extrabold ${
                  current
                    ? "bg-[#d7f36f] text-[#14301a] ring-4 ring-[#d7f36f]/40"
                    : event
                      ? "bg-[#265820] text-white"
                      : "bg-[#eef2e6] dark:bg-[#162b1a] text-[#8a9a86] border border-[#e2e8d8] dark:border-[#244029]"
                }`}
              >
                {event && !current ? <IconCheck className="w-3.5 h-3.5" width="3" /> : index + 1}
              </span>
              <div className="min-w-0 pt-0.5">
                <p className={`text-sm font-extrabold ${event ? "text-[#14301a] dark:text-[#f2f7f0]" : "text-[#8a9a86]"}`}>
                  {tr(STATUS_LABEL[status])}
                  {current && <span className="sr-only"> {tr("(estado actual)")}</span>}
                </p>
                {event ? (
                  <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">
                    {formatDateTime(event.at, lang)}
                    {event.simulated && ` · ${tr("simulado (demo)")}`}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#8a9a86]">{tr("Pendiente")}</p>
                )}
              </div>
            </li>
          );
        })}
        {cancelled && (
          <li className="relative flex gap-3">
            <span className="w-7 h-7 shrink-0 rounded-full flex items-center justify-center bg-[#fef3f2] text-[#b42318] border border-[#f5c2bd]">
              <IconX className="w-3.5 h-3.5" />
            </span>
            <div className="pt-0.5">
              <p className="text-sm font-extrabold text-[#b42318]">{tr("Cancelada")}</p>
              <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">{formatDateTime(cancelled.at, lang)}</p>
            </div>
          </li>
        )}
      </ol>

      <DeliveryImpactBubble delivery={d} />

      {/* Details */}
      <dl className="grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2 p-4 rounded-2xl bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029]">
        <Detail label={tr("Residuo")} value={`${tr(d.wasteType)} (${typed(d.quantity)})`} />
        <Detail label={tr("Modalidad")} value={d.mode === "dropoff" ? tr("Lo llevo yo") : tr("Recojo a domicilio")} />
        {d.mode === "dropoff" ? (
          <div>
            <dt className="font-bold text-[#3d5943] dark:text-[#b8ccb9]">{tr("Punto de acopio")}</dt>
            <dd className="font-semibold text-[#14301a] dark:text-[#f2f7f0]">
              {d.pointName ?? "—"} ({d.barrio})
            </dd>
            {(() => {
              const point = APP_DATA.points.find((p) => p.id === d.pointId);
              return point && !isClosed(d) ? <DirectionsLink to={point.location} className="mt-0.5" /> : null;
            })()}
          </div>
        ) : (
          <>
            <Detail label={tr("Dirección")} value={`${d.address ? typed(d.address) : "—"} (${d.barrio})`} />
            <Detail label={tr("Fecha y franja")} value={d.date ? `${formatDay(d.date, lang)} · ${d.slot ? tr(d.slot) : ""}` : "—"} />
            {d.location && (
              <div>
                <dt className="font-bold text-[#3d5943] dark:text-[#b8ccb9]">{tr("Ubicación")}</dt>
                <dd>
                  <a
                    href={mapPinUrl(d.location)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-extrabold text-[#265820] dark:text-[#b6de44] underline underline-offset-2"
                  >
                    {tr("Ver en el mapa")}
                  </a>
                </dd>
              </div>
            )}
          </>
        )}
        <Detail label={tr("Ciudadano")} value={`${typed(d.citizenName)} (${tr("CI")}: ${d.citizenCI})`} />
        <Detail label={tr("Registrada")} value={formatDateTime(d.createdAt, lang)} />
      </dl>

      {/* Actions */}
      {(next || canCancel(d)) && (
        <div className="space-y-3 border-t border-[#e2e8d8] dark:border-[#244029] pt-4">
          {next && (
            <div className="p-3.5 rounded-2xl border border-dashed border-[#b6de44] bg-[#f5fdcd] dark:bg-[#162b1a] dark:border-[#2f5737] flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9] sm:flex-1">
                <strong className="text-[#14301a] dark:text-[#f2f7f0]">{tr("Modo demo.")}</strong>{" "}
                {tr("En el servicio real, este paso lo registra el punto de acopio o el recolector.")}
              </p>
              <button
                type="button"
                onClick={() => onSimulate(d)}
                className="min-h-[44px] px-4 rounded-xl bg-[#d7f36f] text-[#14301a] font-extrabold text-xs shrink-0"
              >
                {tr("Simular paso: {status}", { status: tr(STATUS_LABEL[next]) })}
              </button>
            </div>
          )}
          {canCancel(d) &&
            (confirmCancel ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">{tr("¿Cancelar esta solicitud? No se puede deshacer.")}</p>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmCancel(false);
                    onCancel(d);
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-[#b42318] text-white font-bold text-xs"
                >
                  {tr("Sí, cancelar")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancel(false)}
                  className="min-h-[40px] px-3 rounded-xl border border-[#e2e8d8] dark:border-[#244029] text-[#14301a] dark:text-[#f2f7f0] font-bold text-xs"
                >
                  {tr("No")}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="min-h-[40px] px-3 rounded-xl border border-[#f5c2bd] bg-[#fef3f2] text-[#b42318] font-bold text-xs"
              >
                {tr("Cancelar solicitud")}
              </button>
            ))}
        </div>
      )}
    </article>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-bold text-[#3d5943] dark:text-[#b8ccb9]">{label}</dt>
      <dd className="font-semibold text-[#14301a] dark:text-[#f2f7f0]">{value}</dd>
    </div>
  );
}

/* =====================================================================
   CAMPAIGN MODALS ("SABER MÁS", "QUIERO SER VOLUNTARIO") + IMAGE VIEWER
====================================================================== */
function CampaignModalContent({
  content,
  user,
  onClose,
  onShow,
}: {
  content: ModalContent;
  user: User;
  onClose: () => void;
  onShow: (content: ModalContent) => void;
}) {
  const { tr, trn } = useLang();
  const closeBtn = (label: string) => (
    <button
      type="button"
      onClick={onClose}
      aria-label={label}
      className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#14301a] dark:text-[#f2f7f0] hover:bg-[#e4f1c5] dark:hover:bg-[#162b1a]"
    >
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  );

  if (content.kind === "volunteer-done") {
    return (
      <div className="text-center py-4 space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#d7f36f] text-[#14301a] mx-auto flex items-center justify-center">
          <IconCheck className="w-9 h-9" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-[#14301a] dark:text-[#f2f7f0]">{tr("Registro de voluntario confirmado")}</h2>
          <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9] max-w-[300px] mx-auto">
            {trn("Muchas gracias, {name}. Te contactaremos por WhatsApp para coordinar tu participación en {barrio} ({avail}).", {
              name: <strong>{content.name}</strong>,
              barrio: <strong>{tr(content.barrio)}</strong>,
              avail: tr(content.avail),
            })}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[46px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-sm"
        >
          {tr("Volver a Inicio")}
        </button>
      </div>
    );
  }

  const camp = APP_DATA.campaigns.find((c) => c.id === content.campaignId);

  if (content.kind === "image") {
    if (!camp) return null;
    const image = camp.images[content.index];
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase bg-[#d7f36f] text-[#14301a]">
            {camp.barrio} • {content.index + 1}/{camp.images.length}
          </span>
          {closeBtn(tr("Cerrar imagen"))}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.src} alt={tr(image.alt)} className="w-full h-auto rounded-2xl" />
        {camp.images.length > 1 && (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onShow({ ...content, index: (content.index - 1 + camp.images.length) % camp.images.length })}
              className="min-h-[46px] rounded-xl border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]"
            >
              {tr("Anterior")}
            </button>
            <button
              type="button"
              onClick={() => onShow({ ...content, index: (content.index + 1) % camp.images.length })}
              className="min-h-[46px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] text-xs font-extrabold"
            >
              {tr("Siguiente")}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (content.kind === "detail") {
    if (!camp) return null;
    return (
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase bg-[#d7f36f] text-[#14301a]">
            {tr("Detalle de Campaña • {barrio}", { barrio: camp.barrio })}
          </span>
          {closeBtn(tr("Cerrar detalle"))}
        </div>
        <h2 className="text-lg font-extrabold text-[#14301a] dark:text-[#f2f7f0] leading-snug">{tr(camp.title)}</h2>
        <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9] leading-relaxed">{tr(camp.details)}</p>
        <div className="p-3.5 rounded-2xl bg-[#f5fdcd] dark:bg-[#162b1a] border border-[#b6de44]/60 dark:border-[#244029] space-y-2 text-xs font-semibold text-[#14301a] dark:text-[#f2f7f0]">
          <p>
            <strong>{tr("Fecha:")}</strong> {tr(camp.date)}
          </p>
          <p>
            <strong>{tr("Horario:")}</strong> {tr(camp.time)}
          </p>
          <p>
            <strong>{tr("Ubicación:")}</strong> {camp.place}
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#3d5943] dark:text-[#b8ccb9]">{tr("Residuos aceptados")}</h3>
          <div className="flex flex-wrap gap-1.5">
            <WasteChips keys={camp.accepted} />
          </div>
        </div>
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#3d5943] dark:text-[#b8ccb9]">{tr("Recomendaciones")}</h3>
          <ul className="space-y-2">
            {camp.requirements.map((r) => (
              <li key={r} className="flex items-start gap-2 text-xs text-[#14301a] dark:text-[#f2f7f0]">
                <span className="w-5 h-5 rounded-full bg-[#d7f36f] text-[#14301a] font-extrabold flex items-center justify-center shrink-0 mt-0.5">✓</span>
                <span>{tr(r)}</span>
              </li>
            ))}
          </ul>
        </div>
        <CampaignImages images={camp.images} onOpen={(index) => onShow({ kind: "image", campaignId: camp.id, index })} />
        <div className="pt-2 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]"
          >
            {tr("Cerrar")}
          </button>
          <button
            type="button"
            onClick={() => onShow({ kind: "volunteer", campaignId: camp.id })}
            className="min-h-[46px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] text-xs font-extrabold"
          >
            {tr("Quiero ser voluntario")}
          </button>
        </div>
      </div>
    );
  }

  return <VolunteerForm camp={camp} user={user} closeBtn={closeBtn(tr("Cerrar formulario"))} onDone={onShow} />;
}

function VolunteerForm({
  camp,
  user,
  closeBtn,
  onDone,
}: {
  camp: Campaign | undefined;
  user: User;
  closeBtn: ReactNode;
  onDone: (content: ModalContent) => void;
}) {
  const { tr } = useLang();
  const [name, setName] = useState(user.name || "");
  const [phone, setPhone] = useState("");
  const [barrio, setBarrio] = useState(camp && (camp.barrio === "Plan 3000" || camp.barrio === "Centro") ? camp.barrio : "Plan 3000");
  const [avail, setAvail] = useState("Turno Mañana (08:30 - 12:00)");
  const field =
    "w-full min-h-[46px] px-3.5 rounded-xl bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029] text-sm text-[#14301a] dark:text-[#f2f7f0]";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onDone({ kind: "volunteer-done", name: name.trim(), barrio, avail });
      }}
      className="space-y-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#d7f36f] text-[#14301a]">{tr("Voluntariado Ciudadano")}</span>
          <h2 className="text-lg font-extrabold text-[#14301a] dark:text-[#f2f7f0] mt-1">{tr("Quiero ser voluntario")}</h2>
        </div>
        {closeBtn}
      </div>
      <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">
        {tr("Actividad:")} <strong className="text-[#14301a] dark:text-[#f2f7f0]">{camp ? tr(camp.title) : tr("Brigada Ponte Pilas")}</strong>
      </p>
      <div className="space-y-1">
        <label htmlFor="vol-name" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
          {tr("Nombre completo *")}
        </label>
        <input type="text" id="vol-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("Tu nombre y apellido")} className={field} />
      </div>
      <div className="space-y-1">
        <label htmlFor="vol-phone" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
          {tr("Teléfono / WhatsApp *")}
        </label>
        <input type="tel" id="vol-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={tr("Ej. 76012345")} className={field} />
      </div>
      <div className="space-y-1">
        <label htmlFor="vol-barrio" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
          {tr("Barrio de residencia *")}
        </label>
        <select id="vol-barrio" required value={barrio} onChange={(e) => setBarrio(e.target.value)} className={field}>
          <option value="Plan 3000">Plan 3000</option>
          <option value="Centro">Centro</option>
          <option value="Equipetrol">Equipetrol</option>
          <option value="Pampa de la Isla">Pampa de la Isla</option>
          <option value="Villa 1ro de Mayo">Villa 1ro de Mayo</option>
          <option value="Otro barrio de Santa Cruz">{tr("Otro barrio de Santa Cruz")}</option>
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="vol-avail" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
          {tr("Disponibilidad horaria *")}
        </label>
        <select id="vol-avail" required value={avail} onChange={(e) => setAvail(e.target.value)} className={field}>
          <option value="Turno Mañana (08:30 - 12:00)">{tr("Turno Mañana (08:30 - 12:00)")}</option>
          <option value="Turno Tarde (12:00 - 15:00)">{tr("Turno Tarde (12:00 - 15:00)")}</option>
          <option value="Jornada Completa">{tr("Jornada Completa")}</option>
        </select>
      </div>
      <button
        type="submit"
        className="w-full min-h-[48px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-sm shadow-sm"
      >
        {tr("Enviar inscripción de voluntariado")}
      </button>
    </form>
  );
}
