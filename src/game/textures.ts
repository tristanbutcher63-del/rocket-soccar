import * as THREE from 'three';
import { MapConfig } from './types';

export function buildPitchTexture(mapCfg: MapConfig, maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? mapCfg.turfA : mapCfg.turfB;
    ctx.fillRect(0, (i * 1024) / stripes, 1024, 1024 / stripes + 1);
  }

  // Subtle turf/surface micro-grain for realism
  ctx.fillStyle = mapCfg.id === 'frost' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)';
  for (let i = 0; i < 650; i++) {
    const gx = (i * 79) % 1024;
    const gy = (i * 137) % 1024;
    ctx.fillRect(gx, gy, 3, 6);
  }

  if (mapCfg.id === 'tokyo') {
    ctx.strokeStyle = 'rgba(0, 234, 255, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 16; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 64, 0);
      ctx.lineTo(i * 64, 1024);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * 64);
      ctx.lineTo(1024, i * 64);
      ctx.stroke();
    }
  } else if (mapCfg.id === 'frost') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 131) % 1024, 0);
      ctx.lineTo(((i * 131) + 210) % 1024, 1024);
      ctx.stroke();
    }
  }

  // Crisp arena pitch markings
  ctx.strokeStyle = mapCfg.id === 'tokyo' ? 'rgba(0, 234, 255, 0.65)' : 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 976, 976);

  // Midfield line
  ctx.beginPath();
  ctx.moveTo(24, 512);
  ctx.lineTo(1000, 512);
  ctx.stroke();

  // Center circle & kickoff spot
  ctx.beginPath();
  ctx.arc(512, 512, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(512, 512, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = mapCfg.id === 'tokyo' ? 'rgba(0, 234, 255, 0.5)' : 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(512, 512, 10, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes
  ctx.strokeStyle = mapCfg.id === 'tokyo' ? 'rgba(255, 42, 157, 0.65)' : 'rgba(255, 160, 75, 0.65)';
  ctx.strokeRect(272, 24, 480, 146);
  ctx.strokeStyle = mapCfg.id === 'tokyo' ? 'rgba(0, 234, 255, 0.65)' : 'rgba(85, 170, 255, 0.65)';
  ctx.strokeRect(272, 854, 480, 146);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildSoccerBallTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 1024;
  b.height = 512;
  const bCtx = b.getContext('2d')!;

  // White synthetic leather panels
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 1024, 512);
  bCtx.fillStyle = '#d8d8d8';
  bCtx.fillRect(0, 0, 1024, 512);

  // Subtle panel dimple shading
  ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
  for (let i = 0; i < 400; i++) {
    ctx.beginPath();
    ctx.arc((i * 89) % 1024, (i * 53) % 512, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawPentagon = (cx: number, cy: number, r: number) => {
    // Color canvas
    ctx.fillStyle = '#182131';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Seam spokes out to hexagon boundaries
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.lineTo(cx + Math.cos(a) * (r * 1.92), cy + Math.sin(a) * (r * 1.92));
      ctx.stroke();
    }

    // Bump canvas seams
    bCtx.strokeStyle = '#404040';
    bCtx.lineWidth = 7;
    bCtx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) bCtx.moveTo(x, y);
      else bCtx.lineTo(x, y);
    }
    bCtx.closePath();
    bCtx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      bCtx.beginPath();
      bCtx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      bCtx.lineTo(cx + Math.cos(a) * (r * 1.92), cy + Math.sin(a) * (r * 1.92));
      bCtx.stroke();
    }
  };

  // Pole bands + staggered equator rows
  const cols = 6;
  const rows = 3;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col <= cols; col++) {
      const x = (col + (row % 2) * 0.5) * (1024 / cols);
      const y = 78 + row * 178;
      drawPentagon(x, y, row === 1 ? 46 : 42);
    }
  }

  // Subtle metallic racing equator accent ring
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(1024, 256);
  ctx.stroke();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function buildBallIndicatorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Soft shadow disc
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 118);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();

  // Crisp Rocket League-style target ring
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 84, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}
