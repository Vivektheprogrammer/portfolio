import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Shape builders shared by the front of the watch and the movement. */

export const TAU = Math.PI * 2;
export const rad = (deg: number) => (deg * Math.PI) / 180;
export type Pt = [number, number];

// ── Shape helpers ───────────────────────────────────────────────────────────

export const arc = (cx: number, cy: number, r: number, fromDeg: number, toDeg: number, step = 3): Pt[] => {
  const n = Math.max(2, Math.ceil(Math.abs(toDeg - fromDeg) / step));
  return Array.from({ length: n + 1 }, (_, i): Pt => {
    const a = rad(fromDeg + ((toDeg - fromDeg) * i) / n);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
};

/** Closed polygon whose corners are softened, the way milled bridges are. */
export const roundedPath = <T extends THREE.Path>(path: T, pts: Pt[], radius: number): T => {
  const n = pts.length;
  const cut = (from: Pt, to: Pt): Pt => {
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const k = Math.min(radius, len / 2) / len;
    return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
  };
  pts.forEach((p, i) => {
    const a = cut(p, pts[(i + n - 1) % n]);
    const b = cut(p, pts[(i + 1) % n]);
    if (i === 0) path.moveTo(a[0], a[1]);
    // On sampled arcs the cuts meet; a zero-length line there breaks triangulation
    else if (path.currentPoint.distanceTo(new THREE.Vector2(a[0], a[1])) > 1e-5) path.lineTo(a[0], a[1]);
    path.quadraticCurveTo(p[0], p[1], b[0], b[1]);
  });
  path.closePath();
  return path;
};

export const circleHole = (x: number, y: number, r: number) =>
  new THREE.Path(arc(x, y, r, 360, 0).slice(1).map(([px, py]) => new THREE.Vector2(px, py)));

/** Extrude with a polished chamfer, then map UVs flat across a disc of `uvRadius`. */
export const mill = (
  shape: THREE.Shape,
  depth: number,
  bevel: number,
  uvRadius: number,
  curveSegments = 4
): THREE.ExtrudeGeometry => {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    curveSegments,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
  });
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (2 * uvRadius) + 0.5, pos.getY(i) / (2 * uvRadius) + 0.5);
  }
  return geo;
};

/** Smooth curved edges while keeping chamfers crisp. */
export const smooth = (geo: THREE.BufferGeometry) => toCreasedNormals(geo, rad(25));

/** Conical ring between two radius/height pairs. */
export const cone = (r1: number, z1: number, r2: number, z2: number) =>
  new THREE.LatheGeometry([new THREE.Vector2(r1, z1), new THREE.Vector2(r2, z2)], 128).rotateX(Math.PI / 2);

export const gear = (teeth: number, outer: number, toothDepth: number, depth: number, spokes = 0, hub = 0) => {
  const pts: Pt[] = [];
  const root = outer - toothDepth;
  for (let i = 0; i < teeth; i++) {
    const at = (f: number, r: number): Pt => {
      const a = ((i + f) / teeth) * TAU;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    pts.push(at(0, root), at(0.22, root), at(0.42, outer), at(0.68, outer), at(0.9, root));
  }
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const rimIn = root * 0.82;
  for (let s = 0; s < spokes; s++) {
    const start = (s * 360) / spokes;
    const span = 360 / spokes;
    const outerGap = (0.02 / rimIn) * 57.3;
    const innerGap = (0.02 / hub) * 57.3;
    shape.holes.push(
      roundedPath(
        new THREE.Path(),
        [
          ...arc(0, 0, rimIn, start + outerGap, start + span - outerGap, 8),
          ...arc(0, 0, hub, start + span - innerGap, start + innerGap, 12),
        ],
        0.01
      )
    );
  }
  return mill(shape, depth, 0.004, outer, 3);
};

/** Block with rounded corners and polished edges, centred on the origin. */
export const bevelBox = (w: number, h: number, d: number, bevel: number, corner = bevel) => {
  const x = w / 2;
  const y = h / 2;
  const shape = roundedPath(new THREE.Shape(), [[-x, -y], [x, -y], [x, y], [-x, y]], corner);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d - bevel * 2,
    curveSegments: 3,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
  }).translate(0, 0, bevel - d / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) geo.attributes.uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  return geo;
};

/** Join parts that share a material, so they cost one draw call. */
export const merge = (parts: THREE.BufferGeometry[]) => {
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
};

/** Revolve a radius/height outline around the watch axis; `flat` maps UVs across a disc. */
export const turn = (profile: Pt[], flat?: number) => {
  // Separate cones keep every machined edge sharp
  const geo = merge(profile.slice(1).map(([r, z], i) => cone(profile[i][0], profile[i][1], r, z)));
  if (flat) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      geo.attributes.uv.setXY(i, pos.getX(i) / (2 * flat) + 0.5, pos.getY(i) / (2 * flat) + 0.5);
    }
  }
  return geo;
};
