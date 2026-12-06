// Last Light Survey — game loop and expedition state. Fly the SV Meridian,
// chart twelve worlds against Captain Vane's false-chart race, land the
// rover, strip the derelicts, answer the encounters, and bring the chart
// home to Kestrel Anchorage before Sol 12.

import { VIEW, EXPEDITION } from './config.js';
import { buildWorld, placePlanets, nearestBody, chartedCount, distance, inFlare, STATION } from './world.js';
import { makeShip, flyShip, hazardRate, speedOf } from './ship.js';
import { makeScanner, beginScan, advanceScan, surveyPayout, verifyPayout, correctionPayout, errorText, scanRange } from './scan.js';
import { makeRival, updateRival, rivalHearsSweep, raceCount, raceScore } from './rival.js';
import { openEncounter, resolveEncounter } from './encounters.js';
import { makeSurface, driveRover, samplePayout } from './surface.js';
import { openSalvage, salvageCompartment } from './salvage.js';
import { makeRefits, buyUpgrade } from './upgrades.js';
import { makeOrders, refreshOrders, deliverOrders, ordersScore } from './contracts.js';
import { makeRoute, addStop, clearRoute, advanceRoute, currentStop, homeStop } from './route.js';
import { makeSlingshot, updateSlingshot, forecastPath, slingshotLive } from './slingshot.js';
import { makeInput, hitBox } from './input.js';
import {
  initAudio, setThrustLevel, scanPing, discoveryChime, sampleBlip,
  alarmBuzz, landThud, scoopHum, uiClick,
} from './audio.js';
import {
  drawBackdrop, drawStar, drawOrbitRings, drawPlanet, drawDerelict, drawStation,
  drawStorm, drawFlare, drawEncounter, drawShip, drawScanSweep, drawCourse, drawRouteCourse,
  drawSlingshotPreview, drawParticles, drawRival,
} from './render-space.js';
import { drawSurface } from './render-surface.js';
import {
  drawHud, drawTargetPanel, drawOrders, drawLog, drawBanner, drawMinimap, drawFooter,
  drawSurfaceHud, drawChart, drawSalvage, drawEncounterModal, drawRefits, drawTitle, drawEnd,
} from './render-ui.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = makeInput(canvas);

function freshState() {
  const world = buildWorld();
  return {
    mode: 'title',
    world,
    ship: makeShip(),
    scanner: makeScanner(),
    refits: makeRefits(),
    orders: makeOrders(world),
    route: makeRoute(),
    sling: makeSlingshot(),
    rival: makeRival(),
    samplesByType: {},
    surface: null,
    salvage: null,
    encounter: null,
    near: null,
    waypoint: null,
    log: [{ sol: 1, text: 'Meridian departed Kestrel Anchorage. 12 worlds uncharted — and Vane is already burning.', kind: 'note' }],
    banner: null,
    sol: 1,
    solTimer: 0,
    time: 0,
    particles: [],
    samplesLanded: 0,
    score: 0,
    endTitle: '',
    endLine: '',
    hazardWarnedAt: -10,
    scoopSoundAt: 0,
    scanPingAt: 0,
    chartTargets: [],
    salvageButtons: [],
    refitButtons: [],
    shotMode: false,
    camera: { x: STATION.x, y: STATION.y },
  };
}

let state = freshState();
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) stageShot(shotName, state);
if (shotName || new URLSearchParams(window.location.search).get('debug')) window.__state = state;

function addLog(text, kind = 'note') {
  state.log.push({ sol: state.sol, text, kind });
  if (state.log.length > 40) state.log.shift();
  statusEl.textContent = text;
}

function showBanner(text) {
  state.banner = { text, until: state.time + 3.4 };
}

function burst(x, y, color, count = 22) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 130;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      r: 1.6 + Math.random() * 2.6, a: 0.9, color,
    });
  }
}

function computeScore(won) {
  const s = state.ship;
  const race = raceCount(state.world);
  const verified = state.world.planets.filter((p) => p.verified).length;
  const corrected = state.world.planets.filter((p) => p.corrected).length;
  return s.data + s.ore * 2 + state.samplesLanded * 15
    + race.yours * 40 + verified * 15 + corrected * 35 + raceScore(state.world)
    + state.world.derelicts.filter((d) => d.salvaged).length * 25
    + ordersScore(state.orders) + s.artifacts.length * 30
    + (won ? (EXPEDITION.sols - state.sol) * 30 + 100 : 0);
}

/** Vane keeps flying while the Meridian lands, plans and salvages. */
function tickRival(dt) {
  for (const event of updateRival(state.rival, state.world, dt, state.time)) {
    if (event.kind === 'filed') {
      const planet = event.planet;
      showBanner(event.surging
        ? `VANE FILED ${planet.name.toUpperCase()} IN A SURGE — HER CHART IS UNVERIFIED`
        : `VANE FILED ${planet.name.toUpperCase()} FIRST — HER FLAG, HALF DATA FOR YOU`);
      addLog(event.surging
        ? `Vane rushed ${planet.name} (${planet.kind}) in a surge. Surge filings lie: verify her chart — catch an error and the world re-files under our flag.`
        : `Vane charted ${planet.name} (${planet.kind}) before us. Verify her chart for half data — or catch her error and take the flag.`, 'warn');
      alarmBuzz();
      announceOrders(refreshOrders(state));
    } else if (event.kind === 'retarget' && state.time - state.rival.heardAt < 1) {
      addLog(`Vane swings for ${event.planet.name} (${event.planet.value} data). The race is on.`, 'warn');
    }
  }
}

/** Banner and log every order line an event just produced. */
function announceOrders(lines) {
  for (const line of lines) {
    showBanner(line.banner);
    addLog(line.log, 'find');
    discoveryChime();
  }
}

function endExpedition(won, title, line) {
  state.mode = won ? 'win' : 'over';
  state.endTitle = title;
  state.endLine = line;
  state.score = computeScore(won);
  setThrustLevel(0);
}

function landOn(planet) {
  state.surface = makeSurface(planet, state.refits.o2Bonus);
  planet.landed = true;
  state.mode = 'surface';
  landThud();
  showBanner(`${planet.name.toUpperCase()} SURFACE — GATHER ${planet.sample.toUpperCase()}`);
  addLog(`Lander down on ${planet.name}. Rover rolling.`, 'note');
}

function liftoff(paidOut) {
  const surface = state.surface;
  const planet = surface.planet;
  if (paidOut && surface.carried > 0) {
    const pay = samplePayout(planet);
    const ore = pay.ore * surface.carried;
    const data = pay.data * surface.carried;
    const fuel = pay.fuel * surface.carried;
    state.ship.ore += ore;
    state.ship.data += data;
    if (fuel > 0) state.ship.fuel = Math.min(state.ship.fuelMax, state.ship.fuel + fuel);
    state.samplesLanded += surface.carried;
    state.samplesByType[planet.sample] = (state.samplesByType[planet.sample] || 0) + surface.carried;
    showBanner(`${surface.carried} ${planet.sample.toUpperCase()} ABOARD — +${ore} ORE · +${data} DATA${fuel ? ` · +${fuel} FUEL` : ''}`);
    addLog(`${planet.name}: ${surface.carried} ${planet.sample} landed. +${ore} ore, +${data} data${fuel ? `, +${fuel} fuel` : ''}.`, 'find');
    discoveryChime();
    announceOrders(refreshOrders(state));
  } else if (!paidOut) {
    state.ship.hull -= 12;
    showBanner('O2 OUT — EMERGENCY LIFTOFF, SAMPLES LOST');
    addLog(`${planet.name}: O2 ran out. Emergency liftoff, samples lost, hull -12.`, 'warn');
    alarmBuzz();
  } else {
    addLog(`Lifted off ${planet.name} empty-handed.`, 'note');
  }
  state.surface = null;
  state.mode = 'space';
}

function updateSpace(dt) {
  const { ship, world } = state;
  placePlanets(world, dt);
  state.near = nearestBody(world, ship, 900);

  const flight = input.flight();
  const events = flyShip(ship, world, flight, dt);
  setThrustLevel(ship.thrusting ? (ship.boosting ? 1 : 0.55) : 0);

  for (const boost of updateSlingshot(ship, world, state.sling, state.time)) {
    showBanner(`SLINGSHOT OFF ${boost.body.toUpperCase()} — +${boost.gainPct}% SPEED, COURSE BENT FREE`);
    addLog(`Slingshot off ${boost.body}: ${boost.speedBefore} → ${boost.speedAfter} speed, no fuel burned.`, 'find');
    discoveryChime();
    burst(ship.x, ship.y, '#ffc857', 16);
  }
  for (const reached of advanceRoute(state.route, ship)) {
    const next = currentStop(state.route);
    addLog(next ? `Route stop reached: ${reached}. Next: ${next.label}.` : `Route complete at ${reached}.`, 'find');
    uiClick();
  }
  const stop = currentStop(state.route);
  if (stop) state.waypoint = { x: stop.body ? stop.body.x : stop.x, y: stop.body ? stop.body.y : stop.y, label: stop.label };
  if (events.includes('stranded')) {
    endExpedition(false, 'ADRIFT', 'No fuel, no way home. The chart ends where the drift began.');
    return;
  }

  // The flare front: scans answer twice as fast inside it, hull cooks.
  const flare = inFlare(world, ship);
  state.scanner.speedBonus = (state.refits.owned.has('scanner') ? 1.45 : 1) * (flare ? 2 : 1);
  if (flare) {
    ship.hull -= 1.1 * dt;
    if (state.time - state.hazardWarnedAt > 6) {
      state.hazardWarnedAt = state.time;
      addLog('Inside the flare front: scans run hot and fast, hull cooking. Use it or leave it.', 'warn');
    }
  }

  const hazard = hazardRate(ship, world, state.refits.plated);
  if (hazard.rate > 0) {
    ship.hull -= hazard.rate * dt;
    ship.shake = Math.max(ship.shake, 0.3);
    if (state.time - state.hazardWarnedAt > 6) {
      state.hazardWarnedAt = state.time;
      addLog(`${hazard.why} chewing the hull. Fly clear.`, 'warn');
      alarmBuzz();
    }
  }
  if (ship.scoop && state.time - state.scoopSoundAt > 1.2) {
    state.scoopSoundAt = state.time;
    scoopHum();
  }
  if (ship.hull <= 0) {
    ship.hull = 0;
    burst(ship.x, ship.y, '#ff7a6b', 40);
    endExpedition(false, 'HULL BREACH', 'The Meridian breaks up in the dark between worlds.');
    return;
  }

  if (input.tapped('e')) {
    if (beginScan(state.scanner, state.near)) {
      scanPing(0);
      // The sweep carries: Vane hears it, surges, and may race this world.
      const heard = rivalHearsSweep(state.rival, world, state.scanner.target, state.time);
      if (heard.kind === 'races-you') {
        showBanner(`YOUR SWEEP CARRIES — VANE IS RACING YOU TO ${heard.planet.name.toUpperCase()}`);
        addLog(`Sweep fired on ${heard.planet.name}. Vane heard it — she is burning this way. Finish the scan or she files it.`, 'warn');
      } else if (heard.planet) {
        addLog(`Sweep fired. Vane heard it and surges for ${heard.planet.name}.`, 'warn');
      }
    } else if (state.near && state.near.type === 'planet' && !state.near.body.charted) {
      showBanner(`TOO FAR TO SCAN — CLOSE TO ${scanRange(state.scanner)}`);
    }
  }
  const scanResult = advanceScan(state.scanner, ship, state.near, dt);
  if (state.scanner.active && state.time - state.scanPingAt > 0.28) {
    state.scanPingAt = state.time;
    scanPing(state.scanner.progress);
  }
  if (scanResult && scanResult.kind === 'charted') {
    const planet = scanResult.planet;
    if (planet.chartedBy === 'vane' && planet.chartError) {
      // Her filing was wrong. The sweep exposes it: full data plus the
      // exposure bonus, and the world re-files under YOUR flag.
      planet.verified = true;
      planet.corrected = true;
      planet.chartedBy = 'you';
      const payout = correctionPayout(planet);
      ship.data += payout;
      burst(planet.x, planet.y, '#ffc857', 38);
      burst(planet.x, planet.y, '#ff7a6b', 20);
      discoveryChime();
      const race = raceCount(world);
      showBanner(`VANE'S CHART WAS WRONG — ${planet.name.toUpperCase()} RE-FILED UNDER YOUR FLAG +${payout} DATA`);
      addLog(`Exposed Vane's false chart on ${planet.name}: ${errorText(planet)}. +${payout} data (full + exposure bonus). Race flips: you ${race.yours}, Vane ${race.vanes}.`, 'find');
      planet.chartError = null;
      announceOrders(refreshOrders(state));
    } else if (planet.chartedBy === 'vane') {
      // Verifying Vane's chart: half data, traits confirmed, samples full.
      planet.verified = true;
      const payout = verifyPayout(planet);
      ship.data += payout;
      burst(planet.x, planet.y, '#ff7a6b', 22);
      discoveryChime();
      showBanner(`VERIFIED VANE'S CHART — ${planet.name.toUpperCase()} +${payout} DATA (HALF) · HER FILING HOLDS`);
      addLog(`Verified ${planet.name}: ${planet.traits.join(', ')} — +${payout} data. Her filing holds. Her flag, our landing rights.`, 'find');
      announceOrders(refreshOrders(state));
    } else {
      planet.charted = true;
      planet.chartedBy = 'you';
      const payout = surveyPayout(planet);
      ship.data += payout;
      burst(planet.x, planet.y, '#ffc857', 30);
      discoveryChime();
      const race = raceCount(world);
      showBanner(`CHARTED ${planet.name.toUpperCase()} — +${payout} DATA · RACE YOU ${race.yours} · VANE ${race.vanes}`);
      addLog(`Charted ${planet.name} (${planet.kind}): ${planet.traits.join(', ')} — +${payout} data. Chart race: you ${race.yours}, Vane ${race.vanes}, ${race.dark} dark.`, 'find');
      if (planet.traits.includes('old beacon')) {
        addLog('The beacon still pings — a derelict course is marked on the chart.', 'find');
      }
      announceOrders(refreshOrders(state));
    }
  } else if (scanResult && scanResult.kind === 'lost') {
    showBanner('SCAN LOST — HOLD RANGE');
    if (state.rival.target) {
      addLog(`Scan broken off. Vane keeps burning for ${state.rival.target.name} — an unfinished sweep is her invitation.`, 'warn');
    }
  }

  if (input.tapped('f') && state.near) {
    const near = state.near;
    if (near.type === 'planet' && near.body.charted && near.dist < EXPEDITION.landRange + 80) {
      if (near.body.landable) landOn(near.body);
      else showBanner('THISTLEDOWN HAS NO SURFACE — SCOOP HER SKIES');
    } else if (near.type === 'planet' && !near.body.charted) {
      showBanner('SCAN IT FIRST — E');
    } else if (near.type === 'derelict' && near.dist < EXPEDITION.dockRange + 80) {
      if (near.body.salvaged) showBanner('ALREADY STRIPPED');
      else {
        state.salvage = openSalvage(near.body);
        state.mode = 'salvage';
        uiClick();
      }
    } else if (near.type === 'encounter' && near.dist < EXPEDITION.dockRange + 80) {
      state.encounter = openEncounter(near.body);
      state.mode = 'encounter';
      uiClick();
    } else if (near.type === 'station' && near.dist < EXPEDITION.dockRange + 80) {
      const paid = deliverOrders(state);
      if (paid.length) announceOrders(paid);
      const total = world.planets.length;
      if (chartedCount(world) >= total) {
        const race = raceCount(world);
        const corrected = world.planets.filter((p) => p.corrected).length;
        endExpedition(true, '', race.yours > race.vanes
          ? `Twelve worlds charted, home by Sol ${state.sol} — the chart race is yours, ${race.yours} to Vane's ${race.vanes}${corrected ? `, and ${corrected} of her filings exposed as false` : ''}.`
          : `Twelve worlds charted and home by Sol ${state.sol}. Vane filed ${race.vanes} to your ${race.yours} — her chart, your landing rights.`);
      } else {
        showBanner(`${total - chartedCount(world)} WORLDS STILL UNCHARTED`);
        addLog('Anchorage: the chart is not finished. Back out there.', 'note');
      }
    }
  }

  if (input.mouse.clicked) {
    const wx = input.mouse.x - VIEW.width / 2 + state.camera.x;
    const wy = input.mouse.y - VIEW.height / 2 + state.camera.y;
    let label = 'course';
    let best = 220;
    for (const planet of world.planets) {
      const d = Math.hypot(planet.x - wx, planet.y - wy);
      if (d < best) { best = d; label = planet.name; state.waypoint = { x: planet.x, y: planet.y, label }; }
    }
    if (best === 220) state.waypoint = { x: wx, y: wy, label };
    uiClick();
  }

  if (input.tapped('m')) { state.mode = 'chart'; uiClick(); }
  if (input.tapped('tab')) { state.mode = 'refits'; uiClick(); }

  state.solTimer += dt;
  if (state.solTimer >= EXPEDITION.solSeconds) {
    state.solTimer = 0;
    state.sol += 1;
    if (state.sol > EXPEDITION.sols) {
      endExpedition(false, 'THE WINDOW CLOSES', 'Sol 12 ends. The survey window shuts with the chart unfinished.');
      return;
    }
    showBanner(`SOL ${state.sol} — ${EXPEDITION.sols - state.sol} SOLS LEFT`);
    addLog(`Sol ${state.sol} begins. ${EXPEDITION.sols - state.sol} sols of window left.`, 'note');
  }
}

function updateSurface(dt) {
  const surface = state.surface;
  const events = driveRover(surface, input.rover(), dt, state.refits.jumpBonus);
  for (const event of events) {
    if (event === 'sample') {
      sampleBlip();
      showBanner(`${surface.planet.sample.toUpperCase()} SECURED — ${surface.carried} ABOARD ROVER`);
    } else if (event === 'hazard') {
      if (state.time - state.hazardWarnedAt > 1.5) {
        state.hazardWarnedAt = state.time;
        state.ship.hull -= 3;
        alarmBuzz();
        showBanner('HAZARD CONTACT — HULL -3 · JUMP IT');
      }
    } else if (event === 'o2-out') {
      liftoff(false);
      return;
    }
  }
  if (input.tapped('f')) {
    if (Math.abs(surface.rover.x - surface.landerX) < 70) liftoff(true);
    else showBanner('RETURN TO THE LANDER TO LIFT OFF');
  }
  if (state.ship.hull <= 0) {
    endExpedition(false, 'HULL BREACH', 'The lander never lifts. The surface keeps its samples.');
  }
}

function updateSalvage() {
  const salvage = state.salvage;
  if (salvage.picked === -1) {
    for (let i = 0; i < 3; i += 1) {
      if (input.tapped(String(i + 1))) pickCompartment(i);
    }
    if (input.mouse.clicked) {
      for (const button of state.salvageButtons) {
        if (hitBox(input.mouse, button.x, button.y, button.w, button.h)) pickCompartment(button.index);
      }
    }
  } else if (input.tapped('f') || input.tapped('escape') || input.mouse.clicked) {
    state.salvage = null;
    state.mode = 'space';
    uiClick();
  }
}

function updateEncounter() {
  const encounter = state.encounter;
  if (!encounter) { state.mode = 'space'; return; }
  if (encounter.picked === -1) {
    for (let i = 0; i < 2; i += 1) {
      if (input.tapped(String(i + 1))) pickEncounter(i);
    }
    if (input.mouse.clicked) {
      for (const button of state.encounterButtons || []) {
        if (hitBox(input.mouse, button.x, button.y, button.w, button.h)) pickEncounter(button.index);
      }
    }
    if (input.tapped('escape')) { state.encounter = null; state.mode = 'space'; }
  } else if (input.tapped('f') || input.tapped('escape') || input.mouse.clicked) {
    state.encounter = null;
    state.mode = 'space';
    uiClick();
  }
}

function pickEncounter(index) {
  const encounter = state.encounter;
  if (!encounter || encounter.picked !== -1) return;
  encounter.picked = index;
  const outcome = resolveEncounter(state.ship, encounter.encounter, index);
  encounter.result = outcome;
  showBanner(outcome.banner);
  addLog(outcome.log, 'find');
  if (outcome.choir && state.rival.target) {
    addLog(`The hymn names it: Vane burns for ${state.rival.target.name} (${state.rival.target.value} data). Beat her there — or let her rush it and check her filing.`, 'warn');
  }
  discoveryChime();
  burst(state.ship.x, state.ship.y, '#5ef2b8', 18);
  announceOrders(refreshOrders(state));
  if (state.ship.hull <= 0) endExpedition(false, 'HULL BREACH', 'The encounter ends the expedition.');
}

function pickCompartment(index) {
  const line = salvageCompartment(state.ship, state.salvage, index);
  if (!line) return;
  addLog(line, state.salvage.result.kind === 'trap' ? 'warn' : 'find');
  if (state.salvage.result.kind === 'trap') alarmBuzz();
  else discoveryChime();
  announceOrders(refreshOrders(state));
  burst(state.ship.x, state.ship.y, '#ffc857', 18);
  if (state.ship.hull <= 0) endExpedition(false, 'HULL BREACH', 'The compartment blows, and takes the Meridian with it.');
}

function updateChart() {
  if (input.tapped('m') || input.tapped('escape')) { state.mode = 'space'; return; }
  if (input.tapped('c')) {
    clearRoute(state.route);
    addLog('Route cleared. The chart waits for a better plan.', 'note');
    uiClick();
    return;
  }
  if (input.mouse.clicked) {
    const stationTarget = state.chartStation;
    if (stationTarget && Math.hypot(input.mouse.x - stationTarget.x, input.mouse.y - stationTarget.y) < 22) {
      if (addStop(state.route, homeStop())) {
        addLog(`Route stop ${state.route.stops.length}: Anchorage (home).`, 'note');
        uiClick();
      } else alarmBuzz();
      return;
    }
    for (const target of state.chartTargets) {
      if (Math.hypot(input.mouse.x - target.x, input.mouse.y - target.y) < 22) {
        const planet = target.planet;
        if (addStop(state.route, { x: planet.x, y: planet.y, label: planet.name, body: planet })) {
          state.waypoint = { x: planet.x, y: planet.y, label: planet.name };
          addLog(`Route stop ${state.route.stops.length}: ${planet.name}. Read the route math, then M to fly.`, 'note');
          uiClick();
        } else {
          showBanner('ROUTE FULL OR ALREADY CHAINED — C CLEARS');
          alarmBuzz();
        }
        return;
      }
    }
  }
}

function updateRefits() {
  if (input.tapped('tab') || input.tapped('escape')) { state.mode = 'space'; return; }
  if (input.mouse.clicked) {
    for (const button of state.refitButtons) {
      if (hitBox(input.mouse, button.x, button.y, button.w, button.h)) {
        const line = buyUpgrade(state.ship, state.scanner, state.refits, button.id);
        if (line) { addLog(line, 'find'); discoveryChime(); }
        else alarmBuzz();
      }
    }
  }
}

function updateParticles(dt) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.exp(-1.2 * dt);
    particle.vy *= Math.exp(-1.2 * dt);
    particle.a -= dt * 0.55;
  }
  state.particles = state.particles.filter((p) => p.a > 0);
}

function updateCamera(dt) {
  const ship = state.ship;
  const lookX = ship.x + ship.vx * 0.35;
  const lookY = ship.y + ship.vy * 0.35;
  const blend = 1 - Math.exp(-3.2 * dt);
  state.camera.x += (lookX - state.camera.x) * blend;
  state.camera.y += (lookY - state.camera.y) * blend;
  if (ship.shake > 0) {
    state.camera.x += (Math.random() - 0.5) * ship.shake * 14;
    state.camera.y += (Math.random() - 0.5) * ship.shake * 14;
  }
}

function drawSpace() {
  drawBackdrop(ctx, state.camera, state.time);
  drawOrbitRings(ctx, state.camera, state.world);
  drawStorm(ctx, state.camera, state.world, state.time);
  drawFlare(ctx, state.camera, state.world, state.time);
  drawStar(ctx, state.camera, state.time);
  drawStation(ctx, state.camera, state.time, state.near && state.near.type === 'station');
  for (const derelict of state.world.derelicts) {
    drawDerelict(ctx, state.camera, derelict, state.time, state.near && state.near.body === derelict);
  }
  for (const encounter of state.world.encounters) {
    drawEncounter(ctx, state.camera, encounter, state.time, state.near && state.near.body === encounter);
  }
  for (const planet of state.world.planets) {
    drawPlanet(ctx, state.camera, planet, state.time, state.near && state.near.body === planet);
  }
  drawRival(ctx, state.camera, state.rival, state.time);
  if (state.route.stops.length) drawRouteCourse(ctx, state.camera, state.ship, state.route);
  else drawCourse(ctx, state.camera, state.ship, state.waypoint);
  drawParticles(ctx, state.camera, state.particles);
  drawShip(ctx, state.camera, state.ship, state.time);
  if (slingshotLive(state.sling)) drawSlingshotPreview(ctx, state.camera, forecastPath(state.ship, state.world));
  drawScanSweep(ctx, state.camera, state.scanner, state.ship, state.time);
}

function draw() {
  const overlay = state.mode === 'chart' || state.mode === 'salvage' || state.mode === 'encounter' || state.mode === 'refits';
  if (state.mode === 'surface' && state.surface) {
    drawSurface(ctx, state.surface, state.time);
    drawSurfaceHud(ctx, state);
  } else {
    drawSpace();
    drawHud(ctx, state);
    if (!overlay) {
      drawTargetPanel(ctx, state);
      drawOrders(ctx, state);
      drawMinimap(ctx, state);
    }
  }
  if (!overlay) drawLog(ctx, state);
  drawBanner(ctx, state);
  if (!overlay) drawFooter(ctx, state);
  if (state.mode === 'chart') drawChart(ctx, state);
  if (state.mode === 'salvage' && state.salvage) drawSalvage(ctx, state);
  if (state.mode === 'encounter' && state.encounter) drawEncounterModal(ctx, state);
  if (state.mode === 'refits') drawRefits(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'win' || state.mode === 'over') drawEnd(ctx, state);
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  state.time += dt;

  if (!state.shotMode) {
    if (state.mode === 'title') {
      placePlanets(state.world, dt * 0.4);
      state.camera.x += (state.ship.x + 160 - state.camera.x) * dt * 0.6;
      state.camera.y += (state.ship.y - state.camera.y) * dt * 0.6;
      if (input.tapped('enter') || input.mouse.clicked) {
        initAudio();
        state.mode = 'space';
        uiClick();
        showBanner('CHART 12 WORLDS — OUT-FILE VANE, OR CATCH HER LYING — HOME BY SOL 12');
      }
    } else if (state.mode === 'space') {
      initAudio();
      updateSpace(dt);
      updateCamera(dt);
    } else if (state.mode === 'surface') {
      updateSurface(dt);
    } else if (state.mode === 'salvage') {
      updateSalvage();
      updateCamera(dt);
    } else if (state.mode === 'encounter') {
      updateEncounter();
      updateCamera(dt);
    } else if (state.mode === 'chart') {
      updateChart();
    } else if (state.mode === 'refits') {
      updateRefits();
    } else if (state.mode === 'win' || state.mode === 'over') {
      if (input.tapped('enter')) {
        state = freshState();
      }
    }
    // Vane flies through landings, chart planning and salvage alike.
    if (['space', 'surface', 'chart', 'salvage', 'encounter', 'refits'].includes(state.mode)) tickRival(dt);
    updateParticles(dt);
  } else {
    const offset = state.shotCameraOffset || { x: 0, y: 0 };
    state.camera.x = state.ship.x + offset.x;
    state.camera.y = state.ship.y + offset.y;
  }

  draw();
  input.endFrame();
}
requestAnimationFrame(frame);
