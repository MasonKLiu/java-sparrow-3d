import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface BathSplashParticlesProps {
  position: [number, number, number];
  active: boolean;
  count?: number;
}

interface DropletState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
}

export function BathSplashParticles({
  position,
  active,
  count = 52,
}: BathSplashParticlesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const droplets = useMemo<DropletState[]>(() => {
    return Array.from({ length: count }, () => ({
      pos: new THREE.Vector3(0, -10, 0),
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 0.6,
      size: 0.012,
    }));
  }, [count]);

  const spawnDroplet = (d: DropletState) => {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 0.12;
    const speedOut = 0.25 + Math.random() * 0.55;
    d.pos.set(
      position[0] + Math.cos(angle) * radius,
      position[1] + 0.04,
      position[2] + Math.sin(angle) * radius
    );
    d.vel.set(
      Math.cos(angle) * speedOut,
      0.85 + Math.random() * 0.75,
      Math.sin(angle) * speedOut
    );
    d.maxLife = 0.45 + Math.random() * 0.4;
    d.life = d.maxLife;
    d.size = 0.008 + Math.random() * 0.01;
  };

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const delta = Math.min(rawDelta, 0.05);

    for (let i = 0; i < count; i++) {
      const d = droplets[i];
      if (d.life <= 0) {
        if (active && Math.random() < delta * 14) {
          spawnDroplet(d);
        } else {
          dummy.position.set(0, -10, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
      }

      d.life -= delta;
      d.vel.y -= 3.2 * delta; // gravity
      d.pos.addScaledVector(d.vel, delta);

      const t = Math.max(0, d.life / d.maxLife);
      const scale = d.size * (0.4 + 0.6 * t);
      dummy.position.copy(d.pos);
      dummy.scale.setScalar(t > 0 ? scale : 0.0001);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshPhysicalMaterial
        color="#bce7ff"
        roughness={0.08}
        metalness={0.05}
        clearcoat={1}
        transparent
        opacity={0.85}
      />
    </instancedMesh>
  );
}
