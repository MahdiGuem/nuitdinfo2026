/**
 * A solid box standing on a floor surface, centered on (0,0), bottom at Z=0.
 * Floor-local frame: X → right, Y → toward the door, Z → up.
 */
import type { CSSProperties } from "react";

interface Props {
  w: number;
  d: number;
  h: number;
  top?: string;
  side?: string;
  className?: string;
}

export function Box({ w, d, h, top = "#8c5a3c", side = "#6d432a", className }: Props) {
  const face = (width: number, height: number, transform: string, bg: string): CSSProperties => ({
    width,
    height,
    marginLeft: -width / 2,
    marginTop: -height / 2,
    transform,
    background: bg,
  });
  const shade = (pct: number) => `color-mix(in srgb, ${side} ${100 - pct}%, black)`;
  return (
    <div className={`box3d ${className ?? ""}`}>
      <div className="box3d__face" style={face(w, d, `translateZ(${h}px)`, top)} />
      <div className="box3d__face" style={face(w, h, `translateY(${d / 2}px) translateZ(${h / 2}px) rotateX(-90deg)`, side)} />
      <div
        className="box3d__face"
        style={face(w, h, `translateY(${-d / 2}px) translateZ(${h / 2}px) rotateX(-90deg) rotateY(180deg)`, shade(30))}
      />
      <div
        className="box3d__face"
        style={face(d, h, `translateX(${w / 2}px) translateZ(${h / 2}px) rotateZ(-90deg) rotateX(-90deg)`, shade(18))}
      />
      <div
        className="box3d__face"
        style={face(d, h, `translateX(${-w / 2}px) translateZ(${h / 2}px) rotateZ(90deg) rotateX(-90deg)`, shade(18))}
      />
    </div>
  );
}
