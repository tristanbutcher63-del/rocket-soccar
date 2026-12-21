import * as THREE from 'three';
import { ARENA } from './catalogs';
import { buildPitchTexture } from './textures';
import { MapConfig } from './types';

export interface BoostPadEntity {
  x: number;
  z: number;
  big: boolean;
  pickupSq: number;
  amount: number;
  cooldown: number;
  maxCooldown: number;
  orb: THREE.Group;
  holoRingMat: THREE.MeshBasicMaterial;
}

export interface BuiltStadium {
  group: THREE.Group;
  boostPads: BoostPadEntity[];
  ambientParticles: THREE.Points | null;
  dispose: () => void;
}

function addSlantRampMesh(
  parent: THREE.Group,
  length: number,
  r: number,
  isTop: boolean,
  mat: THREE.Material,
  x: number,
  z: number,
  rotY: number,
): void {
  const segs = 5;
  const pts: Array<{ distIn: number; h: number }> = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * (Math.PI / 2);
    const distIn = r - Math.sin(a) * r;
    const h = isTop ? ARENA.height - (r - Math.cos(a) * r) : r - Math.cos(a) * r;
    pts.push({ distIn, h });
  }
  const verts: number[] = [];
  const halfLen = length / 2;
  for (let i = 0; i < segs; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    verts.push(
      p0.distIn, p0.h, -halfLen,
      p1.distIn, p1.h, -halfLen,
      p1.distIn, p1.h, halfLen,
      p0.distIn, p0.h, -halfLen,
      p1.distIn, p1.h, halfLen,
      p1.distIn, p1.h, halfLen,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, 0, z);
  mesh.rotation.y = rotY;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function addCornerSlantMesh(
  parent: THREE.Group,
  cx: number,
  cz: number,
  startAngle: number,
  r: number,
  isTop: boolean,
  mat: THREE.Material,
): void {
  const segsA = 8;
  const segsC = 5;
  const verts: number[] = [];
  for (let ia = 0; ia < segsA; ia++) {
    const a0 = startAngle + (ia / segsA) * (Math.PI / 2);
    const a1 = startAngle + ((ia + 1) / segsA) * (Math.PI / 2);
    for (let ic = 0; ic < segsC; ic++) {
      const c0 = (ic / segsC) * (Math.PI / 2);
      const c1 = ((ic + 1) / segsC) * (Math.PI / 2);
      const pt = (ang: number, curv: number): [number, number, number] => {
        const rad = ARENA.cornerR - (r - Math.sin(curv) * r);
        const y = isTop ? ARENA.height - (r - Math.cos(curv) * r) : r - Math.cos(curv) * r;
        return [cx + Math.cos(ang) * rad, y, cz + Math.sin(ang) * rad];
      };
      const p00 = pt(a0, c0);
      const p10 = pt(a1, c0);
      const p11 = pt(a1, c1);
      const p01 = pt(a0, c1);
      verts.push(...p00, ...p10, ...p11, ...p00, ...p11, ...p01);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  parent.add(mesh);
}

export function buildStadium(mapCfg: MapConfig, maxAnisotropy: number): BuiltStadium {
  const group = new THREE.Group();
  const boostPads: BoostPadEntity[] = [];
  let ambientParticles: THREE.Points | null = null;

  // Extended surrounding ground so outdoor worlds never float in a void
  const outerGround = new THREE.Mesh(
    new THREE.CircleGeometry(680, 48),
    new THREE.MeshStandardMaterial({
      color: mapCfg.id === 'sandy' ? 0x8f5932 : mapCfg.id === 'frost' ? 0x1c4966 : mapCfg.id === 'tokyo' ? 0x0a0b1d : 0x13261b,
      roughness: 0.92,
    }),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.3;
  group.add(outerGround);

  // Main Pitch Floor
  const pitchTex = buildPitchTexture(mapCfg, maxAnisotropy);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA.halfW * 2 + 12, ARENA.halfL * 2 + ARENA.goalDepth * 2 + 12),
    new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: mapCfg.id === 'frost' ? 0.24 : 0.84,
      metalness: mapCfg.id === 'frost' ? 0.14 : 0.06,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    color: mapCfg.wallColor,
    transparent: true,
    opacity: 0.3,
    roughness: 0.18,
    metalness: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const slantMat = new THREE.MeshStandardMaterial({
    color: mapCfg.slantColor,
    roughness: 0.44,
    metalness: 0.28,
    side: THREE.DoubleSide,
  });

  const straightSideLen = (ARENA.halfL - ARENA.cornerR) * 2;
  const straightEndSeg = ARENA.halfW - ARENA.cornerR - ARENA.goalHalfW;
  const midWallH = ARENA.height - ARENA.rampR - ARENA.topR;
  const midWallY = ARENA.rampR + midWallH / 2;

  const addWall = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.renderOrder = 2;
    group.add(m);
  };

  addWall(straightSideLen, midWallH, -ARENA.halfW, midWallY, 0, Math.PI / 2);
  addWall(straightSideLen, midWallH, ARENA.halfW, midWallY, 0, -Math.PI / 2);

  if (straightEndSeg > 0) {
    const cx = ARENA.goalHalfW + straightEndSeg / 2;
    addWall(straightEndSeg, midWallH, -cx, midWallY, -ARENA.halfL, 0);
    addWall(straightEndSeg, midWallH, cx, midWallY, -ARENA.halfL, 0);
    addWall(straightEndSeg, midWallH, -cx, midWallY, ARENA.halfL, Math.PI);
    addWall(straightEndSeg, midWallH, cx, midWallY, ARENA.halfL, Math.PI);
  }

  const aboveH = ARENA.height - ARENA.topR - ARENA.goalH;
  addWall(ARENA.goalHalfW * 2, aboveH, 0, ARENA.goalH + aboveH / 2, -ARENA.halfL, 0);
  addWall(ARENA.goalHalfW * 2, aboveH, 0, ARENA.goalH + aboveH / 2, ARENA.halfL, Math.PI);

  // Curved driveable bottom & top slants along straights
  addSlantRampMesh(group, straightSideLen, ARENA.rampR, false, slantMat, -ARENA.halfW, 0, 0);
  addSlantRampMesh(group, straightSideLen, ARENA.rampR, false, slantMat, ARENA.halfW, 0, Math.PI);
  addSlantRampMesh(group, straightSideLen, ARENA.topR, true, slantMat, -ARENA.halfW, 0, 0);
  addSlantRampMesh(group, straightSideLen, ARENA.topR, true, slantMat, ARENA.halfW, 0, Math.PI);

  if (straightEndSeg > 0) {
    const cx = ARENA.goalHalfW + straightEndSeg / 2;
    addSlantRampMesh(group, straightEndSeg, ARENA.rampR, false, slantMat, -cx, -ARENA.halfL, -Math.PI / 2);
    addSlantRampMesh(group, straightEndSeg, ARENA.rampR, false, slantMat, cx, -ARENA.halfL, -Math.PI / 2);
    addSlantRampMesh(group, straightEndSeg, ARENA.rampR, false, slantMat, -cx, ARENA.halfL, Math.PI / 2);
    addSlantRampMesh(group, straightEndSeg, ARENA.rampR, false, slantMat, cx, ARENA.halfL, Math.PI / 2);
  }
  const fullEndW = (ARENA.halfW - ARENA.cornerR) * 2;
  addSlantRampMesh(group, fullEndW, ARENA.topR, true, slantMat, 0, -ARENA.halfL, -Math.PI / 2);
  addSlantRampMesh(group, fullEndW, ARENA.topR, true, slantMat, 0, ARENA.halfL, Math.PI / 2);

  // Rounded corner vertical walls + curved bottom/top corner coves
  const cornerGeo = new THREE.CylinderGeometry(ARENA.cornerR, ARENA.cornerR, midWallH, 16, 1, true, 0, Math.PI / 2);
  const corners = [
    { x: ARENA.halfW - ARENA.cornerR, z: -ARENA.halfL + ARENA.cornerR, ry: 0, ang: -Math.PI / 2 },
    { x: -ARENA.halfW + ARENA.cornerR, z: -ARENA.halfL + ARENA.cornerR, ry: Math.PI / 2, ang: Math.PI },
    { x: -ARENA.halfW + ARENA.cornerR, z: ARENA.halfL - ARENA.cornerR, ry: Math.PI, ang: Math.PI / 2 },
    { x: ARENA.halfW - ARENA.cornerR, z: ARENA.halfL - ARENA.cornerR, ry: -Math.PI / 2, ang: 0 },
  ];
  corners.forEach((c) => {
    const cm = new THREE.Mesh(cornerGeo, wallMat);
    cm.position.set(c.x, midWallY, c.z);
    cm.rotation.y = c.ry;
    cm.renderOrder = 2;
    group.add(cm);
    addCornerSlantMesh(group, c.x, c.z, c.ang, ARENA.rampR, false, slantMat);
    addCornerSlantMesh(group, c.x, c.z, c.ang, ARENA.topR, true, slantMat);
  });

  // Glowing horizon accent trims along top & bottom wall seams
  const addGlowStrip = (len: number, x: number, y: number, z: number, ry: number, col: number) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.72, 0.72),
      new THREE.MeshBasicMaterial({ color: col }),
    );
    bar.position.set(x, y, z);
    bar.rotation.y = ry;
    group.add(bar);
  };
  addGlowStrip(straightSideLen, -ARENA.halfW + 0.35, ARENA.rampR, 0, Math.PI / 2, mapCfg.trimBlue);
  addGlowStrip(straightSideLen, ARENA.halfW - 0.35, ARENA.rampR, 0, Math.PI / 2, mapCfg.trimOrange);
  addGlowStrip(fullEndW, 0, ARENA.height - ARENA.topR, -ARENA.halfL + 0.35, 0, mapCfg.trimOrange);
  addGlowStrip(fullEndW, 0, ARENA.height - ARENA.topR, ARENA.halfL - 0.35, 0, mapCfg.trimBlue);

  // Subtle architectural ceiling grid so aerial players can judge height
  const ceilingGrid = new THREE.GridHelper(500, 32, mapCfg.trimBlue, 0x2a3b5c);
  ceilingGrid.position.y = ARENA.height;
  const gridMats = Array.isArray(ceilingGrid.material) ? ceilingGrid.material : [ceilingGrid.material];
  gridMats.forEach((m) => {
    m.transparent = true;
    m.opacity = 0.2;
  });
  group.add(ceilingGrid);

  // 1.1x Bigger Goals
  const buildGoal = (zSign: 1 | -1, color: number) => {
    const gGroup = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.5,
    });
    const netMat = new THREE.MeshBasicMaterial({
      color,
      wireframe: true,
      transparent: true,
      opacity: 0.36,
    });
    const gR = Math.min(ARENA.goalCurveR, ARENA.goalDepth * 0.48, ARENA.goalH * 0.46, ARENA.goalHalfW * 0.46);
    const straightDepth = ARENA.goalDepth - gR;
    const innerSide = ARENA.goalHalfW - gR;
    const innerTop = ARENA.goalH - gR;
    const zBase = zSign * ARENA.halfL;
    const zStraightMid = zSign * (ARENA.halfL + straightDepth / 2);

    const postL = new THREE.Mesh(new THREE.BoxGeometry(1.6, ARENA.goalH, 1.6), postMat);
    postL.position.set(-ARENA.goalHalfW, ARENA.goalH / 2, zBase);
    const postR = postL.clone();
    postR.position.x = ARENA.goalHalfW;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(ARENA.goalHalfW * 2 + 1.6, 1.6, 1.6), postMat);
    cross.position.set(0, ARENA.goalH, zBase);

    // Curved back net shell matching resolveArenaHullCollision's exact fillet surface
    const segX = 28;
    const segY = 18;
    const backGeo = new THREE.PlaneGeometry(ARENA.goalHalfW * 2, ARENA.goalH, segX, segY);
    const posAttr = backGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let x = posAttr.getX(i);
      let y = posAttr.getY(i) + ARENA.goalH / 2;
      const cx = Math.max(-innerSide, Math.min(innerSide, x));
      const cy = Math.max(gR, Math.min(innerTop, y));
      let ox = x - cx;
      let oy = y - cy;
      const rSq = ox * ox + oy * oy;
      let oz: number;
      if (rSq >= gR * gR) {
        const s = gR / Math.sqrt(rSq);
        ox *= s;
        oy *= s;
        x = cx + ox;
        y = cy + oy;
        oz = 0;
      } else {
        oz = Math.sqrt(gR * gR - rSq);
      }
      posAttr.setXYZ(i, x, y, zSign * (ARENA.halfL + straightDepth + oz));
    }
    backGeo.computeVertexNormals();
    const backNet = new THREE.Mesh(backGeo, netMat);

    // Straight front top & side nets connecting seamlessly into the curved back shell
    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(ARENA.goalHalfW * 2, straightDepth, 12, 3), netMat);
    topNet.position.set(0, ARENA.goalH, zStraightMid);
    topNet.rotation.x = Math.PI / 2;
    const sideNetL = new THREE.Mesh(new THREE.PlaneGeometry(straightDepth, ARENA.goalH, 3, 6), netMat);
    sideNetL.position.set(-ARENA.goalHalfW, ARENA.goalH / 2, zStraightMid);
    sideNetL.rotation.y = Math.PI / 2;
    const sideNetR = sideNetL.clone();
    sideNetR.position.x = ARENA.goalHalfW;

    // Curved glowing goal floor & smooth bottom back ramp
    const floorMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    const goalFloor = new THREE.Mesh(new THREE.PlaneGeometry(ARENA.goalHalfW * 2, straightDepth), floorMat);
    goalFloor.rotation.x = -Math.PI / 2;
    goalFloor.position.set(0, 0.04, zStraightMid);

    const rampSeg = 10;
    const rampGeo = new THREE.PlaneGeometry(innerSide * 2, 1, 8, rampSeg);
    const rPos = rampGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const rx = rPos.getX(i);
      const t = rPos.getY(i) + 0.5; // 0 (floor) -> 1 (vertical back wall)
      const ang = t * (Math.PI / 2);
      const ry = gR - Math.cos(ang) * gR + 0.04;
      const rz = zSign * (ARENA.halfL + straightDepth + Math.sin(ang) * gR - 0.04);
      rPos.setXYZ(i, rx, ry, rz);
    }
    rampGeo.computeVertexNormals();
    const goalBackRamp = new THREE.Mesh(rampGeo, floorMat);

    gGroup.add(postL, postR, cross, backNet, topNet, sideNetL, sideNetR, goalFloor, goalBackRamp);
    group.add(gGroup);
  };
  buildGoal(-1, mapCfg.trimOrange);
  buildGoal(1, mapCfg.trimBlue);

  // Outer grandstand tiers & instanced crowd lights
  const standMat = new THREE.MeshStandardMaterial({ color: 0x151e31, roughness: 0.85 });
  for (let tier = 0; tier < 2; tier++) {
    const dist = 24 + tier * 18;
    const h = 11 + tier * 15;
    const standL = new THREE.Mesh(new THREE.BoxGeometry(14, h, ARENA.halfL * 2), standMat);
    standL.position.set(-ARENA.halfW - dist, h / 2, 0);
    const standR = standL.clone();
    standR.position.x = ARENA.halfW + dist;
    group.add(standL, standR);
  }

  // Instanced crowd dots on side grandstands
  const crowdGeo = new THREE.BoxGeometry(1.1, 1.1, 1.1);
  const crowdMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const crowdCount = 240;
  const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  for (let i = 0; i < crowdCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tier = i % 4 < 2 ? 0 : 1;
    const x = side * (ARENA.halfW + 17 + tier * 18);
    const y = 6 + tier * 12 + ((i * 7) % 10);
    const z = ((Math.floor(i / 4) / (crowdCount / 4)) - 0.5) * (ARENA.halfL * 1.88);
    dummy.position.set(x, y, z);
    const s = 0.85 + ((i * 13) % 5) * 0.12;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    crowd.setMatrixAt(i, dummy.matrix);
    if (i % 5 === 0) cColor.setHex(mapCfg.trimBlue);
    else if (i % 5 === 1) cColor.setHex(mapCfg.trimOrange);
    else cColor.setHex(0xdbeafe);
    crowd.setColorAt(i, cColor);
  }
  crowd.instanceMatrix.needsUpdate = true;
  if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
  crowd.computeBoundingSphere();
  group.add(crowd);

  // Map-specific rich 3D environments
  if (mapCfg.id === 'dfh') {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x26324a, roughness: 0.5, metalness: 0.6 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
    for (const sx of [-1, 1]) {
      for (const sz of [-0.72, 0.72]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 128, 8), towerMat);
        tower.position.set(sx * (ARENA.halfW + 46), 64, sz * ARENA.halfL);
        const head = new THREE.Mesh(new THREE.BoxGeometry(18, 10, 5), headMat);
        head.position.set(sx * (ARENA.halfW + 42), 124, sz * ARENA.halfL);
        head.lookAt(0, 0, 0);
        group.add(tower, head);
      }
    }
    const overheadRing = new THREE.Mesh(
      new THREE.TorusGeometry(ARENA.halfW + 26, 2.2, 8, 56),
      new THREE.MeshBasicMaterial({ color: mapCfg.trimBlue }),
    );
    overheadRing.rotation.x = Math.PI / 2;
    overheadRing.position.y = ARENA.height + 20;
    group.add(overheadRing);
  } else if (mapCfg.id === 'tokyo') {
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x0b0a1f, roughness: 0.45, metalness: 0.35 });
    const cyanBand = new THREE.MeshBasicMaterial({ color: 0x00eaff });
    const pinkBand = new THREE.MeshBasicMaterial({ color: 0xff2a9d });
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2;
      const rx = ARENA.halfW + 64 + (i % 3) * 26;
      const rz = ARENA.halfL + 60 + ((i + 1) % 3) * 26;
      const bh = 62 + ((i * 37) % 120);
      const bw = 18 + ((i * 13) % 16);
      const bx = Math.cos(ang) * rx;
      const bz = Math.sin(ang) * rz;
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), bldgMat);
      bldg.position.set(bx, bh / 2 - 4, bz);
      const bm = i % 2 === 0 ? cyanBand : pinkBand;
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.8, 2.2, bw + 0.8), bm);
      b1.position.set(bx, bh * 0.72, bz);
      const b2 = b1.clone();
      b2.position.y = bh * 0.42;
      group.add(bldg, b1, b2);
    }
  } else if (mapCfg.id === 'sandy') {
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(62, 36),
      new THREE.MeshBasicMaterial({ color: 0xffb857 }),
    );
    sun.position.set(0, 82, -ARENA.halfL - 250);
    group.add(sun);

    const mesaMat = new THREE.MeshStandardMaterial({ color: 0x844b30, roughness: 0.92 });
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const rad = 240 + (i % 3) * 38;
      const mh = 48 + ((i * 23) % 62);
      const mesa = new THREE.Mesh(new THREE.ConeGeometry(38, mh, 5), mesaMat);
      mesa.position.set(Math.cos(ang) * rad, mh / 2 - 4, Math.sin(ang) * rad * 1.18);
      mesa.rotation.y = i * 0.55;
      group.add(mesa);
    }
  } else if (mapCfg.id === 'frost') {
    const iceMat = new THREE.MeshStandardMaterial({ color: 0x56b2de, roughness: 0.22, metalness: 0.22 });
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2;
      const mh = 54 + ((i * 29) % 72);
      const berg = new THREE.Mesh(new THREE.ConeGeometry(30, mh, 5), iceMat);
      berg.position.set(Math.cos(ang) * (ARENA.halfW + 86), mh / 2 - 4, Math.sin(ang) * (ARENA.halfL + 84));
      berg.rotation.y = i * 0.7;
      group.add(berg);
    }
    const aurora = new THREE.Mesh(
      new THREE.TorusGeometry(225, 11, 6, 44, Math.PI * 1.25),
      new THREE.MeshBasicMaterial({ color: 0x38ffaa, transparent: true, opacity: 0.26, side: THREE.DoubleSide }),
    );
    aurora.position.set(0, 128, -60);
    aurora.rotation.x = 0.6;
    group.add(aurora);

    const snowCount = 420;
    const snowGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      sPos[i * 3] = (Math.random() - 0.5) * 310;
      sPos[i * 3 + 1] = Math.random() * 94;
      sPos[i * 3 + 2] = (Math.random() - 0.5) * 420;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    ambientParticles = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.25, transparent: true, opacity: 0.78 }),
    );
    group.add(ambientParticles);
  }

  // 1.2x Bigger & Better Looking Boost Pads scaled across the 1.3x larger pitch
  const padCoords: Array<{ x: number; z: number; big: boolean }> = [
    // 6 Big Corner & Mid-Wall Orbs
    { x: -125, z: -190, big: true },
    { x: 125, z: -190, big: true },
    { x: -125, z: 190, big: true },
    { x: 125, z: 190, big: true },
    { x: -140, z: 0, big: true },
    { x: 140, z: 0, big: true },
    // Small pads spread evenly across the enlarged pitch
    { x: 0, z: -146, big: false },
    { x: 0, z: 146, big: false },
    { x: 0, z: -73, big: false },
    { x: 0, z: 73, big: false },
    { x: -60, z: -101, big: false },
    { x: 60, z: -101, big: false },
    { x: -60, z: 101, big: false },
    { x: 60, z: 101, big: false },
    { x: -81, z: 0, big: false },
    { x: 81, z: 0, big: false },
    { x: -39, z: -190, big: false },
    { x: 39, z: -190, big: false },
    { x: -39, z: 190, big: false },
    { x: 39, z: 190, big: false },
    { x: -88, z: -146, big: false },
    { x: 88, z: -146, big: false },
    { x: -88, z: 146, big: false },
    { x: 88, z: 146, big: false },
  ];

  const PAD_SCALE = 1.2;
  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x1a2234, roughness: 0.32, metalness: 0.75 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffd54a,
    emissive: 0xff8800,
    emissiveIntensity: 1.0,
    roughness: 0.14,
  });
  const orbitMat = new THREE.MeshBasicMaterial({ color: 0xffe694 });

  padCoords.forEach((p) => {
    const rBase = (p.big ? 2.9 : 1.75) * PAD_SCALE;
    const padGroup = new THREE.Group();
    padGroup.position.set(p.x, 0.16, p.z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(rBase, rBase * 1.12, 0.44, 20),
      pedestalMat,
    );
    padGroup.add(base);

    const holoRingMat = new THREE.MeshBasicMaterial({
      color: p.big ? 0xffae22 : 0xffd066,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 1,
    });
    const holoRing = new THREE.Mesh(new THREE.RingGeometry(rBase * 0.64, rBase * 0.94, 24), holoRingMat);
    holoRing.rotation.x = -Math.PI / 2;
    holoRing.position.y = 0.25;
    padGroup.add(holoRing);

    const orbGroup = new THREE.Group();
    orbGroup.position.y = p.big ? 2.6 : 1.4;

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(p.big ? 1.55 * PAD_SCALE : 0.85 * PAD_SCALE, 0),
      coreMat,
    );
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(p.big ? 2.1 * PAD_SCALE : 1.15 * PAD_SCALE, 0.14, 8, 24),
      orbitMat,
    );
    orbit.rotation.x = Math.PI / 3;
    orbGroup.add(core, orbit);

    if (p.big) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 2.35, 9.0, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffa622,
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.position.y = 2.2;
      orbGroup.add(beam);
    }

    padGroup.add(orbGroup);
    group.add(padGroup);

    boostPads.push({
      x: p.x,
      z: p.z,
      big: p.big,
      pickupSq: p.big ? 40 : 21,
      amount: p.big ? 100 : 28,
      cooldown: 0,
      maxCooldown: p.big ? 6.5 : 2.6,
      orb: orbGroup,
      holoRingMat,
    });
  });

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
    pitchTex.dispose();
  };

  return { group, boostPads, ambientParticles, dispose };
}
