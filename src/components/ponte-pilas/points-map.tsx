"use client";

/**
 * Real map of the collection points (Leaflet + OpenStreetMap tiles, no API key needed).
 * Browser-only: load it with next/dynamic and `ssr: false`.
 */
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { CircleMarker, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { CollectionPoint } from "./data";
import { SANTA_CRUZ_CENTER, type LatLng } from "./geo";
import { useLang } from "./lang-context";

const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
/** OpenStreetMap standard tiles (fair use with attribution). Night mode darkens them with CSS. */
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

/** Brand pin: lime when open, grey when closed, bigger when selected. */
function pointIcon(open: boolean, selected: boolean) {
  const size = selected ? 46 : 36;
  return L.divIcon({
    className: "pp-marker",
    html: `<span class="pp-marker-pin ${open ? "is-open" : "is-closed"} ${selected ? "is-selected" : ""}" style="width:${size}px;height:${size}px"><span class="pp-marker-dot"></span></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    tooltipAnchor: [0, -size],
  });
}

/** Pans to the target when it changes. With `skipFirst`, the opening view stays as it is. */
function FollowSelection({ target, skipFirst = false }: { target: LatLng | null; skipFirst?: boolean }) {
  const map = useMap();
  const first = useRef(skipFirst);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (target) map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [map, target]);
  return null;
}

/** Brings the user's position and the nearest point into view when the location arrives. */
function ShowUser({ userLocation, nearest }: { userLocation: LatLng | null; nearest: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (!userLocation) return;
    const box = L.latLngBounds([[userLocation.lat, userLocation.lng]]);
    if (nearest) box.extend([nearest.lat, nearest.lng]);
    map.flyToBounds(box, { padding: [60, 60], maxZoom: 15, duration: 0.8 });
  }, [map, userLocation, nearest]);
  return null;
}

/** Leaflet measures its box once; tell it when the box changes (tabs, panels, resize). */
function KeepSized() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export default function PointsMap({
  points,
  selectedPointId,
  onSelect,
  userLocation,
  dark,
}: {
  points: CollectionPoint[];
  selectedPointId: string;
  onSelect: (id: string) => void;
  userLocation: LatLng | null;
  dark: boolean;
}) {
  const { tr } = useLang();
  const selected = points.find((p) => p.id === selectedPointId) ?? null;
  // Point objects are stable, so the map only moves when the selection changes.
  const target = selected ? selected.location : null;

  // Opening view: every point of the filter in sight.
  const bounds = points.length
    ? L.latLngBounds(points.map((p) => [p.location.lat, p.location.lng] as [number, number]))
    : undefined;

  return (
    <MapContainer
      center={[SANTA_CRUZ_CENTER.lat, SANTA_CRUZ_CENTER.lng]}
      zoom={12}
      bounds={bounds}
      boundsOptions={{ padding: [50, 50] }}
      scrollWheelZoom
      className={`pp-map h-full w-full ${dark ? "is-dark" : ""}`}
      attributionControl
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} maxZoom={19} />
      {points.map((p) => (
        <Marker
          key={p.id}
          position={[p.location.lat, p.location.lng]}
          icon={pointIcon(p.status === "open", p.id === selectedPointId)}
          zIndexOffset={p.id === selectedPointId ? 1000 : 0}
          title={p.name}
          alt={p.name}
          eventHandlers={{ click: () => onSelect(p.id) }}
        >
          <Tooltip direction="top">{p.name}</Tooltip>
        </Marker>
      ))}
      {userLocation && (
        <CircleMarker
          center={[userLocation.lat, userLocation.lng]}
          radius={9}
          pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }}
        >
          <Tooltip direction="top">{tr("Tu ubicación")}</Tooltip>
        </CircleMarker>
      )}
      <FollowSelection target={target} skipFirst />
      <ShowUser userLocation={userLocation} nearest={userLocation ? target : null} />
      <KeepSized />
    </MapContainer>
  );
}

/** Small map to place the pickup pin: tap the map or drag the pin. */
export function LocationPickerMap({
  value,
  onChange,
  dark,
}: {
  value: LatLng | null;
  onChange: (at: LatLng) => void;
  dark: boolean;
}) {
  const center = value ?? SANTA_CRUZ_CENTER;
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={value ? 16 : 12} scrollWheelZoom={false} className={`pp-map h-full w-full ${dark ? "is-dark" : ""}`}>
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} maxZoom={19} />
      <PickOnClick onChange={onChange} />
      {value && (
        <Marker
          position={[value.lat, value.lng]}
          icon={pointIcon(true, true)}
          draggable
          eventHandlers={{
            dragend: (event) => {
              const { lat, lng } = (event.target as L.Marker).getLatLng();
              onChange({ lat, lng });
            },
          }}
        />
      )}
      <FollowSelection target={value} />
      <KeepSized />
    </MapContainer>
  );
}

function PickOnClick({ onChange }: { onChange: (at: LatLng) => void }) {
  useMapEvents({ click: (event) => onChange({ lat: event.latlng.lat, lng: event.latlng.lng }) });
  return null;
}
