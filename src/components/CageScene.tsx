import { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { useBirdStore } from '../store/useBirdStore';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { JavaSparrowGLB } from './JavaSparrowGLB';
import { JavaSparrowWhitebox } from './JavaSparrowWhitebox';
import { BathSplashParticles } from './BathSplashParticles';
import type { CagePropConfig } from '../utils/shareCage';

const MAX_PROP_RADIUS = 1.02;

function clampToCage(x: number, z: number): [number, number] {
  const len = Math.hypot(x, z);
  if (len <= MAX_PROP_RADIUS) return [x, z];
  const scale = MAX_PROP_RADIUS / len;
  return [x * scale, z * scale];
}

interface CagePropProps {
  prop: CagePropConfig;
  editMode: boolean;
  isSelected: boolean;
  onStartDrag: (id: string) => void;
  onBathClick: () => void;
}

function CageProp({
  prop,
  editMode,
  isSelected,
  onStartDrag,
  onBathClick,
}: CagePropProps) {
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
      <ringGeometry args={[0.24, 0.28, 32]} />
      <meshBasicMaterial
        color={isSelected ? '#df6b7d' : '#c9a06c'}
        transparent
        opacity={isSelected ? 0.9 : 0.45}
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

  if (prop.type === 'perch') {
    return (
      <group position={prop.position} {...cursorHandlers}>
        {highlightRing}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.022, 0.022, 1.15, 14]} />
          <meshStandardMaterial
            color={isSelected ? '#e0b07a' : '#c89d70'}
            roughness={0.85}
          />
        </mesh>
        {([-0.46, 0.46] as const).map((x) => (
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
      <group position={prop.position} {...cursorHandlers}>
        {highlightRing}
        <mesh position={[0, -0.22, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 0.34, 12]} />
          <meshStandardMaterial
            color={isSelected ? '#e7bd8e' : '#d2a87b'}
            roughness={0.82}
          />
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
    <group position={prop.position} {...cursorHandlers}>
      {highlightRing}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.18, 0.08, 24]} />
        <meshStandardMaterial
          color={isSelected ? '#d6ecff' : '#e6eff5'}
          roughness={0.35}
        />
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

interface CageEnvironmentProps {
  draggingPropId: string | null;
  setDraggingPropId: (id: string | null) => void;
}

function CageEnvironment({
  draggingPropId,
  setDraggingPropId,
}: CageEnvironmentProps) {
  const addMillet = useBirdStore((s) => s.addMillet);
  const milletSeeds = useBirdStore((s) => s.milletSeeds);
  const props = useBirdStore((s) => s.props);
  const editMode = useBirdStore((s) => s.editMode);
  const selectedPropId = useBirdStore((s) => s.selectedPropId);
  const setSelectedPropId = useBirdStore((s) => s.setSelectedPropId);
  const updatePropPosition = useBirdStore((s) => s.updatePropPosition);
  const isBathing = useBirdStore((s) => s.isBathing);
  const triggerBath = useBirdStore((s) => s.triggerBath);
  const quality = useBirdStore((s) => s.quality);

  const draggingProp = props.find((p) => p.id === draggingPropId) ?? null;
  const bathProp = props.find((p) => p.type === 'bath' && p.enabled) ?? null;

  const handleStartDrag = useCallback(
    (id: string) => {
      setSelectedPropId(id);
      setDraggingPropId(id);
      document.body.style.cursor = 'grabbing';
    },
    [setSelectedPropId, setDraggingPropId]
  );

  const handleDragMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingProp) return;
    e.stopPropagation();
    const [cx, cz] = clampToCage(e.point.x, e.point.z);
    updatePropPosition(draggingProp.id, [
      Number(cx.toFixed(3)),
      draggingProp.position[1],
      Number(cz.toFixed(3)),
    ]);
  };

  const handleEndDrag = useCallback(() => {
    if (draggingPropId) {
      setDraggingPropId(null);
      document.body.style.cursor = 'auto';
    }
  }, [draggingPropId, setDraggingPropId]);

  useEffect(() => {
    window.addEventListener('pointerup', handleEndDrag);
    return () => window.removeEventListener('pointerup', handleEndDrag);
  }, [handleEndDrag]);

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (editMode) {
      setSelectedPropId(null);
      return;
    }
    const [clampedX, clampedZ] = clampToCage(e.point.x, e.point.z);
    addMillet([clampedX, 0.014, clampedZ]);
  };

  return (
    <group>
      {/* Invisible horizontal drag plane active only while dragging a prop */}
      {draggingProp && (
        <mesh
          position={[0, draggingProp.position[1], 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerMove={handleDragMove}
          onPointerUp={handleEndDrag}
        >
          <planeGeometry args={[8, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Clickable Cage Floor Tray */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onClick={handleFloorClick}
      >
        <circleGeometry args={[1.35, 48]} />
        <meshStandardMaterial
          color={editMode ? '#efe5d6' : '#f2eadf'}
          roughness={0.92}
        />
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

      {/* Cage Props (draggable in edit mode) */}
      {props.map((prop) => (
        <CageProp
          key={prop.id}
          prop={prop}
          editMode={editMode}
          isSelected={selectedPropId === prop.id}
          onStartDrag={handleStartDrag}
          onBathClick={triggerBath}
        />
      ))}

      {/* InstancedMesh Water-Bath Splash Particles */}
      {bathProp && (
        <BathSplashParticles
          position={bathProp.position}
          active={isBathing}
          count={quality === 'high' ? 80 : 48}
        />
      )}
    </group>
  );
}

export function CageScene() {
  const quality = useBirdStore((s) => s.quality);
  const [draggingPropId, setDraggingPropId] = useState<string | null>(null);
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

        <CageEnvironment
          draggingPropId={draggingPropId}
          setDraggingPropId={setDraggingPropId}
        />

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
          enabled={draggingPropId === null}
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
