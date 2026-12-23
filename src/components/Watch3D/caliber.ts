import * as THREE from 'three';
import { Pt, TAU, arc, circleHole, cone, gear, mill, rad, roundedPath, smooth } from './milling';
import { fontsLoaded } from './materials';
import { createHairspringMaterial, escapementGeometry } from './escapement';

/**
 * Geometry, and finishing textures for the exhibition caseback.
 * Units are watch units; +Z points out of the caseback towards the viewer.
 */

export const RING_RADIUS = 2.22; // Engraving texture spans this radius
export const MOVEMENT_RADIUS = 1.4;

/** Hands the thread back regularly so building the movement never freezes the page. */
let sliceStart = 0;
const breathe = async () => {
  if (performance.now() - sliceStart < 24) return;
  // A message is delivered without the delay browsers add to repeated timeouts
  await new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
  sliceStart = performance.now();
};

// ── Layout (the rotor rests at the bottom, so the escapement sits up top) ───

export const LAYOUT = {
  balance: [-0.62, 0.62] as Pt,
  escape: [-0.1, 0.44] as Pt,
  fourth: [-0.33, 0.09] as Pt,
  third: [-0.64, -0.34] as Pt,
  ratchet: [0.62, 0.6] as Pt,
  crown: [0.18, 1.055] as Pt,
  reduction: [0.93, 0.04] as Pt,
};

const BRIDGES: { pts: Pt[]; holes: { x: number; y: number; r: number }[] }[] = [
  {
    // Barrel & automatic bridge
    pts: [
      ...arc(0, 0, 1.36, -78, 99),
      [-0.17, 1.02],
      [0.02, 0.72],
      [-0.04, 0.36],
      [-0.2, 0.24],
      [-0.27, 0],
      [-0.2, -0.24],
      [0.06, -0.5],
    ],
    holes: [
      { x: 1.2, y: 0.36, r: 0.045 },
      { x: 0.5, y: -0.86, r: 0.1 },
    ],
  },
  {
    // Train wheel bridge
    pts: [
      ...arc(0, 0, 1.36, 187, 279),
      [0.0, -0.53],
      [-0.27, -0.27],
      [-0.23, 0.12],
      [-0.33, 0.2],
      [-0.43, 0.12],
      [-0.55, -0.05],
      [-1.0, -0.1],
    ],
    holes: [{ x: -0.3, y: -0.9, r: 0.13 }],
  },
];

const BALANCE_COCK: Pt[] = [
  ...arc(0, 0, 1.36, 150, 182),
  [-1.0, -0.02],
  [-0.86, 0.32],
  ...arc(LAYOUT.balance[0], LAYOUT.balance[1], 0.17, 281, 501, 10),
  [-0.94, 0.68],
];

const bridgeShape = ({ pts, holes }: (typeof BRIDGES)[number]) => {
  const s = roundedPath(new THREE.Shape(), pts, 0.05);
  holes.forEach((h) => s.holes.push(circleHole(h.x, h.y, h.r)));
  return s;
};

// Rotor hangs towards -Y at rest: half disc plus a round boss over the bearing
const ROTOR_R = 1.31;
const RIM_IN = 1.05;

const rotorBodyShape = () => {
  const s = roundedPath(
    new THREE.Shape(),
    [...arc(0, 0, RIM_IN + 0.03, 181, 359), [0.44, -0.02], ...arc(0, 0, 0.33, 14, 166, 6), [-0.44, -0.02]],
    0.05
  );
  // Two kidney-shaped lightening windows reveal the train underneath
  [
    [200, 247],
    [293, 340],
  ].forEach(([a, b]) => {
    s.holes.push(roundedPath(new THREE.Path(), [...arc(0, 0, 0.8, a, b), ...arc(0, 0, 0.53, b, a)], 0.07));
  });
  s.holes.push(circleHole(0, 0, 0.235));
  return s;
};

async function createCaliberGeometry() {
  // Caseback ring with six real key slots milled into its edge
  const ringPts: Pt[] = [];
  for (let i = 0; i < 6; i++) {
    const c = i * 60;
    ringPts.push(...arc(0, 0, 2.04, c - 3, c + 3, 2), ...arc(0, 0, 2.2, c + 3, c + 57, 2));
  }
  const ringShape = new THREE.Shape(ringPts.map(([x, y]) => new THREE.Vector2(x, y)));
  ringShape.holes.push(circleHole(0, 0, 1.5));

  const rimShape = roundedPath(
    new THREE.Shape(),
    [...arc(0, 0, ROTOR_R, 180, 360, 2), ...arc(0, 0, RIM_IN, 360, 180, 2)],
    0.025
  );

  const forkShape = roundedPath(
    new THREE.Shape(),
    [
      [-0.19, 0.03],
      [-0.12, 0.014],
      [0.04, 0.02],
      [0.09, 0.11],
      [0.125, 0.1],
      [0.08, 0],
      [0.125, -0.1],
      [0.09, -0.11],
      [0.04, -0.02],
      [-0.12, -0.014],
      [-0.19, -0.03],
      [-0.165, 0],
    ],
    0.01
  );

  const cockShape = roundedPath(new THREE.Shape(), BALANCE_COCK, 0.05);

  await breathe();
  const ring = smooth(mill(ringShape, 0.045, 0.012, RING_RADIUS, 96));
  await breathe();
  const ringFloor = new THREE.RingGeometry(2.0, 2.205, 128);
  await breathe();
  const rimBevel = cone(2.2, 0.012, 2.37, -0.026);
  await breathe();
  const glassLip = cone(1.5, 0.036, 1.462, 0.014);
  await breathe();
  const flange = cone(1.475, 0.014, 1.385, -0.13);
  await breathe();
  const crystal = new THREE.SphereGeometry(14, 64, 12, 0, TAU, 0, Math.asin(1.475 / 14)).rotateX(Math.PI / 2).translate(0, 0, -13.955);
  await breathe();
  const mainplate = new THREE.CircleGeometry(MOVEMENT_RADIUS, 96);
  await breathe();
  const bridges = BRIDGES.map((b) => smooth(mill(bridgeShape(b), 0.03, 0.01, MOVEMENT_RADIUS)));
  await breathe();
  const cock = smooth(mill(cockShape, 0.022, 0.009, MOVEMENT_RADIUS));
  await breathe();
  const ratchet = gear(56, 0.41, 0.03, 0.014);
  await breathe();
  const crown = gear(30, 0.225, 0.028, 0.014);
  await breathe();
  const reduction = gear(34, 0.25, 0.027, 0.014);
  await breathe();
  const fourth = gear(60, 0.25, 0.018, 0.01, 4, 0.05);
  await breathe();
  const third = gear(64, 0.3, 0.02, 0.01, 5, 0.06);
  await breathe();
  const { balance, hairspring, escape } = escapementGeometry();
  await breathe();
  const fork = mill(forkShape, 0.008, 0.002, 0.2);
  await breathe();
  const rotorBody = smooth(mill(rotorBodyShape(), 0.012, 0.008, MOVEMENT_RADIUS));
  await breathe();
  const rotorRim = smooth(mill(rimShape, 0.028, 0.012, ROTOR_R));
  await breathe();
  const screwHead = new THREE.CylinderGeometry(0.88, 1, 0.3, 32).rotateX(Math.PI / 2);
  await breathe();
  const screwSlot = new THREE.BoxGeometry(1.72, 0.24, 0.02);
  await breathe();
  const sink = new THREE.RingGeometry(0.98, 1.4, 32);
  await breathe();
  const disc = new THREE.CircleGeometry(1, 32);
  await breathe();
  const dome = new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
  await breathe();
  const ball = new THREE.SphereGeometry(0.026, 16, 12);
  await breathe();
  const timingScrew = new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12);

  return {
    ring,
    ringFloor,
    rimBevel,
    glassLip,
    flange,
    crystal,
    mainplate,
    bridges,
    cock,
    ratchet,
    crown,
    reduction,
    fourth,
    third,
    escape,
    fork,
    balance,
    hairspring,
    rotorBody,
    rotorRim,
    screwHead,
    screwSlot,
    sink,
    disc,
    dome,
    ball,
    timingScrew,
  };
}

// ── Finishing textures ──────────────────────────────────────────────────────

const canvasOf = (size: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d')! };
};

const asTexture = (canvas: HTMLCanvasElement, color = false) => {
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Fill a data texture from a function returning RGB in 0..1 for disc coordinates (-1..1). */
const pixelTexture = async (size: number, fn: (x: number, y: number) => [number, number, number]) => {
  const { canvas, ctx } = canvasOf(size);
  const img = ctx.createImageData(size, size);
  for (let j = 0; j < size; j++) {
    if (j % 32 === 0) await breathe();
    for (let i = 0; i < size; i++) {
      const c = fn((i / (size - 1)) * 2 - 1, 1 - (j / (size - 1)) * 2);
      const o = (j * size + i) * 4;
      img.data[o] = c[0] * 255;
      img.data[o + 1] = c[1] * 255;
      img.data[o + 2] = c[2] * 255;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return asTexture(canvas);
};

const encodeNormal = (nx: number, ny: number): [number, number, number] => {
  const l = Math.hypot(nx, ny, 1);
  return [(nx / l) * 0.5 + 0.5, (ny / l) * 0.5 + 0.5, (1 / l) * 0.5 + 0.5];
};

/** Côtes de Genève: every stripe is a shallow scoop, so it catches light on its own. */
const genevaNormals = (stripes: number, angleDeg: number) => {
  const c = Math.cos(rad(angleDeg));
  const s = Math.sin(rad(angleDeg));
  return pixelTexture(1024, (x, y) => {
    const p = ((x * c + y * s) * 0.5 + 0.5) * stripes;
    const f = p - Math.floor(p);
    // Fine curved tool marks across each scoop
    const across = -x * s + y * c;
    const tool = Math.sin((across + f * f * 0.05) * 420) * 0.025;
    const tilt = (f - 0.5) * 0.34;
    return encodeNormal(tilt * c - tool * s, tilt * s + tool * c);
  });
};

/** Perlage: overlapping spots, each with its own conical grain. */
const perlageNormals = () => {
  const pitch = 0.085;
  const spot = 0.062;
  return pixelTexture(512, (x, y) => {
    let hit: Pt = [0, 0];
    // Later spots overlap earlier ones, as with a real graining tool
    const row = Math.round(y / pitch);
    for (let r = row - 1; r <= row + 1; r++) {
      const off = (((r % 2) + 2) % 2) * 0.5;
      const col = Math.round(x / pitch - off);
      for (let q = col - 1; q <= col + 1; q++) {
        const dx = x - (q + off) * pitch;
        const dy = y - r * pitch;
        if (Math.hypot(dx, dy) < spot) hit = [dx / spot, dy / spot];
      }
    }
    return encodeNormal(hit[0] * 0.15, hit[1] * 0.15);
  });
};

/** Anisotropy direction that follows circular brushing around the centre. */
const circularGrain = () =>
  pixelTexture(256, (x, y) => {
    const l = Math.hypot(x, y) || 1;
    return [(-y / l) * 0.5 + 0.5, (x / l) * 0.5 + 0.5, 1];
  });

/** Bridges' soft contact shadows baked on the mainplate. */
const mainplateColor = () => {
  const { canvas, ctx } = canvasOf(1024);
  const k = 512 / MOVEMENT_RADIUS;
  ctx.fillStyle = '#9ba1a8';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.shadowColor = 'rgba(0,0,0,0.95)';
  ctx.shadowBlur = 38;
  ctx.fillStyle = '#15181c';
  [...BRIDGES.map((b) => b.pts), BALANCE_COCK].forEach((pts) => {
    ctx.beginPath();
    pts.forEach(([x, y]) => ctx.lineTo(512 + x * k, 512 - y * k));
    ctx.fill();
  });
  // Recess turned for the balance wheel
  const [bx, by] = LAYOUT.balance;
  const g = ctx.createRadialGradient(512 + bx * k, 512 - by * k, 20, 512 + bx * k, 512 - by * k, 0.46 * k);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.9, 'rgba(0,0,0,0.7)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.shadowBlur = 0;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);
  return asTexture(canvas, true);
};

const rotorShadow = () => {
  const { canvas, ctx } = canvasOf(512);
  const k = 256 / 1.5;
  ctx.filter = 'blur(12px)';
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.beginPath();
  ctx.arc(256, 256, ROTOR_R * k, 0, Math.PI);
  ctx.arc(256, 256, 0.36 * k, Math.PI, TAU);
  ctx.fill();
  return asTexture(canvas, true);
};

/** The original caseback engraving: same wording, size and placement. */
const drawEngraving = (ctx: CanvasRenderingContext2D, color: string) => {
  const topText = '★ CRAFTED BY VIVEK R ★';
  const botText = '★ DEDICATED TO WATCH ENGINEERING & CRAFTSMEN ★';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const along = (text: string, font: string, span: number, middle: number, dir: 1 | -1) => {
    ctx.font = font;
    const step = span / text.length;
    for (let i = 0; i < text.length; i++) {
      const angle = middle + dir * (i - (text.length - 1) / 2) * step;
      ctx.save();
      ctx.translate(512 + Math.cos(angle) * 410, 512 + Math.sin(angle) * 410);
      ctx.rotate(angle + (dir * Math.PI) / 2);
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
  };
  along(topText, '900 42px "Outfit", "Space Grotesk", sans-serif', Math.PI * 0.72, -Math.PI / 2, 1);
  along(botText, '800 34px "Outfit", "Space Grotesk", sans-serif', Math.PI * 1.05, Math.PI / 2, -1);
};

const engravingFonts = () => fontsLoaded(['900 42px Outfit', '800 34px Outfit']);

const engravedRing = () => {
  const color = canvasOf(2048);
  const bump = canvasOf(2048);
  [color, bump].forEach(({ ctx }) => ctx.scale(2, 2));

  color.ctx.fillStyle = '#c9ccd0';
  color.ctx.fillRect(0, 0, 1024, 1024);
  bump.ctx.fillStyle = '#fff';
  bump.ctx.fillRect(0, 0, 1024, 1024);
  // Turned finish: fine concentric lines of uneven strength
  for (let r = 330; r < 512; r += 0.8) {
    const v = Math.abs(Math.sin(r * 12.9898) * 43758.5453) % 1;
    color.ctx.strokeStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 0.3})` : `rgba(40,45,52,${v * 0.24})`;
    color.ctx.lineWidth = 0.7;
    color.ctx.beginPath();
    color.ctx.arc(512, 512, r, 0, TAU);
    color.ctx.stroke();
  }
  drawEngraving(color.ctx, '#14171c');
  bump.ctx.filter = 'blur(1.5px)';
  drawEngraving(bump.ctx, '#000');
  return { map: asTexture(color.canvas, true), bumpMap: asTexture(bump.canvas) };
};

// ── Materials ───────────────────────────────────────────────────────────────

async function createCaliberMaterials(envMap: THREE.Texture) {
  const metal = (color: string, roughness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, envMap, ...extra });

  const grain = await circularGrain();
  const perlage = await perlageNormals();
  const bridgeStripes = await genevaNormals(15, 28);
  const rotorStripes = await genevaNormals(13, 0);
  await breathe();
  const plate = mainplateColor();
  await engravingFonts();
  const engraving = engravedRing();
  await breathe();
  const brushed = (color: string, roughness: number, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
    new THREE.MeshPhysicalMaterial({
      color,
      metalness: 1,
      roughness,
      envMap,
      anisotropy: 0.85,
      anisotropyMap: grain,
      ...extra,
    });

  const { material: hairspring, twist: springTwist } = createHairspringMaterial(envMap);

  return {
    springTwist,
    ring: brushed('#ffffff', 0.36, { ...engraving, bumpScale: 2.5 }),
    polished: metal('#e8eaed', 0.09, { side: THREE.DoubleSide }),
    recess: metal('#4a4f57', 0.5),
    flange: metal('#83888f', 0.38, { side: THREE.DoubleSide }),
    mainplate: metal('#ffffff', 0.34, {
      map: plate,
      normalMap: perlage,
    }),
    bridge: metal('#a9adb3', 0.27, { normalMap: bridgeStripes }),
    rotor: metal('#f4f1ea', 0.25, { normalMap: rotorStripes }),
    steelWheel: brushed('#c4c8ce', 0.3),
    goldRim: brushed('#e3b768', 0.3),
    goldPolished: metal('#f0c878', 0.12),
    brass: brushed('#dcb165', 0.32),
    blued: metal('#2450a8', 0.18),
    slot: metal('#0b0d10', 0.7),
    frosted: metal('#a9adb3', 0.55),
    hairspring,
    ruby: new THREE.MeshPhysicalMaterial({
      color: '#b3123f',
      emissive: '#4a0418',
      metalness: 0,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMap,
    }),
    rotorShadow: new THREE.MeshBasicMaterial({ map: rotorShadow(), transparent: true, depthWrite: false }),
    crystal: metal('#dfe9ff', 0.02, { transparent: true, opacity: 0.07, depthWrite: false }),
  };
}

type Resolved<T extends (...args: never[]) => Promise<unknown>> = Awaited<ReturnType<T>>;
export type CaliberMaterials = Resolved<typeof createCaliberMaterials>;
export type CaliberGeometry = Resolved<typeof createCaliberGeometry>;
export interface Caliber {
  g: CaliberGeometry;
  m: CaliberMaterials;
}

/** Build the whole movement in the background, including the texture uploads. */
export async function buildCaliber(gl: THREE.WebGLRenderer, envMap: THREE.Texture): Promise<Caliber> {
  const g = await createCaliberGeometry();
  const m = await createCaliberMaterials(envMap);
  const uploads = new Set<THREE.Texture>();
  Object.values(m).forEach((material) => {
    if (!(material instanceof THREE.Material)) return;
    Object.values(material).forEach((v) => {
      if (v instanceof THREE.CanvasTexture) uploads.add(v);
    });
  });
  for (const texture of uploads) {
    await breathe();
    gl.initTexture(texture);
  }
  return { g, m };
}
