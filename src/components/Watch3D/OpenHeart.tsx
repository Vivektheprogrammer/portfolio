import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { HEART, heartGeometry } from './front';
import { beatAt, createHairspringMaterial, escapementGeometry } from './escapement';

/** Circular-grained plate, painted once at low cost. */
const createPlateTexture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#7d848d';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 13; row++) {
      for (let col = 0; col < 13; col++) {
        const x = col * 22 + (row % 2) * 11;
        const y = row * 21;
        const spot = ctx.createRadialGradient(x - 4, y - 5, 1, x, y, 14);
        spot.addColorStop(0, '#c3c8ce');
        spot.addColorStop(0.75, '#838a93');
        spot.addColorStop(1, '#4f555d');
        ctx.fillStyle = spot;
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Falls into shadow towards the edge of the opening
    const depth = ctx.createRadialGradient(134, 142, 40, 128, 128, 128);
    depth.addColorStop(0, 'rgba(4,8,16,0)');
    depth.addColorStop(1, 'rgba(4,8,16,0.72)');
    ctx.fillStyle = depth;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/** Window in the dial with the balance wheel beating inside. */
export const OpenHeart: React.FC = () => {
  const balanceRef = useRef<THREE.Group>(null);
  const escapeRef = useRef<THREE.Mesh>(null);
  const g = heartGeometry();
  const beating = escapementGeometry();
  const plate = useMemo(createPlateTexture, []);
  const spring = useMemo(() => createHairspringMaterial(), []);

  useEffect(
    () => () => {
      plate.dispose();
      spring.material.dispose();
    },
    [plate, spring]
  );

  useFrame(({ clock }) => {
    const beat = beatAt(clock.elapsedTime);
    if (balanceRef.current) balanceRef.current.rotation.z = beat.balance;
    if (escapeRef.current) escapeRef.current.rotation.z = beat.escape;
    spring.twist.value = beat.balance;
  });

  const gold = <meshStandardMaterial color="#f0c878" metalness={1} roughness={0.18} />;
  const steel = <meshStandardMaterial color="#e8ebef" metalness={1} roughness={0.12} side={THREE.DoubleSide} />;

  return (
    <group position={[HEART.x, HEART.y, 0]}>
      <mesh geometry={g.frame}>{steel}</mesh>
      <mesh geometry={g.wall}>
        <meshStandardMaterial color="#3c4654" metalness={1} roughness={0.45} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={g.floor} position={[0, 0, -0.165]}>
        <meshStandardMaterial map={plate} metalness={0.9} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>

      {/* Escape wheel peeks out beside the balance */}
      <mesh ref={escapeRef} geometry={beating.escape} position={[0.24, -0.24, -0.15]}>
        {steel}
      </mesh>

      <group position={[0, 0.02, -0.105]}>
        <group ref={balanceRef} scale={0.8}>
          <mesh geometry={beating.balance}>{gold}</mesh>
        </group>
        <mesh geometry={beating.hairspring} material={spring.material} position={[0, 0, 0.026]} scale={[0.85, 0.85, 1]} />
      </group>

      {/* Balance bridge, shock setting and ruby */}
      <mesh geometry={g.bridge} position={[0, 0, -0.058]}>
        <meshStandardMaterial color="#d5d9de" metalness={1} roughness={0.24} />
      </mesh>
      <group position={[0, 0.02, -0.034]}>
        <mesh geometry={g.collar}>{gold}</mesh>
        <mesh geometry={g.jewel} position={[0, 0, 0.003]}>
          <meshPhysicalMaterial color="#c0143f" emissive="#5a0820" metalness={0} roughness={0.08} clearcoat={1} clearcoatRoughness={0.03} />
        </mesh>
      </group>
      <group position={[-0.225, -0.235, -0.03]} rotation={[0, 0, 0.6]}>
        <mesh geometry={g.screw}>
          <meshStandardMaterial color="#2450a8" metalness={1} roughness={0.18} />
        </mesh>
        <mesh geometry={g.slot} position={[0, 0, 0.008]}>
          <meshBasicMaterial color="#05070b" />
        </mesh>
      </group>
    </group>
  );
};
