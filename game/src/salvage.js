// Derelict salvage: dock with a dead ship, pick one compartment blind,
// and live with what the dark gives you.

export function openSalvage(derelict) {
  return { derelict, picked: -1, result: null };
}

/** Apply a compartment pick to the ship. Returns the log line for the find. */
export function salvageCompartment(ship, salvage, index) {
  if (salvage.picked !== -1) return null;
  const compartment = salvage.derelict.compartments[index];
  if (!compartment) return null;
  salvage.picked = index;
  salvage.derelict.salvaged = true;
  if (compartment.kind === 'fuel') ship.fuel = Math.min(ship.fuelMax, ship.fuel + compartment.amount);
  else if (compartment.kind === 'ore') ship.ore += compartment.amount;
  else if (compartment.kind === 'data') ship.data += compartment.amount;
  else if (compartment.kind === 'hull') ship.hull = Math.min(ship.hullMax, ship.hull + compartment.amount);
  else if (compartment.kind === 'trap') { ship.hull -= compartment.amount; ship.shake = 1; }
  else if (compartment.kind === 'artifact') ship.artifacts.push(salvage.derelict.artifact);
  salvage.result = compartment;
  return `${salvage.derelict.name}: ${compartment.text}`;
}
