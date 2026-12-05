// Screenshot scenes behind ?shot=orbit|surface|chart|salvage. Each one puts
// the real game into a real mid-expedition moment — same rules, same code,
// staged so the frame shows what a player actually sees at that point.

import { flyShip } from './ship.js';
import { makeSurface, groundHeight } from './surface.js';
import { openSalvage } from './salvage.js';
import { refreshOrders } from './contracts.js';
import { addStop, homeStop } from './route.js';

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
  ship.data = 245;
  ship.artifacts = [world.derelicts[0].artifact];
  world.derelicts[0].salvaged = true;
  state.sol = 4;
  state.samplesLanded = 5;
  state.samplesByType = { 'spore amber': 2, 'reef core': 3 };
  // Orders mid-flight: the chart order paid by relay, the sample order one
  // amber short, the artifact order waiting on the dock at Anchorage.
  const chartOrder = state.orders.find((o) => o.kind === 'chart');
  chartOrder.state = 'paid';
  chartOrder.have = 1;
  refreshOrders(state);
  state.log = [
    { sol: 1, text: 'Departed Anchorage. 8 worlds dark.', kind: 'note' },
    { sol: 2, text: 'Charted Brinefall — +40 data.', kind: 'find' },
    { sol: 3, text: 'Verdigris rover: 2 spore amber aboard.', kind: 'find' },
    { sol: 4, text: "Cartographer vault: brass astrolabe secured.", kind: 'find' },
    { sol: 4, text: 'Course: Thistledown. Slingshot, scoop, chart.', kind: 'note' },
  ];
  return byName;
}

function stageOrbit(state) {
  const byName = seedExpedition(state);
  const giant = byName('Thistledown');
  const ship = state.ship;
  // Mid-slingshot: ship skimming the giant's ring plane, plume lit, the
  // gravity forecast bending ahead of her and a two-stop route chained on.
  ship.x = giant.x - 430;
  ship.y = giant.y + 150;
  const toGiant = Math.atan2(giant.y - ship.y, giant.x - ship.x);
  ship.angle = toGiant + 1.25;
  ship.vx = Math.cos(ship.angle) * 270;
  ship.vy = Math.sin(ship.angle) * 270;
  for (let i = 0; i < 6; i += 1) {
    flyShip(ship, state.world, { thrust: true, boost: false, brake: false, turn: 0 }, 1 / 30);
  }
  state.sling.passes.giant.inside = true;
  state.sling.passes.giant.closest = 190;
  state.scanner.target = giant;
  state.scanner.progress = 0.62;
  state.scanner.active = true;
  state.near = { type: 'planet', body: giant, dist: 215 };
  state.banner = { text: 'SLINGSHOT OFF THISTLEDOWN — +22% SPEED, COURSE BENT FREE', until: state.time + 999 };
  const ice = byName('Pale Anvil');
  const moth = byName('Mothlight');
  addStop(state.route, { x: ice.x, y: ice.y, label: ice.name, body: ice });
  addStop(state.route, { x: moth.x, y: moth.y, label: moth.name, body: moth });
  state.waypoint = { x: ice.x, y: ice.y, label: 'Pale Anvil' };
  state.mode = 'space';
}

function stageSurface(state) {
  const byName = seedExpedition(state);
  const planet = byName('Verdigris');
  const surface = makeSurface(planet, 0);
  // Rover between the lander and the next spore amber, clear of hazards:
  // lander left, rover centre, the order's third amber ahead in one frame.
  let roverX = surface.samples[2].x - 300;
  while (surface.hazards.some((h) => roverX > h.x - 90 && roverX < h.x + h.w + 90)) roverX -= 60;
  surface.rover.x = roverX;
  surface.rover.y = groundHeight(surface, roverX);
  surface.carried = 2;
  surface.samples[0].taken = true;
  surface.samples[1].taken = true;
  surface.o2 = 34;
  surface.rover.vx = 90;
  state.surface = surface;
  state.mode = 'surface';
  state.banner = { text: 'VERDIGRIS — 2 SPORE AMBER ABOARD · ORDER NEEDS ONE MORE', until: state.time + 999 };
}

function stageChart(state) {
  const byName = seedExpedition(state);
  const ship = state.ship;
  const ice = byName('Pale Anvil');
  ship.x = ice.x - 500;
  ship.y = ice.y + 300;
  ship.fuel = 38;
  // A three-stop route home: ice, a slingshot skim past the giant, then
  // Anchorage — with the fuel math priced under the ledger.
  const giant = byName('Thistledown');
  addStop(state.route, { x: ice.x, y: ice.y, label: ice.name, body: ice });
  addStop(state.route, { x: giant.x, y: giant.y, label: giant.name, body: giant });
  addStop(state.route, homeStop());
  state.waypoint = { x: ice.x, y: ice.y, label: 'Pale Anvil' };
  state.mode = 'chart';
}

function stageSalvage(state) {
  seedExpedition(state);
  const derelict = state.world.derelicts[2];
  state.ship.x = derelict.x + 90;
  state.ship.y = derelict.y + 30;
  state.salvage = openSalvage(derelict);
  const vaultIndex = derelict.compartments.findIndex((c) => c.kind === 'artifact');
  state.salvage.picked = vaultIndex;
  derelict.salvaged = true;
  state.salvage.result = derelict.compartments[vaultIndex];
  state.ship.artifacts.push(derelict.artifact);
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
