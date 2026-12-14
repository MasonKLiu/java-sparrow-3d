import { Suspense } from 'react';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { useBirdStore } from '../store/useBirdStore';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { JavaSparrowGLB } from './JavaSparrowGLB';
import { JavaSparrowWhitebox } from './JavaSparrowWhitebox';
import type { CagePropConfig } from '../utils/shareCage';

function CageProp({ prop }: { prop: CagePropConfig }) {
  if (!prop.enabled) return null;

  if (prop.type === 'perch') {
    return (
      <group position={prop.position}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.022, 0.022, 1.35, 14]} />
          <meshStandardMaterial color="#c89d70" roughness={0.85} />
        </mesh>
        {([-0.55, 0.55] as const).map((x) => (
          <mesh key={x} position={[x, -0.18, 0]} castShadow>
            <cylinderGeometry args={[0.016, 0.02, 0.36, 10]} />
            <meshStandardMaterial color="#b3885c" roughness={0.88} />
          </mesh>
        ))}
      </group>
    );
  }

  if (prop.type === 'swing') {
    return (
      <group position={prop.position}>
        <mesh position={[0, -0.22, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 0.34, 12]} />
          <meshStandardMaterial color="#d2a87b" roughness={0.82} />
        </mesh>
        {([-0.15, 0.15] as const).map((x) => (
          <mesh key={x} position={[x, 0.04, 0]}>
            <cylinderGeometry args={[0.004, 0.004, 0.52, 8]} />
            <meshStandardMaterial color="#8e949e" metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
      </group>
    );
  }

  // Water bath bowl
  return (
    <group position={prop.position}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.18, 0.08, 24]} />
        <meshStandardMaterial color="#e6eff5" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.19, 24]} />
        <meshPhysicalMaterial
          color="#9ad7f5"
          roughness={0.08}
          transmission={0.35}
          clearcoat={0.9}
        />
      </mesh>
    </group>
  );
}

function CageEnvironment() {
  const addMillet = useBirdStore((s) => s.addMillet);
  const milletSeeds = useBirdStore((s) => s.milletSeeds);
  const props = useBirdStore((s) => s.props);

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const { x, z } = e.point;
    const clampedX = Math.max(-1.05, Math.min(1.05, x));
    const clampedZ = Math.max(-0.95, Math.min(0.95, z));
    addMillet([clampedX, 0.014, clampedZ]);
  };

  return (
    <group>
      {/* Clickable Cage Floor Tray */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onClick={handleFloorClick}
      >
        <circleGeometry args={[1.35, 48]} />
        <meshStandardMaterial color="#f2eadf" roughness={0.92} />
      </mesh>

      {/* Subtle Wooden Tray Rim */}
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <torusGeometry args={[1.35, 0.035, 12, 48]} />
        <meshStandardMaterial color="#d4b48f" roughness={0.8} />
      </mesh>

      {/* Scattered Millet Seeds */}
      {milletSeeds.map((seed) => (
        <mesh key={seed.id} position={seed.position} castShadow>
          <sphereGeometry args={[0.016, 10, 10]} />
          <meshStandardMaterial color="#eab64d" roughness={0.7} />
        </mesh>
      ))}

      {/* Cage Props */}
      {props.map((prop) => (
        <CageProp key={prop.id} prop={prop} />
      ))}
    </group>
  );
}

export function CageScene() {
  const quality = useBirdStore((s) => s.quality);
  const dpr: [number, number] = quality === 'high' ? [1, 2] : [1, 1.5];

  return (
    <div className="canvas-wrapper">
      <Canvas
        shadows
        dpr={dpr}
        camera={{ position: [0.85, 0.78, 1.55], fov: 38, near: 0.05, far: 30 }}
        gl={{ antialias: true, powerPreference: 'default' }}
      >
        <color attach="background" args={['#f6f3ee']} />
        <fog attach="fog" args={['#f6f3ee', 4.5, 12]} />

        {/* Warm daylight + soft rim light for fluffy feather silhouette */}
        <hemisphereLight args={['#fffdf8', '#d7cbbd', 1.15]} />
        <directionalLight
          position={[2.4, 3.6, 2.2]}
          intensity={1.35}
          castShadow
          shadow-mapSize-width={quality === 'high' ? 1024 : 512}
          shadow-mapSize-height={quality === 'high' ? 1024 : 512}
          shadow-camera-near={0.5}
          shadow-camera-far={10}
          shadow-camera-left={-1.8}
          shadow-camera-right={1.8}
          shadow-camera-top={1.8}
          shadow-camera-bottom={-1.8}
          shadow-bias={-0.0005}
        />
        <directionalLight
          position={[-2.2, 1.8, -2.0]}
          intensity={0.55}
          color="#ffe9d6"
        />

        <CageEnvironment />

        {/* Pre-flight Rule 3: Automatic 404 fallback to Whitebox bird */}
        <ModelErrorBoundary fallback={<JavaSparrowWhitebox />}>
          <Suspense fallback={<JavaSparrowWhitebox />}>
            <JavaSparrowGLB />
          </Suspense>
        </ModelErrorBoundary>

        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={0.32}
          scale={3.2}
          blur={2.2}
          far={1.2}
          resolution={quality === 'high' ? 512 : 256}
        />

        <OrbitControls
          makeDefault
          target={[0, 0.22, 0]}
          enablePan={false}
          minDistance={0.75}
          maxDistance={3.2}
          maxPolarAngle={Math.PI / 2 - 0.06}
        />
      </Canvas>
    </div>
  );
}
