"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

export type ComplexityMode = "nlogn" | "n2";

interface ComplexityHourglass3DProps {
  mode: ComplexityMode;
}

const PARTICLE_COUNT = 2600;

function createHourglassParticles() {
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const colors = new Float32Array(PARTICLE_COUNT * 3);
  const speeds = new Float32Array(PARTICLE_COUNT);
  const phases = new Float32Array(PARTICLE_COUNT);
  const kinds = new Uint8Array(PARTICLE_COUNT);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Rich crystalline cobalt-indigo granular sand palette matching Time complexity 1.jpg
  const palette = [
    new THREE.Color("#2e2a8a"),
    new THREE.Color("#3b37b5"),
    new THREE.Color("#4f46e5"),
    new THREE.Color("#6366f1"),
    new THREE.Color("#818cf8"),
  ];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const r = rand();
    let kind = 0;
    if (r < 0.44) kind = 0;      // dense upper granular sand bed
    else if (r < 0.68) kind = 1; // crisp falling granular stream through pinch
    else kind = 2;               // lower granular sand cone

    kinds[i] = kind;
    speeds[i] = 0.72 + rand() * 0.85;
    phases[i] = rand();

    if (kind === 0) {
      const angle = rand() * Math.PI * 2;
      const h = rand();
      const y = 0.46 + h * 0.72;
      // Match blown-glass upper bulb inner radius at height y
      const tNorm = Math.min(1, y / 2.55);
      const maxR = (0.09 + Math.pow(tNorm, 1.52) * 1.44 + Math.sin(tNorm * Math.PI) * 0.22) * 0.9;
      const rad = Math.pow(rand(), 0.55) * maxR;
      const dip = (1 - rad / Math.max(0.1, maxR)) * 0.16; // realistic funnel depression at center
      positions[i * 3] = Math.cos(angle) * rad;
      positions[i * 3 + 1] = y - dip;
      positions[i * 3 + 2] = Math.sin(angle) * rad;
    } else if (kind === 1) {
      const angle = rand() * Math.PI * 2;
      const spread = 0.012 + rand() * 0.04;
      positions[i * 3] = Math.cos(angle) * spread;
      positions[i * 3 + 1] = 0.25 - rand() * 2.3;
      positions[i * 3 + 2] = Math.sin(angle) * spread;
    } else {
      const angle = rand() * Math.PI * 2;
      const h = rand();
      const maxR = (1 - h) * 1.12 + 0.03;
      const rad = Math.pow(rand(), 0.55) * maxR;
      positions[i * 3] = Math.cos(angle) * rad;
      positions[i * 3 + 1] = -2.42 + h * 0.76;
      positions[i * 3 + 2] = Math.sin(angle) * rad;
    }

    const c = palette[Math.floor(rand() * palette.length)];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return { geo, speeds, phases, kinds };
}

// Custom studio clear-glass Fresnel shader: pure pitch-transparent interior + razor-sharp white studio rim reflections
const GLASS_VERT = `
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vWorldPos;
void main() {
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPos.xyz;
  vNormal = normalize(normalMatrix * normal);
  vWorldPos = position;
  gl_Position = projectionMatrix * mvPos;
}
`;

const GLASS_FRAG = `
precision highp float;
uniform vec3 uRimTint;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vWorldPos;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float ndotv = abs(dot(N, V));

  // Razor-sharp Fresnel studio glass rim (transparent center, crisp white grazing glass edge)
  float fresnel = pow(1.0 - ndotv, 2.8);
  float innerRim = pow(1.0 - ndotv, 7.5);

  // Two opposing softbox studio strip highlights on left and right edges (like Time complexity 1.jpg)
  vec3 L1 = normalize(vec3(-0.85, 0.35, 0.45));
  vec3 L2 = normalize(vec3(0.85, -0.22, 0.48));
  float spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), 42.0);
  float spec2 = pow(max(dot(reflect(-L2, N), V), 0.0), 36.0);

  // Extra crisp refraction shimmer near the narrow waist (y ~ 0)
  float pinch = exp(-abs(vWorldPos.y) * 2.4);
  float pinchHighlight = pinch * pow(1.0 - ndotv, 1.6) * 0.72;

  vec3 glassWhite = vec3(0.95, 0.97, 1.0);
  vec3 col = glassWhite * (fresnel * 0.72 + innerRim * 0.85 + (spec1 + spec2) * 0.95)
           + uRimTint * (pinchHighlight * 0.55 + fresnel * 0.22);

  float alpha = clamp(fresnel * 0.78 + innerRim * 0.55 + (spec1 + spec2) * 0.85 + pinchHighlight * 0.48, 0.0, 0.96);
  gl_FragColor = vec4(col, alpha);
}
`;

const COLOR_NLOGN = new THREE.Color("#6366f1");
const COLOR_N2 = new THREE.Color("#f43f5e");

function HourglassAssembly({ mode }: { mode: ComplexityMode }) {
  const groupRef = useRef<THREE.Group>(null);
  const streamRef = useRef<THREE.Points>(null);

  const glassGeometry = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 2 - 1;
      const y = t * 2.55;
      const absT = Math.abs(t);
      const radius = 0.1 + Math.pow(absT, 1.52) * 1.46 + Math.sin(absT * Math.PI) * 0.24;
      pts.push(new THREE.Vector2(radius, y));
    }
    return new THREE.LatheGeometry(pts, 96);
  }, []);

  const glassMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GLASS_VERT,
        fragmentShader: GLASS_FRAG,
        uniforms: {
          uRimTint: { value: new THREE.Color("#6366f1") },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    []
  );

  const particleState = useMemo(() => createHourglassParticles(), []);

  useEffect(() => {
    return () => {
      glassGeometry.dispose();
      glassMaterial.dispose();
      particleState.geo.dispose();
    };
  }, [glassGeometry, glassMaterial, particleState]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const isSlow = mode === "n2";

    glassMaterial.uniforms.uRimTint.value.lerp(
      isSlow ? COLOR_N2 : COLOR_NLOGN,
      Math.min(1, dt * 6)
    );

    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.22) * 0.12 + state.pointer.x * 0.18;
      groupRef.current.rotation.x = state.pointer.y * 0.07;
    }

    if (streamRef.current) {
      const posAttr = particleState.geo.getAttribute("position") as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const speedMult = isSlow ? 0.42 : 1.5;

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        if (particleState.kinds[i] === 1) {
          let y = arr[i * 3 + 1] - dt * particleState.speeds[i] * speedMult * 1.55;
          if (y < -1.85) {
            y = 0.22;
          }
          const fallProg = Math.max(0, (0.22 - y) / 2.07);
          const angle = particleState.phases[i] * Math.PI * 2 + t * 0.7;
          const jitterR = 0.01 + fallProg * (isSlow ? 0.085 : 0.036) * particleState.phases[i];
          arr[i * 3] = Math.cos(angle) * jitterR;
          arr[i * 3 + 1] = y;
          arr[i * 3 + 2] = Math.sin(angle) * jitterR;
        }
      }
      posAttr.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} scale={0.88}>
      <ambientLight intensity={0.45} />
      <directionalLight position={[-4, 3, 4]} intensity={1.8} color="#e0e7ff" />
      <directionalLight position={[4, -2, 3]} intensity={1.2} color="#818cf8" />

      {/* Inner granular cobalt sand cores (deep realistic cobalt shading inside pure clear glass) */}
      <mesh position={[0, 0.78, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.84, 0.64, 64]} />
        <meshStandardMaterial color="#27247a" roughness={0.95} metalness={0.0} />
      </mesh>
      <mesh position={[0, -2.08, 0]}>
        <coneGeometry args={[1.04, 0.68, 64]} />
        <meshStandardMaterial color="#27247a" roughness={0.95} metalness={0.0} />
      </mesh>

      {/* 2,600 crisp granular cobalt-indigo sand grains */}
      <points ref={streamRef} geometry={particleState.geo}>
        <pointsMaterial
          size={0.044}
          vertexColors
          sizeAttenuation
          transparent
          opacity={0.96}
          depthWrite={false}
        />
      </points>

      {/* Pure pitch-transparent Fresnel optical studio glass shell (zero gray haze) */}
      <mesh geometry={glassGeometry} material={glassMaterial} />
    </group>
  );
}

export function ComplexityHourglass3D({ mode }: ComplexityHourglass3DProps) {
  return (
    <div
      className="relative h-full w-full"
      role="img"
      aria-label={`Interactive studio glass 3D hourglass illustrating ${
        mode === "nlogn" ? "Theta n log n steady runtime" : "Theta n squared quadratic bottleneck"
      }`}
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 6.1], fov: 38 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <HourglassAssembly mode={mode} />
      </Canvas>
    </div>
  );
}
