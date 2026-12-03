/**
 * Screen point → 2D coordinates on a CSS-3D-transformed element.
 *
 * Browsers' event.offsetX/offsetY are unreliable under `perspective`, so we
 * compose the element's full matrix (own transforms + ancestors' + stage
 * perspective) and intersect the pointer ray with the element's plane (z = 0).
 */
function elementToStage(el: HTMLElement): { m: DOMMatrix; stage: HTMLElement } | null {
  let m = new DOMMatrix();
  let e: HTMLElement | null = el;
  while (e && !e.classList.contains("stage")) {
    const cs = getComputedStyle(e);
    const [ox, oy, oz = 0] = cs.transformOrigin.split(" ").map(parseFloat);
    const t = cs.transform === "none" ? new DOMMatrix() : new DOMMatrix(cs.transform);
    const local = new DOMMatrix()
      .translate(e.offsetLeft, e.offsetTop)
      .translate(ox, oy, oz)
      .multiply(t)
      .translate(-ox, -oy, -oz);
    m = local.multiply(m);
    e = e.offsetParent as HTMLElement | null;
  }
  if (!e) return null;
  const cs = getComputedStyle(e);
  const p = parseFloat(cs.perspective);
  if (p > 0) {
    const [px, py] = cs.perspectiveOrigin.split(" ").map(parseFloat);
    const persp = new DOMMatrix();
    persp.m34 = -1 / p;
    m = new DOMMatrix().translate(px, py).multiply(persp).translate(-px, -py).multiply(m);
  }
  return { m, stage: e };
}

export function screenToElement(el: HTMLElement, clientX: number, clientY: number): { x: number; y: number } | null {
  const r = elementToStage(el);
  if (!r) return null;
  const { m, stage } = r;
  const rect = stage.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  // Homogeneous: X = m11 u + m21 v + m41, Y = m12 u + m22 v + m42, W = m14 u + m24 v + m44; x = X/W, y = Y/W.
  const a1 = m.m11 - x * m.m14;
  const b1 = m.m21 - x * m.m24;
  const c1 = x * m.m44 - m.m41;
  const a2 = m.m12 - y * m.m14;
  const b2 = m.m22 - y * m.m24;
  const c2 = y * m.m44 - m.m42;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-9) return null;
  return { x: (c1 * b2 - c2 * b1) / det, y: (a1 * c2 - a2 * c1) / det };
}
