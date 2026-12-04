// Shipyard refits bought with ore: each one changes how far the next route can reach.

import { UPGRADES } from './config.js';

export function makeRefits() {
  return { owned: new Set(), o2Bonus: 0, jumpBonus: 0, plated: false };
}

export function buyUpgrade(ship, scanner, refits, id) {
  const upgrade = UPGRADES.find((u) => u.id === id);
  if (!upgrade || refits.owned.has(id) || ship.ore < upgrade.cost) return null;
  ship.ore -= upgrade.cost;
  refits.owned.add(id);
  if (id === 'tank') { ship.fuelMax += 45; ship.fuel += 45; }
  if (id === 'scanner') { scanner.rangeBonus += 140; scanner.speedBonus = 1.45; }
  if (id === 'plating') { ship.hullMax += 30; ship.hull += 30; refits.plated = true; }
  if (id === 'jets') { refits.o2Bonus += 25; refits.jumpBonus += 70; }
  return `${upgrade.name} fitted. ${upgrade.blurb}.`;
}
