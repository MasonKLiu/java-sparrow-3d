import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { CagePropConfig } from '../utils/shareCage';

/** Procedural organic wood-grain CanvasTexture (zero external image files) */
function useWoodTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#b98b5c';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 60; i++) {
      const y = (i / 60) * 256;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(92, 58, 28, 0.22)' : 'rgba(232, 198, 158, 0.18)';
      ctx.lineWidth = 1.5 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 256; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 3.5);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

/** Procedural soft sand/paper cage-bedding CanvasTexture */
export function useBeddingTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f2ebe0';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 0.6 + Math.random() * 1.4;
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(186, 165, 138, 0.28)' : 'rgba(255, 252, 246, 0.45)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

interface CagePropProps {
  prop: CagePropConfig;
  editMode: boolean;
  isSelected: boolean;
  onStartDrag: (id: string) => void;
  onBathClick: () => void;
}

/** Handcrafted natural applewood perch with organic curve, side twig & brass washers */
function ApplewoodPerch({
  isSelected,
  woodTex,
}: {
  isSelected: boolean;
  woodTex: THREE.CanvasTexture;
}) {
  const { mainGeo, twigGeo } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.56, -0.01, 0.02),
      new THREE.Vector3(-0.22, 0.018, -0.015),
      new THREE.Vector3(0.18, 0.008, 0.012),
      new THREE.Vector3(0.56, -0.012, -0.01),
    ]);
    const twigCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.24, 0.008, 0.01),
      new THREE.Vector3(0.36, 0.075, 0.06),
      new THREE.Vector3(0.45, 0.11, 0.095),
    ]);
    return {
      mainGeo: new THREE.TubeGeometry(curve, 24, 0.023, 12, false),
      twigGeo: new THREE.TubeGeometry(twigCurve, 12, 0.01, 8, false),
    };
  }, []);

  return (
    <group>
      <mesh geometry={mainGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={woodTex}
          color={isSelected ? '#f2caa0' : '#d5a87a'}
          roughness={0.86}
        />
      </mesh>
      <mesh geometry={twigGeo} castShadow>
        <meshStandardMaterial
          map={woodTex}
          color={isSelected ? '#ebc095' : '#c6986b'}
          roughness={0.88}
        />
      </mesh>
      {/* Turned wooden vertical supports + brass mounting rings */}
      {([-0.46, 0.46] as const).map((x) => (
        <group key={x} position={[x, -0.18, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.015, 0.021, 0.36, 12]} />
            <meshStandardMaterial map={woodTex} color="#b88a5e" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.165, 0]}>
            <cylinderGeometry args={[0.026, 0.026, 0.012, 16]} />
            <meshStandardMaterial color="#d2b076" metalness={0.75} roughness={0.28} />
          </mesh>
          <mesh position={[0, -0.17, 0]}>
            <cylinderGeometry args={[0.036, 0.04, 0.018, 16]} />
            <meshStandardMaterial color="#a67c52" roughness={0.82} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Handcrafted wooden swing with gentle pendulum sway, wooden beads & brass hook */
function ArtisanSwing({
  isSelected,
  woodTex,
}: {
  isSelected: boolean;
  woodTex: THREE.CanvasTexture;
}) {
  const swingRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (swingRef.current) {
      const t = state.clock.elapsedTime;
      swingRef.current.rotation.x = Math.sin(t * 1.15) * 0.045;
      swingRef.current.rotation.z = Math.cos(t * 0.8) * 0.018;
    }
  });

  return (
    <group ref={swingRef}>
      {/* Top brass hanging ring */}
      <mesh position={[0, 0.32, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.026, 0.0045, 10, 24]} />
        <meshStandardMaterial color="#d4b378" metalness={0.82} roughness={0.22} />
      </mesh>
      {/* Top wooden spreader */}
      <mesh position={[0, 0.28, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.009, 0.009, 0.28, 10]} />
        <meshStandardMaterial map={woodTex} color="#c5976a" roughness={0.8} />
      </mesh>
      {/* Perch bar */}
      <mesh position={[0, -0.22, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.018, 0.018, 0.36, 14]} />
        <meshStandardMaterial
          map={woodTex}
          color={isSelected ? '#f2cba2' : '#d6ab7e'}
          roughness={0.82}
        />
      </mesh>
      {/* Side brass wires + decorative wooden beads */}
      {([-0.145, 0.145] as const).map((x) => (
        <group key={x}>
          <mesh position={[x, 0.03, 0]}>
            <cylinderGeometry args={[0.0032, 0.0032, 0.5, 8]} />
            <meshStandardMaterial color="#cfb079" metalness={0.78} roughness={0.28} />
          </mesh>
          {[0.14, 0.06, -0.14].map((y, idx) => (
            <mesh key={idx} position={[x, y, 0]} castShadow>
              <sphereGeometry args={[0.014, 12, 12]} />
              <meshStandardMaterial
                color={idx === 1 ? '#e5958e' : '#deb887'}
                roughness={0.55}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Glazed Japanese stoneware ceramic water bath with rolled rim & animated rippling water */
function CeramicWaterBath({ isSelected }: { isSelected: boolean }) {
  const waterRef = useRef<THREE.Mesh>(null);

  const bowlGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.15, 0.0),
      new THREE.Vector2(0.185, 0.012),
      new THREE.Vector2(0.225, 0.055),
      new THREE.Vector2(0.238, 0.088),
      new THREE.Vector2(0.224, 0.098),
      new THREE.Vector2(0.205, 0.088),
      new THREE.Vector2(0.182, 0.042),
      new THREE.Vector2(0.135, 0.018),
      new THREE.Vector2(0.0, 0.016),
    ];
    return new THREE.LatheGeometry(pts, 32);
  }, []);

  useFrame((state) => {
    if (waterRef.current) {
      const t = state.clock.elapsedTime;
      waterRef.current.position.y = 0.066 + Math.sin(t * 2.2) * 0.0018;
    }
  });

  return (
    <group position={[0, -0.04, 0]}>
      <mesh geometry={bowlGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={isSelected ? '#d8eef9' : '#e6eef0'}
          roughness={0.18}
          clearcoat={0.85}
          clearcoatRoughness={0.12}
        />
      </mesh>
      {/* Translucent glossy water surface */}
      <mesh ref={waterRef} position={[0, 0.066, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.196, 32]} />
        <meshPhysicalMaterial
          color="#9ad8f2"
          roughness={0.04}
          metalness={0.02}
          transmission={0.55}
          thickness={0.15}
          ior={1.33}
          clearcoat={1}
          clearcoatRoughness={0.04}
        />
      </mesh>
    </group>
  );
}

export function CageProp({
  prop,
  editMode,
  isSelected,
  onStartDrag,
  onBathClick,
}: CagePropProps) {
  const woodTex = useWoodTexture();
  if (!prop.enabled) return null;

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (editMode) {
      e.stopPropagation();
      onStartDrag(prop.id);
    } else if (prop.type === 'bath') {
      e.stopPropagation();
      onBathClick();
    }
  };

  const highlightRing = editMode && (
    <mesh
      position={[0, -prop.position[1] + 0.008, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <ringGeometry args={[0.25, 0.285, 36]} />
      <meshBasicMaterial
        color={isSelected ? '#e06c7f' : '#c9a06c'}
        transparent
        opacity={isSelected ? 0.92 : 0.48}
      />
    </mesh>
  );

  const cursorHandlers = {
    onPointerDown: handlePointerDown,
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (editMode || prop.type === 'bath') {
        e.stopPropagation();
        document.body.style.cursor = editMode ? 'grab' : 'pointer';
      }
    },
    onPointerOut: () => {
      document.body.style.cursor = 'auto';
    },
  };

  return (
    <group position={prop.position} {...cursorHandlers}>
      {highlightRing}
      {prop.type === 'perch' && (
        <ApplewoodPerch isSelected={isSelected} woodTex={woodTex} />
      )}
      {prop.type === 'swing' && (
        <ArtisanSwing isSelected={isSelected} woodTex={woodTex} />
      )}
      {prop.type === 'bath' && <CeramicWaterBath isSelected={isSelected} />}
    </group>
  );
}

/** Architectural fine brushed-brass dome ribs (open front for unobstructed bird viewing) */
export function BrassSanctuaryDome({ visible }: { visible: boolean }) {
  const ribs = useMemo(() => {
    const count = 18;
    const items: Array<{ angle: number; geo: THREE.TubeGeometry }> = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      // Leave a wide clean viewing window in the front (+Z) so camera never fights bars
      const z = Math.cos(angle);
      if (z > 0.62) continue;

      const r = 1.36;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.sin(angle) * r, 0.02, Math.cos(angle) * r),
        new THREE.Vector3(Math.sin(angle) * r, 1.05, Math.cos(angle) * r),
        new THREE.Vector3(Math.sin(angle) * (r * 0.72), 1.52, Math.cos(angle) * (r * 0.72)),
        new THREE.Vector3(Math.sin(angle) * 0.14, 1.72, Math.cos(angle) * 0.14),
      ]);
      items.push({ angle, geo: new THREE.TubeGeometry(curve, 20, 0.0055, 6, false) });
    }
    return items;
  }, []);

  if (!visible) return null;

  return (
    <group>
      {ribs.map((rib, idx) => (
        <mesh key={idx} geometry={rib.geo}>
          <meshStandardMaterial
            color="#cbb07e"
            metalness={0.78}
            roughness={0.28}
            transparent
            opacity={0.72}
          />
        </mesh>
      ))}
      {/* Horizontal mid-ring */}
      <mesh position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.36, 0.008, 8, 64]} />
        <meshStandardMaterial color="#cbb07e" metalness={0.8} roughness={0.26} />
      </mesh>
      {/* Top brass crown finial */}
      <mesh position={[0, 1.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.14, 0.012, 10, 32]} />
        <meshStandardMaterial color="#d4b782" metalness={0.85} roughness={0.22} />
      </mesh>
    </group>
  );
}

/** Serene sunlit floating dust motes (InstancedMesh, 1 draw call) */
export function AmbientSunMotes({ count = 28 }: { count?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * 2.4,
        y: 0.25 + Math.random() * 1.35,
        z: (Math.random() - 0.5) * 2.4,
        speed: 0.25 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        scale: 0.0035 + Math.random() * 0.0045,
      })),
    [count]
  );

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      dummy.position.set(
        s.x + Math.sin(t * s.speed + s.phase) * 0.08,
        s.y + Math.cos(t * s.speed * 0.7 + s.phase) * 0.06,
        s.z + Math.cos(t * s.speed + s.phase) * 0.08
      );
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial color="#fff8e8" transparent opacity={0.45} depthWrite={false} />
    </instancedMesh>
  );
}
