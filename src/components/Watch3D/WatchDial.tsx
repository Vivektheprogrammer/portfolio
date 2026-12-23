import React, { useMemo, useState, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { createDialTexture, createDialBumpMap, createDateTexture, withFonts } from './materials';
import { horologyAudio } from '../../audio/soundEffects';
import { dialGeometry } from './front';
import { OpenHeart } from './OpenHeart';
import { HOUR_SECTIONS } from '../../data/portfolioData';

interface WatchDialProps {
  selectedHour: number;
  onSelectHour: (hour: number) => void;
  activeMinute: number | null;
}

export const WatchDial: React.FC<WatchDialProps> = ({
  selectedHour,
  onSelectHour,
}) => {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const markerGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const inlayRefs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const baseRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const inlayTwelveRefs = useRef<THREE.MeshBasicMaterial | null>(null);
  const baseTwelveRefs = useRef<THREE.MeshStandardMaterial | null>(null);
  const whiteColor = useMemo(() => new THREE.Color('#ffffff'), []);
  const silverColor = useMemo(() => new THREE.Color('#f1f5f9'), []);
  const brightLumeColor = useMemo(() => new THREE.Color('#0b2545'), []); // Deep navy sapphire blending with bezel & dial

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    // Strictly one baton at a time rotating clockwise (12 -> 1 -> 2 ... -> 11) at a calm pace
    const progress = (t * 1.25) % 12;
    const step = Math.floor(progress);
    const activeHour = step === 0 ? 12 : step;
    const phase = progress - step; // 0..1 within this single baton's turn
    const singleBlink = Math.sin(phase * Math.PI); // Smooth light on/off for the active baton

    for (let h = 1; h <= 12; h++) {
      const isInteractiveActive = selectedHour === h || hoveredHour === h;
      const blink = !isInteractiveActive && h === activeHour ? singleBlink : 0;

      const grp = markerGroupRefs.current[h];
      if (grp) {
        const s = isInteractiveActive ? 1.12 : 1 + blink * 0.28;
        grp.scale.set(s, s, 1 + blink * 0.4);
        grp.position.z = 0.02 + blink * 0.045;
      }

      if (isInteractiveActive) continue;

      const inlay = inlayRefs.current[h];
      if (inlay) {
        inlay.color.copy(whiteColor).lerp(brightLumeColor, blink);
      }
      const base = baseRefs.current[h];
      if (base) {
        base.color.copy(silverColor).lerp(brightLumeColor, blink);
      }

      if (h === 12) {
        if (inlayTwelveRefs.current) {
          inlayTwelveRefs.current.color.copy(whiteColor).lerp(brightLumeColor, blink);
        }
        if (baseTwelveRefs.current) {
          baseTwelveRefs.current.color.copy(silverColor).lerp(brightLumeColor, blink);
        }
      }
    }
  });

  // Generate procedural textures once
  const dialMap = useMemo(() => withFonts(createDialTexture, ['900 54px Cinzel', 'bold 44px Outfit']), []);
  const dialBump = useMemo(() => createDialBumpMap(), []);

  // Current day of month for the date window
  const currentDay = useMemo(() => {
    return new Date().getDate().toString().padStart(2, '0');
  }, []);

  const dateMap = useMemo(
    () => withFonts(() => createDateTexture(currentDay), ['bold 125px Outfit']),
    [currentDay]
  );

  // 12 hour positions around the dial (0° at 12 o'clock, clockwise)
  const hourIndices = useMemo(() => {
    const items = [];
    for (let h = 1; h <= 12; h++) {
      // Angle: 12 is at 0 rad (top), 3 is at -PI/2 (right)
      const angle = -(h % 12) * (Math.PI / 6) + Math.PI / 2;
      const radius = 1.38; // Radius of hour indices
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      const rotZ = angle - Math.PI / 2;
      items.push({ hour: h, x, y, rotZ, angle });
    }
    return items;
  }, []);

  const g = dialGeometry();

  return (
    <group position={[0, 0, 0.12]}>
      {/* Main Textured Dial Base with Brand Plate and Horizontal Guilloché */}
      <mesh geometry={g.plate}>
        <meshStandardMaterial
          map={dialMap}
          bumpMap={dialBump}
          bumpScale={0.015}
          roughness={0.28}
          metalness={0.65}
          color="#ffffff"
        />
      </mesh>

      <OpenHeart />

      {/* Sloped flange between dial and crystal */}
      <mesh geometry={g.flange}>
        <meshStandardMaterial color="#31577d" metalness={1} roughness={0.3} side={THREE.DoubleSide} />
      </mesh>

      {/* Printed minute track */}
      <mesh geometry={g.hourMarks}>
        <meshBasicMaterial color="#f8fafc" />
      </mesh>
      <mesh geometry={g.minuteMarks}>
        <meshBasicMaterial color="#bae6fd" transparent opacity={0.6} />
      </mesh>

      {/* Date window at 3 o'clock, recessed in a bevelled frame */}
      <group position={[1.05, 0, 0]}>
        <mesh geometry={g.dateFrame} position={[0, 0, 0.004]}>
          <meshStandardMaterial color="#f1f5f9" metalness={1} roughness={0.12} />
        </mesh>
        <mesh position={[0, 0, 0.008]}>
          <planeGeometry args={[0.32, 0.24]} />
          <meshBasicMaterial map={dateMap} />
        </mesh>
      </group>

      {/* 12 Hour Markers & Interactive Hit Targets */}
      {hourIndices.map(({ hour, x, y, rotZ }) => {
        const isSelected = selectedHour === hour;
        const isHovered = hoveredHour === hour;
        const isTwelve = hour === 12;
        const isThree = hour === 3;

        // At 3 o'clock, we have the date window, so marker is shorter
        const baton = isTwelve ? g.batons.twelve : isThree ? g.batons.three : g.batons.regular;
        const markerX = isThree ? x + 0.18 : x;

        return (
          <group
            key={`hour-marker-${hour}`}
            ref={(el) => {
              markerGroupRefs.current[hour] = el;
            }}
            position={[markerX, y, 0.02]}
            rotation={[0, 0, rotZ]}
            onClick={(e) => {
              e.stopPropagation();
              horologyAudio.playMarkerSelect();
              onSelectHour(hour);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredHour(hour);
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredHour(null);
              document.body.style.cursor = 'auto';
            }}
          >
            {/* 3D Applied Silver Index Base */}
            <mesh geometry={baton.body} position={[0, 0, 0.008]}>
              <meshStandardMaterial
                ref={(el) => {
                  baseRefs.current[hour] = el;
                }}
                color={
                  isSelected
                    ? '#38bdf8'
                    : isHovered
                    ? '#7dd3fc'
                    : '#f1f5f9'
                }
                metalness={1}
                roughness={0.12}
              />
            </mesh>

            {/* Inlay Channel */}
            <mesh geometry={baton.lume} position={[0, 0, 0.034]}>
              <meshBasicMaterial
                ref={(el) => {
                  inlayRefs.current[hour] = el;
                }}
                color={
                  isSelected
                    ? '#38bdf8'
                    : isHovered
                    ? '#a5f3fc'
                    : '#ffffff'
                }
              />
            </mesh>

            {/* If 12 o'clock, add second parallel baton for authentic luxury watch style */}
            {isTwelve && (
              <group position={[0.1, 0, 0]}>
                <mesh geometry={baton.body} position={[0, 0, 0.008]}>
                  <meshStandardMaterial
                    ref={baseTwelveRefs}
                    color={isSelected ? '#38bdf8' : isHovered ? '#7dd3fc' : '#f1f5f9'}
                    metalness={1}
                    roughness={0.12}
                  />
                </mesh>
                <mesh geometry={baton.lume} position={[0, 0, 0.034]}>
                  <meshBasicMaterial
                    ref={inlayTwelveRefs}
                    color={isSelected ? '#38bdf8' : isHovered ? '#a5f3fc' : '#ffffff'}
                  />
                </mesh>
              </group>
            )}

            {/* Large Invisible Hit Sphere for reliable touch & mouse clicking */}
            <mesh position={[0, 0, 0.02]} visible={false}>
              <sphereGeometry args={[0.26, 8, 8]} />
              <meshBasicMaterial transparent opacity={0} />
            </mesh>
          </group>
        );
      })}

      {/* Outer Hover Tooltip (placed outside the bezel so it never covers the watch) */}
      {hoveredHour !== null && (() => {
        const item = hourIndices.find((i) => i.hour === hoveredHour);
        if (!item) return null;
        const rOut = 2.85;
        const tx = Math.cos(item.angle) * rOut;
        const ty = Math.sin(item.angle) * rOut;
        return (
          <Html position={[tx, ty, 0.22]} center distanceFactor={10} style={{ pointerEvents: 'none' }}>
            <div
              style={{
                background: 'rgba(6, 12, 24, 0.94)',
                border: '1px solid rgba(56, 189, 248, 0.6)',
                borderRadius: '8px',
                padding: '0.28rem 0.6rem',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.85)',
                whiteSpace: 'nowrap',
                backdropFilter: 'blur(10px)',
              }}
            >
              <div className="font-mono" style={{ fontSize: '0.68rem', fontWeight: 700, color: '#38bdf8' }}>
                {hoveredHour.toString().padStart(2, '0')} · {HOUR_SECTIONS[hoveredHour]?.label}
              </div>
            </div>
          </Html>
        );
      })()}
    </group>
  );
};
