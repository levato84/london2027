import React, { useMemo, useState } from "react";
import {
  CHAPTERS,
  TRIP_HEADER,
  type ItineraryActivity,
  type ItineraryPeriod,
} from "../../data/tripItinerary";
import type {
  DataDivergence,
  PendingAudioNarration,
  TourRecord,
} from "../../data/types";
import {
  useItinerarySchedule,
  type ResolvedPeriodSlot,
  type SlotKey,
} from "../../data/useItinerarySchedule";
import { StatusBadge } from "../ui/StatusBadge";
import {
  BridgeIllustration,
  BusIllustration,
  ClockTowerIllustration,
  PhoneBoxIllustration,
  PostalStamp,
  WavyPostmark,
} from "../vintage/VintageDecor";
import { BudgetTab } from "./BudgetTab";
import { PeriodDetailModal } from "./PeriodDetailModal";
import { PlacesAndNotesTab } from "./PlacesAndNotesTab";

type ActiveTab = "roteiro" | "lugares" | "orcamento";
type DayFilter = "all" | "madrid_toledo" | "londres" | "walking_tours";

interface TripOverviewProps {
  tours: TourRecord[];
  divergences: DataDivergence[];
  pendingAudioNarrations: PendingAudioNarration[];
  audioNarrationsSummary: {
    sourceDocument: string;
    totalDocumentNarrations: number;
    matchedCount: number;
    pendingCount: number;
  };
  onOpenTour: (tourId: string) => void;
}

function summarizePeriodHighlight(activities: ItineraryActivity[]): {
  statusCategory: ItineraryActivity["statusCategory"];
  statusLabel: string;
  costSummary: string | null;
} {
  const paidOrPending =
    activities.find((a) => a.statusCategory === "paid") ??
    activities.find((a) => a.statusCategory === "reserved") ??
    activities.find((a) => a.statusCategory === "pending") ??
    activities.find((a) => a.statusCategory === "optional") ??
    activities[0];

  const priced = activities.find(
    (a) => a.numericCost !== null && a.numericCost !== undefined && a.numericCost > 0,
  );

  return {
    statusCategory: paidOrPending.statusCategory,
    statusLabel: paidOrPending.statusLabel,
    costSummary: priced ? priced.costText : null,
  };
}

export function TripOverview({
  tours,
  divergences,
  pendingAudioNarrations,
  audioNarrationsSummary,
  onOpenTour,
}: TripOverviewProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("roteiro");
  const [dayFilter, setDayFilter] = useState<DayFilter>("all");
  const [selectedModal, setSelectedModal] = useState<{
    dayLabelInfo: { dateLong: string; weekday: string };
    period: ItineraryPeriod;
    movedFromLabel?: string | null;
  } | null>(null);

  const { resolvedDays, swapSlots, resetSchedule, isCustomized, movedCount } =
    useItinerarySchedule();

  // Drag & drop + click-to-move accessibility states
  const [draggedSlotKey, setDraggedSlotKey] = useState<SlotKey | null>(null);
  const [dragOverSlotKey, setDragOverSlotKey] = useState<SlotKey | null>(null);
  const [movingSlotKey, setMovingSlotKey] = useState<SlotKey | null>(null);

  const toursById = useMemo(() => {
    const map = new Map<string, TourRecord>();
    for (const t of tours) map.set(t.id, t);
    return map;
  }, [tours]);

  const filteredDays = useMemo(() => {
    return resolvedDays.filter((day) => {
      if (dayFilter === "all") return true;
      if (dayFilter === "madrid_toledo") return day.dayNumber <= 4;
      if (dayFilter === "londres") return day.dayNumber >= 4;
      if (dayFilter === "walking_tours") {
        return Boolean(
          day.periods.manha.period.walkingTourId ||
            day.periods.tarde.period.walkingTourId ||
            day.periods.noite.period.walkingTourId,
        );
      }
      return true;
    });
  }, [dayFilter, resolvedDays]);

  const movingSlotSummary = useMemo(() => {
    if (!movingSlotKey) return null;
    for (const day of resolvedDays) {
      const slots = [day.periods.manha, day.periods.tarde, day.periods.noite];
      const found = slots.find((s) => s.slotKey === movingSlotKey);
      if (found) {
        return `${day.dateShort}/01 · ${found.period.label} (${found.period.summaryTitle})`;
      }
    }
    return null;
  }, [movingSlotKey, resolvedDays]);

  return (
    <div className="min-h-screen bg-[#F5EEDC] text-[#122F36]">
      {/* Barra superior */}
      <header className="border-b border-[#183E47]/20 bg-[#FAF6EA]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#183E47] bg-[#183E47] font-editorial text-sm font-bold text-[#F5EEDC]">
              ML
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-[#183E47]">
                Caderno de Viagem · Madrid &amp; Londres
              </p>
              <p className="text-xs text-[#365B64]">Guia interativo · 07 a 24 de janeiro de 2027</p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-2" aria-label="Navegação principal">
            <button
              type="button"
              onClick={() => setActiveTab("roteiro")}
              className="min-h-[44px] rounded-lg border border-[#183E47] bg-[#183E47] px-3.5 py-2 text-xs font-semibold text-[#FAF6EA] transition hover:bg-[#122F36]"
            >
              Roteiro Geral (18 dias)
            </button>
            <button
              type="button"
              onClick={() => onOpenTour(tours[0]?.id ?? "london-01-east-end")}
              className="min-h-[44px] rounded-lg border border-[#B53D3E]/45 bg-[#FAF6EA] px-3.5 py-2 text-xs font-semibold text-[#B53D3E] transition hover:bg-[#B53D3E] hover:text-white"
            >
              Walking Tours ({tours.length}) →
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero editorial estilo caderno de viagem / selo postal */}
        <section
          className="stamp-border relative overflow-hidden rounded-2xl p-6 sm:p-8"
          aria-labelledby="trip-hero-title"
        >
          <WavyPostmark className="pointer-events-none absolute top-4 right-32 hidden h-8 w-28 text-[#183E47]/20 lg:block" />

          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
            <div className="max-w-2xl">
              <p className="font-subhead text-xs font-medium text-[#365B64]">
                {TRIP_HEADER.eyebrow}
              </p>
              <h1
                id="trip-hero-title"
                className="mt-2 font-editorial text-5xl tracking-[0.03em] text-[#B53D3E] sm:text-6xl"
              >
                {TRIP_HEADER.title}
              </h1>
              <p className="mt-3 text-base font-light text-[#183E47] sm:text-lg">
                {TRIP_HEADER.subtitle}
              </p>

              <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[#183E47]/15 pt-5 sm:grid-cols-3">
                <div>
                  <dt className="font-subhead text-[11px] font-semibold text-[#365B64]">
                    Destinos
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-[#122F36]">
                    {TRIP_HEADER.destinations}
                  </dd>
                </div>
                <div>
                  <dt className="font-subhead text-[11px] font-semibold text-[#365B64]">
                    Datas da viagem
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-[#122F36]">
                    {TRIP_HEADER.datesLabel}
                  </dd>
                </div>
                <div>
                  <dt className="font-subhead text-[11px] font-semibold text-[#365B64]">
                    Seu roteiro
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-[#122F36]">
                    {TRIP_HEADER.routeLabel}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-row flex-wrap items-center justify-between gap-4 lg:flex-col lg:items-end">
              <div className="flex items-center gap-3">
                <PostalStamp
                  topText="MADRID · LONDRES"
                  centerText={TRIP_HEADER.dateRangeBadge}
                  bottomText="JAN · 2027"
                />
                <div className="stamp-perforated rounded-lg px-4 py-3 text-right">
                  <p className="font-subhead text-[10px] font-semibold text-[#365B64]">
                    {TRIP_HEADER.monthYearBadge}
                  </p>
                  <p className="mt-0.5 font-editorial text-3xl text-[#183E47] tabular-nums">
                    {TRIP_HEADER.dateRangeBadge}
                  </p>
                  <p className="text-xs font-light text-[#365B64]">{TRIP_HEADER.soloBadge}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="rounded-md border border-[#5C7250]/40 bg-[#DCE4D0] px-3 py-1.5 text-xs font-semibold text-[#122F36]">
                  {TRIP_HEADER.statsBadge}
                </span>
              </div>
            </div>
          </div>

          {/* Pequenas ilustrações originais no rodapé do cartão hero, sem sobrepor texto */}
          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-dashed border-[#183E47]/20 pt-4">
            <p className="text-xs text-[#365B64]">
              Clique em qualquer período para ver detalhes e mapa OpenStreetMap, ou arraste os cards
              para reorganizar seus planos.
            </p>
            <div className="flex items-end gap-3 opacity-90" aria-hidden="true">
              <BusIllustration className="h-9 w-auto" />
              <PhoneBoxIllustration className="h-9 w-auto" />
              <ClockTowerIllustration className="h-10 w-auto" />
              <BridgeIllustration className="hidden h-9 w-auto sm:block" />
            </div>
          </div>
        </section>

        {/* Abas principais */}
        <div
          className="mt-6 flex flex-wrap items-center gap-2 border-b border-[#183E47]/20 pb-3"
          role="tablist"
          aria-label="Seções do guia de viagem"
        >
          {(
            [
              { id: "roteiro", label: "Roteiro" },
              { id: "lugares", label: "Lugares e notas" },
              { id: "orcamento", label: "Orçamento" },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={isSelected}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] rounded-lg border px-5 py-2.5 text-sm font-semibold transition ${
                  isSelected
                    ? "border-[#183E47] bg-[#183E47] text-[#FAF6EA] shadow-sm"
                    : "border-[#183E47]/20 bg-[#FAF6EA] text-[#183E47] hover:bg-[#EAE0C8]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Conteúdo da aba ativa */}
        <div className="mt-6">
          {activeTab === "roteiro" && (
            <div role="tabpanel" id="panel-roteiro" aria-labelledby="tab-roteiro">
              {/* Cabeçalho do dia a dia e filtros */}
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-editorial text-3xl tracking-[0.03em] text-[#183E47] sm:text-4xl">
                    Seu dia a dia
                  </h2>
                  <p className="mt-1 text-sm font-light text-[#365B64]">
                    Arraste e solte qualquer card de período em outro horário ou dia (ou use o botão{" "}
                    <strong className="font-semibold">Mover</strong> para acessibilidade e toque) para reorganizar planos.
                  </p>
                </div>

                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="Filtrar dias do roteiro"
                >
                  {(
                    [
                      { id: "all", label: "Todos (18 dias)" },
                      { id: "madrid_toledo", label: "Madrid & Toledo" },
                      { id: "londres", label: "Londres" },
                      { id: "walking_tours", label: "Com Walking Tour (10)" },
                    ] as const
                  ).map((btn) => {
                    const active = dayFilter === btn.id;
                    return (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setDayFilter(btn.id)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-[#B53D3E] bg-[#B53D3E] text-white"
                            : "border-[#183E47]/25 bg-[#FAF6EA] text-[#183E47] hover:bg-[#EAE0C8]"
                        }`}
                      >
                        {btn.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Barra de estado de reorganização (drag & drop / mover) */}
              {(isCustomized || movingSlotKey) && (
                <div
                  className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#B53D3E]/40 bg-[#F2C84B]/30 px-4 py-3 text-xs text-[#122F36]"
                  role="status"
                  aria-live="polite"
                >
                  <div>
                    {movingSlotKey ? (
                      <p>
                        <strong>Modo de troca ativo:</strong> selecione o card de destino para
                        trocar com <strong>{movingSlotSummary}</strong>.
                      </p>
                    ) : (
                      <p>
                        <strong>Roteiro reorganizado:</strong> {movedCount} períodos trocados de
                        lugar (salvo automaticamente neste navegador).
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {movingSlotKey && (
                      <button
                        type="button"
                        onClick={() => setMovingSlotKey(null)}
                        className="min-h-[40px] rounded-lg border border-[#183E47]/35 bg-[#FAF6EA] px-3 py-1.5 text-xs font-semibold text-[#183E47] hover:bg-[#EAE0C8]"
                      >
                        Cancelar troca
                      </button>
                    )}
                    {isCustomized && (
                      <button
                        type="button"
                        onClick={() => {
                          setMovingSlotKey(null);
                          resetSchedule();
                        }}
                        className="min-h-[40px] rounded-lg bg-[#183E47] px-3.5 py-1.5 text-xs font-semibold text-[#FAF6EA] hover:bg-[#122F36]"
                      >
                        Restaurar roteiro original
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Legenda AM / PM / NOITE */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#183E47]/15 bg-[#FAF6EA] px-4 py-2.5 text-xs text-[#365B64]">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="font-bold tracking-wider text-[#183E47] uppercase">
                    Janeiro · 2027
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded bg-[#F2C84B]/45 px-1.5 py-0.5 text-[10px] font-bold text-[#122F36]">
                      AM
                    </span>
                    <strong className="text-[#122F36]">Manhã</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded bg-[#DCE4D0] px-1.5 py-0.5 text-[10px] font-bold text-[#122F36]">
                      PM
                    </span>
                    <strong className="text-[#122F36]">Tarde</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="rounded bg-[#A8C7D0]/55 px-1.5 py-0.5 text-[10px] font-bold text-[#122F36]">
                      NOITE
                    </span>
                    <strong className="text-[#122F36]">Noite</strong>
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#183E47]">
                  ⠿ Arraste qualquer card para trocar de dia/período
                </span>
              </div>

              {/* Capítulos e dias */}
              <div className="mt-6 space-y-8">
                {CHAPTERS.map((chapter) => {
                  const chapterDays = filteredDays.filter((d) => d.chapterId === chapter.id);
                  if (chapterDays.length === 0) return null;

                  return (
                    <section key={chapter.id} aria-labelledby={`chapter-${chapter.id}`}>
                      <div className="mb-3 flex items-baseline justify-between border-b border-[#183E47]/25 pb-2">
                        <h3
                          id={`chapter-${chapter.id}`}
                          className="font-subhead text-base font-semibold text-[#183E47] sm:text-lg"
                        >
                          <span className="mr-2 font-bold text-[#B53D3E] tabular-nums">
                            {chapter.id}
                          </span>
                          {chapter.title}
                        </h3>
                        <span className="font-subhead text-xs font-medium text-[#365B64] tabular-nums">
                          {chapter.dateRange}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {chapterDays.map((day) => {
                          const slots: ResolvedPeriodSlot[] = [
                            day.periods.manha,
                            day.periods.tarde,
                            day.periods.noite,
                          ];

                          return (
                            <article
                              key={day.date}
                              className="grid grid-cols-1 gap-3 rounded-xl border border-[#183E47]/15 bg-[#FAF6EA]/60 p-3 lg:grid-cols-[110px_1fr_1fr_1fr]"
                              aria-label={`${day.dateLong} · ${day.city}`}
                            >
                              {/* Coluna do dia */}
                              <div className="flex flex-row items-center justify-between border-b border-[#183E47]/12 pb-2 lg:flex-col lg:items-start lg:justify-center lg:border-r lg:border-b-0 lg:pr-3 lg:pb-0">
                                <div>
                                  <p className="font-editorial text-4xl leading-none text-[#B53D3E] tabular-nums">
                                    {day.dateShort}
                                  </p>
                                  <p className="font-subhead mt-1 text-[10px] font-semibold text-[#365B64] tabular-nums">
                                    {day.dayLabel}
                                  </p>
                                </div>
                                <div className="text-right lg:mt-2 lg:text-left">
                                  <p className="text-xs font-semibold text-[#183E47]">{day.city}</p>
                                  <p className="text-[11px] text-[#365B64]">{day.weekday}</p>
                                </div>
                              </div>

                              {/* 3 Períodos draggable */}
                              {slots.map((slot) => {
                                const period = slot.period;
                                const highlight = summarizePeriodHighlight(period.activities);
                                const isOpen =
                                  period.activities.length === 1 &&
                                  period.activities[0].statusCategory === "open";
                                const linkedTour = period.walkingTourId
                                  ? toursById.get(period.walkingTourId)
                                  : undefined;

                                const isDragging = draggedSlotKey === slot.slotKey;
                                const isDragOver =
                                  dragOverSlotKey === slot.slotKey &&
                                  draggedSlotKey !== slot.slotKey;
                                const isMoveOrigin = movingSlotKey === slot.slotKey;
                                const isMoveTarget =
                                  Boolean(movingSlotKey) && movingSlotKey !== slot.slotKey;

                                const badgeBg =
                                  period.badge === "AM"
                                    ? "bg-[#F2C84B]/45 text-[#122F36]"
                                    : period.badge === "PM"
                                    ? "bg-[#DCE4D0] text-[#122F36]"
                                    : "bg-[#A8C7D0]/55 text-[#122F36]";

                                return (
                                  <div
                                    key={slot.slotKey}
                                    draggable
                                    onDragStart={(e) => {
                                      setDraggedSlotKey(slot.slotKey);
                                      e.dataTransfer.effectAllowed = "move";
                                      e.dataTransfer.setData("text/plain", slot.slotKey);
                                    }}
                                    onDragOver={(e) => {
                                      e.preventDefault();
                                      e.dataTransfer.dropEffect = "move";
                                      if (dragOverSlotKey !== slot.slotKey) {
                                        setDragOverSlotKey(slot.slotKey);
                                      }
                                    }}
                                    onDragLeave={() => {
                                      if (dragOverSlotKey === slot.slotKey) {
                                        setDragOverSlotKey(null);
                                      }
                                    }}
                                    onDrop={(e) => {
                                      e.preventDefault();
                                      const droppedKey =
                                        (e.dataTransfer.getData("text/plain") as SlotKey) ||
                                        draggedSlotKey;
                                      if (droppedKey && droppedKey !== slot.slotKey) {
                                        swapSlots(droppedKey, slot.slotKey);
                                      }
                                      setDraggedSlotKey(null);
                                      setDragOverSlotKey(null);
                                    }}
                                    onDragEnd={() => {
                                      setDraggedSlotKey(null);
                                      setDragOverSlotKey(null);
                                    }}
                                    className={`flex flex-col justify-between rounded-lg border transition select-none ${
                                      isDragging
                                        ? "scale-[0.98] border-dashed border-[#B53D3E] bg-[#F2C84B]/20 opacity-60"
                                        : isDragOver
                                        ? "border-2 border-dashed border-[#B53D3E] bg-[#F2C84B]/30 ring-2 ring-[#F2C84B]"
                                        : isMoveOrigin
                                        ? "border-2 border-[#B53D3E] bg-[#F2C84B]/25 ring-2 ring-[#B53D3E]/40"
                                        : isOpen
                                        ? "border-[#183E47]/15 bg-[#F5EEDC]/55"
                                        : "border-[#183E47]/22 bg-[#FAF6EA] shadow-[2px_3px_0_rgba(24,62,71,0.06)] hover:border-[#183E47]/55"
                                    }`}
                                  >
                                    {/* Barra superior do card: alça de arrastar + botão Mover */}
                                    <div className="flex items-center justify-between gap-2 border-b border-[#183E47]/10 px-3 py-1.5 text-[11px]">
                                      <span
                                        className="inline-flex cursor-grab items-center gap-1 font-medium text-[#365B64] active:cursor-grabbing"
                                        title="Arraste este card para outro período ou dia"
                                      >
                                        <span aria-hidden="true">⠿</span>
                                        <span
                                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${badgeBg}`}
                                        >
                                          {period.badge}
                                        </span>
                                      </span>

                                      <div className="flex items-center gap-1.5">
                                        {slot.movedFromLabel && (
                                          <span className="rounded bg-[#F2C84B]/45 px-1.5 py-0.5 text-[10px] font-semibold text-[#122F36]">
                                            de {slot.movedFromLabel}
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (movingSlotKey && movingSlotKey !== slot.slotKey) {
                                              swapSlots(movingSlotKey, slot.slotKey);
                                              setMovingSlotKey(null);
                                            } else if (movingSlotKey === slot.slotKey) {
                                              setMovingSlotKey(null);
                                            } else {
                                              setMovingSlotKey(slot.slotKey);
                                            }
                                          }}
                                          className={`min-h-[28px] rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
                                            isMoveTarget
                                              ? "border-[#B53D3E] bg-[#B53D3E] text-white"
                                              : isMoveOrigin
                                              ? "border-[#183E47] bg-[#183E47] text-[#FAF6EA]"
                                              : "border-[#183E47]/20 bg-[#F5EEDC] text-[#183E47] hover:bg-[#EAE0C8]"
                                          }`}
                                          aria-label={
                                            isMoveTarget
                                              ? `Trocar período selecionado com ${day.dateShort}/01 ${period.label}`
                                              : isMoveOrigin
                                              ? "Cancelar movimentação"
                                              : `Mover ou trocar ${day.dateShort}/01 ${period.label}`
                                          }
                                        >
                                          {isMoveTarget
                                            ? "Trocar aqui"
                                            : isMoveOrigin
                                            ? "Selecionado"
                                            : "Mover"}
                                        </button>
                                      </div>
                                    </div>

                                    {/* Área principal clicável para abrir detalhes */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (movingSlotKey && movingSlotKey !== slot.slotKey) {
                                          swapSlots(movingSlotKey, slot.slotKey);
                                          setMovingSlotKey(null);
                                          return;
                                        }
                                        setSelectedModal({
                                          dayLabelInfo: {
                                            dateLong: day.dateLong,
                                            weekday: day.weekday,
                                          },
                                          period,
                                          movedFromLabel: slot.movedFromLabel,
                                        });
                                      }}
                                      className="flex w-full flex-1 flex-col items-start p-3.5 text-left"
                                      aria-label={`${day.dateLong}, ${period.label}: ${period.summaryTitle}. Abrir detalhes`}
                                    >
                                      <div className="flex w-full items-center justify-between gap-2">
                                        <span className="text-[11px] font-medium text-[#365B64]">
                                          {period.timeLabel}
                                        </span>

                                        <span className="shrink-0 rounded border border-[#183E47]/20 bg-[#F5EEDC] px-1.5 py-0.5 text-[10px] font-semibold text-[#183E47] tabular-nums">
                                          {isOpen
                                            ? "Em aberto"
                                            : `${period.activities.length} ${
                                                period.activities.length === 1
                                                  ? "atividade"
                                                  : "atividades"
                                              }`}
                                        </span>
                                      </div>

                                      <h4 className="mt-1.5 text-sm font-bold text-[#122F36]">
                                        {period.summaryTitle}
                                      </h4>

                                      {!isOpen && (
                                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                          <StatusBadge
                                            category={highlight.statusCategory}
                                            label={highlight.statusLabel}
                                            compact
                                          />
                                          {highlight.costSummary && (
                                            <span className="text-[11px] font-semibold text-[#183E47] tabular-nums">
                                              {highlight.costSummary}
                                            </span>
                                          )}
                                        </div>
                                      )}

                                      {isDragOver && (
                                        <span className="mt-2 text-[11px] font-bold text-[#B53D3E]">
                                          Solte aqui para trocar os períodos
                                        </span>
                                      )}
                                    </button>

                                    {linkedTour && (
                                      <div className="border-t border-[#183E47]/12 bg-[#F5EEDC]/75 px-3 py-2">
                                        <button
                                          type="button"
                                          onClick={() => onOpenTour(linkedTour.id)}
                                          className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-md bg-[#B53D3E] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#8E2C2D]"
                                        >
                                          <span>
                                            Walking Tour {String(linkedTour.order).padStart(2, "0")}
                                          </span>
                                          <span aria-hidden="true">Abrir →</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "lugares" && (
            <div role="tabpanel" id="panel-lugares" aria-labelledby="tab-lugares">
              <PlacesAndNotesTab
                days={resolvedDays}
                tours={tours}
                divergences={divergences}
                pendingAudioNarrations={pendingAudioNarrations}
                audioNarrationsSummary={audioNarrationsSummary}
                onOpenPeriod={(dayInfo, period, movedFromLabel) =>
                  setSelectedModal({ dayLabelInfo: dayInfo, period, movedFromLabel })
                }
                onOpenTour={onOpenTour}
              />
            </div>
          )}

          {activeTab === "orcamento" && (
            <div role="tabpanel" id="panel-orcamento" aria-labelledby="tab-orcamento">
              <BudgetTab tours={tours} />
            </div>
          )}
        </div>

        {/* Rodapé com citação e aviso de Liverpool/Manchester */}
        <footer className="mt-10 space-y-4">
          <div className="rounded-xl border border-[#5C7250]/35 bg-[#DCE4D0]/75 p-5 sm:p-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.2fr_1fr] md:items-center">
              <div>
                <p className="font-editorial text-2xl tracking-[0.03em] text-[#183E47] sm:text-3xl">
                  {TRIP_HEADER.footerQuote}
                </p>
                <p className="mt-1 text-sm font-light text-[#365B64]">{TRIP_HEADER.footerSubquote}</p>
              </div>
              <div className="rounded-lg border border-[#183E47]/15 bg-[#FAF6EA]/80 p-3.5 text-xs text-[#122F36]">
                <p className="font-subhead font-semibold text-[#183E47]">Antes de sair</p>
                <p className="mt-1 font-light leading-relaxed">{TRIP_HEADER.suspensionNotice}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#183E47]/15 pt-4 text-xs text-[#365B64]">
            <span>Caderno de Viagem · Madri e Londres</span>
            <span className="tabular-nums">7–24 JANEIRO 2027 · 18 DIAS</span>
          </div>
        </footer>
      </main>

      {selectedModal && (
        <PeriodDetailModal
          dayLabelInfo={selectedModal.dayLabelInfo}
          period={selectedModal.period}
          movedFromLabel={selectedModal.movedFromLabel}
          linkedTour={
            selectedModal.period.walkingTourId
              ? toursById.get(selectedModal.period.walkingTourId)
              : undefined
          }
          onClose={() => setSelectedModal(null)}
          onOpenTour={(tourId) => {
            setSelectedModal(null);
            onOpenTour(tourId);
          }}
        />
      )}
    </div>
  );
}
