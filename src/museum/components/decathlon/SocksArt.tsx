"use client";
import { SOCKS } from "@/decathlon/products";
import { useDecathlonStore } from "@/store/decathlonStore";

/** Outline of public/objects/socks.svg (152×238), drawn inline so the colour menu can repaint it. */
const SOCK = "M60 57L77.5 0L152 23.5L100 112L94 161L109 198L145 210V231.5L109 238L60 231.5L38 180.5L0 138V112L27.5 93L60 57Z";

/** The lot of three pairs, in the colour picked in the hologram panel. */
export function SocksArt({ className, title }: { className?: string; title?: string }) {
  const model = useDecathlonStore((s) => SOCKS.models[s.sockModel] ?? SOCKS.models[0]);
  const hex = model.color.hex;
  const light = parseInt(hex.slice(1), 16) > 0xb0b0b0;
  return (
    <svg className={className} viewBox="-4 -4 308 246" role="img" aria-label={title ?? `${SOCKS.name}, ${model.color.label}`}>
      <defs>
        <linearGradient id="sock-sheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 74, 148].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i === 1 ? -2 : 0})`}>
          <path className="socks-art__sock" d={SOCK} fill={hex} stroke={light ? "#b8bdc9" : "#4a4c55"} strokeWidth="3" strokeLinejoin="round" />
          {/* Reinforced heel and toe (the "bouclette" zones) */}
          <path d="M38 180.5L60 231.5L109 238L94 161Z" fill={light ? "#000" : "#fff"} opacity="0.08" />
          <path d="M60 57L77.5 0L152 23.5L141 42L72 22Z" fill="#3643ba" opacity={i === 2 ? 0.9 : 0.75} />
          <path d={SOCK} fill="url(#sock-sheen)" />
          {i < 2 && <path d={SOCK} fill="#000" opacity="0.1" />}
        </g>
      ))}
    </svg>
  );
}

/** The gravel bike; during the reveal the guide appears on it as a glowing white rider. */
export function BikeArt({ alt }: { alt: string }) {
  const riding = useDecathlonStore((s) => s.riding);
  return (
    <>
      <img className="artwork__img" src="/objects/bicycle.svg" alt={alt} draggable={false} />
      <span className={`bike-rider ${riding ? "is-riding" : ""}`} aria-hidden>
        <img className="artwork__img" src="/objects/bicycle_rider.svg" alt="" draggable={false} />
      </span>
    </>
  );
}
