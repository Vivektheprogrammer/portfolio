import React, { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { WatchModel } from './WatchModel';
import { CameraRig, restingPosition } from './CameraRig';
import { createStudioEnvironment } from './studio';

import { WatchFinish, fontsLoaded } from './materials';

interface WatchSceneProps {
  selectedHour: number;
  onSelectHour: (hour: number) => void;
  selectedMinute: number | null;
  onSelectMinute: (minute: number) => void;
  isRealTime: boolean;
  onToggleRealTime: () => void;
  isCasebackView: boolean;
  onFlipToCaseback?: () => void;
  isDrawerOpen: boolean;
  isTechOpen?: boolean;
  isMobile: boolean;
  onOpenPoetByte?: () => void;
  isExploded?: boolean;
  isMatrixMode?: boolean;
  isTurbo?: boolean;
  crownPosition?: number;
  onCycleCrown?: () => void;
  finish?: WatchFinish;
  onChangeFinish?: (finish: WatchFinish) => void;
  onCycleFinish?: () => void;
}

/** Softbox reflections for every metal surface. */
const Studio: React.FC = () => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const env = createStudioEnvironment(gl);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.75;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);
  return null;
};

const LONGEST_WAIT = 12000;

/** Shows the complete front in one go, once its parts, shaders and lettering are ready. */
const Reveal: React.FC<{ onReady: () => void; scale: number; children: React.ReactNode }> = ({
  onReady,
  scale,
  children,
}) => {
  const { gl, scene, camera } = useThree();
  const [frontReady, setFrontReady] = useState(false);
  const [waitedEnough, setWaitedEnough] = useState(false);
  const show = frontReady || waitedEnough;

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => setWaitedEnough(true), LONGEST_WAIT);
    Promise.all([gl.compileAsync(scene, camera), fontsLoaded(['900 54px Cinzel', 'bold 52px Outfit'])]).then(() => {
      if (alive) setFrontReady(true);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  // Fade in only after a complete frame has been drawn
  const reported = useRef(false);
  useFrame(() => {
    if (!show || reported.current) return;
    reported.current = true;
    requestAnimationFrame(onReady);
  });

  return (
    <group scale={scale} visible={show}>
      {children}
    </group>
  );
};

export const WatchScene: React.FC<WatchSceneProps> = ({
  selectedHour,
  onSelectHour,
  selectedMinute,
  onSelectMinute,
  isRealTime,
  onToggleRealTime,
  isCasebackView,
  onFlipToCaseback,
  isDrawerOpen,
  isTechOpen = false,
  isMobile,
  onOpenPoetByte,
  isExploded = false,
  isMatrixMode = false,
  isTurbo = false,
  crownPosition = 0,
  onCycleCrown = () => {},
  finish = 'steel',
  onChangeFinish = () => {},
  onCycleFinish = () => {},
}) => {
  const [isCaliberReady, setIsCaliberReady] = useState(false);
  const [isShown, setIsShown] = useState(false);
  const [start] = useState(() => restingPosition(isMobile, isDrawerOpen, isTechOpen));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'absolute',
        inset: 0,
        opacity: isShown ? 1 : 0,
        transition: 'opacity 0.5s ease-out',
      }}
    >
      <Canvas
        camera={{ position: start, fov: isMobile ? 50 : 42 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: true,
        }}
        dpr={typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1}
      >
        {/* Local studio lighting keeps the first watch render independent of a remote HDRI asset. */}
        {/* Ambient & Studio Lights */}
        <ambientLight intensity={isMatrixMode ? 0.05 : 0.65} color={isMatrixMode ? '#001a0a' : '#0f172a'} />
        
        {/* Key Front Studio Spotlight */}
        <directionalLight
          position={[5, 8, 7]}
          intensity={isMatrixMode ? 0.1 : 2.2}
          color="#ffffff"
          castShadow
        />

        {/* Front Dial Rim Light */}
        <directionalLight
          position={[-6, 4, 3]}
          intensity={isMatrixMode ? 0.05 : 1.4}
          color={isCasebackView ? '#e0ecff' : '#a9d8f7'} // Close to neutral, so gold and steel keep their colour
        />

        {/* Front Fill Light */}
        <pointLight
          position={[0, -5, 4]}
          intensity={isMatrixMode ? 0.05 : 0.8}
          color="#93c5fd"
        />

        {/* REAR STUDIO LIGHTS FOR HYPER-REALISTIC CASEBACK & ROTOR */}
        {/* Key Rear Spotlight (Illuminating Caliber Bridges & Wrench Notches) */}
        <directionalLight
          position={[0, 6, -8]}
          intensity={isMatrixMode ? 0.1 : 2.6}
          color="#ffffff"
        />

        {/* Rear Gold Specular Light (Illuminating 24K Gold Rotor & Balance Wheel) */}
        <pointLight
          position={[4, 3, -6]}
          intensity={isMatrixMode ? 0.05 : 2.0}
          color="#fbbf24"
        />

        {/* Rear Cyan Rim Light (Illuminating AR Sapphire Crystal & Blued Screws) */}
        <pointLight
          position={[-4, -3, -6]}
          intensity={isMatrixMode ? 0.05 : 1.6}
          color="#38bdf8"
        />

        {/* Rear Bottom Fill */}
        <directionalLight
          position={[0, -6, -5]}
          intensity={isMatrixMode ? 0.05 : 1.2}
          color="#cbd5e1"
        />


        <Studio />
        <Suspense fallback={null}>
          <Reveal scale={isMobile ? 0.44 : 0.52} onReady={() => setIsShown(true)}>
            <WatchModel
              selectedHour={selectedHour}
              onSelectHour={onSelectHour}
              selectedMinute={selectedMinute}
              onSelectMinute={onSelectMinute}
              isRealTime={isRealTime}
              onToggleRealTime={onToggleRealTime}
              isCasebackView={isCasebackView}
              onFlipToCaseback={onFlipToCaseback}
              onOpenPoetByte={onOpenPoetByte}
              isExploded={isExploded}
              isMatrixMode={isMatrixMode}
              isTurbo={isTurbo}
              crownPosition={crownPosition}
              onCycleCrown={onCycleCrown}
              finish={finish}
              onChangeFinish={onChangeFinish}
              onCycleFinish={onCycleFinish}
              isFrontShown={isShown}
              isCaliberReady={isCaliberReady}
              onCaliberReady={() => setIsCaliberReady(true)}
            />
          </Reveal>

          <CameraRig
            canOrbitBehind={isCaliberReady}
            selectedHour={selectedHour}
            isCasebackView={isCasebackView}
            isDrawerOpen={isDrawerOpen}
            isTechOpen={isTechOpen}
            isMobile={isMobile}
            crownPosition={crownPosition}
          />
        </Suspense>
      </Canvas>
    </div>
  );
};
