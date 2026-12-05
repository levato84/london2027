import React from "react";
import type { ActivityStatusCategory } from "../../data/tripItinerary";

export function StatusBadge({
  category,
  label,
  compact = false,
}: {
  category: ActivityStatusCategory;
  label: string;
  compact?: boolean;
}) {
  const styles: Record<
    ActivityStatusCategory,
    { bg: string; border: string; text: string; icon: React.ReactNode }
  > = {
    paid: {
      bg: "bg-[#DCE4D0]",
      border: "border-[#5C7250]/50",
      text: "text-[#122F36]",
      icon: (
        <path
          d="M4.5 10.5 8 14l7.5-7.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ),
    },
    confirmed: {
      bg: "bg-[#DCE4D0]/85",
      border: "border-[#183E47]/30",
      text: "text-[#122F36]",
      icon: (
        <path
          d="M4.5 10.5 8 14l7.5-7.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ),
    },
    reserved: {
      bg: "bg-[#A8C7D0]/45",
      border: "border-[#183E47]/35",
      text: "text-[#122F36]",
      icon: (
        <>
          <rect x="4" y="5" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.7" />
          <path d="M4 9h12" stroke="currentColor" strokeWidth="1.7" />
        </>
      ),
    },
    planned: {
      bg: "bg-[#F5EEDC]",
      border: "border-[#183E47]/30",
      text: "text-[#183E47]",
      icon: (
        <>
          <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="1.7" />
          <path d="M10 6.5V10l2.5 1.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </>
      ),
    },
    pending: {
      bg: "bg-[#F2C84B]/40",
      border: "border-[#B53D3E]/45",
      text: "text-[#122F36]",
      icon: (
        <>
          <path d="M10 4.5v6" stroke="#8E2C2D" strokeWidth="2" strokeLinecap="round" />
          <circle cx="10" cy="14" r="1.1" fill="#8E2C2D" />
        </>
      ),
    },
    optional: {
      bg: "bg-[#A8C7D0]/25",
      border: "border-dashed border-[#183E47]/40",
      text: "text-[#183E47]",
      icon: (
        <path
          d="M10 4.5v11M4.5 10h11"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      ),
    },
    open: {
      bg: "bg-[#EAE0C8]/75",
      border: "border-[#183E47]/20",
      text: "text-[#365B64]",
      icon: (
        <circle cx="10" cy="10" r="5" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2.5 2.5" />
      ),
    },
  };

  const theme = styles[category] ?? styles.planned;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-medium ${theme.bg} ${theme.border} ${theme.text} ${
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5 shrink-0">
        {theme.icon}
      </svg>
      <span>{label}</span>
    </span>
  );
}
