import React, { useMemo } from 'react';
import { createBraceletTexture, WatchFinish, WATCH_FINISHES } from './materials';
import { braceletGeometry } from './front';

interface WatchBraceletProps {
  finish?: WatchFinish;
  onCycleFinish?: () => void;
}

export const WatchBracelet: React.FC<WatchBraceletProps> = ({ finish = 'steel', onCycleFinish }) => {
  const mat = WATCH_FINISHES[finish] || WATCH_FINISHES.steel;

  // Procedural brushed satin texture
  const braceletMap = useMemo(() => createBraceletTexture(), []);

  const g = braceletGeometry();

  return (
    <group
      position={[0, 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onCycleFinish?.();
      }}
    >
      {/* Brushed outer links */}
      <mesh geometry={g.brushed}>
        <meshStandardMaterial map={braceletMap} metalness={1} roughness={mat.roughness * 1.8} color={mat.primary} />
      </mesh>
      {/* Mirror-polished centre links */}
      <mesh geometry={g.polished}>
        <meshStandardMaterial color={mat.accent} metalness={1} roughness={mat.roughness * 0.7} />
      </mesh>
      <mesh geometry={g.pins}>
        <meshStandardMaterial color="#f1f5f9" metalness={1} roughness={0.12} />
      </mesh>
      {/* Clasp emblem */}
      <mesh geometry={g.emblems}>
        <meshStandardMaterial color="#38bdf8" metalness={0.92} roughness={0.15} />
      </mesh>
    </group>
  );
};
