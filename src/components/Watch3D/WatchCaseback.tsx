import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Caliber, CaliberGeometry, LAYOUT, buildCaliber, createCaliberMaterials } from './caliber';
import { beatAt } from './escapement';
import { horologyAudio } from '../../audio/soundEffects';

interface WatchCasebackProps {
  /** Building begins once the front is on screen, so it never delays it. */
  start: boolean;
  onReady: () => void;
  onOpenPoetByte?: () => void;
  onFlipToDial?: () => void;
}

type Parts = Caliber;

// Movement constants
const ROTOR_GRAVITY = 24; // Pendulum stiffness of the winding mass
const ROTOR_DRAG = 0.55; // Bearing drag, per second
const ROTOR_FRICTION = 0.35; // Constant friction that finally brings it to rest
const ROTOR_MAX_SPEED = 13;
const PHYSICS_STEP = 1 / 240;

const Screw: React.FC<Parts & { at: [number, number, number]; r: number; turn: number; blued?: boolean }> = ({
  g,
  m,
  at,
  r,
  turn,
  blued,
}) => (
  <group position={at} rotation={[0, 0, turn]} scale={r}>
    <mesh geometry={g.sink} material={m.slot} scale={0.86} position={[0, 0, 0.02]} />
    <mesh geometry={g.screwHead} material={blued ? m.blued : m.polished} position={[0, 0, 0.12]} />
    <mesh geometry={g.screwSlot} material={m.slot} position={[0, 0, 0.268]} />
  </group>
);

const Jewel: React.FC<Parts & { at: [number, number, number]; r: number }> = ({ g, m, at, r }) => (
  <group position={at} scale={r}>
    <mesh geometry={g.sink} material={m.goldPolished} />
    <mesh geometry={g.dome} material={m.ruby} scale={[1, 1, 0.22]} />
    <mesh geometry={g.disc} material={m.polished} scale={0.24} position={[0, 0, 0.24]} />
  </group>
);

/** Builds the movement in small slices, then reports when it can be shown. */
const WatchCaseback: React.FC<WatchCasebackProps> = (props) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const [geometry, setGeometry] = useState<CaliberGeometry | null>(null);
  const materials = useMemo(() => createCaliberMaterials(), []);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    if (props.start && scene.environment) {
      buildCaliber(gl, scene.environment, materials)
        .then((built) => {
          if (alive) setGeometry(built);
        })
        .catch((error) => {
          // A plain steel back is better than no watch at all
          console.error('Caliber could not be built', error);
          if (!alive) return;
          setFailed(true);
          props.onReady();
        });
    }
    return () => {
      alive = false;
    };
  }, [gl, scene, props.start]);

  return (
    <>
      {failed && (
        <mesh position={[0, 0, -0.215]} rotation={[0, Math.PI, 0]}>
          <circleGeometry args={[2.36, 64]} />
          <meshStandardMaterial color="#b9bec5" metalness={1} roughness={0.35} />
        </mesh>
      )}
      {/* Never drawn: puts these materials in the scene for the first shader compile */}
      <group visible={false}>
        {Object.values(materials).map(
          (material, i) =>
            material instanceof THREE.Material && (
              <mesh key={i} material={material} raycast={() => null}>
                <planeGeometry args={[0.01, 0.01]} />
              </mesh>
            )
        )}
      </group>
      {geometry && <Movement {...props} g={geometry} m={materials} />}
    </>
  );
};

export default WatchCaseback;

const Movement: React.FC<WatchCasebackProps & Parts> = ({ onFlipToDial, onReady, g, m }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

  const rootRef = useRef<THREE.Group>(null);
  const movementRef = useRef<THREE.Group>(null);
  const rotorRef = useRef<THREE.Group>(null);
  const ballsRef = useRef<THREE.Group>(null);
  const balanceRef = useRef<THREE.Group>(null);
  const forkRef = useRef<THREE.Group>(null);
  const escapeRef = useRef<THREE.Mesh>(null);
  const fourthRef = useRef<THREE.Mesh>(null);
  const thirdRef = useRef<THREE.Mesh>(null);
  const ratchetRef = useRef<THREE.Group>(null);
  const crownRef = useRef<THREE.Group>(null);
  const reductionRef = useRef<THREE.Group>(null);

  const parts = { g, m };

  // The shaders are normally compiled already; this only confirms it
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let alive = true;
    root.visible = false;
    gl.compileAsync(root, camera, scene).then(() => {
      if (!alive) return;
      root.visible = true;
      onReady();
    });
    return () => {
      alive = false;
    };
  }, []);

  // The crystal and ring take the clicks; skip hit-testing the detailed parts
  useEffect(() => {
    movementRef.current?.traverse((o) => {
      o.raycast = () => {};
    });
  }, []);

  const rotor = useRef({
    angle: 0.9,
    speed: 0,
    wound: 0,
    lastYaw: null as number | null,
    yawSpeed: 0,
    nextNudge: 2.5,
    nudgeLeft: 0,
    nudgeForce: 0,
  });
  const tmp = useMemo(
    () => ({ axis: new THREE.Vector3(), down: new THREE.Vector3(), q: new THREE.Quaternion() }),
    []
  );

  useFrame(({ clock, camera }, delta) => {
    if (!rootRef.current) return;
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const r = rotor.current;
    const { axis, down, q } = tmp;

    // ── How the watch is held, as the viewer sees it ──────────────────────
    rootRef.current.getWorldQuaternion(q);
    axis.set(0, 0, 1).applyQuaternion(q);
    down.copy(camera.position).normalize();
    if (movementRef.current) movementRef.current.visible = axis.dot(down) > -0.05; // Skip drawing it from the front

    axis.set(1, 0, 0).applyQuaternion(q).transformDirection(camera.matrixWorldInverse);
    const yaw = Math.atan2(axis.z, axis.x);
    down.set(0, -1, 0).transformDirection(camera.matrixWorld).applyQuaternion(q.invert());

    // Flipping or dragging the watch throws the rotor through its own inertia
    if (r.lastYaw !== null && dt > 0) {
      const turned = Math.atan2(Math.sin(yaw - r.lastYaw), Math.cos(yaw - r.lastYaw));
      const yawSpeed = THREE.MathUtils.lerp(r.yawSpeed, THREE.MathUtils.clamp(turned / dt, -15, 15), 0.35);
      r.speed += (yawSpeed - r.yawSpeed) * 0.8 * Math.cos(r.angle);
      r.yawSpeed = yawSpeed;
    }
    r.lastYaw = yaw;

    // Occasional wrist movement; now and then strong enough for a full turn
    r.nextNudge -= dt;
    if (r.nextNudge <= 0) {
      const strong = Math.random() < 0.35;
      r.nudgeLeft = 0.28;
      r.nudgeForce = (Math.random() < 0.5 ? -1 : 1) * (strong ? 46 : 18 + Math.random() * 12);
      r.nextNudge = 4 + Math.random() * 3.5;
    }
    const sway = Math.sin(t * 0.7) * 0.07 + Math.sin(t * 1.13 + 1) * 0.05;

    // ── Rotor: a damped pendulum, integrated in small fixed steps ─────────
    const before = r.angle;
    const steps = Math.max(1, Math.ceil(dt / PHYSICS_STEP));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      let torque = ROTOR_GRAVITY * (Math.sin(r.angle) * down.y + Math.cos(r.angle) * (down.x + sway));
      if (r.nudgeLeft > 0) {
        torque += r.nudgeForce;
        r.nudgeLeft -= h;
      }
      r.speed += (torque - r.speed * ROTOR_DRAG) * h;
      r.speed -= Math.sign(r.speed) * Math.min(Math.abs(r.speed), ROTOR_FRICTION * h);
      r.speed = THREE.MathUtils.clamp(r.speed, -ROTOR_MAX_SPEED, ROTOR_MAX_SPEED);
      r.angle += r.speed * h;
    }
    if (rotorRef.current) rotorRef.current.rotation.z = r.angle;
    if (ballsRef.current) ballsRef.current.rotation.z = r.angle * 0.5; // Balls roll at half speed

    // Both swing directions wind the barrel through the reduction wheel
    r.wound += Math.abs(r.angle - before) * 0.12;
    if (reductionRef.current) reductionRef.current.rotation.z = r.wound;
    if (ratchetRef.current) ratchetRef.current.rotation.z = -r.wound * (34 / 56);
    if (crownRef.current) crownRef.current.rotation.z = r.wound * (34 / 30);

    // ── Escapement: the train advances one step on every beat ─────────────
    const beat = beatAt(t);
    if (balanceRef.current) balanceRef.current.rotation.z = beat.balance;
    m.springTwist.value = beat.balance;
    if (escapeRef.current) escapeRef.current.rotation.z = beat.escape;
    if (forkRef.current) forkRef.current.rotation.z = -0.56 + beat.fork;
    if (fourthRef.current) fourthRef.current.rotation.z = (-beat.seconds * Math.PI * 2) / 60;
    if (thirdRef.current) thirdRef.current.rotation.z = (beat.seconds * Math.PI * 2) / 450;
  });

  return (
    <group
      ref={rootRef}
      position={[0, 0, -0.22]}
      rotation={[0, Math.PI, 0]}
      onClick={(e) => {
        e.stopPropagation();
        horologyAudio.playFlip();
        onFlipToDial?.();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'auto';
      }}
    >
      {/* 1. ENGRAVED STEEL CASEBACK RING */}
      <mesh geometry={g.rimBevel} material={m.polished} />
      <mesh geometry={g.ringFloor} material={m.recess} position={[0, 0, 0.004]} />
      <mesh geometry={g.ring} material={[m.ring, m.polished]} position={[0, 0, -0.009]} />
      <mesh geometry={g.glassLip} material={m.polished} />
      <mesh geometry={g.flange} material={m.flange} />

      {/* 2. AUTOMATIC MOVEMENT */}
      <group ref={movementRef}>
        <mesh geometry={g.mainplate} material={m.mainplate} position={[0, 0, -0.15]} />

        {/* Going train, partly hidden beneath the bridges */}
        <mesh ref={thirdRef} geometry={g.third} material={m.brass} position={[...LAYOUT.third, -0.143]} />
        <mesh ref={fourthRef} geometry={g.fourth} material={m.brass} position={[...LAYOUT.fourth, -0.138]} />
        <mesh ref={escapeRef} geometry={g.escape} material={m.steelWheel} position={[...LAYOUT.escape, -0.122]} />
        <Jewel {...parts} at={[...LAYOUT.escape, -0.108]} r={0.03} />
        <group ref={forkRef} position={[-0.3, 0.53, -0.128]}>
          <mesh geometry={g.fork} material={m.polished} />
        </group>

        {/* Bridges with Geneva stripes and polished chamfers */}
        {g.bridges.map((geometry, i) => (
          <mesh key={i} geometry={geometry} material={[m.bridge, m.polished]} position={[0, 0, -0.12]} />
        ))}

        {/* Winding wheels on top of the barrel bridge (top face at z = -0.08) */}
        <group ref={ratchetRef} position={[...LAYOUT.ratchet, -0.074]}>
          <mesh geometry={g.ratchet} material={[m.steelWheel, m.polished]} />
          <Screw {...parts} at={[0, 0, 0.018]} r={0.1} turn={0.5} blued />
        </group>
        <group ref={crownRef} position={[...LAYOUT.crown, -0.074]}>
          <mesh geometry={g.crown} material={[m.steelWheel, m.polished]} />
          <Screw {...parts} at={[0, 0, 0.018]} r={0.06} turn={1.2} blued />
        </group>
        <group ref={reductionRef} position={[...LAYOUT.reduction, -0.074]}>
          <mesh geometry={g.reduction} material={[m.brass, m.goldPolished]} />
          <Jewel {...parts} at={[0, 0, 0.019]} r={0.045} />
        </group>

        {/* Bridge screws and train jewels */}
        <Screw {...parts} at={[1.14, 0.6, -0.079]} r={0.065} turn={0.4} />
        <Screw {...parts} at={[1.12, -0.52, -0.079]} r={0.07} turn={2.2} />
        <Screw {...parts} at={[0.33, -1.18, -0.079]} r={0.065} turn={1.1} />
        <Screw {...parts} at={[-0.12, -1.2, -0.079]} r={0.065} turn={0.2} />
        <Screw {...parts} at={[-1.15, -0.36, -0.079]} r={0.07} turn={1.9} />
        <Jewel {...parts} at={[...LAYOUT.fourth, -0.079]} r={0.036} />
        <Jewel {...parts} at={[...LAYOUT.third, -0.079]} r={0.045} />
        <Jewel {...parts} at={[0.42, -0.42, -0.079]} r={0.045} />

        {/* Balance wheel, breathing hairspring and cock */}
        <group position={[...LAYOUT.balance, -0.122]}>
          <group ref={balanceRef}>
            <mesh geometry={g.balance} material={[m.goldPolished, m.goldPolished]} />
            {[25, 65, 115, 155, 205, 245, 295, 335].map((deg) => {
              const a = (deg * Math.PI) / 180;
              return (
                <mesh
                  key={deg}
                  geometry={g.timingScrew}
                  material={m.goldPolished}
                  position={[Math.cos(a) * 0.41, Math.sin(a) * 0.41, 0.013]}
                  rotation={[0, 0, a - Math.PI / 2]}
                />
              );
            })}
          </group>
          <mesh geometry={g.hairspring} material={m.hairspring} position={[0, 0, 0.036]} />
        </group>
        <mesh geometry={g.cock} material={[m.bridge, m.polished]} position={[0, 0, -0.07]} />
        <Screw {...parts} at={[-1.17, 0.27, -0.038]} r={0.075} turn={0.9} />

        {/* Regulator and shock-protected balance jewel */}
        <group position={[...LAYOUT.balance, -0.037]}>
          <mesh>
            <torusGeometry args={[0.108, 0.014, 8, 48]} />
            <primitive object={m.polished} attach="material" />
          </mesh>
          {[-8, 48].map((deg) => {
            const a = (deg * Math.PI) / 180;
            return (
              <group key={deg} rotation={[0, 0, a]}>
                <mesh position={[0.18, 0, 0]} material={m.polished}>
                  <boxGeometry args={[0.13, 0.034, 0.012]} />
                </mesh>
                <mesh position={[0.245, 0, 0.006]} rotation={[Math.PI / 2, 0, 0]} material={m.goldPolished}>
                  <cylinderGeometry args={[0.025, 0.025, 0.018, 20]} />
                </mesh>
              </group>
            );
          })}
          <mesh geometry={g.disc} material={m.frosted} scale={0.095} position={[0, 0, 0.002]} />
          <mesh geometry={g.dome} material={m.ruby} scale={[0.046, 0.046, 0.016]} position={[0, 0, 0.003]} />
          <mesh position={[0, 0, 0.008]} rotation={[0, 0, 0.6]} material={m.goldPolished}>
            <torusGeometry args={[0.062, 0.006, 6, 32, Math.PI * 1.6]} />
          </mesh>
        </group>

        {/* 3. WINDING ROTOR */}
        <group ref={rotorRef}>
          <mesh material={m.rotorShadow} position={[0, 0, -0.026]} renderOrder={1}>
            <planeGeometry args={[3, 3]} />
          </mesh>
          <mesh geometry={g.rotorBody} material={[m.rotor, m.polished]} position={[0, 0, -0.012]} />
          <mesh geometry={g.rotorRim} material={[m.goldRim, m.goldPolished]} position={[0, 0, -0.012]} />
          {[205, 270, 335].map((deg) => {
            const a = (deg * Math.PI) / 180;
            return (
              <mesh
                key={deg}
                geometry={g.dome}
                material={m.polished}
                scale={[0.03, 0.03, 0.006]}
                position={[Math.cos(a) * 1.18, Math.sin(a) * 1.18, 0.028]}
              />
            );
          })}
          {/* Outer bearing race turns with the rotor */}
          <mesh position={[0, 0, 0.004]} material={m.polished}>
            <torusGeometry args={[0.222, 0.018, 10, 64]} />
          </mesh>
        </group>

        {/* Ball bearing: fixed inner race, rolling balls, slotted centre screw */}
        <mesh geometry={g.disc} material={m.slot} scale={0.225} position={[0, 0, -0.02]} />
        <group ref={ballsRef} position={[0, 0, -0.004]}>
          {Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2;
            return (
              <mesh key={i} geometry={g.ball} material={m.polished} position={[Math.cos(a) * 0.178, Math.sin(a) * 0.178, 0]} />
            );
          })}
        </group>
        <mesh position={[0, 0, 0.002]} rotation={[Math.PI / 2, 0, 0]} material={m.frosted}>
          <cylinderGeometry args={[0.142, 0.15, 0.03, 48]} />
        </mesh>
        <Screw {...parts} at={[0, 0, 0.012]} r={0.085} turn={0.75} />
      </group>

      {/* 4. SAPPHIRE CRYSTAL */}
      <mesh geometry={g.crystal} material={m.crystal} renderOrder={2} />
    </group>
  );
};
