import * as THREE from 'three';
import { TAU, arc, gear, mill, roundedPath, smooth } from './milling';

/** Beating parts shared by the open heart in the dial and the movement behind it. */

export const BEAT_HZ = 3; // 21,600 vph: balance oscillations per second
const BEATS_PER_SECOND = BEAT_HZ * 2;
const BALANCE_AMPLITUDE = 2.3;
const ESCAPE_TEETH = 15;

/** Position of every beating part at a given time, so both views stay in step. */
export const beatAt = (time: number) => {
  const beat = time * BEATS_PER_SECOND;
  const index = Math.floor(beat);
  const step = THREE.MathUtils.smoothstep(beat - index, 0, 0.22);
  const beats = index + step;
  return {
    balance: Math.sin(time * TAU * BEAT_HZ) * BALANCE_AMPLITUDE,
    escape: (beats * Math.PI) / ESCAPE_TEETH,
    fork: (index % 2 === 0 ? 1 : -1) * (step * 2 - 1) * 0.12,
    seconds: beats / BEATS_PER_SECOND,
  };
};

let cached: Record<'balance' | 'hairspring' | 'escape', THREE.BufferGeometry> | undefined;

export function escapementGeometry() {
  if (cached) return cached;
  const spiral = new THREE.CatmullRomCurve3(
    Array.from({ length: 200 }, (_, i) => {
      const u = i / 199;
      const r = 0.045 + u * 0.2;
      const a = u * TAU * 7;
      return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
    })
  );

  const balanceShape = new THREE.Shape();
  balanceShape.absarc(0, 0, 0.4, 0, TAU, false);
  [0, 180].forEach((start) => {
    balanceShape.holes.push(
      roundedPath(new THREE.Path(), arc(0, 0, 0.345, start + 5, start + 175, 5), 0.012)
    );
  });

  cached = {
    balance: smooth(mill(balanceShape, 0.02, 0.006, 0.4, 48)),
    hairspring: new THREE.TubeGeometry(spiral, 420, 0.0035, 5),
    escape: gear(15, 0.15, 0.036, 0.008, 4, 0.035),
  };
  return cached;
}

export function createHairspringMaterial(envMap: THREE.Texture | null = null) {
  // Hairspring: inner coil turns with the balance while the outer end stays pinned
  const twist = { value: 0 };
  const material = new THREE.MeshStandardMaterial({ color: '#2f62c9', metalness: 1, roughness: 0.25, envMap });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTwist = twist;
    shader.vertexShader = 'uniform float uTwist;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float coil = clamp((length(position.xy) - 0.045) / 0.2, 0.0, 1.0);
      float tw = uTwist * (1.0 - coil);
      transformed.xy = mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * position.xy * (1.0 - 0.05 * uTwist * coil * (1.0 - coil));`
    );
  };

  return { material, twist };
}
