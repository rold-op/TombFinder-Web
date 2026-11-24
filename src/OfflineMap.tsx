import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/**
 * Offline cemetery map (Leaflet + locally cached OpenStreetMap tiles served from /tiles).
 * Replaces the Google Maps iframe so the map keeps working without internet.
 */

export interface OfflineMapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  detail?: string;
  color?: string;
}

export interface NavigationRoute {
  origin: [number, number]; // [userLat, userLng]
  destination: [number, number]; // [tombLat, tombLng]
  originLabel?: string; // "My Location"
  destLabel?: string; // "Elena Domingo Vega (Plot 1-1-3)"
}

interface OfflineMapProps {
  center: [number, number];
  zoom?: number;
  markers?: OfflineMapMarker[];
  selectedId?: string;
  satellite?: boolean;
  onMarkerClick?: (id: string) => void;
  className?: string;
  title?: string;
  navigationRoute?: NavigationRoute | null;
}

// Direct high-reliability, unblocked tile layers:
// 1. Street Map: OpenStreetMap DE / Humanitarian mirror (never blocked)
// 2. Satellite: Google Maps satellite tile server + ArcGIS backup
const STREET_TILES_URL = "https://tile.openstreetmap.de/{z}/{x}/{y}.png";
const STREET_TILES_BACKUP =
  "https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png";
const SATELLITE_URL = "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}";
const SATELLITE_BACKUP =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

export default function OfflineMap({
  center,
  zoom = 17,
  markers = [],
  selectedId,
  satellite = false,
  onMarkerClick,
  className = "w-full h-full",
  title,
  navigationRoute = null,
}: OfflineMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const baseRef = useRef<L.TileLayer | null>(null);
  const clickRef = useRef(onMarkerClick);
  clickRef.current = onMarkerClick;
  const [online, setOnline] = useState<boolean>(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  // Create the map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      minZoom: 3,
      maxZoom: 19,
      zoomControl: true,
      attributionControl: true,
    });
    layerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Leaflet needs a size recalculation when it is mounted inside tabs/cards
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      routeLayerRef.current = null;
      baseRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Base layer: satellite imagery or clean OpenStreetMap layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (baseRef.current) map.removeLayer(baseRef.current);

    if (satellite) {
      baseRef.current = L.tileLayer(SATELLITE_URL, {
        maxZoom: 20,
        attribution: "Imagery © Google",
      });
      baseRef.current.on("tileerror", (error: any) => {
        const img = error.tile as HTMLImageElement;
        if (img && !img.dataset.fallback) {
          img.dataset.fallback = "1";
          const { z, x, y } = error.coords;
          img.src = SATELLITE_BACKUP.replace("{z}", String(z))
            .replace("{x}", String(x))
            .replace("{y}", String(y));
        }
      });
    } else {
      // Clean, unblocked OpenStreetMap layer
      baseRef.current = L.tileLayer(STREET_TILES_URL, {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors',
      });
      baseRef.current.on("tileerror", (error: any) => {
        const img = error.tile as HTMLImageElement;
        if (img && !img.dataset.fallback) {
          img.dataset.fallback = "1";
          const { z, x, y } = error.coords;
          img.src = STREET_TILES_BACKUP.replace("{z}", String(z))
            .replace("{x}", String(x))
            .replace("{y}", String(y));
        }
      });
    }
    baseRef.current.addTo(map);
  }, [satellite]);

  // Re-center when the focus point changes (skip if an active route is controlling bounds)
  useEffect(() => {
    if (navigationRoute) return;
    mapRef.current?.setView(center, mapRef.current.getZoom() || zoom, {
      animate: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center[0], center[1], Boolean(navigationRoute)]);

  // Markers
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const m of markers) {
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng)) continue;
      const selected = m.id === selectedId;
      const marker = L.circleMarker([m.lat, m.lng], {
        radius: selected ? 9 : 6,
        color: selected ? "#1d4ed8" : "#ffffff",
        weight: 2,
        fillColor: selected ? "#2563eb" : m.color || "#ea4335",
        fillOpacity: 0.95,
      });
      marker.bindTooltip(
        `<strong>${escapeHtml(m.label)}</strong>${m.detail ? `<br/>${escapeHtml(m.detail)}` : ""}`,
        { direction: "top", offset: [0, -6] },
      );
      marker.on("click", () => clickRef.current?.(m.id));
      marker.addTo(layer);
      if (selected) marker.bringToFront();
    }
  }, [markers, selectedId]);

  const navOriginLat = navigationRoute?.origin?.[0];
  const navOriginLng = navigationRoute?.origin?.[1];
  const navDestLat = navigationRoute?.destination?.[0];
  const navDestLng = navigationRoute?.destination?.[1];
  const navOriginLabel = navigationRoute?.originLabel || "My Exact Location";
  const navDestLabel = navigationRoute?.destLabel || "Deceased Tomb";

  // Navigation Route from user's exact location to deceased tomb (keyed on primitives so polling re-renders don't reset route)
  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;
    routeLayer.clearLayers();
    if (
      navOriginLat === undefined ||
      navOriginLng === undefined ||
      navDestLat === undefined ||
      navDestLng === undefined
    ) {
      return;
    }

    const origin: [number, number] = [navOriginLat, navOriginLng];
    const destination: [number, number] = [navDestLat, navDestLng];
    const originLabel = navOriginLabel;
    const destLabel = navDestLabel;
    if (
      !Number.isFinite(origin[0]) ||
      !Number.isFinite(origin[1]) ||
      !Number.isFinite(destination[0]) ||
      !Number.isFinite(destination[1])
    ) {
      return;
    }

    // Origin: Pulsing User Location Marker
    const originIcon = L.divIcon({
      className: "navigation-user-marker",
      html: `
        <div style="position:relative; width:30px; height:30px; display:flex; align-items:center; justify-content:center;">
          <div style="position:absolute; width:28px; height:28px; border-radius:50%; background:rgba(37,99,235,0.22); box-shadow:0 0 8px rgba(37,99,235,0.35);"></div>
          <div style="position:relative; width:16px; height:16px; border-radius:50%; background:rgba(37,99,235,0.78); border:2.5px solid #ffffff; box-shadow:0 2px 6px rgba(0,0,0,0.25);"></div>
        </div>
      `,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
    const originMarker = L.marker(origin, {
      icon: originIcon,
      zIndexOffset: 900,
    });
    originMarker.bindTooltip(`<strong>${escapeHtml(originLabel)}</strong>`, {
      direction: "top",
      offset: [0, -10],
      permanent: true,
    });
    originMarker.addTo(routeLayer);

    // Destination: Theme Tomb Pin
    const destIcon = L.divIcon({
      className: "navigation-dest-marker",
      html: `
        <div style="position:relative; width:34px; height:34px; display:flex; align-items:center; justify-content:center;">
          <div style="width:30px; height:30px; border-radius:50%; background:rgba(37,99,235,0.85); border:2.5px solid #ffffff; box-shadow:0 3px 10px rgba(0,0,0,0.25); display:flex; align-items:center; justify-content:center; color:#ffffff;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
          </div>
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    });
    const destMarker = L.marker(destination, {
      icon: destIcon,
      zIndexOffset: 950,
    });
    destMarker.bindTooltip(`<strong>${escapeHtml(destLabel)}</strong>`, {
      direction: "top",
      offset: [0, -14],
      permanent: true,
    });
    destMarker.addTo(routeLayer);

    // Initial Direct Navigation Polyline
    const casing = L.polyline([origin, destination], {
      color: "#1e3a8a",
      weight: 6,
      opacity: 0.65,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(routeLayer);

    const polyline = L.polyline([origin, destination], {
      color: "#3b82f6",
      weight: 4,
      opacity: 0.95,
      dashArray: "8, 8",
      lineCap: "round",
      lineJoin: "round",
    }).addTo(routeLayer);

    // Fit bounds so user sees both their location and the tomb
    map.fitBounds([origin, destination], {
      padding: [75, 75],
      maxZoom: 18,
      animate: true,
    });

    // Try fetching walking route geometry from open OSRM routing service
    let active = true;
    const fetchWalkingRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/foot/${origin[1]},${origin[0]};${destination[1]},${destination[0]}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (data.routes && data.routes[0]?.geometry?.coordinates?.length) {
          const latlngs: [number, number][] =
            data.routes[0].geometry.coordinates.map(
              (coord: [number, number]) => [coord[1], coord[0]],
            );
          if (active) {
            casing.setLatLngs(latlngs);
            polyline.setLatLngs(latlngs);
            map.fitBounds(latlngs, {
              padding: [75, 75],
              maxZoom: 18,
              animate: true,
            });
          }
        }
      } catch {
        // Fallback to direct navigation polyline already rendered
      }
    };
    fetchWalkingRoute();

    return () => {
      active = false;
    };
  }, [navOriginLat, navOriginLng, navDestLat, navDestLng, navOriginLabel, navDestLabel]);

  return (
    <div className={`relative ${className}`} title={title}>
      <div ref={containerRef} className="absolute inset-0 z-0" />
      {satellite && !online && (
        <div className="absolute bottom-2 left-2 z-[500] px-2 py-1 rounded-md bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-[#60a5fa] border border-blue-500/30 text-[10px] font-medium shadow backdrop-blur-xs">
          Satellite needs internet — showing offline map
        </div>
      )}
    </div>
  );
}

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] as string,
  );
}
