import React from "react";

export function WavyPostmark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 34"
      fill="none"
      className={className}
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
    >
      <path d="M2 7c12-5 22 5 34 0s22 5 34 0 22 5 34 0 12 3 14 2" />
      <path d="M2 17c12-5 22 5 34 0s22 5 34 0 22 5 34 0 12 3 14 2" />
      <path d="M2 27c12-5 22 5 34 0s22 5 34 0 22 5 34 0 12 3 14 2" />
    </svg>
  );
}

export function BusIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 64"
      fill="none"
      className={className}
    >
      <rect x="10" y="10" width="70" height="40" rx="6" fill="#B53D3E" stroke="#183E47" strokeWidth="2" />
      <rect x="10" y="27" width="70" height="5" fill="#F2C84B" stroke="#183E47" strokeWidth="1.5" />
      <rect x="16" y="15" width="12" height="9" rx="1.5" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.5" />
      <rect x="32" y="15" width="12" height="9" rx="1.5" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.5" />
      <rect x="48" y="15" width="12" height="9" rx="1.5" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.5" />
      <rect x="64" y="15" width="10" height="9" rx="1.5" fill="#A8C7D0" stroke="#183E47" strokeWidth="1.5" />
      <rect x="16" y="35" width="14" height="9" rx="1.5" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.5" />
      <rect x="34" y="35" width="14" height="9" rx="1.5" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.5" />
      <rect x="52" y="35" width="12" height="9" rx="1.5" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.5" />
      <rect x="68" y="35" width="9" height="15" rx="1" fill="#183E47" />
      <circle cx="24" cy="52" r="6" fill="#183E47" />
      <circle cx="24" cy="52" r="2.2" fill="#F5EEDC" />
      <circle cx="62" cy="52" r="6" fill="#183E47" />
      <circle cx="62" cy="52" r="2.2" fill="#F5EEDC" />
    </svg>
  );
}

export function PhoneBoxIllustration({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 80" fill="none" className={className}>
      <path d="M12 18c0-6 5-10 12-10s12 4 12 10v52H12V18Z" fill="#B53D3E" stroke="#183E47" strokeWidth="2" />
      <rect x="9" y="68" width="30" height="5" rx="1.5" fill="#183E47" />
      <rect x="15" y="14" width="18" height="4" rx="1" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.2" />
      <rect x="16" y="23" width="16" height="34" rx="1" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.5" />
      <path d="M24 23v34M16 34h16M16 45h16" stroke="#183E47" strokeWidth="1.3" />
      <circle cx="24" cy="11" r="2" fill="#F2C84B" stroke="#183E47" strokeWidth="1.2" />
    </svg>
  );
}

export function ClockTowerIllustration({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 56 96" fill="none" className={className}>
      <path d="M28 6 20 22h16L28 6Z" fill="#183E47" />
      <rect x="18" y="22" width="20" height="6" fill="#B53D3E" stroke="#183E47" strokeWidth="1.5" />
      <rect x="16" y="28" width="24" height="22" fill="#F2C84B" stroke="#183E47" strokeWidth="1.8" />
      <circle cx="28" cy="39" r="7.5" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.8" />
      <path d="M28 39V34.5M28 39l3.5 2" stroke="#B53D3E" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="18" y="50" width="20" height="38" fill="#DCE4D0" stroke="#183E47" strokeWidth="1.8" />
      <path d="M23 55v26M28 55v26M33 55v26" stroke="#183E47" strokeWidth="1.3" />
      <rect x="14" y="88" width="28" height="4" rx="1" fill="#183E47" />
    </svg>
  );
}

export function BridgeIllustration({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 64" fill="none" className={className}>
      <path d="M6 48c10 4 20-4 30 0s20-4 30 0 20-4 30 0 12 2 18 0" stroke="#A8C7D0" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="28" y="16" width="12" height="30" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.8" />
      <rect x="80" y="16" width="12" height="30" fill="#F5EEDC" stroke="#183E47" strokeWidth="1.8" />
      <path d="M28 16 34 7l6 9M80 16l6-9 6 9" fill="#B53D3E" stroke="#183E47" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="40" y="21" width="40" height="5" fill="#A8C7D0" stroke="#183E47" strokeWidth="1.5" />
      <path d="M8 40h104" stroke="#183E47" strokeWidth="2.5" />
      <path d="M8 40c8-6 14-12 20-18M112 40c-8-6-14-12-20-18" stroke="#183E47" strokeWidth="1.6" />
    </svg>
  );
}

export function PostalStamp({
  topText = "MADRID · LONDRES",
  centerText = "07 — 24",
  bottomText = "JAN · 2027",
  className = "",
}: {
  topText?: string;
  centerText?: string;
  bottomText?: string;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-dashed border-[#183E47]/45 bg-[#F5EEDC]/70 p-2 text-center text-[#183E47] select-none ${className}`}
      style={{ transform: "rotate(-6deg)" }}
      aria-hidden="true"
    >
      <span className="font-subhead text-[9px] font-medium">{topText}</span>
      <span className="my-0.5 border-y border-[#183E47]/35 px-2 py-0.5 font-editorial text-base text-[#B53D3E]">
        {centerText}
      </span>
      <span className="font-subhead text-[9px] font-medium">{bottomText}</span>
    </div>
  );
}
