import React, { useMemo } from "react";
import { ITINERARY_DAYS, type ItineraryActivity } from "../../data/tripItinerary";
import type { TourRecord } from "../../data/types";
import { StatusBadge } from "../ui/StatusBadge";

interface BudgetRow {
  id: string;
  dateShort: string;
  title: string;
  statusLabel: string;
  statusCategory: ItineraryActivity["statusCategory"];
  amount: number;
  note: string;
}

function formatEur(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

function formatGbp(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "GBP",
  }).format(value);
}

export function BudgetTab({ tours }: { tours: TourRecord[] }) {
  const summary = useMemo(() => {
    const eurPaid: BudgetRow[] = [];
    const eurReserved: BudgetRow[] = [];
    const eurPending: BudgetRow[] = [];

    const gbpPaid: BudgetRow[] = [];
    const gbpReservedZero: BudgetRow[] = [];
    const gbpPending: BudgetRow[] = [];

    for (const day of ITINERARY_DAYS) {
      const periods = [day.periods.manha, day.periods.tarde, day.periods.noite];
      for (const period of periods) {
        for (const act of period.activities) {
          if (act.numericCost === null || act.numericCost === undefined) continue;

          if (act.currency === "EUR") {
            if (act.costKind === "paid") {
              eurPaid.push({
                id: act.id,
                dateShort: day.dateShort,
                title: act.name,
                statusLabel: act.statusLabel,
                statusCategory: act.statusCategory,
                amount: act.numericCost,
                note: act.note,
              });
            } else if (act.costKind === "reserved_pay_onsite") {
              eurReserved.push({
                id: act.id,
                dateShort: day.dateShort,
                title: act.name,
                statusLabel: act.statusLabel,
                statusCategory: act.statusCategory,
                amount: act.numericCost,
                note: act.note,
              });
            } else if (act.costKind === "estimate_pending" && act.numericCost > 0) {
              eurPending.push({
                id: act.id,
                dateShort: day.dateShort,
                title: act.name,
                statusLabel: act.statusLabel,
                statusCategory: act.statusCategory,
                amount: act.numericCost,
                note: act.note,
              });
            }
          }

          if (act.currency === "GBP") {
            if (act.costKind === "paid") {
              gbpPaid.push({
                id: act.id,
                dateShort: day.dateShort,
                title: act.name,
                statusLabel: act.statusLabel,
                statusCategory: act.statusCategory,
                amount: act.numericCost,
                note: act.note,
              });
            } else if (act.id === "10-n-1") {
              gbpReservedZero.push({
                id: act.id,
                dateShort: day.dateShort,
                title: act.name,
                statusLabel: act.statusLabel,
                statusCategory: act.statusCategory,
                amount: act.numericCost,
                note: act.note,
              });
            } else if (act.costKind === "estimate_pending" && act.numericCost > 0) {
              gbpPending.push({
                id: act.id,
                dateShort: day.dateShort,
                title: act.name,
                statusLabel: act.statusLabel,
                statusCategory: act.statusCategory,
                amount: act.numericCost,
                note: act.note,
              });
            }
          }
        }
      }
    }

    const eurPaidTotal = eurPaid.reduce((acc, item) => acc + item.amount, 0);
    const eurReservedTotal = eurReserved.reduce((acc, item) => acc + item.amount, 0);
    const eurFoodBudget = 192;
    const eurPendingTotal = eurPending.reduce((acc, item) => acc + item.amount, 0);
    const eurOverallTotal = eurPaidTotal + eurReservedTotal + eurFoodBudget + eurPendingTotal;

    const gbpPendingTotal = gbpPending.reduce((acc, item) => acc + item.amount, 0);

    // Also compute GBP paid stops across /content tours to prove none is paid
    const paidTourStopsCount = tours
      .flatMap((t) => t.stops)
      .filter((s) => s.cost.paid).length;

    return {
      eurPaid,
      eurReserved,
      eurPending,
      eurPaidTotal,
      eurReservedTotal,
      eurFoodBudget,
      eurPendingTotal,
      eurOverallTotal,
      gbpPaid,
      gbpReservedZero,
      gbpPending,
      gbpPendingTotal,
      paidTourStopsCount,
    };
  }, [tours]);

  return (
    <div className="space-y-8">
      {/* Resumo comparativo por moeda */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Resumo do orçamento">
        <div className="stamp-border rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="font-subhead text-xs font-medium text-[#365B64]">
              Madri &amp; Toledo · 07–10 jan
            </span>
            <span className="rounded bg-[#DCE4D0] px-2.5 py-0.5 text-xs font-bold text-[#122F36]">
              EUR (€)
            </span>
          </div>
          <p className="mt-2 font-editorial text-4xl text-[#B53D3E] tabular-nums">
            {formatEur(summary.eurOverallTotal)}
          </p>
          <p className="mt-1 text-xs text-[#365B64]">
            Soma dos valores informados em euros (já pagos + pagar no local + alimentação +
            estimativas). Exclui passagem aérea.
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#183E47]/15 pt-4 text-xs">
            <div className="rounded-lg bg-[#F5EEDC] p-2.5">
              <dt className="text-[#365B64]">Já pagos (não ressomar)</dt>
              <dd className="mt-0.5 font-bold text-[#122F36] tabular-nums">
                {formatEur(summary.eurPaidTotal)}
              </dd>
            </div>
            <div className="rounded-lg bg-[#F5EEDC] p-2.5">
              <dt className="text-[#365B64]">Pagar no local (hostal)</dt>
              <dd className="mt-0.5 font-bold text-[#122F36] tabular-nums">
                {formatEur(summary.eurReservedTotal)}
              </dd>
            </div>
            <div className="rounded-lg bg-[#F5EEDC] p-2.5">
              <dt className="text-[#365B64]">Alimentação orçada</dt>
              <dd className="mt-0.5 font-bold text-[#122F36] tabular-nums">
                {formatEur(summary.eurFoodBudget)}
              </dd>
            </div>
            <div className="rounded-lg bg-[#F5EEDC] p-2.5">
              <dt className="text-[#365B64]">Estimativas pendentes</dt>
              <dd className="mt-0.5 font-bold text-[#122F36] tabular-nums">
                {formatEur(summary.eurPendingTotal)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="stamp-border rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="font-subhead text-xs font-medium text-[#365B64]">
              Londres · 10–24 jan
            </span>
            <span className="rounded bg-[#A8C7D0]/50 px-2.5 py-0.5 text-xs font-bold text-[#122F36]">
              GBP (£)
            </span>
          </div>
          <p className="mt-2 font-editorial text-4xl text-[#183E47] tabular-nums">
            {formatGbp(summary.gbpPendingTotal)}
          </p>
          <p className="mt-1 text-xs text-[#365B64]">
            Estimativas pendentes de passeios/estádios no roteiro geral. Nenhum passeio de Londres
            consta como pago antecipadamente ({summary.paidTourStopsCount} pagos nos tours).
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#183E47]/15 pt-4 text-xs">
            <div className="rounded-lg bg-[#F5EEDC] p-2.5">
              <dt className="text-[#365B64]">Já pagos antecipadamente</dt>
              <dd className="mt-0.5 font-bold text-[#122F36] tabular-nums">{formatGbp(0)}</dd>
            </div>
            <div className="rounded-lg bg-[#F5EEDC] p-2.5">
              <dt className="text-[#365B64]">Chapter Living Islington</dt>
              <dd className="mt-0.5 font-bold text-[#122F36] tabular-nums">
                £0 (bolsa · a verificar)
              </dd>
            </div>
            <div className="rounded-lg bg-[#F5EEDC] p-2.5">
              <dt className="text-[#365B64]">Se Observatory fechado</dt>
              <dd className="mt-0.5 font-bold text-[#122F36] tabular-nums">
                {formatGbp(summary.gbpPendingTotal - 24)}
              </dd>
            </div>
            <div className="rounded-lg bg-[#F5EEDC] p-2.5">
              <dt className="text-[#365B64]">Lift 109 (/content)</dt>
              <dd className="mt-0.5 font-bold text-[#122F36] tabular-nums">
                £16–£24 (vs £23 roteiro)
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Detalhamento EUR */}
      <section className="notebook-card p-5 sm:p-6" aria-labelledby="eur-detail-heading">
        <h2 id="eur-detail-heading" className="font-editorial text-3xl tracking-[0.03em] text-[#B53D3E]">
          Detalhamento em Euro (€) — Madri e Toledo
        </h2>

        <div className="mt-4 space-y-6">
          <div>
            <h3 className="font-subhead text-xs font-semibold text-[#365B64]">
              Já pagos antecipadamente — não somar novamente ({formatEur(summary.eurPaidTotal)})
            </h3>
            <div className="mt-2 divide-y divide-[#183E47]/12 rounded-lg border border-[#183E47]/15 bg-[#F5EEDC]/60">
              {summary.eurPaid.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#365B64] tabular-nums">
                        {row.dateShort}/01
                      </span>
                      <strong className="text-[#122F36]">{row.title}</strong>
                      <StatusBadge category={row.statusCategory} label={row.statusLabel} compact />
                    </div>
                    <p className="mt-1 text-xs text-[#365B64]">{row.note}</p>
                  </div>
                  <span className="font-bold text-[#122F36] tabular-nums">
                    {formatEur(row.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-subhead text-xs font-semibold text-[#365B64]">
              Reservado para pagar no local ({formatEur(summary.eurReservedTotal)})
            </h3>
            <div className="mt-2 divide-y divide-[#183E47]/12 rounded-lg border border-[#183E47]/15 bg-[#F5EEDC]/60">
              {summary.eurReserved.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#365B64] tabular-nums">
                        {row.dateShort}/01
                      </span>
                      <strong className="text-[#122F36]">{row.title}</strong>
                      <StatusBadge category={row.statusCategory} label={row.statusLabel} compact />
                    </div>
                    <p className="mt-1 text-xs text-[#365B64]">{row.note}</p>
                  </div>
                  <span className="font-bold text-[#122F36] tabular-nums">
                    {formatEur(row.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-subhead text-xs font-semibold text-[#365B64]">
              Orçamento global de alimentação &amp; estimativas pendentes (
              {formatEur(summary.eurFoodBudget + summary.eurPendingTotal)})
            </h3>
            <div className="mt-2 divide-y divide-[#183E47]/12 rounded-lg border border-[#183E47]/15 bg-[#F5EEDC]/60">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div>
                  <strong className="text-[#122F36]">
                    Orçamento global de alimentação em Madrid
                  </strong>
                  <p className="mt-1 text-xs text-[#365B64]">
                    Cobre café da manhã do dia 07, Mercado de San Miguel, almoço dia 09, Gran Vía e
                    almoço do dia 10.
                  </p>
                </div>
                <span className="font-bold text-[#122F36] tabular-nums">
                  {formatEur(summary.eurFoodBudget)}
                </span>
              </div>
              {summary.eurPending.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#365B64] tabular-nums">
                        {row.dateShort}/01
                      </span>
                      <strong className="text-[#122F36]">{row.title}</strong>
                      <StatusBadge category={row.statusCategory} label={row.statusLabel} compact />
                    </div>
                    <p className="mt-1 text-xs text-[#365B64]">{row.note}</p>
                  </div>
                  <span className="font-bold text-[#122F36] tabular-nums">
                    {formatEur(row.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Detalhamento GBP */}
      <section className="notebook-card p-5 sm:p-6" aria-labelledby="gbp-detail-heading">
        <h2 id="gbp-detail-heading" className="font-editorial text-3xl tracking-[0.03em] text-[#183E47]">
          Detalhamento em Libra Esterlina (£) — Londres
        </h2>
        <p className="mt-1 text-xs font-light text-[#365B64]">
          Nenhum walking tour ou ingresso de Londres consta como pago ou reservado. Todos os
          valores abaixo são referências estimadas sujeitas a verificação.
        </p>

        <div className="mt-4 space-y-6">
          <div>
            <h3 className="font-subhead text-xs font-semibold text-[#365B64]">
              Hospedagem informada na planilha
            </h3>
            <div className="mt-2 divide-y divide-[#183E47]/12 rounded-lg border border-[#183E47]/15 bg-[#F5EEDC]/60">
              {summary.gbpReservedZero.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#365B64] tabular-nums">
                        10–24/01
                      </span>
                      <strong className="text-[#122F36]">{row.title}</strong>
                      <StatusBadge category={row.statusCategory} label={row.statusLabel} compact />
                    </div>
                    <p className="mt-1 text-xs text-[#365B64]">{row.note}</p>
                  </div>
                  <span className="font-bold text-[#122F36] tabular-nums">
                    £0 na planilha
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-subhead text-xs font-semibold text-[#365B64]">
              Estimativas pendentes de ingressos ({formatGbp(summary.gbpPendingTotal)})
            </h3>
            <div className="mt-2 divide-y divide-[#183E47]/12 rounded-lg border border-[#183E47]/15 bg-[#F5EEDC]/60">
              {summary.gbpPending.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#365B64] tabular-nums">
                        {row.dateShort}/01
                      </span>
                      <strong className="text-[#122F36]">{row.title}</strong>
                      <StatusBadge category={row.statusCategory} label={row.statusLabel} compact />
                    </div>
                    <p className="mt-1 text-xs text-[#365B64]">{row.note}</p>
                  </div>
                  <span className="font-bold text-[#122F36] tabular-nums">
                    {formatGbp(row.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[#183E47]/20 bg-[#DCE4D0]/65 p-4 text-xs leading-relaxed text-[#122F36]">
            <strong>Itens fora ou não especificados nesta planilha:</strong> passagem aérea Madrid
            → Londres (10/01), deslocamento ao aeroporto de Londres em 24/01 (custo e aeroporto não
            informados), alimentação diária e transporte urbano em Londres, gorjeta opcional em tours
            guiados (13/01) e viagem suspensa para Liverpool/Manchester.
          </div>
        </div>
      </section>
    </div>
  );
}
