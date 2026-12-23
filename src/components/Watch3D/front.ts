import * as THREE from 'three';
import { Pt, TAU, arc, bevelBox, circleHole, merge, mill, roundedPath, smooth, turn } from './milling';

/** Geometry for everything visible from the dial side. Built once and shared. */

const once = <T,>(build: () => T) => {
  let value: T | undefined;
  return () => (value ??= build());
};

// ── Case ────────────────────────────────────────────────────────────────────

const lug = () => {
  // Side profile (y, z), curving down towards the wrist
  const profile: Pt[] = [
    [1.9, 0.12],
    [2.25, 0.15],
    ...arc(2.3, -0.36, 0.5, 80, 25, 8),
    [2.8, -0.17],
    [2.62, -0.2],
    [2.3, -0.16],
    [1.9, -0.15],
  ];
  const geo = new THREE.ExtrudeGeometry(roundedPath(new THREE.Shape(), profile, 0.03), {
    depth: 0.25,
    curveSegments: 2,
    bevelSize: 0.028,
    bevelOffset: -0.028,
    bevelThickness: 0.028,
    bevelSegments: 1,
  }).translate(0, 0, -0.125);
  // Profile axes (y, z) with thickness along x
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
  return smooth(geo);
};

export const caseGeometry = once(() => {
  const lugs = [
    [1.16, 0],
    [-1.16, 0],
    [1.16, Math.PI],
    [-1.16, Math.PI],
  ].map(([x, turnZ]) => {
    const l = lug();
    return l.rotateZ(turnZ).translate(x, 0, 0);
  });
  const guards = [0.3, -0.3].map((y) =>
    bevelBox(0.2, 0.2, 0.24, 0.035, 0.06).rotateZ(y > 0 ? -0.22 : 0.22).translate(2.43, y, 0.02)
  );
  return {
    polished: turn([
      [2.24, 0.15],
      [2.35, 0.15],
      [2.44, 0.085],
    ]),
    brushed: turn([
      [2.44, 0.085],
      [2.44, -0.13],
    ]),
    back: turn([
      [2.44, -0.13],
      [2.38, -0.19],
      [2.18, -0.19],
    ]),
    lugs: merge(lugs),
    guards: merge(guards),
  };
});

// ── Bezel ───────────────────────────────────────────────────────────────────

export const BEZEL_TEXTURE_RADIUS = 2.27;

export const bezelGeometry = once(() => {
  const scallops = 120;
  const pts: Pt[] = [];
  for (let i = 0; i < scallops; i++) {
    [0, 0.3, 0.5, 0.8].forEach((f, k) => {
      const a = ((i + f) / scallops) * TAU;
      const r = k === 1 || k === 2 ? 2.335 : 2.3;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    });
  }
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes.push(circleHole(0, 0, 2.1));
  return {
    grip: mill(shape, 0.045, 0.012, 2.335).translate(0, 0, -0.063),
    // Ceramic insert slopes down from the crystal to the grip
    insert: turn(
      [
        [1.835, 0.036],
        [2.25, 0.006],
      ],
      BEZEL_TEXTURE_RADIUS
    ),
    trim: merge([
      turn([
        [2.25, 0.006],
        [2.262, 0.012],
        [2.285, 0.002],
      ]),
      turn([
        [1.785, 0.03],
        [1.8, 0.046],
        [1.825, 0.046],
        [1.835, 0.036],
      ]),
    ]),
  };
});

// ── Dial ────────────────────────────────────────────────────────────────────

const minuteMark = (m: number) => {
  const isHour = m % 5 === 0;
  const inner = isHour ? 1.62 : 1.66;
  const a = Math.PI / 2 - (m / 60) * TAU;
  const mid = (inner + 1.72) / 2;
  return new THREE.PlaneGeometry(isHour ? 0.024 : 0.012, 1.72 - inner)
    .rotateZ(a - Math.PI / 2)
    .translate(Math.cos(a) * mid, Math.sin(a) * mid, 0.005);
};

const baton = (w: number, l: number) => ({
  body: bevelBox(w, l, 0.05, 0.017),
  lume: bevelBox(w * 0.48, l * 0.78, 0.008, 0.002, 0.012),
});

/** Open heart: a window in the dial at 9 o'clock, clear of the lettering and date. */
export const HEART = { x: -0.73, y: 0, r: 0.385 };

const heartBridge = () => {
  // One arm reaches from the edge of the opening to the balance pivot
  const shape = roundedPath(
    new THREE.Shape(),
    [
      ...arc(0, 0, 0.44, 205, 250, 5),
      [-0.05, -0.2],
      ...arc(0, 0.02, 0.085, 290, 520, 14),
      [-0.2, -0.05],
    ],
    0.02
  );
  return smooth(mill(shape, 0.012, 0.009, 0.44));
};

export const heartGeometry = once(() => ({
  frame: turn([
    [HEART.r + 0.045, 0.002],
    [HEART.r + 0.036, 0.02],
    [HEART.r + 0.014, 0.024],
    [HEART.r - 0.004, 0.006],
  ]),
  wall: turn([
    [HEART.r, 0.004],
    [HEART.r, -0.03],
    [HEART.r + 0.06, -0.03],
    [HEART.r + 0.06, -0.165],
  ]),
  floor: new THREE.CircleGeometry(HEART.r + 0.06, 48),
  bridge: heartBridge(),
  collar: turn([
    [0.066, 0],
    [0.06, 0.01],
    [0.042, 0.01],
    [0.036, 0.004],
  ]),
  jewel: new THREE.SphereGeometry(0.037, 20, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.45),
  screw: new THREE.CylinderGeometry(0.03, 0.034, 0.014, 20).rotateX(Math.PI / 2),
  slot: new THREE.BoxGeometry(0.056, 0.009, 0.002),
}));

const dialPlate = () => {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 1.78, 0, TAU, false);
  shape.holes.push(circleHole(HEART.x, HEART.y, HEART.r));
  const geo = new THREE.ShapeGeometry(shape, 64);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) geo.attributes.uv.setXY(i, pos.getX(i) / 3.56 + 0.5, pos.getY(i) / 3.56 + 0.5);
  return geo;
};

export const dialGeometry = once(() => {
  const minutes = Array.from({ length: 60 }, (_, m) => m);
  const frame = roundedPath(new THREE.Shape(), [[-0.2, -0.16], [0.2, -0.16], [0.2, 0.16], [-0.2, 0.16]], 0.02);
  frame.holes.push(roundedPath(new THREE.Path(), [[-0.155, 0.115], [0.155, 0.115], [0.155, -0.115], [-0.155, -0.115]], 0.012));
  return {
    plate: dialPlate(),
    hourMarks: merge(minutes.filter((m) => m % 5 === 0).map(minuteMark)),
    minuteMarks: merge(minutes.filter((m) => m % 5 !== 0).map(minuteMark)),
    // Rehaut: the sloped wall between dial and crystal
    flange: turn([
      [1.735, 0.004],
      [1.79, 0.13],
    ]),
    dateFrame: mill(frame, 0.012, 0.012, 0.2),
    batons: {
      twelve: baton(0.085, 0.33),
      three: baton(0.075, 0.17),
      regular: baton(0.075, 0.29),
    },
  };
});

// ── Hands ───────────────────────────────────────────────────────────────────

const hand = (length: number, base: number, wide: number, depth: number) => {
  const body = roundedPath(
    new THREE.Shape(),
    [
      [-base, -0.16],
      [base, -0.16],
      [wide, length - 0.16],
      [0, length],
      [-wide, length - 0.16],
    ],
    0.008
  );
  const lume = roundedPath(
    new THREE.Shape(),
    [
      [-base * 0.42, 0.2],
      [base * 0.42, 0.2],
      [wide * 0.5, length - 0.19],
      [0, length - 0.09],
      [-wide * 0.5, length - 0.19],
    ],
    0.006
  );
  return {
    body: mill(body, depth - 0.016, 0.008, length),
    lume: new THREE.ShapeGeometry(lume, 2).translate(0, 0, depth + 0.0015),
  };
};

export const handsGeometry = once(() => {
  const needle = roundedPath(new THREE.Shape(), [[-0.011, -0.5], [0.011, -0.5], [0.009, 0.1], [0.0035, 1.5], [-0.0035, 1.5], [-0.009, 0.1]], 0.003);
  const counter = new THREE.Shape();
  counter.absarc(0, -0.34, 0.062, 0, TAU, false);
  counter.holes.push(circleHole(0, -0.34, 0.034));
  return {
    hour: hand(0.98, 0.04, 0.062, 0.022),
    minute: hand(1.4, 0.033, 0.048, 0.02),
    second: merge([mill(needle, 0.004, 0.002, 1.5), mill(counter, 0.004, 0.003, 1.5, 24)]),
    // Stepped cap over the hands
    cap: turn([
      [0.078, 0],
      [0.078, 0.036],
      [0.066, 0.046],
      [0.046, 0.046],
      [0.04, 0.052],
    ]),
    jewel: new THREE.SphereGeometry(0.042, 24, 12, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2),
  };
});

// ── Crown (built along +Z, then turned to point along +X) ───────────────────

export const crownGeometry = once(() => {
  const outward = (g: THREE.BufferGeometry) => g.rotateY(Math.PI / 2);
  return {
    grip: outward(mill(new THREE.Shape(
      Array.from({ length: 34 * 4 }, (_, i) => {
        const a = (i / (34 * 4)) * TAU;
        const r = i % 4 < 2 ? 0.236 : 0.212;
        return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
      })
    ), 0.15, 0.022, 0.236).translate(0, 0, -0.1)),
    // Polished collar at the case, stepped cap at the end
    polished: outward(
      merge([
        turn([
          [0.09, -0.115],
          [0.2, -0.115],
          [0.2, -0.075],
        ]),
        turn([
          [0.212, 0.066],
          [0.2, 0.092],
          [0.165, 0.104],
          [0.152, 0.122],
          [0.132, 0.122],
          [0.122, 0.108],
        ]),
      ])
    ),
    jewel: outward(
      new THREE.SphereGeometry(0.126, 32, 16, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.62).translate(0, 0, 0.106)
    ),
  };
});

// ── Bracelet ────────────────────────────────────────────────────────────────

export const braceletGeometry = once(() => {
  const brushed: THREE.BufferGeometry[] = [];
  const polished: THREE.BufferGeometry[] = [];
  const pins: THREE.BufferGeometry[] = [];
  const emblems: THREE.BufferGeometry[] = [];

  [1, -1].forEach((side) => {
    const place = (y: number, z: number, tilt: number) => (g: THREE.BufferGeometry) =>
      g.rotateX(-tilt * side).translate(0, y * side, z);

    // Fitted end links
    const end = place(2.36, 0.02, 0);
    brushed.push(end(bevelBox(0.62, 0.34, 0.24, 0.025).translate(-0.66, 0, 0)), end(bevelBox(0.62, 0.34, 0.24, 0.025).translate(0.66, 0, 0)));
    polished.push(end(bevelBox(0.69, 0.35, 0.27, 0.035).translate(0, 0, 0.01)));

    // Tapering three-piece links that follow the wrist
    const count = 8;
    for (let i = 0; i < count; i++) {
      const width = 1.96 - (i / (count - 1)) * 0.58;
      const sideW = width * 0.3;
      const centerW = width * 0.385;
      const at = place(2.71 + i * 0.395, 0.03 - Math.pow(i * 0.52, 1.45) * 0.42, i * 0.13);
      const x = (width - sideW) / 2;
      brushed.push(at(bevelBox(sideW, 0.385, 0.18, 0.022).translate(-x, 0, 0)), at(bevelBox(sideW, 0.385, 0.18, 0.022).translate(x, 0, 0)));
      polished.push(at(bevelBox(centerW, 0.385, 0.215, 0.036).translate(0, 0, 0.014)));
      if (i > 2) {
        [1, -1].forEach((s) =>
          pins.push(at(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 12).toNonIndexed().rotateZ(Math.PI / 2).translate(s * width * 0.5, 0, 0)))
        );
      }
      if (i === count - 1) {
        const y = side * 0.36;
        brushed.push(at(bevelBox(width * 1.04, 0.36, 0.21, 0.03).translate(0, y, 0)));
        polished.push(at(bevelBox(width * 0.46, 0.37, 0.235, 0.035).translate(0, y, 0.01)));
        [1, -1].forEach((s) => polished.push(at(bevelBox(0.05, 0.18, 0.14, 0.012).translate(s * width * 0.53, y, 0))));
        emblems.push(at(new THREE.CircleGeometry(0.055, 24).translate(0, y, 0.13)));
      }
    }
  });
  return { brushed: merge(brushed), polished: merge(polished), pins: merge(pins), emblems: merge(emblems) };
});

/** Slightly domed sapphire; the curve makes reflections slide as the watch turns. */
export const crystalGeometry = once(() =>
  new THREE.SphereGeometry(24, 64, 8, 0, TAU, 0, Math.asin(1.8 / 24)).rotateX(Math.PI / 2).translate(0, 0, -Math.sqrt(24 * 24 - 1.8 * 1.8))
);

