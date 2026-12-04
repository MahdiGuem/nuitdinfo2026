/**
 * Shatter effects that work on any element, including ones inside the CSS 3D world:
 * copies of the element are cut into pieces with clip-path and placed next to it
 * (same parent, same 3D context), then flung out and dropped with the Web Animations API.
 * The caller hides the original right after (React re-render).
 */

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Copy an element as a non-interactive debris piece. */
function debris(el: HTMLElement): HTMLElement {
  const c = el.cloneNode(true) as HTMLElement;
  c.removeAttribute("data-item");
  c.classList.add("debris");
  c.style.pointerEvents = "none";
  return c;
}

/** Irregular grid of polygons covering 0–100% × 0–100%. */
function pieces(cols: number, rows: number): string[] {
  const pt: [number, number][][] = [];
  for (let j = 0; j <= rows; j++) {
    pt.push([]);
    for (let i = 0; i <= cols; i++) {
      const edgeX = i === 0 || i === cols;
      const edgeY = j === 0 || j === rows;
      pt[j].push([(i / cols) * 100 + (edgeX ? 0 : rand(-12, 12)), (j / rows) * 100 + (edgeY ? 0 : rand(-12, 12))]);
    }
  }
  const polys: string[] = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const q = [pt[j][i], pt[j][i + 1], pt[j + 1][i + 1], pt[j + 1][i]];
      polys.push(`polygon(${q.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`).join(",")})`);
    }
  return polys;
}

/** Break a flat element (a framed picture, an upright exhibit) into flying shards. */
export function shatter(el: HTMLElement, { cols = 3, rows = 3, ms = 1100 } = {}) {
  const parent = el.parentElement;
  if (!parent) return;
  const base = el.style.transform || "";
  const { width, height } = { width: el.offsetWidth, height: el.offsetHeight };
  for (const clip of pieces(cols, rows)) {
    const c = debris(el);
    c.style.clipPath = clip;
    parent.appendChild(c);
    // Shards burst toward the viewer and sideways, then fall (local +y is down for walls and upright exhibits).
    const dx = rand(-0.6, 0.6) * width;
    const out = rand(40, 140);
    const fall = height + rand(120, 320);
    const spin = `rotateX(${rand(-200, 200)}deg) rotateY(${rand(-200, 200)}deg) rotateZ(${rand(-160, 160)}deg)`;
    c.animate(
      [
        { transform: `${base} translate3d(0,0,0)`, opacity: 1 },
        { transform: `${base} translate3d(${dx * 0.5}px, ${-rand(20, 70)}px, ${out}px) ${spin.replace(/-?\d+(\.\d+)?deg/g, (m) => `${parseFloat(m) * 0.35}deg`)}`, opacity: 1, offset: 0.3 },
        { transform: `${base} translate3d(${dx}px, ${fall}px, ${out * 1.4}px) ${spin}`, opacity: 0 },
      ],
      { duration: ms * rand(0.8, 1.15), easing: "cubic-bezier(0.25, 0.6, 0.5, 1)", fill: "forwards" },
    ).onfinish = () => c.remove();
  }
}

/** Crumble a table/pedestal: each face tips over and sinks into the floor (floor frame: Z up). */
export function crumble(box: HTMLElement, into: HTMLElement, ms = 900) {
  for (const face of Array.from(box.children) as HTMLElement[]) {
    const c = debris(face);
    into.appendChild(c);
    const base = c.style.transform || "";
    c.animate(
      [
        { transform: base, opacity: 1 },
        {
          transform: `translate3d(${rand(-80, 80)}px, ${rand(-80, 80)}px, ${-rand(10, 60)}px) ${base} rotateX(${rand(-70, 70)}deg) rotateY(${rand(-70, 70)}deg)`,
          opacity: 0,
        },
      ],
      { duration: ms * rand(0.8, 1.2), easing: "cubic-bezier(0.5, 0, 0.8, 0.6)", fill: "forwards" },
    ).onfinish = () => c.remove();
  }
}

/** Short shake of the whole view. */
export function shake(stage: HTMLElement, strength = 6) {
  stage.animate(
    [0, 1, 2, 3, 4].map((i) => ({ translate: i === 4 ? "0 0" : `${rand(-strength, strength)}px ${rand(-strength, strength)}px` })),
    { duration: 220, easing: "linear" },
  );
}
