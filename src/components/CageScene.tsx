import { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
} from '@react-three/drei';
import { useBirdStore, type AmbiencePreset } from '../store/useBirdStore';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { JavaSparrowGLB } from './JavaSparrowGLB';
import { JavaSparrowWhitebox } from './JavaSparrowWhitebox';
import { BathSplashParticles } from './BathSplashParticles';
import {
  AmbientSunMotes,
  BrassSanctuaryDome,
  CageProp,
  useBeddingTexture,
} from './CageProps';

const MAX_PROP_RADIUS = 1.02;

function clampToCage(x: number, z: number): [number, number] {
  const len = Math.hypot(x, z);
  if (len <= MAX_PROP_RADIUS) return [x, z];
  const scale = MAX_PROP_RADIUS / len;
  return [x * scale, z * scale];
}

const AMBIENCE_THEMES: Record<
  AmbiencePreset,
  {
    bg: string;
    fog: string;
    hemiSky: string;
    hemiGround: string;
    hemiInt: number;
    sunColor: string;
    sunInt: number;
    rimColor: string;
    rimInt: number;
  }
> = {
  day: {
    bg: '#f4efe7',
    fog: '#f4efe7',
    hemiSky: '#fffdf9',
    hemiGround: '#d8cbb8',
    hemiInt: 1.05,
    sunColor: '#fff7eb',
    sunInt: 1.45,
    rimColor: '#ffe7ce',
    rimInt: 0.65,
  },
  sunset: {
    bg: '#f2e2d4',
    fog: '#f2e2d4',
    hemiSky: '#ffd9b8',
    hemiGround: '#a88474',
    hemiInt: 0.9,
    sunColor: '#ffb57a',
    sunInt: 1.65,
    rimColor: '#ff9a76',
    rimInt: 0.85,
  },
  night: {
    bg: '#1c222e',
    fog: '#1c222e',
    hemiSky: '#8ea8cf',
    hemiGround: '#2f2925',
    hemiInt: 0.65,
    sunColor: '#ffe2b8',
    sunInt: 1.1,
    rimColor: '#7da5d9',
    rimInt: 0.7,
  },
};

interface CageEnvironmentProps {
  draggingPropId: string | null;
  setDraggingPropId: (id: string | null) => void;
}

function CageEnvironment({
  draggingPropId,
  setDraggingPropId,
}: CageEnvironmentProps) {
  const beddingTex = useBeddingTexture();
  const addMillet = useBirdStore((s) => s.addMillet);
  const milletSeeds = useBirdStore((s) => s.milletSeeds);
  const props = useBirdStore((s) => s.props);
  const editMode = useBirdStore((s) => s.editMode);
  const selectedPropId = useBirdStore((s) => s.selectedPropId);
  const setSelectedPropId = useBirdStore((s) => s.setSelectedPropId);
  const updatePropPosition = useBirdStore((s) => s.updatePropPosition);
  const isBathing = useBirdStore((s) => s.isBathing);
  const triggerBath = useBirdStore((s) => s.triggerBath);
  const showCageBars = useBirdStore((s) => s.showCageBars);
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

      {/* Natural Bedding Cage Floor Tray (offset slightly above plinth to avoid Z-fighting) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.001, 0]}
        receiveShadow
        onClick={handleFloorClick}
      >
        <circleGeometry args={[1.35, 64]} />
        <meshStandardMaterial
          map={beddingTex}
          color={editMode ? '#f0e4d2' : '#ffffff'}
          roughness={0.94}
        />
      </mesh>

      {/* Crafted Ceramic & Oak Base Plinth (top cap at y = -0.007) */}
      <mesh position={[0, -0.052, 0]} receiveShadow>
        <cylinderGeometry args={[1.41, 1.34, 0.09, 64]} />
        <meshStandardMaterial color="#d2b490" roughness={0.74} />
      </mesh>
      <mesh position={[0, 0.018, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <torusGeometry args={[1.37, 0.032, 14, 64]} />
        <meshStandardMaterial color="#c49f74" roughness={0.72} />
      </mesh>

      {/* Architectural Brass Sanctuary Dome */}
      <BrassSanctuaryDome visible={showCageBars} />

      {/* Scattered Golden Millet Clusters */}
      {milletSeeds.map((seed) => (
        <group key={seed.id} position={seed.position}>
          <mesh castShadow>
            <sphereGeometry args={[0.014, 10, 10]} />
            <meshStandardMaterial color="#eab342" roughness={0.62} />
          </mesh>
          <mesh position={[0.013, -0.002, 0.008]} castShadow>
            <sphereGeometry args={[0.01, 8, 8]} />
            <meshStandardMaterial color="#d89b32" roughness={0.68} />
          </mesh>
          <mesh position={[-0.011, -0.002, -0.009]} castShadow>
            <sphereGeometry args={[0.011, 8, 8]} />
            <meshStandardMaterial color="#f2c45a" roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Handcrafted Cage Props (draggable in edit mode) */}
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

      <AmbientSunMotes count={quality === 'high' ? 36 : 22} />
    </group>
  );
}

export function CageScene() {
  const quality = useBirdStore((s) => s.quality);
  const ambience = useBirdStore((s) => s.ambience);
  const [draggingPropId, setDraggingPropId] = useState<string | null>(null);
  const dpr: [number, number] = quality === 'high' ? [1, 2] : [1, 1.5];
  const theme = AMBIENCE_THEMES[ambience];

  return (
    <div className="canvas-wrapper">
      <Canvas
        shadows
        dpr={dpr}
        camera={{ position: [0.82, 0.72, 1.52], fov: 36, near: 0.05, far: 30 }}
        gl={{
          antialias: true,
          powerPreference: 'default',
          toneMappingExposure: ambience === 'night' ? 1.05 : 1.08,
        }}
      >
        <color attach="background" args={[theme.bg]} />
        <fog attach="fog" args={[theme.fog, 4.8, 12.5]} />

        {/* Studio IBL Environment for glossy eyes, clearcoat beak, ceramic & brass */}
        <Environment resolution={128}>
          <Lightformer
            form="rect"
            intensity={ambience === 'night' ? 0.9 : 2.2}
            color={ambience === 'sunset' ? '#ffd2a6' : '#fffaf0'}
            scale={[4, 4, 1]}
            position={[3, 4, 3]}
            target={[0, 0.3, 0]}
          />
          <Lightformer
            form="ring"
            intensity={ambience === 'night' ? 0.7 : 1.4}
            color={ambience === 'night' ? '#8ab4f8' : '#ffe8cc'}
            scale={3}
            position={[-3, 2.5, -2]}
            target={[0, 0.3, 0]}
          />
        </Environment>

        <hemisphereLight args={[theme.hemiSky, theme.hemiGround, theme.hemiInt]} />
        <directionalLight
          position={[2.4, 3.8, 2.2]}
          intensity={theme.sunInt}
          color={theme.sunColor}
          castShadow
          shadow-mapSize-width={quality === 'high' ? 1024 : 512}
          shadow-mapSize-height={quality === 'high' ? 1024 : 512}
          shadow-camera-near={0.5}
          shadow-camera-far={10}
          shadow-camera-left={-1.8}
          shadow-camera-right={1.8}
          shadow-camera-top={1.8}
          shadow-camera-bottom={-1.8}
          shadow-bias={-0.0004}
        />
        <directionalLight
          position={[-2.2, 1.9, -2.0]}
          intensity={theme.rimInt}
          color={theme.rimColor}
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
          opacity={ambience === 'night' ? 0.45 : 0.32}
          scale={3.2}
          blur={2.1}
          far={1.2}
          resolution={quality === 'high' ? 512 : 256}
        />

        <OrbitControls
          makeDefault
          enabled={draggingPropId === null}
          target={[0, 0.26, 0]}
          enablePan={false}
          enableDamping
          dampingFactor={0.07}
          minDistance={0.72}
          maxDistance={3.2}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
      </Canvas>
    </div>
  );
}
