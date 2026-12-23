import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { handsGeometry } from './front';

interface WatchHandsProps {
  selectedHour: number;
  selectedMinute: number | null;
  isRealTime?: boolean;
  isTurbo?: boolean;
  crownPosition?: number;
}

export const WatchHands: React.FC<WatchHandsProps> = ({
  selectedHour,
  selectedMinute,
  isRealTime = true,
  isTurbo = false,
  crownPosition = 0,
}) => {
  const hourHandRef = useRef<THREE.Group>(null);
  const minuteHandRef = useRef<THREE.Group>(null);
  const secondHandRef = useRef<THREE.Group>(null);
  const hourShadowRef = useRef<THREE.Mesh>(null);
  const minuteShadowRef = useRef<THREE.Mesh>(null);
  const secondShadowRef = useRef<THREE.Mesh>(null);
  const started = useRef(false);
  const turboAccumulator = useRef<number>(0);

  useFrame((_, delta) => {
    if (isTurbo) {
      turboAccumulator.current -= delta * 16;
      if (secondHandRef.current) secondHandRef.current.rotation.z = turboAccumulator.current;
      if (minuteHandRef.current) minuteHandRef.current.rotation.z = turboAccumulator.current / 60;
      if (hourHandRef.current) hourHandRef.current.rotation.z = turboAccumulator.current / 720;
      return;
    }

    const now = new Date();
    const liveSeconds = now.getSeconds() + now.getMilliseconds() / 1000;
    const liveMinutes = now.getMinutes() + liveSeconds / 60;
    const liveHours = (now.getHours() % 12) + liveMinutes / 60;

    let targetHourAngle: number;
    let targetMinuteAngle: number;
    let targetSecondAngle: number = -(liveSeconds / 60) * Math.PI * 2;

    if (crownPosition === 2) {
      // 2nd Pull: Profile Chapters & Time setting mode
      targetHourAngle = -(selectedHour / 12) * Math.PI * 2;
      targetMinuteAngle = -(selectedHour * 5 / 60) * Math.PI * 2;
    } else if (crownPosition === 1) {
      // 1st Pull: Material Finish setting (hands maintain current hour or live time)
      targetHourAngle = !isRealTime ? -(selectedHour / 12) * Math.PI * 2 : -(liveHours / 12) * Math.PI * 2;
      targetMinuteAngle = !isRealTime ? -(selectedHour * 5 / 60) * Math.PI * 2 : -(liveMinutes / 60) * Math.PI * 2;
    } else if (!isRealTime) {
      targetHourAngle = -(selectedHour / 12) * Math.PI * 2;
      targetMinuteAngle = selectedMinute !== null ? -(selectedMinute / 60) * Math.PI * 2 : -(selectedHour * 5 / 60) * Math.PI * 2;
    } else {
      // Real-time live clock
      targetHourAngle = -(liveHours / 12) * Math.PI * 2;
      targetMinuteAngle = -(liveMinutes / 60) * Math.PI * 2;
    }

    // Start on the correct time rather than sweeping there from 12
    const lerpFactor = started.current ? Math.min(delta * 9, 0.38) : 1;
    started.current = true;

    if (hourHandRef.current) {
      let currentZ = hourHandRef.current.rotation.z;
      const diff = ((targetHourAngle - currentZ + Math.PI) % (Math.PI * 2)) - Math.PI;
      hourHandRef.current.rotation.z = currentZ + diff * lerpFactor;
    }

    if (minuteHandRef.current) {
      let currentZ = minuteHandRef.current.rotation.z;
      const diff = ((targetMinuteAngle - currentZ + Math.PI) % (Math.PI * 2)) - Math.PI;
      minuteHandRef.current.rotation.z = currentZ + diff * lerpFactor;
    }

    if (secondHandRef.current) {
      secondHandRef.current.rotation.z = targetSecondAngle;
    }
  });

  useFrame(() => {
    if (hourShadowRef.current && hourHandRef.current) hourShadowRef.current.rotation.z = hourHandRef.current.rotation.z;
    if (minuteShadowRef.current && minuteHandRef.current) minuteShadowRef.current.rotation.z = minuteHandRef.current.rotation.z;
    if (secondShadowRef.current && secondHandRef.current) secondShadowRef.current.rotation.z = secondHandRef.current.rotation.z;
  });

  const g = handsGeometry();

  return (
    <group position={[0, 0, 0.145]}>
      {/* Soft shadows fall on the dial, always away from the light */}
      <group position={[0.022, -0.032, -0.02]}>
        {([
          [hourShadowRef, g.hour.body],
          [minuteShadowRef, g.minute.body],
          [secondShadowRef, g.second],
        ] as const).map(([ref, geometry], i) => (
          <mesh key={i} ref={ref} geometry={geometry} scale={[1, 1, 0.01]} position={[0, 0, i * 0.0006]}>
            <meshBasicMaterial color="#021322" transparent opacity={0.32} depthWrite={false} />
          </mesh>
        ))}
      </group>

      <group ref={hourHandRef} position={[0, 0, 0.012]}>
        <mesh geometry={g.hour.body}>
          <meshStandardMaterial color="#e8edf3" metalness={1} roughness={0.14} />
        </mesh>
        <mesh geometry={g.hour.lume}>
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>

      <group ref={minuteHandRef} position={[0, 0, 0.042]}>
        <mesh geometry={g.minute.body}>
          <meshStandardMaterial color="#f1f5f9" metalness={1} roughness={0.12} />
        </mesh>
        <mesh geometry={g.minute.lume}>
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>

      {/* Slender seconds hand with an open counterweight */}
      <group ref={secondHandRef} position={[0, 0, 0.07]}>
        <mesh geometry={g.second}>
          <meshStandardMaterial color="#e0f2fe" metalness={0.6} roughness={0.2} emissive="#38bdf8" emissiveIntensity={0.35} />
        </mesh>
      </group>

      {/* Stepped cap set with a sapphire */}
      <group position={[0, 0, 0.064]}>
        <mesh geometry={g.cap}>
          <meshStandardMaterial color="#f8fafc" metalness={1} roughness={0.1} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={g.jewel} position={[0, 0, 0.044]}>
          <meshPhysicalMaterial color="#1668d6" emissive="#0a3f9c" emissiveIntensity={0.5} metalness={0} roughness={0.08} clearcoat={1} clearcoatRoughness={0.03} />
        </mesh>
      </group>
    </group>
  );
};
