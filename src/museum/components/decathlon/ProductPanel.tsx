"use client";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { closeProduct, endCinematic, presentProduct, showBike } from "@/decathlon/cinematic";
import { useViewStore } from "@/store/viewStore";
import {
  BIKE,
  BIKE_SIZES,
  SAMPLE_REVIEWS,
  SOCKS,
  bikeAccessories,
  bikeSizeFor,
  euro,
  feature,
  leadTimeLabel,
  localBenefits,
  sockSizeFor,
  sortReviews,
  spokenSummary,
  type Benefit,
  type ProductData,
} from "@/decathlon/products";
import { useDecathlonStore, type BikeTab, type Level, type Product } from "@/store/decathlonStore";
import { useSettingsStore } from "@/store/settingsStore";

const D = useDecathlonStore.getState;

/* ───────── AI adaptation (server route), with the local rules as fallback ───────── */

const aiCache = new Map<string, unknown>();

function useAi<T>(key: string, body: object, enabled = true): { data: T | null; source: "ai" | "local" | "loading" } {
  const [state, setState] = useState<{ key: string; data: T | null; done: boolean }>({ key, data: (aiCache.get(key) as T) ?? null, done: aiCache.has(key) });
  useEffect(() => {
    if (!enabled || aiCache.has(key)) return;
    let live = true;
    fetch("/api/decathlon", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((j) => {
        const data = j?.ok ? (j as T) : null;
        aiCache.set(key, data);
        if (live) setState({ key, data, done: true });
      });
    return () => {
      live = false;
    };
    // body is derived from key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);
  const cached = aiCache.has(key) ? (aiCache.get(key) as T | null) : null;
  const data = state.key === key ? state.data ?? cached : cached;
  return { data, source: data ? "ai" : aiCache.has(key) || !enabled ? "local" : "loading" };
}

function useBenefits(product: Product, data: ProductData, level: Level) {
  const ai = useAi<{ benefits: Benefit[] }>(`benefits:${product}:${level}`, { task: "benefits", product, level });
  return { list: ai.data?.benefits ?? localBenefits(data, level), source: ai.source };
}

/* ───────── shell ───────── */

export function ProductPanel() {
  const panel = useDecathlonStore((s) => s.panel);
  const calm = useSettingsStore((s) => s.calm);
  const phase = useDecathlonStore((s) => s.phase);
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (panel) heading.current?.focus({ preventScroll: true });
    return () => window.speechSynthesis?.cancel();
  }, [panel]);

  if (!panel) return null;
  const data = panel === "socks" ? SOCKS : BIKE;
  const cinematic = phase !== "off";

  return (
    <section
      className={`holo-panel holo-panel--${panel} ${calm ? "is-calm" : ""}`}
      role="dialog"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          if (cinematic) endCinematic();
          else closeProduct();
        }
      }}
    >
      <header className="holo-panel__head">
        <span className="holo-panel__brand">DECATHLON · 2036</span>
        <h2 id={titleId} ref={heading} tabIndex={-1}>
          {panel === "socks" ? "RS 100 sports socks" : "GRVL AF gravel bike"}
        </h2>
        <p className="holo-panel__rating" aria-label={`Rated ${data.rating.notation} out of 5 by ${data.rating.count} customers`}>
          <Stars value={data.rating.notation} /> {data.rating.notation.toFixed(2)} · {data.rating.count.toLocaleString("en-GB")} reviews
        </p>
        <ListenButton product={panel} />
        <button className="holo-panel__close" onClick={() => (cinematic ? endCinematic() : closeProduct())} aria-label="Close product">
          ×
        </button>
      </header>

      <div className="holo-panel__body">{panel === "socks" ? <SocksBody /> : <BikeBody />}</div>

      <footer className="holo-panel__foot">
        {panel === "socks" ? (
          <button className="holo-btn holo-btn--primary" onClick={() => void showBike()}>
            Next: the gravel bike →
          </button>
        ) : (
          <button className="holo-btn" onClick={presentSocks}>
            ← The socks
          </button>
        )}
        {cinematic && (
          <button className="holo-btn" onClick={endCinematic}>
            Turn the lights on
          </button>
        )}
        <a className="holo-btn holo-btn--link" href={data.url} target="_blank" rel="noreferrer">
          decathlon.fr ↗
        </a>
      </footer>
    </section>
  );
}

function presentSocks() {
  D().set({ panel: null });
  useViewStore.getState().unfocus();
  setTimeout(() => presentProduct("socks"), 350);
}

/* ───────── read aloud (the other reading options live in Settings) ───────── */

function ListenButton({ product }: { product: Product }) {
  const level = useSettingsStore((s) => s.readerLevel);
  const calm = useSettingsStore((s) => s.calm);
  const [speaking, setSpeaking] = useState(false);
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const speak = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (speaking) return setSpeaking(false);
    const u = new SpeechSynthesisUtterance(spokenSummary(product, level));
    u.lang = "en-GB";
    u.rate = calm ? 0.9 : 1;
    u.onend = u.onerror = () => setSpeaking(false);
    synth.speak(u);
    setSpeaking(true);
  };
  return (
    <button className={`holo-panel__listen ${speaking ? "is-on" : ""}`} onClick={speak} aria-pressed={speaking} aria-label={speaking ? "Stop reading" : "Read a summary aloud"} title="Read aloud">
      <svg viewBox="0 0 24 24" aria-hidden>
        {speaking ? <path d="M7 7h10v10H7z" /> : <path d="M4 9h4l5-4v14l-5-4H4zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />}
      </svg>
    </button>
  );
}

/* ───────── socks: one simple column ───────── */

function SocksBody() {
  const level = useSettingsStore((s) => s.readerLevel);
  const sockModel = useDecathlonStore((s) => s.sockModel);
  const sockSize = useDecathlonStore((s) => s.sockSize);
  const model = SOCKS.models[sockModel] ?? SOCKS.models[0];
  const [shoe, setShoe] = useState("");
  const suggested = sockSizeFor(Number(shoe));
  const sku = model.skus.find((s) => s.size === (sockSize ?? suggested)) ?? model.skus[0];
  const lot = sku.qty ?? 3;
  const benefits = useBenefits("socks", SOCKS, level);
  const bouclette = feature(SOCKS, "La bouclette");

  return (
    <>
      <Block title="Colour">
        <RadioCards
          label="Colour"
          value={sockModel}
          onChange={(i) => D().set({ sockModel: i })}
          options={SOCKS.models.map((m, i) => ({
            value: i,
            label: m.color.label,
            hint: m.skus.some((s) => s.available) ? undefined : "sold out",
            art: <img src={m.images[0]} alt="" loading="lazy" referrerPolicy="no-referrer" />,
            swatch: m.color.hex,
          }))}
        />
      </Block>

      <Block title="Size & price">
        <label className="field field--inline">
          <span>Your shoe size (EU)</span>
          <input inputMode="numeric" value={shoe} onChange={(e) => setShoe(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))} placeholder="41" />
          {suggested && (
            <span className="advice" role="status">
              → <strong>{suggested}</strong>
            </span>
          )}
        </label>
        <RadioCards
          label="Size"
          compact
          value={sku.size}
          onChange={(size) => D().set({ sockSize: size })}
          options={model.skus.map((s) => ({
            value: s.size,
            label: s.size,
            hint: s.available ? `${s.stores} store${s.stores === 1 ? "" : "s"}` : "out of stock",
            recommended: s.size === suggested,
          }))}
        />
        <p className="price">
          <strong>{euro(sku.price)}</strong> <span>for {lot} pairs · {euro(sku.price / lot)} a pair</span>
          {sku.initialPrice && sku.initialPrice > sku.price && <s aria-label={`was ${euro(sku.initialPrice)}`}>{euro(sku.initialPrice)}</s>}
        </p>
      </Block>

      <Block title={level === "beginner" ? "Why they're good" : "Benefits"} badge={benefits.source}>
        <ul className="benefits">
          {benefits.list.map((b) => (
            <li key={b.label}>
              <strong>{b.label}</strong> {b.text}
            </li>
          ))}
        </ul>
      </Block>

      <details className="more">
        <summary>Built to last · care · footprint</summary>
        <p>{level === "beginner" ? "Thicker terry loops under the heel, toes and sole: more cushioning, and they wear through much later." : bouclette?.text}</p>
        {level === "expert" && <p className="muted">{SOCKS.labTests}</p>}
        <SecondLife data={SOCKS} />
      </details>
    </>
  );
}

/* ───────── bike: tabs ───────── */

const TABS: { id: BikeTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "fit", label: "Size" },
  { id: "components", label: "Parts" },
  { id: "care", label: "Care" },
  { id: "gear", label: "Gear" },
  { id: "reviews", label: "Reviews" },
];

function BikeBody() {
  const tab = useDecathlonStore((s) => s.tab);
  const ids = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent, i: number) => {
    const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : (i + n + TABS.length) % TABS.length;
    if (!n && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    D().set({ tab: TABS[to].id });
    refs.current[to]?.focus();
  };

  return (
    <>
      <div className="tabs" role="tablist" aria-label="Bike details">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`${ids}-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`${ids}-panel`}
            tabIndex={tab === t.id ? 0 : -1}
            className={tab === t.id ? "is-on" : ""}
            onClick={() => D().set({ tab: t.id })}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${ids}-panel`} aria-labelledby={`${ids}-tab-${tab}`} className="tabpanel" tabIndex={0}>
        {tab === "overview" && <BikeOverview />}
        {tab === "fit" && <BikeFit />}
        {tab === "components" && <BikeComponents />}
        {tab === "care" && <BikeCare />}
        {tab === "gear" && <BikeGear />}
        {tab === "reviews" && <BikeReviews />}
      </div>
    </>
  );
}

const BIKE_MODEL = BIKE.models[0];
const BIKE_SKU = BIKE_MODEL.skus[0];

function BikeOverview() {
  const level = useSettingsStore((s) => s.readerLevel);
  const benefits = useBenefits("bike", BIKE, level);
  return (
    <>
      <p className="price">
        <strong>{euro(BIKE_SKU.price)}</strong>
        {BIKE_SKU.initialPrice && <s aria-label={`was ${euro(BIKE_SKU.initialPrice)}`}>{euro(BIKE_SKU.initialPrice)}</s>}
        <span>
          {BIKE_MODEL.color.label} · {BIKE_MODEL.composition}
        </span>
      </p>
      <Gallery images={BIKE_MODEL.images} label="Bike photos" />
      <p className="lead">{level === "beginner" ? "A comfortable, forgiving bike to leave the tarmac: roads, gravel paths and first weekend trips with bags." : BIKE.catchline}</p>
      <Block title={level === "beginner" ? "What it means for you" : "Key specs"} badge={benefits.source}>
        <ul className="benefits">
          {benefits.list.map((b) => (
            <li key={b.label}>
              <strong>{b.label}</strong> {b.text}
            </li>
          ))}
        </ul>
      </Block>
    </>
  );
}

/** Per-size parts, read from the catalogue's component texts. */
const SIZE_PARTS: Record<string, { bar: number; stem: number; crank: number; kg?: number }> = {
  XS: { bar: 400, stem: 60, crank: 165, kg: 10.5 },
  S: { bar: 420, stem: 70, crank: 165, kg: 10.7 },
  M: { bar: 440, stem: 80, crank: 172.5, kg: 10.88 },
  L: { bar: 440, stem: 90, crank: 172.5, kg: 10.95 },
  XL: { bar: 460, stem: 100, crank: 175, kg: 10.98 },
};

function BikeFit() {
  const level = useSettingsStore((s) => s.readerLevel);
  const bikeSize = useDecathlonStore((s) => s.bikeSize);
  const [height, setHeight] = useState("");
  const [inseam, setInseam] = useState("");
  const fit = bikeSizeFor(Number(height), Number(inseam) || undefined);
  const chosen = bikeSize ?? fit?.size ?? null;
  const sku = BIKE_MODEL.skus.find((s) => s.size === chosen);

  useEffect(() => {
    if (fit) D().set({ bikeSize: fit.size });
  }, [fit?.size]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="field-row">
        <label className="field">
          <span>Your height (cm)</span>
          <input inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="e.g. 176" />
        </label>
        <label className="field">
          <span>Inseam (cm, optional)</span>
          <input inputMode="numeric" value={inseam} onChange={(e) => setInseam(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="e.g. 82" />
        </label>
      </div>
      {fit ? (
        <p className="advice" role="status">
          Take <strong>{fit.size}</strong>
          {fit.alt && <> (or try {fit.alt})</>}. {fit.why}
        </p>
      ) : (
        <p className="muted">Inseam: stand barefoot against a wall, book between the legs, measure floor → top of the book.</p>
      )}
      <table className="size-table">
        <caption className="sr-only">Frame sizes by rider height</caption>
        <thead>
          <tr>
            <th scope="col">Size</th>
            <th scope="col">Height</th>
            {level === "expert" && (
              <>
                <th scope="col">Bar</th>
                <th scope="col">Stem</th>
                <th scope="col">Crank</th>
              </>
            )}
            <th scope="col">In store</th>
          </tr>
        </thead>
        <tbody>
          {BIKE_SIZES.map((s) => {
            const p = SIZE_PARTS[s.size];
            const k = BIKE_MODEL.skus.find((x) => x.size === s.size);
            return (
              <tr key={s.size} className={s.size === chosen ? "is-on" : ""} onClick={() => D().set({ bikeSize: s.size })}>
                <th scope="row">{s.size}</th>
                <td>{s.size === "XXL" ? "200+ cm" : `${s.from}–${s.to} cm`}</td>
                {level === "expert" && (
                  <>
                    <td>{p ? `${p.bar} mm` : "—"}</td>
                    <td>{p ? `${p.stem} mm` : "—"}</td>
                    <td>{p ? `${p.crank} mm` : "—"}</td>
                  </>
                )}
                <td>{k ? (k.stores ? `${k.stores}` : "online") : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {sku && (
        <p className="muted">
          {chosen}: {sku.stores ? `available in ${sku.stores} store${sku.stores === 1 ? "" : "s"} to try it on` : "online only"} ·{" "}
          {leadTimeLabel(BIKE_MODEL.leadTime)}
        </p>
      )}
    </>
  );
}

const PLAIN_PARTS = [
  { t: "Frame", d: "Aluminium, light and stiff, fits tyres up to 50 mm. About 1.9 kg in M." },
  { t: "Fork", d: "Carbon: absorbs small vibrations. Three mounts on each side for bags or bottles." },
  { t: "Gears", d: "SRAM Apex, 12 speeds, one front ring: a single shifter, very easy climbing gear (40×44)." },
  { t: "Brakes", d: "Hydraulic discs: powerful with light finger pressure, work in rain and mud." },
  { t: "Wheels & tyres", d: "Hutchinson Touareg 45 mm on aluminium wheels, inflate 2.5–3.5 bar. Can go tubeless later." },
  { t: "Comfort", d: "Comfort saddle and a slim 27.2 mm seatpost that flexes a little to filter bumps." },
];

function BikeComponents() {
  const level = useSettingsStore((s) => s.readerLevel);
  if (level === "beginner") {
    return (
      <dl className="parts">
        {PLAIN_PARTS.map((p) => (
          <div key={p.t}>
            <dt>{p.t}</dt>
            <dd>{p.d}</dd>
          </div>
        ))}
      </dl>
    );
  }
  const skip = ["CONSEILS", "PROTECTION", "CHOISIR", "POIDS"];
  return (
    <div className="accordion">
      <p className="muted">Catalogue text (FR), as published by Decathlon.</p>
      {BIKE.features
        .filter((f) => !skip.some((s) => f.title.startsWith(s)))
        .map((f, i) => (
          <details key={f.title} open={i === 0}>
            <summary>{f.title}</summary>
            <p className="pre">{f.text}</p>
          </details>
        ))}
    </div>
  );
}

function BikeCare() {
  const level = useSettingsStore((s) => s.readerLevel);
  const inBox = feature(BIKE, "LES PETITES CHOSES");
  const care = feature(BIKE, "CONSEILS D'ENTRETIEN");
  return (
    <>
      <Block title="Workshop near you">
        <ul className="stock">
          {BIKE_MODEL.skus.map((s) => (
            <li key={s.size} className={s.stores ? "" : "is-out"}>
              <strong>{s.size}</strong> {s.stores ? `${s.stores} store${s.stores === 1 ? "" : "s"}` : "online"}
            </li>
          ))}
        </ul>
        <p className="muted">{leadTimeLabel(BIKE_MODEL.leadTime)} · assembly, pedals and first brake check in the store workshop.</p>
      </Block>
      <Block title="Guarantee">
        <ul className="guarantee-bars" aria-label="Guarantee per part">
          <li style={{ "--g": 1 } as CSSProperties}>
            <span>Frame</span>
            <b>for life</b>
          </li>
          <li style={{ "--g": 0.5 } as CSSProperties}>
            <span>Carbon fork</span>
            <b>5 years</b>
          </li>
          <li style={{ "--g": 0.2 } as CSSProperties}>
            <span>Paint & parts</span>
            <b>2 years</b>
          </li>
        </ul>
      </Block>
      <Block title="Second life">
        <ul className="benefits">
          <li>
            <strong>Repair, don't replace</strong> Standard parts (SRAM Apex, 27.2 mm seatpost, centerlock discs, 12 mm thru-axles): any workshop can source them.
          </li>
          <li>
            <strong>Spare parts</strong>{" "}
            <a href={BIKE_MODEL.sparePartsUrl ?? BIKE.url} target="_blank" rel="noreferrer">
              Parts made for this model ↗
            </a>
          </li>
          <li>
            <strong>Manual</strong>{" "}
            <a href={BIKE.notice} target="_blank" rel="noreferrer">
              User guide (PDF) ↗
            </a>
          </li>
          <li>
            <strong>Limit</strong> {level === "beginner" ? "You plus your luggage: 110 kg maximum." : BIKE.usageRestriction}
          </li>
        </ul>
      </Block>
      <Block title="Care">
        <p>{level === "beginner" ? "Wash it gently (no pressure washer), dry it, oil the chain. Check tyre pressure and brakes before each ride." : care?.text}</p>
        {level === "expert" && <p className="muted">{BIKE.storage}</p>}
      </Block>
      {inBox && (
        <details>
          <summary>In the box</summary>
          <p className="pre">{inBox.text}</p>
        </details>
      )}
    </>
  );
}

function BikeGear() {
  const level = useSettingsStore((s) => s.readerLevel);
  return (
    <ul className="accessories">
      {bikeAccessories(level).map((a) => (
        <li key={a.name}>
          <strong>{a.name}</strong>
          {a.ref && <span className="ref">ref {a.ref}</span>}
          {a.here && (
            <button className="chip" onClick={presentSocks}>
              See them
            </button>
          )}
          <p>{a.why}</p>
        </li>
      ))}
    </ul>
  );
}

function BikeReviews() {
  const level = useSettingsStore((s) => s.readerLevel);
  const [mode, setMode] = useState<"you" | "helpful">("you");
  const ai = useAi<{ order: string[]; reason: string }>(`reviews:${level}`, { task: "reviews", product: "bike", level }, mode === "you");
  const list =
    mode === "helpful" ? [...SAMPLE_REVIEWS].sort((a, b) => b.helpful - a.helpful) : sortReviews(SAMPLE_REVIEWS, level, ai.data?.order);
  return (
    <>
      <p className="lead">
        <Stars value={BIKE.rating.notation} /> {BIKE.rating.notation} / 5 from {BIKE.rating.count} customers.
      </p>
      <div className="seg" role="radiogroup" aria-label="Sort reviews">
        <button role="radio" aria-checked={mode === "you"} className={mode === "you" ? "is-on" : ""} onClick={() => setMode("you")}>
          Best for a {level}
        </button>
        <button role="radio" aria-checked={mode === "helpful"} className={mode === "helpful" ? "is-on" : ""} onClick={() => setMode("helpful")}>
          Most helpful
        </button>
      </div>
      {mode === "you" && (
        <p className="muted">
          <SourceBadge source={ai.source} /> {ai.data?.reason ?? `Riders like you first, then reviews mentioning what a ${level} looks for.`}
        </p>
      )}
      <ol className="reviews">
        {list.map((r) => (
          <li key={r.id}>
            <p className="reviews__head">
              <Stars value={r.stars} /> <strong>{r.title}</strong> <span className="tag">{r.rider}</span>
            </p>
            <p>{r.text}</p>
            <p className="muted">{r.helpful} found this helpful</p>
          </li>
        ))}
      </ol>
      <p className="muted small">Illustrative reviews for this demo: the catalogue export only includes the average rating.</p>
    </>
  );
}

/* ───────── shared bits ───────── */

function SecondLife({ data }: { data: ProductData }) {
  const co2 = data.co2;
  return (
    <details className="second-life">
      <summary>Second life & footprint</summary>
      <ul className="benefits">
        <li>
          <strong>Care</strong> {data.care.join(" ")}
        </li>
        <li>
          <strong>Guarantee</strong> {data.guarantee.split("\n")[0]} year{data.guarantee.startsWith("1") ? "" : "s"}
        </li>
      </ul>
      {co2 && (
        <div className="co2" aria-label={`Climate impact ${co2.total} kilograms CO2 equivalent`}>
          <p>
            <strong>{co2.total.toFixed(2)} kg CO₂e</strong> per lot, mostly from washing it over its life:
          </p>
          {(["use", "transport", "endOfLife"] as const).map((k) => (
            <div key={k} className="co2__row">
              <span>{k === "endOfLife" ? "end of life" : k}</span>
              <i style={{ width: `${Math.max(2, (co2[k] / co2.total) * 100)}%` }} />
              <b>{co2[k].toFixed(2)}</b>
            </div>
          ))}
          <p className="muted small">Wash at 30 °C, full loads: the biggest saving you can make.</p>
        </div>
      )}
    </details>
  );
}

function Block({ title, badge, children }: { title: string; badge?: "ai" | "local" | "loading"; children: ReactNode }) {
  const id = useId();
  return (
    <section className="block" aria-labelledby={id}>
      <h3 id={id}>
        {title} {badge && <SourceBadge source={badge} />}
      </h3>
      {children}
    </section>
  );
}

function SourceBadge({ source }: { source: "ai" | "local" | "loading" }) {
  const text = source === "ai" ? "AI-adapted" : source === "loading" ? "adapting…" : "adapted";
  return (
    <span className={`badge badge--${source}`} title={source === "ai" ? "Rewritten by the AI from the catalogue data" : "Rewritten by local rules"}>
      {text}
    </span>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="stars" aria-hidden style={{ "--v": value } as CSSProperties}>
      ★★★★★
    </span>
  );
}

function Gallery({ images, label }: { images: string[]; label: string }) {
  const [big, setBig] = useState<string | null>(null);
  if (!images.length) return null;
  return (
    <>
      <ul className="gallery" aria-label={label}>
        {images.map((src, i) => (
          <li key={src}>
            <button onClick={() => setBig(src)} aria-label={`Open photo ${i + 1}`}>
              <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" />
            </button>
          </li>
        ))}
      </ul>
      {big && (
        <button className="gallery__big" onClick={() => setBig(null)} aria-label="Close photo">
          <img src={big} alt="" referrerPolicy="no-referrer" />
        </button>
      )}
    </>
  );
}

interface RadioOption<T> {
  value: T;
  label: string;
  hint?: string;
  art?: ReactNode;
  swatch?: string;
  recommended?: boolean;
}

/** Radio group with arrow-key navigation (one tab stop). */
function RadioCards<T extends string | number>({
  label,
  value,
  options,
  onChange,
  compact,
}: {
  label: string;
  value: T;
  options: RadioOption<T>[];
  onChange: (v: T) => void;
  compact?: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = Math.max(0, options.findIndex((o) => o.value === value));
  const onKey = (e: KeyboardEvent) => {
    const n = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!n) return;
    e.preventDefault();
    const to = (at + n + options.length) % options.length;
    onChange(options[to].value);
    refs.current[to]?.focus();
  };
  return (
    <div className={`radio-cards ${compact ? "radio-cards--compact" : ""}`} role="radiogroup" aria-label={label} onKeyDown={onKey}>
      {options.map((o, i) => (
        <button
          key={String(o.value)}
          ref={(el) => {
            refs.current[i] = el;
          }}
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className={`radio-card ${o.value === value ? "is-on" : ""} ${o.recommended ? "is-recommended" : ""}`}
          onClick={() => onChange(o.value)}
        >
          {o.art && <span className="radio-card__art">{o.art}</span>}
          <span className="radio-card__label">
            {o.swatch && <i className="swatch" style={{ background: o.swatch }} />}
            {o.label}
          </span>
          {o.hint && <span className="radio-card__hint">{o.hint}</span>}
          {o.recommended && <span className="radio-card__tip">your size</span>}
        </button>
      ))}
    </div>
  );
}
