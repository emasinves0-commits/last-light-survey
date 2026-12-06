// Space rendering: nebula and parallax stars, a star with a corona, worlds
// drawn as places (bands, continents, rings, terminators), and a ship with a
// hull, a canopy and a plume — silhouettes you know at a glance.

import { VIEW, PALETTE } from './config.js';
import { STAR, STATION, distance } from './world.js';
import { makeRng } from './random.js';

let nebulaCanvas = null;
let starLayerFar = null;
let starLayerNear = null;

function buildBackdrop() {
  nebulaCanvas = document.createElement('canvas');
  nebulaCanvas.width = VIEW.width;
  nebulaCanvas.height = VIEW.height;
  const nctx = nebulaCanvas.getContext('2d');
  const rng = makeRng(777);
  const tints = ['rgba(64,90,180,', 'rgba(120,60,160,', 'rgba(30,140,160,', 'rgba(180,90,60,'];
  for (let i = 0; i < 26; i += 1) {
    const x = rng() * VIEW.width;
    const y = rng() * VIEW.height;
    const r = 90 + rng() * 260;
    const grad = nctx.createRadialGradient(x, y, 0, x, y, r);
    const tint = tints[i % tints.length];
    grad.addColorStop(0, tint + (0.10 + rng() * 0.08) + ')');
    grad.addColorStop(1, tint + '0)');
    nctx.fillStyle = grad;
    nctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const makeStars = (count, sizeMax) => {
    const layer = [];
    const srng = makeRng(count * 31 + 5);
    for (let i = 0; i < count; i += 1) {
      layer.push({ x: srng() * VIEW.width, y: srng() * VIEW.height, r: 0.5 + srng() * sizeMax, tw: srng() * 6.28, warm: srng() > 0.7 });
    }
    return layer;
  };
  starLayerFar = makeStars(240, 1.1);
  starLayerNear = makeStars(110, 1.9);
}

export function drawBackdrop(ctx, camera, time) {
  if (!nebulaCanvas) buildBackdrop();
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const nx = -((camera.x * 0.03) % VIEW.width);
  const ny = -((camera.y * 0.03) % VIEW.height);
  ctx.drawImage(nebulaCanvas, nx, ny);
  ctx.drawImage(nebulaCanvas, nx + VIEW.width, ny);
  ctx.drawImage(nebulaCanvas, nx, ny + VIEW.height);
  ctx.drawImage(nebulaCanvas, nx + VIEW.width, ny + VIEW.height);
  drawStarLayer(ctx, starLayerFar, camera, 0.12, time);
  drawStarLayer(ctx, starLayerNear, camera, 0.3, time);
}

function drawStarLayer(ctx, layer, camera, parallax, time) {
  for (const star of layer) {
    const x = ((star.x - camera.x * parallax) % VIEW.width + VIEW.width) % VIEW.width;
    const y = ((star.y - camera.y * parallax) % VIEW.height + VIEW.height) % VIEW.height;
    const twinkle = 0.65 + 0.35 * Math.sin(time * 2 + star.tw);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = star.warm ? '#ffe3b3' : '#d7e6ff';
    ctx.beginPath();
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function toScreen(camera, x, y) {
  return { x: x - camera.x + VIEW.width / 2, y: y - camera.y + VIEW.height / 2 };
}

export function drawStar(ctx, camera, time) {
  const p = toScreen(camera, STAR.x, STAR.y);
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 320);
  glow.addColorStop(0, 'rgba(255,214,140,0.55)');
  glow.addColorStop(0.25, 'rgba(255,170,80,0.22)');
  glow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - 320, p.y - 320, 640, 640);
  ctx.strokeStyle = 'rgba(255,190,100,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + time * 0.05;
    const len = 70 + 18 * Math.sin(time * 1.7 + i * 1.3);
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * STAR.radius, p.y + Math.sin(a) * STAR.radius);
    ctx.lineTo(p.x + Math.cos(a) * (STAR.radius + len), p.y + Math.sin(a) * (STAR.radius + len));
    ctx.stroke();
  }
  const body = ctx.createRadialGradient(p.x - 14, p.y - 14, 4, p.x, p.y, STAR.radius);
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.6, '#ffd76e');
  body.addColorStop(1, '#ff9d3c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, STAR.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL', p.x, p.y + STAR.radius + 18);
}

export function drawOrbitRings(ctx, camera, world) {
  const c = toScreen(camera, STAR.x, STAR.y);
  ctx.lineWidth = 1;
  for (const planet of world.planets) {
    ctx.strokeStyle = planet.charted ? 'rgba(255,200,87,0.20)' : 'rgba(130,160,220,0.13)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, planet.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
  const beltGrad = ctx.createRadialGradient(c.x, c.y, world.belt.inner, c.x, c.y, world.belt.outer);
  beltGrad.addColorStop(0, 'rgba(200,180,150,0)');
  beltGrad.addColorStop(0.5, 'rgba(200,180,150,0.10)');
  beltGrad.addColorStop(1, 'rgba(200,180,150,0)');
  ctx.fillStyle = beltGrad;
  ctx.beginPath();
  ctx.arc(c.x, c.y, world.belt.outer, 0, Math.PI * 2);
  ctx.fill();
  const rng = makeRng(4242);
  ctx.fillStyle = 'rgba(210,190,160,0.7)';
  for (let i = 0; i < 130; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = world.belt.inner + rng() * (world.belt.outer - world.belt.inner);
    const x = c.x + Math.cos(a) * r;
    const y = c.y + Math.sin(a) * r;
    if (x < -10 || y < -10 || x > VIEW.width + 10 || y > VIEW.height + 10) continue;
    ctx.fillRect(x, y, 2.2, 2.2);
  }
}

function drawPlanetSurface(ctx, planet, x, y, r, time) {
  const rng = makeRng(planet.featureSeed);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const light = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.1, x, y, r * 1.25);
  light.addColorStop(0, planet.hue[0]);
  light.addColorStop(0.55, planet.hue[1]);
  light.addColorStop(1, planet.hue[2]);
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  if (planet.kind === 'giant') {
    for (let i = 0; i < 7; i += 1) {
      const yy = y - r + (i / 7) * r * 2 + Math.sin(time * 0.2 + i) * 2;
      ctx.fillStyle = i % 2 ? 'rgba(255,240,210,0.35)' : 'rgba(120,70,110,0.30)';
      ctx.fillRect(x - r, yy, r * 2, r * 0.22);
    }
    ctx.fillStyle = 'rgba(255,120,70,0.85)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.34, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.kind === 'ocean' || planet.kind === 'jungle') {
    ctx.fillStyle = planet.kind === 'ocean' ? 'rgba(46,160,90,0.8)' : 'rgba(20,90,45,0.55)';
    for (let i = 0; i < 9; i += 1) {
      const bx = x + (rng() - 0.5) * r * 1.5;
      const by = y + (rng() - 0.5) * r * 1.5;
      const br = r * (0.14 + rng() * 0.22);
      ctx.beginPath();
      ctx.ellipse(bx, by, br, br * 0.7, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 6; i += 1) {
      const cx = x + (rng() - 0.5) * r * 1.6 + Math.sin(time * 0.3 + i) * 3;
      const cy = y + (rng() - 0.5) * r * 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.22, r * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.kind === 'volcanic') {
    ctx.strokeStyle = 'rgba(255,180,60,0.9)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      ctx.beginPath();
      let px = x + (rng() - 0.5) * r * 1.4;
      let py = y + (rng() - 0.5) * r * 1.4;
      ctx.moveTo(px, py);
      for (let s = 0; s < 4; s += 1) { px += (rng() - 0.5) * r * 0.5; py += (rng() - 0.5) * r * 0.5; ctx.lineTo(px, py); }
      ctx.stroke();
    }
  } else if (planet.kind === 'ice') {
    ctx.strokeStyle = 'rgba(70,130,190,0.8)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 8; i += 1) {
      ctx.beginPath();
      const a = rng() * Math.PI * 2;
      ctx.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2);
      ctx.lineTo(x + Math.cos(a + 0.4) * r * 0.9, y + Math.sin(a + 0.4) * r * 0.9);
      ctx.stroke();
    }
  } else if (planet.kind === 'crystal') {
    ctx.fillStyle = 'rgba(230,210,255,0.75)';
    for (let i = 0; i < 12; i += 1) {
      const cx = x + (rng() - 0.5) * r * 1.5;
      const cy = y + (rng() - 0.5) * r * 1.5;
      const s = r * (0.08 + rng() * 0.1);
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 1.8);
      ctx.lineTo(cx + s, cy + s);
      ctx.lineTo(cx - s, cy + s);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 10; i += 1) {
      const cx = x + (rng() - 0.5) * r * 1.6;
      const cy = y + (rng() - 0.5) * r * 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.06 + rng() * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x, y + (i - 1.5) * r * 0.3, r * 0.9, r * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const shade = ctx.createLinearGradient(x - r, y, x + r, y);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,10,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  ctx.strokeStyle = 'rgba(160,210,255,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y, r + 2.5, Math.PI * 0.6, Math.PI * 1.5);
  ctx.stroke();
}

export function drawPlanet(ctx, camera, planet, time, targeted) {
  const p = toScreen(camera, planet.x, planet.y);
  if (p.x < -260 || p.y < -260 || p.x > VIEW.width + 260 || p.y > VIEW.height + 260) return;
  const r = planet.radius;
  if (planet.kind === 'giant') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.32);
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = `rgba(230,200,160,${0.5 - i * 0.12})`;
      ctx.lineWidth = 7 - i * 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (1.5 + i * 0.22), r * (0.42 + i * 0.07), 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  drawPlanetSurface(ctx, planet, p.x, p.y, r, time);
  if (planet.kind === 'giant') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.32);
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = `rgba(240,215,175,${0.65 - i * 0.13})`;
      ctx.lineWidth = 7 - i * 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (1.5 + i * 0.22), r * (0.42 + i * 0.07), 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (targeted) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    const s = r + 12;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(p.x + sx * s, p.y + sy * s - sy * 14);
      ctx.lineTo(p.x + sx * s, p.y + sy * s);
      ctx.lineTo(p.x + sx * s - sx * 14, p.y + sy * s);
      ctx.stroke();
    }
  }
  const vanes = planet.chartedBy === 'vane';
  ctx.fillStyle = vanes ? PALETTE.coral : planet.charted ? PALETTE.gold : PALETTE.ink;
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(vanes ? `${planet.name} ⚑` : planet.corrected ? `${planet.name} ✓ corrected` : planet.charted ? `${planet.name} ✓` : planet.name, p.x, p.y + r + 22);
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  if (!planet.charted) {
    ctx.fillStyle = PALETTE.faint;
    ctx.fillText('uncharted', p.x, p.y + r + 37);
  } else if (vanes && !planet.verified) {
    ctx.fillStyle = PALETTE.coral;
    ctx.fillText("Vane's filing — UNVERIFIED · verify or catch her lie", p.x, p.y + r + 37);
  } else if (vanes) {
    ctx.fillStyle = PALETTE.faint;
    ctx.fillText("Vane's chart, verified — her filing holds", p.x, p.y + r + 37);
  } else if (planet.corrected) {
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText("her false chart exposed — your flag now", p.x, p.y + r + 37);
  }
}

/** Captain Vane's Pale Ledger: a coral dart with a burning trail, her
 *  dashed course to her target, and a scan arc while she files a world. */
export function drawRival(ctx, camera, rival, time) {
  if (!rival) return;
  const p = toScreen(camera, rival.x, rival.y);
  if (rival.target) {
    const t = toScreen(camera, rival.target.x, rival.target.y);
    ctx.strokeStyle = 'rgba(255,122,107,0.55)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 26;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (p.x < -200 || p.y < -200 || p.x > VIEW.width + 200 || p.y > VIEW.height + 200) return;
  ctx.strokeStyle = 'rgba(255,122,107,0.4)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  rival.trail.forEach((point, i) => {
    const tp = toScreen(camera, point.x, point.y);
    if (i === 0) ctx.moveTo(tp.x, tp.y); else ctx.lineTo(tp.x, tp.y);
  });
  ctx.stroke();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(rival.angle);
  ctx.scale(1.55, 1.55);
  const flicker = 0.8 + 0.3 * Math.sin(time * 41);
  const surge = time < rival.surgeUntil;
  const len = (surge ? 46 : 30) * flicker;
  const plume = ctx.createLinearGradient(-12, 0, -12 - len, 0);
  plume.addColorStop(0, 'rgba(255,210,170,0.95)');
  plume.addColorStop(0.4, 'rgba(255,122,107,0.65)');
  plume.addColorStop(1, 'rgba(255,122,107,0)');
  ctx.fillStyle = plume;
  ctx.beginPath();
  ctx.moveTo(-11, -4);
  ctx.lineTo(-12 - len, 0);
  ctx.lineTo(-11, 4);
  ctx.closePath();
  ctx.fill();
  const hull = ctx.createLinearGradient(-14, -7, 20, 7);
  hull.addColorStop(0, '#7c2d24');
  hull.addColorStop(0.5, '#c9503f');
  hull.addColorStop(1, '#5e2019');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(2, -6);
  ctx.lineTo(-14, -11);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-14, 11);
  ctx.lineTo(2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,10,5,0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.ellipse(9, 0, 5.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fin, pale stripe and engine ring: a rival silhouette you know at a glance.
  ctx.fillStyle = '#e8b4a0';
  ctx.beginPath();
  ctx.moveTo(-6, -5); ctx.lineTo(-16, -14); ctx.lineTo(-11, -3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,200,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(18, 1); ctx.lineTo(-8, 2); ctx.stroke();
  ctx.strokeStyle = '#ffb454';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-11, 0, 4.2, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (rival.mode === 'scan' && rival.target) {
    const t = toScreen(camera, rival.target.x, rival.target.y);
    ctx.strokeStyle = 'rgba(255,122,107,0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(t.x, t.y, rival.target.radius + 16, -Math.PI / 2, -Math.PI / 2 + rival.scanProgress * Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.coral;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VANE · PALE LEDGER', p.x, p.y - 26);
  if (rival.mode === 'scan') {
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(time < rival.surgeUntil
      ? `filing ${Math.round(rival.scanProgress * 100)}% — RUSHED, error-prone`
      : `filing ${Math.round(rival.scanProgress * 100)}%`, p.x, p.y + 32);
  }
}

export function drawDerelict(ctx, camera, derelict, time, targeted) {
  const p = toScreen(camera, derelict.x, derelict.y);
  if (p.x < -160 || p.y < -160 || p.x > VIEW.width + 160 || p.y > VIEW.height + 160) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(time * derelict.drift) * 0.25);
  ctx.fillStyle = '#5a6478';
  ctx.beginPath();
  ctx.moveTo(-30, 6); ctx.lineTo(-8, -9); ctx.lineTo(26, -6); ctx.lineTo(34, 4); ctx.lineTo(10, 10); ctx.lineTo(-18, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#39415a';
  ctx.fillRect(-14, -16, 20, 9);
  ctx.fillRect(6, -3, 12, 5);
  ctx.fillStyle = '#232a3d';
  ctx.beginPath();
  ctx.moveTo(26, -6); ctx.lineTo(38, 10); ctx.lineTo(22, 8);
  ctx.closePath();
  ctx.fill();
  const blink = Math.sin(time * 2.4) > 0.4;
  ctx.fillStyle = blink ? PALETTE.coral : '#5a2c26';
  ctx.beginPath();
  ctx.arc(-4, -12, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = derelict.salvaged ? PALETTE.faint : PALETTE.coral;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(derelict.salvaged ? `${derelict.name} (stripped)` : derelict.name, p.x, p.y + 34);
  if (targeted) {
    ctx.strokeStyle = PALETTE.coral;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 46, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawStation(ctx, camera, time, targeted) {
  const p = toScreen(camera, STATION.x, STATION.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(time * 0.12);
  ctx.strokeStyle = '#9db8e8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
    ctx.stroke();
  }
  ctx.fillStyle = '#d7e6ff';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.mint;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(STATION.name, p.x, p.y + 48);
  if (targeted) {
    ctx.strokeStyle = PALETTE.mint;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 40, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawStorm(ctx, camera, world, time) {
  const p = toScreen(camera, world.storm.x, world.storm.y);
  const r = world.storm.radius;
  const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  grad.addColorStop(0, 'rgba(255,110,80,0.16)');
  grad.addColorStop(0.8, 'rgba(255,110,80,0.08)');
  grad.addColorStop(1, 'rgba(255,110,80,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(255,130,90,0.4)';
  ctx.setLineDash([8, 7]);
  ctx.lineDashOffset = -time * 22;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,150,110,0.85)';
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STORM FRONT', p.x, p.y - r * 0.92 - 8);
}

/** The solar flare front: a bright amber band — scans run hot inside it. */
export function drawFlare(ctx, camera, world, time) {
  const p = toScreen(camera, world.flare.x, world.flare.y);
  const r = world.flare.radius;
  if (p.x < -r || p.y < -r || p.x > VIEW.width + r || p.y > VIEW.height + r) return;
  const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  grad.addColorStop(0, 'rgba(255,190,70,0.20)');
  grad.addColorStop(0.75, 'rgba(255,160,60,0.10)');
  grad.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(255,190,90,0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (0.55 + i * 0.18), time * 0.15 + i, time * 0.15 + i + 2.2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,205,110,0.95)';
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLARE FRONT — SCANS ×2 · HULL COOKS', p.x, p.y - r * 0.55 - 8);
}

/** A named encounter on the routes: buoy, distressed hauler, choir relay. */
export function drawEncounter(ctx, camera, encounter, time, targeted) {
  if (encounter.resolved) return;
  const p = toScreen(camera, encounter.x, encounter.y);
  if (p.x < -160 || p.y < -160 || p.x > VIEW.width + 160 || p.y > VIEW.height + 160) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 3.2);
  ctx.save();
  ctx.translate(p.x, p.y);
  if (encounter.kind === 'buoy') {
    ctx.strokeStyle = `rgba(255,200,87,${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 20 + pulse * 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffc857';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -16); ctx.moveTo(-10, 6); ctx.lineTo(10, 6); ctx.stroke();
  } else if (encounter.kind === 'hauler') {
    ctx.rotate(0.5);
    ctx.fillStyle = '#7d8aa5';
    ctx.beginPath();
    ctx.moveTo(-24, 5); ctx.lineTo(-6, -7); ctx.lineTo(20, -5); ctx.lineTo(27, 4); ctx.lineTo(6, 9); ctx.lineTo(-15, 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a5872'; ctx.fillRect(-4, -13, 14, 7);
    ctx.rotate(-0.5);
    ctx.strokeStyle = `rgba(255,122,107,${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 30 + pulse * 6, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.strokeStyle = '#5ef2b8'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -18); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -22, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(94,242,184,${pulse * 0.8})`;
    ctx.beginPath(); ctx.arc(0, -22, 12 + pulse * 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -22, 19 + pulse * 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.mint;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(encounter.name, p.x, p.y + 40);
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(encounter.kind === 'hauler' ? 'DISTRESS PING — F to answer' : 'ENCOUNTER — F to dock', p.x, p.y + 55);
  if (targeted) {
    ctx.strokeStyle = PALETTE.mint;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, 44, 0, Math.PI * 2); ctx.stroke();
  }
}

export function drawShip(ctx, camera, ship, time) {
  const p = toScreen(camera, ship.x, ship.y);
  ctx.strokeStyle = 'rgba(111,211,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ship.trail.forEach((point, i) => {
    const tp = toScreen(camera, point.x, point.y);
    if (i === 0) ctx.moveTo(tp.x, tp.y); else ctx.lineTo(tp.x, tp.y);
  });
  ctx.stroke();

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.28, 1.28);
  if (ship.plume > 0.05) {
    const flicker = 0.8 + 0.3 * Math.sin(time * 47);
    const len = (ship.boosting ? 52 : 34) * ship.plume * flicker;
    const plume = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    plume.addColorStop(0, 'rgba(190,240,255,0.95)');
    plume.addColorStop(0.4, 'rgba(111,211,255,0.6)');
    plume.addColorStop(1, 'rgba(111,211,255,0)');
    ctx.fillStyle = plume;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - len, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2c4a7c';
  ctx.beginPath();
  ctx.moveTo(-6, -4); ctx.lineTo(-20, -16); ctx.lineTo(-24, -6); ctx.lineTo(-14, -2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, 4); ctx.lineTo(-20, 16); ctx.lineTo(-24, 6); ctx.lineTo(-14, 2);
  ctx.closePath();
  ctx.fill();
  const hull = ctx.createLinearGradient(-16, -9, 18, 9);
  hull.addColorStop(0, '#b9d2f2');
  hull.addColorStop(0.5, '#e8f1ff');
  hull.addColorStop(1, '#7e9cc9');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(8, -8);
  ctx.lineTo(-12, -7);
  ctx.lineTo(-17, -3);
  ctx.lineTo(-17, 3);
  ctx.lineTo(-12, 7);
  ctx.lineTo(8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,80,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(-4, -7, 9, 3);
  ctx.fillStyle = '#18345e';
  ctx.beginPath();
  ctx.ellipse(9, 0, 6.5, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160,225,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(10.5, -1, 3.4, 1.7, -0.3, 0, Math.PI * 2);
  ctx.fill();
  const blink = Math.sin(time * 5) > 0;
  ctx.fillStyle = blink ? '#ff5a4e' : '#7c2a24';
  ctx.beginPath(); ctx.arc(-21, -14, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = blink ? '#5ef2b8' : '#1f6b4a';
  ctx.beginPath(); ctx.arc(-21, 14, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 24) {
    const va = Math.atan2(ship.vy, ship.vx);
    ctx.strokeStyle = 'rgba(94,242,184,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(va) * 28, p.y + Math.sin(va) * 28);
    ctx.lineTo(p.x + Math.cos(va) * (28 + Math.min(44, speed * 0.12)), p.y + Math.sin(va) * (28 + Math.min(44, speed * 0.12)));
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SV MERIDIAN', p.x, p.y - 30);
}

export function drawScanSweep(ctx, camera, scanner, ship, time) {
  if (!scanner.active || !scanner.target) return;
  const p = toScreen(camera, scanner.target.x, scanner.target.y);
  const r = scanner.target.radius + 18;
  ctx.strokeStyle = 'rgba(111,211,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + scanner.progress * Math.PI * 2);
  ctx.stroke();
  const sp = toScreen(camera, ship.x, ship.y);
  ctx.strokeStyle = 'rgba(111,211,255,0.35)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(sp.x, sp.y);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const pulse = (time * 0.9) % 1;
  ctx.strokeStyle = `rgba(111,211,255,${0.5 * (1 - pulse)})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + pulse * 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${Math.round(scanner.progress * 100)}%`, p.x, p.y - r - 12);
}

export function drawCourse(ctx, camera, ship, waypoint) {
  if (!waypoint) return;
  const from = toScreen(camera, ship.x, ship.y);
  const to = toScreen(camera, waypoint.x, waypoint.y);
  ctx.strokeStyle = 'rgba(255,200,87,0.65)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(to.x, to.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(to.x - 15, to.y); ctx.lineTo(to.x + 15, to.y);
  ctx.moveTo(to.x, to.y - 15); ctx.lineTo(to.x, to.y + 15);
  ctx.stroke();
  const d = Math.round(distance(ship, waypoint));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${waypoint.label} · ${d}`, to.x, to.y - 20);
}

/** The planned route in space: dashed legs through every stop, numbered. */
export function drawRouteCourse(ctx, camera, ship, route) {
  if (!route || !route.stops.length) return;
  const points = [{ x: ship.x, y: ship.y }, ...route.stops.map((s) => (s.body ? { x: s.body.x, y: s.body.y } : s))];
  ctx.strokeStyle = 'rgba(94,242,184,0.55)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  points.forEach((p, i) => {
    const s = toScreen(camera, p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  route.stops.forEach((stop, i) => {
    const target = stop.body ? { x: stop.body.x, y: stop.body.y } : stop;
    const s = toScreen(camera, target.x, target.y);
    ctx.fillStyle = i === 0 ? PALETTE.mint : 'rgba(94,242,184,0.55)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#06281a';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), s.x, s.y + 4);
    if (i === 0) {
      ctx.fillStyle = PALETTE.mint;
      ctx.fillText(`${stop.label} · ${Math.round(distance(ship, target))}`, s.x, s.y - 20);
    }
  });
}

/** Dotted gravity forecast while a slingshot pass is live: the bend, drawn. */
export function drawSlingshotPreview(ctx, camera, points) {
  if (!points || points.length < 2) return;
  points.forEach((p, i) => {
    const s = toScreen(camera, p.x, p.y);
    ctx.fillStyle = `rgba(255,200,87,${0.95 - (i / points.length) * 0.55})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3.4 - (i / points.length) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  });
  const mid = points[Math.floor(points.length * 0.55)];
  const end = toScreen(camera, mid.x, mid.y);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SLINGSHOT LINE', end.x, end.y - 12);
}

export function drawParticles(ctx, camera, particles) {
  for (const particle of particles) {
    const p = toScreen(camera, particle.x, particle.y);
    ctx.globalAlpha = Math.max(0, particle.a);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particle.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
