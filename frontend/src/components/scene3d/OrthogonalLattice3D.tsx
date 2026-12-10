"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

function createLatticeGeometries() {
  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const segments: number[] = [];
  const nodes: number[] = [];

  const SPAN = 6;
  const STEP = 1.4;
  for (let x = -SPAN; x <= SPAN; x += 2) {
    for (let y = -4; y <= 4; y += 2) {
      for (let z = -SPAN; z <= SPAN; z += 2) {
        if (rand() > 0.38) continue;
        const px = x * STEP * 0.5;
        const py = y * STEP * 0.5;
        const pz = z * STEP * 0.5;
        nodes.push(px, py, pz);

        if (rand() > 0.4) {
          segments.push(px, py, pz, px + STEP, py, pz);
        }
        if (rand() > 0.45) {
          segments.push(px, py, pz, px, py + STEP, pz);
        }
        if (rand() > 0.4) {
          segments.push(px, py, pz, px, py, pz + STEP);
        }
      }
    }
  }

  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute("position", new THREE.Float32BufferAttribute(segments, 3));

  const nGeo = new THREE.BufferGeometry();
  nGeo.setAttribute("position", new THREE.Float32BufferAttribute(nodes, 3));

  return { lineGeo: lGeo, nodePositions: nGeo };
}

/**
 * Razor-sharp 3D orthogonal data lattice inspired by Live Hero_2.mp4
 * with heavy video motion blur intentionally removed for crystal precision.
 */
function LatticeContent() {
  const groupRef = useRef<THREE.Group>(null);

  const { lineGeo, nodePositions } = useMemo(() => createLatticeGeometries(), []);

  useEffect(() => {
    return () => {
      lineGeo.dispose();
      nodePositions.dispose();
    };
  }, [lineGeo, nodePositions]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y += delta * 0.045;
    groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.15) * 0.12;
  });

  return (
    <group ref={groupRef}>
      <lineSegments geometry={lineGeo}>
        <lineBasicMaterial color="#1d4ed8" transparent opacity={0.35} />
      </lineSegments>
      <points geometry={nodePositions}>
        <pointsMaterial color="#7dd3fc" size={0.075} sizeAttenuation transparent opacity={0.85} />
      </points>
    </group>
  );
}

export function OrthogonalLattice3D({ className }: { className?: string }) {
  return (
    <div
      className={className}
      role="img"
      aria-label="Sharp 3D orthogonal blue circuit lattice background"
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 7.2], fov: 50 }}
        gl={{ antialias: true, alpha: true }}
      >
        <LatticeContent />
      </Canvas>
    </div>
  );
}
