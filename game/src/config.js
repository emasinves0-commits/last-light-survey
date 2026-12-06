// Tuning for Last Light Survey: view size, flight feel, expedition limits, palette.
// Every number the game balances on lives here so the rules files stay readable.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 5600, height: 5600, seed: 20261204 };

export const SHIP = {
  thrust: 260,          // px/s^2 at full burn
  boostThrust: 430,
  turnRate: 3.4,        // rad/s
  brakeDamping: 1.6,    // 1/s velocity shed while braking
  maxSpeed: 460,
  radius: 16,
  fuelPerSecond: 2.1,   // full burn
  boostFuelPerSecond: 4.6,
  scoopPerSecond: 7,
  gravityStar: 900000,
  gravityGiant: 260000,
  gravityCap: 150,
};

export const EXPEDITION = {
  sols: 12,
  solSeconds: 80,
  startFuel: 100,
  startHull: 100,
  scanRange: 330,
  scanSeconds: 1.25,
  landRange: 120,
  dockRange: 130,
  scoopRange: 210,
  surfaceO2: 65,
  stormHullPerSecond: 2.4,
  beltHullPerSecond: 1.1,
  starHeatPerSecond: 3.2,
  starHeatRange: 340,
  fuelPerRangePixel: 0.028, // chart range ring: burn range, drift carries you further
};

// Route planning and gravity assists: the numbers behind the chart's
// fuel math and the slingshot's free push.
export const ROUTE = {
  maxStops: 4,          // stops the chart will chain
  burnFactor: 0.55,     // share of a leg flown under burn; drift does the rest
  slingshotRange: 460,  // skim distance that earns the discount and the boost
  slingshotDiscount: 0.35,
  starSlingshotRange: 520,
  boostGain: 1.22,      // velocity multiplier a clean sling pays out
  stopRadius: 170,      // a route stop counts as reached inside this range
};

export const UPGRADES = [
  { id: 'tank',    name: 'Long Tank',      cost: 30, blurb: '+45 fuel capacity' },
  { id: 'scanner', name: 'Deep Scanner',   cost: 25, blurb: '+140 scan range, faster scans, smells Vane’s false filings' },
  { id: 'plating', name: 'Storm Plating',  cost: 35, blurb: '+30 hull, storm damage halved' },
  { id: 'jets',    name: 'Rover Jets',     cost: 20, blurb: '+25s surface O2, stronger jump' },
];

export const PALETTE = {
  ink: '#e8f1ff',
  dim: '#8fa3c8',
  faint: '#54688f',
  panel: 'rgba(8,14,28,0.82)',
  panelEdge: 'rgba(120,170,255,0.35)',
  gold: '#ffc857',
  mint: '#5ef2b8',
  cyan: '#6fd3ff',
  coral: '#ff7a6b',
  amber: '#ffb454',
};

export const FONT = {
  title: '700 44px "Segoe UI", system-ui, sans-serif',
  head: '700 17px "Segoe UI", system-ui, sans-serif',
  body: '600 14px "Segoe UI", system-ui, sans-serif',
  small: '600 12px "Segoe UI", system-ui, sans-serif',
  tiny: '600 11px "Segoe UI", system-ui, sans-serif',
  mono: '600 12px Consolas, "Lucida Console", monospace',
};
