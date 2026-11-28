"use client";

import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import { MapContainer, TileLayer, Polyline, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import { useTheme } from "@/components/ThemeProvider";
import type { RouteTrackPoint } from "@/types/health";

/**
 * Leaflet paths need a concrete colour string (CSS vars aren't resolved in
 * SVG path options), so the route ink is the one literal colour on the page.
 */
const MAP_INK = { dark: "#ffffff", light: "#000000" } as const;

// Start = hollow square, end = filled square. Rendered as DOM, so CSS vars work.
const startIcon = L.divIcon({
  html: '<div style="width:12px;height:12px;background:var(--background);border:2px solid var(--foreground)"></div>',
  className: "",
  iconAnchor: [6, 6],
});
const endIcon = L.divIcon({
  html: '<div style="width:12px;height:12px;background:var(--foreground);border:2px solid var(--background);outline:1px solid var(--foreground)"></div>',
  className: "",
  iconAnchor: [6, 6],
});

function FitBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (positions.length > 1) {
      map.fitBounds(L.latLngBounds(positions), { padding: [24, 24] });
    }
  }, [map, positions]);
  return null;
}

interface Props {
  points: RouteTrackPoint[];
}

export default function RouteMapClient({ points }: Props) {
  const { theme } = useTheme();
  const ink = MAP_INK[theme];
  const positions: [number, number][] = points.map((p) => [p.lat, p.lon]);
  const center: [number, number] = positions.length
    ? positions[Math.floor(positions.length / 2)]
    : [0, 0];

  return (
    <div className="map-mono h-full w-full">
      <MapContainer
        center={center}
        zoom={14}
        style={{ height: "100%", width: "100%" }}
        zoomControl={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {positions.length > 1 && (
          <>
            <Polyline positions={positions} pathOptions={{ color: ink, weight: 3, opacity: 0.9 }} />
            <Marker position={positions[0]} icon={startIcon} title="Start" alt="Route start" />
            <Marker position={positions[positions.length - 1]} icon={endIcon} title="Finish" alt="Route finish" />
            <FitBounds positions={positions} />
          </>
        )}
      </MapContainer>
    </div>
  );
}
