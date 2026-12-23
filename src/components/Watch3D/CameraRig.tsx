import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

interface CameraRigProps {
  canOrbitBehind: boolean;
  selectedHour: number;
  isCasebackView: boolean;
  isDrawerOpen: boolean;
  isTechOpen?: boolean;
  isMobile: boolean;
  crownPosition?: number;
}

/** Where the camera settles for each layout; the scene also starts here. */
export const restingPosition = (isMobile: boolean, isDrawerOpen: boolean, isTechOpen: boolean): [number, number, number] => {
  if (isMobile) return [0, isDrawerOpen || isTechOpen ? -1.9 : 0, 7.6];
  if (isDrawerOpen) return [1.5, 0, 6.6];
  // Keeps the watch clear of the right-side TechnologyInspector
  if (isTechOpen) return [1.2, 0, 6.6];
  return [0, 0, 6.4];
};

export const CameraRig: React.FC<CameraRigProps> = ({
  canOrbitBehind,
  selectedHour,
  isCasebackView,
  isDrawerOpen,
  isTechOpen = false,
  isMobile,
  crownPosition = 0,
}) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const isUserInteracting = useRef(false);
  const isTransitioning = useRef(true);

  // Target camera position calculations on programmatic section change
  const targetPos = useRef(new THREE.Vector3(0, 0, isMobile ? 7.6 : 6.4));
  const targetLookAt = useRef(new THREE.Vector3(0, 0, 0));

  const [initialTarget] = useState(() => {
    const [x, y] = restingPosition(isMobile, isDrawerOpen, isTechOpen);
    return new THREE.Vector3(x, y, 0);
  });

  useEffect(() => {
    isTransitioning.current = true;
    const [x, y, z] = restingPosition(isMobile, isDrawerOpen, isTechOpen);
    targetPos.current.set(x, y, z);
    targetLookAt.current.set(x, y, 0);
  }, [selectedHour, isDrawerOpen, isTechOpen, isMobile, isCasebackView, crownPosition]);

  useFrame((_, delta) => {
    // Only reposition when a programmatic chapter/view change is active
    if (isTransitioning.current && !isUserInteracting.current && controlsRef.current) {
      const lerpSpeed = Math.min(delta * 2.8, 0.12);
      camera.position.lerp(targetPos.current, lerpSpeed);
      controlsRef.current.target.lerp(targetLookAt.current, lerpSpeed);
      controlsRef.current.update();

      // Once arrived at target, release control so user has total orbit freedom
      if (
        camera.position.distanceTo(targetPos.current) < 0.06 &&
        controlsRef.current.target.distanceTo(targetLookAt.current) < 0.06
      ) {
        isTransitioning.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      target={initialTarget}
      enablePan={false}
      enableZoom={crownPosition === 0}
      enableRotate={crownPosition === 0}
      minDistance={3.0}
      maxDistance={12.0}
      // Dragging round the back is held until the movement is ready
      minAzimuthAngle={canOrbitBehind ? -Infinity : -1.3}
      maxAzimuthAngle={canOrbitBehind ? Infinity : 1.3}
      minPolarAngle={0.05}
      maxPolarAngle={Math.PI - 0.05}
      dampingFactor={0.07}
      enableDamping={true}
      rotateSpeed={isMobile ? 1.2 : 0.9}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      onStart={() => {
        isUserInteracting.current = true;
        isTransitioning.current = false; // Give full freedom to user's drag
      }}
      onEnd={() => {
        isUserInteracting.current = false;
      }}
    />
  );
};

