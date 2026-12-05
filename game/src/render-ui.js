// Interface: the surveyor's instruments. Resource figures up top, the target
// under the scope, the expedition log always in reach, and a chart that
// turns fuel into a route decision.

import { VIEW, PALETTE, FONT, UPGRADES, EXPEDITION } from './config.js';
import { STAR, STATION, chartedCount, distance } from './world.js';
import { traitAdvice } from './scan.js';
import { fuelRangePixels, speedOf } from './ship.js';
import { orderGlyph, openOrderCount } from './contracts.js';
import { routeLegs, routeVerdict } from './route.js';

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 9, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, Math.min(1, frac)) * w, 9, 4);
  ctx.fill();
}

export function drawHud(ctx, state) {
  const { ship } = state;
  panel(ctx, 300, 10, 680, 46);
  ctx.font = FONT.small;
  ctx.textAlign = 'left';
  const fuelFrac = ship.fuel / ship.fuelMax;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('FUEL', 316, 30);
  bar(ctx, 352, 21, 120, fuelFrac, fuelFrac < 0.25 ? PALETTE.coral : fuelFrac < 0.5 ? PALETTE.amber : PALETTE.mint);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`${Math.round(ship.fuel)}`, 480, 30);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('HULL', 518, 30);
  bar(ctx, 556, 21, 100, ship.hull / ship.hullMax, ship.hull < 30 ? PALETTE.coral : PALETTE.cyan);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`${Math.round(ship.hull)}`, 664, 30);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('ORE', 700, 30);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT.head;
  ctx.fillText(`${ship.ore}`, 732, 31);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('DATA', 778, 30);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT.head;
  ctx.fillText(`${ship.data}`, 816, 31);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('SOL', 880, 30);
  ctx.fillStyle = state.sol >= 10 ? PALETTE.coral : PALETTE.ink;
  ctx.font = FONT.head;
  ctx.fillText(`${state.sol} / ${EXPEDITION.sols}`, 908, 31);
  ctx.font = FONT.tiny;
  ctx.fillStyle = PALETTE.faint;
  ctx.fillText(`CHARTED ${chartedCount(state.world)} / 8 WORLDS · SPEED ${Math.round(speedOf(ship))}`, 316, 48);
  if (ship.scoop) {
    ctx.fillStyle = PALETTE.mint;
    ctx.fillText('SCOOPING FUEL — FLY SLOW', 700, 48);
  }
}

export function drawTargetPanel(ctx, state) {
  const near = state.near;
  panel(ctx, 12, 66, 288, near && near.type === 'planet' ? 196 : 128);
  ctx.textAlign = 'left';
  if (!near) {
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT.head;
    ctx.fillText('NO TARGET IN RANGE', 26, 92);
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.faint;
    ctx.fillText('Fly toward a world. Gold names are charted.', 26, 114);
    ctx.fillText('M opens the chart · click sets a course.', 26, 132);
    return;
  }
  const body = near.body;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT.tiny;
  ctx.fillText(near.type === 'planet' ? 'WORLD IN RANGE' : near.type === 'derelict' ? 'DERELICT IN RANGE' : 'STATION', 26, 88);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.head;
  ctx.fillText(body.name, 26, 110);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`range ${Math.max(0, Math.round(near.dist))}`, 26, 130);
  if (near.type === 'planet') {
    ctx.fillText(`class ${body.kind} · survey value ${body.value} data`, 26, 148);
    if (body.charted) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(body.traits.join(' · '), 26, 168);
      ctx.fillStyle = PALETTE.dim;
      ctx.font = FONT.tiny;
      const advice = traitAdvice(body);
      advice.slice(0, 2).forEach((line, i) => ctx.fillText(line, 26, 188 + i * 16));
      ctx.fillStyle = PALETTE.mint;
      ctx.font = FONT.small;
      ctx.fillText(body.landable ? 'F — land the rover' : 'F — scoop the skies (hold range, fly slow)', 26, 240);
    } else if (state.scanner.active && state.scanner.target === body) {
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillText(`Scanning… ${Math.round(state.scanner.progress * 100)}% — hold range`, 26, 168);
      ctx.fillStyle = PALETTE.faint;
      ctx.font = FONT.tiny;
      ctx.fillText('The sweep is answering. Traits land when it completes.', 26, 186);
    } else {
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillText('E — scan this world', 26, 168);
      ctx.fillStyle = PALETTE.faint;
      ctx.font = FONT.tiny;
      ctx.fillText('A scan reveals traits and banks its survey data.', 26, 186);
    }
  } else if (near.type === 'derelict') {
    ctx.fillStyle = body.salvaged ? PALETTE.faint : PALETTE.coral;
    ctx.fillText(body.salvaged ? 'Stripped. Nothing left but the dark.' : 'F — dock and salvage one compartment', 26, 152);
  } else {
    ctx.fillStyle = PALETTE.mint;
    ctx.fillText(chartedCount(state.world) >= 8 ? 'F — hand in the finished chart' : `Chart ${8 - chartedCount(state.world)} more worlds, then return`, 26, 152);
  }
}

/** Anchorage orders, top right: three contracts that bend the route. */
export function drawOrders(ctx, state) {
  const x = VIEW.width - 296;
  const y = 66;
  panel(ctx, x, y, 284, 172);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT.tiny;
  ctx.fillText(`ANCHORAGE ORDERS · ${openOrderCount(state.orders)} OPEN`, x + 14, y + 22);
  state.orders.forEach((order, i) => {
    const oy = y + 48 + i * 42;
    ctx.font = FONT.head;
    ctx.fillStyle = order.state === 'paid' ? PALETTE.mint : order.state === 'ready' ? PALETTE.gold : PALETTE.ink;
    ctx.fillText(orderGlyph(order), x + 14, oy);
    ctx.font = FONT.small;
    ctx.fillStyle = order.state === 'paid' ? PALETTE.faint : PALETTE.ink;
    ctx.fillText(truncate(order.text, 34), x + 36, oy);
    ctx.font = FONT.tiny;
    ctx.fillStyle = order.state === 'ready' ? PALETTE.gold : PALETTE.faint;
    const status = order.state === 'paid'
      ? `paid · +${order.reward.data} data`
      : order.state === 'ready'
        ? 'deliver at Anchorage'
        : order.kind === 'sample'
          ? `${order.have}/${order.need} aboard · pays ${order.reward.data} data + ${order.reward.fuel} fuel`
          : `pays ${order.reward.data} data + ${order.reward.fuel} fuel`;
    ctx.fillText(status, x + 36, oy + 16);
  });
  if (state.ship.artifacts.length) {
    ctx.font = FONT.tiny;
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillText(`Vault artifacts aboard: ${state.ship.artifacts.length}`, x + 14, y + 162);
  }
}

export function drawLog(ctx, state) {
  const entries = state.log.slice(-5);
  panel(ctx, VIEW.width - 356, VIEW.height - 168, 344, 128);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT.tiny;
  ctx.fillText('EXPEDITION LOG', VIEW.width - 340, VIEW.height - 146);
  ctx.font = FONT.small;
  entries.forEach((entry, i) => {
    const y = VIEW.height - 122 + i * 21;
    ctx.fillStyle = PALETTE.faint;
    ctx.fillText(`S${entry.sol}`, VIEW.width - 340, y);
    ctx.fillStyle = entry.kind === 'find' ? PALETTE.gold : entry.kind === 'warn' ? PALETTE.coral : PALETTE.ink;
    ctx.fillText(truncate(entry.text, 42), VIEW.width - 312, y);
  });
}

function truncate(text, max) {
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

export function drawBanner(ctx, state) {
  if (!state.banner || state.banner.until < state.time) return;
  const text = state.banner.text;
  ctx.font = FONT.head;
  const w = ctx.measureText(text).width + 44;
  const x = (VIEW.width - w) / 2;
  ctx.fillStyle = 'rgba(30,24,6,0.88)';
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, 66, w, 36, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, 89);
}

export function drawMinimap(ctx, state) {
  const x = 12;
  const y = VIEW.height - 168;
  const size = 156;
  panel(ctx, x, y, size, size);
  const scale = size / 5400;
  const mx = (wx) => x + wx * scale;
  const my = (wy) => y + wy * scale;
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath();
  ctx.arc(mx(STAR.x), my(STAR.y), 3, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of state.world.planets) {
    ctx.fillStyle = planet.charted ? PALETTE.gold : '#9db8e8';
    ctx.beginPath();
    ctx.arc(mx(planet.x), my(planet.y), planet.kind === 'giant' ? 4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const derelict of state.world.derelicts) {
    if (derelict.salvaged) continue;
    ctx.fillStyle = PALETTE.coral;
    ctx.fillRect(mx(derelict.x) - 2, my(derelict.y) - 2, 4, 4);
  }
  ctx.strokeStyle = 'rgba(255,130,90,0.5)';
  ctx.beginPath();
  ctx.arc(mx(state.world.storm.x), my(state.world.storm.y), state.world.storm.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx(state.ship.x), my(state.ship.y), 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.faint;
  ctx.font = FONT.tiny;
  ctx.textAlign = 'left';
  ctx.fillText('KESTREL SYSTEM', x + 8, y + 16);
}

export function drawFooter(ctx, state) {
  ctx.font = FONT.tiny;
  ctx.fillStyle = 'rgba(180,200,235,0.75)';
  ctx.textAlign = 'center';
  const line = state.mode === 'surface'
    ? 'A/D drive · W jump jets · gather samples · return to the lander and press F'
    : 'W thrust · A/D turn · SHIFT boost · S brake · E scan · F land/dock · M chart + route · TAB refits · click = course';
  ctx.fillText(line, VIEW.width / 2, VIEW.height - 14);
}

export function drawSurfaceHud(ctx, state) {
  const surface = state.surface;
  panel(ctx, 300, 10, 680, 46);
  ctx.textAlign = 'left';
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('O2', 316, 30);
  const o2Frac = surface.o2 / surface.o2Max;
  bar(ctx, 344, 21, 150, o2Frac, o2Frac < 0.3 ? PALETTE.coral : PALETTE.cyan);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`${Math.ceil(surface.o2)}s`, 502, 30);
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('SAMPLES', 560, 30);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT.head;
  ctx.fillText(`${surface.carried} / ${surface.samples.length}`, 624, 31);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('WORLD', 710, 30);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(surface.planet.name, 758, 30);
  ctx.fillStyle = PALETTE.faint;
  ctx.font = FONT.tiny;
  ctx.fillText(`Each ${surface.planet.sample} pays ore + data aboard ship. Hazards bite: jump them.`, 316, 48);
}

export function drawChart(ctx, state) {
  ctx.fillStyle = 'rgba(3,6,14,0.97)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KESTREL CHART — plot the route before the fuel does', 40, 48);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Gold ring = fuel reach. Click worlds to chain a route (max 4 stops), click Anchorage for home. C clears. M or ESC closes.', 40, 72);

  const mapX = 40;
  const mapY = 92;
  const mapSize = 560;
  panel(ctx, mapX, mapY, mapSize, mapSize);
  const scale = mapSize / 5400;
  const mx = (wx) => mapX + wx * scale;
  const my = (wy) => mapY + wy * scale;
  const cx = mx(STAR.x);
  const cy = my(STAR.y);
  for (const planet of state.world.planets) {
    ctx.strokeStyle = planet.charted ? 'rgba(255,200,87,0.3)' : 'rgba(130,160,220,0.18)';
    ctx.beginPath();
    ctx.arc(cx, cy, planet.orbit * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,130,90,0.55)';
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(mx(state.world.storm.x), my(state.world.storm.y), state.world.storm.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,150,110,0.9)';
  ctx.font = FONT.tiny;
  ctx.textAlign = 'center';
  ctx.fillText('STORM', mx(state.world.storm.x), my(state.world.storm.y));

  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mx(state.ship.x), my(state.ship.y), fuelRangePixels(state.ship) * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('FUEL RANGE', mx(state.ship.x), my(state.ship.y) - fuelRangePixels(state.ship) * scale - 6);

  if (state.route && state.route.stops.length) {
    // The planned route: mint legs through numbered stops, slingshot legs
    // bowed toward the giant they skim.
    const legs = routeLegs(state.ship, state.route, state.world);
    const giant = state.world.planets.find((p) => p.kind === 'giant');
    let from = { x: state.ship.x, y: state.ship.y };
    state.route.stops.forEach((stop, i) => {
      const target = stop.body ? { x: stop.body.x, y: stop.body.y } : stop;
      ctx.strokeStyle = legs[i].slingshot ? PALETTE.gold : 'rgba(94,242,184,0.85)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(mx(from.x), my(from.y));
      if (legs[i].slingshot && giant) {
        const bendX = mx((from.x + target.x) / 2 + (giant.x - (from.x + target.x) / 2) * 0.35);
        const bendY = my((from.y + target.y) / 2 + (giant.y - (from.y + target.y) / 2) * 0.35);
        ctx.quadraticCurveTo(bendX, bendY, mx(target.x), my(target.y));
      } else {
        ctx.lineTo(mx(target.x), my(target.y));
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (legs[i].slingshot) {
        ctx.fillStyle = PALETTE.gold;
        ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SLINGSHOT −35%', mx((from.x + target.x) / 2), my((from.y + target.y) / 2) - 8);
      }
      ctx.fillStyle = PALETTE.mint;
      ctx.beginPath();
      ctx.arc(mx(target.x), my(target.y), 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#06281a';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), mx(target.x), my(target.y) + 4);
      from = target;
    });
  } else if (state.waypoint) {
    ctx.strokeStyle = 'rgba(255,200,87,0.8)';
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(mx(state.ship.x), my(state.ship.y));
    ctx.lineTo(mx(state.waypoint.x), my(state.waypoint.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.fillStyle = '#ffd76e';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Kestrel', cx, cy + 18);
  ctx.fillStyle = PALETTE.mint;
  ctx.beginPath();
  ctx.arc(mx(STATION.x), my(STATION.y), 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillText('Anchorage', mx(STATION.x), my(STATION.y) - 10);
  state.chartStation = { x: mx(STATION.x), y: my(STATION.y) };

  state.chartTargets = [];
  for (const planet of state.world.planets) {
    const px = mx(planet.x);
    const py = my(planet.y);
    ctx.fillStyle = planet.charted ? PALETTE.gold : '#9db8e8';
    ctx.beginPath();
    ctx.arc(px, py, planet.kind === 'giant' ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = planet.charted ? PALETTE.gold : PALETTE.ink;
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${planet.name} ${planet.charted ? '✓' : planet.value + 'd'}`, px, py - 12);
    state.chartTargets.push({ x: px, y: py, planet });
  }
  for (const derelict of state.world.derelicts) {
    if (derelict.salvaged) continue;
    ctx.fillStyle = PALETTE.coral;
    ctx.fillRect(mx(derelict.x) - 3, my(derelict.y) - 3, 6, 6);
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(derelict.name, mx(derelict.x), my(derelict.y) - 10);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx(state.ship.x), my(state.ship.y), 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillText('MERIDIAN', mx(state.ship.x), my(state.ship.y) + 18);

  panel(ctx, 630, 92, 610, 560);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.head;
  ctx.fillText('ROUTE LEDGER', 654, 122);
  ctx.font = FONT.small;
  let y = 150;
  const sorted = state.world.planets.slice().sort((a, b) => distance(state.ship, a) - distance(state.ship, b));
  for (const planet of sorted) {
    const d = Math.round(distance(state.ship, planet));
    const reach = d < fuelRangePixels(state.ship);
    ctx.fillStyle = planet.charted ? PALETTE.gold : PALETTE.ink;
    ctx.fillText(`${planet.charted ? '✓' : '○'} ${planet.name} — ${planet.kind}, ${planet.value} data`, 654, y);
    ctx.fillStyle = reach ? PALETTE.mint : PALETTE.coral;
    ctx.fillText(reach ? `in fuel range · ${d}` : `BEYOND FUEL · ${d}`, 950, y);
    y += 22;
    if (planet.charted) {
      ctx.fillStyle = PALETTE.faint;
      ctx.font = FONT.tiny;
      ctx.fillText(planet.traits.join(' · '), 674, y);
      ctx.font = FONT.small;
      y += 18;
    }
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Refuel: scoop Thistledown, mine Pale Anvil ice,', 654, y + 14);
  ctx.fillText('or strip a derelict. Slingshot the giant to save fuel.', 654, y + 34);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`Data banked: ${state.ship.data} · Ore: ${state.ship.ore} · Sol ${state.sol}/${EXPEDITION.sols}`, 654, y + 62);

  // Route math: every leg priced, the verdict the route will be flown by.
  const ry = y + 96;
  ctx.fillStyle = PALETTE.mint;
  ctx.font = FONT.head;
  ctx.fillText('ROUTE MATH', 654, ry);
  ctx.font = FONT.small;
  if (!state.route || !state.route.stops.length) {
    ctx.fillStyle = PALETTE.faint;
    ctx.fillText('No route chained. Click worlds on the chart to plan one —', 654, ry + 24);
    ctx.fillText('each leg is priced in fuel before you burn any of it.', 654, ry + 44);
  } else {
    const legs = routeLegs(state.ship, state.route, state.world);
    const verdict = routeVerdict(state.ship, legs);
    legs.forEach((leg, i) => {
      const ly = ry + 24 + i * 20;
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(`${i + 1}. ${leg.from} → ${leg.to}`, 654, ly);
      ctx.fillStyle = leg.slingshot ? PALETTE.gold : PALETTE.dim;
      ctx.fillText(`${leg.fuel} fuel${leg.slingshot ? ' · slingshot' : ''}`, 940, ly);
      if (leg.stormCrossing) {
        ctx.fillStyle = PALETTE.coral;
        ctx.fillText(`storm ~${leg.stormHull} hull`, 1080, ly);
      }
    });
    const vy = ry + 24 + legs.length * 20 + 8;
    ctx.fillStyle = verdict.ok ? PALETTE.mint : PALETTE.coral;
    ctx.font = FONT.head;
    ctx.fillText(`ROUTE FUEL ${verdict.totalFuel} · TANK ${Math.round(state.ship.fuel)}${verdict.ok ? ' · FITS' : ` · SHORT ${verdict.shortBy}`}`, 654, vy);
    ctx.font = FONT.tiny;
    ctx.fillStyle = PALETTE.dim;
    wrapTextLeft(ctx, verdict.advice, 654, vy + 18, 580, 15);
  }
}

function wrapTextLeft(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      yy += lineHeight;
      line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawSalvage(ctx, state) {
  const salvage = state.salvage;
  ctx.fillStyle = 'rgba(3,6,14,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 240, 162, 800, 428);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.coral;
  ctx.font = FONT.tiny;
  ctx.fillText('DERELICT DOCKED — ONE COMPARTMENT, NO SECOND LOOK', VIEW.width / 2, 196);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(salvage.derelict.name, VIEW.width / 2, 230);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Her beacon still blinks. Three sealed compartments. Pick one — keys 1/2/3 or click.', VIEW.width / 2, 254);
  state.salvageButtons = [];
  salvage.derelict.compartments.forEach((compartment, i) => {
    const x = 280 + i * 256;
    const y = 282;
    const picked = salvage.picked === i;
    const dimmed = salvage.picked !== -1 && !picked;
    ctx.fillStyle = picked ? 'rgba(60,44,10,0.95)' : dimmed ? 'rgba(10,16,30,0.6)' : 'rgba(16,26,48,0.95)';
    ctx.strokeStyle = picked ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = picked ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.roundRect(x, y, 224, 196, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = dimmed ? PALETTE.faint : PALETTE.ink;
    ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(i + 1), x + 112, y + 48);
    ctx.font = FONT.head;
    ctx.fillText(compartment.label, x + 112, y + 84);
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.dim;
    if (salvage.picked === -1) {
      ctx.fillText('sealed', x + 112, y + 116);
      ctx.fillStyle = PALETTE.faint;
      ctx.fillText('contents unknown', x + 112, y + 136);
    } else if (picked) {
      wrapText(ctx, compartment.text, x + 112, y + 116, 196, 19);
    } else {
      ctx.fillText('left sealed', x + 112, y + 116);
    }
    state.salvageButtons.push({ x, y, w: 224, h: 196, index: i });
  });
  ctx.font = FONT.small;
  ctx.fillStyle = salvage.picked === -1 ? PALETTE.faint : PALETTE.mint;
  ctx.fillText(salvage.picked === -1 ? 'The dark keeps its secrets until you choose.' : 'F or ESC — cast off', VIEW.width / 2, 552);
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      yy += lineHeight;
      line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

export function drawRefits(ctx, state) {
  ctx.fillStyle = 'rgba(3,6,14,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 120, 700, 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT.tiny;
  ctx.fillText('SHIPYARD REFITS — SPEND ORE, FLY FURTHER', VIEW.width / 2, 158);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Ore aboard: ${state.ship.ore}`, VIEW.width / 2, 192);
  state.refitButtons = [];
  UPGRADES.forEach((upgrade, i) => {
    const x = 330 + (i % 2) * 340;
    const y = 220 + Math.floor(i / 2) * 150;
    const owned = state.refits.owned.has(upgrade.id);
    const afford = state.ship.ore >= upgrade.cost;
    ctx.fillStyle = owned ? 'rgba(14,40,30,0.95)' : 'rgba(16,26,48,0.95)';
    ctx.strokeStyle = owned ? PALETTE.mint : afford ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y, 310, 128, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.head;
    ctx.fillText(upgrade.name, x + 18, y + 34);
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(upgrade.blurb, x + 18, y + 58);
    ctx.fillStyle = owned ? PALETTE.mint : afford ? PALETTE.gold : PALETTE.coral;
    ctx.font = FONT.head;
    ctx.fillText(owned ? 'FITTED ✓' : `${upgrade.cost} ore — click to fit`, x + 18, y + 96);
    state.refitButtons.push({ x, y, w: 310, h: 128, id: upgrade.id });
  });
  ctx.textAlign = 'center';
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.faint;
  ctx.fillText('TAB or ESC — back to the helm', VIEW.width / 2, 562);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3,6,14,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT.tiny;
  ctx.fillText('KESTREL SURVEY SERVICE · EXPEDITION 7', VIEW.width / 2, 150);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('LAST LIGHT SURVEY', VIEW.width / 2, 216);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Chart eight worlds. Land the rover. Bring the chart home before Sol 12.', VIEW.width / 2, 254);
  panel(ctx, 390, 290, 500, 196);
  ctx.textAlign = 'left';
  ctx.font = FONT.small;
  const lines = [
    'W thrust · A/D turn · SHIFT boost · S brake — drift is real',
    'E scan a world · F land, dock, scoop · M chart · TAB refits',
    'Fuel is a route, not a meter: chain stops on the chart, skim',
    'the giant for a slingshot, and bend for Anchorage orders.',
    'On the surface: drive, jump the hazards, beat the O2 clock.',
  ];
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? PALETTE.ink : PALETTE.dim;
    ctx.fillText(line, 420, 330 + i * 28);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.mint;
  ctx.font = FONT.head;
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 540);
  ctx.globalAlpha = 1;
}

export function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(3,6,14,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const won = state.mode === 'win';
  ctx.fillStyle = won ? PALETTE.gold : PALETTE.coral;
  ctx.font = FONT.tiny;
  ctx.fillText(won ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST', VIEW.width / 2, 180);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(won ? 'THE CHART COMES HOME' : state.endTitle || 'THE LIGHT GOES OUT', VIEW.width / 2, 232);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(state.endLine || '', VIEW.width / 2, 268);
  panel(ctx, 440, 300, 400, 190);
  ctx.textAlign = 'left';
  ctx.font = FONT.small;
  const rows = [
    ['Worlds charted', `${chartedCount(state.world)} / 8`],
    ['Survey data', `${state.ship.data}`],
    ['Ore aboard', `${state.ship.ore}`],
    ['Samples landed', `${state.samplesLanded}`],
    ['Derelicts stripped', `${state.world.derelicts.filter((d) => d.salvaged).length} / 3`],
    ['Sol reached', `${state.sol}`],
    ['EXPEDITION SCORE', `${state.score}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 332 + i * 23;
    ctx.fillStyle = i === rows.length - 1 ? PALETTE.gold : PALETTE.dim;
    ctx.fillText(label, 470, y);
    ctx.fillStyle = i === rows.length - 1 ? PALETTE.gold : PALETTE.ink;
    ctx.textAlign = 'right';
    ctx.fillText(value, 810, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.mint;
  ctx.font = FONT.head;
  ctx.fillText('ENTER — fly a new expedition', VIEW.width / 2, 550);
}
