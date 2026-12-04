/**
 * Decathlon products of the secret room: the catalogue data (src/data/decathlon/*.json, copied from the
 * Decathlon product API) plus the pure helpers the panels need: size guides, plain-language benefits,
 * accessory suggestions and review sorting. No React here.
 */
import bikeJson from "@/data/decathlon/bike.json";
import socksJson from "@/data/decathlon/socks.json";
import type { ReaderLevel as Level } from "@/store/settingsStore";

export interface Sku {
  size: string;
  price: number;
  initialPrice: number | null;
  qty: number | null;
  available: boolean;
  stores: number;
  weightKg: number | null;
}
export interface Model {
  id: string;
  label: string;
  color: { label: string; hex: string };
  composition: string | null;
  images: string[];
  sparePartsUrl: string | null;
  url: string;
  leadTime: string | null;
  skus: Sku[];
}
export interface ProductData {
  name: string;
  brand: string;
  catchline: string;
  designedFor: string;
  benefits: { label: string; value: string }[];
  features: { title: string; text: string }[];
  guarantee: string;
  labTests: string;
  care: string[];
  storage?: string;
  usageRestriction?: string;
  notice?: string;
  co2: Record<string, number> | null;
  rating: { notation: number; count: number };
  url: string;
  models: Model[];
}

export const SOCKS = socksJson as unknown as ProductData;
export const BIKE = bikeJson as unknown as ProductData;

export const feature = (p: ProductData, startsWith: string) => p.features.find((f) => f.title.startsWith(startsWith));

/* ───────── smart size guides ───────── */

/** EU shoe size → sock size of the lot. */
export function sockSizeFor(shoe: number): string | null {
  if (!Number.isFinite(shoe) || shoe < 30 || shoe > 50) return null;
  if (shoe <= 38) return "35/38";
  if (shoe <= 42) return "39/42";
  return "43/46";
}

/** Height ranges from the catalogue ("CHOISIR LA TAILLE DE MON VELO"). XXL continues past 200 cm. */
export const BIKE_SIZES: { size: string; from: number; to: number }[] = [
  { size: "XS", from: 154, to: 165 },
  { size: "S", from: 165, to: 173 },
  { size: "M", from: 173, to: 180 },
  { size: "L", from: 180, to: 188 },
  { size: "XL", from: 188, to: 200 },
  { size: "XXL", from: 200, to: 210 },
];

export interface BikeFit {
  size: string;
  /** Second size worth trying when the visitor sits between two. */
  alt?: string;
  why: string;
}

/**
 * Height (+ optional inseam) → frame size. Between two sizes the catalogue advises the smaller one
 * (more comfortable and easier to handle on gravel); long legs for the height tip toward the bigger one.
 */
export function bikeSizeFor(height: number, inseam?: number): BikeFit | null {
  if (!Number.isFinite(height) || height < 140 || height > 215) return null;
  if (height < BIKE_SIZES[0].from) return { size: "XS", why: "Below the XS range: try XS in store before buying." };
  let i = BIKE_SIZES.findIndex((s) => height >= s.from && height < s.to);
  if (i === -1) i = BIKE_SIZES.length - 1;
  const here = BIKE_SIZES[i];
  const next = BIKE_SIZES[i + 1];
  const prev = BIKE_SIZES[i - 1];
  const ratio = inseam && inseam > 50 ? inseam / height : undefined;
  if (next && here.to - height <= 2) {
    if (ratio && ratio > 0.47) return { size: next.size, alt: here.size, why: `Between ${here.size} and ${next.size}, with long legs: ${next.size} gives a fuller leg extension.` };
    return { size: here.size, alt: next.size, why: `Between ${here.size} and ${next.size}: Decathlon advises the smaller one, more comfortable and easier to handle on gravel.` };
  }
  if (prev && height - here.from <= 2) {
    if (ratio && ratio < 0.44) return { size: prev.size, alt: here.size, why: `Between ${prev.size} and ${here.size}, with shorter legs: ${prev.size} keeps the saddle at a comfortable height.` };
    return { size: here.size, alt: prev.size, why: `Right at the edge of ${here.size}: try ${prev.size} too if you prefer a more upright, relaxed ride.` };
  }
  return { size: here.size, why: `${height} cm is inside the ${here.size} range (${here.from}–${here.to} cm).` };
}

/* ───────── plain-language benefits (local fallback for the AI rewrite) ───────── */

export interface Benefit {
  label: string;
  text: string;
}

const PLAIN: Record<string, string> = {
  // socks
  "résistance au frottement": "Lasts longer: the heel and toes are knitted thicker, where socks usually wear out first.",
  "limitation des irritations": "No blisters: soft terry loops cushion the spots that rub, and the cotton feels gentle.",
  "maintien du produit": "Stays in place: shaped like a foot and a little stretchy, so it doesn't slide down in your shoe.",
  // bike
  "nombre de vitesses": "12 gears and a single front ring: one lever, no chain drop worries, easy gears for steep climbs.",
  "puissance de freinage": "Strong, gentle brakes: hydraulic discs stop you well even in the wet, with one finger.",
  rendement: "Wide 45 mm tyres: grippy and comfy on gravel paths, still rolling well on the road.",
  "légèreté": "About 11 kg: light enough to carry up stairs, with a carbon fork that soaks up small bumps.",
  "capacité de chargement": "Carries you and your bags up to 110 kg in total, ready for weekend trips.",
};

const EXPERT_LABEL: Record<string, string> = {
  "résistance au frottement": "Abrasion resistance",
  "limitation des irritations": "Irritation control",
  "maintien du produit": "Hold",
  "nombre de vitesses": "Drivetrain",
  "puissance de freinage": "Braking",
  rendement: "Wheels & tyres",
  "légèreté": "Weight",
  "capacité de chargement": "Load capacity",
};

const SIMPLE_LABEL: Record<string, string> = {
  "résistance au frottement": "Tough",
  "limitation des irritations": "Comfy",
  "maintien du produit": "Stays up",
  "nombre de vitesses": "Gears",
  "puissance de freinage": "Brakes",
  rendement: "Tyres",
  "légèreté": "Light",
  "capacité de chargement": "Load",
};

/** Rule-based rewrite: beginners get plain words, experts get the catalogue spec line. */
export function localBenefits(p: ProductData, level: Level): Benefit[] {
  return p.benefits.map((b) =>
    level === "beginner"
      ? { label: SIMPLE_LABEL[b.label] ?? b.label, text: PLAIN[b.label] ?? b.value }
      : { label: EXPERT_LABEL[b.label] ?? b.label, text: b.value },
  );
}

/* ───────── contextual accessories ───────── */

export interface Accessory {
  name: string;
  why: string;
  /** Catalogue reference when the product data names one. */
  ref?: string;
  /** "this room" items can be inspected right here. */
  here?: boolean;
}

/** Suggestions read from the bike's own data (tubeless ready, fork inserts, frame protection ref…). */
export function bikeAccessories(level: Level): Accessory[] {
  const list: Accessory[] = [
    { name: "Helmet", why: "Gravel means loose ground: the first thing to pack." },
    { name: "Clipless pedals", why: "The bike ships with flat pedals; Decathlon advises clipless ones to get the most out of it." },
    { name: "Bikepacking bags & bottle cages", why: "The carbon fork has three side inserts for bags or extra bottles." },
    { name: "Frame protection stickers", ref: "8486947", why: "Stops bag straps from rubbing the paint (named in the product sheet)." },
    { name: "Tubeless valves + sealant", ref: "8551979 · 8363393", why: "Rims and tyres are tubeless ready: fewer punctures, lower pressure." },
    { name: "Mudguards & rack", why: "Frame and fork are compatible, for rainy commutes." },
    { name: "RS 100 socks (lot of 3)", why: "Just across the room. Cushioned heel and toe for long days out.", here: true },
  ];
  return level === "beginner" ? list.filter((a) => !a.ref || a.name.startsWith("Frame")).slice(0, 5) : list;
}

/* ───────── reviews ───────── */

export interface Review {
  id: string;
  stars: number;
  title: string;
  text: string;
  /** Who wrote it, for relevance. */
  rider: Level;
  helpful: number;
}

/**
 * The catalogue export only carries the average rating and the count, so these few reviews are
 * illustrative demo data (labelled as such in the panel) to show the sorting.
 */
export const SAMPLE_REVIEWS: Review[] = [
  { id: "r1", stars: 5, rider: "beginner", helpful: 41, title: "My first gravel bike", text: "Comfortable from day one, easy gears for hills and the brakes feel safe. The size guide was spot on at 176 cm (M)." },
  { id: "r2", stars: 4, rider: "expert", helpful: 33, title: "Great value Apex build", text: "11/44 cassette with a 40T ring covers everything; I swapped to tubeless and 50 mm tyres fit with room. Stock flat pedals go straight in the drawer." },
  { id: "r3", stars: 5, rider: "expert", helpful: 27, title: "Bikepacking ready", text: "Fork inserts plus frame mounts carried 12 kg of bags over three days. Hydraulic discs stayed consistent on long descents." },
  { id: "r4", stars: 4, rider: "beginner", helpful: 19, title: "Light enough for my stairs", text: "I carry it to the 3rd floor every day. Lights and bell in the box were a nice surprise." },
  { id: "r5", stars: 3, rider: "expert", helpful: 12, title: "Saddle is personal", text: "Frame geometry is relaxed and stable, but I replaced the comfort saddle with a narrower one after 200 km." },
  { id: "r6", stars: 5, rider: "beginner", helpful: 8, title: "Workshop was helpful", text: "Store fitted the pedals and checked the brakes for free. Wash it gently, no pressure washer!" },
];

const KEYWORDS: Record<Level, string[]> = {
  beginner: ["comfortable", "easy", "safe", "size", "first", "light", "box", "workshop", "gently"],
  expert: ["cassette", "tubeless", "mm", "geometry", "hydraulic", "bikepacking", "fork", "kg", "saddle", "apex"],
};

/** Smart sort: reviews by riders like you and mentioning what you care about come first, then helpful ones. */
export function sortReviews(reviews: Review[], level: Level, order?: string[]): Review[] {
  if (order?.length) {
    const rank = new Map(order.map((id, i) => [id, i]));
    return [...reviews].sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));
  }
  const score = (r: Review) => {
    const words = r.text.toLowerCase();
    const hits = KEYWORDS[level].filter((k) => words.includes(k)).length;
    return (r.rider === level ? 10 : 0) + hits * 2 + Math.log2(1 + r.helpful);
  };
  return [...reviews].sort((a, b) => score(b) - score(a));
}

/* ───────── small formatting helpers ───────── */

export const euro = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

export const leadTimeLabel = (id: string | null) => {
  const m = id?.match(/(\d+)-(\d+)/);
  return m ? `Home delivery in ${m[1]}–${m[2]} h` : null;
};

/** Short spoken summary for the read-aloud button. */
export function spokenSummary(product: "socks" | "bike", level: Level): string {
  if (product === "socks") {
    const parts = localBenefits(SOCKS, "beginner").map((b) => b.text).join(" ");
    return `Decathlon RS 100 sports socks, sold as a lot of three pairs, from ${euro(3)}. Sizes 35 to 46. ${parts}`;
  }
  const parts = localBenefits(BIKE, level).map((b) => b.text).join(" ");
  return `Decathlon GRVL AF gravel bike, SRAM Apex, ${euro(1149.99)}. Sizes XS to XXL. ${parts} Lifetime warranty on the frame.`;
}
