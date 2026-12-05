import React, { useEffect } from "react";
import { CITY_META, type ItineraryPeriod } from "../../data/tripItinerary";
import type { TourRecord } from "../../data/types";
import { OpenStreetMapCityView } from "../maps/OpenStreetMapView";
import { StatusBadge } from "../ui/StatusBadge";

interface PeriodDetailModalProps {
  dayLabelInfo: {
    dateLong: string;
    weekday: string;
  };
  period: ItineraryPeriod;
  movedFromLabel?: string | null;
  linkedTour?: TourRecord;
  onClose: () => void;
  onOpenTour: (tourId: string) => void;
}

export function PeriodDetailModal({
  dayLabelInfo,
  period,
  movedFromLabel,
  linkedTour,
  onClose,
  onOpenTour,
}: PeriodDetailModalProps) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const cityMeta = CITY_META[period.cityId];
  const isOpenPeriod =
    period.activities.length === 1 && period.activities[0].statusCategory === "open";
  const osmUrl = `https://www.openstreetmap.org/?mlat=${cityMeta.lat}&mlon=${cityMeta.lng}#map=13/${cityMeta.lat}/${cityMeta.lng}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#122F36]/55 p-3 sm:p-6 md:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="period-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="stamp-border my-4 w-full max-w-4xl rounded-xl bg-[#FAF6EA] p-5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#183E47]/15 pb-4">
          <div>
            <p className="font-subhead text-xs font-medium text-[#365B64]">
              Detalhes do roteiro · {dayLabelInfo.weekday}
            </p>
            <h2
              id="period-modal-title"
              className="mt-1 font-editorial text-3xl tracking-[0.03em] text-[#B53D3E] sm:text-4xl"
            >
              {dayLabelInfo.dateLong} · {period.label}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#365B64]">
              <span>
                {period.city} ·{" "}
                {isOpenPeriod
                  ? "período em aberto"
                  : `${period.activities.length} ${
                      period.activities.length === 1 ? "atividade" : "atividades"
                    }`}
              </span>
              {movedFromLabel && (
                <span className="rounded border border-[#B53D3E]/35 bg-[#F2C84B]/35 px-2 py-0.5 text-xs font-semibold text-[#122F36]">
                  Reorganizado (origem: {movedFromLabel})
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#183E47]/30 bg-[#F5EEDC] px-4 py-2 text-sm font-medium text-[#183E47] transition hover:bg-[#EAE0C8]"
          >
            <span>Fechar</span>
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.45fr_1fr]">
          <div className="space-y-4">
            {period.activities.map((activity, idx) => (
              <section
                key={activity.id}
                className="notebook-card p-4 sm:p-5"
                aria-label={activity.name}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#183E47]/25 bg-[#DCE4D0] text-xs font-bold text-[#122F36] tabular-nums">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h3 className="text-lg font-semibold text-[#122F36]">{activity.name}</h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <StatusBadge
                          category={activity.statusCategory}
                          label={activity.statusLabel}
                          compact
                        />
                        <span className="text-xs font-medium text-[#365B64] tabular-nums">
                          {activity.costText}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-sm font-light leading-relaxed text-[#122F36]">
                  {activity.description}
                </p>

                {activity.note && (
                  <div className="mt-3 rounded-lg border border-[#183E47]/15 bg-[#F5EEDC] px-3.5 py-2.5 text-xs font-light leading-relaxed text-[#183E47]">
                    {activity.note}
                  </div>
                )}
              </section>
            ))}

            {linkedTour && (
              <section className="rounded-xl border-2 border-[#B53D3E]/45 bg-[#F5EEDC] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-subhead text-xs font-semibold text-[#B53D3E]">
                    Walking Tour {String(linkedTour.order).padStart(2, "0")} · Londres a pé
                  </span>
                  <span className="text-xs font-medium text-[#183E47] tabular-nums">
                    {linkedTour.stops.length} paradas ·{" "}
                    {linkedTour.distance_km === "Percurso interno"
                      ? linkedTour.distance_km
                      : `${linkedTour.distance_km} km`}{" "}
                    · {linkedTour.duration_minutes} min
                  </span>
                </div>
                <h3 className="mt-1.5 font-editorial text-2xl tracking-[0.03em] text-[#183E47]">
                  {linkedTour.title}
                </h3>
                <p className="mt-1 text-sm text-[#365B64]">
                  {linkedTour.start} → {linkedTour.destination}
                </p>
                {linkedTour.id === "london-05-greenwich" && (
                  <p className="mt-2 rounded border border-[#B53D3E]/35 bg-[#F2C84B]/30 px-3 py-2 text-xs text-[#122F36]">
                    Aviso do percurso: o Royal Observatory pode estar fechado para restauração em
                    janeiro de 2027. Veja os detalhes no caderno do tour.
                  </p>
                )}
                {linkedTour.id === "london-01-east-end" && (
                  <p className="mt-2 rounded border border-[#B53D3E]/35 bg-[#F2C84B]/30 px-3 py-2 text-xs text-[#122F36]">
                    Aviso do dia (segunda-feira): a Whitechapel Gallery fecha às segundas-feiras
                    (observação externa).
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => onOpenTour(linkedTour.id)}
                  className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#B53D3E] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#8E2C2D] sm:w-auto"
                >
                  <span>Abrir página do Walking Tour</span>
                  <span aria-hidden="true">→</span>
                </button>
              </section>
            )}
          </div>

          <aside className="space-y-4">
            <div className="notebook-card p-4">
              <p className="font-subhead text-[11px] font-medium text-[#365B64]">
                Localização
              </p>
              <h3 className="mt-1 font-editorial text-2xl tracking-[0.03em] text-[#183E47]">
                {cityMeta.name}
              </h3>

              <div className="mt-3">
                <OpenStreetMapCityView
                  cityName={cityMeta.name}
                  lat={cityMeta.lat}
                  lng={cityMeta.lng}
                />
              </div>

              <p className="mt-3 text-xs font-light leading-relaxed text-[#365B64]">
                Visualização interativa via OpenStreetMap. Use os botões abaixo para abrir no mapa
                externo.
              </p>

              <div className="mt-3 flex flex-col gap-2">
                <a
                  href={cityMeta.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#183E47] px-4 py-2.5 text-sm font-medium text-[#FAF6EA] transition hover:bg-[#122F36]"
                >
                  <span>{cityMeta.buttonLabel}</span>
                  <span aria-hidden="true">↗</span>
                </a>
                <a
                  href={osmUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#183E47]/30 bg-[#F5EEDC] px-3 py-2 text-xs font-medium text-[#183E47] transition hover:bg-[#EAE0C8]"
                >
                  <span>Abrir região no OpenStreetMap</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </div>

            <div className="rounded-xl border border-[#5C7250]/35 bg-[#DCE4D0]/75 p-4">
              <h4 className="font-subhead text-xs font-semibold text-[#122F36]">Antes de sair</h4>
              <p className="mt-1.5 text-xs font-light leading-relaxed text-[#122F36]">
                {period.beforeLeavingNote}
              </p>
            </div>

            <p className="px-1 text-xs text-[#365B64]">{period.sourceLabel}</p>
          </aside>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#183E47]/15 pt-4">
          <p className="text-xs text-[#365B64]">
            Consulte os detalhes e confirme horários e ingressos antes de sair.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#183E47] px-5 py-2.5 text-sm font-medium text-[#FAF6EA] transition hover:bg-[#122F36]"
          >
            Voltar ao roteiro
          </button>
        </div>
      </div>
    </div>
  );
}
