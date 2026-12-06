// Anchorage orders: three standing contracts from Kestrel Anchorage that
// bend the expedition's route. Chart a named world, land a named sample,
// or bring home a derelict's vault artifact — each pays data and fuel, and
// the sample and artifact orders only pay when the Meridian docks home.

import { distance, STATION } from './world.js';

const CHART_REWARD = { data: 60, fuel: 12 };
const SAMPLE_REWARD = { data: 45, fuel: 18 };
const ARTIFACT_REWARD = { data: 80, fuel: 10 };

/** Build the three orders for a fresh expedition from the seeded world. */
export function makeOrders(world) {
  const farWorld = world.planets
    .filter((p) => p.landable)
    .slice()
    .sort((a, b) => distance(STATION, b) - distance(STATION, a))[1];
  const sampleWorld = world.planets.find((p) => p.name === 'Verdigris') || farWorld;
  const vaultShip = world.derelicts[0];
  return [
    {
      id: 'chart-order',
      kind: 'chart',
      target: farWorld.name,
      text: `Chart ${farWorld.name} (${farWorld.kind})`,
      need: 1,
      have: 0,
      reward: CHART_REWARD,
      state: 'active',
    },
    {
      id: 'sample-order',
      kind: 'sample',
      target: sampleWorld.sample,
      text: `Land 3 ${sampleWorld.sample} from ${sampleWorld.name}`,
      need: 3,
      have: 0,
      reward: SAMPLE_REWARD,
      state: 'active',
    },
    {
      id: 'artifact-order',
      kind: 'artifact',
      target: vaultShip.artifact,
      text: `Recover the ${vaultShip.artifact} from ${vaultShip.name}`,
      need: 1,
      have: 0,
      reward: ARTIFACT_REWARD,
      state: 'active',
    },
  ];
}

/** Short status glyph for the orders panel: open, ready to deliver, paid. */
export function orderGlyph(order) {
  if (order.state === 'paid') return '✓';
  if (order.state === 'ready') return '◐';
  return '○';
}

/**
 * Re-read expedition progress into the orders after an event (a charting, a
 * liftoff, a salvage pick). Returns log lines for orders that just became
 * ready to deliver; the chart order pays on the spot because Anchorage
 * receives the survey by relay the moment the scan lands.
 */
export function refreshOrders(state) {
  const lines = [];
  for (const order of state.orders) {
    if (order.state !== 'active') continue;
    if (order.kind === 'chart') {
      const world = state.world.planets.find((p) => p.name === order.target);
      // The relay pays for the Meridian's chart. If Vane files the world
      // first the order stays open at half pay until the player verifies
      // her chart in person — the race reaches into the order book.
      if (world && world.chartedBy === 'vane' && !world.verified) {
        order.vaneFiled = true;
      }
      const ours = world && world.chartedBy === 'you';
      const verified = world && world.chartedBy === 'vane' && world.verified;
      if (ours || verified) {
        order.have = 1;
        order.state = 'paid';
        const data = verified ? Math.floor(order.reward.data / 2) : order.reward.data;
        const fuel = verified ? Math.floor(order.reward.fuel / 2) : order.reward.fuel;
        state.ship.data += data;
        state.ship.fuel = Math.min(state.ship.fuelMax, state.ship.fuel + fuel);
        lines.push({
          banner: verified
            ? `ORDER COMPLETE AT HALF PAY — VANE FILED ${order.target.toUpperCase()} FIRST · +${data} DATA`
            : world.corrected
              ? `ORDER COMPLETE AT FULL PAY — HER FALSE CHART EXPOSED · +${data} DATA`
              : `ORDER COMPLETE — ${order.target.toUpperCase()} CHARTED · +${data} DATA`,
          log: `Anchorage order paid: ${order.text}. +${data} data, +${fuel} fuel by relay${verified ? ' (half — Vane filed first)' : ''}.`,
        });
      }
    } else if (order.kind === 'sample') {
      order.have = Math.min(order.need, state.samplesByType[order.target] || 0);
      if (order.have >= order.need) {
        order.state = 'ready';
        lines.push({
          banner: `ORDER READY — ${order.need} ${order.target.toUpperCase()} ABOARD · DELIVER AT ANCHORAGE`,
          log: `Order ready: ${order.text}. Anchorage pays on docking.`,
        });
      }
    } else if (order.kind === 'artifact') {
      if (state.ship.artifacts.includes(order.target)) {
        order.have = 1;
        order.state = 'ready';
        lines.push({
          banner: `ARTIFACT SECURED — ${order.target.toUpperCase()} · DELIVER AT ANCHORAGE`,
          log: `Order ready: ${order.text}. Anchorage pays on docking.`,
        });
      }
    }
  }
  return lines;
}

/**
 * Pay every ready order when the Meridian docks at Anchorage. Returns the
 * payout lines so the caller can banner and log them.
 */
export function deliverOrders(state) {
  const lines = [];
  for (const order of state.orders) {
    if (order.state !== 'ready') continue;
    order.state = 'paid';
    state.ship.data += order.reward.data;
    state.ship.fuel = Math.min(state.ship.fuelMax, state.ship.fuel + order.reward.fuel);
    lines.push({
      banner: `ORDER DELIVERED — +${order.reward.data} DATA · +${order.reward.fuel} FUEL`,
      log: `Anchorage order paid: ${order.text}. +${order.reward.data} data, +${order.reward.fuel} fuel.`,
    });
  }
  return lines;
}

/** Orders still open or waiting on delivery — shown as the panel's counter. */
export function openOrderCount(orders) {
  return orders.filter((o) => o.state !== 'paid').length;
}

/** Score contribution: each paid order is a route the expedition bent for. */
export function ordersScore(orders) {
  return orders.filter((o) => o.state === 'paid').length * 35;
}
