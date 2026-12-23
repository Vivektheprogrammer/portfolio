import React from 'react';
import { WatchFinish, WATCH_FINISHES } from './materials';
import { caseGeometry } from './front';

interface WatchCaseProps {
  finish?: WatchFinish;
  onCycleFinish?: () => void;
}

export const WatchCase: React.FC<WatchCaseProps> = ({ finish = 'steel', onCycleFinish }) => {
  const mat = WATCH_FINISHES[finish] || WATCH_FINISHES.steel;
  const g = caseGeometry();

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onCycleFinish?.();
      }}
    >
      {/* Mirror-polished shoulder catches the light around the brushed flank */}
      <mesh geometry={g.polished}>
        <meshStandardMaterial color={mat.accent} metalness={1} roughness={mat.roughness * 0.6} side={2} />
      </mesh>
      <mesh geometry={g.brushed}>
        <meshStandardMaterial color={mat.primary} metalness={1} roughness={mat.roughness * 2} side={2} />
      </mesh>
      <mesh geometry={g.back}>
        <meshStandardMaterial color={mat.secondary} metalness={1} roughness={mat.roughness * 1.5} side={2} />
      </mesh>
      <mesh geometry={g.lugs}>
        <meshStandardMaterial color={mat.primary} metalness={1} roughness={mat.roughness * 1.5} />
      </mesh>
      <mesh geometry={g.guards}>
        <meshStandardMaterial color={mat.accent} metalness={1} roughness={mat.roughness} />
      </mesh>
    </group>
  );
};
