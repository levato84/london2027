import { parseTourMarkdown } from "./mdReader";
import type {
  AudioNarrationMatch,
  AudioNarrationsFile,
  ContentIndex,
  ContentTourIndexEntry,
  DataDivergence,
  DivergenceSeverity,
  JsonStop,
  JsonTour,
  JsonTourGroup,
  LondonToursDataset,
  MdStop,
  MdTour,
  TourRecord,
  TourStopRecord,
} from "./types";

const jsonModules = import.meta.glob<JsonTourGroup | ContentIndex | AudioNarrationsFile>(
  "/content/*.json",
  {
    eager: true,
    import: "default",
  },
);

const markdownModules = import.meta.glob<string>("/content/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});

function formatJsonCostForComparison(stop: JsonStop): string {
  if (stop.cost.amount === null || stop.cost.amount === undefined) {
    return "A confirmar";
  }
  if (stop.cost.amount === 0) {
    return "£0";
  }
  return `£${Number(stop.cost.amount).toFixed(2)}`;
}

function normalizeStatusLabel(status: string): string {
  return status.replace(/_/g, " ").trim().toLowerCase();
}

function detectDivergences(
  indexEntry: ContentTourIndexEntry,
  jsonTour: JsonTour,
  mdTour: MdTour | null,
): DataDivergence[] {
  const issues: DataDivergence[] = [];
  const push = (
    item: Omit<DataDivergence, "id" | "tourId" | "tourOrder">,
  ) => {
    issues.push({
      id: `${jsonTour.id}:${item.stopId ?? "tour"}:${item.field}:${issues.length}`,
      tourId: jsonTour.id,
      tourOrder: jsonTour.order,
      ...item,
    });
  };

  if (indexEntry.title !== jsonTour.title) {
    push({
      field: "title",
      severity: "divergence",
      sourceA: "index.json",
      valueA: indexEntry.title,
      sourceB: indexEntry.group_json,
      valueB: jsonTour.title,
      message: "Título diverge entre index.json e o JSON do grupo.",
    });
  }

  if (indexEntry.date !== jsonTour.date) {
    push({
      field: "date",
      severity: "divergence",
      sourceA: "index.json",
      valueA: indexEntry.date,
      sourceB: indexEntry.group_json,
      valueB: jsonTour.date,
      message: "Data diverge entre index.json e o JSON do grupo.",
    });
  }

  if (indexEntry.status !== jsonTour.status) {
    push({
      field: "status",
      severity: "divergence",
      sourceA: "index.json",
      valueA: indexEntry.status,
      sourceB: indexEntry.group_json,
      valueB: jsonTour.status,
      message: "Status diverge entre index.json e o JSON do grupo.",
    });
  }

  if (!mdTour) {
    push({
      field: "markdown_section",
      severity: "missing_field",
      sourceA: indexEntry.group_json,
      valueA: `Tour ${jsonTour.order} (${jsonTour.title})`,
      sourceB: indexEntry.group_markdown,
      valueB: "Ausente",
      message: `Seção do tour ${jsonTour.order} não encontrada em ${indexEntry.group_markdown}.`,
    });
    return issues;
  }

  if (jsonTour.title !== mdTour.title) {
    push({
      field: "title",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: jsonTour.title,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.title,
      message: "Título do tour diverge entre JSON e Markdown.",
    });
  }

  const jsonDateFormatted = `${jsonTour.day}, ${jsonTour.date}`;
  if (jsonDateFormatted !== mdTour.dateRaw) {
    push({
      field: "date",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: jsonDateFormatted,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.dateRaw,
      message: "Data/dia da semana diverge entre JSON e Markdown.",
    });
  }

  if (jsonTour.period !== mdTour.period) {
    push({
      field: "period",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: jsonTour.period,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.period,
      message: "Período do tour diverge entre JSON e Markdown.",
    });
  }

  if (jsonTour.start !== mdTour.start) {
    push({
      field: "start",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: jsonTour.start,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.start,
      message: "Ponto inicial diverge entre JSON e Markdown.",
    });
  }

  if (jsonTour.destination !== mdTour.destination) {
    push({
      field: "destination",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: jsonTour.destination,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.destination,
      message: "Destino do tour diverge entre JSON e Markdown.",
    });
  }

  const expectedMdDist = `${jsonTour.distance_km} km`;
  if (expectedMdDist !== mdTour.distanceRaw) {
    push({
      field: "distance_km",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: jsonTour.distance_km,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.distanceRaw,
      message: "Distância diverge entre JSON e Markdown.",
    });
  } else if (jsonTour.distance_km === "Percurso interno" && mdTour.distanceRaw === "Percurso interno km") {
    push({
      field: "distance_km",
      severity: "format_anomaly",
      sourceA: indexEntry.group_json,
      valueA: jsonTour.distance_km,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.distanceRaw,
      message: "Markdown acrescenta unidade 'km' após 'Percurso interno'.",
    });
  }

  const expectedMdDuration = `${jsonTour.duration_minutes} min`;
  if (expectedMdDuration !== mdTour.durationRaw) {
    push({
      field: "duration_minutes",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: expectedMdDuration,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.durationRaw,
      message: "Duração total do tour diverge entre JSON e Markdown.",
    });
  }

  if (normalizeStatusLabel(jsonTour.status) !== normalizeStatusLabel(mdTour.statusRaw)) {
    push({
      field: "status",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: jsonTour.status,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.statusRaw,
      message: "Status do tour diverge entre JSON e Markdown.",
    });
  }

  if (jsonTour.intro !== mdTour.intro) {
    push({
      field: "intro",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: jsonTour.intro,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.intro,
      message: "Texto introdutório diverge entre JSON e Markdown.",
    });
  }

  if (jsonTour.stops.length !== mdTour.stops.length) {
    push({
      field: "stops.length",
      severity: "divergence",
      sourceA: indexEntry.group_json,
      valueA: String(jsonTour.stops.length),
      sourceB: indexEntry.group_markdown,
      valueB: String(mdTour.stops.length),
      message: "Quantidade de paradas diverge entre JSON e Markdown.",
    });
  }

  // Check indoor / identical coordinates notice
  const uniqueCoords = new Set(
    jsonTour.stops.map((s) => `${s.coordinates.latitude},${s.coordinates.longitude}`),
  );
  if (jsonTour.stops.length > 1 && uniqueCoords.size === 1) {
    push({
      field: "stops.coordinates",
      severity: "semantic_notice",
      sourceA: indexEntry.group_json,
      valueA: `${jsonTour.stops[0].coordinates.latitude}, ${jsonTour.stops[0].coordinates.longitude} (repetida em ${jsonTour.stops.length} paradas)`,
      sourceB: indexEntry.group_markdown,
      valueB: mdTour.googleMapsRouteUrl,
      message:
        "Todas as paradas compartilham exatamente a mesma coordenada (percurso interno); pins no mapa geográfico exigem tratamento visual ou deslocamento controlado.",
    });
  }

  const maxStops = Math.max(jsonTour.stops.length, mdTour.stops.length);
  for (let i = 0; i < maxStops; i++) {
    const js = jsonTour.stops[i];
    const ms: MdStop | undefined = mdTour.stops[i];

    if (!js || !ms) {
      push({
        stopIndex: i,
        stopId: js?.id,
        stopName: js?.name ?? ms?.name,
        field: "stop_presence",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: js ? js.name : "Ausente",
        sourceB: indexEntry.group_markdown,
        valueB: ms ? ms.name : "Ausente",
        message: `Parada ${i + 1} presente em apenas uma das fontes.`,
      });
      continue;
    }

    if (js.name !== ms.name) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.name",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: js.name,
        sourceB: indexEntry.group_markdown,
        valueB: ms.name,
        message: `Parada ${i + 1}: nome diverge entre JSON e Markdown.`,
      });
    }

    const jsonCoordLabel = `${js.coordinates.latitude}, ${js.coordinates.longitude}`;
    if (jsonCoordLabel !== ms.googleMapsLabel) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.coordinates",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: jsonCoordLabel,
        sourceB: indexEntry.group_markdown,
        valueB: ms.googleMapsLabel,
        message: `Parada ${i + 1}: coordenadas divergem entre JSON e Markdown.`,
      });
    }

    if (js.google_maps_pin !== ms.googleMapsUrl) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.google_maps_pin",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: js.google_maps_pin,
        sourceB: indexEntry.group_markdown,
        valueB: ms.googleMapsUrl,
        message: `Parada ${i + 1}: link do Google Maps diverge entre JSON e Markdown.`,
      });
    }

    if (js.address !== ms.address) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.address",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: js.address,
        sourceB: indexEntry.group_markdown,
        valueB: ms.address,
        message: `Parada ${i + 1}: endereço diverge entre JSON e Markdown.`,
      });
    }

    if (js.duration_minutes !== ms.durationRaw) {
      const isDoubleMin = ms.durationRaw === `${js.duration_minutes} min`;
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.duration_minutes",
        severity: isDoubleMin ? "format_anomaly" : "divergence",
        sourceA: indexEntry.group_json,
        valueA: js.duration_minutes,
        sourceB: indexEntry.group_markdown,
        valueB: ms.durationRaw,
        message: isDoubleMin
          ? `Parada ${i + 1}: Markdown repete a unidade ('${ms.durationRaw}') enquanto JSON traz '${js.duration_minutes}'.`
          : `Parada ${i + 1}: tempo estimado diverge entre JSON e Markdown.`,
      });
    }

    const expectedCost = formatJsonCostForComparison(js);
    if (expectedCost !== ms.costRaw) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.cost",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: expectedCost,
        sourceB: indexEntry.group_markdown,
        valueB: ms.costRaw,
        message: `Parada ${i + 1}: custo diverge entre JSON e Markdown.`,
      });
    }

    if (js.cost.status !== ms.statusRaw || js.cost.note !== ms.statusNote) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.status_note",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: `${js.cost.status} · ${js.cost.note}`,
        sourceB: indexEntry.group_markdown,
        valueB: `${ms.statusRaw} · ${ms.statusNote}`,
        message: `Parada ${i + 1}: situação/observação de custo diverge entre JSON e Markdown.`,
      });
    }

    if (js.directions_from_previous !== ms.directions) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.directions",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: js.directions_from_previous,
        sourceB: indexEntry.group_markdown,
        valueB: ms.directions,
        message: `Parada ${i + 1}: instruções de deslocamento divergem entre JSON e Markdown.`,
      });
    }

    if (js.look_closer !== ms.lookCloser) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.look_closer",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: js.look_closer,
        sourceB: indexEntry.group_markdown,
        valueB: ms.lookCloser,
        message: `Parada ${i + 1}: texto 'O que observar' diverge entre JSON e Markdown.`,
      });
    }

    if (js.historical_context !== ms.context) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.historical_context",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: js.historical_context,
        sourceB: indexEntry.group_markdown,
        valueB: ms.context,
        message: `Parada ${i + 1}: contexto histórico diverge entre JSON e Markdown.`,
      });
    }

    if (js.audio_narration !== ms.narration) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.audio_narration",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: js.audio_narration,
        sourceB: indexEntry.group_markdown,
        valueB: ms.narration,
        message: `Parada ${i + 1}: narração para áudio diverge entre JSON e Markdown.`,
      });
    }

    if (JSON.stringify(js.sources) !== JSON.stringify(ms.sources)) {
      push({
        stopIndex: i,
        stopId: js.id,
        stopName: js.name,
        field: "stop.sources",
        severity: "divergence",
        sourceA: indexEntry.group_json,
        valueA: JSON.stringify(js.sources),
        sourceB: indexEntry.group_markdown,
        valueB: JSON.stringify(ms.sources),
        message: `Parada ${i + 1}: lista de fontes diverge entre JSON e Markdown.`,
      });
    }
  }

  return issues;
}

let cachedDataset: LondonToursDataset | null = null;

export function getLondonToursDataset(): LondonToursDataset {
  if (cachedDataset) return cachedDataset;

  const index = jsonModules["/content/index.json"] as ContentIndex | undefined;
  if (!index) {
    throw new Error("Arquivo /content/index.json não encontrado.");
  }

  const parsedMdByFile = new Map<string, MdTour[]>();
  const jsonGroupByFile = new Map<string, JsonTourGroup>();

  for (const group of index.groups) {
    const jsonPath = `/content/${group.json}`;
    const mdPath = `/content/${group.markdown}`;

    const jsonGroup = jsonModules[jsonPath] as JsonTourGroup | undefined;
    if (!jsonGroup) {
      throw new Error(`Grupo JSON não encontrado em ${jsonPath}.`);
    }
    jsonGroupByFile.set(group.json, jsonGroup);

    const mdContent = markdownModules[mdPath];
    if (typeof mdContent !== "string") {
      throw new Error(`Grupo Markdown não encontrado em ${mdPath}.`);
    }
    parsedMdByFile.set(group.markdown, parseTourMarkdown(mdContent));
  }

  const audioNarrationsFile = jsonModules["/content/audio-narrations.json"] as
    | AudioNarrationsFile
    | undefined;
  const narrationOverrides = new Map<string, AudioNarrationMatch>();
  if (audioNarrationsFile?.matches) {
    for (const match of audioNarrationsFile.matches) {
      narrationOverrides.set(`${match.tour_id}::${match.stop_id}`, match);
    }
  }

  const allDivergences: DataDivergence[] = [];

  const tours: TourRecord[] = [...index.tours]
    .sort((a, b) => a.order - b.order)
    .map((entry) => {
      const jsonGroup = jsonGroupByFile.get(entry.group_json);
      const jsonTour = jsonGroup?.tours.find((t) => t.id === entry.id);
      if (!jsonTour) {
        throw new Error(
          `Tour '${entry.id}' listado em index.json não encontrado em /content/${entry.group_json}.`,
        );
      }

      const mdTours = parsedMdByFile.get(entry.group_markdown) ?? [];
      const mdTour = mdTours.find((t) => t.order === entry.order) ?? null;

      const divergences = detectDivergences(entry, jsonTour, mdTour);
      allDivergences.push(...divergences);

      const stops: TourStopRecord[] = jsonTour.stops.map((js, idx) => {
        const ms = mdTour?.stops[idx] ?? null;
        const stopDivergences = divergences.filter((d) => d.stopIndex === idx);
        const override = narrationOverrides.get(`${jsonTour.id}::${js.id}`);

        return {
          index: idx,
          id: js.id,
          name: js.name,
          coordinates: js.coordinates,
          google_maps_pin: js.google_maps_pin,
          address: js.address,
          duration_minutes: js.duration_minutes,
          cost: js.cost,
          directions_from_previous: ms?.directions || js.directions_from_previous,
          look_closer: ms?.lookCloser || js.look_closer,
          historical_context: ms?.context || js.historical_context,
          audio_narration: override
            ? override.audio_narration
            : ms?.narration || js.audio_narration,
          narrationSource: override ? "docx_update" : "original_content",
          narrationDocumentTitle: override?.stop_title_document,
          sources: js.sources,
          jsonRaw: js,
          mdRaw: ms,
          divergences: stopDivergences,
        };
      });

      return {
        id: jsonTour.id,
        order: jsonTour.order,
        title: jsonTour.title,
        date: jsonTour.date,
        day: jsonTour.day,
        period: jsonTour.period,
        status: jsonTour.status,
        start: jsonTour.start,
        destination: jsonTour.destination,
        distance_km: jsonTour.distance_km,
        duration_minutes: jsonTour.duration_minutes,
        intro: mdTour?.intro || jsonTour.intro,
        coordinatesDisclaimer: mdTour?.coordinatesDisclaimer ?? "",
        closingNote: mdTour?.closingNote ?? "",
        costsNote: mdTour?.costsNote ?? "",
        mdGoogleMapsRouteUrl: mdTour?.googleMapsRouteUrl ?? "",
        groupJsonFile: entry.group_json,
        groupMarkdownFile: entry.group_markdown,
        indexEntry: entry,
        jsonRaw: jsonTour,
        mdRaw: mdTour,
        stops,
        divergences,
      };
    });

  const bySeverity: Record<DivergenceSeverity, number> = {
    divergence: 0,
    format_anomaly: 0,
    missing_field: 0,
    semantic_notice: 0,
  };
  for (const item of allDivergences) {
    bySeverity[item.severity] += 1;
  }

  cachedDataset = {
    index,
    tours,
    divergences: allDivergences,
    pendingAudioNarrations: audioNarrationsFile?.pending ?? [],
    audioNarrationsSummary: {
      sourceDocument: audioNarrationsFile?.source_document ?? "roteiros_walking_tours_londres.docx",
      totalDocumentNarrations: audioNarrationsFile?.total_document_narrations ?? 0,
      matchedCount: audioNarrationsFile?.matched_count ?? 0,
      pendingCount: audioNarrationsFile?.pending_count ?? 0,
    },
    stats: {
      totalTours: tours.length,
      totalStops: tours.reduce((sum, t) => sum + t.stops.length, 0),
      totalDivergences: allDivergences.length,
      bySeverity,
    },
  };

  return cachedDataset;
}

export function getTourById(id: string): TourRecord | undefined {
  return getLondonToursDataset().tours.find((t) => t.id === id);
}

export function getTourByDate(date: string): TourRecord | undefined {
  return getLondonToursDataset().tours.find((t) => t.date === date);
}
