// Screenshot scenes behind ?shot=orbit|surface|chart|salvage. Each one puts
// the real game into a real mid-expedition moment — same rules, same code,
// staged so the frame shows what a player actually sees at that point.

import { flyShip } from './ship.js';
import { makeSurface, groundHeight } from './surface.js';
import { openSalvage } from './salvage.js';

function seedExpedition(state) {
  const { world, ship } = state;
  const byName = (name) => world.planets.find((p) => p.name === name);
  byName('Brinefall').charted = true;
  byName('Hollowmere').charted = true;
  byName('Verdigris').charted = true;
  byName('Verdigris').landed = true;
  ship.fuel = 47;
  ship.hull = 82;
  ship.ore = 36;
  ship.data = 185;
  state.sol = 4;
  state.samplesLanded = 3;
  state.log = [
    { sol: 1, text: 'Departed Anchorage. 8 worlds dark.', kind: 'note' },
    { sol: 2, text: 'Charted Brinefall — +40 data.', kind: 'find' },
    { sol: 3, text: 'Verdigris rover: 3 amber, +27 ore.', kind: 'find' },
    { sol: 4, text: 'Storm front on the outer lane.', kind: 'warn' },
    { sol: 4, text: 'Course: Thistledown. Scoop, chart.', kind: 'note' },
  ];
  return byName;
}

function stageOrbit(state) {
  const byName = seedExpedition(state);
  const giant = byName('Thistledown');
  const ship = state.ship;
  // A slingshot pass: ship low-left of the giant, nose tangential, plume lit,
  // scan sweep running on the giant while the course line runs on to Pale Anvil.
  ship.x = giant.x - 445;
  ship.y = giant.y + 235;
  const toGiant = Math.atan2(giant.y - ship.y, giant.x - ship.x);
  ship.angle = toGiant + 1.05;
  ship.vx = Math.cos(ship.angle) * 165;
  ship.vy = Math.sin(ship.angle) * 165;
  for (let i = 0; i < 10; i += 1) {
    flyShip(ship, state.world, { thrust: true, boost: false, brake: false, turn: 0 }, 1 / 30);
  }
  state.scanner.target = giant;
  state.scanner.progress = 0.62;
  state.scanner.active = true;
  state.near = { type: 'planet', body: giant, dist: 215 };
  state.banner = { text: 'CHARTED VERDIGRIS — +70 DATA · RICH VEINS', until: state.time + 999 };
  const ice = byName('Pale Anvil');
  state.waypoint = { x: ice.x, y: ice.y, label: 'Pale Anvil' };
  state.mode = 'space';
}

function stageSurface(state) {
  seedExpedition(state);
  const planet = state.world.planets.find((p) => p.name === 'Cindervault');
  planet.charted = true;
  const surface = makeSurface(planet, 0);
  // Rover between the lander and the next obsidian heart, clear of any lava:
  // lander left, rover centre, sample and hazard ahead in one frame.
  let roverX = surface.samples[1].x - 300;
  while (surface.hazards.some((h) => roverX > h.x - 90 && roverX < h.x + h.w + 90)) roverX -= 60;
  surface.rover.x = roverX;
  surface.rover.y = groundHeight(surface, roverX);
  surface.carried = 2;
  surface.samples[0].taken = true;
  surface.o2 = 34;
  surface.rover.vx = 90;
  state.surface = surface;
  state.mode = 'surface';
  state.banner = { text: 'CINDERVAULT SURFACE — 2 OBSIDIAN HEARTS ABOARD', until: state.time + 999 };
}

function stageChart(state) {
  const byName = seedExpedition(state);
  const ship = state.ship;
  const ice = byName('Pale Anvil');
  ship.x = ice.x - 500;
  ship.y = ice.y + 300;
  ship.fuel = 38;
  const moth = byName('Mothlight');
  state.waypoint = { x: moth.x, y: moth.y, label: 'Mothlight' };
  state.mode = 'chart';
}

function stageSalvage(state) {
  seedExpedition(state);
  const derelict = state.world.derelicts[2];
  state.ship.x = derelict.x + 90;
  state.ship.y = derelict.y + 30;
  state.salvage = openSalvage(derelict);
  state.salvage.picked = 1;
  derelict.salvaged = true;
  state.salvage.result = derelict.compartments[1];
  state.near = { type: 'derelict', body: derelict, dist: 40 };
  state.shotCameraOffset = { x: 190, y: 232 };
  state.mode = 'salvage';
}

export function stageShot(name, state) {
  if (name === 'surface') stageSurface(state);
  else if (name === 'chart') stageChart(state);
  else if (name === 'salvage') stageSalvage(state);
  else stageOrbit(state);
  state.shotMode = true;
}
