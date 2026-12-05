import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AudioIndexEntry,
  AudioIndexManifest,
  AudioMapManifest,
  AudioMapStopEntry,
  TourRecord,
  TourStopRecord,
} from "../../data/types";
import { OpenStreetMapTourView } from "../maps/OpenStreetMapView";
import { StatusBadge } from "../ui/StatusBadge";
import { BusIllustration, PhoneBoxIllustration, PostalStamp } from "../vintage/VintageDecor";

const TOUR_PROGRESS_KEY = "ml_2027_tour_progress_v1";

const BASE_URL = import.meta.env.BASE_URL.endsWith("/")
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

function resolvePublicUrl(relativePath: string): string {
  return `${BASE_URL}${relativePath.replace(/^\/+/, "")}`;
}

function formatDurationSeconds(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

interface WalkingTourPageProps {
  tours: TourRecord[];
  tourId: string;
  onSelectTourId: (tourId: string) => void;
  onBackToOverview: () => void;
}

function loadProgress(): Record<string, number[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TOUR_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const clean: Record<string, number[]> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(v)) {
        clean[k] = v.filter((n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function formatDatePt(date: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
}

function formatCost(stop: TourStopRecord) {
  if (stop.cost.amount === null || stop.cost.amount === undefined) return "A confirmar";
  if (stop.cost.amount === 0) return "£0";
  return `£${Number(stop.cost.amount).toFixed(2)}`;
}

function buildGoogleMapsFullRouteUrl(tour: TourRecord): string {
  if (tour.stops.length === 0) return tour.mdGoogleMapsRouteUrl || "https://www.google.com/maps";
  const first = tour.stops[0].coordinates;
  const last = tour.stops[tour.stops.length - 1].coordinates;
  const waypoints = tour.stops
    .slice(1, -1)
    .map((s) => `${s.coordinates.latitude},${s.coordinates.longitude}`)
    .join("|");
  const wpParam = waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : "";
  return `https://www.google.com/maps/dir/?api=1&origin=${first.latitude},${first.longitude}&destination=${last.latitude},${last.longitude}${wpParam}&travelmode=walking`;
}

function extractVisitorQuestion(narration: string): string | null {
  if (!narration) return null;
  const markerMatch = narration.match(
    /(?:Pergunta(?:-guia)?|Nossa pergunta é|A pergunta final|Mantenha uma pergunta durante a visita)\s*:\s*([^?!.]+\?)/i,
  );
  if (markerMatch?.[1]) return markerMatch[1].trim();

  const sentences = narration.match(/[^.!?]+?\?/g);
  if (sentences && sentences.length > 0) {
    return sentences[sentences.length - 1].trim();
  }
  return null;
}

function getTourSpecificAlerts(tour: TourRecord): string[] {
  const alerts: string[] = [];
  if (tour.id === "london-01-east-end") {
    alerts.push(
      "Segunda-feira (11/01): Whitechapel Gallery fecha às segundas-feiras (visita externa).",
      "Fournier Street e Brick Lane Jamme Masjid: observe das calçadas públicas respeitando moradores e o local de culto ativo.",
    );
  }
  if (tour.id === "london-02-arsenal-islington") {
    alerts.push(
      "Emirates Stadium: ingresso estimado em £36.00 (preço e calendário de janeiro de 2027 a confirmar).",
      "Highbury Square: empreendimento residencial ativo — observe apenas de áreas públicas.",
    );
  }
  if (tour.id === "london-05-greenwich") {
    alerts.push(
      "Royal Observatory Greenwich pode estar fechado para restauração — confirmar antes da viagem e não depender de visita interna (no roteiro geral consta estimativa de £24).",
      "Cutty Sark (£22.00 est.): confirmar tarifas vigentes; National Maritime Museum tem galerias gerais gratuitas.",
    );
  }
  if (tour.id === "london-06-barts-charterhouse") {
    alerts.push(
      "Charterhouse é comunidade residencial ativa — respeite áreas privadas. Tour guiado tem estimativa de £15.00 (£15–£18 não confirmados; checar horário 14:15).",
    );
  }
  if (tour.id === "london-07-british-museum") {
    alerts.push(
      "Percurso interno no British Museum: todas as 5 paradas compartilham a coordenada central do museu. Entrada geral gratuita; exposições especiais podem cobrar.",
    );
  }
  if (tour.id === "london-08-temple-fleet-street") {
    alerts.push(
      "Inner e Middle Temple são áreas institucionais ativas: portões e jardins podem fechar conforme horário ou eventos. Temple Church tem estimativa de £5 no roteiro.",
    );
  }
  if (tour.id === "london-09-chelsea-stamford-bridge") {
    alerts.push(
      "Stamford Bridge Stadium Tour: roteiro geral estima £34; confirmar valor e disponibilidade de janeiro de 2027 com o clube.",
    );
  }
  if (tour.id === "london-10-battersea") {
    alerts.push(
      "Lift 109 (opcional): roteiro geral estima £23, enquanto os dados do walking tour informam £24.00 padrão (ou a partir de £16 online).",
    );
  }
  return alerts;
}

export function WalkingTourPage({
  tours,
  tourId,
  onSelectTourId,
  onBackToOverview,
}: WalkingTourPageProps) {
  const tour = useMemo(
    () => tours.find((t) => t.id === tourId) ?? tours[0],
    [tours, tourId],
  );

  const [selectedStop, setSelectedStop] = useState(0);
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const [completedByTour, setCompletedByTour] = useState<Record<string, number[]>>(() =>
    loadProgress(),
  );
  const [sourcesHighlighted, setSourcesHighlighted] = useState(false);

  // Language & text-to-speech fallback state
  const [speechLang, setSpeechLang] = useState<"pt-BR" | "en-GB">("pt-BR");
  const [speechState, setSpeechState] = useState<"idle" | "speaking" | "paused">("idle");
  const [speechSupported] = useState(
    () => typeof window !== "undefined" && "speechSynthesis" in window,
  );

  // Audio map (/audio/audio-map.json) + pre-generated WAV index (/audio/tours/audio-index.json)
  const [audioMap, setAudioMap] = useState<AudioMapManifest | null>(null);
  const [audioManifest, setAudioManifest] = useState<AudioIndexManifest | null>(null);
  const [audioFileState, setAudioFileState] = useState<"idle" | "playing" | "paused">("idle");
  const [checkedMp3Status, setCheckedMp3Status] = useState<
    Record<string, "available" | "missing">
  >({});
  const [failedAudioUrls, setFailedAudioUrls] = useState<Record<string, boolean>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const sourcesRef = useRef<HTMLDivElement | null>(null);
  const cardTopRef = useRef<HTMLElement | null>(null);

  const stopAllAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setAudioFileState("idle");
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setSpeechState("idle");
  }, [speechSupported]);

  useEffect(() => {
    let cancelled = false;
    fetch(resolvePublicUrl("audio/audio-map.json"), { cache: "no-cache" })
      .then((res) => {
        const contentType = res.headers.get("content-type")?.toLowerCase() ?? "";
        if (!res.ok || !contentType.includes("json")) return null;
        return res.json() as Promise<AudioMapManifest>;
      })
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.tours)) {
          setAudioMap(data);
        }
      })
      .catch(() => {
        // Fallback para narração em texto caso audio-map.json não carregue
      });

    fetch(resolvePublicUrl("audio/tours/audio-index.json"), { cache: "no-cache" })
      .then((res) => {
        const contentType = res.headers.get("content-type")?.toLowerCase() ?? "";
        if (!res.ok || !contentType.includes("json")) return null;
        return res.json() as Promise<AudioIndexManifest>;
      })
      .then((data) => {
        if (!cancelled && data && typeof data === "object" && data.items) {
          setAudioManifest(data);
        }
      })
      .catch(() => {
        // Sem índice WAV disponível; segue com MP3 ou leitura em texto
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(TOUR_PROGRESS_KEY, JSON.stringify(completedByTour));
    } catch {
      // Ignore storage quota errors
    }
  }, [completedByTour]);

  // Reset selected stop and stop audio when switching tour
  useEffect(() => {
    setSelectedStop(0);
    setMobileView("map");
    stopAllAudio();
  }, [tour.id, stopAllAudio]);

  // Stop audio when switching stop or language
  useEffect(() => {
    stopAllAudio();
  }, [selectedStop, speechLang, stopAllAudio]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stop = tour.stops[selectedStop] ?? tour.stops[0];
  const nextStopObj =
    selectedStop < tour.stops.length - 1 ? tour.stops[selectedStop + 1] : null;

  const audioMapLookup = useMemo(() => {
    const map = new Map<string, AudioMapStopEntry>();
    if (!audioMap) return map;
    for (const t of audioMap.tours) {
      for (const s of t.stops) {
        map.set(`${t.tourId}::${s.stopId}`, s);
      }
    }
    return map;
  }, [audioMap]);

  const stopAudioKey = `${tour.id}::${stop.id}`;
  const mapStopEntry = audioMapLookup.get(stopAudioKey) ?? null;
  const langKey = speechLang === "en-GB" ? "en" : "pt";
  const mappedMp3Path = mapStopEntry ? mapStopEntry[langKey] : null;
  const expectedMp3Path =
    mappedMp3Path ??
    (mapStopEntry?.audioId
      ? langKey === "en"
        ? mapStopEntry.expectedEn
        : mapStopEntry.expectedPt
      : null);

  // Check if expected MP3 path actually exists when audio-map.json recorded null
  useEffect(() => {
    if (mappedMp3Path || !expectedMp3Path || checkedMp3Status[expectedMp3Path]) return;

    let cancelled = false;
    const url = resolvePublicUrl(expectedMp3Path);
    fetch(url, { method: "HEAD", cache: "no-cache" })
      .then((res) => {
        const contentType = res.headers.get("content-type")?.toLowerCase() ?? "";
        const isAudio =
          res.ok &&
          (contentType.startsWith("audio/") || contentType === "application/octet-stream");
        if (!cancelled) {
          setCheckedMp3Status((prev) => ({
            ...prev,
            [expectedMp3Path]: isAudio ? "available" : "missing",
          }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCheckedMp3Status((prev) => ({
            ...prev,
            [expectedMp3Path]: "missing",
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mappedMp3Path, expectedMp3Path, checkedMp3Status]);

  const activeMp3RelativePath = useMemo(() => {
    if (mappedMp3Path && !failedAudioUrls[resolvePublicUrl(mappedMp3Path)]) {
      return mappedMp3Path;
    }
    if (
      expectedMp3Path &&
      checkedMp3Status[expectedMp3Path] === "available" &&
      !failedAudioUrls[resolvePublicUrl(expectedMp3Path)]
    ) {
      return expectedMp3Path;
    }
    return null;
  }, [mappedMp3Path, expectedMp3Path, checkedMp3Status, failedAudioUrls]);

  const wavEntry: AudioIndexEntry | null = useMemo(() => {
    if (speechLang !== "pt-BR") return null;
    const entry = audioManifest?.items?.[stopAudioKey];
    if (!entry) return null;
    if (entry.status !== "generated" && entry.status !== "skipped_unchanged") return null;
    if (!entry.relative_url || failedAudioUrls[resolvePublicUrl(entry.relative_url)]) return null;
    return entry;
  }, [speechLang, audioManifest, failedAudioUrls, stopAudioKey]);

  const activeAudioSrc = activeMp3RelativePath
    ? resolvePublicUrl(activeMp3RelativePath)
    : wavEntry
    ? resolvePublicUrl(wavEntry.relative_url)
    : null;

  const mp3MissingOrFailedMessage = useMemo(() => {
    if (activeMp3RelativePath) return null;
    const langLabel = speechLang === "en-GB" ? "inglês (en-GB)" : "português (pt-BR)";
    if (mapStopEntry && !mapStopEntry.audioId) {
      return `Esta parada não possui áudio MP3 mapeado em ${langLabel} (sem arquivo correspondente no audio-map.json). Mantendo a narração por texto como alternativa.`;
    }
    if (expectedMp3Path && failedAudioUrls[resolvePublicUrl(expectedMp3Path)]) {
      return `Não foi possível carregar o arquivo MP3 em ${langLabel} (${resolvePublicUrl(
        expectedMp3Path,
      )}). Mantendo a narração por texto como alternativa.`;
    }
    if (expectedMp3Path && checkedMp3Status[expectedMp3Path] === "missing") {
      return `Arquivo MP3 em ${langLabel} (${resolvePublicUrl(
        expectedMp3Path,
      )}) não encontrado no projeto. Mantendo a narração por texto como alternativa.`;
    }
    return null;
  }, [
    activeMp3RelativePath,
    speechLang,
    mapStopEntry,
    expectedMp3Path,
    failedAudioUrls,
    checkedMp3Status,
  ]);

  const completedSet = useMemo(
    () => new Set(completedByTour[tour.id] ?? []),
    [completedByTour, tour.id],
  );

  const progressPercent = tour.stops.length
    ? Math.round((completedSet.size / tour.stops.length) * 100)
    : 0;

  const toggleComplete = () => {
    setCompletedByTour((prev) => {
      const nextSet = new Set(prev[tour.id] ?? []);
      if (nextSet.has(selectedStop)) nextSet.delete(selectedStop);
      else nextSet.add(selectedStop);
      return { ...prev, [tour.id]: [...nextSet].sort((a, b) => a - b) };
    });
  };

  const resetTourProgress = () => {
    setCompletedByTour((prev) => {
      const next = { ...prev };
      delete next[tour.id];
      return next;
    });
  };

  const handleSelectStop = (idx: number) => {
    setSelectedStop(idx);
  };

  const goToNextStop = () => {
    if (selectedStop < tour.stops.length - 1) {
      setSelectedStop(selectedStop + 1);
      cardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const goToPrevStop = () => {
    if (selectedStop > 0) {
      setSelectedStop(selectedStop - 1);
      cardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleStopSpeech = () => {
    if (!speechSupported) return;
    window.speechSynthesis.cancel();
    setSpeechState("idle");
  };

  const handleStopAudioFile = () => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    audioEl.pause();
    audioEl.currentTime = 0;
    setAudioFileState("idle");
  };

  const handleSpeakToggle = () => {
    if (!speechSupported) return;
    const synth = window.speechSynthesis;

    // Pausa arquivo de áudio se estiver tocando
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setAudioFileState("paused");
    }

    if (speechState === "speaking") {
      synth.pause();
      setSpeechState("paused");
      return;
    }

    if (speechState === "paused") {
      synth.resume();
      setSpeechState("speaking");
      return;
    }

    synth.cancel();
    const textToRead =
      stop.audio_narration && stop.audio_narration !== "A confirmar"
        ? stop.audio_narration
        : `${stop.name}. ${stop.historical_context}`;

    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = speechLang;
    const voices = synth.getVoices();
    const matchedVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(speechLang.slice(0, 2).toLowerCase()),
    );
    if (matchedVoice) utterance.voice = matchedVoice;
    utterance.rate = 0.98;
    utterance.onend = () => setSpeechState("idle");
    utterance.onerror = () => setSpeechState("idle");

    setSpeechState("speaking");
    synth.speak(utterance);
  };

  const handleMainNarrationToggle = () => {
    const audioEl = audioRef.current;
    if (activeAudioSrc && audioEl) {
      handleStopSpeech();

      if (audioFileState === "playing") {
        audioEl.pause();
        setAudioFileState("paused");
        return;
      }

      audioEl
        .play()
        .then(() => {
          setAudioFileState("playing");
        })
        .catch(() => {
          setFailedAudioUrls((prev) => ({ ...prev, [activeAudioSrc]: true }));
          setAudioFileState("idle");
        });
      return;
    }

    handleSpeakToggle();
  };

  const scrollToSources = () => {
    setSourcesHighlighted(true);
    sourcesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => setSourcesHighlighted(false), 1800);
  };

  // Detect Tour 1 & Tour 3 Stop 1 forward-direction quirk transparently
  const isStop1ForwardDirectionQuirk =
    selectedStop === 0 &&
    (tour.id === "london-01-east-end" || tour.id === "london-03-city-rome-fire");

  const nextDirectionsText = isStop1ForwardDirectionQuirk
    ? stop.directions_from_previous
    : nextStopObj?.directions_from_previous ?? null;

  const visitorQuestion = extractVisitorQuestion(stop.audio_narration);
  const alerts = getTourSpecificAlerts(tour);
  const fullRouteUrl = buildGoogleMapsFullRouteUrl(tour);

  return (
    <div className="min-h-screen bg-[#F5EEDC] pb-24 text-[#122F36] lg:pb-10">
      {/* Barra superior */}
      <header className="border-b border-[#183E47]/20 bg-[#FAF6EA]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onBackToOverview}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#183E47] bg-[#183E47] px-4 py-2 text-xs font-semibold text-[#FAF6EA] transition hover:bg-[#122F36]"
          >
            <span aria-hidden="true">←</span>
            <span>Voltar ao roteiro geral</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#183E47]">
              <span className="hidden sm:inline">Trocar tour:</span>
              <select
                aria-label="Selecionar outro walking tour em Londres"
                value={tour.id}
                onChange={(e) => onSelectTourId(e.target.value)}
                className="min-h-[44px] max-w-[260px] rounded-lg border border-[#183E47]/35 bg-[#F5EEDC] px-3 py-2 text-xs font-medium text-[#122F36] sm:max-w-xs"
              >
                {tours.map((item) => (
                  <option value={item.id} key={item.id}>
                    {String(item.order).padStart(2, "0")} · {item.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Cabeçalho do Walking Tour estilo caderno postal */}
        <section className="stamp-border relative overflow-hidden rounded-2xl p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-[#183E47]/30 bg-[#DCE4D0] px-2.5 py-0.5 text-[11px] font-bold tracking-[0.14em] text-[#122F36] uppercase tabular-nums">
                  Walking Tour {String(tour.order).padStart(2, "0")} de {tours.length}
                </span>
                <StatusBadge
                  category="pending"
                  label={tour.status === "proposta_pendente" ? "Proposta pendente" : tour.status}
                  compact
                />
              </div>

              <h1 className="mt-3 font-editorial text-4xl tracking-[0.03em] text-[#B53D3E] sm:text-5xl">
                {tour.title}
              </h1>

              <p className="font-subhead mt-2 text-xs font-medium text-[#365B64]">
                {formatDatePt(tour.date)} ({tour.day}) · {tour.period}
              </p>

              <p className="mt-4 text-sm font-light leading-relaxed text-[#122F36]">
                {tour.intro || "A confirmar"}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-[#183E47]/15 pt-4 sm:grid-cols-4">
                <div>
                  <dt className="text-[10px] font-bold tracking-wider text-[#365B64] uppercase">
                    Início
                  </dt>
                  <dd className="mt-0.5 text-xs font-semibold text-[#122F36]">{tour.start}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold tracking-wider text-[#365B64] uppercase">
                    Destino
                  </dt>
                  <dd className="mt-0.5 text-xs font-semibold text-[#122F36]">
                    {tour.destination}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold tracking-wider text-[#365B64] uppercase">
                    Distância
                  </dt>
                  <dd className="mt-0.5 text-xs font-semibold text-[#122F36] tabular-nums">
                    {tour.distance_km === "Percurso interno"
                      ? tour.distance_km
                      : `${tour.distance_km} km`}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold tracking-wider text-[#365B64] uppercase">
                    Duração estimada
                  </dt>
                  <dd className="mt-0.5 text-xs font-semibold text-[#122F36] tabular-nums">
                    {tour.duration_minutes} min
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex shrink-0 flex-row items-center justify-between gap-4 lg:flex-col lg:items-end">
              <PostalStamp
                topText={`TOUR ${String(tour.order).padStart(2, "0")} · LONDRES`}
                centerText={`${tour.date.slice(8, 10)}/${tour.date.slice(5, 7)}`}
                bottomText="A PÉ · 2027"
              />
              <div className="flex items-end gap-2 opacity-90" aria-hidden="true">
                <BusIllustration className="h-9 w-auto" />
                <PhoneBoxIllustration className="h-9 w-auto" />
              </div>
            </div>
          </div>
        </section>

        {/* Avisos importantes do percurso */}
        <section
          className="rounded-xl border border-[#B53D3E]/35 bg-[#F2C84B]/25 p-4 text-xs text-[#122F36]"
          aria-label="Avisos do passeio"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-sm font-bold text-[#8E2C2D]">
              Avisos e confirmação antes da visita
            </strong>
            <span className="font-medium text-[#365B64]">
              {tour.costsNote || "Estimativas; nenhum passeio marcado como pago."}
            </span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
            {alerts.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
            <li>
              {tour.coordinatesDisclaimer ||
                "Coordenadas são referências para navegação; confirme entradas, acessos e horários no dia."}
            </li>
          </ul>
        </section>

        {/* Barra de progresso manual (salva no localStorage) */}
        <section className="notebook-card p-4 sm:p-5" aria-label="Progresso do walking tour">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-wider text-[#365B64] uppercase">
                Progresso do percurso (marcação manual)
              </p>
              <p className="mt-0.5 text-sm font-semibold text-[#122F36] tabular-nums">
                {completedSet.size} de {tour.stops.length} paradas concluídas ({progressPercent}%)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {completedSet.size > 0 && (
                <button
                  type="button"
                  onClick={resetTourProgress}
                  className="min-h-[38px] rounded-lg border border-[#183E47]/25 bg-[#F5EEDC] px-3 py-1.5 text-xs font-medium text-[#183E47] hover:bg-[#EAE0C8]"
                >
                  Limpar progresso
                </button>
              )}
              <a
                href={fullRouteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#183E47] px-4 py-2 text-xs font-semibold text-[#FAF6EA] transition hover:bg-[#122F36]"
              >
                <span>Abrir rota no Google Maps</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>

          <div
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EAE0C8]"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso de paradas concluídas"
          >
            <div
              className="h-full rounded-full bg-[#B53D3E] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {tour.stops.map((s, idx) => {
              const isCurrent = idx === selectedStop;
              const isDone = completedSet.has(idx);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectStop(idx)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                    isCurrent
                      ? "border-[#183E47] bg-[#B53D3E] text-white"
                      : isDone
                      ? "border-[#5C7250] bg-[#DCE4D0] text-[#122F36]"
                      : "border-[#183E47]/20 bg-[#FAF6EA] text-[#183E47] hover:bg-[#F5EEDC]"
                  }`}
                >
                  <span className="tabular-nums">
                    {isDone ? "✓" : String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="hidden max-w-[140px] truncate sm:inline">{s.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Mobile: próxima instrução no topo + alternância Mapa / Paradas */}
        <div className="space-y-3 lg:hidden">
          <div className="rounded-xl border border-[#5C7250]/40 bg-[#DCE4D0]/85 p-3.5 text-xs">
            <p className="font-bold tracking-wider text-[#183E47] uppercase">
              {isStop1ForwardDirectionQuirk
                ? "Próxima instrução (até a Parada 2)"
                : nextStopObj
                ? `Próxima instrução (até Parada ${selectedStop + 2})`
                : "Instrução desta parada"}
            </p>
            <p className="mt-1 font-medium text-[#122F36]">
              {nextDirectionsText || stop.directions_from_previous || "Fim do percurso."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Alternar mapa e lista">
            <button
              type="button"
              onClick={() => setMobileView("map")}
              aria-pressed={mobileView === "map"}
              className={`min-h-[46px] rounded-lg border text-sm font-semibold transition ${
                mobileView === "map"
                  ? "border-[#183E47] bg-[#183E47] text-[#FAF6EA]"
                  : "border-[#183E47]/25 bg-[#FAF6EA] text-[#183E47]"
              }`}
            >
              Mapa OpenStreetMap
            </button>
            <button
              type="button"
              onClick={() => setMobileView("list")}
              aria-pressed={mobileView === "list"}
              className={`min-h-[46px] rounded-lg border text-sm font-semibold transition ${
                mobileView === "list"
                  ? "border-[#183E47] bg-[#183E47] text-[#FAF6EA]"
                  : "border-[#183E47]/25 bg-[#FAF6EA] text-[#183E47]"
              }`}
            >
              Lista de paradas ({tour.stops.length})
            </button>
          </div>
        </div>

        {/* Layout principal: Lista consultável sem mapa + Mapa OpenStreetMap + Cartão da parada */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-[310px_1fr]">
          {/* Lista consultável de paradas */}
          <aside
            className={`notebook-card h-fit p-4 ${
              mobileView === "list" ? "block" : "hidden lg:block"
            }`}
            aria-label="Lista de paradas do percurso"
          >
            <div className="flex items-center justify-between border-b border-[#183E47]/15 pb-3">
              <h2 className="font-editorial text-2xl tracking-[0.03em] text-[#183E47]">
                Paradas do percurso
              </h2>
              <span className="text-xs font-semibold text-[#365B64] tabular-nums">
                {completedSet.size}/{tour.stops.length}
              </span>
            </div>

            <ol className="mt-3 space-y-2">
              {tour.stops.map((item, idx) => {
                const isSelected = idx === selectedStop;
                const isDone = completedSet.has(idx);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectStop(idx);
                      }}
                      aria-current={isSelected ? "step" : undefined}
                      className={`flex min-h-[52px] w-full items-start gap-3 rounded-lg border p-3 text-left transition ${
                        isSelected
                          ? "border-[#B53D3E] bg-[#F5EEDC] shadow-sm"
                          : "border-[#183E47]/15 bg-[#FAF6EA] hover:bg-[#F5EEDC]/70"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold tabular-nums ${
                          isSelected
                            ? "border-[#183E47] bg-[#B53D3E] text-white"
                            : isDone
                            ? "border-[#5C7250] bg-[#DCE4D0] text-[#122F36]"
                            : "border-[#183E47]/35 bg-[#FAF6EA] text-[#183E47]"
                        }`}
                      >
                        {isDone && !isSelected ? "✓" : idx + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block text-xs font-bold text-[#122F36]">
                          {item.name}
                        </strong>
                        <span className="mt-0.5 block text-[11px] text-[#365B64] tabular-nums">
                          {item.duration_minutes} · {formatCost(item)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-4 space-y-2 border-t border-[#183E47]/15 pt-3">
              <a
                href={fullRouteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#183E47] px-3 py-2 text-xs font-semibold text-[#FAF6EA] transition hover:bg-[#122F36]"
              >
                <span>Abrir rota no Google Maps</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </aside>

          {/* Coluna direita: Mapa OpenStreetMap + Cartão de diário da parada */}
          <div className="space-y-6">
            <div className={mobileView === "map" ? "block" : "hidden lg:block"}>
              <OpenStreetMapTourView
                tour={tour}
                selectedStop={selectedStop}
                completedStops={completedSet}
                onSelectStop={handleSelectStop}
                visibleTrigger={mobileView}
              />
            </div>

            {/* Cartão da parada (aparência de página de diário) */}
            <article
              ref={cardTopRef}
              className="stamp-border rounded-2xl p-5 sm:p-7"
              aria-labelledby="active-stop-title"
            >
              {/* Cabeçalho do cartão da parada */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#183E47]/15 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-8 items-center rounded-md border border-[#183E47]/30 bg-[#B53D3E] px-2.5 text-xs font-bold tracking-wider text-white uppercase tabular-nums">
                      Parada {String(selectedStop + 1).padStart(2, "0")} /{" "}
                      {String(tour.stops.length).padStart(2, "0")}
                    </span>
                    <StatusBadge
                      category={completedSet.has(selectedStop) ? "confirmed" : "pending"}
                      label={
                        completedSet.has(selectedStop)
                          ? "Concluída (manual)"
                          : `${stop.cost.status || "Pendente"} · não pago`
                      }
                    />
                  </div>
                  <h2
                    id="active-stop-title"
                    className="mt-2 font-editorial text-3xl tracking-[0.03em] text-[#183E47] sm:text-4xl"
                  >
                    {stop.name}
                  </h2>
                  <p className="mt-1 text-xs font-light text-[#365B64]">
                    {stop.address || "A confirmar"} · Tempo estimado:{" "}
                    <strong className="font-semibold text-[#122F36]">
                      {stop.duration_minutes || "A confirmar"}
                    </strong>
                  </p>
                </div>

                <div className="rounded-xl border border-[#183E47]/20 bg-[#F5EEDC] px-4 py-3 text-right">
                  <span className="font-subhead block text-[10px] font-semibold text-[#365B64]">
                    Custo estimado
                  </span>
                  <strong className="mt-0.5 block font-editorial text-3xl text-[#183E47] tabular-nums">
                    {formatCost(stop)}
                  </strong>
                  <span className="block text-[11px] font-light text-[#365B64]">
                    {stop.cost.paid ? "Pago" : "Nenhum pagamento registrado"}
                  </span>
                </div>
              </div>

              {/* Botões de ação principais */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5 border-b border-[#183E47]/15 pb-4">
                <button
                  type="button"
                  onClick={toggleComplete}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition ${
                    completedSet.has(selectedStop)
                      ? "border-[#5C7250] bg-[#DCE4D0] text-[#122F36]"
                      : "border-[#183E47]/35 bg-[#FAF6EA] text-[#183E47] hover:bg-[#EAE0C8]"
                  }`}
                >
                  <span aria-hidden="true">{completedSet.has(selectedStop) ? "✓" : "○"}</span>
                  <span>
                    {completedSet.has(selectedStop) ? "Parada concluída" : "Marcar como concluída"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleMainNarrationToggle}
                  disabled={!activeAudioSrc && !speechSupported}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                    (activeAudioSrc ? audioFileState === "playing" : speechState === "speaking")
                      ? "border-[#B53D3E] bg-[#B53D3E] text-white"
                      : (activeAudioSrc ? audioFileState === "paused" : speechState === "paused")
                      ? "border-[#183E47] bg-[#F2C84B]/50 text-[#122F36]"
                      : activeAudioSrc
                      ? "border-[#183E47] bg-[#183E47] text-[#FAF6EA] hover:bg-[#122F36]"
                      : "border-[#183E47]/35 bg-[#F5EEDC] text-[#183E47] hover:bg-[#EAE0C8]"
                  }`}
                >
                  <span aria-hidden="true">{activeAudioSrc ? "🎧" : "🔊"}</span>
                  <span>
                    {activeAudioSrc
                      ? audioFileState === "playing"
                        ? "Pausar narração"
                        : audioFileState === "paused"
                        ? "Retomar narração"
                        : "Ouvir narração"
                      : speechState === "speaking"
                      ? "Pausar narração"
                      : speechState === "paused"
                      ? "Retomar narração"
                      : "Ouvir narração"}
                  </span>
                </button>

                {audioFileState !== "idle" && (
                  <button
                    type="button"
                    onClick={handleStopAudioFile}
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-[#183E47]/30 bg-[#FAF6EA] px-3 py-2 text-xs font-semibold text-[#183E47] hover:bg-[#EAE0C8]"
                  >
                    Parar áudio
                  </button>
                )}

                {activeAudioSrc && speechSupported && (
                  <button
                    type="button"
                    onClick={handleSpeakToggle}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                      speechState === "speaking"
                        ? "border-[#B53D3E] bg-[#B53D3E] text-white"
                        : speechState === "paused"
                        ? "border-[#183E47] bg-[#F2C84B]/50 text-[#122F36]"
                        : "border-[#183E47]/35 bg-[#FAF6EA] text-[#183E47] hover:bg-[#EAE0C8]"
                    }`}
                  >
                    <span aria-hidden="true">🔊</span>
                    <span>
                      {speechState === "speaking"
                        ? "Pausar texto"
                        : speechState === "paused"
                        ? "Retomar texto"
                        : "Ouvir texto"}
                    </span>
                  </button>
                )}

                {speechState !== "idle" && (
                  <button
                    type="button"
                    onClick={handleStopSpeech}
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-[#183E47]/30 bg-[#FAF6EA] px-3 py-2 text-xs font-semibold text-[#183E47] hover:bg-[#EAE0C8]"
                  >
                    Parar leitura
                  </button>
                )}

                <label className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#183E47]/20 bg-[#FAF6EA] px-2.5 text-[11px] font-semibold text-[#365B64]">
                  <span>Idioma:</span>
                  <select
                    aria-label="Idioma da narração em áudio"
                    value={speechLang}
                    onChange={(e) => {
                      stopAllAudio();
                      setSpeechLang(e.target.value as "pt-BR" | "en-GB");
                    }}
                    className="bg-transparent font-bold text-[#183E47]"
                  >
                    <option value="pt-BR">PT-BR</option>
                    <option value="en-GB">EN-GB</option>
                  </select>
                </label>

                <a
                  href={stop.google_maps_pin}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#183E47]/35 bg-[#FAF6EA] px-3.5 py-2 text-xs font-semibold text-[#183E47] hover:bg-[#EAE0C8]"
                >
                  <span>Pin da parada no Google Maps</span>
                  <span aria-hidden="true">↗</span>
                </a>

                <button
                  type="button"
                  onClick={scrollToSources}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#183E47]/35 bg-[#FAF6EA] px-3.5 py-2 text-xs font-semibold text-[#183E47] hover:bg-[#EAE0C8]"
                >
                  <span>Fontes ({stop.sources.length})</span>
                </button>
              </div>

              {/* Blocos editoriais da parada */}
              <div className="mt-5 space-y-5">
                {/* Contexto histórico */}
                <section aria-label="Contexto histórico">
                  <h3 className="font-subhead text-xs font-semibold text-[#365B64]">
                    Contexto histórico
                  </h3>
                  <p className="mt-1.5 text-sm font-light leading-relaxed text-[#122F36]">
                    {stop.historical_context || "A confirmar"}
                  </p>
                </section>

                {/* Narração + player MP3 / fallback de texto */}
                <blockquote className="rounded-xl border-l-4 border-[#B53D3E] bg-[#F5EEDC] p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-subhead text-xs font-semibold text-[#B53D3E]">
                        Narração para locução
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          stop.narrationSource === "docx_update"
                            ? "border-[#5C7250]/45 bg-[#DCE4D0] text-[#122F36]"
                            : "border-[#183E47]/25 bg-[#FAF6EA] text-[#365B64]"
                        }`}
                      >
                        {stop.narrationSource === "docx_update"
                          ? "Locução atualizada (.docx)"
                          : "Original mantida (associação pendente)"}
                      </span>
                    </div>

                    {!speechSupported && !activeAudioSrc && (
                      <span className="text-[11px] text-[#365B64]">
                        Síntese de voz não suportada neste navegador
                      </span>
                    )}
                  </div>

                  {activeAudioSrc ? (
                    <div className="mt-3 rounded-lg border border-[#183E47]/20 bg-[#FAF6EA] p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2 text-[#183E47]">
                          <strong className="font-semibold">
                            {activeMp3RelativePath
                              ? `Áudio MP3 (${speechLang})`
                              : "Áudio pré-gerado (Kokoro PT-BR)"}
                          </strong>
                          <span className="rounded bg-[#EAE0C8] px-1.5 py-0.5 font-mono text-[10px] text-[#122F36]">
                            {activeMp3RelativePath ?? wavEntry?.filename}
                          </span>
                          {!activeMp3RelativePath && wavEntry && (
                            <span className="text-[#365B64]">Voz: {wavEntry.voice}</span>
                          )}
                        </div>
                        {!activeMp3RelativePath && wavEntry && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#122F36] tabular-nums">
                              Duração real: {formatDurationSeconds(wavEntry.duration_seconds)}
                            </span>
                            {wavEntry.needs_review_under_60s && (
                              <span className="rounded border border-[#B53D3E]/40 bg-[#F2C84B]/45 px-2 py-0.5 text-[10px] font-bold text-[#8E2C2D]">
                                Revisão sugerida (&lt; 60s)
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <audio
                        ref={audioRef}
                        controls
                        preload="metadata"
                        src={activeAudioSrc}
                        onPlay={() => {
                          handleStopSpeech();
                          setAudioFileState("playing");
                        }}
                        onPause={() => setAudioFileState("paused")}
                        onEnded={() => setAudioFileState("idle")}
                        onError={() => {
                          setFailedAudioUrls((prev) => ({ ...prev, [activeAudioSrc]: true }));
                          setAudioFileState("idle");
                        }}
                        className="h-10 w-full"
                      >
                        Seu navegador não suporta reprodução de áudio.
                      </audio>
                    </div>
                  ) : (
                    <p
                      role="status"
                      className="mt-2.5 rounded-lg border border-dashed border-[#B53D3E]/35 bg-[#FAF6EA]/90 px-3 py-2 text-[11px] font-normal text-[#365B64]"
                    >
                      {mp3MissingOrFailedMessage ??
                        "Nenhum arquivo MP3 disponível para esta parada no idioma selecionado. Mantendo a narração por texto como alternativa."}
                    </p>
                  )}

                  {mapStopEntry?.note && (
                    <p className="mt-2 text-[11px] font-light text-[#365B64]">
                      Nota do mapeamento de áudio: {mapStopEntry.note}
                    </p>
                  )}

                  <p className="mt-3 text-[15px] font-light leading-relaxed text-[#122F36] italic">
                    &ldquo;{stop.audio_narration || "A confirmar"}&rdquo;
                  </p>
                </blockquote>

                {/* Olhe de perto + Curiosidade + Pergunta ao visitante */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <section className="rounded-xl border border-[#5C7250]/35 bg-[#DCE4D0]/65 p-4">
                    <h3 className="font-subhead text-xs font-semibold text-[#183E47]">
                      Olhe de perto
                    </h3>
                    <p className="mt-1.5 text-sm font-light leading-relaxed text-[#122F36]">
                      {stop.look_closer || "A confirmar"}
                    </p>
                  </section>

                  <section className="rounded-xl border border-[#183E47]/20 bg-[#A8C7D0]/30 p-4">
                    <h3 className="font-subhead text-xs font-semibold text-[#183E47]">
                      Curiosidade
                    </h3>
                    <p className="mt-1.5 text-xs font-light leading-relaxed text-[#122F36]">
                      A confirmar — campo de curiosidade não vem separado nas fontes originais deste
                      percurso. Consulte o contexto histórico e o bloco &ldquo;Olhe de perto&rdquo;.
                    </p>
                  </section>
                </div>

                {/* Pergunta ao visitante */}
                <section className="rounded-xl border border-[#B53D3E]/25 bg-[#F2C84B]/20 p-4">
                  <h3 className="font-subhead text-xs font-semibold text-[#8E2C2D]">
                    Pergunta ao visitante
                  </h3>
                  <p className="mt-1.5 text-sm font-normal leading-relaxed text-[#122F36]">
                    {visitorQuestion ??
                      "A confirmar — não há pergunta específica registrada para esta parada nos dados originais."}
                  </p>
                </section>

                {/* Direções de chegada e até a próxima parada */}
                <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-[#183E47]/20 bg-[#FAF6EA] p-4">
                    <h3 className="font-subhead text-xs font-semibold text-[#365B64]">
                      {isStop1ForwardDirectionQuirk
                        ? "Direções até a próxima parada (Parada 02)"
                        : selectedStop === 0
                        ? "Como chegar ao início"
                        : "Como chegar desde a parada anterior"}
                    </h3>
                    <p className="mt-1.5 text-sm font-light leading-relaxed text-[#122F36]">
                      {stop.directions_from_previous || "A confirmar"}
                    </p>
                    {isStop1ForwardDirectionQuirk && (
                      <p className="mt-2 text-[11px] font-light text-[#365B64]">
                        Nota dos dados: na Parada 1 deste tour, o arquivo de origem já traz a
                        caminhada para a Parada 2.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#183E47]/20 bg-[#FAF6EA] p-4">
                    <h3 className="font-subhead text-xs font-semibold text-[#365B64]">
                      Direções até a próxima parada
                    </h3>
                    <p className="mt-1.5 text-sm font-light leading-relaxed text-[#122F36]">
                      {nextStopObj
                        ? nextStopObj.directions_from_previous || "A confirmar"
                        : "Esta é a última parada do percurso."}
                    </p>
                    <p className="mt-2 text-[11px] font-light text-[#365B64]">
                      Observação de custo: {stop.cost.note || "A confirmar"}
                    </p>
                  </div>
                </section>

                {/* Fontes e data de verificação */}
                <section
                  id="tour-sources"
                  ref={sourcesRef}
                  className={`rounded-xl border p-4 transition ${
                    sourcesHighlighted
                      ? "border-[#B53D3E] bg-[#F2C84B]/30"
                      : "border-[#183E47]/20 bg-[#F5EEDC]/75"
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-subhead text-xs font-semibold text-[#183E47]">
                      Fontes da parada
                    </h3>
                    <span className="text-[11px] font-light text-[#365B64]">
                      Data de verificação: não informada nas fontes (confirmar para jan/2027)
                    </span>
                  </div>

                  {stop.sources.length > 0 ? (
                    <ul className="mt-2.5 flex flex-wrap gap-2">
                      {stop.sources.map((src, idx) => (
                        <li key={src}>
                          <a
                            href={src}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#183E47]/25 bg-[#FAF6EA] px-3 py-1.5 text-xs font-medium text-[#183E47] hover:bg-[#EAE0C8]"
                          >
                            <span>Fonte {idx + 1}</span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-xs text-[#365B64]">
                      A confirmar — nenhuma URL listada para esta parada nos arquivos de origem.
                    </p>
                  )}
                </section>
              </div>

              {/* Navegação inferior no cartão (desktop + tablet) */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#183E47]/15 pt-4">
                <button
                  type="button"
                  onClick={goToPrevStop}
                  disabled={selectedStop === 0}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-[#183E47]/35 bg-[#F5EEDC] px-4 py-2 text-sm font-semibold text-[#183E47] transition hover:bg-[#EAE0C8] disabled:opacity-40"
                >
                  <span aria-hidden="true">←</span>
                  <span>Parada anterior</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={fullRouteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[46px] items-center gap-1.5 rounded-lg border border-[#183E47]/35 bg-[#FAF6EA] px-4 py-2 text-sm font-semibold text-[#183E47] hover:bg-[#EAE0C8]"
                  >
                    <span>Rota completa</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                  <button
                    type="button"
                    onClick={goToNextStop}
                    disabled={selectedStop === tour.stops.length - 1}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#B53D3E] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#8E2C2D] disabled:opacity-45"
                  >
                    <span>
                      {selectedStop === tour.stops.length - 1
                        ? "Fim do percurso"
                        : "Próxima parada"}
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </div>
            </article>

            {tour.closingNote && (
              <p className="px-1 text-xs text-[#365B64]">{tour.closingNote}</p>
            )}
          </div>
        </section>
      </main>

      {/* Barra fixa inferior para mobile */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#183E47]/25 bg-[#FAF6EA]/95 px-3 py-2.5 shadow-[0_-4px_12px_rgba(18,47,54,0.12)] backdrop-blur-sm lg:hidden"
        aria-label="Controles rápidos da parada"
      >
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <button
            type="button"
            onClick={goToPrevStop}
            disabled={selectedStop === 0}
            className="min-h-[46px] flex-1 rounded-lg border border-[#183E47]/30 bg-[#F5EEDC] px-3 py-2 text-xs font-semibold text-[#183E47] disabled:opacity-40"
          >
            ← Anterior
          </button>
          <button
            type="button"
            onClick={toggleComplete}
            className={`min-h-[46px] flex-1 rounded-lg border px-3 py-2 text-xs font-semibold ${
              completedSet.has(selectedStop)
                ? "border-[#5C7250] bg-[#DCE4D0] text-[#122F36]"
                : "border-[#183E47]/30 bg-[#FAF6EA] text-[#183E47]"
            }`}
          >
            {completedSet.has(selectedStop) ? "✓ Concluída" : "Concluir"}
          </button>
          <button
            type="button"
            onClick={goToNextStop}
            disabled={selectedStop === tour.stops.length - 1}
            className="min-h-[46px] flex-1 rounded-lg bg-[#B53D3E] px-3 py-2 text-xs font-semibold text-white disabled:opacity-45"
          >
            Próxima →
          </button>
        </div>
      </nav>
    </div>
  );
}
