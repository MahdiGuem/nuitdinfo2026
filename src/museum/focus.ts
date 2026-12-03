/**
 * Where to put the camera for a close-up of an exhibit: in front of it, at its height,
 * far enough that it fills a good part of the screen, shifted sideways so the object
 * leaves room for the details card / assistant bubble.
 */
import type { Focus } from "@/store/viewStore";
import { localToWorld, mountBase, spaceDims, spacePose } from "./geometry";
import type { Layout, MuseumObject, SpaceDef } from "./types";

/** How far left of center the object appears by default (screen px at the stage perspective; negative = right). */
const SCREEN_SHIFT = 170;

export function focusFor(layout: Layout, space: SpaceDef, obj: MuseumObject, perspective: number, shift = SCREEN_SHIFT): Focus {
  const { w, d, h } = spaceDims(layout, space);
  // Object center (space-local), outward normal, facing toward the object, height above floor.
  let cx = 0, cz = 0, nx = 0, nz = 0, yawLocal = 0, eye = h - obj.y, extra = 0;
  switch (obj.surface) {
    case "back":
      [cx, cz, nx, nz, yawLocal] = [-w / 2 + obj.x, -d, 0, 1, 0];
      break;
    case "front":
      [cx, cz, nx, nz, yawLocal] = [w / 2 - obj.x, 0, 0, -1, 180];
      break;
    case "left":
      [cx, cz, nx, nz, yawLocal] = [-w / 2, -obj.x, 1, 0, 90];
      break;
    case "right":
      [cx, cz, nx, nz, yawLocal] = [w / 2, -d + obj.x, -1, 0, -90];
      break;
    case "floor": {
      const base = mountBase(obj.mount ?? "table", obj.w);
      [cx, cz, nx, nz, yawLocal] = [-w / 2 + obj.x, -d + obj.y, 0, 1, 0];
      eye = base.h + obj.h / 2;
      extra = base.d / 2;
      break;
    }
  }

  const dist = Math.min(Math.max((perspective * Math.max(obj.h, obj.w * 0.75)) / 430, 170), 650) + extra;
  const pose = spacePose(layout, space);
  const p = localToWorld(pose, cx + nx * dist, cz + nz * dist);
  const yaw = pose.yaw + yawLocal;

  // Step sideways so the object shows up off center.
  const a = (yaw * Math.PI) / 180;
  const side = (shift * dist) / perspective;
  return { x: p.x + Math.cos(a) * side, z: p.z - Math.sin(a) * side, yaw, eye };
}
