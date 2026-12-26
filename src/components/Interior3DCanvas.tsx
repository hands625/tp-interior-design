'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, type ThreeEvent, useThree } from '@react-three/fiber';
import { Edges, Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { getHplSwatchColor } from '@/lib/catalog-presets';
import { constrainAndSnapModule } from '@/lib/spatial';
import type { DesignModule, HplItem, RoomDimensions } from '@/types/interior';

export type CameraPreset = 'iso' | 'front' | 'top';

interface Interior3DCanvasProps {
  room: RoomDimensions;
  modules: DesignModule[];
  hplCatalog: HplItem[];
  selectedModuleId: string | null;
  readOnly?: boolean;
  sketchupMode?: boolean;
  cameraPreset: { mode: CameraPreset; seq: number };
  onSelectModule?: (id: string | null) => void;
  onUpdateModule?: (updated: DesignModule) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}

function SketchUpEdges({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;
  return <Edges threshold={15} color="#0f172a" />;
}

const proceduralTextureCache = new Map<string, THREE.CanvasTexture>();

function createProceduralHplTexture(
  baseHex: string,
  category: string,
): THREE.CanvasTexture {
  const cacheKey = `${baseHex}:${category}`;
  const existing = proceduralTextureCache.get(cacheKey);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    const cat = category.toLowerCase();
    if (cat.includes('wood')) {
      for (let i = 0; i < 48; i++) {
        ctx.strokeStyle =
          i % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.06)';
        ctx.lineWidth = (i % 3) + 1;
        ctx.beginPath();
        const y = (i / 48) * 256;
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(85, y + (i % 5) - 2, 170, y - (i % 4), 256, y);
        ctx.stroke();
      }
    } else if (cat.includes('marble')) {
      for (let i = 0; i < 14; i++) {
        ctx.strokeStyle = 'rgba(100,116,139,0.18)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo((i * 29) % 256, 0);
        ctx.bezierCurveTo(
          (i * 47 + 40) % 256,
          90,
          (i * 71 + 15) % 256,
          170,
          (i * 53 + 90) % 256,
          256,
        );
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      for (let x = 0; x < 256; x += 16) {
        for (let y = 0; y < 256; y += 16) {
          if ((x + y) % 32 === 0) ctx.fillRect(x, y, 8, 8);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  proceduralTextureCache.set(cacheKey, tex);
  return tex;
}

function useTiledHplMaterialProps(
  hpl: HplItem | undefined,
  lengthCm: number,
  heightCm: number,
) {
  const fallbackColor = getHplSwatchColor(hpl);
  const textureUrl = hpl?.texture_url || '';
  const category = hpl?.category || 'Solid';
  const [loadedMap, setLoadedMap] = useState<{
    url: string;
    texture: THREE.Texture;
  } | null>(null);

  useEffect(() => {
    if (!textureUrl) return;
    let active = true;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      textureUrl,
      (tex) => {
        if (!active) {
          tex.dispose();
          return;
        }
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        setLoadedMap({ url: textureUrl, texture: tex });
      },
      undefined,
      () => {
        if (active) setLoadedMap(null);
      },
    );

    return () => {
      active = false;
    };
  }, [textureUrl]);

  return useMemo(() => {
    const repeatX = Math.max(1, Number((lengthCm / 100).toFixed(2)));
    const repeatY = Math.max(1, Number((heightCm / 100).toFixed(2)));

    if (textureUrl && loadedMap && loadedMap.url === textureUrl) {
      const cloned = loadedMap.texture.clone();
      cloned.wrapS = THREE.RepeatWrapping;
      cloned.wrapT = THREE.RepeatWrapping;
      cloned.repeat.set(repeatX, repeatY);
      cloned.needsUpdate = true;
      return { map: cloned, color: '#ffffff', roughness: 0.45, metalness: 0.05 };
    }

    const proc = createProceduralHplTexture(fallbackColor, category).clone();
    proc.wrapS = THREE.RepeatWrapping;
    proc.wrapT = THREE.RepeatWrapping;
    proc.repeat.set(repeatX, repeatY);
    proc.needsUpdate = true;
    return { map: proc, color: '#ffffff', roughness: 0.5, metalness: 0.05 };
  }, [textureUrl, loadedMap, fallbackColor, category, lengthCm, heightCm]);
}

function CameraController({
  room,
  cameraPreset,
  isDragging,
  onCanvasReady,
}: {
  room: RoomDimensions;
  cameraPreset: { mode: CameraPreset; seq: number };
  isDragging: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}) {
  const { camera, gl } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  useEffect(() => {
    if (onCanvasReady) {
      onCanvasReady(gl.domElement);
    }
  }, [gl, onCanvasReady]);

  useEffect(() => {
    const L = Math.max(1, room.length / 100);
    const W = Math.max(1, room.width / 100);
    const H = Math.max(1.8, room.height / 100);
    const maxDim = Math.max(L, W, H);

    if (cameraPreset.mode === 'front') {
      camera.position.set(0, H * 0.58, maxDim * 1.45);
      controlsRef.current?.target.set(0, H * 0.35, 0);
    } else if (cameraPreset.mode === 'top') {
      camera.position.set(0, maxDim * 1.65, 0.05);
      controlsRef.current?.target.set(0, 0, 0);
    } else {
      camera.position.set(maxDim * 1.05, maxDim * 0.9, maxDim * 1.1);
      controlsRef.current?.target.set(0, H * 0.3, 0);
    }
    camera.updateProjectionMatrix();
    controlsRef.current?.update();
  }, [camera, cameraPreset.mode, cameraPreset.seq, room.length, room.width, room.height]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isDragging}
      enableDamping
      dampingFactor={0.08}
      minDistance={1.2}
      maxDistance={18}
      maxPolarAngle={Math.PI / 2 - 0.03}
    />
  );
}

function RoomShell({
  room,
  sketchupMode,
}: {
  room: RoomDimensions;
  sketchupMode: boolean;
}) {
  const L = room.length / 100;
  const W = room.width / 100;
  const H = room.height / 100;
  const wallThickness = 0.08;

  const frontWireGeo = useMemo(() => {
    const box = new THREE.BoxGeometry(L, H, W);
    return new THREE.EdgesGeometry(box);
  }, [L, H, W]);

  return (
    <group>
      {/* Lantai Utama */}
      <mesh
        position={[0, -0.01, 0]}
        receiveShadow
      >
        <boxGeometry args={[L, 0.02, W]} />
        <meshStandardMaterial color="#334155" roughness={0.85} metalness={0.05} />
        <SketchUpEdges enabled={sketchupMode} />
      </mesh>

      {/* Grid Referensi Lantai */}
      <gridHelper
        args={[Math.max(L, W) + 1, Math.ceil(Math.max(L, W) + 1) * 2, '#64748b', '#475569']}
        position={[0, 0.002, 0]}
      />

      {/* Dinding Utama Belakang (Solid Matte) */}
      <mesh
        position={[0, H / 2, -W / 2 - wallThickness / 2]}
        receiveShadow
      >
        <boxGeometry args={[L + wallThickness * 2, H, wallThickness]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} />
        <SketchUpEdges enabled={sketchupMode} />
      </mesh>

      {/* Dinding Utama Kiri (Solid Matte) */}
      <mesh
        position={[-L / 2 - wallThickness / 2, H / 2, 0]}
        receiveShadow
      >
        <boxGeometry args={[wallThickness, H, W]} />
        <meshStandardMaterial color="#55667d" roughness={0.9} />
        <SketchUpEdges enabled={sketchupMode} />
      </mesh>

      {/* 2 Dinding Depan & Kanan Transparan/Wireframe agar pandangan tidak terhalang */}
      <lineSegments geometry={frontWireGeo} position={[0, H / 2, 0]}>
        <lineBasicMaterial color="#64748b" transparent opacity={0.45} />
      </lineSegments>

      <mesh position={[0, H / 2, W / 2]}>
        <planeGeometry args={[L, H]} />
        <meshBasicMaterial
          color="#94a3b8"
          transparent
          opacity={0.04}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      <mesh position={[L / 2, H / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[W, H]} />
        <meshBasicMaterial
          color="#94a3b8"
          transparent
          opacity={0.04}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function FurnitureMesh({
  mod,
  hpl,
  accentHpl,
  room,
  isSelected,
  readOnly,
  sketchupMode,
  onSelect,
  onDragChange,
  onMove,
}: {
  mod: DesignModule;
  hpl: HplItem | undefined;
  accentHpl: HplItem | undefined;
  room: RoomDimensions;
  isSelected: boolean;
  readOnly: boolean;
  sketchupMode: boolean;
  onSelect: () => void;
  onDragChange: (dragging: boolean) => void;
  onMove: (updated: DesignModule) => void;
}) {
  const { camera, gl } = useThree();
  const [dragging, setDragging] = useState(false);
  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const dragOffset = useRef(new THREE.Vector3());

  const materialProps = useTiledHplMaterialProps(hpl, mod.length, mod.height);
  const accentMaterialProps = useTiledHplMaterialProps(
    accentHpl ?? hpl,
    mod.length,
    mod.height,
  );
  const hasCustomAccent = Boolean(accentHpl && accentHpl.id !== hpl?.id);

  const L = mod.length / 100;
  const W = mod.width / 100;
  const H = mod.height / 100;
  const posX = mod.x / 100;
  const posY = mod.y / 100 + H / 2;
  const posZ = mod.z / 100;
  const rotY = (mod.rotationY * Math.PI) / 180;

  useEffect(() => {
    if (!dragging) return;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const hitPoint = new THREE.Vector3();

    const handlePointerMove = (ev: PointerEvent) => {
      const rect = gl.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
        const nextXCm = (hitPoint.x - dragOffset.current.x) * 100;
        const nextZCm = (hitPoint.z - dragOffset.current.z) * 100;
        const snapped = constrainAndSnapModule(
          { ...mod, x: nextXCm, z: nextZCm },
          room,
          true,
        );
        onMove(snapped);
      }
    };

    const handlePointerUp = () => {
      setDragging(false);
      onDragChange(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragging, camera, gl, dragPlane, mod, room, onMove, onDragChange]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onSelect();
    if (readOnly) return;

    dragPlane.constant = -(mod.y / 100);
    dragOffset.current.set(
      e.point.x - posX,
      0,
      e.point.z - posZ,
    );
    setDragging(true);
    onDragChange(true);
  };

  const doorCount =
    mod.type === 'lemari_pakaian'
      ? mod.variant?.includes('3') || mod.length >= 160
        ? 3
        : 2
      : Math.max(2, Math.round(mod.length / 60));

  return (
    <group
      position={[posX, posY, posZ]}
      rotation={[0, rotY, 0]}
      onPointerDown={handlePointerDown}
    >
      {/* Rangka Utama Mebel */}
      {mod.type === 'dipan_tidur' ? (
        <group>
          {/* Headboard HPL di sisi belakang (-Z) */}
          <mesh position={[0, 0, -W / 2 + 0.04]} castShadow receiveShadow>
            <boxGeometry args={[L, H, 0.08]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Base Dipan HPL */}
          <mesh
            position={[0, -H / 2 + Math.min(0.28, H * 0.28) / 2, 0.04]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[L, Math.min(0.28, H * 0.28), Math.max(0.2, W - 0.08)]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Kasur */}
          <mesh
            position={[0, -H / 2 + Math.min(0.28, H * 0.28) + Math.min(0.22, H * 0.2) / 2, 0.04]}
            castShadow
            receiveShadow
          >
            <boxGeometry
              args={[
                Math.max(0.2, L - 0.08),
                Math.min(0.22, H * 0.2),
                Math.max(0.2, W - 0.14),
              ]}
            />
            <meshStandardMaterial color="#e2e8f0" roughness={0.85} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Bantal */}
          <mesh
            position={[-L * 0.22, -H / 2 + Math.min(0.54, H * 0.52), -W / 2 + 0.28]}
            castShadow
          >
            <boxGeometry args={[L * 0.34, 0.09, 0.32]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.9} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {L >= 1.3 ? (
            <mesh
              position={[L * 0.22, -H / 2 + Math.min(0.54, H * 0.52), -W / 2 + 0.28]}
              castShadow
            >
              <boxGeometry args={[L * 0.34, 0.09, 0.32]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.9} />
              <SketchUpEdges enabled={sketchupMode} />
            </mesh>
          ) : null}
        </group>
      ) : mod.type === 'kabinet_bawah_l' ? (
        <group>
          {(() => {
            const armDepth = Math.min(0.6, L * 0.55, W * 0.55);
            const sideLen = Math.max(0.1, W - armDepth);
            return (
              <>
                {/* Sayap Belakang */}
                <mesh position={[0, 0, -W / 2 + armDepth / 2]} castShadow receiveShadow>
                  <boxGeometry args={[L, H, armDepth]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                <mesh
                  position={[0, H / 2 + 0.015, -W / 2 + armDepth / 2]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[L + 0.02, 0.03, armDepth + 0.02]} />
                  {hasCustomAccent ? (
                    <meshStandardMaterial {...accentMaterialProps} />
                  ) : (
                    <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.15} />
                  )}
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                {/* Sayap Kiri */}
                <mesh
                  position={[-L / 2 + armDepth / 2, 0, armDepth / 2]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[armDepth, H, sideLen]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                <mesh
                  position={[-L / 2 + armDepth / 2, H / 2 + 0.015, armDepth / 2]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[armDepth + 0.02, 0.03, sideLen + 0.02]} />
                  {hasCustomAccent ? (
                    <meshStandardMaterial {...accentMaterialProps} />
                  ) : (
                    <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.15} />
                  )}
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
              </>
            );
          })()}
        </group>
      ) : mod.type === 'kabinet_tinggi' ? (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[L, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Pintu Atas */}
          <mesh position={[0, H * 0.3, W / 2 + 0.008]} castShadow>
            <boxGeometry args={[L - 0.03, H * 0.36, 0.016]} />
            <meshStandardMaterial {...accentMaterialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Ceruk Kaca Oven / Microwave */}
          <mesh position={[0, 0.02, W / 2 + 0.01]} castShadow>
            <boxGeometry args={[L - 0.06, H * 0.22, 0.02]} />
            <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.5} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Pintu Bawah */}
          <mesh position={[0, -H * 0.3, W / 2 + 0.008]} castShadow>
            <boxGeometry args={[L - 0.03, H * 0.36, 0.016]} />
            <meshStandardMaterial {...accentMaterialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
        </group>
      ) : mod.type === 'lemari_full_plafon' ? (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[L, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {Array.from({ length: Math.max(2, Math.round(L / 0.55)) }).map((_, idx, arr) => {
            const cols = arr.length;
            const panelW = (L - 0.02) / cols;
            const panelX = -L / 2 + 0.01 + panelW * (idx + 0.5);
            return (
              <group key={idx}>
                {/* Pintu Utama Bawah */}
                <mesh position={[panelX, -H * 0.14, W / 2 + 0.008]} castShadow>
                  <boxGeometry args={[panelW - 0.012, H * 0.68, 0.016]} />
                  <meshStandardMaterial {...accentMaterialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                {/* Pintu Top Cabinet Atas */}
                <mesh position={[panelX, H * 0.36, W / 2 + 0.008]} castShadow>
                  <boxGeometry args={[panelW - 0.012, H * 0.25, 0.016]} />
                  <meshStandardMaterial {...accentMaterialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
              </group>
            );
          })}
        </group>
      ) : mod.type === 'meja_rias_gantung' ? (
        <group>
          {/* Meja Rias Gantung + 2 Laci */}
          <mesh position={[0, -H / 2 + 0.11, 0]} castShadow receiveShadow>
            <boxGeometry args={[L, 0.22, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {[-L / 4, L / 4].map((dx, idx) => (
            <mesh key={idx} position={[dx, -H / 2 + 0.11, W / 2 + 0.008]} castShadow>
              <boxGeometry args={[L / 2 - 0.025, 0.18, 0.016]} />
              <meshStandardMaterial {...accentMaterialProps} />
              <SketchUpEdges enabled={sketchupMode} />
            </mesh>
          ))}
          {/* Panel Backing & Cermin */}
          <mesh position={[0, 0.14, -W / 2 + 0.02]} castShadow receiveShadow>
            <boxGeometry args={[L, H * 0.72, 0.03]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[0, 0.16, -W / 2 + 0.045]} castShadow>
            <boxGeometry args={[L * 0.72, H * 0.56, 0.02]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.12} metalness={0.65} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
        </group>
      ) : mod.type === 'nakas_samping' ? (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[L, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {[-H * 0.24, H * 0.22].map((dy, idx) => (
            <mesh key={idx} position={[0, dy, W / 2 + 0.008]} castShadow>
              <boxGeometry args={[L - 0.03, H * 0.42, 0.016]} />
              <meshStandardMaterial {...accentMaterialProps} />
              <SketchUpEdges enabled={sketchupMode} />
            </mesh>
          ))}
        </group>
      ) : mod.type === 'wall_panel_kisi' ? (
        <group>
          {/* Backing Papan Tipis */}
          <mesh position={[0, 0, -W * 0.3]} castShadow receiveShadow>
            <boxGeometry args={[L, H, Math.max(0.015, W * 0.4)]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Bilah Kisi-Kisi Rapat (Fluted Wall Panel) */}
          {(() => {
            const slatCount = Math.max(6, Math.floor(L / 0.045));
            const step = L / slatCount;
            const slatW = Math.max(0.018, step * 0.62);
            const slatDepth = Math.max(0.02, W * 0.6);
            return Array.from({ length: slatCount }).map((_, idx) => {
              const slatX = -L / 2 + step * (idx + 0.5);
              return (
                <mesh
                  key={idx}
                  position={[slatX, 0, W * 0.2]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[slatW, H, slatDepth]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
              );
            });
          })()}
        </group>
      ) : mod.type === 'kabinet_bawah_tangga' ? (
        <group>
          {/* 4 Segmen Kabinet Bertingkat Mengikuti Kemiringan Tangga */}
          {(() => {
            const steps = 4;
            const segW = L / steps;
            return Array.from({ length: steps }).map((_, idx) => {
              const frac = (idx + 1) / steps;
              const segH = Math.max(0.3, H * (0.28 + 0.72 * frac));
              const segX = -L / 2 + segW * (idx + 0.5);
              const segY = -H / 2 + segH / 2;
              return (
                <group key={idx}>
                  <mesh position={[segX, segY, 0]} castShadow receiveShadow>
                    <boxGeometry args={[segW - 0.008, segH, W]} />
                    <meshStandardMaterial {...materialProps} />
                    <SketchUpEdges enabled={sketchupMode} />
                  </mesh>
                  <mesh
                    position={[segX, segY, W / 2 + 0.008]}
                    castShadow
                  >
                    <boxGeometry args={[segW - 0.025, segH - 0.04, 0.016]} />
                    <meshStandardMaterial {...accentMaterialProps} />
                    <SketchUpEdges enabled={sketchupMode} />
                  </mesh>
                </group>
              );
            });
          })()}
        </group>
      ) : mod.type === 'meja_resepsionis' ? (
        <group>
          {/* Panel Dinding Depan Tinggi (110 cm) + Sisi Kiri Kanan */}
          <mesh position={[0, 0, W / 2 - 0.03]} castShadow receiveShadow>
            <boxGeometry args={[L, H, 0.06]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[-L / 2 + 0.03, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.06, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[L / 2 - 0.03, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.06, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Aksen Panel Depan Bergaris SketchUp */}
          <mesh position={[0, -0.02, W / 2 + 0.012]} castShadow>
            <boxGeometry args={[L * 0.86, H * 0.72, 0.02]} />
            <meshStandardMaterial {...accentMaterialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Top Konter Transaksi Atas */}
          <mesh position={[0, H / 2 - 0.02, W / 2 - 0.14]} castShadow receiveShadow>
            <boxGeometry args={[L + 0.04, 0.04, 0.32]} />
            {hasCustomAccent ? (
              <meshStandardMaterial {...accentMaterialProps} />
            ) : (
              <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.15} />
            )}
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Meja Kerja Dalam (ketinggian ~75 cm) */}
          <mesh position={[0, -H / 2 + Math.min(0.75, H * 0.72), -0.04]} castShadow receiveShadow>
            <boxGeometry args={[L - 0.08, 0.04, W - 0.1]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
        </group>
      ) : mod.type === 'meja_kubikel' ? (
        <group>
          {/* Top Meja Kerja */}
          <mesh position={[0, H / 2 - 0.025, 0]} castShadow receiveShadow>
            <boxGeometry args={[L, 0.05, W]} />
            <meshStandardMaterial {...accentMaterialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Panel Penutup Bawah (Modesty Panel) & Kaki Panel Kiri Kanan */}
          <mesh position={[0, 0, -W / 2 + 0.04]} castShadow receiveShadow>
            <boxGeometry args={[L - 0.06, H * 0.65, 0.03]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[-L / 2 + 0.025, -0.025, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.045, H - 0.05, W - 0.02]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[L / 2 - 0.025, -0.025, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.045, H - 0.05, W - 0.02]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Sekat Pembatas Kubikel Depan & Samping di Atas Meja */}
          <mesh position={[0, H / 2 + 0.175, -W / 2 + 0.02]} castShadow receiveShadow>
            <boxGeometry args={[L, 0.35, 0.035]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[-L / 2 + 0.02, H / 2 + 0.175, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.035, 0.35, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[L / 2 - 0.02, H / 2 + 0.175, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.035, 0.35, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
        </group>
      ) : mod.type === 'lemari_arsip' ? (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[L, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Grid Multi-Pintu Atas & Bawah untuk Berkas Kantor / Rekam Medis */}
          {Array.from({ length: Math.max(2, Math.round(L / 0.45)) }).map((_, idx, arr) => {
            const cols = arr.length;
            const panelW = (L - 0.03) / cols;
            const panelX = -L / 2 + 0.015 + panelW * (idx + 0.5);
            return (
              <group key={idx}>
                <mesh position={[panelX, H * 0.24, W / 2 + 0.008]} castShadow>
                  <boxGeometry args={[panelW - 0.014, H * 0.46, 0.016]} />
                  <meshStandardMaterial {...accentMaterialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                <mesh position={[panelX, -H * 0.25, W / 2 + 0.008]} castShadow>
                  <boxGeometry args={[panelW - 0.014, H * 0.46, 0.016]} />
                  <meshStandardMaterial {...accentMaterialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
              </group>
            );
          })}
        </group>
      ) : mod.type === 'meja_meeting' ? (
        <group>
          {/* Top Table Rapat Lebar */}
          <mesh position={[0, H / 2 - 0.025, 0]} castShadow receiveShadow>
            <boxGeometry args={[L, 0.05, W]} />
            <meshStandardMaterial {...accentMaterialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* 2 Kaki Pedestal Kokoh + Balok Pengikat Tengah */}
          {[-L * 0.3, L * 0.3].map((px, idx) => (
            <mesh key={idx} position={[px, -0.025, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.14, H - 0.05, W * 0.62]} />
              <meshStandardMaterial {...materialProps} />
              <SketchUpEdges enabled={sketchupMode} />
            </mesh>
          ))}
          <mesh position={[0, -0.08, 0]} castShadow receiveShadow>
            <boxGeometry args={[L * 0.56, H * 0.35, 0.08]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
        </group>
      ) : mod.type === 'rak_display' ? (
        <group>
          {/* Panel Belakang & Sisi Kiri-Kanan */}
          <mesh position={[0, 0, -W / 2 + 0.015]} castShadow receiveShadow>
            <boxGeometry args={[L, H, 0.03]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[-L / 2 + 0.02, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.04, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[L / 2 - 0.02, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.04, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* 5 Tingkat Ambalan Susun Terbuka */}
          {[0.04, 0.27, 0.5, 0.73, 0.98].map((frac, idx) => (
            <mesh key={idx} position={[0, -H / 2 + H * frac, 0]} castShadow receiveShadow>
              <boxGeometry args={[L - 0.05, 0.035, W - 0.01]} />
              <meshStandardMaterial {...accentMaterialProps} />
              <SketchUpEdges enabled={sketchupMode} />
            </mesh>
          ))}
        </group>
      ) : mod.type === 'etalase_konter_kaca' ? (
        <group>
          {(() => {
            const baseH = H * 0.6;
            const glassH = Math.max(0.1, H - baseH);
            const baseY = -H / 2 + baseH / 2;
            const glassY = H / 2 - glassH / 2;
            const panelCount = Math.max(2, Math.round(L / 0.55));
            const panelW = (L - 0.03) / panelCount;
            return (
              <>
                {/* Bodi Kabinet Bawah HPL (60 cm) */}
                <mesh position={[0, baseY, 0]} castShadow receiveShadow>
                  <boxGeometry args={[L, baseH, W]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                {/* Panel Pintu / Laci Depan HPL (2-Tone) */}
                {Array.from({ length: panelCount }).map((_, idx) => {
                  const px = -L / 2 + 0.015 + panelW * (idx + 0.5);
                  return (
                    <mesh
                      key={idx}
                      position={[px, baseY, W / 2 + 0.008]}
                      castShadow
                    >
                      <boxGeometry args={[panelW - 0.014, baseH - 0.04, 0.016]} />
                      <meshStandardMaterial {...accentMaterialProps} />
                      <SketchUpEdges enabled={sketchupMode} />
                    </mesh>
                  );
                })}
                {/* 1 Ambalan Kaca di Tengah Etalase */}
                <mesh position={[0, glassY, 0]}>
                  <boxGeometry args={[L - 0.03, 0.015, W - 0.03]} />
                  <meshStandardMaterial
                    color="#e0f2fe"
                    transparent
                    opacity={0.55}
                    roughness={0.1}
                    metalness={0.15}
                  />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                {/* Kotak Etalase Kaca Bening Transparan Atas (40 cm) */}
                <mesh position={[0, glassY, 0]}>
                  <boxGeometry args={[L - 0.005, glassH, W - 0.005]} />
                  <meshStandardMaterial
                    color="#bae6fd"
                    transparent
                    opacity={0.35}
                    roughness={0.08}
                    metalness={0.15}
                    depthWrite={false}
                  />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
              </>
            );
          })()}
        </group>
      ) : mod.type === 'etalase_tinggi_kaca' ? (
        <group>
          {(() => {
            const baseH = H * 0.35;
            const upperH = Math.max(0.3, H - baseH);
            const baseY = -H / 2 + baseH / 2;
            const upperY = H / 2 - upperH / 2;
            const drawerCount = Math.max(2, Math.round(L / 0.5));
            const drawerW = (L - 0.03) / drawerCount;
            return (
              <>
                {/* Kabinet Laci Bawah HPL (70 cm) */}
                <mesh position={[0, baseY, 0]} castShadow receiveShadow>
                  <boxGeometry args={[L, baseH, W]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                {Array.from({ length: drawerCount }).map((_, idx) => {
                  const dx = -L / 2 + 0.015 + drawerW * (idx + 0.5);
                  return (
                    <group key={idx}>
                      <mesh
                        position={[dx, baseY + baseH * 0.22, W / 2 + 0.008]}
                        castShadow
                      >
                        <boxGeometry args={[drawerW - 0.014, baseH * 0.4, 0.016]} />
                        <meshStandardMaterial {...accentMaterialProps} />
                        <SketchUpEdges enabled={sketchupMode} />
                      </mesh>
                      <mesh
                        position={[dx, baseY - baseH * 0.22, W / 2 + 0.008]}
                        castShadow
                      >
                        <boxGeometry args={[drawerW - 0.014, baseH * 0.4, 0.016]} />
                        <meshStandardMaterial {...accentMaterialProps} />
                        <SketchUpEdges enabled={sketchupMode} />
                      </mesh>
                    </group>
                  );
                })}
                {/* Bingkai HPL Lemari Kaca Atas (Belakang, Kiri, Kanan, Top) */}
                <mesh
                  position={[0, upperY, -W / 2 + 0.015]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[L, upperH, 0.03]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                <mesh
                  position={[-L / 2 + 0.02, upperY, 0]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[0.04, upperH, W]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                <mesh
                  position={[L / 2 - 0.02, upperY, 0]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[0.04, upperH, W]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                <mesh
                  position={[0, H / 2 - 0.02, 0]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[L, 0.04, W]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
                {/* 3 Rak Susun Kaca di Dalam Lemari */}
                {[0.25, 0.5, 0.75].map((frac, idx) => (
                  <mesh
                    key={idx}
                    position={[0, -H / 2 + baseH + (upperH - 0.04) * frac, 0.01]}
                  >
                    <boxGeometry args={[L - 0.09, 0.015, W - 0.05]} />
                    <meshStandardMaterial
                      color="#e0f2fe"
                      transparent
                      opacity={0.55}
                      roughness={0.1}
                      metalness={0.15}
                    />
                    <SketchUpEdges enabled={sketchupMode} />
                  </mesh>
                ))}
                {/* Kotak Lemari Kaca Bening Transparan (130 cm) */}
                <mesh position={[0, upperY - 0.015, 0.015]}>
                  <boxGeometry args={[L - 0.085, upperH - 0.04, W - 0.035]} />
                  <meshStandardMaterial
                    color="#bae6fd"
                    transparent
                    opacity={0.35}
                    roughness={0.08}
                    metalness={0.15}
                    depthWrite={false}
                  />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
              </>
            );
          })()}
        </group>
      ) : mod.type === 'custom_kaca' ? (
        <group>
          {/* Ambalan Kaca Tengah */}
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[L - 0.03, 0.015, W - 0.03]} />
            <meshStandardMaterial
              color="#e0f2fe"
              transparent
              opacity={0.55}
              roughness={0.1}
              metalness={0.15}
            />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Kotak Display Kaca Transparan */}
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[L, H, W]} />
            <meshStandardMaterial
              color="#bae6fd"
              transparent
              opacity={0.35}
              roughness={0.08}
              metalness={0.15}
              depthWrite={false}
            />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
        </group>
      ) : mod.type === 'custom_box' ||
        mod.type === 'custom_ambalan' ||
        mod.type === 'custom_tiang' ? (
        <group>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[L, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
        </group>
      ) : mod.type === 'backdrop_tv' || mod.type === 'backdrop_tv_credenza' ? (
        <group>
          {/* Panel Dinding Backdrop */}
          <mesh position={[0, 0, -W * 0.25]} castShadow receiveShadow>
            <boxGeometry args={[L, H, 0.06]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Ambalan / Rak Tipis Atas */}
          <mesh
            position={[0, H * 0.32, -W * 0.25 + 0.12]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[L * 0.72, 0.035, 0.22]} />
            <meshStandardMaterial {...accentMaterialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Credenza Bawah */}
          <mesh position={[0, -H / 2 + 0.22, 0.05]} castShadow receiveShadow>
            <boxGeometry args={[L, 0.44, W]} />
            <meshStandardMaterial {...accentMaterialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Detail Panel Laci Depan Credenza */}
          {Array.from({ length: Math.max(2, Math.round(L / 0.65)) }).map(
            (_, idx, arr) => {
              const drawerCount = arr.length;
              const drawerW = (L - 0.04) / drawerCount;
              const drawerX = -L / 2 + 0.02 + drawerW * (idx + 0.5);
              return (
                <mesh
                  key={idx}
                  position={[drawerX, -H / 2 + 0.22, 0.05 + W / 2 + 0.008]}
                  castShadow
                >
                  <boxGeometry args={[drawerW - 0.015, 0.38, 0.016]} />
                  <meshStandardMaterial {...accentMaterialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
              );
            },
          )}
          {/* Layar TV */}
          <mesh position={[0, 0.04, -W * 0.25 + 0.06]} castShadow>
            <boxGeometry
              args={[
                Math.min(L * 0.62, 1.5),
                Math.min(H * 0.38, 0.82),
                0.04,
              ]}
            />
            <meshStandardMaterial color="#0f172a" roughness={0.25} metalness={0.4} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
        </group>
      ) : mod.type === 'partisi_kisi' ? (
        <group>
          {/* Bingkai Atas & Bawah */}
          <mesh position={[0, H / 2 - 0.025, 0]} castShadow receiveShadow>
            <boxGeometry args={[L, 0.05, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[0, -H / 2 + 0.025, 0]} castShadow receiveShadow>
            <boxGeometry args={[L, 0.05, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Bingkai Tiang Kiri & Kanan */}
          <mesh position={[-L / 2 + 0.025, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.05, H - 0.1, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[L / 2 - 0.025, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.05, H - 0.1, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Bilah Kisi-Kisi Vertikal Berongga (otomatis menyesuaikan panjang) */}
          {(() => {
            const innerSpan = Math.max(0.2, L - 0.1);
            const slatCount = Math.max(3, Math.floor(innerSpan / 0.095));
            const step = innerSpan / (slatCount + 1);
            return Array.from({ length: slatCount }).map((_, idx) => {
              const slatX = -innerSpan / 2 + step * (idx + 1);
              return (
                <mesh key={idx} position={[slatX, 0, 0]} castShadow receiveShadow>
                  <boxGeometry args={[0.04, H - 0.1, W * 0.78]} />
                  <meshStandardMaterial {...materialProps} />
                  <SketchUpEdges enabled={sketchupMode} />
                </mesh>
              );
            });
          })()}
        </group>
      ) : mod.type === 'rak_pajangan' ? (
        <group>
          {/* Panel Belakang */}
          <mesh position={[0, 0, -W / 2 + 0.015]} castShadow receiveShadow>
            <boxGeometry args={[L, H, 0.03]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Sisi Kiri & Kanan */}
          <mesh position={[-L / 2 + 0.02, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.04, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          <mesh position={[L / 2 - 0.02, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.04, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Kabinet Tertutup Bawah */}
          <mesh position={[0, -H / 2 + H * 0.16, 0]} castShadow receiveShadow>
            <boxGeometry args={[L - 0.04, H * 0.32, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* 4 Ambalan Rak Display */}
          {[0.32, 0.52, 0.72, 0.96].map((frac, idx) => (
            <mesh key={idx} position={[0, -H / 2 + H * frac, 0]} castShadow receiveShadow>
              <boxGeometry args={[L - 0.06, 0.035, W - 0.02]} />
              <meshStandardMaterial {...materialProps} />
              <SketchUpEdges enabled={sketchupMode} />
            </mesh>
          ))}
        </group>
      ) : mod.type === 'meja_kopi' ? (
        <group>
          {/* Top Table */}
          <mesh position={[0, H / 2 - 0.025, 0]} castShadow receiveShadow>
            <boxGeometry args={[L, 0.05, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* Rak Bawah Meja Kopi */}
          <mesh position={[0, -H / 2 + 0.12, 0]} castShadow receiveShadow>
            <boxGeometry args={[L * 0.88, 0.03, W * 0.84]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>
          {/* 4 Kaki Meja */}
          {[
            [-L * 0.42, -W * 0.38],
            [L * 0.42, -W * 0.38],
            [-L * 0.42, W * 0.38],
            [L * 0.42, W * 0.38],
          ].map(([lx, lz], idx) => (
            <mesh key={idx} position={[lx, -0.02, lz]} castShadow receiveShadow>
              <boxGeometry args={[0.05, H - 0.04, 0.05]} />
              <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.2} />
              <SketchUpEdges enabled={sketchupMode} />
            </mesh>
          ))}
        </group>
      ) : (
        <group>
          {/* Kabinet Bawah / Gantung / Island / Lemari / Meja TV Panjang */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[L, H, W]} />
            <meshStandardMaterial {...materialProps} />
            <SketchUpEdges enabled={sketchupMode} />
          </mesh>

          {/* Top Table aksen untuk kabinet bawah, meja island & meja TV panjang */}
          {mod.type === 'kabinet_bawah' ||
          mod.type === 'meja_island' ||
          mod.type === 'meja_tv_panjang' ? (
            <mesh position={[0, H / 2 + 0.015, 0]} castShadow receiveShadow>
              <boxGeometry args={[L + 0.02, 0.03, W + 0.02]} />
              {hasCustomAccent ? (
                <meshStandardMaterial {...accentMaterialProps} />
              ) : (
                <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.15} />
              )}
              <SketchUpEdges enabled={sketchupMode} />
            </mesh>
          ) : null}

          {/* Panel Pintu Depan dengan Garis Tepi SketchUp agar pembagian daun pintu tegas */}
          {Array.from({ length: doorCount }).map((_, idx) => {
            const panelW = (L - 0.02) / doorCount;
            const panelX = -L / 2 + 0.01 + panelW * (idx + 0.5);
            return (
              <mesh
                key={idx}
                position={[panelX, 0, W / 2 + 0.008]}
                castShadow
              >
                <boxGeometry args={[panelW - 0.012, H - 0.04, 0.016]} />
                <meshStandardMaterial {...accentMaterialProps} />
                <SketchUpEdges enabled={sketchupMode} />
              </mesh>
            );
          })}

          {/* Strip LED hangat di bawah Kabinet Gantung */}
          {mod.type === 'kabinet_gantung' ? (
            <mesh position={[0, -H / 2 - 0.005, 0]}>
              <boxGeometry args={[L * 0.92, 0.01, 0.03]} />
              <meshStandardMaterial
                color="#fbbf24"
                emissive="#f59e0b"
                emissiveIntensity={1.4}
              />
            </mesh>
          ) : null}
        </group>
      )}

      {/* Outline Seleksi & Label Ukuran Melayang */}
      {isSelected ? (
        <>
          <lineSegments>
            <edgesGeometry args={[new THREE.BoxGeometry(L + 0.03, H + 0.03, W + 0.03)]} />
            <lineBasicMaterial color="#f59e0b" />
          </lineSegments>
          <Html
            position={[0, H / 2 + 0.25, 0]}
            center
            distanceFactor={6}
            zIndexRange={[20, 0]}
          >
            <div className="pointer-events-none whitespace-nowrap rounded-lg border border-amber-400/70 bg-slate-950/90 px-2.5 py-1 text-[11px] font-semibold text-amber-200 shadow-lg backdrop-blur">
              <div>{mod.label}</div>
              <div className="text-[10px] font-normal text-slate-200">
                {mod.length} × {mod.width} × {mod.height} cm
              </div>
            </div>
          </Html>
        </>
      ) : null}
    </group>
  );
}

export function Interior3DCanvas({
  room,
  modules,
  hplCatalog,
  selectedModuleId,
  readOnly = false,
  sketchupMode = true,
  cameraPreset,
  onSelectModule,
  onUpdateModule,
  onCanvasReady,
}: Interior3DCanvasProps) {
  const [isDragging, setIsDragging] = useState(false);

  const hplMap = useMemo(() => {
    const map = new Map<string, HplItem>();
    for (const item of hplCatalog) {
      map.set(item.id, item);
    }
    return map;
  }, [hplCatalog]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ preserveDrawingBuffer: true, antialias: true }}
        camera={{ position: [4.5, 3.6, 4.8], fov: 45, near: 0.1, far: 100 }}
        onPointerMissed={() => onSelectModule?.(null)}
      >
        <color attach="background" args={['#0b1120']} />
        <ambientLight intensity={1.05} />
        <hemisphereLight args={['#f8fafc', '#334155', 0.35]} />
        <directionalLight
          position={[5, 8, 6]}
          intensity={1.35}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight position={[-4, 6, -3]} intensity={0.65} />

        <RoomShell room={room} sketchupMode={sketchupMode} />

        {modules.map((mod) => (
          <FurnitureMesh
            key={mod.id}
            mod={mod}
            hpl={hplMap.get(mod.hplId) ?? hplCatalog[0]}
            accentHpl={mod.accentHplId ? hplMap.get(mod.accentHplId) : undefined}
            room={room}
            isSelected={selectedModuleId === mod.id}
            readOnly={readOnly}
            sketchupMode={sketchupMode}
            onSelect={() => onSelectModule?.(mod.id)}
            onDragChange={setIsDragging}
            onMove={(updated) => onUpdateModule?.(updated)}
          />
        ))}

        <CameraController
          room={room}
          cameraPreset={cameraPreset}
          isDragging={isDragging}
          onCanvasReady={onCanvasReady}
        />
      </Canvas>
    </div>
  );
}
