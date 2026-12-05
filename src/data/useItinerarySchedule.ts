import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ITINERARY_DAYS,
  type ItineraryDay,
  type ItineraryPeriod,
  type PeriodKind,
} from "./tripItinerary";

const SCHEDULE_STORAGE_KEY = "ml_2027_itinerary_schedule_v1";

export type SlotKey = `${string}:${PeriodKind}`;

export interface ResolvedPeriodSlot {
  slotKey: SlotKey;
  sourceKey: SlotKey;
  period: ItineraryPeriod;
  movedFromLabel: string | null;
}

export interface ResolvedItineraryDay extends Omit<ItineraryDay, "periods"> {
  periods: {
    manha: ResolvedPeriodSlot;
    tarde: ResolvedPeriodSlot;
    noite: ResolvedPeriodSlot;
  };
}

function buildPeriodLookup() {
  const map = new Map<
    SlotKey,
    { day: ItineraryDay; period: ItineraryPeriod; shortOrigin: string }
  >();
  for (const day of ITINERARY_DAYS) {
    const kinds: PeriodKind[] = ["manha", "tarde", "noite"];
    for (const kind of kinds) {
      const period = day.periods[kind];
      const key: SlotKey = `${day.date}:${kind}`;
      map.set(key, {
        day,
        period,
        shortOrigin: `${day.dateShort}/01 · ${period.label}`,
      });
    }
  }
  return map;
}

const PERIOD_LOOKUP = buildPeriodLookup();

function loadStoredSchedule(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SCHEDULE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const valid: Record<string, string> = {};
    for (const [target, source] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        typeof source === "string" &&
        PERIOD_LOOKUP.has(target as SlotKey) &&
        PERIOD_LOOKUP.has(source as SlotKey)
      ) {
        valid[target] = source;
      }
    }
    return valid;
  } catch {
    return {};
  }
}

export function useItinerarySchedule() {
  const [slotOverrides, setSlotOverrides] = useState<Record<string, string>>(() =>
    loadStoredSchedule(),
  );

  useEffect(() => {
    try {
      if (Object.keys(slotOverrides).length === 0) {
        window.localStorage.removeItem(SCHEDULE_STORAGE_KEY);
      } else {
        window.localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(slotOverrides));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [slotOverrides]);

  const swapSlots = useCallback((sourceSlotKey: SlotKey, targetSlotKey: SlotKey) => {
    if (sourceSlotKey === targetSlotKey) return;
    setSlotOverrides((prev) => {
      const next = { ...prev };
      const currentAtSource = (next[sourceSlotKey] as SlotKey | undefined) ?? sourceSlotKey;
      const currentAtTarget = (next[targetSlotKey] as SlotKey | undefined) ?? targetSlotKey;

      if (currentAtTarget === sourceSlotKey) {
        delete next[sourceSlotKey];
      } else {
        next[sourceSlotKey] = currentAtTarget;
      }

      if (currentAtSource === targetSlotKey) {
        delete next[targetSlotKey];
      } else {
        next[targetSlotKey] = currentAtSource;
      }

      return next;
    });
  }, []);

  const resetSchedule = useCallback(() => {
    setSlotOverrides({});
  }, []);

  const resolvedDays: ResolvedItineraryDay[] = useMemo(() => {
    const resolveSlot = (slotKey: SlotKey, slotKind: PeriodKind): ResolvedPeriodSlot => {
      const sourceKey = (slotOverrides[slotKey] as SlotKey | undefined) ?? slotKey;
      const originEntry = PERIOD_LOOKUP.get(sourceKey) ?? PERIOD_LOOKUP.get(slotKey)!;
      const badgeMap: Record<PeriodKind, "AM" | "PM" | "NOITE"> = {
        manha: "AM",
        tarde: "PM",
        noite: "NOITE",
      };
      const labelMap: Record<PeriodKind, "Manhã" | "Tarde" | "Noite"> = {
        manha: "Manhã",
        tarde: "Tarde",
        noite: "Noite",
      };

      return {
        slotKey,
        sourceKey,
        period: {
          ...originEntry.period,
          kind: slotKind,
          label: labelMap[slotKind],
          badge: badgeMap[slotKind],
        },
        movedFromLabel: sourceKey !== slotKey ? originEntry.shortOrigin : null,
      };
    };

    return ITINERARY_DAYS.map((day) => ({
      date: day.date,
      dayNumber: day.dayNumber,
      dayLabel: day.dayLabel,
      dateShort: day.dateShort,
      dateLong: day.dateLong,
      weekday: day.weekday,
      chapterId: day.chapterId,
      city: day.city,
      periods: {
        manha: resolveSlot(`${day.date}:manha`, "manha"),
        tarde: resolveSlot(`${day.date}:tarde`, "tarde"),
        noite: resolveSlot(`${day.date}:noite`, "noite"),
      },
    }));
  }, [slotOverrides]);

  const isCustomized = Object.keys(slotOverrides).length > 0;
  const movedCount = useMemo(
    () => Object.entries(slotOverrides).filter(([k, v]) => k !== v).length,
    [slotOverrides],
  );

  return {
    resolvedDays,
    swapSlots,
    resetSchedule,
    isCustomized,
    movedCount,
  };
}
