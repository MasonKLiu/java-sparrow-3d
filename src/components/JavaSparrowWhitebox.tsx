import { useEffect, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useBirdStore } from '../store/useBirdStore';
import type { BirdMorph } from '../utils/shareCage';

interface MorphPalette {
  body: string;
  head: string;
  cheek: string;
  wing: string;
  tail: string;
  beak: string;
  eyeRing: string;
}

const MORPH_PALETTES: Record<BirdMorph, MorphPalette> = {
  white: {
    body: '#faf8f5',
    head: '#ffffff',
    cheek: '#ffffff',
    wing: '#f2eee8',
    tail: '#ece8e1',
    beak: '#f27c8d',
    eyeRing: '#eb5e74',
  },
  sakura: {
    body: '#a3a7b0',
    head: '#26272b',
    cheek: '#fcfcfc',
    wing: '#868b96',
    tail: '#232428',
    beak: '#ee7587',
    eyeRing: '#e8536a',
  },
  silver: {
    body: '#d6dce3',
    head: '#8e96a3',
    cheek: '#ffffff',
    wing: '#c3cbd6',
    tail: '#7d8594',
    beak: '#f38c9a',
    eyeRing: '#ec687d',
  },
};

export function JavaSparrowWhitebox() {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);

  const morph = useBirdStore((s) => s.morph);
  const isPetting = useBirdStore((s) => s.isPetting);
  const setBehavior = useBirdStore((s) => s.setBehavior);
  const setIsPetting = useBirdStore((s) => s.setIsPetting);
  const petBird = useBirdStore((s) => s.petBird);
  const setModelMode = useBirdStore((s) => s.setModelMode);

  const posRef = useRef(new THREE.Vector3(0, 0, 0));
  const targetRef = useRef(new THREE.Vector3(0, 0, 0));
  const targetSeedIdRef = useRef<string | null>(null);
  const facingRef = useRef(0);
  const stateTimerRef = useRef(2.2);
  const peckTimerRef = useRef(0);
  const petTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setModelMode('whitebox');
    return () => {
      if (petTimeoutRef.current !== null) {
        window.clearTimeout(petTimeoutRef.current);
      }
    };
  }, [setModelMode]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    petBird();
    if (petTimeoutRef.current !== null) {
      window.clearTimeout(petTimeoutRef.current);
    }
    petTimeoutRef.current = window.setTimeout(() => {
      setIsPetting(false);
    }, 1800);
  };

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const store = useBirdStore.getState();

    // Prioritize millet seeds when present
    if (!store.isPetting && store.milletSeeds.length > 0) {
      const currentSeed = store.milletSeeds.find(
        (s) => s.id === targetSeedIdRef.current
      );
      const seed = currentSeed ?? store.milletSeeds[0];
      targetSeedIdRef.current = seed.id;
      targetRef.current.set(seed.position[0], 0, seed.position[2]);

      const dist = posRef.current.distanceTo(targetRef.current);
      if (dist > 0.14) {
        if (store.behavior !== 'Hop') setBehavior('Hop');
      } else {
        if (store.behavior !== 'Peck') {
          setBehavior('Peck');
          peckTimerRef.current = 0.75;
        }
      }
    } else if (!store.isPetting) {
      targetSeedIdRef.current = null;
      stateTimerRef.current -= delta;
      if (stateTimerRef.current <= 0) {
        const roll = Math.random();
        if (roll < 0.42) {
          setBehavior('Idle');
          stateTimerRef.current = 2.0 + Math.random() * 2.5;
        } else if (roll < 0.78) {
          const angle = Math.random() * Math.PI * 2;
          const radius = 0.25 + Math.random() * 0.75;
          targetRef.current.set(
            Math.cos(angle) * radius,
            0,
            Math.sin(angle) * radius
          );
          setBehavior('Hop');
          stateTimerRef.current = 2.5 + Math.random() * 1.5;
        } else {
          setBehavior('Mochi');
          stateTimerRef.current = 3.2 + Math.random() * 2.5;
        }
      }
    }

    const activeBehavior = useBirdStore.getState().behavior;
    let hopArc = 0;

    if (activeBehavior === 'Hop') {
      const dir = new THREE.Vector3().subVectors(targetRef.current, posRef.current);
      dir.y = 0;
      const dist = dir.length();
      if (dist > 0.05) {
        dir.normalize();
        const step = Math.min(dist, delta * 0.85);
        posRef.current.addScaledVector(dir, step);
        const desiredAngle = Math.atan2(dir.x, dir.z);
        const angleDiff =
          ((desiredAngle - facingRef.current + Math.PI * 3) % (Math.PI * 2)) -
          Math.PI;
        facingRef.current += angleDiff * Math.min(1, delta * 10);
        hopArc = Math.abs(Math.sin(t * 11)) * 0.085;
      } else if (!targetSeedIdRef.current) {
        setBehavior('Idle');
      }
    } else if (activeBehavior === 'Peck') {
      peckTimerRef.current -= delta;
      if (peckTimerRef.current <= 0 && targetSeedIdRef.current) {
        store.consumeMillet(targetSeedIdRef.current);
        targetSeedIdRef.current = null;
        setBehavior('Idle');
        stateTimerRef.current = 1.4;
      }
    }

    if (rootRef.current) {
      rootRef.current.position.set(
        posRef.current.x,
        posRef.current.y + hopArc,
        posRef.current.z
      );
      rootRef.current.rotation.y = facingRef.current;
    }

    // Mochi puff / squash & breathing
    if (bodyRef.current) {
      const isMochi = activeBehavior === 'Mochi' || isPetting;
      const targetScaleX = isMochi ? 1.2 : 1.0;
      const targetScaleY = isMochi ? 0.82 : 1.0 + Math.sin(t * 3.2) * 0.02;
      const targetScaleZ = isMochi ? 1.15 : 1.0;
      const targetBodyY = isMochi ? 0.125 : 0.185;

      bodyRef.current.scale.x = THREE.MathUtils.lerp(
        bodyRef.current.scale.x,
        targetScaleX,
        delta * 6
      );
      bodyRef.current.scale.y = THREE.MathUtils.lerp(
        bodyRef.current.scale.y,
        targetScaleY,
        delta * 6
      );
      bodyRef.current.scale.z = THREE.MathUtils.lerp(
        bodyRef.current.scale.z,
        targetScaleZ,
        delta * 6
      );
      bodyRef.current.position.y = THREE.MathUtils.lerp(
        bodyRef.current.position.y,
        targetBodyY,
        delta * 6
      );
    }

    // Head tilt / pecking motion
    if (headRef.current) {
      const targetPitch =
        activeBehavior === 'Peck'
          ? 0.55 + Math.abs(Math.sin(t * 18)) * 0.35
          : activeBehavior === 'Mochi'
            ? 0.08
            : Math.sin(t * 1.4) * 0.06;
      const targetRoll =
        activeBehavior === 'Idle' ? Math.sin(t * 1.9) * 0.16 : 0;

      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        targetPitch,
        delta * 10
      );
      headRef.current.rotation.z = THREE.MathUtils.lerp(
        headRef.current.rotation.z,
        targetRoll,
        delta * 6
      );
    }

    // Eye squint when petting / mochi
    const targetEyeScaleY = isPetting ? 0.22 : activeBehavior === 'Mochi' ? 0.65 : 1;
    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.scale.y = THREE.MathUtils.lerp(
        leftEyeRef.current.scale.y,
        targetEyeScaleY,
        delta * 10
      );
      rightEyeRef.current.scale.y = THREE.MathUtils.lerp(
        rightEyeRef.current.scale.y,
        targetEyeScaleY,
        delta * 10
      );
    }
  });

  const palette = MORPH_PALETTES[morph];

  return (
    <group
      ref={rootRef}
      name="JavaSparrow_Whitebox"
      onPointerDown={handlePointerDown}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Legs (Mesh_Legs) */}
      <group name="Mesh_Legs">
        {([-0.045, 0.045] as const).map((x, idx) => (
          <group key={idx} position={[x, 0.065, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.007, 0.006, 0.12, 8]} />
              <meshStandardMaterial color="#e8959d" roughness={0.6} />
            </mesh>
            {/* Three front toes + one back toe */}
            <mesh position={[0, -0.06, 0.025]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.004, 0.003, 0.05, 6]} />
              <meshStandardMaterial color="#e8959d" roughness={0.6} />
            </mesh>
            <mesh position={[-0.015, -0.06, 0.02]} rotation={[Math.PI / 2, 0, 0.35]}>
              <cylinderGeometry args={[0.0035, 0.0025, 0.04, 6]} />
              <meshStandardMaterial color="#e8959d" roughness={0.6} />
            </mesh>
            <mesh position={[0.015, -0.06, 0.02]} rotation={[Math.PI / 2, 0, -0.35]}>
              <cylinderGeometry args={[0.0035, 0.0025, 0.04, 6]} />
              <meshStandardMaterial color="#e8959d" roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.06, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.0035, 0.0025, 0.036, 6]} />
              <meshStandardMaterial color="#e8959d" roughness={0.6} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Body + Head + Wings + Tail */}
      <group ref={bodyRef} position={[0, 0.185, 0]}>
        {/* Pear-shaped Body (Mesh_Body with Sheen) */}
        <mesh
          name="Mesh_Body"
          castShadow
          receiveShadow
          scale={[0.95, 0.92, 1.25]}
        >
          <sphereGeometry args={[0.13, 24, 24]} />
          <meshPhysicalMaterial
            color={palette.body}
            roughness={0.78}
            sheen={0.85}
            sheenRoughness={0.65}
            sheenColor="#fff7f2"
          />
        </mesh>

        {/* Folded Wings */}
        {([-1, 1] as const).map((side) => (
          <mesh
            key={side}
            position={[side * 0.105, 0.01, -0.02]}
            rotation={[0.12, side * 0.12, side * -0.15]}
            scale={[0.35, 0.68, 1.15]}
            castShadow
          >
            <sphereGeometry args={[0.11, 16, 16]} />
            <meshPhysicalMaterial
              color={palette.wing}
              roughness={0.8}
              sheen={0.7}
              sheenColor="#ffffff"
            />
          </mesh>
        ))}

        {/* Tail */}
        <mesh
          position={[0, -0.015, -0.2]}
          rotation={[-0.28, 0, 0]}
          castShadow
        >
          <boxGeometry args={[0.065, 0.014, 0.17]} />
          <meshStandardMaterial color={palette.tail} roughness={0.82} />
        </mesh>

        {/* Head Assembly */}
        <group ref={headRef} position={[0, 0.125, 0.095]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.088, 22, 22]} />
            <meshPhysicalMaterial
              color={palette.head}
              roughness={0.76}
              sheen={0.85}
              sheenColor="#fff8f5"
            />
          </mesh>

          {/* Iconic Java Sparrow White Cheeks */}
          {([-1, 1] as const).map((side) => (
            <mesh
              key={side}
              position={[side * 0.068, -0.015, 0.015]}
              scale={[0.35, 0.65, 0.85]}
            >
              <sphereGeometry args={[0.055, 14, 14]} />
              <meshStandardMaterial color={palette.cheek} roughness={0.8} />
            </mesh>
          ))}

          {/* Glossy Black Eyes + Independent Pink Eye Rings (Mesh_Eyes) */}
          {([-1, 1] as const).map((side) => (
            <group
              key={side}
              name="Mesh_Eyes"
              position={[side * 0.074, 0.018, 0.036]}
              rotation={[0, side * 1.15, 0]}
            >
              <mesh>
                <torusGeometry args={[0.017, 0.0045, 10, 20]} />
                <meshStandardMaterial color={palette.eyeRing} roughness={0.45} />
              </mesh>
              <mesh ref={side < 0 ? leftEyeRef : rightEyeRef} position={[0, 0, 0.003]}>
                <sphereGeometry args={[0.015, 16, 16]} />
                <meshPhysicalMaterial
                  color="#0a0a0c"
                  roughness={0.05}
                  metalness={0.1}
                  clearcoat={1}
                />
              </mesh>
            </group>
          ))}

          {/* Waxy Conical Beak (Mesh_Beak with Clearcoat) */}
          <mesh
            name="Mesh_Beak"
            position={[0, -0.006, 0.105]}
            rotation={[Math.PI / 2 + 0.08, 0, 0]}
            castShadow
          >
            <coneGeometry args={[0.044, 0.095, 18]} />
            <meshPhysicalMaterial
              color={palette.beak}
              roughness={0.32}
              clearcoat={0.6}
              clearcoatRoughness={0.22}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
