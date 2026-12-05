import L from "leaflet";
import "leaflet/dist/leaflet.css";
import React, { useEffect, useMemo, useRef } from "react";
import type { TourRecord } from "../../data/types";

interface OpenStreetMapCityViewProps {
  cityName: string;
  lat: number;
  lng: number;
  heightClassName?: string;
}

export function OpenStreetMapCityView({
  cityName,
  lat,
  lng,
  heightClassName = "h-44",
}: OpenStreetMapCityViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [lat, lng],
      zoom: 13,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const icon = L.divIcon({
      className: "vintage-pin-wrapper",
      html: `<div class="vintage-city-pin" aria-hidden="true">●</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    L.marker([lat, lng], { icon })
      .addTo(map)
      .bindPopup(`<strong>${cityName}</strong><br/><span style="font-size:11px">${lat.toFixed(4)}, ${lng.toFixed(4)}</span>`);

    mapRef.current = map;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, [cityName, lat, lng]);

  return (
    <div className="overflow-hidden rounded-lg border border-[#183E47]/25 bg-[#EAE0C8]">
      <div
        ref={containerRef}
        className={`w-full ${heightClassName}`}
        aria-label={`Mapa OpenStreetMap de ${cityName}`}
      />
      <div className="flex items-center justify-between border-t border-[#183E47]/15 bg-[#FAF6EA] px-3 py-1.5 text-[11px] text-[#365B64]">
        <span className="font-medium text-[#183E47]">{cityName} · OpenStreetMap</span>
        <span className="tabular-nums">
          {lat.toFixed(4)}, {lng.toFixed(4)}
        </span>
      </div>
    </div>
  );
}

interface OpenStreetMapTourViewProps {
  tour: TourRecord;
  selectedStop: number;
  completedStops: Set<number>;
  onSelectStop: (index: number) => void;
  visibleTrigger?: string | boolean;
}

export function OpenStreetMapTourView({
  tour,
  selectedStop,
  completedStops,
  onSelectStop,
  visibleTrigger,
}: OpenStreetMapTourViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const hasSingleCoordinate = useMemo(() => {
    const unique = new Set(
      tour.stops.map((s) => `${s.coordinates.latitude},${s.coordinates.longitude}`),
    );
    return tour.stops.length > 1 && unique.size === 1;
  }, [tour]);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const first = tour.stops[0]?.coordinates ?? { latitude: 51.5074, longitude: -0.1278 };
    const map = L.map(el, {
      center: [first.latitude, first.longitude],
      zoom: 15,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Fit bounds when tour changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || tour.stops.length === 0) return;

    const latLngs = tour.stops.map(
      (s) => [s.coordinates.latitude, s.coordinates.longitude] as [number, number],
    );

    if (hasSingleCoordinate) {
      map.setView(latLngs[0], 17);
    } else if (latLngs.length === 1) {
      map.setView(latLngs[0], 16);
    } else {
      const bounds = L.latLngBounds(latLngs);
      map.fitBounds(bounds, { padding: [42, 42], maxZoom: 16 });
    }
  }, [tour, hasSingleCoordinate]);

  // Invalidate size when container becomes visible (e.g., mobile tab switch)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [visibleTrigger, tour.id]);

  // Render route polyline & markers on state changes
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    if (hasSingleCoordinate) {
      const first = tour.stops[0];
      const pos: [number, number] = [first.coordinates.latitude, first.coordinates.longitude];
      const icon = L.divIcon({
        className: "vintage-pin-wrapper",
        html: `<div class="vintage-map-pin is-selected" title="Percurso interno">${selectedStop + 1}</div>`,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
      });

      const marker = L.marker(pos, { icon }).addTo(layerGroup);
      const currentStop = tour.stops[selectedStop];
      marker.bindPopup(
        `<strong>Parada ${selectedStop + 1}: ${currentStop.name}</strong><br/><span style="font-size:11px">Local interno compartilhado · ${currentStop.address}</span>`,
      );
      return;
    }

    const latLngs = tour.stops.map(
      (s) => [s.coordinates.latitude, s.coordinates.longitude] as [number, number],
    );

    if (latLngs.length > 1) {
      L.polyline(latLngs, {
        color: "#B53D3E",
        weight: 4,
        opacity: 0.85,
        dashArray: "7 6",
      }).addTo(layerGroup);
    }

    tour.stops.forEach((stop, index) => {
      const isSelected = selectedStop === index;
      const isDone = completedStops.has(index);
      const classes = [
        "vintage-map-pin",
        isDone ? "is-complete" : "",
        isSelected ? "is-selected" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const size = isSelected ? 38 : 32;
      const anchor = size / 2;
      const label = isDone && !isSelected ? "✓" : String(index + 1);

      const icon = L.divIcon({
        className: "vintage-pin-wrapper",
        html: `<button type="button" class="${classes}" aria-label="Parada ${index + 1}: ${stop.name.replace(/"/g, "&quot;")}">${label}</button>`,
        iconSize: [size, size],
        iconAnchor: [anchor, anchor],
      });

      const marker = L.marker([stop.coordinates.latitude, stop.coordinates.longitude], {
        icon,
        zIndexOffset: isSelected ? 500 : isDone ? 100 : 200,
      }).addTo(layerGroup);

      marker.on("click", () => {
        onSelectStop(index);
      });

      marker.bindTooltip(`${index + 1}. ${stop.name}`, {
        direction: "top",
        offset: [0, -14],
      });
    });
  }, [tour, selectedStop, completedStops, hasSingleCoordinate, onSelectStop]);

  return (
    <div className="overflow-hidden rounded-xl border-2 border-[#183E47]/30 bg-[#FAF6EA] shadow-[3px_4px_0_rgba(24,62,71,0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#183E47]/15 bg-[#F5EEDC] px-3.5 py-2 text-xs">
        <span className="font-bold tracking-wider text-[#183E47] uppercase">
          Mapa OpenStreetMap · {tour.stops.length} paradas
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#365B64]">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#183E47] bg-[#B53D3E]" />
            Atual
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#5C7250] bg-[#DCE4D0]" />
            Concluída
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#183E47] bg-[#FAF6EA]" />
            Próxima
          </span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="h-[320px] w-full sm:h-[380px]"
        aria-label={`Mapa OpenStreetMap do percurso ${tour.title}`}
      />

      {hasSingleCoordinate && (
        <div className="border-t border-[#183E47]/15 bg-[#F2C84B]/25 px-3.5 py-2.5 text-xs text-[#122F36]">
          <strong>Percurso interno:</strong> todas as {tour.stops.length} salas compartilham a
          mesma coordenada central ({tour.stops[0].coordinates.latitude},{" "}
          {tour.stops[0].coordinates.longitude}). Use os botões abaixo para alternar entre as salas:
          <div className="mt-2 flex flex-wrap gap-1.5">
            {tour.stops.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectStop(idx)}
                className={`min-h-[34px] rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                  selectedStop === idx
                    ? "border-[#183E47] bg-[#B53D3E] text-white"
                    : "border-[#183E47]/25 bg-[#FAF6EA] text-[#183E47] hover:bg-[#EAE0C8]"
                }`}
              >
                {idx + 1}. {s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#183E47]/15 bg-[#FAF6EA] px-3.5 py-2 text-[11px] text-[#365B64]">
        <span>Clique em um pino numerado no mapa para abrir a parada correspondente.</span>
        <span>Coordenadas de referência · confirme o trajeto no dia</span>
      </div>
    </div>
  );
}
