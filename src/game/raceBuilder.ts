import * as THREE from 'three';
import { RaceTrackConfig, RaceTrackId } from './types';

export interface TrackSample {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  t: number;
  dist: number;
  halfWidth: number;
  isGap: boolean;
  isLaunchPad: boolean;
}

export interface RaceRingEntity {
  index: number;
  sampleIdx: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  radius: number;
  isAerial: boolean;
  mesh: THREE.Group;
  torusMat: THREE.MeshStandardMaterial;
  beacon: THREE.Mesh;
  baseColor: number;
}

export interface RaceBoostPadEntity {
  pos: THREE.Vector3;
  baseY: number;
  amount: number;
  cooldown: number;
  base: THREE.Mesh;
  orb: THREE.Mesh;
}

export interface TrackObstacleEntity {
  kind: 'barrier' | 'sweeper' | 'pylon';
  sampleIdx: number;
  basePos: THREE.Vector3;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  halfWidth: number;
  depth: number;
  height: number;
  baseLat: number;
  currentLat: number;
  sweepAmp: number;
  sweepSpeed: number;
  phase: number;
  mesh: THREE.Group;
}

export interface TrackSpeedPadEntity {
  sampleIdx: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  halfWidth: number;
  halfLength: number;
  mesh: THREE.Group;
}

export interface TrackRampEntity {
  sampleIdx: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  halfWidth: number;
  halfLength: number;
  height: number;
  targetObstacleIdx: number;
  mesh: THREE.Group;
}

export interface BuiltRaceTrack {
  config: RaceTrackConfig;
  group: THREE.Group;
  samples: TrackSample[];
  totalLength: number;
  rings: RaceRingEntity[];
  boostPads: RaceBoostPadEntity[];
  obstacles: TrackObstacleEntity[];
  speedPads: TrackSpeedPadEntity[];
  ramps: TrackRampEntity[];
  ambientParticles: THREE.Points | null;
  particleDriftY: number;
  dispose: () => void;
}

interface TrackBlueprint {
  points: Array<[number, number, number]>;
  flightZones: Array<{ tStart: number; tEnd: number; arcLift: number }>;
  roadHalfWidth: number;
  sampleCount: number;
}

const TRACK_BLUEPRINTS: Record<RaceTrackId, TrackBlueprint> = {
  skyline: {
    roadHalfWidth: 28,
    sampleCount: 320,
    points: [
      [0, 12, 0],
      [0, 12, -260],
      [150, 18, -420],
      [360, 42, -320],
      [420, 26, -60],
      [270, 14, 150],
      [350, 32, 360],
      [160, 48, 510],
      [-90, 28, 400],
      [-140, 14, 180],
    ],
    // 2 soaring sky-gap flying sections
    flightZones: [
      { tStart: 0.25, tEnd: 0.34, arcLift: 18 },
      { tStart: 0.68, tEnd: 0.77, arcLift: 20 },
    ],
  },
  canyon: {
    roadHalfWidth: 28.5,
    sampleCount: 320,
    points: [
      [0, 18, 0],
      [0, 22, -240],
      [-190, 44, -390],
      [-420, 58, -240],
      [-430, 34, 40],
      [-260, 18, 200],
      [-310, 40, 430],
      [-70, 24, 540],
      [160, 36, 410],
      [130, 18, 180],
    ],
    // 3 crisp canyon-jump aerial arcs
    flightZones: [
      { tStart: 0.20, tEnd: 0.27, arcLift: 16 },
      { tStart: 0.50, tEnd: 0.57, arcLift: 18 },
      { tStart: 0.76, tEnd: 0.83, arcLift: 16 },
    ],
  },
  aurora: {
    roadHalfWidth: 28,
    sampleCount: 320,
    points: [
      [0, 20, 0],
      [0, 30, -250],
      [200, 56, -420],
      [440, 84, -270],
      [450, 62, 70],
      [285, 28, 260],
      [215, 42, 480],
      [-30, 54, 540],
      [-205, 26, 330],
      [-115, 18, 145],
    ],
    // 2 long high-altitude glider sections
    flightZones: [
      { tStart: 0.28, tEnd: 0.39, arcLift: 24 },
      { tStart: 0.67, tEnd: 0.78, arcLift: 22 },
    ],
  },
  volcano: {
    roadHalfWidth: 28,
    sampleCount: 320,
    points: [
      [0, 22, 0],
      [0, 26, -240],
      [180, 52, -390],
      [410, 68, -230],
      [380, 36, 40],
      [190, 20, 175],
      [280, 50, 405],
      [50, 62, 525],
      [-170, 34, 380],
      [-155, 22, 165],
    ],
    // 3 fiery crater-jump aerial arcs
    flightZones: [
      { tStart: 0.19, tEnd: 0.26, arcLift: 19 },
      { tStart: 0.48, tEnd: 0.56, arcLift: 21 },
      { tStart: 0.75, tEnd: 0.82, arcLift: 18 },
    ],
  },
  jungle: {
    roadHalfWidth: 28.5,
    sampleCount: 320,
    points: [
      [0, 16, 0],
      [0, 20, -255],
      [-170, 34, -420],
      [-395, 50, -305],
      [-430, 32, -35],
      [-265, 16, 130],
      [-345, 38, 365],
      [-145, 52, 515],
      [110, 30, 420],
      [155, 16, 175],
    ],
    // 2 wide treetop canopy glider runs
    flightZones: [
      { tStart: 0.24, tEnd: 0.33, arcLift: 20 },
      { tStart: 0.66, tEnd: 0.76, arcLift: 22 },
    ],
  },
  void: {
    roadHalfWidth: 28,
    sampleCount: 320,
    points: [
      [0, 28, 0],
      [0, 34, -250],
      [195, 62, -415],
      [430, 78, -245],
      [445, 50, 65],
      [250, 32, 240],
      [285, 66, 465],
      [45, 82, 550],
      [-190, 48, 360],
      [-145, 28, 155],
    ],
    // 3 sweeping zero-G orbital flight gaps
    flightZones: [
      { tStart: 0.18, tEnd: 0.27, arcLift: 23 },
      { tStart: 0.47, tEnd: 0.57, arcLift: 25 },
      { tStart: 0.74, tEnd: 0.83, arcLift: 22 },
    ],
  },
};

function buildRoadTexture(cfg: RaceTrackConfig, maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = cfg.roadColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle surface grain
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 420; i++) {
    ctx.fillRect((i * 73) % 512, (i * 151) % 512, 4, 8);
  }

  // Outer illuminated lane lines
  ctx.fillStyle = cfg.laneColor;
  ctx.fillRect(14, 0, 14, 512);
  ctx.fillRect(484, 0, 14, 512);

  // Subtle inner racing lines
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(160, 0, 6, 512);
  ctx.fillRect(346, 0, 6, 512);

  // Center dashed line
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(251, y + 8, 10, 34);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildCheckerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const sq = 32;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildRaceTrack(
  cfg: RaceTrackConfig,
  maxAnisotropy: number,
  options?: { trainingMode?: boolean },
): BuiltRaceTrack {
  const trainingMode = Boolean(options?.trainingMode);
  const bp = TRACK_BLUEPRINTS[cfg.id];
  const group = new THREE.Group();
  let ambientParticles: THREE.Points | null = null;
  let particleDriftY = -10;

  const curvePts = bp.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(curvePts, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();
  const N = bp.sampleCount;

  const samples: TrackSample[] = [];
  const worldUp = new THREE.Vector3(0, 1, 0);

  let accumDist = 0;
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(worldUp, tangent).normalize();
    const up = new THREE.Vector3().crossVectors(tangent, right).normalize();

    if (i > 0) {
      accumDist += pos.distanceTo(samples[i - 1].pos);
    }

    let isGap = false;
    let isLaunchPad = false;
    if (!trainingMode) {
      for (const fz of bp.flightZones) {
        if (t >= fz.tStart && t <= fz.tEnd) {
          isGap = true;
        } else if (t >= fz.tStart - 0.028 && t < fz.tStart) {
          isLaunchPad = true;
        }
      }
    }

    // Smoothly kick launch pads upward so cars sail into aerial rings naturally!
    if (isLaunchPad) {
      const fz = bp.flightZones.find((z) => t >= z.tStart - 0.028 && t < z.tStart)!;
      const rampFrac = (t - (fz.tStart - 0.028)) / 0.028;
      pos.y += Math.pow(rampFrac, 1.8) * 5.2;
    }

    // Slightly flare landing pad widths right after a flight gap
    let halfWidth = bp.roadHalfWidth;
    if (!trainingMode) {
      for (const fz of bp.flightZones) {
        if (t > fz.tEnd && t < fz.tEnd + 0.04) {
          halfWidth = bp.roadHalfWidth + 6.5;
        }
      }
    }

    samples.push({
      pos,
      tangent,
      right,
      up,
      t,
      dist: accumDist,
      halfWidth,
      isGap,
      isLaunchPad,
    });
  }

  // Recompute smooth up/right normals after launch ramp lift
  for (let i = 0; i < N; i++) {
    const prev = samples[(i - 1 + N) % N];
    const next = samples[(i + 1) % N];
    if (!samples[i].isGap) {
      const dir = new THREE.Vector3().subVectors(next.pos, prev.pos).normalize();
      samples[i].tangent.copy(dir);
      samples[i].right.crossVectors(worldUp, dir).normalize();
      samples[i].up.crossVectors(dir, samples[i].right).normalize();
    }
  }

  // Build Road Ribbon Geometry (skipping flight gaps!)
  const roadTex = buildRoadTexture(cfg, maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: cfg.id === 'aurora' ? 0.34 : cfg.id === 'void' ? 0.28 : 0.72,
    metalness: cfg.id === 'aurora' ? 0.16 : cfg.id === 'void' ? 0.35 : 0.12,
    side: THREE.DoubleSide,
  });
  const undersideMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.65,
    metalness: 0.4,
    side: THREE.DoubleSide,
  });
  const railMat = new THREE.MeshBasicMaterial({
    color: cfg.railColor,
    transparent: true,
    opacity: 0.85,
  });
  const launchMat = new THREE.MeshBasicMaterial({
    color: cfg.aerialRingColor,
    side: THREE.DoubleSide,
  });

  const roadPos: number[] = [];
  const roadUvs: number[] = [];
  const underPos: number[] = [];
  const railPos: number[] = [];
  const launchPos: number[] = [];

  for (let i = 0; i < N; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % N];
    if (a.isGap || b.isGap) continue;

    const aL = a.pos.clone().addScaledVector(a.right, a.halfWidth);
    const aR = a.pos.clone().addScaledVector(a.right, -a.halfWidth);
    const bL = b.pos.clone().addScaledVector(b.right, b.halfWidth);
    const bR = b.pos.clone().addScaledVector(b.right, -b.halfWidth);

    const v0 = (i / N) * 42;
    const v1 = ((i + 1) / N) * 42;

    roadPos.push(
      aL.x, aL.y, aL.z,
      aR.x, aR.y, aR.z,
      bL.x, bL.y, bL.z,
      aR.x, aR.y, aR.z,
      bR.x, bR.y, bR.z,
      bL.x, bL.y, bL.z,
    );
    roadUvs.push(0, v0, 1, v0, 0, v1, 1, v0, 1, v1, 0, v1);

    // Underside structural slab
    const drop = 2.4;
    underPos.push(
      aL.x, aL.y - drop, aL.z,
      bL.x, bL.y - drop, bL.z,
      aR.x, aR.y - drop, aR.z,
      aR.x, aR.y - drop, aR.z,
      bL.x, bL.y - drop, bL.z,
      bR.x, bR.y - drop, bR.z,
    );

    // Glowing raised guardrails along both sides
    const rH = 2.1;
    // Left rail
    railPos.push(
      aL.x, aL.y, aL.z,
      bL.x, bL.y, bL.z,
      aL.x, aL.y + rH, aL.z,
      aL.x, aL.y + rH, aL.z,
      bL.x, bL.y, bL.z,
      bL.x, bL.y + rH, bL.z,
    );
    // Right rail
    railPos.push(
      aR.x, aR.y, aR.z,
      aR.x, aR.y + rH, aR.z,
      bR.x, bR.y, bR.z,
      aR.x, aR.y + rH, aR.z,
      bR.x, bR.y + rH, bR.z,
      bR.x, bR.y, bR.z,
    );

    // Glowing boost-launch deck overlay right before every aerial flight section!
    if (a.isLaunchPad) {
      const lift = 0.22;
      launchPos.push(
        aL.x, aL.y + lift, aL.z,
        aR.x, aR.y + lift, aR.z,
        bL.x, bL.y + lift, bL.z,
        aR.x, aR.y + lift, aR.z,
        bR.x, bR.y + lift, bR.z,
        bL.x, bL.y + lift, bL.z,
      );
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  const underGeo = new THREE.BufferGeometry();
  underGeo.setAttribute('position', new THREE.Float32BufferAttribute(underPos, 3));
  underGeo.computeVertexNormals();
  group.add(new THREE.Mesh(underGeo, undersideMat));

  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPos, 3));
  railGeo.computeVertexNormals();
  const railMatDouble = new THREE.MeshBasicMaterial({
    color: cfg.railColor,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(railGeo, railMatDouble));
  railMat.dispose();

  if (launchPos.length > 0) {
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(launchPos, 3));
    lGeo.computeVertexNormals();
    group.add(new THREE.Mesh(lGeo, launchMat));
  }

  // Structural support pylons down to the lower ground/cloud floor
  const pylonGeo = new THREE.CylinderGeometry(2.4, 3.6, 160, 8);
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x162033, roughness: 0.65, metalness: 0.45 });
  for (let i = 0; i < N; i += 14) {
    const s = samples[i];
    if (s.isGap) continue;
    const pylon = new THREE.Mesh(pylonGeo, pylonMat);
    pylon.position.set(s.pos.x, s.pos.y - 82, s.pos.z);
    group.add(pylon);
  }

  // Start / Finish Checkered Gantry Arch at sample 0
  const checkerTex = buildCheckerTexture(maxAnisotropy);
  const startSample = samples[0];
  const gantry = new THREE.Group();
  gantry.position.copy(startSample.pos);
  gantry.lookAt(startSample.pos.clone().add(startSample.tangent));
  const pillarGeo = new THREE.BoxGeometry(2.8, 22, 2.8);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: cfg.accentColor,
    emissive: cfg.accentColor,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.6,
  });
  const pL = new THREE.Mesh(pillarGeo, pillarMat);
  pL.position.set(-startSample.halfWidth - 0.8, 11, 0);
  const pR = pL.clone();
  pR.position.x = startSample.halfWidth + 0.8;
  const crossBanner = new THREE.Mesh(
    new THREE.BoxGeometry(startSample.halfWidth * 2 + 4.4, 4.4, 1.4),
    new THREE.MeshBasicMaterial({ map: checkerTex }),
  );
  crossBanner.position.set(0, 21, 0);
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(startSample.halfWidth * 2, 7.5),
    new THREE.MeshBasicMaterial({ map: checkerTex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(0, 0.14, 0);
  gantry.add(pL, pR, crossBanner, startLine);
  group.add(gantry);

  // Build Checkpoints & Floating Aerial Rings!
  const rings: RaceRingEntity[] = [];
  const createRing = (sampleIdx: number, pos: THREE.Vector3, tangent: THREE.Vector3, isAerial: boolean) => {
    const idx = rings.length;
    const radius = isAerial ? 14.5 : 15.8;
    const baseColor = isAerial ? cfg.aerialRingColor : cfg.ringColor;

    const ringGroup = new THREE.Group();
    ringGroup.position.copy(pos);
    ringGroup.lookAt(pos.clone().add(tangent));

    const torusMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: isAerial ? 0.85 : 0.48,
      roughness: 0.2,
      metalness: 0.5,
      transparent: true,
      opacity: isAerial ? 0.95 : 0.72,
    });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, isAerial ? 1.15 : 0.85, 10, 32), torusMat);
    ringGroup.add(torus);

    // Subtle translucent inner portal glow on aerial rings
    if (isAerial) {
      const inner = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.82, radius * 0.96, 32),
        new THREE.MeshBasicMaterial({
          color: baseColor,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ringGroup.add(inner);
    }

    // Floating directional chevron beacon above each ring
    const beacon = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 5.2, 4),
      new THREE.MeshBasicMaterial({ color: 0x34d399 }),
    );
    beacon.rotation.x = Math.PI; // points downward toward ring center
    beacon.position.set(0, radius + 5.8, 0);
    beacon.visible = false;
    ringGroup.add(beacon);

    group.add(ringGroup);
    rings.push({
      index: idx,
      sampleIdx,
      pos: pos.clone(),
      tangent: tangent.clone(),
      radius: isAerial ? radius + 4.5 : radius + 8.5,
      isAerial,
      mesh: ringGroup,
      torusMat,
      beacon,
      baseColor,
    });
  };

  // Place rings evenly on road + dense glowing arcs through every flight zone (skipped in training mode)
  if (!trainingMode) {
    let nextRoadSample = 14;
    for (let i = 10; i < N - 6; i++) {
      const s = samples[i];
      if (s.isGap) {
        // Find this flight zone and distribute 4-5 elevated aerial rings smoothly
        const fz = bp.flightZones.find((z) => s.t >= z.tStart && s.t <= z.tEnd);
        if (fz) {
          const startIdx = Math.ceil(fz.tStart * N);
          const endIdx = Math.floor(fz.tEnd * N);
          const ringCount = 4;
          for (let k = 0; k < ringCount; k++) {
            const frac = (k + 0.5) / ringCount;
            const rIdx = Math.min(N - 1, Math.round(startIdx + frac * (endIdx - startIdx)));
            const rs = samples[rIdx];
            const arcY = Math.sin(frac * Math.PI) * fz.arcLift;
            const rPos = rs.pos.clone();
            rPos.y += arcY + 11.5;
            createRing(rIdx, rPos, rs.tangent, true);
          }
          i = endIdx + 2;
          nextRoadSample = endIdx + 12;
        }
        continue;
      }

      if (i >= nextRoadSample) {
        const rPos = s.pos.clone();
        rPos.y += 10.2;
        createRing(i, rPos, s.tangent, false);
        nextRoadSample = i + 17;
      }
    }
  }

  // Dodge obstacles for ground-only Obstacle Race training mode
  const obstacles: TrackObstacleEntity[] = [];
  if (trainingMode) {
    const hazardMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b2e,
      metalness: 0.45,
      roughness: 0.42,
    });
    const redGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xff2d20,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.35,
    });
    const amberGlowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const coneMat = new THREE.MeshStandardMaterial({
      color: 0xff6a1a,
      emissive: 0x992600,
      emissiveIntensity: 0.4,
      roughness: 0.4,
    });
    const coneStripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const lookM = new THREE.Matrix4();
    const orientQ = new THREE.Quaternion();
    const addHazardMesh = (
      kind: 'barrier' | 'sweeper' | 'pylon',
      sampleIdx: number,
      baseLat: number,
      halfWidth: number,
      depth: number,
      height: number,
      sweepAmp = 0,
      sweepSpeed = 0,
      phase = 0,
    ) => {
      const s = samples[sampleIdx];
      const basePos = s.pos.clone();
      const pos = basePos.clone().addScaledVector(s.right, baseLat);
      const grp = new THREE.Group();

      if (kind === 'barrier') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(halfWidth * 2, height, depth),
          hazardMat,
        );
        body.position.y = height / 2;
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(halfWidth * 2 + 0.16, 0.9, depth + 0.14),
          redGlowMat,
        );
        stripe.position.y = height * 0.62;
        const baseTrim = new THREE.Mesh(
          new THREE.BoxGeometry(halfWidth * 2 + 0.18, 0.38, depth + 0.18),
          amberGlowMat,
        );
        baseTrim.position.y = 0.22;
        const capL = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), amberGlowMat);
        capL.position.set(-halfWidth + 0.9, height + 0.95, 0);
        const capR = capL.clone();
        capR.position.x = halfWidth - 0.9;
        grp.add(body, stripe, baseTrim, capL, capR);
      } else if (kind === 'sweeper') {
        const gate = new THREE.Mesh(
          new THREE.BoxGeometry(halfWidth * 2, height, depth),
          redGlowMat,
        );
        gate.position.y = height / 2 + 0.25;
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(halfWidth * 2 + 0.45, 0.7, depth + 0.35),
          hazardMat,
        );
        frame.position.y = height + 0.4;
        const barLow = new THREE.Mesh(
          new THREE.BoxGeometry(halfWidth * 2 + 0.3, 0.42, depth + 0.25),
          amberGlowMat,
        );
        barLow.position.y = 0.65;
        const sideL = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, height + 0.9, 8), hazardMat);
        sideL.position.set(-halfWidth, height / 2 + 0.35, 0);
        const sideR = sideL.clone();
        sideR.position.x = halfWidth;
        grp.add(gate, frame, barLow, sideL, sideR);
      } else {
        // Cluster of 3 glowing hazard pylons across the lane span
        const offsets = [-halfWidth * 0.62, 0, halfWidth * 0.62];
        for (const ox of offsets) {
          const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.75, 0.32, 12), hazardMat);
          base.position.set(ox, 0.16, 0);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.16, 6, 16), redGlowMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(ox, 0.2, 0);
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.05, height, 10), coneMat);
          cone.position.set(ox, height / 2 + 0.2, 0);
          const band = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.76, 0.55, 10), coneStripeMat);
          band.position.set(ox, height * 0.55, 0);
          grp.add(base, ring, cone, band);
        }
      }

      grp.position.copy(pos);
      lookM.lookAt(pos.clone().add(s.tangent), pos, s.up);
      orientQ.setFromRotationMatrix(lookM);
      grp.quaternion.copy(orientQ);
      group.add(grp);

      obstacles.push({
        kind,
        sampleIdx,
        basePos,
        pos,
        tangent: s.tangent.clone(),
        right: s.right.clone(),
        up: s.up.clone(),
        halfWidth,
        depth,
        height,
        baseLat,
        currentLat: baseLat,
        sweepAmp,
        sweepSpeed,
        phase,
        mesh: grp,
      });
    };

    const barrierLanes = [-16, 0, 16, -12, 12, 0];
    const ramps: TrackRampEntity[] = [];
    const rampDeckMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.5,
      roughness: 0.35,
    });
    const rampEdgeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const rampStripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const createRampAt = (sampleIdx: number, lat: number, halfWidth: number, targetObstacleIdx: number) => {
      const s = samples[sampleIdx];
      const halfLength = 5.4;
      const height = 2.9;
      const pos = s.pos.clone().addScaledVector(s.right, lat);

      const grp = new THREE.Group();
      const wedgeShape = new THREE.Shape();
      wedgeShape.moveTo(-halfLength, 0);
      wedgeShape.lineTo(halfLength, 0);
      wedgeShape.lineTo(halfLength, height);
      wedgeShape.closePath();

      const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
        depth: halfWidth * 2,
        bevelEnabled: false,
      });
      wedgeGeo.translate(0, 0, -halfWidth);
      wedgeGeo.rotateY(-Math.PI / 2); // rises smoothly toward +Z (track forward)
      const wedgeMesh = new THREE.Mesh(wedgeGeo, rampDeckMat);
      grp.add(wedgeMesh);

      // Glowing amber side trim bars along the ramp slope
      const slopeLen = Math.hypot(halfLength * 2, height);
      const slopeAng = Math.atan2(height, halfLength * 2);
      const railGeo = new THREE.BoxGeometry(0.42, 0.36, slopeLen);
      const railL = new THREE.Mesh(railGeo, rampEdgeMat);
      railL.position.set(-halfWidth + 0.12, height * 0.5 + 0.12, 0);
      railL.rotation.x = -slopeAng;
      const railR = railL.clone();
      railR.position.x = halfWidth - 0.12;
      grp.add(railL, railR);

      // Glowing forward chevron stripes across the ramp deck
      const lip = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2 + 0.1, 0.32, 0.65), rampEdgeMat);
      lip.position.set(0, height + 0.08, halfLength - 0.25);
      grp.add(lip);

      for (const zOff of [-2.4, 0.4, 3.0]) {
        const yOnSlope = ((zOff + halfLength) / (halfLength * 2)) * height + 0.14;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 1.15, 0.12, 0.55), rampStripeMat);
        bar.position.set(0, yOnSlope, zOff);
        bar.rotation.x = -slopeAng;
        grp.add(bar);
      }

      grp.position.copy(pos);
      lookM.lookAt(pos.clone().add(s.tangent), pos, s.up);
      orientQ.setFromRotationMatrix(lookM);
      grp.quaternion.copy(orientQ);
      group.add(grp);

      ramps.push({
        sampleIdx,
        pos,
        tangent: s.tangent.clone(),
        right: s.right.clone(),
        up: s.up.clone(),
        halfWidth,
        halfLength,
        height,
        targetObstacleIdx,
        mesh: grp,
      });
    };

    let obsCount = 0;
    for (let i = 20; i < N - 12; i += 9) {
      const mod = obsCount % 6;
      if (mod === 0) {
        // Static lane barrier leaving wide racing lanes
        const lat = barrierLanes[obsCount % barrierLanes.length];
        addHazardMesh('barrier', i, lat, 6.4, 2.2, 4.4);
      } else if (mod === 1) {
        // Hazard pylon cluster offset from center
        const lat = obsCount % 2 === 0 ? -12.5 : 12.5;
        addHazardMesh('pylon', i, lat, 5.4, 2.4, 4.6);
      } else if (mod === 2) {
        // Oscillating glowing sweeper gate spanning the wider deck
        const phase = obsCount * 1.35;
        addHazardMesh('sweeper', i, 0, 6.2, 1.9, 4.5, 17.5, 1.45 + (obsCount % 3) * 0.22, phase);
      } else if (mod === 3) {
        // Wide jump-over barrier with generous amber launch ramp ~24 units ahead
        const obsIdx = obstacles.length;
        addHazardMesh('barrier', i, 0, 21.0, 2.5, 3.8);
        const rampIdx = (i - 3 + N) % N;
        createRampAt(rampIdx, 0, 8.5, obsIdx);
      } else if (mod === 4) {
        // Twin edge barriers forming a fast center chicane
        addHazardMesh('barrier', i, -17.5, 6.0, 2.2, 4.4);
        addHazardMesh('barrier', i, 17.5, 6.0, 2.2, 4.4);
      } else {
        // Offset pylon cluster + barrier pair with a ramp option on one side
        const obsIdx = obstacles.length;
        const side = obsCount % 12 === 5 ? -1 : 1;
        addHazardMesh('barrier', i, side * 10.5, 8.6, 2.2, 3.8);
        addHazardMesh('pylon', i, -side * 15.5, 4.8, 2.3, 4.4);
        const rampIdx = (i - 3 + N) % N;
        createRampAt(rampIdx, side * 10.5, 6.2, obsIdx);
      }
      obsCount++;
    }

    // Glowing cyan chevron Speed Boost Pads along straightaways & leading into jumps
    const speedPads: TrackSpeedPadEntity[] = [];
    const speedBaseMat = new THREE.MeshStandardMaterial({
      color: 0x0b1a2f,
      metalness: 0.65,
      roughness: 0.25,
    });
    const speedCyanMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });
    const speedCoreMat = new THREE.MeshBasicMaterial({ color: 0xa5f3fc });

    const speedPadLanes = [0, -14.5, 14.5, 0, 12.5, -12.5];
    let spStep = 0;
    for (let i = 12; i < N - 8; i += 12) {
      const s = samples[i];
      const lat = speedPadLanes[spStep % speedPadLanes.length];
      spStep++;
      const halfWidth = 4.2;
      const halfLength = 4.6;
      const pPos = s.pos.clone().addScaledVector(s.right, lat);

      // Keep speed pads from overlapping obstacles or ramps
      if (
        obstacles.some((o) => o.pos.distanceToSquared(pPos) < 11.5 * 11.5) ||
        ramps.some((r) => r.pos.distanceToSquared(pPos) < 10.5 * 10.5)
      ) {
        continue;
      }

      const grp = new THREE.Group();
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(halfWidth * 2, 0.16, halfLength * 2),
        speedBaseMat,
      );
      plate.position.y = 0.08;
      const sideL = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.22, halfLength * 2 + 0.1),
        speedCyanMat,
      );
      sideL.position.set(-halfWidth, 0.12, 0);
      const sideR = sideL.clone();
      sideR.position.x = halfWidth;
      grp.add(plate, sideL, sideR);

      // 3 crisp glowing forward chevron arrows pointing toward +Z
      for (const [idx, zOff] of [-2.4, 0, 2.4].entries()) {
        const mat = idx === 2 ? speedCoreMat : speedCyanMat;
        const barL = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.12, 0.56), mat);
        barL.position.set(-0.92, 0.19, zOff);
        barL.rotation.y = 0.66;
        const barR = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.12, 0.56), mat);
        barR.position.set(0.92, 0.19, zOff);
        barR.rotation.y = -0.66;
        grp.add(barL, barR);
      }

      grp.position.copy(pPos);
      lookM.lookAt(pPos.clone().add(s.tangent), pPos, s.up);
      orientQ.setFromRotationMatrix(lookM);
      grp.quaternion.copy(orientQ);
      group.add(grp);

      speedPads.push({
        sampleIdx: i,
        pos: pPos,
        tangent: s.tangent.clone(),
        right: s.right.clone(),
        up: s.up.clone(),
        halfWidth,
        halfLength,
        mesh: grp,
      });
    }

    (group.userData as { __trainingRamps?: TrackRampEntity[]; __trainingSpeedPads?: TrackSpeedPadEntity[] }).__trainingRamps = ramps;
    (group.userData as { __trainingRamps?: TrackRampEntity[]; __trainingSpeedPads?: TrackSpeedPadEntity[] }).__trainingSpeedPads = speedPads;
  }

  const trainingUserData = group.userData as {
    __trainingRamps?: TrackRampEntity[];
    __trainingSpeedPads?: TrackSpeedPadEntity[];
  };
  const speedPads: TrackSpeedPadEntity[] = trainingUserData.__trainingSpeedPads ?? [];
  const ramps: TrackRampEntity[] = trainingUserData.__trainingRamps ?? [];

  // Collectible mini boost pads along solid road decks
  const boostPads: RaceBoostPadEntity[] = [];
  const padBaseGeo = new THREE.CylinderGeometry(2.15, 2.55, 0.28, 16);
  const padBaseMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.35,
  });
  const padRingGeo = new THREE.TorusGeometry(1.75, 0.2, 6, 20);
  const padRingMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const padOrbGeo = new THREE.OctahedronGeometry(1.15, 0);
  const padOrbMat = new THREE.MeshBasicMaterial({ color: 0xffd54a });

  const lanePattern = [-16, -6, 6, 16, 0, -11, 11];
  let padStep = 0;
  for (let i = 10; i < N - 6; i += 10) {
    const s = samples[i];
    if (s.isGap || s.isLaunchPad) continue;
    const laneOffset = lanePattern[padStep % lanePattern.length];
    const offsets = padStep % 4 === 2 ? [-15.5, 15.5] : [laneOffset];
    padStep++;

    for (const lat of offsets) {
      const pPos = s.pos.clone().addScaledVector(s.right, lat);
      if (
        trainingMode &&
        (obstacles.some((o) => o.pos.distanceToSquared(pPos) < 12 * 12) ||
          ramps.some((r) => r.pos.distanceToSquared(pPos) < 10.5 * 10.5) ||
          speedPads.some((sp) => sp.pos.distanceToSquared(pPos) < 9.5 * 9.5))
      ) {
        continue;
      }
      const base = new THREE.Mesh(padBaseGeo, padBaseMat);
      base.position.copy(pPos).addScaledVector(s.up, 0.14);
      base.quaternion.setFromUnitVectors(worldUp, s.up);
      const ring = new THREE.Mesh(padRingGeo, padRingMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.16;
      base.add(ring);
      group.add(base);

      const orb = new THREE.Mesh(padOrbGeo, padOrbMat);
      orb.position.copy(pPos).addScaledVector(s.up, 1.85);
      group.add(orb);

      boostPads.push({
        pos: pPos,
        baseY: orb.position.y,
        amount: 22,
        cooldown: 0,
        base,
        orb,
      });
    }
  }

  // Track-specific rich 3D world scenery so every race feels expansive & memorable
  const worldFloor = new THREE.Mesh(
    new THREE.CircleGeometry(1300, 48),
    new THREE.MeshStandardMaterial({
      color:
        cfg.id === 'canyon'
          ? 0x6b3a22
          : cfg.id === 'aurora'
            ? 0x0d2d44
            : cfg.id === 'volcano'
              ? 0x9c2800
              : cfg.id === 'jungle'
                ? 0x102e24
                : cfg.id === 'void'
                  ? 0x03020b
                  : 0x070615,
      emissive: cfg.id === 'volcano' ? 0x6e1400 : 0x000000,
      emissiveIntensity: cfg.id === 'volcano' ? 0.65 : 0,
      roughness: cfg.id === 'volcano' ? 0.55 : 0.94,
    }),
  );
  worldFloor.rotation.x = -Math.PI / 2;
  worldFloor.position.y = -110;
  group.add(worldFloor);

  if (cfg.id === 'skyline') {
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x0c0b22, roughness: 0.45, metalness: 0.45 });
    const cyanBand = new THREE.MeshBasicMaterial({ color: 0x00eaff });
    const pinkBand = new THREE.MeshBasicMaterial({ color: 0xff2a9d });
    for (let i = 0; i < 65; i++) {
      const ang = (i / 65) * Math.PI * 2;
      const rad = 520 + (i % 4) * 140;
      const bx = 130 + Math.cos(ang) * rad;
      const bz = 40 + Math.sin(ang) * rad * 1.15;
      const bw = 28 + (i % 5) * 12;
      const bh = 120 + ((i * 53) % 190);
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), bldgMat);
      b.position.set(bx, bh / 2 - 110, bz);
      const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.2, 3.2, bw + 1.2), i % 2 === 0 ? cyanBand : pinkBand);
      band.position.set(bx, bh * 0.78 - 110, bz);
      group.add(b, band);
    }
    // Inner skyline towers inside the loop
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const bx = 120 + Math.cos(ang) * (105 + (i % 2) * 55);
      const bz = 30 + Math.sin(ang) * (160 + (i % 3) * 45);
      const bh = 110 + ((i * 31) % 85);
      const b = new THREE.Mesh(new THREE.BoxGeometry(34, bh, 34), bldgMat);
      b.position.set(bx, bh / 2 - 110, bz);
      group.add(b);
    }
  } else if (cfg.id === 'canyon') {
    const sun = new THREE.Mesh(new THREE.CircleGeometry(140, 36), new THREE.MeshBasicMaterial({ color: 0xffc05e }));
    sun.position.set(-220, 210, -960);
    group.add(sun);

    const mesaMat = new THREE.MeshStandardMaterial({ color: 0x8f4c2c, roughness: 0.92 });
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2;
      const rad = 520 + (i % 3) * 165;
      const mh = 110 + ((i * 41) % 140);
      const mesa = new THREE.Mesh(new THREE.ConeGeometry(78 + (i % 4) * 20, mh, 6), mesaMat);
      mesa.position.set(-140 + Math.cos(ang) * rad, mh / 2 - 110, 60 + Math.sin(ang) * rad);
      mesa.rotation.y = i * 0.6;
      group.add(mesa);
    }
  } else if (cfg.id === 'aurora') {
    const iceMat = new THREE.MeshStandardMaterial({ color: 0x4ba8d4, roughness: 0.24, metalness: 0.2 });
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      const rad = 540 + (i % 3) * 155;
      const mh = 135 + ((i * 47) % 165);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(62 + (i % 3) * 16, mh, 5), iceMat);
      spire.position.set(140 + Math.cos(ang) * rad, mh / 2 - 110, 50 + Math.sin(ang) * rad * 1.15);
      spire.rotation.y = i * 0.8;
      group.add(spire);
    }
    const aurora = new THREE.Mesh(
      new THREE.TorusGeometry(620, 26, 6, 48, Math.PI * 1.25),
      new THREE.MeshBasicMaterial({ color: 0x38ffaa, transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
    );
    aurora.position.set(120, 250, -160);
    aurora.rotation.x = 0.55;
    group.add(aurora);

    const snowCount = 500;
    const snowGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 1200 + 120;
      sPos[i * 3 + 1] = Math.random() * 190 - 20;
      sPos[i * 3 + 2] = (Math.random() - 0.5) * 1200 + 60;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    ambientParticles = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.65, transparent: true, opacity: 0.72 }),
    );
    group.add(ambientParticles);
  } else if (cfg.id === 'volcano') {
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x1c1414, roughness: 0.88, metalness: 0.12 });
    const lavaGlowMat = new THREE.MeshBasicMaterial({ color: 0xff5e1a });
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2;
      const rad = 520 + (i % 3) * 165;
      const vh = 140 + ((i * 59) % 180);
      const peak = new THREE.Mesh(new THREE.ConeGeometry(84 + (i % 4) * 20, vh, 6), obsidianMat);
      const px = 110 + Math.cos(ang) * rad;
      const pz = 40 + Math.sin(ang) * rad * 1.1;
      peak.position.set(px, vh / 2 - 110, pz);
      peak.rotation.y = i * 0.7;
      group.add(peak);
      if (i % 3 === 0) {
        const cap = new THREE.Mesh(new THREE.TorusGeometry(18, 3.2, 6, 12), lavaGlowMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(px, vh - 114, pz);
        group.add(cap);
      }
    }
    // Central caldera volcanic spire inside the circuit
    const centralPeak = new THREE.Mesh(new THREE.ConeGeometry(110, 200, 7), obsidianMat);
    centralPeak.position.set(110, -10, 40);
    const centralRim = new THREE.Mesh(new THREE.TorusGeometry(28, 5, 8, 18), lavaGlowMat);
    centralRim.rotation.x = Math.PI / 2;
    centralRim.position.set(110, 86, 40);
    group.add(centralPeak, centralRim);

    // Rising glowing embers
    particleDriftY = 18;
    const emberCount = 420;
    const emberGeo = new THREE.BufferGeometry();
    const ePos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      ePos[i * 3] = (Math.random() - 0.5) * 1200 + 110;
      ePos[i * 3 + 1] = Math.random() * 190 - 20;
      ePos[i * 3 + 2] = (Math.random() - 0.5) * 1200 + 50;
    }
    emberGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    ambientParticles = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({ color: 0xff8c2b, size: 2.1, transparent: true, opacity: 0.85 }),
    );
    group.add(ambientParticles);
  } else if (cfg.id === 'jungle') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.94 });
    const leafMatA = new THREE.MeshStandardMaterial({ color: 0x1e6b3d, roughness: 0.86 });
    const leafMatB = new THREE.MeshStandardMaterial({ color: 0x2e8b52, roughness: 0.84 });
    const ruinMat = new THREE.MeshStandardMaterial({ color: 0x6f6754, roughness: 0.88 });
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    for (let i = 0; i < 52; i++) {
      const ang = (i / 52) * Math.PI * 2;
      const rad = 510 + (i % 4) * 145;
      const tx = -120 + Math.cos(ang) * rad;
      const tz = 40 + Math.sin(ang) * rad * 1.1;
      const th = 120 + ((i * 43) % 130);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(8, 15, th, 7), trunkMat);
      trunk.position.set(tx, th / 2 - 110, tz);
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(44 + (i % 3) * 16, 68, 7),
        i % 2 === 0 ? leafMatA : leafMatB,
      );
      crown.position.set(tx, th - 96, tz);
      group.add(trunk, crown);
    }
    // Ancient golden stone monoliths inside the loop
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const mx = -120 + Math.cos(ang) * 135;
      const mz = 45 + Math.sin(ang) * 175;
      const mh = 105 + (i % 3) * 28;
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(24, mh, 24), ruinMat);
      monolith.position.set(mx, mh / 2 - 110, mz);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(26, 3.5, 26), goldMat);
      trim.position.set(mx, mh * 0.72 - 110, mz);
      group.add(monolith, trim);
    }

    // Gentle sunlit golden pollen fireflies
    particleDriftY = 2.5;
    const sporeCount = 380;
    const sporeGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(sporeCount * 3);
    for (let i = 0; i < sporeCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 1150 - 100;
      pPos[i * 3 + 1] = Math.random() * 170 - 15;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 1150 + 40;
    }
    sporeGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    ambientParticles = new THREE.Points(
      sporeGeo,
      new THREE.PointsMaterial({ color: 0xfde047, size: 1.9, transparent: true, opacity: 0.78 }),
    );
    group.add(ambientParticles);
  } else if (cfg.id === 'void') {
    // Distant luminous ringed planet
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(165, 28, 20),
      new THREE.MeshStandardMaterial({
        color: 0x4c1d95,
        emissive: 0x1e1b4b,
        emissiveIntensity: 0.65,
        roughness: 0.75,
      }),
    );
    planet.position.set(160, 260, -880);
    const planetRing = new THREE.Mesh(
      new THREE.RingGeometry(205, 295, 42),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      }),
    );
    planetRing.position.copy(planet.position);
    planetRing.rotation.x = 1.18;
    planetRing.rotation.y = 0.3;
    group.add(planet, planetRing);

    // Floating orbital monoliths & glowing halo arcs
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x1e1b38, roughness: 0.65, metalness: 0.45 });
    const haloA = new THREE.Mesh(
      new THREE.TorusGeometry(620, 6, 8, 56),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.35 }),
    );
    haloA.position.set(120, 120, 60);
    haloA.rotation.x = 1.32;
    const haloB = new THREE.Mesh(
      new THREE.TorusGeometry(700, 5, 8, 56),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 }),
    );
    haloB.position.set(120, 90, 60);
    haloB.rotation.x = 1.15;
    haloB.rotation.y = 0.42;
    group.add(haloA, haloB);

    for (let i = 0; i < 46; i++) {
      const ang = (i / 46) * Math.PI * 2;
      const rad = 540 + (i % 4) * 165;
      const sz = 22 + (i % 4) * 14;
      const rock = new THREE.Mesh(new THREE.OctahedronGeometry(sz, 0), rockMat);
      rock.position.set(
        130 + Math.cos(ang) * rad,
        ((i * 37) % 210) - 65,
        60 + Math.sin(ang) * rad * 1.1,
      );
      rock.rotation.set(i * 0.4, i * 0.8, 0);
      group.add(rock);
    }

    // Crisp twinkling starfield
    particleDriftY = 0;
    const starCount = 750;
    const starGeo = new THREE.BufferGeometry();
    const stPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      stPos[i * 3] = (Math.random() - 0.5) * 2000 + 100;
      stPos[i * 3 + 1] = Math.random() * 680 - 120;
      stPos[i * 3 + 2] = (Math.random() - 0.5) * 2000 + 50;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
    ambientParticles = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 2.2, transparent: true, opacity: 0.9 }),
    );
    group.add(ambientParticles);
  }

  const dispose = () => {
    const seenGeo = new Set<THREE.BufferGeometry>();
    const seenMat = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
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
    roadTex.dispose();
    checkerTex.dispose();
  };

  return {
    config: cfg,
    group,
    samples,
    totalLength,
    rings,
    boostPads,
    obstacles,
    speedPads,
    ramps,
    ambientParticles,
    particleDriftY,
    dispose,
  };
}
