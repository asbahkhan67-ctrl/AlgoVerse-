"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

export type UnpackStage = 0 | 1 | 2 | 3;

interface CubeTarget {
  pos: [number, number, number];
  rot: [number, number, number];
  rimColor: string;
}

const CUBE_COUNT = 6;

// Subtle edge rim accents inspired by First page Tree unpack example.mp4
// Kept refined on matte carbon-obsidian faces (never shiny chrome)
const EDGE_ACCENTS = [
  "#5ea4ff", // crisp ice cobalt blue
  "#818cf8", // soft indigo
  "#e6b333", // muted ochre gold
  "#a78bfa", // soft violet
  "#d95f43", // muted terracotta
  "#60a5fa", // clean steel blue
];

function buildUnpackTargets(): Record<UnpackStage, CubeTarget[]> {
  // Stage 0: Compact interlocked 3D cluster (initial packed input)
  const stage0: CubeTarget[] = [
    { pos: [-0.62, 0.56, 0.42], rot: [0.22, 0.42, 0.08], rimColor: EDGE_ACCENTS[0] },
    { pos: [0.62, 0.56, -0.42], rot: [-0.18, 0.62, -0.12], rimColor: EDGE_ACCENTS[1] },
    { pos: [0.0, 0.06, 0.68], rot: [0.35, -0.35, 0.2], rimColor: EDGE_ACCENTS[2] },
    { pos: [0.0, -0.06, -0.68], rot: [-0.28, 0.35, -0.22], rimColor: EDGE_ACCENTS[3] },
    { pos: [-0.62, -0.56, -0.36], rot: [0.16, -0.52, 0.14], rimColor: EDGE_ACCENTS[4] },
    { pos: [0.62, -0.56, 0.36], rot: [-0.22, -0.42, -0.1], rimColor: EDGE_ACCENTS[5] },
  ];

  // Stage 1: Clean unpacked left & right partition columns (directly echoing First page Tree unpack example.mp4 0:04)
  const stage1: CubeTarget[] = [
    { pos: [-1.12, 1.15, 0], rot: [0.15, 0.45, 0], rimColor: EDGE_ACCENTS[0] },
    { pos: [-1.12, 0.0, 0], rot: [0.15, 0.45, 0], rimColor: EDGE_ACCENTS[1] },
    { pos: [-1.12, -1.15, 0], rot: [0.15, 0.45, 0], rimColor: EDGE_ACCENTS[2] },
    { pos: [1.12, 1.15, 0], rot: [0.15, -0.45, 0], rimColor: EDGE_ACCENTS[3] },
    { pos: [1.12, 0.0, 0], rot: [0.15, -0.45, 0], rimColor: EDGE_ACCENTS[4] },
    { pos: [1.12, -1.15, 0], rot: [0.15, -0.45, 0], rimColor: EDGE_ACCENTS[5] },
  ];

  // Stage 2: Symmetric hexagonal orbit ring (directly echoing 0:05–0:07)
  const stage2: CubeTarget[] = Array.from({ length: CUBE_COUNT }, (_, i) => {
    const angle = (i / CUBE_COUNT) * Math.PI * 2 + Math.PI / 6;
    const radius = 1.48;
    return {
      pos: [Math.cos(angle) * radius, Math.sin(angle) * radius, 0],
      rot: [0.32, angle, 0.2],
      rimColor: EDGE_ACCENTS[i],
    };
  });

  // Stage 3: Ordered ascending sequence with stepped precision heights (sorted result)
  const stage3: CubeTarget[] = Array.from({ length: CUBE_COUNT }, (_, i) => ({
    pos: [(i - 2.5) * 0.96, -0.45 + i * 0.18, 0],
    rot: [0.18, 0.25, 0],
    rimColor: EDGE_ACCENTS[0],
  }));

  return { 0: stage0, 1: stage1, 2: stage2, 3: stage3 };
}

function UnpackCubesAssembly({ stage }: { stage: UnpackStage }) {
  const rootRef = useRef<THREE.Group>(null);
  const cubeRefs = useRef<Array<THREE.Group | null>>([]);
  const edgeMatRefs = useRef<Array<THREE.LineBasicMaterial | null>>([]);

  const targets = useMemo(() => buildUnpackTargets(), []);
  const innerLineGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.76, 0.76, 0.76)), []);

  const targetVec = useMemo(() => new THREE.Vector3(), []);
  const targetColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    return () => {
      innerLineGeo.dispose();
    };
  }, [innerLineGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const alpha = 1 - Math.exp(-dt * 4.8);
    const t = state.clock.elapsedTime;
    const list = targets[stage];

    if (rootRef.current) {
      rootRef.current.rotation.y = Math.sin(t * 0.35) * 0.28 + state.pointer.x * 0.25;
      rootRef.current.rotation.x = Math.cos(t * 0.25) * 0.08 - state.pointer.y * 0.14;
    }

    for (let i = 0; i < CUBE_COUNT; i++) {
      const grp = cubeRefs.current[i];
      if (!grp) continue;
      const tgt = list[i];

      const subtleFloat = Math.sin(t * 1.3 + i * 0.9) * 0.04;
      targetVec.set(tgt.pos[0], tgt.pos[1] + subtleFloat, tgt.pos[2]);
      grp.position.lerp(targetVec, alpha);

      grp.rotation.x = THREE.MathUtils.lerp(grp.rotation.x, tgt.rot[0] + Math.sin(t * 0.5 + i) * 0.06, alpha);
      grp.rotation.y = THREE.MathUtils.lerp(grp.rotation.y, tgt.rot[1] + (stage === 2 ? t * 0.25 : 0), alpha);
      grp.rotation.z = THREE.MathUtils.lerp(grp.rotation.z, tgt.rot[2], alpha);

      const eMat = edgeMatRefs.current[i];
      if (eMat) {
        targetColor.set(tgt.rimColor);
        eMat.color.lerp(targetColor, alpha);
      }
    }
  });

  return (
    <group ref={rootRef}>
      {/* Studio key + rim directional lights so chamfered dark-carbon cube bevels sculpt cleanly on pure black */}
      <ambientLight intensity={0.45} />
      <directionalLight position={[6, 7, 6]} intensity={2.2} color="#f8fafc" />
      <directionalLight position={[-6, 2, 5]} intensity={1.35} color="#818cf8" />
      <directionalLight position={[3, -6, 4]} intensity={1.1} color="#5ea4ff" />
      <directionalLight position={[-4, -5, -4]} intensity={0.95} color="#e6b333" />

      {Array.from({ length: CUBE_COUNT }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            cubeRefs.current[i] = el;
          }}
          position={targets[0][i].pos}
          rotation={targets[0][i].rot}
        >
          {/* Matte sculpted dark-carbon chamfered cube (metalness 0, satin bevel catchlight) */}
          <RoundedBox args={[0.84, 0.84, 0.84]} radius={0.095} smoothness={4}>
            <meshPhysicalMaterial
              color="#141820"
              roughness={0.38}
              metalness={0.0}
              clearcoat={0.35}
              clearcoatRoughness={0.28}
            />
          </RoundedBox>

          {/* Subtle colored chamfer edge trace */}
          <lineSegments geometry={innerLineGeo}>
            <lineBasicMaterial
              ref={(el) => {
                edgeMatRefs.current[i] = el;
              }}
              color={EDGE_ACCENTS[i]}
              transparent
              opacity={0.42}
            />
          </lineSegments>
        </group>
      ))}
    </group>
  );
}

/**
 * Pure pitch-black precision cube unpack sculpture inspired by First page Tree unpack example.mp4.
 * Uses matte dark-carbon geometry with crisp edge rim highlights (no metallic chrome, no neon blur).
 */
export function CubeUnpack3D({ stage }: { stage: UnpackStage }) {
  return (
    <div
      className="relative h-full w-full"
      role="img"
      aria-label={`Interactive 3D cube unpacking demonstration showing step ${stage + 1} of 4`}
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.2, 6.2], fov: 36 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <UnpackCubesAssembly stage={stage} />
        <OrbitControls enableZoom={false} enablePan={false} enableDamping dampingFactor={0.08} />
      </Canvas>
    </div>
  );
}
