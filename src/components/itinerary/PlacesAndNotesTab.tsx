import React, { useMemo, useState } from "react";
import { type CityId, type ItineraryPeriod } from "../../data/tripItinerary";
import type {
  DataDivergence,
  PendingAudioNarration,
  TourRecord,
} from "../../data/types";
import type { ResolvedItineraryDay } from "../../data/useItinerarySchedule";
import { StatusBadge } from "../ui/StatusBadge";

interface PlacesAndNotesTabProps {
  days: ResolvedItineraryDay[];
  tours: TourRecord[];
  divergences: DataDivergence[];
  pendingAudioNarrations: PendingAudioNarration[];
  audioNarrationsSummary: {
    sourceDocument: string;
    totalDocumentNarrations: number;
    matchedCount: number;
    pendingCount: number;
  };
  onOpenPeriod: (
    dayInfo: { dateLong: string; weekday: string },
    period: ItineraryPeriod,
    movedFromLabel?: string | null,
  ) => void;
  onOpenTour: (tourId: string) => void;
}

interface PlaceEntry {
  id: string;
  cityId: CityId;
  cityLabel: string;
  dateShort: string;
  dateLong: string;
  weekday: string;
  period: ItineraryPeriod;
  movedFromLabel: string | null;
  name: string;
  statusLabel: string;
  statusCategory: ItineraryPeriod["activities"][number]["statusCategory"];
  costText: string;
  note: string;
  walkingTourId?: string;
}

const CITY_FILTERS: { id: "all" | CityId | "tours"; label: string }[] = [
  { id: "all", label: "Todos os lugares" },
  { id: "madrid", label: "Madrid" },
  { id: "toledo", label: "Toledo" },
  { id: "londres", label: "Londres" },
  { id: "tours", label: "Walking Tours (10)" },
];

export function PlacesAndNotesTab({
  days,
  tours,
  divergences,
  pendingAudioNarrations,
  audioNarrationsSummary,
  onOpenPeriod,
  onOpenTour,
}: PlacesAndNotesTabProps) {
  const [filter, setFilter] = useState<"all" | CityId | "tours">("all");
  const [showDivergences, setShowDivergences] = useState(false);
  const [showPendingAudio, setShowPendingAudio] = useState(false);

  const places = useMemo(() => {
    const items: PlaceEntry[] = [];
    for (const day of days) {
      const slots = [day.periods.manha, day.periods.tarde, day.periods.noite];
      for (const slot of slots) {
        const period = slot.period;
        for (const activity of period.activities) {
          if (activity.statusCategory === "open") continue;
          if (activity.name === "Almoço / retirada da bagagem" || activity.name === "Almoço") {
            continue;
          }
          items.push({
            id: `${slot.slotKey}-${activity.id}`,
            cityId: period.cityId,
            cityLabel: period.city,
            dateShort: day.dateShort,
            dateLong: day.dateLong,
            weekday: day.weekday,
            period,
            movedFromLabel: slot.movedFromLabel,
            name: activity.name,
            statusLabel: activity.statusLabel,
            statusCategory: activity.statusCategory,
            costText: activity.costText,
            note: activity.note || activity.description,
            walkingTourId: period.walkingTourId,
          });
        }
      }
    }
    return items;
  }, [days]);

  const filteredPlaces = useMemo(() => {
    if (filter === "all") return places;
    if (filter === "tours") return places.filter((p) => Boolean(p.walkingTourId));
    return places.filter((p) => p.cityId === filter);
  }, [filter, places]);

  const severityCounts = useMemo(() => {
    const counts = {
      divergence: 0,
      format_anomaly: 0,
      missing_field: 0,
      semantic_notice: 0,
    };
    for (const d of divergences) counts[d.severity] += 1;
    return counts;
  }, [divergences]);

  return (
    <div className="space-y-8">
      {/* Avisos e notas operacionais */}
      <section className="notebook-card p-5 sm:p-6" aria-labelledby="notes-alerts-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#183E47]/15 pb-3">
          <div>
            <p className="font-subhead text-xs font-medium text-[#365B64]">
              Caderno de notas
            </p>
            <h2
              id="notes-alerts-heading"
              className="mt-0.5 font-editorial text-3xl tracking-[0.03em] text-[#B53D3E]"
            >
              Avisos importantes e regras do roteiro
            </h2>
          </div>
          <span className="text-xs font-medium text-[#365B64]">Fonte: planilhas + /content</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-[#B53D3E]/30 bg-[#F2C84B]/25 p-4">
            <h3 className="text-sm font-bold text-[#122F36]">
              10/01 · Transição Madrid → Londres e check-in
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#122F36]">
              O voo de Madrid sai às 17:50 (British Airways). A planilha de Londres menciona
              check-in à tarde, mas com o voo às 17:50 a chegada será à noite — confirmar horário
              de check-in com a Chapter Living Islington.
            </p>
          </div>

          <div className="rounded-lg border border-[#B53D3E]/30 bg-[#F2C84B]/25 p-4">
            <h3 className="text-sm font-bold text-[#122F36]">
              11/01 · Whitechapel Gallery fecha às segundas-feiras
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#122F36]">
              O walking tour 01 (East End) ocorre na segunda-feira, 11/01. Considerar parada externa
              na Whitechapel Gallery.
            </p>
          </div>

          <div className="rounded-lg border border-[#B53D3E]/30 bg-[#F2C84B]/25 p-4">
            <h3 className="text-sm font-bold text-[#122F36]">
              18/01 · Greenwich: Royal Observatory em possível restauração
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#122F36]">
              O roteiro geral estima £24 para o Royal Observatory, porém os dados do walking tour 05
              alertam que o local pode estar fechado para restauração. Confirmar funcionamento antes
              de contar com a visita interna (National Maritime Museum é alternativa gratuita).
            </p>
          </div>

          <div className="rounded-lg border border-[#183E47]/20 bg-[#DCE4D0]/65 p-4">
            <h3 className="text-sm font-bold text-[#122F36]">
              Regras 2027 &amp; escopo suspenso
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#122F36]">
              Em Madrid, verificar regra 2027 de gratuidade do Palácio Real (07/01, levar passaporte
              brasileiro) e horário gratuito do Reina Sofía (08/01). A viagem para
              Liverpool/Manchester segue suspensa e fora deste roteiro.
            </p>
          </div>
        </div>
      </section>

      {/* Índice dos 10 walking tours */}
      <section aria-labelledby="walking-tours-index-heading">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="font-subhead text-xs font-medium text-[#365B64]">
              Londres a pé
            </p>
            <h2
              id="walking-tours-index-heading"
              className="mt-0.5 font-editorial text-3xl tracking-[0.03em] text-[#183E47]"
            >
              10 Walking Tours em Londres
            </h2>
          </div>
          <span className="text-xs font-light text-[#365B64]">
            Carregados da pasta /content · progresso salvo no navegador
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {tours.map((tour) => (
            <div
              key={tour.id}
              className="notebook-card flex flex-col justify-between gap-3 p-4 transition hover:border-[#183E47]/60"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded border border-[#183E47]/25 bg-[#A8C7D0]/35 px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#122F36] uppercase tabular-nums">
                    Tour {String(tour.order).padStart(2, "0")} · {tour.date.slice(8, 10)}/
                    {tour.date.slice(5, 7)}
                  </span>
                  <span className="text-xs text-[#365B64] tabular-nums">
                    {tour.stops.length} paradas ·{" "}
                    {tour.distance_km === "Percurso interno"
                      ? tour.distance_km
                      : `${tour.distance_km} km`}{" "}
                    · {tour.duration_minutes} min
                  </span>
                </div>
                <h3 className="mt-2 font-editorial text-2xl tracking-[0.03em] text-[#B53D3E]">
                  {tour.title}
                </h3>
                <p className="mt-1 text-xs font-light text-[#365B64]">
                  {tour.start} → {tour.destination}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#183E47]/10 pt-3">
                <span className="text-[11px] font-medium text-[#365B64]">
                  {tour.status === "proposta_pendente" ? "Proposta pendente" : tour.status}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenTour(tour.id)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#183E47] px-3.5 py-2 text-xs font-semibold text-[#FAF6EA] transition hover:bg-[#122F36]"
                >
                  <span>Abrir Walking Tour</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Lugares do roteiro */}
      <section aria-labelledby="places-list-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-subhead text-xs font-medium text-[#365B64]">
              Inventário completo
            </p>
            <h2
              id="places-list-heading"
              className="mt-0.5 font-editorial text-3xl tracking-[0.03em] text-[#183E47]"
            >
              Lugares e atividades citados ({filteredPlaces.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar lugares por cidade">
            {CITY_FILTERS.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={active}
                  className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#183E47] bg-[#183E47] text-[#FAF6EA]"
                      : "border-[#183E47]/25 bg-[#FAF6EA] text-[#183E47] hover:bg-[#EAE0C8]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredPlaces.map((item) => (
            <article key={item.id} className="notebook-card flex flex-col justify-between p-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#365B64]">
                  <span className="font-semibold text-[#183E47]">
                    {item.dateShort}/01 · {item.period.label} · {item.cityLabel}
                  </span>
                  <span className="tabular-nums">{item.costText}</span>
                </div>
                <h3 className="mt-1.5 text-base font-bold text-[#122F36]">{item.name}</h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge
                    category={item.statusCategory}
                    label={item.statusLabel}
                    compact
                  />
                  {item.movedFromLabel && (
                    <span className="rounded border border-[#B53D3E]/30 bg-[#F2C84B]/30 px-2 py-0.5 text-[10px] font-semibold text-[#122F36]">
                      Movido de {item.movedFromLabel}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#365B64]">{item.note}</p>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#183E47]/10 pt-3">
                <button
                  type="button"
                  onClick={() =>
                    onOpenPeriod(
                      { dateLong: item.dateLong, weekday: item.weekday },
                      item.period,
                      item.movedFromLabel,
                    )
                  }
                  className="inline-flex min-h-[40px] items-center rounded-md border border-[#183E47]/30 bg-[#F5EEDC] px-3 py-1.5 text-xs font-medium text-[#183E47] transition hover:bg-[#EAE0C8]"
                >
                  Ver período do dia
                </button>
                {item.walkingTourId && (
                  <button
                    type="button"
                    onClick={() => onOpenTour(item.walkingTourId!)}
                    className="inline-flex min-h-[40px] items-center rounded-md bg-[#B53D3E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#8E2C2D]"
                  >
                    Abrir Walking Tour →
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Transparência de divergências entre /content e roteiro */}
      <section className="notebook-card p-5" aria-labelledby="divergences-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-subhead text-xs font-medium text-[#365B64]">
              Auditoria /content
            </p>
            <h2
              id="divergences-heading"
              className="mt-0.5 font-editorial text-2xl tracking-[0.03em] text-[#183E47]"
            >
              Sinalizações e divergências detectadas ({divergences.length + 2})
            </h2>
            <p className="mt-1 text-xs font-light text-[#365B64]">
              Nenhuma divergência entre JSON, Markdown e roteiro geral foi omitida ou resolvida em
              silêncio.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowDivergences((v) => !v)}
            aria-expanded={showDivergences}
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#183E47]/35 bg-[#F5EEDC] px-4 py-2 text-xs font-semibold text-[#183E47] transition hover:bg-[#EAE0C8]"
          >
            {showDivergences ? "Ocultar lista técnica" : "Inspecionar divergências"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded border border-[#183E47]/20 bg-[#F5EEDC] px-2.5 py-1">
            Anomalias de formato (.md): <strong>{severityCounts.format_anomaly}</strong>
          </span>
          <span className="rounded border border-[#183E47]/20 bg-[#F5EEDC] px-2.5 py-1">
            Avisos semânticos: <strong>{severityCounts.semantic_notice + 2}</strong>
          </span>
          <span className="rounded border border-[#183E47]/20 bg-[#F5EEDC] px-2.5 py-1">
            Divergências diretas: <strong>{severityCounts.divergence}</strong>
          </span>
        </div>

        {showDivergences && (
          <div className="mt-4 max-h-96 space-y-2 overflow-y-auto border-t border-[#183E47]/15 pt-3 pr-1">
            <div className="rounded-lg border border-[#B53D3E]/30 bg-[#F5EEDC] p-3 text-xs">
              <strong className="text-[#B53D3E]">
                Roteiro Geral (23/01) × Walking Tour 10 — Lift 109
              </strong>
              <p className="mt-1 text-[#122F36]">
                Roteiro geral: £23 estimados. Dados do tour (/content): £24 padrão (a partir de £16
                online). Ambos os valores são exibidos no orçamento.
              </p>
            </div>
            <div className="rounded-lg border border-[#B53D3E]/30 bg-[#F5EEDC] p-3 text-xs">
              <strong className="text-[#B53D3E]">
                Roteiro Geral (18/01) × Walking Tour 05 — Royal Observatory Greenwich
              </strong>
              <p className="mt-1 text-[#122F36]">
                Roteiro geral lista Royal Observatory (£24 est.) como atividade; o walking tour
                alerta para possível fechamento para restauração e não o inclui como parada.
              </p>
            </div>
            {divergences.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-[#183E47]/15 bg-[#FAF6EA] p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-[#183E47]">
                    Tour {String(item.tourOrder).padStart(2, "0")} ·{" "}
                    {item.stopName ? `${item.stopName} · ` : ""}
                    {item.field}
                  </strong>
                  <span className="rounded bg-[#EAE0C8] px-2 py-0.5 text-[10px] font-semibold uppercase">
                    {item.severity}
                  </span>
                </div>
                <p className="mt-1 text-[#122F36]">{item.message}</p>
                <p className="mt-1 text-[11px] text-[#365B64]">
                  {item.sourceA}: &ldquo;{item.valueA}&rdquo; | {item.sourceB}: &ldquo;
                  {item.valueB}&rdquo;
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Pendências de associação das locuções (.docx) */}
      <section className="notebook-card p-5" aria-labelledby="pending-narrations-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-subhead text-xs font-medium text-[#365B64]">
              Locuções ({audioNarrationsSummary.sourceDocument})
            </p>
            <h2
              id="pending-narrations-heading"
              className="mt-0.5 font-editorial text-2xl tracking-[0.03em] text-[#183E47]"
            >
              {audioNarrationsSummary.matchedCount} narrações associadas ·{" "}
              {pendingAudioNarrations.length} pendentes
            </h2>
            <p className="mt-1 text-xs font-light text-[#365B64]">
              Paradas combinadas ou sem correspondência exata no documento não foram divididas nem
              adivinhadas; as narrações anteriores dessas paradas foram preservadas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPendingAudio((v) => !v)}
            aria-expanded={showPendingAudio}
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#183E47]/35 bg-[#F5EEDC] px-4 py-2 text-xs font-semibold text-[#183E47] transition hover:bg-[#EAE0C8]"
          >
            {showPendingAudio ? "Ocultar pendências" : `Ver ${pendingAudioNarrations.length} pendências`}
          </button>
        </div>

        {showPendingAudio && (
          <div className="mt-4 space-y-2.5 border-t border-[#183E47]/15 pt-3">
            {pendingAudioNarrations.map((item) => (
              <div
                key={`${item.tour_id}-${item.document_stop_title}`}
                className="rounded-lg border border-[#B53D3E]/25 bg-[#F5EEDC] p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-[#B53D3E]">
                    Tour {String(item.tour_order).padStart(2, "0")} · {item.document_stop_title}
                  </strong>
                  <span className="rounded bg-[#F2C84B]/45 px-2 py-0.5 text-[10px] font-bold text-[#122F36] uppercase">
                    Pendente
                  </span>
                </div>
                <p className="mt-1 text-[#122F36]">{item.reason}</p>
                {item.candidate_stop_ids.length > 0 && (
                  <p className="mt-1 text-[11px] text-[#365B64]">
                    Paradas candidatas preservadas no tour:{" "}
                    <span className="font-mono">{item.candidate_stop_ids.join(", ")}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
