import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { SkeletonUtils } from 'three-stdlib';
import * as THREE from 'three';
import { useBirdStore } from '../store/useBirdStore';

const MODEL_URL = './models/java_sparrow.glb';
const CROSSFADE_SEC = 0.25;

function upgradeStandardToPhysical(
  mat: THREE.Material,
  overrides: THREE.MeshPhysicalMaterialParameters
): THREE.MeshPhysicalMaterial {
  if (mat instanceof THREE.MeshPhysicalMaterial) {
    Object.assign(mat, overrides);
    mat.needsUpdate = true;
    return mat;
  }

  const base = mat instanceof THREE.MeshStandardMaterial ? mat : null;
  const physical = new THREE.MeshPhysicalMaterial({
    name: mat.name,
    color: base ? base.color.clone() : new THREE.Color('#ffffff'),
    map: base?.map ?? null,
    normalMap: base?.normalMap ?? null,
    normalScale: base?.normalScale?.clone(),
    roughnessMap: base?.roughnessMap ?? null,
    metalnessMap: base?.metalnessMap ?? null,
    aoMap: base?.aoMap ?? null,
    roughness: base?.roughness ?? 0.78,
    metalness: base?.metalness ?? 0.0,
    ...overrides,
  });
  return physical;
}

export function JavaSparrowGLB() {
  const groupRef = useRef<THREE.Group>(null);
  const bodyMeshRef = useRef<THREE.Mesh | null>(null);
  const morphMeshesRef = useRef<THREE.Mesh[]>([]);

  const { scene, animations } = useGLTF(MODEL_URL);

  // Clone skeleton-safe instance for future multi-bird support (Pre-flight Rule 6)
  const clonedScene = useMemo(() => SkeletonUtils.clone(scene), [scene]);
  const { actions } = useAnimations(animations, groupRef);

  const morph = useBirdStore((s) => s.morph);
  const behavior = useBirdStore((s) => s.behavior);
  const isPetting = useBirdStore((s) => s.isPetting);
  const setBehavior = useBirdStore((s) => s.setBehavior);
  const setIsPetting = useBirdStore((s) => s.setIsPetting);
  const petBird = useBirdStore((s) => s.petBird);
  const setModelMode = useBirdStore((s) => s.setModelMode);

  const posRef = useRef(new THREE.Vector3(0, 0, 0));
  const targetRef = useRef(new THREE.Vector3(0, 0, 0));
  const targetSeedIdRef = useRef<string | null>(null);
  const facingRef = useRef(0);
  const stateTimerRef = useRef(2.5);
  const peckTimerRef = useRef(0);
  const petTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setModelMode('glb');
    return () => {
      if (petTimeoutRef.current !== null) {
        window.clearTimeout(petTimeoutRef.current);
      }
    };
  }, [setModelMode]);

  // Apply PBR material contract upgrades once clonedScene is mounted
  useEffect(() => {
    const morphTargets: THREE.Mesh[] = [];
    bodyMeshRef.current = null;

    clonedScene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;

      if (obj.morphTargetDictionary && obj.morphTargetInfluences) {
        morphTargets.push(obj);
      }

      const rawMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!rawMat) return;

      if (obj.name === 'Mesh_Body') {
        bodyMeshRef.current = obj;
        obj.material = upgradeStandardToPhysical(rawMat, {
          roughness: 0.78,
          metalness: 0.0,
          sheen: 0.85,
          sheenRoughness: 0.65,
          sheenColor: new THREE.Color('#fff7f2'),
        });
      } else if (obj.name === 'Mesh_Beak') {
        obj.material = upgradeStandardToPhysical(rawMat, {
          roughness: 0.32,
          clearcoat: 0.6,
          clearcoatRoughness: 0.22,
        });
      } else if (obj.name === 'Mesh_Eyes' || obj.name.startsWith('Mesh_Eyes_')) {
        const isRing = rawMat.name.toLowerCase().includes('ring');
        obj.material = upgradeStandardToPhysical(
          rawMat,
          isRing
            ? {
                roughness: 0.42,
                metalness: 0.0,
                clearcoat: 0.25,
              }
            : {
                roughness: 0.05,
                metalness: 0.1,
                clearcoat: 1.0,
                clearcoatRoughness: 0.05,
              }
        );
      } else if (obj.name === 'Mesh_FeatherCards') {
        const cardMat = rawMat.clone();
        if (
          cardMat instanceof THREE.MeshStandardMaterial ||
          cardMat instanceof THREE.MeshPhysicalMaterial
        ) {
          cardMat.alphaTest = 0.35;
          cardMat.side = THREE.DoubleSide;
          cardMat.transparent = false;
          cardMat.needsUpdate = true;
        }
        obj.material = cardMat;
      }
    });

    morphMeshesRef.current = morphTargets;
  }, [clonedScene]);

  // Dynamically swap external morph texture (Pre-flight Rule 4: flipY = false, SRGBColorSpace)
  useEffect(() => {
    const bodyMesh = bodyMeshRef.current;
    if (!bodyMesh) return;
    const mat = bodyMesh.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;

    let cancelled = false;
    const loader = new THREE.TextureLoader();
    const texUrl = `./textures/morph_${morph}.webp`;
    const normalUrl = './textures/feather_normal.webp';

    loader.load(
      texUrl,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        mat.map = tex;
        mat.needsUpdate = true;
      },
      undefined,
      () => {
        // Optional external texture not present yet; keep embedded GLB albedo
      }
    );

    if (!mat.normalMap) {
      loader.load(
        normalUrl,
        (normalTex) => {
          if (cancelled) {
            normalTex.dispose();
            return;
          }
          normalTex.flipY = false;
          normalTex.colorSpace = THREE.NoColorSpace;
          normalTex.needsUpdate = true;
          mat.normalMap = normalTex;
          mat.normalScale = new THREE.Vector2(0.55, 0.55);
          mat.needsUpdate = true;
        },
        undefined,
        () => {
          // Optional feather normal map not present yet
        }
      );
    }

    return () => {
      cancelled = true;
    };
  }, [morph, clonedScene]);

  // Crossfade skeletal animations by FSM behavior
  useEffect(() => {
    const nextAction = actions[behavior] ?? actions.Idle;
    if (!nextAction) return;

    Object.values(actions).forEach((action) => {
      if (action && action !== nextAction && action.isRunning()) {
        action.fadeOut(CROSSFADE_SEC);
      }
    });

    nextAction.reset().fadeIn(CROSSFADE_SEC).play();
  }, [actions, behavior]);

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

    // Autonomous FSM & millet-seeking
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
      } else if (store.behavior !== 'Peck') {
        setBehavior('Peck');
        peckTimerRef.current = 0.75;
      }
    } else if (!store.isPetting) {
      targetSeedIdRef.current = null;
      stateTimerRef.current -= delta;
      if (stateTimerRef.current <= 0) {
        const roll = Math.random();
        if (roll < 0.42) {
          setBehavior('Idle');
          stateTimerRef.current = 2.2 + Math.random() * 2.5;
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
        hopArc = Math.abs(Math.sin(t * 11)) * 0.06;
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

    if (groupRef.current) {
      groupRef.current.position.set(
        posRef.current.x,
        posRef.current.y + hopArc,
        posRef.current.z
      );
      groupRef.current.rotation.y = facingRef.current;
    }

    // Smooth morph target interpolation (Mochi_Puff & Eye_Close)
    const targetMochi = activeBehavior === 'Mochi' || isPetting ? 1 : 0;
    const targetEyeClose = isPetting ? 1 : activeBehavior === 'Mochi' ? 0.45 : 0;

    for (const mesh of morphMeshesRef.current) {
      const dict = mesh.morphTargetDictionary;
      const influences = mesh.morphTargetInfluences;
      if (!dict || !influences) continue;

      if (dict.Mochi_Puff !== undefined) {
        const idx = dict.Mochi_Puff;
        influences[idx] = THREE.MathUtils.lerp(
          influences[idx],
          targetMochi,
          delta * 6
        );
      }
      if (dict.Eye_Close !== undefined) {
        const idx = dict.Eye_Close;
        influences[idx] = THREE.MathUtils.lerp(
          influences[idx],
          targetEyeClose,
          delta * 10
        );
      }
    }
  });

  return (
    <group
      ref={groupRef}
      onPointerDown={handlePointerDown}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <primitive object={clonedScene} />
    </group>
  );
}
