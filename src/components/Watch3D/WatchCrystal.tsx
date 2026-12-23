import React from 'react';
import { crystalGeometry } from './front';

const noRaycast = () => null;

export const WatchCrystal: React.FC = () => (
  <mesh position={[0, 0, 0.264]} geometry={crystalGeometry()} raycast={noRaycast} renderOrder={5}>
    <meshStandardMaterial color="#dbeafe" metalness={1} roughness={0.03} transparent opacity={0.06} depthWrite={false} />
  </mesh>
);
