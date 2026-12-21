import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Eye, Flame, RotateCcw } from 'lucide-react';
import { buildCarMesh, BuiltCarMesh } from '../game/carBuilder';
import { BOOSTS_CATALOG, CARS_CATALOG, FREE_PAINTS, PAINT_FINISHES, WHEELS_CATALOG } from '../game/catalogs';
import { PaintFinishId } from '../game/types';

interface CarShowroomProps {
  carId: string;
  wheelId: string;
  boostId: string;
  paintId: string;
  finishId: PaintFinishId;
  carColorOverride?: number | null;
  carColorName?: string | null;
  boostColorOverride?: number | null;
  boostCoreOverride?: number | null;
  boostColorName?: string | null;
  isPreviewLocked?: boolean;
  lockedPartsLabel?: string;
  autoBoostKey?: string;
  onResetPreview?: () => void;
}

function isSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function CarShowroom({
  carId,
  wheelId,
  boostId,
  paintId,
  finishId,
  carColorOverride,
  carColorName,
  boostColorOverride,
  boostCoreOverride,
  boostColorName,
  isPreviewLocked,
  lockedPartsLabel,
  autoBoostKey,
  onResetPreview,
}: CarShowroomProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const carRef = useRef<BuiltCarMesh | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const boostTimerRef = useRef(0);
  const yawRef = useRef(0.65);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const [testingBoost, setTestingBoost] = useState(false);

  const carInfo = CARS_CATALOG.find((c) => c.id === carId) ?? CARS_CATALOG[0];
  const wheelInfo = WHEELS_CATALOG.find((w) => w.id === wheelId) ?? WHEELS_CATALOG[0];
  const boostInfo = BOOSTS_CATALOG.find((b) => b.id === boostId) ?? BOOSTS_CATALOG[0];
  const paintInfo = FREE_PAINTS.find((p) => p.id === paintId) ?? FREE_PAINTS[0];
  const finishInfo = PAINT_FINISHES.find((f) => f.id === finishId) ?? PAINT_FINISHES[0];

  const activePaintHex = carColorOverride ?? paintInfo.hex;
  const activePaintLabel = carColorName ? `${finishInfo.name} ${carColorName}` : `${finishInfo.name} ${paintInfo.name}`;
  const activeBoostLabel = boostColorName ? `${boostColorName} ${boostInfo.name}` : boostInfo.name;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const software = isSoftwareWebGL();
    const width = container.clientWidth || 320;
    const height = 240;

    const renderer = new THREE.WebGLRenderer({
      antialias: !software,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 100);
    camera.position.set(7.4, 3.85, 8.2);
    camera.lookAt(0, 1.4, 0);

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x172033, 1.1);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff4e0, 1.9);
    key.position.set(7, 11, 8);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rim.position.set(-7, 5, -7);
    scene.add(rim);

    // Sleek studio turntable pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(4.45, 4.85, 0.42, 40),
      new THREE.MeshStandardMaterial({ color: 0x111a2e, roughness: 0.32, metalness: 0.68 }),
    );
    pedestal.position.y = -0.22;
    scene.add(pedestal);

    const pedRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.42, 0.055, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.01;
    scene.add(pedRing);

    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();

    const handleResize = () => {
      const w = container.clientWidth || 320;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener('resize', handleResize);

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      if (!draggingRef.current) {
        yawRef.current += 0.55 * dt;
      }
      if (carRef.current) {
        carRef.current.group.rotation.y = yawRef.current;
        if (boostTimerRef.current > 0) {
          boostTimerRef.current -= dt;
          carRef.current.flame.visible = true;
          carRef.current.flame.scale.set(1, 1, 0.8 + Math.random() * 0.45);
          if (boostTimerRef.current <= 0) {
            setTestingBoost(false);
          }
        } else {
          carRef.current.flame.visible = false;
        }
      }

      renderer.render(scene, camera);
      if (software) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(() => tick(performance.now()), 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick(prevTime);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      if (carRef.current) {
        scene.remove(carRef.current.group);
        carRef.current.dispose();
        carRef.current = null;
      }
      pedestal.geometry.dispose();
      (pedestal.material as THREE.Material).dispose();
      pedRing.geometry.dispose();
      (pedRing.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (carRef.current) {
      scene.remove(carRef.current.group);
      carRef.current.dispose();
    }
    const built = buildCarMesh(
      carId,
      wheelId,
      boostId,
      activePaintHex,
      finishId,
      boostColorOverride,
      boostCoreOverride,
      Boolean(carColorOverride != null),
    );
    built.group.rotation.y = yawRef.current;
    scene.add(built.group);
    carRef.current = built;
  }, [carId, wheelId, boostId, activePaintHex, finishId, boostColorOverride, boostCoreOverride, carColorOverride]);

  useEffect(() => {
    if (!autoBoostKey) return;
    boostTimerRef.current = 2.6;
    setTestingBoost(true);
  }, [autoBoostKey]);

  const onPointerDown = (e: React.PointerEvent) => {
    draggingRef.current = true;
    lastXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    yawRef.current += (e.clientX - lastXRef.current) * 0.012;
    lastXRef.current = e.clientX;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const triggerBoostPreview = () => {
    boostTimerRef.current = 2.4;
    setTestingBoost(true);
  };

  return (
    <div
      className={`rounded-xl bg-[#0d1527] border overflow-hidden transition-colors ${
        isPreviewLocked ? 'border-amber-400/65' : 'border-slate-700/60'
      }`}
    >
      <div
        ref={mountRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="w-full h-[240px] cursor-grab active:cursor-grabbing touch-none"
        style={{
          background: 'radial-gradient(circle at 50% 38%, rgba(30, 58, 118, 0.85), rgba(9, 14, 28, 0.98) 72%)',
        }}
        title="Drag horizontally to rotate vehicle"
      />
      <div className="px-4 py-3.5 border-t border-slate-800/90 space-y-2.5">
        <div>
          <h4 className="font-display text-lg font-bold tracking-wide text-white leading-tight">
            {carColorName ? `${carColorName} ${carInfo.name}` : carInfo.name}
          </h4>
          <p className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span>{activePaintLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{wheelInfo.name}</span>
            <span aria-hidden="true">·</span>
            <span>{activeBoostLabel}</span>
          </p>
        </div>

        {isPreviewLocked && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-500/12 border border-amber-400/35 px-2.5 py-1.5 text-[11px] text-amber-200">
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
              <Eye className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="truncate">Preview only ({lockedPartsLabel || 'locked'})</span>
            </span>
            {onResetPreview && (
              <button
                type="button"
                onClick={onResetPreview}
                className="font-semibold text-amber-300 hover:text-white underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={triggerBoostPreview}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/35 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5" />
            {testingBoost ? 'Firing Boost...' : 'Preview Boost'}
          </button>
          <button
            type="button"
            onClick={() => {
              yawRef.current = 0.65;
            }}
            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Reset rotation angle"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
