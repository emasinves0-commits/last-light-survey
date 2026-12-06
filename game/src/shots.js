// Screenshot scenes behind ?shot=orbit|surface|chart|encounter. Each one puts
// the real game into a real mid-expedition moment — same rules, same code,
// staged so the frame shows what a player actually sees at that point.

import { flyShip } from './ship.js';
import { makeSurface, groundHeight } from './surface.js';
import { refreshOrders } from './contracts.js';
import { addStop, homeStop } from './route.js';
import { openEncounter } from './encounters.js';

function seedExpedition(state) {
  const { world, ship } = state;
  const byName = (name) => world.planets.find((p) => p.name === name);
  // The false-chart race at Sol 5: the Meridian holds four worlds, Vane
  // three — two of her filings unverified, and the Iron Psalm one is a
  // lie she rushed in a surge. Five worlds still dark.
  for (const name of ['Brinefall', 'Verdigris', 'Cindervault', 'Tidevault']) {
    byName(name).charted = true;
    byName(name).chartedBy = 'you';
  }
  for (const name of ['Hollowmere', 'Iron Psalm', 'Low Chorus']) {
    byName(name).charted = true;
    byName(name).chartedBy = 'vane';
  }
  byName('Hollowmere').verified = true; // checked: her filing holds
  byName('Iron Psalm').chartError = { kind: 'trait', filed: 'rich veins', truth: 'magnetic dust' };
  byName('Verdigris').landed = true;
  state.rival.target = byName('Thistledown');
  state.rival.mode = 'fly';
  ship.fuel = 47;
  ship.hull = 82;
  ship.ore = 36;
  ship.data = 341;
  ship.artifacts = [world.derelicts[0].artifact];
  world.derelicts[0].salvaged = true;
  state.sol = 5;
  state.samplesLanded = 5;
  state.samplesByType = { 'spore amber': 2, 'reef core': 3 };
  // Orders mid-flight: the sample order one amber short, the artifact
  // order waiting on the dock, the chart order live against Vane.
  refreshOrders(state);
  state.log = [
    { sol: 3, text: 'Verified Hollowmere: her filing holds — +27 data (half).', kind: 'find' },
    { sol: 4, text: 'Vane rushed Iron Psalm in a surge — filing unverified. Surge filings lie.', kind: 'warn' },
    { sol: 4, text: "Cartographer vault: brass astrolabe secured.", kind: 'find' },
    { sol: 5, text: 'Buoy 7 pinging off the bow — chart cache or battery, our pick.', kind: 'note' },
    { sol: 5, text: 'Your sweep carries: Vane is burning for Thistledown.', kind: 'warn' },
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
  state.banner = { text: 'SLINGSHOT +22% — VANE IS FILING THISTLEDOWN · HER SURGE FILINGS LIE', until: state.time + 999 };
  // Buoy 7 in frame: the encounter waiting on this route.
  const buoy = state.world.encounters.find((e) => e.kind === 'buoy');
  buoy.x = ship.x + 330;
  buoy.y = ship.y + 190;
  // The flare front washing over the giant: scans run hot here.
  state.world.flare.x = giant.x + 260;
  state.world.flare.y = giant.y - 320;
  // Vane in frame: the Pale Ledger already filing the same giant in a
  // surge — her scan arc racing the Meridian's sweep, error-prone and
  // proud of it. Camera shifted so the giant clears the orders panel.
  const rival = state.rival;
  rival.x = giant.x - 190;
  rival.y = giant.y + 210;
  rival.target = giant;
  rival.mode = 'scan';
  rival.scanProgress = 0.62;
  rival.surgeUntil = state.time + 999;
  rival.angle = Math.atan2(giant.y - rival.y, giant.x - rival.x);
  rival.vx = Math.cos(rival.angle) * 60;
  rival.vy = Math.sin(rival.angle) * 60;
  rival.trail = [];
  for (let i = 12; i >= 1; i -= 1) {
    rival.trail.push({ x: rival.x - Math.cos(rival.angle) * 330 * i * 0.09, y: rival.y - Math.sin(rival.angle) * 330 * i * 0.09 });
  }
  state.shotCameraOffset = { x: 210, y: 70 };
  const ice = byName('Pale Anvil');
  const moth = byName('Mothlight');
  addStop(state.route, { x: ice.x, y: ice.y, label: ice.name, body: ice });
  addStop(state.route, { x: moth.x, y: moth.y, label: moth.name, body: moth });
  state.waypoint = { x: ice.x, y: ice.y, label: 'Pale Anvil' };
  state.mode = 'space';
}

function stageSurface(state) {
  const byName = seedExpedition(state);
  // Iron Psalm: landed on Vane's unverified flag. Her chart said rich
  // veins — the rover's sensors say the ground disagrees.
  const planet = byName('Iron Psalm');
  const surface = makeSurface(planet, 0);
  let roverX = surface.samples[1].x - 260;
  while (surface.hazards.some((h) => roverX > h.x - 90 && roverX < h.x + h.w + 90)) roverX -= 60;
  surface.rover.x = roverX;
  surface.rover.y = groundHeight(surface, roverX);
  surface.carried = 2;
  surface.samples[0].taken = true;
  surface.o2 = 34;
  surface.rover.vx = 90;
  state.surface = surface;
  state.mode = 'surface';
  state.banner = { text: "IRON PSALM — HER CHART SAID RICH VEINS · THE GROUND DISAGREES", until: state.time + 999 };
  state.log = [
    { sol: 4, text: 'Vane rushed Iron Psalm in a surge — filing unverified.', kind: 'warn' },
    { sol: 5, text: 'Landed on her flag. Psalm iron pays single ore — no rich veins here.', kind: 'warn' },
    { sol: 5, text: 'Rover sensors: magnetic dust, not veins. Verify her chart in orbit and take the flag.', kind: 'find' },
  ];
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
  // Vane on the chart too: mid-burn for Mothlight, the 110-data prize.
  const moth = byName('Mothlight');
  state.rival.x = moth.x + 1450;
  state.rival.y = moth.y - 150;
  state.rival.target = moth;
  state.rival.mode = 'fly';
  state.mode = 'chart';
}

function stageEncounter(state) {
  const byName = seedExpedition(state);
  // Just after the payoff: her Iron Psalm lie exposed, race flipped — and
  // now the Hauler Wren is pinging distress off the route home. The
  // encounter modal is the decision: burn fuel to tow her, or fly on.
  const planet = byName('Iron Psalm');
  planet.verified = true;
  planet.corrected = true;
  planet.chartedBy = 'you';
  planet.chartError = null;
  state.ship.data = 456;
  state.ship.fuel = 38;
  const wren = state.world.encounters.find((e) => e.kind === 'hauler');
  state.ship.x = wren.x - 120;
  state.ship.y = wren.y + 60;
  state.ship.angle = Math.atan2(wren.y - state.ship.y, wren.x - state.ship.x);
  state.near = { type: 'encounter', body: wren, dist: 90 };
  state.encounter = openEncounter(wren);
  const moth = byName('Mothlight');
  state.rival.target = moth;
  state.rival.mode = 'fly';
  state.rival.x = wren.x + 700;
  state.rival.y = wren.y - 500;
  state.banner = null;
  state.log = [
    { sol: 5, text: 'Exposed Vane’s false chart on Iron Psalm: she filed “rich veins” — the truth is magnetic dust.', kind: 'find' },
    { sol: 5, text: '+115 data (full + exposure bonus). Race flips: you 5, Vane 2.', kind: 'find' },
    { sol: 5, text: 'Distress ping: Hauler Wren, drive dead, drifting for the belt. Tow her for 15 fuel — we hold 38.', kind: 'warn' },
  ];
  refreshOrders(state);
  state.shotCameraOffset = { x: 40, y: 0 };
  state.mode = 'encounter';
}

export function stageShot(name, state) {
  if (name === 'surface') stageSurface(state);
  else if (name === 'chart') stageChart(state);
  else if (name === 'encounter') stageEncounter(state);
  else stageOrbit(state);
  state.shotMode = true;
}
