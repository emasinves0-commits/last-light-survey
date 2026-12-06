// Encounters: three named meetings on the routes between worlds. Each one
// changes the next move — a buoy's cache can fund a far leg, a hauler's
// rescue costs the fuel you were saving, a choir relay trades ore for the
// one thing Vane cannot outrun: where she will file next.

export const ENCOUNTERS = {
  buoy: {
    title: 'Kestrel Buoy 7',
    hail: 'An Anchorage survey buoy, blinking amber. Its cache still holds a chart core — and its battery is worth stripping.',
    choices: [
      { label: 'Download the chart cache', detail: '+45 data. The buoy keeps blinking for the next ship.' },
      { label: 'Strip the battery', detail: '+22 fuel, but old cells bite: −10 hull.' },
    ],
  },
  hauler: {
    title: 'Hauler Wren — distress ping',
    hail: '“Meridian, this is Wren. Drive dead, cargo of refined ore, drifting toward the belt. Tow us clear and the ore is yours.”',
    choices: [
      { label: 'Burn 15 fuel and tow her clear', detail: '−15 fuel · +40 ore · +20 data. Anchorage hears of it.' },
      { label: 'Log her position and fly on', detail: '+10 data for the report. She keeps drifting.' },
    ],
  },
  choir: {
    title: 'Choir Relay',
    hail: 'A relay mast of the Bright Psalm choir, still singing its route hymns. It trades ore for listening time.',
    choices: [
      { label: 'Pay 12 ore, listen to the hymn', detail: '−12 ore · +35 data · the hymn names Vane’s next world.' },
      { label: 'Take the free verse only', detail: '+12 data. The rest of the hymn stays sung, not sold.' },
    ],
  },
};

/** Open an encounter dock: the modal state the UI draws and input drives. */
export function openEncounter(encounter) {
  return { encounter, picked: -1, result: null };
}

/**
 * Resolve one choice. Mutates the ship, marks the encounter resolved, and
 * returns the log line plus any banner the moment deserves. The choir's
 * paid verse is handled by the caller, which knows Vane's target.
 */
export function resolveEncounter(ship, encounter, index) {
  const def = ENCOUNTERS[encounter.kind];
  encounter.resolved = true;
  if (encounter.kind === 'buoy') {
    if (index === 0) {
      ship.data += 45;
      return { log: 'Buoy 7 cache downloaded: +45 data. Its blink steadies.', banner: 'BUOY CACHE — +45 DATA' };
    }
    ship.fuel = Math.min(ship.fuelMax ?? 100, ship.fuel + 22);
    ship.hull = Math.max(1, ship.hull - 10);
    return { log: 'Stripped Buoy 7 battery: +22 fuel, −10 hull. The cell bit back.', banner: 'BATTERY STRIPPED — +22 FUEL · −10 HULL' };
  }
  if (encounter.kind === 'hauler') {
    if (index === 0) {
      ship.fuel = Math.max(0, ship.fuel - 15);
      ship.ore += 40;
      ship.data += 20;
      return { log: 'Towed Hauler Wren clear of the belt: −15 fuel, +40 ore, +20 data. Her captain salutes on an open channel.', banner: 'WREN TOWED CLEAR — +40 ORE' };
    }
    ship.data += 10;
    return { log: 'Logged Wren’s drift for Anchorage: +10 data. Her ping fades behind us.', banner: 'WREN LOGGED — +10 DATA' };
  }
  // Choir relay.
  if (index === 0) {
    ship.ore = Math.max(0, ship.ore - 12);
    ship.data += 35;
    return { log: 'The choir hymn, paid in ore: +35 data — and it names where Vane burns next.', banner: 'CHOIR HYMN — +35 DATA', choir: true };
  }
  ship.data += 12;
  return { log: 'Took the choir’s free verse: +12 data. The paid verses stay sung.', banner: 'FREE VERSE — +12 DATA' };
}
