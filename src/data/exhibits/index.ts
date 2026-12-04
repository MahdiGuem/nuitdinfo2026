/**
 * Exhibit content registry. Layout objects reference these by `exhibit` id.
 * Add a new exhibit: create `<id>.json` here and add one import line below.
 */
import blueRedPenguin from "./blue-red-penguin.json";
import crashShip from "./crash-ship.json";
import goldPaint from "./gold-paint.json";
import oilDrill from "./oil-drill.json";
import pestDrones from "./pest-drones.json";
import quantumPc from "./quantum-pc.json";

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
  pestDrones,
  quantumPc,
  goldPaint,
  oilDrill,
  blueRedPenguin,
  crashShip,
];

export const EXHIBITS: Record<string, Exhibit> = Object.fromEntries(list.map((e) => [e.id, e]));

export const getExhibit = (id: string): Exhibit | undefined => EXHIBITS[id];
