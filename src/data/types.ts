export interface ContentGroupMeta {
  id: string;
  first_order: number;
  last_order: number;
  markdown: string;
  json: string;
  tour_ids: string[];
}

export interface ContentTourIndexEntry {
  id: string;
  order: number;
  title: string;
  date: string;
  status: string;
  group_markdown: string;
  group_json: string;
}

export interface ContentIndex {
  title: string;
  currency: string;
  file_count: number;
  groups: ContentGroupMeta[];
  tours: ContentTourIndexEntry[];
}

export interface JsonCoordinates {
  latitude: number;
  longitude: number;
  source: string;
}

export interface JsonStopCost {
  amount: number | null;
  currency: string;
  kind: string;
  note: string;
  paid: boolean;
  status: string;
}

export interface JsonStop {
  id: string;
  name: string;
  coordinates: JsonCoordinates;
  google_maps_pin: string;
  address: string;
  duration_minutes: string;
  cost: JsonStopCost;
  directions_from_previous: string;
  look_closer: string;
  historical_context: string;
  audio_narration: string;
  sources: string[];
}

export interface JsonTour {
  id: string;
  order: number;
  title: string;
  date: string;
  day: string;
  period: string;
  status: string;
  start: string;
  destination: string;
  distance_km: string;
  duration_minutes: string;
  intro: string;
  stops: JsonStop[];
}

export interface JsonTourGroup {
  group_id: string;
  tours: JsonTour[];
}

export interface MdStop {
  order: number;
  name: string;
  googleMapsLabel: string;
  googleMapsUrl: string;
  address: string;
  durationRaw: string;
  costRaw: string;
  statusRaw: string;
  statusNote: string;
  directions: string;
  lookCloser: string;
  context: string;
  narration: string;
  sources: string[];
}

export interface MdTour {
  order: number;
  title: string;
  day: string;
  date: string;
  dateRaw: string;
  period: string;
  start: string;
  destination: string;
  distanceRaw: string;
  durationRaw: string;
  statusRaw: string;
  costsNote: string;
  googleMapsRouteUrl: string;
  intro: string;
  coordinatesDisclaimer: string;
  closingNote: string;
  stops: MdStop[];
}

export type DivergenceSeverity =
  | "divergence"
  | "format_anomaly"
  | "missing_field"
  | "semantic_notice";

export interface DataDivergence {
  id: string;
  tourId: string;
  tourOrder: number;
  stopIndex?: number;
  stopId?: string;
  stopName?: string;
  field: string;
  severity: DivergenceSeverity;
  sourceA: string;
  valueA: string;
  sourceB: string;
  valueB: string;
  message: string;
}

export interface AudioNarrationMatch {
  tour_id: string;
  tour_order: number;
  stop_id: string;
  stop_order: number;
  stop_title_project: string;
  stop_title_document: string;
  audio_narration: string;
}

export interface PendingAudioNarration {
  tour_id: string;
  tour_order: number;
  document_tour_title: string;
  document_stop_title: string;
  reason: string;
  candidate_stop_ids: string[];
  audio_narration: string;
}

export interface AudioNarrationsFile {
  source_document: string;
  total_document_narrations: number;
  matched_count: number;
  pending_count: number;
  matches: AudioNarrationMatch[];
  pending: PendingAudioNarration[];
}

export interface AudioIndexEntry {
  key: string;
  tour_id: string;
  tour_order: number;
  tour_title: string;
  stop_id: string;
  stop_order: number;
  stop_name: string;
  narration_source: "docx_update" | "original_content";
  filename: string;
  relative_url: string;
  voice: string;
  lang_code: string;
  speed: number;
  sample_rate: number;
  duration_seconds: number | null;
  needs_review_under_60s: boolean;
  text_sha256: string;
  text_char_count: number;
  status: "generated" | "skipped_unchanged" | "error";
  generated_at: string | null;
}

export interface AudioGenerationErrorItem {
  key: string;
  tour_id: string;
  tour_order: number;
  stop_id: string;
  stop_order: number;
  stop_name: string;
  filename: string;
  error: string;
  timestamp: string;
}

export interface AudioIndexManifest {
  version: number;
  generated_at: string | null;
  source_data_file: string;
  voice: string;
  lang_code: string;
  speed: number;
  sample_rate: number;
  min_recommended_duration_seconds: number;
  total_stops: number;
  generated_count: number;
  skipped_unchanged_count: number;
  under_60s_count: number;
  error_count: number;
  items: Record<string, AudioIndexEntry>;
  under_60s_review: string[];
  errors: AudioGenerationErrorItem[];
}

export interface AudioMapStopEntry {
  stopId: string;
  stopOrder: number;
  stopName: string;
  audioId: string | null;
  pt: string | null;
  en: string | null;
  expectedPt: string | null;
  expectedEn: string | null;
  mapped: boolean;
  note?: string;
}

export interface AudioMapTourEntry {
  tourId: string;
  tourOrder: number;
  tourTitle: string;
  stops: AudioMapStopEntry[];
}

export interface AudioMapManifest {
  version: number;
  checkedAt: string;
  audioBasePaths: {
    pt: string;
    en: string;
  };
  fileNaming: {
    pt: string;
    en: string;
  };
  tours: AudioMapTourEntry[];
}

export interface TourStopRecord {
  index: number;
  id: string;
  name: string;
  coordinates: JsonCoordinates;
  google_maps_pin: string;
  address: string;
  duration_minutes: string;
  cost: JsonStopCost;
  directions_from_previous: string;
  look_closer: string;
  historical_context: string;
  audio_narration: string;
  narrationSource: "docx_update" | "original_content";
  narrationDocumentTitle?: string;
  sources: string[];
  jsonRaw: JsonStop;
  mdRaw: MdStop | null;
  divergences: DataDivergence[];
}

export interface TourRecord {
  id: string;
  order: number;
  title: string;
  date: string;
  day: string;
  period: string;
  status: string;
  start: string;
  destination: string;
  distance_km: string;
  duration_minutes: string;
  intro: string;
  coordinatesDisclaimer: string;
  closingNote: string;
  costsNote: string;
  mdGoogleMapsRouteUrl: string;
  groupJsonFile: string;
  groupMarkdownFile: string;
  indexEntry: ContentTourIndexEntry;
  jsonRaw: JsonTour;
  mdRaw: MdTour | null;
  stops: TourStopRecord[];
  divergences: DataDivergence[];
}

export interface LondonToursDataset {
  index: ContentIndex;
  tours: TourRecord[];
  divergences: DataDivergence[];
  pendingAudioNarrations: PendingAudioNarration[];
  audioNarrationsSummary: {
    sourceDocument: string;
    totalDocumentNarrations: number;
    matchedCount: number;
    pendingCount: number;
  };
  stats: {
    totalTours: number;
    totalStops: number;
    totalDivergences: number;
    bySeverity: Record<DivergenceSeverity, number>;
  };
}
