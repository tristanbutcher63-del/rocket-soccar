import * as THREE from 'three';
import { BOOSTS_CATALOG, WHEELS_CATALOG } from './catalogs';
import { PaintFinishId } from './types';

export interface BuiltCarMesh {
  group: THREE.Group;
  flame: THREE.Group;
  wheels: THREE.Group[];
  boostColor: number;
  boostCore: number;
  exhaustOffset: THREE.Vector3;
  dispose: () => void;
}

function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(0, 0, size, size);
  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const diag = ((x + y) / step) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, x + step, y + step);
      if (diag) {
        g.addColorStop(0, '#c8c8c8');
        g.addColorStop(0.5, '#f0f0f0');
        g.addColorStop(1, '#585858');
      } else {
        g.addColorStop(0, '#2a2a2a');
        g.addColorStop(0.5, '#7c7c7c');
        g.addColorStop(1, '#242424');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, step, step);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.needsUpdate = true;
  return tex;
}

function getFinishParams(finishId: PaintFinishId): {
  roughness: number;
  metalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  bumpScale: number;
} {
  switch (finishId) {
    case 'matte':
      return { roughness: 0.88, metalness: 0.04, clearcoat: 0, clearcoatRoughness: 0.8, sheen: 0.22, bumpScale: 0 };
    case 'anodized':
      return { roughness: 0.26, metalness: 0.9, clearcoat: 0.88, clearcoatRoughness: 0.14, sheen: 0, bumpScale: 0 };
    case 'metallic':
      return { roughness: 0.17, metalness: 0.78, clearcoat: 1.0, clearcoatRoughness: 0.05, sheen: 0, bumpScale: 0 };
    case 'brushed':
      return { roughness: 0.42, metalness: 0.92, clearcoat: 0.14, clearcoatRoughness: 0.35, sheen: 0, bumpScale: 0 };
    case 'carbon':
      return { roughness: 0.46, metalness: 0.44, clearcoat: 0.62, clearcoatRoughness: 0.2, sheen: 0.1, bumpScale: 0.18 };
    case 'chrome':
      return { roughness: 0.07, metalness: 1.0, clearcoat: 1.0, clearcoatRoughness: 0.03, sheen: 0, bumpScale: 0 };
    case 'glossy':
    default:
      return { roughness: 0.22, metalness: 0.36, clearcoat: 1.0, clearcoatRoughness: 0.07, sheen: 0, bumpScale: 0 };
  }
}

/**
 * Extrude a sleek aerodynamic side profile along car width.
 * Profile coordinates: x = forward (-rear .. +front), y = height.
 * Rotated so +x maps cleanly to +Z (car forward) and symmetric about X=0.
 */
function makeProfileGeo(
  points: Array<[number, number]>,
  width: number,
  bevelSize = 0.14,
  bevelThickness = 0.14,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.05, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevelSize > 0,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function addSpoiler(
  parent: THREE.Group,
  width: number,
  y: number,
  z: number,
  strutH: number,
  bladeMat: THREE.Material,
  strutMat: THREE.Material,
  endplateMat: THREE.Material,
  chord = 0.92,
  rake = 0.18,
): void {
  const wingGroup = new THREE.Group();
  wingGroup.position.set(0, y, z);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, chord), bladeMat);
  blade.rotation.x = rake;
  blade.castShadow = true;
  wingGroup.add(blade);

  // Subtle trailing gurney flap
  const flap = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.18, 0.14), endplateMat);
  flap.position.set(0, 0.11, -chord * 0.44);
  flap.rotation.x = rake * 1.4;
  wingGroup.add(flap);

  // Angled side endplates
  const epGeo = new THREE.BoxGeometry(0.12, 0.62, chord + 0.3);
  const epL = new THREE.Mesh(epGeo, endplateMat);
  epL.position.set(-width / 2, 0.05, -0.05);
  const epR = epL.clone();
  epR.position.x = width / 2;
  wingGroup.add(epL, epR);

  // Dual swept struts
  const strutGeo = new THREE.BoxGeometry(0.16, strutH, 0.36);
  const strutX = Math.min(1.15, width * 0.31);
  const sL = new THREE.Mesh(strutGeo, strutMat);
  sL.position.set(-strutX, -strutH * 0.5, 0.08);
  sL.rotation.x = -0.22;
  const sR = sL.clone();
  sR.position.x = strutX;
  wingGroup.add(sL, sR);

  parent.add(wingGroup);
}

function addDiffuser(parent: THREE.Group, width: number, y: number, z: number, mat: THREE.Material): void {
  const plate = new THREE.Mesh(new THREE.BoxGeometry(width, 0.42, 0.36), mat);
  plate.position.set(0, y, z);
  parent.add(plate);
  const finCount = 4;
  for (let i = 0; i < finCount; i++) {
    const fx = -width * 0.36 + (i / (finCount - 1)) * width * 0.72;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.38, 0.44), mat);
    fin.position.set(fx, y - 0.06, z - 0.14);
    parent.add(fin);
  }
}

export function buildCarMesh(
  carId: string,
  wheelId: string,
  boostId: string,
  paintHex: number,
  finishId: PaintFinishId = 'glossy',
  boostColorOverride?: number | null,
  boostCoreOverride?: number | null,
  carPainted = false,
): BuiltCarMesh {
  const group = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const finish = getFinishParams(finishId);
  const ownedTextures: THREE.Texture[] = [];

  let carbonTex: THREE.CanvasTexture | null = null;
  if (finishId === 'carbon') {
    carbonTex = createCarbonWeaveTexture();
    ownedTextures.push(carbonTex);
  }

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: finish.roughness,
    metalness: finish.metalness,
    clearcoat: finish.clearcoat,
    clearcoatRoughness: finish.clearcoatRoughness,
    sheen: finish.sheen,
    bumpMap: carbonTex,
    bumpScale: finish.bumpScale,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x101521,
    roughness: 0.72,
    metalness: 0.22,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x222c3f,
    roughness: 0.4,
    metalness: 0.78,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe6f5,
    roughness: 0.16,
    metalness: 0.92,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.32,
    metalness: 0.2,
    transparent: true,
    opacity: 0.24,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c243d,
    roughness: 0.06,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xeef8ff });
  const drlMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff2747 });

  const wheelCfg = WHEELS_CATALOG.find((w) => w.id === wheelId) ?? WHEELS_CATALOG[0];
  const boostCfg = BOOSTS_CATALOG.find((b) => b.id === boostId) ?? BOOSTS_CATALOG[0];
  const activeBoostColor = boostColorOverride ?? boostCfg.hex;
  const activeBoostCore = boostCoreOverride ?? boostCfg.core;

  let wheelRadius = 0.88;
  let wheelY = 0.88;
  let wheelX = 1.82;
  let wheelZ = 2.08;
  let headlightY = 1.12;
  let headlightZ = 3.22;
  let headlightSpan = 2.4;
  let taillightY = 1.38;
  let taillightZ = -3.12;
  let exhaustY = 0.95;
  let exhaustZ = -3.32;

  // Underbody skid tray keeps every car grounded visually
  const addSkirt = (w: number, l: number, y = 0.62) => {
    const sk = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, l), trimMat);
    sk.position.set(0, y, 0);
    group.add(sk);
  };

  if (carId === 'dominus') {
    // Sleek Muscle Supercar Fastback
    wheelZ = 2.26;
    wheelX = 1.86;
    headlightY = 0.98;
    headlightZ = 3.55;
    headlightSpan = 2.6;
    taillightY = 1.2;
    taillightZ = -3.45;
    exhaustY = 0.8;
    exhaustZ = -3.52;

    const bodyGeo = makeProfileGeo(
      [
        [-3.45, 0.64],
        [3.38, 0.64],
        [3.52, 0.92],
        [3.15, 1.22],
        [1.15, 1.38],
        [0.15, 1.44],
        [-3.28, 1.4],
        [-3.48, 1.05],
      ],
      3.56,
      0.14,
      0.16,
    );
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    group.add(body);

    const canopyGeo = makeProfileGeo(
      [
        [-2.4, 1.36],
        [0.72, 1.36],
        [-0.18, 2.02],
        [-1.38, 2.04],
      ],
      2.62,
      0.1,
      0.12,
    );
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.castShadow = true;
    group.add(canopy);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.14, 1.25), bodyMat);
    roofCap.position.set(0, 2.09, -0.78);
    const hoodBlower = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 1.75), darkMetalMat);
    hoodBlower.position.set(0, 1.46, 1.85);
    const hoodVents = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.55), trimMat);
    hoodVents.position.set(0, 1.41, 2.2);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(3.68, 0.14, 0.72), trimMat);
    splitter.position.set(0, 0.54, 3.35);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 4.9), stripeMat);
    stripe.position.set(0, 1.52, 0.85);
    group.add(roofCap, hoodBlower, hoodVents, splitter, stripe);

    addSkirt(3.66, 6.2, 0.58);
    addDiffuser(group, 3.1, 0.76, -3.45, trimMat);
    addSpoiler(group, 3.68, 2.08, -3.05, 0.72, bodyMat, darkMetalMat, trimMat, 0.9, 0.22);
  } else if (carId === 'merc') {
    // Armored Heavy Sport Van
    wheelRadius = 0.96;
    wheelY = 0.96;
    wheelX = 1.92;
    wheelZ = 2.06;
    headlightY = 1.32;
    headlightZ = 3.28;
    headlightSpan = 2.6;
    taillightY = 1.65;
    taillightZ = -3.22;
    exhaustY = 0.88;
    exhaustZ = -3.32;

    const bodyGeo = makeProfileGeo(
      [
        [-3.18, 0.78],
        [3.12, 0.78],
        [3.24, 1.2],
        [3.08, 1.82],
        [2.28, 2.86],
        [1.7, 3.12],
        [-2.85, 3.12],
        [-3.18, 2.68],
      ],
      3.7,
      0.16,
      0.18,
    );
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    group.add(body);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.82, 0.3), glassMat);
    visor.position.set(0, 2.42, 2.62);
    visor.rotation.x = -0.58;
    const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 4.1), glassMat);
    sideGlassL.position.set(-1.86, 2.38, -0.3);
    const sideGlassR = sideGlassL.clone();
    sideGlassR.position.x = 1.86;
    const armorSkirtL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 5.8), darkMetalMat);
    armorSkirtL.position.set(-1.84, 1.22, 0);
    const armorSkirtR = armorSkirtL.clone();
    armorSkirtR.position.x = 1.84;
    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.56, 0.36), chromeMat);
    bullBar.position.set(0, 1.0, 3.3);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.16, 3.9), darkMetalMat);
    rack.position.set(0, 3.32, -0.55);
    const roofLights = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.2, 0.22), headlightMat);
    roofLights.position.set(0, 3.32, 1.48);
    group.add(visor, sideGlassL, sideGlassR, armorSkirtL, armorSkirtR, bullBar, rack, roofLights);
    addDiffuser(group, 3.3, 0.9, -3.22, darkMetalMat);
  } else if (carId === 'hauler') {
    // Futuristic Wedge Cyber Pickup
    wheelRadius = 0.96;
    wheelY = 0.96;
    wheelX = 1.92;
    wheelZ = 2.2;
    headlightY = 1.56;
    headlightZ = 3.24;
    headlightSpan = 3.1;
    taillightY = 1.66;
    taillightZ = -3.32;
    exhaustY = 0.95;
    exhaustZ = -3.4;

    const bodyGeo = makeProfileGeo(
      [
        [-3.32, 0.84],
        [3.22, 0.84],
        [3.28, 1.48],
        [1.15, 2.52],
        [-0.55, 2.52],
        [-3.28, 1.72],
      ],
      3.56,
      0.1,
      0.12,
    );
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    group.add(body);

    const glassGeo = makeProfileGeo(
      [
        [-0.1, 1.92],
        [2.25, 1.72],
        [1.08, 2.46],
        [-0.2, 2.46],
      ],
      3.06,
      0.06,
      0.08,
    );
    const glass = new THREE.Mesh(glassGeo, glassMat);
    group.add(glass);

    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.2, 2.48), trimMat);
    bedFloor.position.set(0, 1.78, -2.02);
    const railMat = new THREE.MeshBasicMaterial({ color: 0x00eaff });
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.65), railMat);
    railL.position.set(-1.62, 1.98, -2.02);
    railL.rotation.x = 0.18;
    const railR = railL.clone();
    railR.position.x = 1.62;
    const frontLed = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.16, 0.2), headlightMat);
    frontLed.position.set(0, 1.56, 3.28);
    group.add(bedFloor, railL, railR, frontLed);
    addSkirt(3.64, 6.2, 0.72);
    addDiffuser(group, 3.2, 0.92, -3.32, darkMetalMat);
  } else if (carId === 'fennec') {
    // Sculpted Turbo Rally Hatchback
    wheelZ = 1.96;
    wheelX = 1.84;
    headlightY = 1.18;
    headlightZ = 3.04;
    headlightSpan = 2.4;
    taillightY = 1.38;
    taillightZ = -2.98;
    exhaustY = 0.85;
    exhaustZ = -3.05;

    const bodyGeo = makeProfileGeo(
      [
        [-2.94, 0.66],
        [2.9, 0.66],
        [3.04, 1.15],
        [2.78, 1.56],
        [1.1, 1.64],
        [-2.86, 1.64],
        [-2.98, 1.1],
      ],
      3.58,
      0.15,
      0.16,
    );
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    group.add(body);

    const cabGeo = makeProfileGeo(
      [
        [-2.52, 1.58],
        [1.15, 1.58],
        [0.42, 2.48],
        [-2.18, 2.48],
      ],
      3.06,
      0.12,
      0.14,
    );
    const cab = new THREE.Mesh(cabGeo, bodyMat);
    cab.castShadow = true;
    const glass = new THREE.Mesh(
      makeProfileGeo(
        [
          [-2.36, 1.68],
          [1.06, 1.68],
          [0.44, 2.34],
          [-2.14, 2.34],
        ],
        2.96,
        0.04,
        0.06,
      ),
      glassMat,
    );
    const hoodIntake = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.9), trimMat);
    hoodIntake.position.set(0, 1.69, 1.9);
    const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.24, 0.92), darkMetalMat);
    roofScoop.position.set(0, 2.66, -0.35);
    const fogBar = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.14, 0.18), trimMat);
    fogBar.position.set(0, 0.88, 3.04);
    group.add(cab, glass, hoodIntake, roofScoop, fogBar);

    addSkirt(3.72, 5.6, 0.62);
    addDiffuser(group, 3.0, 0.82, -2.98, trimMat);
    addSpoiler(group, 3.24, 2.52, -2.45, 0.36, bodyMat, darkMetalMat, trimMat, 0.64, 0.16);
  } else if (carId === 'viper') {
    // Low-Slung LeMans Prototype Hypercar
    wheelRadius = 0.84;
    wheelY = 0.84;
    wheelX = 1.88;
    wheelZ = 2.28;
    headlightY = 0.94;
    headlightZ = 3.56;
    headlightSpan = 2.7;
    taillightY = 1.12;
    taillightZ = -3.52;
    exhaustY = 0.82;
    exhaustZ = -3.6;

    const bodyGeo = makeProfileGeo(
      [
        [-3.52, 0.56],
        [3.42, 0.56],
        [3.56, 0.84],
        [3.12, 1.16],
        [1.45, 1.24],
        [-3.38, 1.22],
        [-3.56, 0.92],
      ],
      3.52,
      0.14,
      0.16,
    );
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    group.add(body);

    const pod = new THREE.Mesh(
      makeProfileGeo(
        [
          [-1.75, 1.18],
          [1.62, 1.18],
          [0.65, 1.88],
          [-0.95, 1.9],
        ],
        1.98,
        0.18,
        0.18,
      ),
      glassMat,
    );
    pod.castShadow = true;
    const fin = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.18, 1.24],
          [-0.82, 1.24],
          [-0.95, 1.96],
          [-3.05, 1.72],
        ],
        0.16,
        0.03,
        0.03,
      ),
      bodyMat,
    );
    const sidePodL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.48, 3.2), trimMat);
    sidePodL.position.set(-1.74, 0.9, -0.3);
    const sidePodR = sidePodL.clone();
    sidePodR.position.x = 1.74;
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(3.74, 0.14, 0.82), darkMetalMat);
    splitter.position.set(0, 0.48, 3.36);
    group.add(pod, fin, sidePodL, sidePodR, splitter);

    addDiffuser(group, 3.15, 0.72, -3.52, trimMat);
    addSpoiler(group, 3.88, 2.22, -3.18, 1.02, darkMetalMat, chromeMat, bodyMat, 1.02, 0.2);
  } else if (carId === 'titan') {
    // Lifted Trophy Monster 4x4
    wheelRadius = 1.34;
    wheelY = 1.34;
    wheelX = 2.22;
    wheelZ = 2.15;
    headlightY = 2.38;
    headlightZ = 3.12;
    headlightSpan = 2.7;
    taillightY = 2.48;
    taillightZ = -3.02;
    exhaustY = 1.62;
    exhaustZ = -3.12;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.62, 5.6), trimMat);
    frame.position.y = 1.56;
    const axleF = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.28, 0.34), darkMetalMat);
    axleF.position.set(0, 1.34, wheelZ);
    const axleR = axleF.clone();
    axleR.position.z = -wheelZ;
    group.add(frame, axleF, axleR);

    // 4 glowing coilover shock struts
    const shockMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.6 });
    for (const sx of [-1.45, 1.45]) {
      for (const sz of [wheelZ, -wheelZ]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.05, 8), shockMat);
        strut.position.set(sx, 1.85, sz);
        strut.rotation.z = sx > 0 ? 0.2 : -0.2;
        group.add(strut);
      }
    }

    const body = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.02, 1.82],
          [2.96, 1.82],
          [3.1, 2.38],
          [2.85, 2.86],
          [1.2, 2.94],
          [0.52, 3.88],
          [-1.35, 3.88],
          [-1.65, 2.94],
          [-3.0, 2.92],
        ],
        3.56,
        0.14,
        0.16,
      ),
      bodyMat,
    );
    body.castShadow = true;
    const wind = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.72, 0.26), glassMat);
    wind.position.set(0, 3.4, 0.88);
    wind.rotation.x = -0.62;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.24, 0.28), new THREE.MeshBasicMaterial({ color: 0xffd24a }));
    bar.position.set(0, 4.02, 0.45);
    const bull = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.72, 0.42), chromeMat);
    bull.position.set(0, 2.15, 3.12);
    const rollL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.0, 8), chromeMat);
    rollL.position.set(-1.35, 3.2, -1.95);
    rollL.rotation.x = 0.72;
    const rollR = rollL.clone();
    rollR.position.x = 1.35;
    group.add(body, wind, bar, bull, rollL, rollR);
    addDiffuser(group, 3.1, 1.9, -3.02, darkMetalMat);
  } else if (carId === 'alpha_gt') {
    // Alpha Sovereign Gold (0.01% Edition Hyper-GT)
    wheelRadius = 0.88;
    wheelY = 0.88;
    wheelX = 1.9;
    wheelZ = 2.34;
    headlightY = 0.98;
    headlightZ = 3.68;
    headlightSpan = 2.8;
    taillightY = 1.18;
    taillightZ = -3.6;
    exhaustY = 0.86;
    exhaustZ = -3.68;

    const goldMat = new THREE.MeshPhysicalMaterial({
      color: carPainted ? paintHex : 0xffcf33,
      roughness: finishId === 'glossy' ? 0.14 : finish.roughness,
      metalness: finishId === 'matte' ? 0.35 : Math.max(0.75, finish.metalness),
      clearcoat: finish.clearcoat,
      clearcoatRoughness: finish.clearcoatRoughness,
      sheen: finish.sheen,
      bumpMap: carbonTex,
      bumpScale: finish.bumpScale,
      emissive: carPainted ? paintHex : 0x6b4700,
      emissiveIntensity: carPainted ? 0.18 : finishId === 'matte' ? 0.18 : 0.35,
    });
    const goldGlowMat = new THREE.MeshBasicMaterial({ color: carPainted ? paintHex : 0xfff08a });

    const body = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.6, 0.58],
          [3.5, 0.58],
          [3.68, 0.88],
          [3.18, 1.24],
          [1.45, 1.3],
          [-3.42, 1.28],
          [-3.64, 0.96],
        ],
        3.62,
        0.16,
        0.18,
      ),
      goldMat,
    );
    body.castShadow = true;
    const pod = new THREE.Mesh(
      makeProfileGeo(
        [
          [-1.88, 1.22],
          [1.68, 1.22],
          [0.68, 1.98],
          [-1.08, 2.0],
        ],
        2.12,
        0.18,
        0.18,
      ),
      glassMat,
    );
    pod.castShadow = true;
    const fin = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.3, 1.28],
          [-0.86, 1.28],
          [-1.0, 2.1],
          [-3.18, 1.82],
        ],
        0.18,
        0.04,
        0.04,
      ),
      goldMat,
    );
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.14, 0.84), goldGlowMat);
    splitter.position.set(0, 0.5, 3.45);
    const haloStrip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 2.4), goldGlowMat);
    haloStrip.position.set(0, 2.06, -0.15);
    group.add(body, pod, fin, splitter, haloStrip);

    addDiffuser(group, 3.3, 0.74, -3.6, darkMetalMat);
    addSpoiler(group, 4.02, 2.38, -3.28, 1.12, goldMat, chromeMat, goldGlowMat, 1.14, 0.22);
  } else if (carId === 'phantom_rs') {
    // Phantom RS — Twin-Duct Track Coupe with Ducktail Wing
    wheelZ = 2.18;
    wheelX = 1.84;
    headlightY = 1.04;
    headlightZ = 3.44;
    headlightSpan = 2.52;
    taillightY = 1.3;
    taillightZ = -3.3;
    exhaustY = 0.86;
    exhaustZ = -3.4;

    const body = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.32, 0.62],
          [3.28, 0.62],
          [3.48, 0.94],
          [2.98, 1.28],
          [1.22, 1.4],
          [-2.85, 1.44],
          [-3.38, 1.68],
          [-3.44, 1.02],
        ],
        3.52,
        0.14,
        0.16,
      ),
      bodyMat,
    );
    body.castShadow = true;
    const canopy = new THREE.Mesh(
      makeProfileGeo(
        [
          [-2.12, 1.36],
          [1.14, 1.36],
          [0.24, 2.16],
          [-1.36, 2.18],
        ],
        2.56,
        0.12,
        0.14,
      ),
      glassMat,
    );
    canopy.castShadow = true;
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.12, 1.44), darkMetalMat);
    roofCap.position.set(0, 2.22, -0.58);
    const hoodDuct = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 1.1), trimMat);
    hoodDuct.position.set(0, 1.39, 1.92);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(3.74, 0.14, 0.68), darkMetalMat);
    splitter.position.set(0, 0.56, 3.24);
    for (const sx of [-0.52, 0.52]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 4.9), stripeMat);
      st.position.set(sx, 1.5, 0.62);
      group.add(st);
    }
    for (const sx of [-1.84, 1.84]) {
      const duct = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.5, 1.65), trimMat);
      duct.position.set(sx, 1.05, -0.42);
      group.add(duct);
    }
    const duckLip = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.16, 0.42), darkMetalMat);
    duckLip.position.set(0, 1.72, -3.32);
    duckLip.rotation.x = 0.28;
    group.add(body, canopy, roofCap, hoodDuct, splitter, duckLip);

    addSkirt(3.64, 5.8, 0.56);
    addDiffuser(group, 3.12, 0.74, -3.34, trimMat);
  } else if (carId === 'comet_gt') {
    // Comet GT-R — Widebody Street Tuner with Swan-Neck GT Wing
    wheelZ = 2.24;
    wheelX = 1.92;
    headlightY = 0.98;
    headlightZ = 3.5;
    headlightSpan = 2.66;
    taillightY = 1.24;
    taillightZ = -3.38;
    exhaustY = 0.8;
    exhaustZ = -3.48;

    const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const body = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.42, 0.6],
          [3.38, 0.6],
          [3.56, 0.88],
          [3.12, 1.2],
          [1.36, 1.34],
          [-3.26, 1.36],
          [-3.48, 0.98],
        ],
        3.62,
        0.14,
        0.16,
      ),
      bodyMat,
    );
    body.castShadow = true;
    const canopy = new THREE.Mesh(
      makeProfileGeo(
        [
          [-2.38, 1.32],
          [1.24, 1.32],
          [0.2, 2.08],
          [-1.28, 2.1],
        ],
        2.52,
        0.12,
        0.14,
      ),
      glassMat,
    );
    canopy.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 1.36), bodyMat);
    roof.position.set(0, 2.14, -0.56);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.14, 0.82), darkMetalMat);
    splitter.position.set(0, 0.52, 3.32);
    const grillGlow = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 0.14), glowMat);
    grillGlow.position.set(0, 0.72, 3.56);
    for (const sx of [-1.88, 1.88]) {
      const flareF = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.66, 1.92), bodyMat);
      flareF.position.set(sx, 1.0, 2.16);
      const flareR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.7, 2.02), bodyMat);
      flareR.position.set(sx, 1.02, -2.14);
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.58), darkMetalMat);
      canard.position.set(sx * 1.02, 0.82, 3.16);
      canard.rotation.z = Math.sign(sx) * -0.18;
      group.add(flareF, flareR, canard);
    }
    group.add(body, canopy, roof, splitter, grillGlow);

    addSkirt(3.9, 5.9, 0.54);
    addDiffuser(group, 3.32, 0.72, -3.44, darkMetalMat);
    addSpoiler(group, 4.14, 2.42, -3.14, 1.06, darkMetalMat, chromeMat, glowMat, 1.18, 0.2);
  } else if (carId === 'valkyrie') {
    // Valkyrie Evo — Razor-Edged Wedge Prototype with Glowing Dorsal Blade
    wheelZ = 2.34;
    wheelX = 1.9;
    headlightY = 0.9;
    headlightZ = 3.66;
    headlightSpan = 2.48;
    taillightY = 1.16;
    taillightZ = -3.52;
    exhaustY = 0.84;
    exhaustZ = -3.6;

    const accentGlow = new THREE.MeshBasicMaterial({ color: 0xc084fc });
    const body = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.58, 0.58],
          [3.48, 0.58],
          [3.74, 0.78],
          [3.12, 1.12],
          [1.56, 1.24],
          [-3.38, 1.28],
          [-3.62, 0.94],
        ],
        3.36,
        0.14,
        0.16,
      ),
      bodyMat,
    );
    body.castShadow = true;
    const pod = new THREE.Mesh(
      makeProfileGeo(
        [
          [-1.92, 1.18],
          [1.76, 1.18],
          [0.58, 1.92],
          [-1.08, 1.94],
        ],
        2.06,
        0.18,
        0.2,
      ),
      glassMat,
    );
    pod.castShadow = true;
    const dorsal = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.36, 1.24],
          [-0.92, 1.24],
          [-1.02, 2.12],
          [-3.18, 1.84],
        ],
        0.16,
        0.04,
        0.04,
      ),
      darkMetalMat,
    );
    const dorsalGlow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 2.28), accentGlow);
    dorsalGlow.position.set(0, 2.02, -2.06);
    dorsalGlow.rotation.x = -0.11;
    const noseEdge = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.12, 0.74), accentGlow);
    noseEdge.position.set(0, 0.52, 3.48);
    for (const sx of [-1.72, 1.72]) {
      const sidePod = new THREE.Mesh(
        makeProfileGeo(
          [
            [-3.12, 0.64],
            [1.64, 0.64],
            [1.24, 1.22],
            [-2.94, 1.28],
          ],
          0.62,
          0.08,
          0.08,
        ),
        bodyMat,
      );
      sidePod.position.x = sx;
      sidePod.castShadow = true;
      const fin = new THREE.Mesh(
        makeProfileGeo(
          [
            [-3.48, 1.22],
            [-2.24, 1.22],
            [-2.82, 2.18],
            [-3.52, 2.06],
          ],
          0.14,
          0.03,
          0.03,
        ),
        darkMetalMat,
      );
      fin.position.x = sx * 0.94;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 3.8), accentGlow);
      trim.position.set(sx * 1.18, 0.64, -0.4);
      group.add(sidePod, fin, trim);
    }
    group.add(body, pod, dorsal, dorsalGlow, noseEdge);

    addDiffuser(group, 3.24, 0.7, -3.56, darkMetalMat);
    addSpoiler(group, 3.92, 2.26, -3.3, 1.0, darkMetalMat, chromeMat, accentGlow, 1.08, 0.22);
  } else if (carId === 'kronos') {
    // Kronos X9 — Concept Hypercar with Split Dual-Plane Wing & Energy Core
    wheelZ = 2.32;
    wheelX = 1.94;
    headlightY = 0.94;
    headlightZ = 3.68;
    headlightSpan = 2.68;
    taillightY = 1.22;
    taillightZ = -3.52;
    exhaustY = 0.88;
    exhaustZ = -3.6;

    const coreGlow = new THREE.MeshBasicMaterial({ color: 0xff7a29 });
    const body = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.56, 0.58],
          [3.5, 0.58],
          [3.76, 0.84],
          [3.24, 1.22],
          [1.48, 1.28],
          [-3.4, 1.3],
          [-3.62, 0.96],
        ],
        3.68,
        0.16,
        0.18,
      ),
      bodyMat,
    );
    body.castShadow = true;
    const canopy = new THREE.Mesh(
      makeProfileGeo(
        [
          [-1.96, 1.24],
          [1.72, 1.24],
          [0.64, 1.98],
          [-1.16, 2.02],
        ],
        2.16,
        0.18,
        0.18,
      ),
      glassMat,
    );
    canopy.castShadow = true;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 2.36), darkMetalMat);
    spine.position.set(0, 2.04, -0.34);
    const reactor = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.3, 0.24), coreGlow);
    reactor.position.set(0, 1.32, -2.55);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(3.98, 0.14, 0.88), darkMetalMat);
    splitter.position.set(0, 0.5, 3.46);
    const splitGlow = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.14), coreGlow);
    splitGlow.position.set(0, 0.56, 3.88);
    // Split dual-plane rear wing blades
    for (const sx of [-1.2, 1.2]) {
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 0.86), darkMetalMat);
      wingL.position.set(sx, 2.32, -3.28);
      wingL.rotation.z = Math.sign(sx) * -0.1;
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.52), chromeMat);
      pylon.position.set(sx * 0.72, 1.78, -3.14);
      const endp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 1.04), coreGlow);
      endp.position.set(sx * 1.66, 2.24, -3.28);
      const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 4.1), coreGlow);
      sideBlade.position.set(sx * 1.62, 0.64, -0.1);
      group.add(wingL, pylon, endp, sideBlade);
    }
    group.add(body, canopy, spine, reactor, splitter, splitGlow);

    addDiffuser(group, 3.36, 0.74, -3.56, darkMetalMat);
  } else if (carId === 'celestial') {
    // Celestial Zenith — Platinum Starlight Alpha Hypercar (0.01%)
    wheelZ = 2.34;
    wheelX = 1.92;
    headlightY = 0.92;
    headlightZ = 3.7;
    headlightSpan = 2.7;
    taillightY = 1.18;
    taillightZ = -3.54;
    exhaustY = 0.86;
    exhaustZ = -3.62;

    const platMat = new THREE.MeshPhysicalMaterial({
      color: carPainted ? paintHex : 0xe6f4ff,
      metalness: Math.min(1, finish.metalness + 0.15),
      roughness: Math.max(0.06, finish.roughness * 0.85),
      clearcoat: finish.clearcoat,
      clearcoatRoughness: finish.clearcoatRoughness,
      bumpMap: carbonTex,
      bumpScale: finish.bumpScale,
      emissive: carPainted ? paintHex : 0x0ea5e9,
      emissiveIntensity: carPainted ? 0.16 : finishId === 'matte' ? 0.16 : 0.3,
    });
    const starGlowMat = new THREE.MeshBasicMaterial({ color: carPainted ? paintHex : 0x7dd3fc });
    const pureWhiteGlow = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const body = new THREE.Mesh(
      makeProfileGeo(
        [
          [-3.62, 0.58],
          [3.54, 0.58],
          [3.78, 0.84],
          [3.22, 1.2],
          [1.54, 1.28],
          [-3.44, 1.28],
          [-3.66, 0.96],
        ],
        3.66,
        0.16,
        0.18,
      ),
      platMat,
    );
    body.castShadow = true;
    const canopy = new THREE.Mesh(
      makeProfileGeo(
        [
          [-1.92, 1.22],
          [1.76, 1.22],
          [0.64, 1.96],
          [-1.12, 1.98],
        ],
        2.1,
        0.2,
        0.2,
      ),
      glassMat,
    );
    canopy.castShadow = true;
    const halo = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 2.52), pureWhiteGlow);
    halo.position.set(0, 2.04, -0.18);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 0.88), starGlowMat);
    splitter.position.set(0, 0.5, 3.48);
    for (const sx of [-1.45, 1.45]) {
      const fin = new THREE.Mesh(
        makeProfileGeo(
          [
            [-3.42, 1.26],
            [-1.36, 1.26],
            [-1.88, 2.04],
            [-3.38, 1.88],
          ],
          0.14,
          0.03,
          0.03,
        ),
        platMat,
      );
      fin.position.x = sx;
      const glowRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 4.4), starGlowMat);
      glowRail.position.set(sx * 1.32, 0.62, -0.18);
      group.add(fin, glowRail);
    }
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.14, 10, 28, Math.PI), starGlowMat);
    crescent.position.set(0, 1.32, -3.26);
    crescent.rotation.x = -0.32;
    group.add(body, canopy, halo, splitter, crescent);

    addDiffuser(group, 3.36, 0.72, -3.6, darkMetalMat);
    addSpoiler(group, 4.1, 2.38, -3.32, 1.12, platMat, chromeMat, starGlowMat, 1.14, 0.22);
  } else {
    // Octane Striker (Starter Iconic Winged Coupe)
    wheelZ = 2.06;
    wheelX = 1.82;
    headlightY = 1.08;
    headlightZ = 3.24;
    headlightSpan = 2.35;
    taillightY = 1.38;
    taillightZ = -3.08;
    exhaustY = 0.92;
    exhaustZ = -3.22;

    const bodyGeo = makeProfileGeo(
      [
        [-3.06, 0.64],
        [3.04, 0.64],
        [3.24, 0.96],
        [2.78, 1.34],
        [1.12, 1.48],
        [-2.94, 1.48],
        [-3.14, 1.05],
      ],
      3.44,
      0.14,
      0.16,
    );
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    group.add(body);

    const canopyGeo = makeProfileGeo(
      [
        [-2.24, 1.44],
        [1.04, 1.44],
        [0.14, 2.32],
        [-1.62, 2.34],
      ],
      2.66,
      0.12,
      0.14,
    );
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.castShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.14, 1.6), bodyMat);
    roof.position.set(0, 2.38, -0.74);
    const noseTrim = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.26, 0.72), trimMat);
    noseTrim.position.set(0, 0.7, 3.0);
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 1.15), darkMetalMat);
    scoop.position.set(0, 1.54, 1.72);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 4.4), stripeMat);
    stripe.position.set(0, 1.62, 0.92);
    group.add(canopy, roof, noseTrim, scoop, stripe);

    addSkirt(3.54, 5.5, 0.58);
    addDiffuser(group, 2.95, 0.78, -3.08, trimMat);
    addSpoiler(group, 3.56, 2.48, -2.74, 0.94, darkMetalMat, chromeMat, bodyMat, 0.88, 0.2);
  }

  // Sculpted LED Headlights + DRL Accent Bars
  const hlOffset = headlightSpan * 0.5;
  const hlGeo = new THREE.BoxGeometry(0.76, 0.2, 0.18);
  const hlL = new THREE.Mesh(hlGeo, headlightMat);
  hlL.position.set(-hlOffset, headlightY, headlightZ);
  const hlR = hlL.clone();
  hlR.position.x = hlOffset;
  const drlGeo = new THREE.BoxGeometry(0.84, 0.08, 0.2);
  const drlL = new THREE.Mesh(drlGeo, drlMat);
  drlL.position.set(-hlOffset, headlightY - 0.12, headlightZ + 0.02);
  const drlR = drlL.clone();
  drlR.position.x = hlOffset;
  group.add(hlL, hlR, drlL, drlR);

  // Full-Width Aggressive LED Taillight Bar
  const tlBar = new THREE.Mesh(new THREE.BoxGeometry(headlightSpan + 0.65, 0.18, 0.18), taillightMat);
  tlBar.position.set(0, taillightY, taillightZ);
  group.add(tlBar);

  // Dual Metallic Exhaust Tips with recessed dark core
  const exGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.58, 14);
  exGeo.rotateX(Math.PI / 2);
  const exCoreGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.6, 12);
  exCoreGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.74, 0.74]) {
    const ex = new THREE.Mesh(exGeo, chromeMat);
    ex.position.set(sx, exhaustY, exhaustZ + 0.22);
    const core = new THREE.Mesh(exCoreGeo, trimMat);
    core.position.set(sx, exhaustY, exhaustZ + 0.2);
    group.add(ex, core);
  }

  // Upgraded Multi-Spoke Alloy Wheels with Brake Rotor, Caliper & Optional Neon Ring
  const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.78, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const rimBarrelGeo = new THREE.CylinderGeometry(wheelRadius * 0.66, wheelRadius * 0.66, 0.82, 18);
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const rotorGeo = new THREE.CylinderGeometry(wheelRadius * 0.48, wheelRadius * 0.48, 0.52, 14);
  rotorGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wheelRadius * 0.18, wheelRadius * 0.18, 0.88, 12);
  hubGeo.rotateZ(Math.PI / 2);

  const rimMat = new THREE.MeshStandardMaterial({
    color: wheelCfg.rim,
    roughness: 0.2,
    metalness: 0.88,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.35,
    metalness: 0.85,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: wheelCfg.glow ?? 0xef4444,
    roughness: 0.35,
    metalness: 0.4,
  });

  const wheelCoords: Array<[number, number, number]> = [
    [-wheelX, wheelY, wheelZ],
    [wheelX, wheelY, wheelZ],
    [-wheelX, wheelY, -wheelZ],
    [wheelX, wheelY, -wheelZ],
  ];

  wheelCoords.forEach(([wx, wy, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);

    const tire = new THREE.Mesh(tireGeo, trimMat);
    tire.castShadow = true;
    const barrel = new THREE.Mesh(rimBarrelGeo, darkMetalMat);
    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.32, wheelRadius * 0.36, 0.22), caliperMat);
    caliper.position.set(Math.sign(wx) * 0.16, wheelRadius * 0.22, -wheelRadius * 0.22);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    wg.add(tire, barrel, rotor, caliper, hub);

    // 5 crisp alloy star spokes
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, wheelRadius * 0.62, 0.11),
        rimMat,
      );
      spoke.position.set(
        Math.sign(wx) * 0.36,
        Math.cos(ang) * wheelRadius * 0.32,
        Math.sin(ang) * wheelRadius * 0.32,
      );
      spoke.rotation.x = ang;
      wg.add(spoke);
    }

    // Outer lip ring
    const lipRing = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius * 0.64, 0.055, 8, 22),
      rimMat,
    );
    lipRing.rotation.y = Math.PI / 2;
    lipRing.position.x = Math.sign(wx) * 0.4;
    wg.add(lipRing);

    if (wheelCfg.glow !== null) {
      const glowRing = new THREE.Mesh(
        new THREE.TorusGeometry(wheelRadius * 0.56, 0.08, 8, 24),
        new THREE.MeshBasicMaterial({ color: wheelCfg.glow }),
      );
      glowRing.rotation.y = Math.PI / 2;
      glowRing.position.x = Math.sign(wx) * 0.42;
      wg.add(glowRing);
    }

    wheels.push(wg);
    group.add(wg);
  });

  // Multi-layered Dual Rocket Boost Flame
  const flame = new THREE.Group();
  flame.position.set(0, exhaustY, exhaustZ);
  const outerMat = new THREE.MeshBasicMaterial({
    color: activeBoostColor,
    transparent: true,
    opacity: 0.88,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: activeBoostCore,
  });

  for (const side of [-0.74, 0.74]) {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.56, 3.9, 12), outerMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(side, 0, -1.9);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.4, 10), coreMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(side, 0, -1.25);
    flame.add(outer, inner);
  }
  flame.visible = false;
  group.add(flame);

  const dispose = () => {
    const seenGeo = new Set<THREE.BufferGeometry>();
    const seenMat = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!seenGeo.has(obj.geometry)) {
          obj.geometry.dispose();
          seenGeo.add(obj.geometry);
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!seenMat.has(m)) {
            m.dispose();
            seenMat.add(m);
          }
        });
      }
    });
    ownedTextures.forEach((tex) => tex.dispose());
  };

  return {
    group,
    flame,
    wheels,
    boostColor: activeBoostColor,
    boostCore: activeBoostCore,
    exhaustOffset: new THREE.Vector3(0, exhaustY, exhaustZ - 0.5),
    dispose,
  };
}
