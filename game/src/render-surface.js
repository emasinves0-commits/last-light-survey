// Surface rendering: each world gets its own sky, its own light, and terrain
// you can read — lava that glows, ice that splits, crystals that sing.

import { VIEW, PALETTE } from './config.js';
import { groundHeight, SURFACE_WIDTH } from './surface.js';
import { makeRng } from './random.js';

const SKIES = {
  ocean:   { top: '#0b2a52', mid: '#1d5f8a', low: '#e8a56b', ground: '#7a5c38', groundDark: '#4c3a20', skyBody: 'moon' },
  volcanic:{ top: '#160a12', mid: '#4a1420', low: '#ff7a3c', ground: '#3a2a26', groundDark: '#1e1512', skyBody: 'ember' },
  desert:  { top: '#2a1a4a', mid: '#8a4a6b', low: '#ffc98a', ground: '#c99a5b', groundDark: '#8a6134', skyBody: 'rings' },
  jungle:  { top: '#06231f', mid: '#14503c', low: '#b8e6a0', ground: '#2e5c33', groundDark: '#17351d', skyBody: 'moon' },
  ice:     { top: '#081226', mid: '#1d3a63', low: '#9fe8ff', ground: '#cfe9f7', groundDark: '#7fa8c9', skyBody: 'aurora' },
  rust:    { top: '#241016', mid: '#5e2a24', low: '#ffb08a', ground: '#9a5a3c', groundDark: '#5e3320', skyBody: 'moon' },
  crystal: { top: '#120826', mid: '#2c1454', low: '#c9a6ff', ground: '#4a3670', groundDark: '#241640', skyBody: 'rings' },
};

export function drawSurface(ctx, surface, time) {
  const planet = surface.planet;
  const sky = SKIES[planet.kind] || SKIES.desert;
  const cameraX = Math.max(0, Math.min(SURFACE_WIDTH - VIEW.width, surface.rover.x - VIEW.width / 2));

  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(0.82, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const rng = makeRng(planet.featureSeed + 99);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 90; i += 1) {
    const x = (rng() * VIEW.width - cameraX * 0.05 % VIEW.width + VIEW.width) % VIEW.width;
    const y = rng() * 300;
    ctx.globalAlpha = 0.3 + rng() * 0.7;
    ctx.fillRect(x, y, 1.8, 1.8);
  }
  ctx.globalAlpha = 1;

  drawSkyBody(ctx, sky, cameraX, time);
  drawMountains(ctx, surface, cameraX, sky, 0.35, 120, 'rgba(0,0,0,0.35)');
  if (planet.kind === 'volcanic') drawVolcanoes(ctx, surface, cameraX, time);
  drawMountains(ctx, surface, cameraX, sky, 0.6, 70, 'rgba(0,0,0,0.5)');
  drawTerrain(ctx, surface, cameraX, sky, time);
  drawForeground(ctx, surface, cameraX, sky);
  drawLander(ctx, surface, cameraX, time);
  drawSamples(ctx, surface, cameraX, time);
  drawRover(ctx, surface, cameraX, time);
}

function drawSkyBody(ctx, sky, cameraX, time) {
  const x = VIEW.width - 240 - cameraX * 0.04;
  const y = 130;
  if (sky.skyBody === 'rings') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.3);
    ctx.strokeStyle = 'rgba(240,215,175,0.7)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.ellipse(0, 0, 150, 40, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    const body = ctx.createRadialGradient(x - 20, y - 20, 8, x, y, 78);
    body.addColorStop(0, '#ffe9c9');
    body.addColorStop(0.6, '#c98f5e');
    body.addColorStop(1, '#5e3a63');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, 78, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.3);
    ctx.strokeStyle = 'rgba(245,225,190,0.85)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.ellipse(0, 0, 150, 40, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  } else if (sky.skyBody === 'aurora') {
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = `rgba(94,242,184,${0.28 - i * 0.07})`;
      ctx.lineWidth = 22 - i * 5;
      ctx.beginPath();
      for (let px = 0; px <= VIEW.width; px += 40) {
        const py = 90 + i * 26 + Math.sin(px * 0.006 + time * 0.7 + i) * 22;
        if (px === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#e8f4ff';
    ctx.beginPath();
    ctx.arc(x, y, 34, 0, Math.PI * 2);
    ctx.fill();
  } else if (sky.skyBody === 'ember') {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 190);
    glow.addColorStop(0, 'rgba(255,140,60,0.5)');
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 190, y - 190, 380, 380);
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const body = ctx.createRadialGradient(x - 12, y - 12, 6, x, y, 52);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(1, '#9db8d8');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,150,190,0.4)';
    ctx.beginPath(); ctx.arc(x - 14, y + 8, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 16, y - 12, 6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawVolcanoes(ctx, surface, cameraX, time) {
  const cones = [900, 2100, 3200];
  for (const wx of cones) {
    const x = wx - cameraX * 0.5;
    if (x < -260 || x > VIEW.width + 260) continue;
    const baseY = 500;
    ctx.fillStyle = 'rgba(16,8,10,0.85)';
    ctx.beginPath();
    ctx.moveTo(x - 190, baseY);
    ctx.lineTo(x - 34, baseY - 168);
    ctx.lineTo(x + 34, baseY - 168);
    ctx.lineTo(x + 190, baseY);
    ctx.closePath();
    ctx.fill();
    const glow = ctx.createRadialGradient(x, baseY - 168, 2, x, baseY - 168, 60);
    glow.addColorStop(0, 'rgba(255,190,70,0.9)');
    glow.addColorStop(1, 'rgba(255,100,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 60, baseY - 228, 120, 120);
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.ellipse(x, baseY - 168, 30, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,160,70,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 6, baseY - 164);
    ctx.quadraticCurveTo(x - 30, baseY - 90, x - 54, baseY - 8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(200,180,180,0.15)';
    for (let i = 0; i < 5; i += 1) {
      const drift = ((time * 11 + i * 23) % 120);
      ctx.beginPath();
      ctx.ellipse(x + drift * 0.85, baseY - 186 - drift * 0.8, 10 + drift * 0.22, 6 + drift * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,200,150,0.55)';
  const rng = makeRng(606);
  for (let i = 0; i < 36; i += 1) {
    const x = (rng() * VIEW.width + time * (10 + rng() * 20)) % VIEW.width;
    const y = (rng() * VIEW.height + time * 26) % VIEW.height;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawMountains(ctx, surface, cameraX, sky, parallax, lift, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  for (let px = 0; px <= VIEW.width; px += 24) {
    const wx = px + cameraX * parallax;
    const y = 470 - lift + Math.sin(wx * 0.004 + parallax * 9) * 46 + Math.sin(wx * 0.013) * 18;
    ctx.lineTo(px, y);
  }
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
}

function drawTerrain(ctx, surface, cameraX, sky, time) {
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  for (let px = 0; px <= VIEW.width; px += 8) {
    ctx.lineTo(px, groundHeight(surface, px + cameraX));
  }
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 420, 0, VIEW.height);
  grad.addColorStop(0, sky.ground);
  grad.addColorStop(1, sky.groundDark);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let px = 0; px <= VIEW.width; px += 8) {
    const y = groundHeight(surface, px + cameraX);
    if (px === 0) ctx.moveTo(px, y); else ctx.lineTo(px, y);
  }
  ctx.stroke();

  const rng = makeRng(surface.planet.featureSeed + 31);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 160; i += 1) {
    const wx = rng() * SURFACE_WIDTH;
    const px = wx - cameraX;
    if (px < 0 || px > VIEW.width) continue;
    ctx.fillRect(px, groundHeight(surface, wx) + 6 + rng() * 40, 3, 2);
  }
  // Rocks and shards standing on the ground line, so the surface reads built.
  for (let i = 0; i < 46; i += 1) {
    const wx = rng() * SURFACE_WIDTH;
    const px = wx - cameraX;
    if (px < -20 || px > VIEW.width + 20) continue;
    const gy = groundHeight(surface, wx);
    const s = 5 + rng() * 13;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.moveTo(px - s, gy + 2);
    ctx.lineTo(px - s * 0.3, gy - s);
    ctx.lineTo(px + s * 0.6, gy - s * 0.5);
    ctx.lineTo(px + s, gy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (surface.planet.kind === 'volcanic') {
    ctx.strokeStyle = 'rgba(255,150,60,0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 14; i += 1) {
      const wx = rng() * SURFACE_WIDTH;
      const px = wx - cameraX;
      if (px < 0 || px > VIEW.width) continue;
      const gy = groundHeight(surface, wx);
      ctx.beginPath();
      ctx.moveTo(px, gy + 4);
      ctx.lineTo(px + 16 + rng() * 22, gy + 10 + rng() * 12);
      ctx.lineTo(px + 34 + rng() * 26, gy + 6 + rng() * 8);
      ctx.stroke();
    }
  }
  if (surface.planet.kind === 'crystal') {
    ctx.fillStyle = 'rgba(220,190,255,0.7)';
    for (let i = 0; i < 16; i += 1) {
      const wx = rng() * SURFACE_WIDTH;
      const px = wx - cameraX;
      if (px < 0 || px > VIEW.width) continue;
      const gy = groundHeight(surface, wx);
      const s = 8 + rng() * 16;
      ctx.beginPath();
      ctx.moveTo(px, gy - s * 1.7);
      ctx.lineTo(px + s * 0.5, gy);
      ctx.lineTo(px - s * 0.5, gy);
      ctx.closePath();
      ctx.fill();
    }
  }

  for (const hazard of surface.hazards) {
    const px = hazard.x - cameraX;
    if (px + hazard.w < 0 || px > VIEW.width) continue;
    const y = groundHeight(surface, hazard.x + hazard.w / 2);
    if (surface.planet.kind === 'volcanic') {
      const glow = ctx.createRadialGradient(px + hazard.w / 2, y, 2, px + hazard.w / 2, y, hazard.w * 0.7);
      glow.addColorStop(0, 'rgba(255,190,70,0.95)');
      glow.addColorStop(0.6, 'rgba(255,100,40,0.75)');
      glow.addColorStop(1, 'rgba(255,80,30,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(px + hazard.w / 2, y + 4, hazard.w / 2, 13 + Math.sin(time * 3 + hazard.x) * 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LAVA', px + hazard.w / 2, y - 14);
    } else if (surface.planet.kind === 'ice') {
      ctx.fillStyle = '#0a1c33';
      ctx.beginPath();
      ctx.moveTo(px, y - 2);
      ctx.lineTo(px + hazard.w * 0.3, y + 26);
      ctx.lineTo(px + hazard.w * 0.55, y + 8);
      ctx.lineTo(px + hazard.w * 0.8, y + 30);
      ctx.lineTo(px + hazard.w, y - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CREVASSE', px + hazard.w / 2, y - 14);
    } else {
      ctx.fillStyle = 'rgba(160,255,120,0.35)';
      ctx.beginPath();
      ctx.ellipse(px + hazard.w / 2, y + 4, hazard.w / 2, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c8ffb0';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(surface.planet.kind === 'jungle' ? 'SPORE POOL' : 'HAZARD', px + hazard.w / 2, y - 14);
    }
  }
}

function drawForeground(ctx, surface, cameraX, sky) {
  const grad = ctx.createLinearGradient(0, VIEW.height - 110, 0, VIEW.height);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, VIEW.height - 110, VIEW.width, 110);
  const rng = makeRng(surface.planet.featureSeed + 77);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  for (let i = 0; i < 22; i += 1) {
    const wx = rng() * SURFACE_WIDTH;
    const px = wx - cameraX * 1.25;
    if (px < -60 || px > VIEW.width + 60) continue;
    const s = 16 + rng() * 30;
    const baseY = VIEW.height - rng() * 26;
    ctx.beginPath();
    ctx.moveTo(px - s, baseY);
    ctx.lineTo(px - s * 0.25, baseY - s * 0.8);
    ctx.lineTo(px + s * 0.55, baseY - s * 0.4);
    ctx.lineTo(px + s, baseY);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLander(ctx, surface, cameraX, time) {
  const x = surface.landerX - cameraX;
  const y = groundHeight(surface, surface.landerX);
  ctx.strokeStyle = 'rgba(94,242,184,0.5)';
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(x, y - 26, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#d7e6ff';
  ctx.beginPath();
  ctx.moveTo(x - 20, y);
  ctx.lineTo(x - 12, y - 34);
  ctx.lineTo(x + 12, y - 34);
  ctx.lineTo(x + 20, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(x - 12, y - 40, 24, 7);
  ctx.strokeStyle = '#9db8e8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 6); ctx.lineTo(x - 30, y + 2);
  ctx.moveTo(x + 16, y - 6); ctx.lineTo(x + 30, y + 2);
  ctx.stroke();
  ctx.strokeStyle = '#d7e6ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 40);
  ctx.lineTo(x + 22, y - 56);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 25, y - 58, 6, -0.6, 2.2);
  ctx.stroke();
  const blink = Math.sin(time * 4) > 0;
  ctx.fillStyle = blink ? PALETTE.mint : '#1f6b4a';
  ctx.beginPath();
  ctx.arc(x, y - 44, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.mint;
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANDER', x, y - 66);
}

function drawSamples(ctx, surface, cameraX, time) {
  for (const sample of surface.samples) {
    if (sample.taken) continue;
    const x = sample.x - cameraX;
    if (x < -40 || x > VIEW.width + 40) continue;
    const y = groundHeight(surface, sample.x) - 12 + Math.sin(time * 2.4 + sample.bob) * 3;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 30);
    glow.addColorStop(0, 'rgba(255,220,120,0.8)');
    glow.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 30, y - 30, 60, 60);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(x, y - 13);
    ctx.lineTo(x + 7, y + 4);
    ctx.lineTo(x, y + 10);
    ctx.lineTo(x - 7, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.9)';
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(surface.planet.sample.toUpperCase(), x, y - 20);
  }
}

function drawRover(ctx, surface, cameraX, time) {
  const rover = surface.rover;
  const x = rover.x - cameraX;
  const y = rover.y;
  for (const puff of surface.dust) {
    ctx.globalAlpha = Math.max(0, puff.a);
    ctx.fillStyle = '#d8c9a8';
    ctx.beginPath();
    ctx.arc(puff.x - cameraX, puff.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rover.facing, 1);
  if (!rover.grounded) {
    ctx.fillStyle = 'rgba(140,220,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(-8, -6);
    ctx.lineTo(-16, 2 + Math.sin(time * 30) * 2);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
  }
  const bodyGrad = ctx.createLinearGradient(-18, -22, 18, -6);
  bodyGrad.addColorStop(0, '#e8f1ff');
  bodyGrad.addColorStop(1, '#8fa8cc');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-18, -8);
  ctx.lineTo(-14, -20);
  ctx.lineTo(12, -20);
  ctx.lineTo(19, -12);
  ctx.lineTo(16, -7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(-6, -24, 14, 5);
  ctx.strokeStyle = '#d7e6ff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(8, -20);
  ctx.lineTo(13, -34);
  ctx.stroke();
  ctx.fillStyle = '#18345e';
  ctx.fillRect(9, -38, 9, 6);
  ctx.fillStyle = '#aee6ff';
  ctx.fillRect(14, -36.5, 3, 3);
  for (const wx of [-12, 0, 12]) {
    ctx.fillStyle = '#232a3d';
    ctx.beginPath();
    ctx.arc(wx, -3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9db8e8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wx, -3);
    ctx.lineTo(wx + Math.cos(rover.wheel + wx) * 5, -3 + Math.sin(rover.wheel + wx) * 5);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ROVER', x, y - 48);
}
