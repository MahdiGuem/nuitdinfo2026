/**
 * Exhibit content registry. Layout objects reference these by `exhibit` id.
 * Add a new exhibit: create `<id>.json` here and add one import line below.
 */
import blueRedPenguin from "./blue-red-penguin.json";
import crisprCure from "./crispr-cure.json";
import fusionGrid from "./fusion-grid.json";
import liveTranslation from "./live-translation.json";
import mrnaVaccines from "./mrna-vaccines.json";
import plasticEaters from "./plastic-eaters.json";
import reforestationDrones from "./reforestation-drones.json";
import smartphone from "./smartphone.json";
import solarPaint from "./solar-paint.json";

export interface Exhibit {
  id: string;
  title: string;
  year: number;
  tagline: string;
  description: string;
  /** One short, in-universe detail for the guide's grounded "did you know" lines. */
  funFact?: string;
}

const list: Exhibit[] = [
  smartphone,
  fusionGrid,
  solarPaint,
  mrnaVaccines,
  crisprCure,
  liveTranslation,
  plasticEaters,
  reforestationDrones,
  blueRedPenguin,
];

export const EXHIBITS: Record<string, Exhibit> = Object.fromEntries(list.map((e) => [e.id, e]));

export const getExhibit = (id: string): Exhibit | undefined => EXHIBITS[id];
