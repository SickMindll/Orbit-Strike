(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});

  // Developer feature switches. Flip a flag here and rebuild to cleanly
  // enable or hide a non-release feature everywhere (UI, saves, loadouts).
  const FEATURES = Object.freeze({
    debugShip: false
  });

  const PILOT_NAME_MAX_LENGTH = 16;
  const DEFAULT_PILOT_NAME = "PILOT";

  function sanitizePilotName(value) {
    const raw = typeof value === "string" ? value : value == null ? "" : String(value);
    const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
    const limited = Array.from(cleaned).slice(0, PILOT_NAME_MAX_LENGTH).join("").trim();
    return limited || DEFAULT_PILOT_NAME;
  }

  const WORLD = Object.freeze({
    width: 4800,
    height: 4800,
    baseX: 2400,
    baseY: 2400,
    safeRadius: 340,
    gateRadius: 112,
    edgePadding: 44,
    defaultSectorId: "A-1",
    cameraZoom: 0.85,
    laserRange: 370,
    rocketRange: 490,
    lockRange: 740,
    aimConeRange: 500,
    aimConeHalfAngle: Math.PI / 5.5,
    aimConeOpenDelayMs: 200,
    aimConeFadeMs: 120,
    aimDragThreshold: 14,
    pickupMagnetRadius: 88,
    pickupCollectRadius: 32,
    boostDuration: 2.3,
    boostSpeedMult: 1.65,
    baseBoostCooldown: 6.0,
    rocketCooldown: 4.5,
    fireInterval: 0.42,
    respawnSeconds: 3,
    invulnSeconds: 3.0,
    startingCredits: 1500
  });

  const SHIPS = Object.freeze({
    viper: Object.freeze({
      id: "viper",
      name: "Viper",
      role: "INTERCEPTOR",
      description: "Agile scout fighter with twin wingtip lasers and high cruise speed.",
      hull: 120,
      shield: 80,
      speed: 255,
      laserDamage: 18,
      rocketDamage: 48,
      price: 0,
      laserColor: "#48f0ff",
      accent: "#fbbf24",
      hullColor: "#d9f6ff",
      wingColor: "#2f6b94",
      radius: 21,
      moduleSlots: 2
    }),
    vanguard: Object.freeze({
      id: "vanguard",
      name: "Vanguard",
      role: "STRIKE CRUISER",
      description: "Balanced combat cruiser built for mid-sector hunting and sustained fire.",
      hull: 220,
      shield: 170,
      speed: 235,
      laserDamage: 29,
      rocketDamage: 76,
      price: 8500,
      laserColor: "#63e8ff",
      accent: "#38e2b2",
      hullColor: "#d6eefc",
      wingColor: "#28587e",
      radius: 25,
      moduleSlots: 2
    }),
    corvus: Object.freeze({
      id: "corvus",
      name: "Corvus",
      role: "COMMAND CRUISER",
      description: "Emerald fleet-command cruiser with broad drone bays, three module sockets and balanced frontline durability.",
      hull: 280,
      shield: 220,
      speed: 222,
      laserDamage: 33,
      rocketDamage: 92,
      price: 15500,
      laserColor: "#63ffc4",
      accent: "#ffd166",
      hullColor: "#eafff7",
      wingColor: "#1d5146",
      radius: 27,
      moduleSlots: 3
    }),
    titan: Object.freeze({
      id: "titan",
      name: "Titan",
      role: "DREADNOUGHT",
      description: "Heavily shielded warship capable of standing toe-to-toe with Overlords and Archons.",
      hull: 400,
      shield: 340,
      speed: 188,
      laserDamage: 42,
      rocketDamage: 112,
      price: 24000,
      laserColor: "#a4b8ff",
      accent: "#ff9b48",
      hullColor: "#e3ecf5",
      wingColor: "#354a68",
      radius: 30,
      moduleSlots: 3
    }),
    phantom: Object.freeze({
      id: "phantom",
      name: "Phantom",
      role: "GLASS CANNON",
      description: "Experimental stealth striker with blistering laser output and light stealth plating.",
      hull: 150,
      shield: 110,
      speed: 296,
      laserDamage: 60,
      rocketDamage: 168,
      price: 32000,
      laserColor: "#ff5ce1",
      accent: "#ffcf5c",
      hullColor: "#f0e6ff",
      wingColor: "#4b2b7a",
      radius: 23,
      moduleSlots: 3
    }),
    typhon: Object.freeze({
      id: "typhon",
      name: "Typhon",
      role: "MISSILE STRIKER",
      description: "Aether-forged heavy missile fighter with swept delta wings and wing-mounted rocket pylons. Fighter speed with overwhelming salvo damage.",
      hull: 330,
      shield: 260,
      speed: 215,
      laserDamage: 36,
      rocketDamage: 205,
      price: 50,
      currency: "aetherium",
      laserColor: "#ffd84d",
      accent: "#b8ff3d",
      hullColor: "#dfe5ee",
      wingColor: "#3a4150",
      radius: 27,
      moduleSlots: 3
    }),
    ...(FEATURES.debugShip
      ? {
          debug: Object.freeze({
            id: "debug",
            name: "Debug Dreadnought",
            role: "DEVELOPER SHIP",
            description: "Developer-only test hull with immense hull, shield, damage and 4x weapon, lock and sensor range. Free, hidden when FEATURES.debugShip is off, and excluded from fleet progression.",
            debug: true,
            hull: 50000,
            shield: 30000,
            speed: 310,
            laserDamage: 2500,
            rocketDamage: 8000,
            price: 0,
            laserColor: "#ff5ce1",
            accent: "#7dfffb",
            hullColor: "#f2ecff",
            wingColor: "#3d2a6b",
            radius: 32,
            moduleSlots: 3,
            rangeMult: 4
          })
        }
      : {})
  });

  const SHIP_ORDER = Object.freeze(["viper", "vanguard", "corvus", "titan", "phantom", "typhon"]);
  const DEBUG_SHIP_ID = "debug";
  const ALL_SHIP_ORDER = Object.freeze(
    FEATURES.debugShip ? SHIP_ORDER.concat([DEBUG_SHIP_ID]) : SHIP_ORDER.slice()
  );
  const DEFAULT_SHIP_ID = "viper";

  const UPGRADES = Object.freeze({
    laser: Object.freeze({
      id: "laser",
      name: "Laser Core",
      short: "+18% DMG / lvl",
      description: "Amplifies both pulse laser and plasma rocket damage.",
      maxLevel: 5,
      baseCost: 900,
      costGrowth: 1.85,
      bonusPerLevel: 0.18,
      aeCosts: Object.freeze([2, 5])
    }),
    shield: Object.freeze({
      id: "shield",
      name: "Shield Gen",
      short: "+25% SHD / lvl",
      description: "Expands maximum shield capacity and recharge speed.",
      maxLevel: 5,
      baseCost: 850,
      costGrowth: 1.8,
      bonusPerLevel: 0.25,
      aeCosts: Object.freeze([2, 5])
    }),
    hull: Object.freeze({
      id: "hull",
      name: "Hull Armor",
      short: "+25% HULL / lvl",
      description: "Reinforces ship plating for higher maximum hull integrity.",
      maxLevel: 5,
      baseCost: 800,
      costGrowth: 1.75,
      bonusPerLevel: 0.25,
      aeCosts: Object.freeze([2, 5])
    }),
    engine: Object.freeze({
      id: "engine",
      name: "Ion Drive",
      short: "+8% SPD / lvl",
      description: "Raises cruise speed and shortens afterburner cooldown.",
      maxLevel: 5,
      baseCost: 750,
      costGrowth: 1.75,
      bonusPerLevel: 0.08,
      aeCosts: Object.freeze([2, 5])
    }),
    drone: Object.freeze({
      id: "drone",
      name: "Wingman Bay",
      short: "+18% DRONE DMG / lvl",
      description: "Lvl 1 deploys an autonomous wingman drone; each level boosts its damage and fire rate. Switch COMBAT / COLLECT / REPAIR modes in flight with the DRONE button or G.",
      maxLevel: 5,
      baseCost: 1100,
      costGrowth: 1.85,
      bonusPerLevel: 0.18,
      aeCosts: Object.freeze([2, 5])
    }),
    salvage: Object.freeze({
      id: "salvage",
      name: "Salvage Link",
      short: "+100 PICKUP RADIUS / lvl",
      description: "Unlocks COLLECT mode: switch the drone in flight with the DRONE HUD button or G so it retrieves ores, cargo crates and module drops. Requires Wingman Bay LVL 1.",
      maxLevel: 3,
      baseCost: 1400,
      costGrowth: 1.8,
      bonusPerLevel: 0,
      requiresUpgrade: "drone",
      rangeBase: 220,
      rangePerLevel: 100,
      aeCosts: Object.freeze([3])
    }),
    repair: Object.freeze({
      id: "repair",
      name: "Repair Link",
      short: "HULL REPAIR MODE",
      description: "Unlocks REPAIR drone mode: outside combat the wingman repairs your hull. In combat it automatically switches back to COMBAT mode. Requires Wingman Bay LVL 1.",
      maxLevel: 3,
      baseCost: 1600,
      costGrowth: 1.85,
      bonusPerLevel: 0,
      requiresUpgrade: "drone",
      repairRates: [4, 7, 11],
      aeCosts: Object.freeze([3])
    }),
    firecontrol: Object.freeze({
      id: "firecontrol",
      name: "Fire Control",
      short: "AUTO ROCKET SALVO",
      description:
        "LVL 1 automatically launches a rocket salvo while you fire the laser at a locked target in range. Higher levels react faster and trim rocket cooldown.",
      maxLevel: 3,
      baseCost: 2400,
      costGrowth: 1.85,
      bonusPerLevel: 0,
      reactDelays: [0.7, 0.4, 0.15],
      cooldownMults: [1.0, 0.95, 0.9],
      aeCosts: Object.freeze([3])
    }),
    reactive: Object.freeze({
      id: "reactive",
      name: "Reactive Plating",
      short: "-5% DMG TAKEN / lvl",
      description:
        "Reactive armor layers reduce all incoming damage, including enemy fire, hazards and solar flares. Higher levels require Aetherium.",
      maxLevel: 5,
      baseCost: 1100,
      costGrowth: 1.85,
      bonusPerLevel: 0.05,
      aeCosts: Object.freeze([2, 5])
    }),
    ordnance: Object.freeze({
      id: "ordnance",
      name: "Ordnance Bay",
      short: "+12% RKT DMG / -5% CD / lvl",
      description:
        "Boosts rocket damage and shortens rocket salvo cooldown for both manual salvos and Fire Control auto-salvos. Higher levels require Aetherium.",
      maxLevel: 5,
      baseCost: 1200,
      costGrowth: 1.85,
      bonusPerLevel: 0.12,
      cooldownReductionPerLevel: 0.05,
      aeCosts: Object.freeze([2, 5])
    })
  });

  const UPGRADE_ORDER = Object.freeze([
    "laser",
    "shield",
    "hull",
    "engine",
    "drone",
    "salvage",
    "repair",
    "firecontrol",
    "reactive",
    "ordnance"
  ]);

  const CONTROL_SETTINGS = Object.freeze({
    joystickSizes: Object.freeze(["small", "medium", "large"]),
    defaultJoystickSize: "medium",
    joystickLabels: Object.freeze({ small: "SMALL", medium: "MEDIUM", large: "LARGE" }),
    joystickScales: Object.freeze({ small: 0.78, medium: 1, large: 1.26 })
  });

  const DRONE = Object.freeze({
    baseRange: 340,
    rangePerLevel: 9,
    baseDamage: 8,
    laserDamageFactor: 0.28,
    baseInterval: 1.02,
    intervalPerLevel: 0.11,
    minInterval: 0.4,
    sideOffset: 34,
    trailOffset: 24,
    radius: 9,
    salvageSpeed: 260,
    salvageCollectRadius: 18
  });

  const AMMO_TYPES = Object.freeze({
    x1: Object.freeze({
      id: "x1",
      label: "x1",
      name: "Pulse Cell (x1)",
      role: "STANDARD",
      description: "Reliable unlimited pulse laser ammunition.",
      multiplier: 1.0,
      color: "#48f0ff",
      beamWidth: 1.9,
      unlimited: true,
      shieldDrain: false,
      starterQty: 0,
      packQty: 0,
      packCost: 0
    }),
    x2: Object.freeze({
      id: "x2",
      label: "x2",
      name: "Ion Charge (x2)",
      role: "HIGH OUTPUT",
      description: "Doubles laser damage for fast hunting in A-1 and A-2.",
      multiplier: 2.0,
      color: "#ffcb47",
      beamWidth: 2.5,
      unlimited: false,
      shieldDrain: false,
      starterQty: 200,
      packQty: 250,
      packCost: 450,
      bulkPacks: 4,
      bulkCost: 1650
    }),
    x3: Object.freeze({
      id: "x3",
      label: "x3",
      name: "Plasma Core (x3)",
      role: "HEAVY BURST",
      description: "Triple laser output built to melt Overlords and Archons.",
      multiplier: 3.0,
      color: "#4eff8a",
      beamWidth: 3.1,
      unlimited: false,
      shieldDrain: false,
      starterQty: 75,
      packQty: 150,
      packCost: 750,
      bulkPacks: 4,
      bulkCost: 2750
    }),
    x4: Object.freeze({
      id: "x4",
      label: "x4",
      name: "White Pulse (x4)",
      role: "WHITE BEAM",
      description: "Quadruple laser output fired as a searing white beam.",
      multiplier: 4.0,
      color: "#ffffff",
      beamWidth: 3.7,
      unlimited: false,
      shieldDrain: false,
      starterQty: 50,
      packQty: 100,
      packCost: 1200,
      bulkPacks: 4,
      bulkCost: 4400
    }),
    x6: Object.freeze({
      id: "x6",
      label: "x6",
      name: "x6 RSB — Rocket Seeker Battery",
      role: "HEAVY BEAM",
      description: "6x single heavy beam shot. 3s cooldown; after firing it returns to your previous ammo.",
      multiplier: 6.0,
      color: "#ff8a3d",
      beamWidth: 5.2,
      unlimited: false,
      shieldDrain: false,
      cooldown: 3.0,
      autoReturn: true,
      starterQty: 20,
      packQty: 25,
      packCost: 900,
      bulkPacks: 4,
      bulkCost: 3200
    }),
    sab: Object.freeze({
      id: "sab",
      label: "SAB",
      name: "Shield Siphon",
      role: "SHIELD DRAIN",
      description: "Drains enemy shields at 2.0x power and restores 85% to yours.",
      multiplier: 2.0,
      color: "#b085ff",
      beamWidth: 2.4,
      unlimited: false,
      shieldDrain: true,
      drainRatio: 0.85,
      starterQty: 100,
      packQty: 200,
      packCost: 550,
      bulkPacks: 4,
      bulkCost: 2000
    })
  });

  const AMMO_ORDER = Object.freeze(["x1", "x2", "x3", "x4", "x6", "sab"]);
  const DEFAULT_AMMO_ID = "x1";

  const MODULE_RARITIES = Object.freeze({
    common: Object.freeze({
      id: "common",
      name: "Common",
      color: "#9fb6c9",
      mult: 1.0,
      weight: 68,
      scrap: 140
    }),
    rare: Object.freeze({
      id: "rare",
      name: "Rare",
      color: "#4ea8ff",
      mult: 1.35,
      weight: 24,
      scrap: 360
    }),
    epic: Object.freeze({
      id: "epic",
      name: "Epic",
      color: "#c77dff",
      mult: 1.8,
      weight: 7,
      scrap: 900
    }),
    legendary: Object.freeze({
      id: "legendary",
      name: "Legendary",
      color: "#ffc247",
      mult: 2.4,
      weight: 1,
      scrap: 2400
    }),
    mythical: Object.freeze({
      id: "mythical",
      name: "Mythical",
      color: "#ff334d",
      glow: "#ff1f45",
      dark: "#7a0d20",
      mult: 3.2,
      weight: 0,
      scrap: 6000
    })
  });

  const MODULE_RARITY_ORDER = Object.freeze(["common", "rare", "epic", "legendary", "mythical"]);

  const MODULES = Object.freeze({
    rail: Object.freeze({
      id: "rail",
      name: "Rail Capacitor",
      stat: "laser",
      short: "Laser DMG",
      baseBonus: 0.12,
      color: "#48f0ff",
      description: "Amplifies pulse laser damage for every shot."
    }),
    plating: Object.freeze({
      id: "plating",
      name: "Ablative Plating",
      stat: "hull",
      short: "Max Hull",
      baseBonus: 0.16,
      color: "#8fa6bd",
      description: "Reinforces hull plating for higher maximum hull integrity."
    }),
    tractor: Object.freeze({
      id: "tractor",
      name: "Tractor Coil",
      stat: "tractor",
      short: "Magnet Range",
      baseBonus: 0.34,
      color: "#7ef7d4",
      description: "Widens pickup magnet radius and boosts pull speed."
    }),
    overclock: Object.freeze({
      id: "overclock",
      name: "Overclock",
      stat: "fireRate",
      short: "Fire Rate",
      baseBonus: 0.11,
      color: "#ffb454",
      description: "Overclocks laser capacitors for a faster fire cycle."
    })
  });

  const MODULE_ORDER = Object.freeze(["rail", "plating", "tractor", "overclock"]);

  function getModuleBonus(moduleId, rarityId) {
    const def = MODULES[moduleId];
    if (!def) return 0;
    const rarity = MODULE_RARITIES[rarityId] || MODULE_RARITIES.common;
    return Math.round(def.baseBonus * rarity.mult * 100) / 100;
  }

  function resolveLoadout(loadouts, shipId, inventory) {
    const out = [];
    const row = loadouts && Array.isArray(loadouts[shipId]) ? loadouts[shipId] : [];
    const inv = Array.isArray(inventory) ? inventory : [];
    for (const uid of row) {
      if (uid == null) continue;
      const item = inv.find((it) => it && it.uid === uid);
      if (item && MODULES[item.id] && MODULE_RARITIES[item.rarity]) out.push(item);
    }
    return out;
  }

  // ---------- Equipment / Arsenal Shop ----------
  // Aetherium is the premium currency, far rarer than credits. Top-tier gear costs AE.
  const AETHERIUM = Object.freeze({
    id: "aetherium",
    name: "Aetherium",
    code: "AE",
    color: "#c58cff",
    glow: "#8f5dff"
  });

  const EQUIPMENT_RARITIES = Object.freeze({
    common: Object.freeze({
      id: "common",
      name: "Common",
      color: "#9fb6c9",
      mult: 1.0
    }),
    rare: Object.freeze({
      id: "rare",
      name: "Rare",
      color: "#4ea8ff",
      mult: 1.15
    }),
    legendary: Object.freeze({
      id: "legendary",
      name: "Legendary",
      color: "#ffc247",
      mult: 1.6
    })
  });

  const EQUIPMENT_RARITY_ORDER = Object.freeze(["common", "rare", "legendary"]);

  const EQUIPMENT_SLOTS = Object.freeze({
    weapon: Object.freeze({
      id: "weapon",
      name: "WEAPON",
      label: "Laser Weapon",
      short: "WEAPON",
      color: "#48f0ff",
      description: "Adds flat laser damage and changes the pulse fire cycle."
    }),
    shield: Object.freeze({
      id: "shield",
      name: "SHIELD",
      label: "Shield Generator",
      short: "SHIELD",
      color: "#8b7bff",
      description: "Adds flat shield capacity and scales shield recharge."
    }),
    rocket: Object.freeze({
      id: "rocket",
      name: "ROCKET",
      label: "Rocket Launcher",
      short: "ROCKET",
      color: "#ffb454",
      description: "Sets the salvo size, per-rocket damage and launch cooldown."
    })
  });

  const EQUIPMENT_SLOT_ORDER = Object.freeze(["weapon", "shield", "rocket"]);

  const EQUIPMENT = Object.freeze({
    pulse_repeater: Object.freeze({
      id: "pulse_repeater",
      slot: "weapon",
      name: "Pulse Repeater",
      rarity: "common",
      tier: 1,
      currency: "credits",
      price: 900,
      scrap: 360,
      stats: Object.freeze({ damageBonus: 12, intervalMult: 0.85 }),
      color: "#48f0ff",
      description: "Rapid-fire emitter array. Lower damage per bolt, but a much faster pulse cycle."
    }),
    plasma_cutter: Object.freeze({
      id: "plasma_cutter",
      slot: "weapon",
      name: "Plasma Cutter",
      rarity: "rare",
      tier: 2,
      currency: "credits",
      price: 5800,
      scrap: 2300,
      stats: Object.freeze({ damageBonus: 24, intervalMult: 1.0 }),
      color: "#63e8ff",
      description: "Balanced plasma weapon with a strong flat laser damage bonus."
    }),
    rail_driver: Object.freeze({
      id: "rail_driver",
      slot: "weapon",
      name: "Rail Driver",
      rarity: "legendary",
      tier: 3,
      currency: "aetherium",
      price: 25,
      scrap: 12,
      stats: Object.freeze({ damageBonus: 40, intervalMult: 1.2 }),
      color: "#ffc247",
      description: "Aether-forged rail accelerator. Heavy, slower shots with the highest laser damage."
    }),
    deflector_array: Object.freeze({
      id: "deflector_array",
      slot: "shield",
      name: "Deflector Array",
      rarity: "common",
      tier: 1,
      currency: "credits",
      price: 850,
      scrap: 340,
      stats: Object.freeze({ flatShield: 35, regenMult: 1.0 }),
      color: "#9b8cff",
      description: "Compact deflector grid that adds a flat shield buffer."
    }),
    aegis_generator: Object.freeze({
      id: "aegis_generator",
      slot: "shield",
      name: "Aegis Generator",
      rarity: "rare",
      tier: 2,
      currency: "credits",
      price: 5500,
      scrap: 2200,
      stats: Object.freeze({ flatShield: 70, regenMult: 1.15 }),
      color: "#6fa8ff",
      description: "Reinforced shield generator with greater capacity and faster recharge."
    }),
    bastion_core: Object.freeze({
      id: "bastion_core",
      slot: "shield",
      name: "Bastion Core",
      rarity: "legendary",
      tier: 3,
      currency: "aetherium",
      price: 20,
      scrap: 10,
      stats: Object.freeze({ flatShield: 120, regenMult: 1.3 }),
      color: "#ffc247",
      description: "Capital-grade shield core. Massive shield capacity and boosted recharge."
    }),
    r1_lance: Object.freeze({
      id: "r1_lance",
      slot: "rocket",
      name: "R-1 Lance",
      rarity: "common",
      tier: 1,
      currency: "credits",
      price: 800,
      scrap: 320,
      stats: Object.freeze({ salvo: 1, damageMult: 1.3, cooldown: 4.2 }),
      color: "#ffb454",
      description: "Single-tube lance launcher. One heavy rocket per launch."
    }),
    r2_twin_pod: Object.freeze({
      id: "r2_twin_pod",
      slot: "rocket",
      name: "R-2 Twin Pod",
      rarity: "rare",
      tier: 2,
      currency: "credits",
      price: 6000,
      scrap: 2400,
      stats: Object.freeze({ salvo: 2, damageMult: 0.8, cooldown: 5.0 }),
      color: "#ff9b54",
      description: "Twin-pod launcher. Fires two homing rockets in one salvo."
    }),
    r3_trident: Object.freeze({
      id: "r3_trident",
      slot: "rocket",
      name: "R-3 Trident",
      rarity: "legendary",
      tier: 3,
      currency: "aetherium",
      price: 30,
      scrap: 15,
      stats: Object.freeze({ salvo: 3, damageMult: 0.58, cooldown: 5.8 }),
      color: "#ffc247",
      description: "Aether-forged triple rack. Fires three homing rockets at your locked target."
    })
  });

  const EQUIPMENT_ORDER = Object.freeze([
    "pulse_repeater",
    "plasma_cutter",
    "rail_driver",
    "deflector_array",
    "aegis_generator",
    "bastion_core",
    "r1_lance",
    "r2_twin_pod",
    "r3_trident"
  ]);

  function getEquipmentScrapValue(equipmentId) {
    const def = typeof equipmentId === "string" ? EQUIPMENT[equipmentId] : equipmentId;
    if (!def || !EQUIPMENT[def.id]) return null;
    return { currency: def.currency, amount: def.scrap };
  }

  function resolveEquipmentLoadout(loadouts, shipId, inventory) {
    const out = { weapon: null, shield: null, rocket: null };
    const row =
      loadouts && typeof loadouts[shipId] === "object" && loadouts[shipId] !== null
        ? loadouts[shipId]
        : null;
    if (!row) return out;
    const inv = Array.isArray(inventory) ? inventory : [];
    for (const slot of EQUIPMENT_SLOT_ORDER) {
      const uid = Number(row[slot]);
      if (!Number.isFinite(uid) || uid < 1) continue;
      const item = inv.find((it) => it && it.uid === uid);
      const def = item && EQUIPMENT[item.id];
      if (item && def && def.slot === slot) out[slot] = item;
    }
    return out;
  }

  function resolveEquippedEquipmentDefs(equipped) {
    const out = { weapon: null, shield: null, rocket: null };
    if (!equipped || typeof equipped !== "object") return out;
    if (Array.isArray(equipped)) {
      for (const item of equipped) {
        const def = item && EQUIPMENT[item.id];
        if (def && def.slot && !out[def.slot]) out[def.slot] = def;
      }
      return out;
    }
    for (const slot of EQUIPMENT_SLOT_ORDER) {
      const entry = equipped[slot];
      const id = entry && typeof entry === "object" ? entry.id : typeof entry === "string" ? entry : null;
      const def = id ? EQUIPMENT[id] : null;
      if (def && def.slot === slot) out[slot] = def;
    }
    return out;
  }

  const NPC_TYPES = Object.freeze({
    skimmer: Object.freeze({
      id: "skimmer",
      name: "Skimmer",
      hull: 75,
      shield: 24,
      speed: 122,
      damage: 5,
      aggression: 300,
      attackRange: 205,
      fireRate: 1.75,
      credits: 55,
      xp: 45,
      color: "#4be382",
      coreColor: "#1d5d38",
      radius: 17,
      minBand: 480,
      maxBand: 1450
    }),
    corsair: Object.freeze({
      id: "corsair",
      name: "Corsair",
      hull: 165,
      shield: 85,
      speed: 96,
      damage: 11,
      aggression: 380,
      attackRange: 250,
      fireRate: 1.95,
      credits: 145,
      xp: 120,
      color: "#ff5c77",
      coreColor: "#632033",
      radius: 21,
      minBand: 760,
      maxBand: 1950
    }),
    sentinel: Object.freeze({
      id: "sentinel",
      name: "Sentinel",
      hull: 300,
      shield: 240,
      speed: 74,
      damage: 18,
      aggression: 430,
      attackRange: 275,
      fireRate: 2.25,
      credits: 320,
      xp: 265,
      color: "#b08dff",
      coreColor: "#3a256e",
      radius: 25,
      minBand: 960,
      maxBand: 2200
    }),
    viperion: Object.freeze({
      id: "viperion",
      name: "Viperion",
      hull: 340,
      shield: 260,
      speed: 132,
      damage: 22,
      aggression: 450,
      attackRange: 280,
      fireRate: 1.65,
      credits: 440,
      xp: 360,
      color: "#2bf5d2",
      coreColor: "#124c48",
      radius: 23,
      minBand: 650,
      maxBand: 2150
    }),
    overlord: Object.freeze({
      id: "overlord",
      name: "Overlord",
      hull: 680,
      shield: 480,
      speed: 58,
      damage: 28,
      aggression: 480,
      attackRange: 295,
      fireRate: 2.45,
      credits: 760,
      xp: 620,
      color: "#ff9b45",
      coreColor: "#5e2d14",
      radius: 33,
      minBand: 1200,
      maxBand: 2280
    }),
    archon: Object.freeze({
      id: "archon",
      name: "Archon",
      hull: 1550,
      shield: 1150,
      speed: 52,
      damage: 42,
      aggression: 530,
      attackRange: 310,
      fireRate: 2.15,
      credits: 2100,
      xp: 1550,
      aetherium: 2,
      color: "#ff5266",
      coreColor: "#4f1022",
      radius: 40,
      minBand: 1100,
      maxBand: 2200
    }),
    lancer: Object.freeze({
      id: "lancer",
      name: "Lancer",
      hull: 420,
      shield: 320,
      speed: 62,
      damage: 36,
      aggression: 480,
      attackRange: 315,
      fireRate: 3.0,
      credits: 560,
      xp: 430,
      color: "#ffd166",
      coreColor: "#6b4a12",
      radius: 27,
      minBand: 900,
      maxBand: 2150
    }),
    pyre: Object.freeze({
      id: "pyre",
      name: "Pyre",
      hull: 980,
      shield: 720,
      speed: 64,
      damage: 44,
      aggression: 520,
      attackRange: 330,
      fireRate: 2.9,
      credits: 1100,
      xp: 850,
      aetherium: 1,
      color: "#ff8a3d",
      coreColor: "#6e220c",
      radius: 30,
      minBand: 900,
      maxBand: 2150
    }),
    warden: Object.freeze({
      id: "warden",
      name: "Shard Warden",
      hull: 5200,
      shield: 3600,
      speed: 50,
      damage: 24,
      aggression: 950,
      attackRange: 310,
      fireRate: 2.4,
      credits: 4200,
      xp: 3200,
      aetherium: 5,
      color: "#7ef7d4",
      coreColor: "#0d4a44",
      radius: 46,
      minBand: 1180,
      maxBand: 2080,
      boss: true
    }),
    sovereign: Object.freeze({
      id: "sovereign",
      name: "Forge Sovereign",
      hull: 6400,
      shield: 4200,
      speed: 46,
      damage: 28,
      aggression: 980,
      attackRange: 340,
      fireRate: 2.2,
      credits: 5200,
      xp: 3800,
      aetherium: 8,
      color: "#ffb347",
      coreColor: "#ff6a1f",
      radius: 50,
      minBand: 1180,
      maxBand: 2080,
      boss: true
    }),
    wraith: Object.freeze({
      id: "wraith",
      name: "Wraith",
      hull: 380,
      shield: 300,
      speed: 168,
      damage: 26,
      aggression: 470,
      attackRange: 265,
      fireRate: 1.5,
      credits: 620,
      xp: 520,
      color: "#c58cff",
      coreColor: "#3d2370",
      radius: 22,
      minBand: 640,
      maxBand: 2150
    }),
    aegis: Object.freeze({
      id: "aegis",
      name: "Aegis",
      hull: 620,
      shield: 780,
      speed: 54,
      damage: 16,
      aggression: 500,
      attackRange: 290,
      fireRate: 2.6,
      credits: 900,
      xp: 720,
      aetherium: 1,
      color: "#6fd6ff",
      coreColor: "#1d4e6b",
      radius: 31,
      minBand: 1000,
      maxBand: 2100
    }),
    reaper: Object.freeze({
      id: "reaper",
      name: "Void Reaper",
      hull: 7800,
      shield: 5200,
      speed: 44,
      damage: 32,
      aggression: 1000,
      attackRange: 355,
      fireRate: 2.0,
      credits: 6800,
      xp: 4600,
      aetherium: 10,
      color: "#c58cff",
      coreColor: "#5b2bd6",
      radius: 54,
      minBand: 1180,
      maxBand: 2080,
      boss: true
    })
  });

  const NPC_ORDER = Object.freeze(["skimmer", "corsair", "sentinel", "viperion", "overlord", "archon", "lancer", "pyre", "wraith", "aegis", "warden", "sovereign", "reaper"]);

  const ORE_TYPES = Object.freeze({
    gold: Object.freeze({
      id: "gold",
      color: "#ffcb47",
      glow: "#ffb829",
      credits: 35,
      xp: 20,
      shieldRestore: 0,
      label: "GOLD ORE"
    }),
    cyan: Object.freeze({
      id: "cyan",
      color: "#4be8ff",
      glow: "#1cc8ff",
      credits: 15,
      xp: 12,
      shieldRestore: 0.18,
      label: "ENERGY CRYSTAL"
    }),
    nova: Object.freeze({
      id: "nova",
      color: "#c494ff",
      glow: "#9e5eff",
      credits: 95,
      xp: 50,
      shieldRestore: 0.08,
      label: "NOVA SHARD"
    }),
    solarite: Object.freeze({
      id: "solarite",
      color: "#ff8c42",
      glow: "#ff5b2e",
      credits: 160,
      xp: 80,
      shieldRestore: 0.12,
      label: "SOLARITE"
    })
  });

  const RANKS = Object.freeze([
    "Cadet",
    "Pilot",
    "Scout",
    "Striker",
    "Ace",
    "Vanguard",
    "Commander",
    "Warlord",
    "Star Marshal",
    "Apex Legend"
  ]);

  const MISSION_TRACKS = Object.freeze({
    combat: Object.freeze({
      id: "combat",
      name: "COMBAT",
      title: "Strike Operations",
      tagline: "Break hostile patrols across the sector network and topple the Rift's apex warships.",
      accent: "#ff8a5c",
      missions: Object.freeze([
        Object.freeze({
          id: "combat-1",
          title: "First Blood",
          brief: "Scout patrols are probing the A-1 trade lanes. Push them back and prove your Viper is combat-ready.",
          objective: Object.freeze({ type: "kill", enemy: "skimmer", count: 5 }),
          rewards: Object.freeze({ credits: 350, xp: 140, ammo: Object.freeze({ id: "x2", qty: 40 }) })
        }),
        Object.freeze({
          id: "combat-2",
          title: "Corsair Hunt",
          brief: "Corsair raiders are stripping cargo convoys in the inner sectors. Hunt down four of them.",
          objective: Object.freeze({ type: "kill", enemy: "corsair", count: 4 }),
          rewards: Object.freeze({ credits: 650, xp: 260, ammo: Object.freeze({ id: "x2", qty: 70 }) })
        }),
        Object.freeze({
          id: "combat-3",
          title: "Sentinel Break",
          brief: "Armoured Sentinels anchor the enemy battle line. Crack their shields and break three of them.",
          objective: Object.freeze({ type: "kill", enemy: "sentinel", count: 3 }),
          rewards: Object.freeze({ credits: 1000, xp: 460, ammo: Object.freeze({ id: "x3", qty: 50 }) })
        }),
        Object.freeze({
          id: "combat-4",
          title: "Warlord's Due",
          brief: "Overlord battlecruisers project hostile power across the corridor. Take out two of them.",
          objective: Object.freeze({ type: "kill", enemy: "overlord", count: 2 }),
          rewards: Object.freeze({ credits: 1700, xp: 800, ammo: Object.freeze({ id: "x3", qty: 90 }) })
        }),
        Object.freeze({
          id: "combat-5",
          title: "Apex Predator",
          brief: "An Archon has entered Sector A-3. Break the flagship and the Rift will remember your name.",
          objective: Object.freeze({ type: "kill", enemy: "archon", count: 1 }),
          rewards: Object.freeze({ credits: 3200, xp: 1500, aetherium: 4, ammo: Object.freeze({ id: "sab", qty: 120 }) })
        })
      ])
    }),
    salvage: Object.freeze({
      id: "salvage",
      name: "SALVAGE",
      title: "Ore Syndicate",
      tagline: "Harvest rare minerals, recover drifting cargo, and fuel the frontier war effort.",
      accent: "#ffcf56",
      missions: Object.freeze([
        Object.freeze({
          id: "salvage-1",
          title: "Prospector's Start",
          brief: "Gold Ore is the backbone of the frontier economy. Scoop up a starter haul from the belt.",
          objective: Object.freeze({ type: "ore", ore: "gold", count: 8 }),
          rewards: Object.freeze({ credits: 300, xp: 110, ammo: Object.freeze({ id: "x2", qty: 40 }) })
        }),
        Object.freeze({
          id: "salvage-2",
          title: "Charge the Grid",
          brief: "Energy Crystals top up your shields on pickup. Harvest a batch for the fleet reserve.",
          objective: Object.freeze({ type: "ore", ore: "cyan", count: 6 }),
          rewards: Object.freeze({ credits: 500, xp: 220, ammo: Object.freeze({ id: "x2", qty: 60 }) })
        }),
        Object.freeze({
          id: "salvage-3",
          title: "Nova Seeker",
          brief: "Nova Shards are scattered through the outer belts. Bring back four of them.",
          objective: Object.freeze({ type: "ore", ore: "nova", count: 4 }),
          rewards: Object.freeze({ credits: 850, xp: 400, ammo: Object.freeze({ id: "x3", qty: 45 }) })
        }),
        Object.freeze({
          id: "salvage-4",
          title: "Cargo Sweep",
          brief: "Hostiles jettison supply crates before their hulls vent. Recover eight crates before the timers run out.",
          objective: Object.freeze({ type: "cargo", count: 8 }),
          rewards: Object.freeze({ credits: 1200, xp: 560, ammo: Object.freeze({ id: "sab", qty: 80 }) })
        }),
        Object.freeze({
          id: "salvage-5",
          title: "Solarite Rush",
          brief: "Solarite burns hot enough to power capital ships. Claim five nodes from the outer sectors.",
          objective: Object.freeze({ type: "ore", ore: "solarite", count: 5 }),
          rewards: Object.freeze({ credits: 2800, xp: 1200, aetherium: 3, ammo: Object.freeze({ id: "x3", qty: 100 }) })
        })
      ])
    }),
    expedition: Object.freeze({
      id: "expedition",
      name: "EXPEDITION",
      title: "Frontier Charter",
      tagline: "Chart the jump-gate corridor, fight in distant sectors, and master the Apex Rift.",
      accent: "#b28cff",
      missions: Object.freeze([
        Object.freeze({
          id: "expedition-1",
          title: "Into the Corridor",
          brief: "The A-2 Jump Gate sits on the far edge of A-1. Plot a course, fly through, and open the corridor.",
          objective: Object.freeze({ type: "jump", to: "A-2", count: 1 }),
          rewards: Object.freeze({ credits: 450, xp: 190, ammo: Object.freeze({ id: "x2", qty: 60 }) })
        }),
        Object.freeze({
          id: "expedition-2",
          title: "Nebula Sweep",
          brief: "Hostile patrols have dug into the A-2 Nebula Corridor. Destroy five ships in that sector.",
          objective: Object.freeze({ type: "kill", sector: "A-2", count: 5 }),
          rewards: Object.freeze({ credits: 900, xp: 400, ammo: Object.freeze({ id: "x3", qty: 50 }) })
        }),
        Object.freeze({
          id: "expedition-3",
          title: "Rift Breaker",
          brief: "The red gate in A-2 leads to the Apex Rift. Jump through and stake your claim on A-3.",
          objective: Object.freeze({ type: "jump", to: "A-3", count: 1 }),
          rewards: Object.freeze({ credits: 1300, xp: 560, ammo: Object.freeze({ id: "sab", qty: 70 }) })
        }),
        Object.freeze({
          id: "expedition-4",
          title: "Rift Guardians",
          brief: "Viperion interceptors rule the A-3 kill zones. Shoot down three of them in the Rift.",
          objective: Object.freeze({ type: "kill", enemy: "viperion", sector: "A-3", count: 3 }),
          rewards: Object.freeze({ credits: 1900, xp: 900, ammo: Object.freeze({ id: "x3", qty: 90 }) })
        }),
        Object.freeze({
          id: "expedition-5",
          title: "Sovereign of the Rift",
          brief: "Only an Archon can hold the Apex Rift. Destroy one in A-3 to complete the charter.",
          objective: Object.freeze({ type: "kill", enemy: "archon", sector: "A-3", count: 1 }),
          rewards: Object.freeze({ credits: 4000, xp: 1800, aetherium: 4, ammo: Object.freeze({ id: "sab", qty: 130 }) })
        })
      ])
    }),
    shard: Object.freeze({
      id: "shard",
      name: "SHARD BELT",
      title: "Warden Protocol",
      tagline: "Hunt the crystal legions of A-4, shatter the Shard Warden, and break the Belt's ancient vault.",
      accent: "#7ef7d4",
      missions: Object.freeze([
        Object.freeze({
          id: "shard-1",
          title: "Edge of the Belt",
          brief: "The jade gate in A-3 opens into the Shard Belt. Cross the threshold and enter sector A-4.",
          objective: Object.freeze({ type: "jump", to: "A-4", count: 1 }),
          rewards: Object.freeze({ credits: 2200, xp: 1000, ammo: Object.freeze({ id: "sab", qty: 80 }) })
        }),
        Object.freeze({
          id: "shard-2",
          title: "Railgun Vanguard",
          brief: "Lancer frigates guard the crystal lanes of A-4. Break four of them inside the Shard Belt.",
          objective: Object.freeze({ type: "kill", enemy: "lancer", sector: "A-4", count: 4 }),
          rewards: Object.freeze({ credits: 2800, xp: 1300, ammo: Object.freeze({ id: "x3", qty: 100 }) })
        }),
        Object.freeze({
          id: "shard-3",
          title: "Crystal Shell",
          brief: "The Shard Warden anchors the Belt. Crack its crystal shell, expose the core, and bring it down in A-4.",
          objective: Object.freeze({ type: "kill", enemy: "warden", sector: "A-4", count: 1 }),
          rewards: Object.freeze({ credits: 4000, xp: 1800, ammo: Object.freeze({ id: "sab", qty: 130 }) })
        }),
        Object.freeze({
          id: "shard-4",
          title: "Solarite Tithe",
          brief: "The Belt's shattered crust bleeds Solarite. Harvest eight nodes to fuel the strike fleet.",
          objective: Object.freeze({ type: "ore", ore: "solarite", count: 8 }),
          rewards: Object.freeze({ credits: 3400, xp: 1500, ammo: Object.freeze({ id: "x3", qty: 120 }) })
        }),
        Object.freeze({
          id: "shard-5",
          title: "Warden's End",
          brief: "The Warden reforms as long as its core shard survives. Shatter it twice in A-4 to seal the Belt.",
          objective: Object.freeze({ type: "kill", enemy: "warden", sector: "A-4", count: 2 }),
          rewards: Object.freeze({ credits: 6500, xp: 3000, aetherium: 8, ammo: Object.freeze({ id: "sab", qty: 200 }) })
        })
      ])
    }),
    cinder: Object.freeze({
      id: "cinder",
      name: "CINDER",
      title: "Forge Frontier",
      tagline: "Cross into A-5 Cinder Reach, break its Pyre batteries, and claim the Solarite furnaces.",
      accent: "#ff9b54",
      missions: Object.freeze([
        Object.freeze({
          id: "cinder-1",
          title: "Into the Furnace",
          brief: "The amber gate in A-4 burns toward Cinder Reach. Jump through and enter sector A-5.",
          objective: Object.freeze({ type: "jump", to: "A-5", count: 1 }),
          rewards: Object.freeze({ credits: 3200, xp: 1400, ammo: Object.freeze({ id: "sab", qty: 100 }) })
        }),
        Object.freeze({
          id: "cinder-2",
          title: "Cinder Patrol",
          brief: "Hostile battle groups hold the forge lanes of A-5. Destroy five ships inside Cinder Reach.",
          objective: Object.freeze({ type: "kill", sector: "A-5", count: 5 }),
          rewards: Object.freeze({ credits: 3800, xp: 1700, ammo: Object.freeze({ id: "x3", qty: 120 }) })
        }),
        Object.freeze({
          id: "cinder-3",
          title: "Pyre Hunt",
          brief: "Solar-forged Pyre artillery ships are burning the forge lanes of A-5. Break four of them inside Cinder Reach.",
          objective: Object.freeze({ type: "kill", enemy: "pyre", sector: "A-5", count: 4 }),
          rewards: Object.freeze({ credits: 4600, xp: 2100, ammo: Object.freeze({ id: "sab", qty: 140 }) })
        }),
        Object.freeze({
          id: "cinder-4",
          title: "Solarite Furnace",
          brief: "The Reach's crust is molten Solarite. Harvest ten nodes in A-5 to feed the fleet reactors.",
          objective: Object.freeze({ type: "ore", ore: "solarite", sector: "A-5", count: 10 }),
          rewards: Object.freeze({ credits: 5200, xp: 2400, ammo: Object.freeze({ id: "x3", qty: 150 }) })
        }),
        Object.freeze({
          id: "cinder-5",
          title: "Forge Sovereign",
          brief: "The Forge Sovereign has anchored itself in the heart of Cinder Reach. Break its furnace core and bring it down in A-5 to cool the furnaces.",
          objective: Object.freeze({ type: "kill", enemy: "sovereign", sector: "A-5", count: 1 }),
          rewards: Object.freeze({ credits: 8000, xp: 3600, aetherium: 10, ammo: Object.freeze({ id: "sab", qty: 220 }) })
        })
      ])
    }),
    void: Object.freeze({
      id: "void",
      name: "VOID",
      title: "Void Graveyard",
      tagline: "Pass the violet gate into A-6 Void Graveyard, break the Aegis shield wall, and shatter the Void Reaper.",
      accent: "#b48cff",
      missions: Object.freeze([
        Object.freeze({
          id: "void-1",
          title: "Beyond the Veil",
          brief: "The violet gate in A-5 hums with collapsed gravity. Jump through and enter sector A-6.",
          objective: Object.freeze({ type: "jump", to: "A-6", count: 1 }),
          rewards: Object.freeze({ credits: 4200, xp: 1900, ammo: Object.freeze({ id: "sab", qty: 110 }) })
        }),
        Object.freeze({
          id: "void-2",
          title: "Wraith Patrol",
          brief: "Wraith raiders phase in and out of the graveyard lanes. Burn down four of them in A-6.",
          objective: Object.freeze({ type: "kill", enemy: "wraith", sector: "A-6", count: 4 }),
          rewards: Object.freeze({ credits: 4800, xp: 2200, ammo: Object.freeze({ id: "x3", qty: 130 }) })
        }),
        Object.freeze({
          id: "void-3",
          title: "Break the Aegis",
          brief: "Aegis shield projectors keep the graveyard fleet alive. Destroy two of them inside A-6.",
          objective: Object.freeze({ type: "kill", enemy: "aegis", sector: "A-6", count: 2 }),
          rewards: Object.freeze({ credits: 5400, xp: 2400, ammo: Object.freeze({ id: "x4", qty: 40 }) })
        }),
        Object.freeze({
          id: "void-4",
          title: "Grave Harvest",
          brief: "The collapsed stars of the Void Graveyard bleed Solarite. Harvest twelve nodes in A-6.",
          objective: Object.freeze({ type: "ore", ore: "solarite", sector: "A-6", count: 12 }),
          rewards: Object.freeze({ credits: 6000, xp: 2800, ammo: Object.freeze({ id: "sab", qty: 160 }) })
        }),
        Object.freeze({
          id: "void-5",
          title: "Void Reaper",
          brief: "The Void Reaper guards the heart of the graveyard. Break its rift core and bring it down in A-6.",
          objective: Object.freeze({ type: "kill", enemy: "reaper", sector: "A-6", count: 1 }),
          rewards: Object.freeze({ credits: 9500, xp: 4200, aetherium: 12, ammo: Object.freeze({ id: "x4", qty: 70 }) })
        })
      ])
    })
  });

  const MISSION_TRACK_ORDER = Object.freeze(["combat", "salvage", "expedition", "shard", "cinder", "void"]);

  const ORE_ORDER = Object.freeze(["gold", "cyan", "nova", "solarite"]);

  const ACHIEVEMENT_CATEGORIES = Object.freeze({
    combat: Object.freeze({ id: "combat", name: "COMBAT", accent: "#ff8a5c" }),
    salvage: Object.freeze({ id: "salvage", name: "SALVAGE", accent: "#ffcf56" }),
    exploration: Object.freeze({ id: "exploration", name: "EXPLORATION", accent: "#b28cff" }),
    fleet: Object.freeze({ id: "fleet", name: "FLEET", accent: "#38e2ff" }),
    contracts: Object.freeze({ id: "contracts", name: "CONTRACTS", accent: "#4be382" })
  });

  const ACHIEVEMENT_CATEGORY_ORDER = Object.freeze([
    "combat",
    "salvage",
    "exploration",
    "fleet",
    "contracts"
  ]);

  const ACHIEVEMENT_DEFS = [
    // Combat
    {
      id: "first_blood",
      category: "combat",
      name: "First Blood",
      emblem: "✦",
      description: "Destroy your first hostile ship.",
      metric: "kills",
      goal: 1,
      reward: { credits: 150, xp: 60 }
    },
    {
      id: "hunter",
      category: "combat",
      name: "Hunter's Mark",
      emblem: "✧",
      description: "Destroy 25 hostile ships.",
      metric: "kills",
      goal: 25,
      reward: { credits: 450, xp: 180 }
    },
    {
      id: "shipbreaker",
      category: "combat",
      name: "Shipbreaker",
      emblem: "▲",
      description: "Destroy 250 hostile ships.",
      metric: "kills",
      goal: 250,
      reward: { credits: 1400, xp: 550, ammo: { id: "x3", qty: 50 }, title: "SHIPBREAKER" }
    },
    {
      id: "rift_legend",
      category: "combat",
      name: "Rift Legend",
      emblem: "★",
      description: "Destroy 1,000 hostile ships.",
      metric: "kills",
      goal: 1000,
      reward: { credits: 3200, xp: 1300, title: "RIFT LEGEND" }
    },
    {
      id: "overlord_hunter",
      category: "combat",
      name: "Warlord's End",
      emblem: "◆",
      description: "Destroy 3 Overlord battlecruisers.",
      metric: "overlordKills",
      goal: 3,
      reward: { credits: 650, xp: 280 }
    },
    {
      id: "archon_slayer",
      category: "combat",
      name: "Archon Slayer",
      emblem: "✹",
      description: "Destroy 3 Archon flagships.",
      metric: "archonKills",
      goal: 3,
      reward: { credits: 800, xp: 350, ammo: { id: "sab", qty: 60 }, title: "ARCHON SLAYER" }
    },
    {
      id: "torpedo_ace",
      category: "combat",
      name: "Torpedo Ace",
      emblem: "➤",
      description: "Fire 25 plasma rockets.",
      metric: "rocketsFired",
      goal: 25,
      reward: { credits: 400, xp: 160 }
    },
    {
      id: "lancer_hunter",
      category: "combat",
      name: "Lancer Hunter",
      emblem: "✦",
      description: "Destroy 10 Lancer railgun frigates.",
      metric: "lancerKills",
      goal: 10,
      reward: { credits: 850, xp: 350, ammo: { id: "x3", qty: 40 } }
    },
    {
      id: "warden_slayer",
      category: "combat",
      name: "Warden Slayer",
      emblem: "❖",
      description: "Shatter the Shard Warden three times in the A-4 Shard Belt.",
      metric: "wardenKills",
      goal: 3,
      reward: { credits: 2200, xp: 950, ammo: { id: "sab", qty: 90 }, title: "WARDEN SLAYER" }
    },
    {
      id: "sovereign_slayer",
      category: "combat",
      name: "Sovereign Slayer",
      emblem: "☀",
      description: "Destroy the Forge Sovereign three times in the A-5 Cinder Reach.",
      metric: "sovereignKills",
      goal: 3,
      reward: { credits: 4200, xp: 1800, aetherium: 3, ammo: { id: "sab", qty: 120 }, title: "SUNBREAKER" }
    },
    {
      id: "forge_breaker",
      category: "combat",
      name: "Forge Breaker",
      emblem: "✹",
      description: "Destroy 100 Lancer railgun frigates.",
      metric: "lancerKills",
      goal: 100,
      reward: { credits: 5200, xp: 2400, ammo: { id: "sab", qty: 160 }, title: "FORGE BREAKER" }
    },
    {
      id: "pyre_hunter",
      category: "combat",
      name: "Pyre Hunter",
      emblem: "☄",
      description: "Destroy 50 Pyre solar artillery ships in the Cinder Reach.",
      metric: "pyreKills",
      goal: 50,
      reward: { credits: 3400, xp: 1500, ammo: { id: "sab", qty: 130 }, title: "PYRE HUNTER" }
    },
    {
      id: "wraith_hunter",
      category: "combat",
      name: "Wraith Hunter",
      emblem: "☾",
      description: "Destroy 50 Wraith phase raiders in the Void Graveyard.",
      metric: "wraithKills",
      goal: 50,
      reward: { credits: 4200, xp: 1900, ammo: { id: "sab", qty: 130 }, title: "WRAITH HUNTER" }
    },
    {
      id: "aegis_breaker",
      category: "combat",
      name: "Aegis Breaker",
      emblem: "⬡",
      description: "Destroy 25 Aegis shield projectors in the Void Graveyard.",
      metric: "aegisKills",
      goal: 25,
      reward: { credits: 3800, xp: 1700, ammo: { id: "x4", qty: 40 }, title: "AEGIS BREAKER" }
    },
    {
      id: "reaper_slayer",
      category: "combat",
      name: "Reaper Slayer",
      emblem: "☠",
      description: "Destroy the Void Reaper three times in the A-6 Void Graveyard.",
      metric: "reaperKills",
      goal: 3,
      reward: { credits: 6000, xp: 2500, aetherium: 5, ammo: { id: "sab", qty: 160 }, title: "VOID REAPER" }
    },
    {
      id: "rift_contender",
      category: "combat",
      name: "Rift Contender",
      emblem: "◈",
      description: "Clear Wave 3 in Rift Trials.",
      metric: "riftBestWave",
      goal: 3,
      reward: { credits: 600, xp: 260 }
    },
    {
      id: "rift_breaker",
      category: "combat",
      name: "Rift Breaker",
      emblem: "❖",
      description: "Clear Wave 10 and defeat the Forge Sovereign in Rift Trials.",
      metric: "riftBestWave",
      goal: 10,
      reward: { credits: 1400, xp: 600, ammo: { id: "x3", qty: 60 }, title: "RIFT BREAKER" }
    },
    {
      id: "rift_ascendant",
      category: "combat",
      name: "Rift Ascendant",
      emblem: "★",
      description: "Clear Wave 15 and defeat the Shard Warden in Rift Trials.",
      metric: "riftBestWave",
      goal: 15,
      reward: { credits: 3200, xp: 1300, ammo: { id: "sab", qty: 90 }, title: "RIFT ASCENDANT" }
    },
    {
      id: "rift_sovereign",
      category: "combat",
      name: "Rift Sovereign",
      emblem: "✹",
      description: "Set a Rift Trials high score of 50,000 or more.",
      metric: "riftBestScore",
      goal: 50000,
      reward: { credits: 2600, xp: 1000, title: "RIFT SOVEREIGN" }
    },

    // Salvage
    {
      id: "ore_rookie",
      category: "salvage",
      name: "Ore Rookie",
      emblem: "◈",
      description: "Collect 10 ore pickups.",
      metric: "ore",
      goal: 10,
      reward: { credits: 150, xp: 60 }
    },
    {
      id: "ore_magnate",
      category: "salvage",
      name: "Ore Magnate",
      emblem: "✦",
      description: "Collect 100 ore pickups.",
      metric: "ore",
      goal: 100,
      reward: { credits: 950, xp: 400, ammo: { id: "x2", qty: 80 } }
    },
    {
      id: "ore_tycoon",
      category: "salvage",
      name: "Asteroid Tycoon",
      emblem: "★",
      description: "Collect 1,500 ore pickups.",
      metric: "ore",
      goal: 1500,
      reward: { credits: 2800, xp: 1200, title: "ASTEROID TYCOON" }
    },
    {
      id: "solarite_baron",
      category: "salvage",
      name: "Solarite Baron",
      emblem: "✹",
      description: "Collect 25 Solarite.",
      metric: "solarite",
      goal: 25,
      reward: { credits: 900, xp: 400, ammo: { id: "x3", qty: 60 } }
    },
    {
      id: "crate_runner",
      category: "salvage",
      name: "Crate Runner",
      emblem: "⬢",
      description: "Recover 10 cargo crates.",
      metric: "cargo",
      goal: 10,
      reward: { credits: 350, xp: 150 }
    },
    {
      id: "salvage_king",
      category: "salvage",
      name: "Salvage King",
      emblem: "◆",
      description: "Recover 150 cargo crates.",
      metric: "cargo",
      goal: 150,
      reward: { credits: 1400, xp: 600, ammo: { id: "sab", qty: 70 }, title: "SALVAGE KING" }
    },

    // Exploration
    {
      id: "gate_runner",
      category: "exploration",
      name: "Gate Runner",
      emblem: "➤",
      description: "Jump through a sector gate for the first time.",
      metric: "jumps",
      goal: 1,
      reward: { credits: 150, xp: 60 }
    },
    {
      id: "rift_walker",
      category: "exploration",
      name: "Rift Walker",
      emblem: "✦",
      description: "Enter the Apex Rift in sector A-3.",
      metric: "a3Visited",
      goal: 1,
      reward: { credits: 450, xp: 200 }
    },
    {
      id: "pathfinder",
      category: "exploration",
      name: "Pathfinder",
      emblem: "◎",
      description: "Visit three sectors of the network.",
      metric: "sectorsVisited",
      goal: 3,
      reward: { credits: 550, xp: 250 }
    },
    {
      id: "shard_breaker",
      category: "exploration",
      name: "Shard Breaker",
      emblem: "★",
      description: "Enter the Shard Belt in sector A-4.",
      metric: "a4Visited",
      goal: 1,
      reward: { credits: 900, xp: 400 }
    },
    {
      id: "cinder_walker",
      category: "exploration",
      name: "Cinder Walker",
      emblem: "★",
      description: "Mine 100 Solarite from the outer belts.",
      metric: "solarite",
      goal: 100,
      reward: { credits: 1400, xp: 600, title: "CINDER ACE" }
    },
    {
      id: "void_walker",
      category: "exploration",
      name: "Void Walker",
      emblem: "☾",
      description: "Enter the Void Graveyard in sector A-6.",
      metric: "a6Visited",
      goal: 1,
      reward: { credits: 2200, xp: 950, title: "VOID WALKER" }
    },
    {
      id: "void_voyager",
      category: "exploration",
      name: "Void Voyager",
      emblem: "★",
      description: "Make 100 gate jumps.",
      metric: "jumps",
      goal: 100,
      reward: { credits: 1100, xp: 480, title: "VOID VOYAGER" }
    },

    // Fleet
    {
      id: "cruiser_command",
      category: "fleet",
      name: "Cruiser Command",
      emblem: "◆",
      description: "Add a Vanguard cruiser to your fleet.",
      metric: "ownsVanguard",
      goal: 1,
      reward: { credits: 300, xp: 120 }
    },
    {
      id: "titan_fleet",
      category: "fleet",
      name: "Titan Commander",
      emblem: "▲",
      description: "Add a Titan dreadnought to your fleet.",
      metric: "ownsTitan",
      goal: 1,
      reward: { credits: 800, xp: 350, title: "TITAN COMMANDER" }
    },
    {
      id: "full_arsenal",
      category: "fleet",
      name: "Full Arsenal",
      emblem: "★",
      description: "Own all four ships in the fleet lineup.",
      metric: "ownsAllShips",
      goal: 1,
      reward: { credits: 1500, xp: 650, ammo: { id: "sab", qty: 80 } }
    },
    {
      id: "field_refit",
      category: "fleet",
      name: "Field Refit",
      emblem: "⬢",
      description: "Install 4 total ship system upgrades.",
      metric: "upgradesTotal",
      goal: 4,
      reward: { credits: 400, xp: 160 }
    },
    {
      id: "peak_performance",
      category: "fleet",
      name: "Peak Performance",
      emblem: "✦",
      description: "Max any single ship system to LVL 5.",
      metric: "maxUpgradeLevel",
      goal: 5,
      reward: { credits: 1000, xp: 450, ammo: { id: "x3", qty: 60 } }
    },
    {
      id: "ultimate_refit",
      category: "fleet",
      name: "Fleet Architect",
      emblem: "★",
      description: "Max every ship system to its maximum level.",
      metric: "allMaxed",
      goal: 1,
      reward: { credits: 5000, xp: 2000, title: "FLEET ARCHITECT" }
    },
    {
      id: "rising_star",
      category: "fleet",
      name: "Rising Star",
      emblem: "✧",
      description: "Reach pilot level 10.",
      metric: "level",
      goal: 10,
      reward: { credits: 900, xp: 300 }
    },
    {
      id: "sector_legend",
      category: "fleet",
      name: "Sector Legend",
      emblem: "★",
      description: "Reach pilot level 30.",
      metric: "level",
      goal: 30,
      reward: { credits: 2400, xp: 800, title: "SECTOR LEGEND" }
    },

    // Contracts
    {
      id: "contractor",
      category: "contracts",
      name: "Contractor",
      emblem: "◈",
      description: "Claim your first contract reward.",
      metric: "missionsClaimed",
      goal: 1,
      reward: { credits: 200, xp: 80 }
    },
    {
      id: "reliable_operative",
      category: "contracts",
      name: "Reliable Operative",
      emblem: "✧",
      description: "Claim 5 contract rewards.",
      metric: "missionsClaimed",
      goal: 5,
      reward: { credits: 650, xp: 280 }
    },
    {
      id: "contract_master",
      category: "contracts",
      name: "Contract Master",
      emblem: "★",
      description: "Claim all 30 contract rewards.",
      metric: "missionsClaimed",
      goal: 30,
      reward: { credits: 3500, xp: 1500, title: "CONTRACT MASTER" }
    }
  ];

  const ACHIEVEMENTS = {};
  for (const def of ACHIEVEMENT_DEFS) {
    const cat = ACHIEVEMENT_CATEGORIES[def.category];
    const reward = Object.assign({}, def.reward);
    if (reward.ammo) reward.ammo = Object.freeze(reward.ammo);
    ACHIEVEMENTS[def.id] = Object.freeze({
      id: def.id,
      category: def.category,
      categoryName: cat.name,
      accent: cat.accent,
      name: def.name,
      emblem: def.emblem,
      description: def.description,
      metric: def.metric,
      goal: def.goal,
      reward: Object.freeze(reward)
    });
  }

  const ACHIEVEMENT_ORDER = Object.freeze(ACHIEVEMENT_DEFS.map((def) => def.id));
  const DEFAULT_TITLE = "ROOKIE PILOT";
  const MYTHICAL_TITLES = Object.freeze([
    "RIFT LEGEND",
    "SUNBREAKER",
    "FORGE BREAKER",
    "RIFT ASCENDANT",
    "RIFT SOVEREIGN",
    "FLEET ARCHITECT",
    "CONTRACT MASTER",
    "VOID REAPER"
  ]);

  function isMythicalTitle(title) {
    return MYTHICAL_TITLES.indexOf(title) !== -1;
  }

  function getTitleMeta(title) {
    if (isMythicalTitle(title)) {
      const rarity = MODULE_RARITIES.mythical;
      return { rarity: "mythical", mythical: true, color: rarity.color, glow: rarity.glow };
    }
    return { rarity: "standard", mythical: false, color: null, glow: null };
  }

  // Deterministic PRNG so each sector keeps its own memorable asteroid belt.
  function createSeededRandom(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function buildSectorAsteroids(seed, count, hasBase, gates, sizeMin, sizeMax) {
    const rng = createSeededRandom(seed);
    const list = [];
    for (let i = 0; i < count; i++) {
      let x = 0;
      let y = 0;
      let radius = sizeMin + rng() * (sizeMax - sizeMin);
      let valid = false;
      for (let attempt = 0; attempt < 28; attempt++) {
        x = 200 + rng() * (WORLD.width - 400);
        y = 200 + rng() * (WORLD.height - 400);
        if (hasBase && Math.hypot(x - WORLD.baseX, y - WORLD.baseY) < WORLD.safeRadius + radius + 125) {
          continue;
        }
        let nearGate = false;
        for (let g = 0; g < gates.length; g++) {
          if (Math.hypot(x - gates[g].x, y - gates[g].y) < WORLD.gateRadius + radius + 150) {
            nearGate = true;
            break;
          }
        }
        if (nearGate) continue;

        let overlaps = false;
        for (let j = 0; j < list.length; j++) {
          if (Math.hypot(x - list[j].x, y - list[j].y) < radius + list[j].radius + 110) {
            overlaps = true;
            break;
          }
        }
        if (!overlaps) {
          valid = true;
          break;
        }
      }
      if (!valid) continue;

      const verts = [];
      const sides = 7 + Math.floor(rng() * 4);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const jitter = 0.78 + rng() * 0.34;
        verts.push({ x: Math.cos(a) * radius * jitter, y: Math.sin(a) * radius * jitter });
      }
      const craters = [];
      const cCount = 2 + Math.floor(rng() * 3);
      for (let c = 0; c < cCount; c++) {
        const ca = rng() * Math.PI * 2;
        const cd = rng() * radius * 0.45;
        craters.push({
          x: Math.cos(ca) * cd,
          y: Math.sin(ca) * cd,
          r: radius * (0.12 + rng() * 0.14)
        });
      }
      list.push({
        x,
        y,
        radius,
        angle: rng() * Math.PI * 2,
        spin: (rng() - 0.5) * 0.08,
        verts,
        craters,
        tint: rng()
      });
    }
    return list;
  }

  const SECTOR_DEFS = {
    "A-1": {
      id: "A-1",
      name: "Home Frontier",
      threat: "LOW",
      threatColor: "#4be382",
      hasBase: true,
      rewardMult: 1.0,
      oreCount: 44,
      oreWeights: { gold: 56, cyan: 30, nova: 14 },
      spawnCounts: { skimmer: 9, corsair: 6, sentinel: 3, overlord: 1 },
      palette: {
        bgCenter: "#0b1a2e",
        bgMid: "#06101e",
        bgEdge: "#03070f",
        grid: "rgba(42, 96, 132, 0.16)",
        border: "rgba(56, 226, 255, 0.48)",
        nebulae: [
          { x: 1100, y: 1200, rx: 720, ry: 520, color: "rgba(22, 118, 178, 0.14)" },
          { x: 3550, y: 1350, rx: 680, ry: 540, color: "rgba(104, 58, 186, 0.11)" },
          { x: 1350, y: 3650, rx: 760, ry: 560, color: "rgba(26, 134, 128, 0.10)" },
          { x: 3680, y: 3500, rx: 700, ry: 600, color: "rgba(168, 48, 88, 0.09)" },
          { x: 2400, y: 2400, rx: 640, ry: 640, color: "rgba(38, 168, 224, 0.12)" }
        ],
        rockLight: "#5c6f84",
        rockLightAlt: "#676e80",
        rockMid: "#2b3749",
        rockDark: "#121a28",
        rockStroke: "#4d647c"
      },
      gates: [
        {
          id: "a1-to-a2",
          x: 4160,
          y: 1320,
          targetSector: "A-2",
          spawnX: 780,
          spawnY: 3440,
          color: "#2bf5d2",
          label: "GATE -> A-2"
        }
      ],
      seed: 733199,
      asteroidCount: 40,
      asteroidMin: 26,
      asteroidMax: 64
    },
    "A-2": {
      id: "A-2",
      name: "Nebula Corridor",
      threat: "MEDIUM",
      threatColor: "#ffcb47",
      hasBase: false,
      rewardMult: 1.35,
      oreCount: 48,
      oreWeights: { gold: 32, cyan: 30, nova: 24, solarite: 14 },
      spawnCounts: { corsair: 7, sentinel: 6, viperion: 5, overlord: 2 },
      palette: {
        bgCenter: "#0b222a",
        bgMid: "#06141d",
        bgEdge: "#03080e",
        grid: "rgba(44, 138, 132, 0.17)",
        border: "rgba(43, 245, 210, 0.45)",
        nebulae: [
          { x: 1200, y: 1400, rx: 780, ry: 540, color: "rgba(18, 168, 146, 0.16)" },
          { x: 3500, y: 1650, rx: 740, ry: 580, color: "rgba(128, 72, 206, 0.13)" },
          { x: 2400, y: 2400, rx: 860, ry: 620, color: "rgba(28, 136, 168, 0.11)" },
          { x: 1500, y: 3600, rx: 700, ry: 520, color: "rgba(218, 148, 38, 0.10)" },
          { x: 3800, y: 3600, rx: 720, ry: 560, color: "rgba(22, 168, 128, 0.12)" }
        ],
        rockLight: "#4c747a",
        rockLightAlt: "#646982",
        rockMid: "#223b44",
        rockDark: "#0e1d24",
        rockStroke: "#3f7a80"
      },
      gates: [
        {
          id: "a2-to-a1",
          x: 640,
          y: 3520,
          targetSector: "A-1",
          spawnX: 3990,
          spawnY: 1420,
          color: "#38e2ff",
          label: "GATE -> A-1"
        },
        {
          id: "a2-to-a3",
          x: 4160,
          y: 2400,
          targetSector: "A-3",
          spawnX: 820,
          spawnY: 2400,
          color: "#ff6b52",
          label: "GATE -> A-3"
        }
      ],
      seed: 441807,
      asteroidCount: 46,
      asteroidMin: 28,
      asteroidMax: 68
    },
    "A-3": {
      id: "A-3",
      name: "Apex Rift",
      threat: "HIGH",
      threatColor: "#ff5c77",
      hasBase: false,
      rewardMult: 1.75,
      oreCount: 52,
      oreWeights: { gold: 18, cyan: 22, nova: 34, solarite: 26 },
      spawnCounts: { sentinel: 6, viperion: 6, overlord: 4, archon: 2, lancer: 2 },
      palette: {
        bgCenter: "#24101b",
        bgMid: "#140811",
        bgEdge: "#070308",
        grid: "rgba(176, 62, 82, 0.16)",
        border: "rgba(255, 82, 102, 0.56)",
        nebulae: [
          { x: 1400, y: 1200, rx: 820, ry: 560, color: "rgba(196, 48, 72, 0.16)" },
          { x: 3400, y: 1600, rx: 780, ry: 600, color: "rgba(224, 112, 34, 0.13)" },
          { x: 2600, y: 2700, rx: 900, ry: 650, color: "rgba(136, 32, 92, 0.14)" },
          { x: 1400, y: 3750, rx: 760, ry: 520, color: "rgba(176, 44, 64, 0.12)" },
          { x: 3800, y: 3500, rx: 740, ry: 560, color: "rgba(240, 128, 38, 0.12)" }
        ],
        rockLight: "#7c585c",
        rockLightAlt: "#82644e",
        rockMid: "#3e262e",
        rockDark: "#1c0e14",
        rockStroke: "#8a4b56"
      },
      gates: [
        {
          id: "a3-to-a2",
          x: 640,
          y: 2400,
          targetSector: "A-2",
          spawnX: 3980,
          spawnY: 2400,
          color: "#2bf5d2",
          label: "GATE -> A-2"
        },
        {
          id: "a3-to-a4",
          x: 4160,
          y: 2400,
          targetSector: "A-4",
          spawnX: 820,
          spawnY: 2400,
          color: "#b8ff6e",
          label: "GATE -> A-4"
        }
      ],
      seed: 912341,
      asteroidCount: 50,
      asteroidMin: 30,
      asteroidMax: 76
    },
    "A-4": {
      id: "A-4",
      name: "Shard Belt",
      threat: "EXTREME",
      threatColor: "#ffb347",
      hasBase: false,
      rewardMult: 2.2,
      oreCount: 58,
      oreWeights: { gold: 14, cyan: 18, nova: 32, solarite: 36 },
      spawnCounts: { sentinel: 4, viperion: 5, overlord: 4, lancer: 6, archon: 1, warden: 1 },
      palette: {
        bgCenter: "#0c2421",
        bgMid: "#071714",
        bgEdge: "#030b0a",
        grid: "rgba(72, 190, 142, 0.16)",
        border: "rgba(126, 255, 184, 0.5)",
        nebulae: [
          { x: 1200, y: 1300, rx: 800, ry: 560, color: "rgba(28, 188, 136, 0.16)" },
          { x: 3500, y: 1500, rx: 760, ry: 600, color: "rgba(236, 168, 48, 0.12)" },
          { x: 2400, y: 2400, rx: 880, ry: 650, color: "rgba(40, 164, 124, 0.12)" },
          { x: 1400, y: 3600, rx: 740, ry: 540, color: "rgba(90, 210, 180, 0.14)" },
          { x: 3700, y: 3600, rx: 760, ry: 580, color: "rgba(214, 142, 42, 0.11)" }
        ],
        rockLight: "#5f7f78",
        rockLightAlt: "#75856a",
        rockMid: "#2a413d",
        rockDark: "#0f1d1a",
        rockStroke: "#5a9a88"
      },
      gates: [
        {
          id: "a4-to-a3",
          x: 640,
          y: 2400,
          targetSector: "A-3",
          spawnX: 3980,
          spawnY: 2400,
          color: "#ff6b52",
          label: "GATE -> A-3"
        },
        {
          id: "a4-to-a5",
          x: 4160,
          y: 2400,
          targetSector: "A-5",
          spawnX: 820,
          spawnY: 2400,
          color: "#ff9b54",
          label: "GATE -> A-5"
        }
      ],
      seed: 558127,
      asteroidCount: 54,
      asteroidMin: 30,
      asteroidMax: 82
    },
    "A-5": {
      id: "A-5",
      name: "Cinder Reach",
      threat: "APEX",
      threatColor: "#ff7a45",
      hasBase: false,
      rewardMult: 2.65,
      oreCount: 64,
      oreWeights: { gold: 10, cyan: 14, nova: 28, solarite: 48 },
      spawnCounts: { sentinel: 3, viperion: 6, overlord: 5, lancer: 4, archon: 2, pyre: 4, sovereign: 1 },
      palette: {
        bgCenter: "#2a1408",
        bgMid: "#160a04",
        bgEdge: "#080301",
        grid: "rgba(255, 140, 64, 0.15)",
        border: "rgba(255, 154, 82, 0.55)",
        nebulae: [
          { x: 1200, y: 1250, rx: 820, ry: 560, color: "rgba(255, 112, 40, 0.16)" },
          { x: 3500, y: 1550, rx: 780, ry: 600, color: "rgba(255, 190, 84, 0.12)" },
          { x: 2400, y: 2500, rx: 900, ry: 660, color: "rgba(214, 64, 32, 0.13)" },
          { x: 1400, y: 3700, rx: 760, ry: 540, color: "rgba(255, 146, 58, 0.11)" },
          { x: 3720, y: 3580, rx: 760, ry: 580, color: "rgba(255, 208, 130, 0.09)" }
        ],
        rockLight: "#8a6a58",
        rockLightAlt: "#96704e",
        rockMid: "#43302a",
        rockDark: "#1c100c",
        rockStroke: "#a86945"
      },
      gates: [
        {
          id: "a5-to-a4",
          x: 640,
          y: 2400,
          targetSector: "A-4",
          spawnX: 3980,
          spawnY: 2400,
          color: "#ff8a3d",
          label: "GATE -> A-4"
        },
        {
          id: "a5-to-a6",
          x: 4160,
          y: 2400,
          targetSector: "A-6",
          spawnX: 820,
          spawnY: 2400,
          color: "#b48cff",
          label: "GATE -> A-6"
        }
      ],
      seed: 673921,
      asteroidCount: 60,
      asteroidMin: 32,
      asteroidMax: 88
    },
    "A-6": {
      id: "A-6",
      name: "Void Graveyard",
      threat: "VOID",
      threatColor: "#b48cff",
      hasBase: false,
      rewardMult: 3.15,
      oreCount: 70,
      oreWeights: { gold: 8, cyan: 10, nova: 26, solarite: 56 },
      spawnCounts: { viperion: 4, overlord: 4, lancer: 4, pyre: 3, archon: 2, wraith: 5, aegis: 2, reaper: 1 },
      palette: {
        bgCenter: "#1b1233",
        bgMid: "#0d0820",
        bgEdge: "#05030c",
        grid: "rgba(148, 112, 255, 0.14)",
        border: "rgba(190, 154, 255, 0.55)",
        nebulae: [
          { x: 1250, y: 1250, rx: 820, ry: 560, color: "rgba(140, 92, 255, 0.16)" },
          { x: 3500, y: 1550, rx: 760, ry: 600, color: "rgba(72, 196, 255, 0.10)" },
          { x: 2400, y: 2500, rx: 900, ry: 660, color: "rgba(92, 44, 188, 0.14)" },
          { x: 1400, y: 3700, rx: 760, ry: 540, color: "rgba(190, 126, 255, 0.11)" },
          { x: 3720, y: 3580, rx: 760, ry: 580, color: "rgba(64, 140, 214, 0.10)" }
        ],
        rockLight: "#6e648e",
        rockLightAlt: "#7e688a",
        rockMid: "#342c4c",
        rockDark: "#151024",
        rockStroke: "#8070b2"
      },
      gates: [
        {
          id: "a6-to-a5",
          x: 640,
          y: 2400,
          targetSector: "A-5",
          spawnX: 3980,
          spawnY: 2400,
          color: "#ff9b54",
          label: "GATE -> A-5"
        }
      ],
      seed: 884217,
      asteroidCount: 68,
      asteroidMin: 34,
      asteroidMax: 96
    }
  };

  const HAZARDS = Object.freeze({
    meteor: Object.freeze({
      id: "meteor",
      name: "Meteor Storm",
      warning: "METEOR STORM INBOUND",
      activeLabel: "METEOR STORM",
      color: "#ff9748",
      accent: "#ffd166",
      tone: "danger",
      warnTime: 2.6,
      duration: 7.6,
      damage: 17,
      cooldownMin: 35,
      cooldownMax: 55
    }),
    ion: Object.freeze({
      id: "ion",
      name: "Ion Storm",
      warning: "ION STORM INBOUND",
      activeLabel: "ION STORM",
      color: "#8be9ff",
      accent: "#d6f7ff",
      tone: "cyan",
      warnTime: 2.4,
      duration: 7.0,
      damage: 11,
      cooldownMin: 35,
      cooldownMax: 55
    }),
    shard: Object.freeze({
      id: "shard",
      name: "Shard Burst",
      warning: "SHARD BURST INBOUND",
      activeLabel: "SHARD BURST",
      color: "#a8ff7a",
      accent: "#e4ffd1",
      tone: "gold",
      warnTime: 2.4,
      duration: 6.8,
      damage: 12,
      cooldownMin: 35,
      cooldownMax: 55
    }),
    flare: Object.freeze({
      id: "flare",
      name: "Solar Flare",
      warning: "SOLAR FLARE INBOUND",
      activeLabel: "SOLAR FLARE",
      color: "#ff9a3d",
      accent: "#fff0b8",
      tone: "danger",
      warnTime: 2.6,
      duration: 7.2,
      damage: 16,
      cooldownMin: 35,
      cooldownMax: 55
    }),
    void: Object.freeze({
      id: "void",
      name: "Gravity Well",
      warning: "GRAVITY WELL INBOUND",
      activeLabel: "GRAVITY WELL",
      color: "#a87cff",
      accent: "#e6d6ff",
      tone: "cyan",
      warnTime: 2.6,
      duration: 7.4,
      damage: 18,
      cooldownMin: 35,
      cooldownMax: 55
    })
  });

  const SECTOR_HAZARDS = Object.freeze({
    "A-1": Object.freeze(["meteor"]),
    "A-2": Object.freeze(["ion", "meteor"]),
    "A-3": Object.freeze(["ion", "shard"]),
    "A-4": Object.freeze(["shard", "meteor"]),
    "A-5": Object.freeze(["flare", "meteor"]),
    "A-6": Object.freeze(["void", "shard"])
  });

  const SECTORS = {};
  const SECTOR_ORDER = Object.freeze(["A-1", "A-2", "A-3", "A-4", "A-5", "A-6"]);
  for (const id of SECTOR_ORDER) {
    const d = SECTOR_DEFS[id];
    SECTORS[id] = Object.freeze({
      id: d.id,
      name: d.name,
      threat: d.threat,
      threatColor: d.threatColor,
      hasBase: d.hasBase,
      rewardMult: d.rewardMult,
      oreCount: d.oreCount,
      oreWeights: Object.freeze(d.oreWeights),
      spawnCounts: Object.freeze(d.spawnCounts),
      palette: Object.freeze(d.palette),
      gates: Object.freeze(d.gates.map((g) => Object.freeze(g))),
      hazards: SECTOR_HAZARDS[d.id] || Object.freeze([]),
      asteroids: buildSectorAsteroids(d.seed, d.asteroidCount, d.hasBase, d.gates, d.asteroidMin, d.asteroidMax)
    });
  }

  const RIFT = Object.freeze({
    bossEvery: 5,
    bossOrder: Object.freeze(["warden", "sovereign", "reaper"]),
    introSeconds: 2.6,
    intermissionSeconds: 3.0,
    maxEnemies: 12,
    hullScale: 0.13,
    shieldScale: 0.11,
    damageScale: 0.035,
    speedScale: 0.012,
    waveScoreBonus: 120,
    bossScoreMult: 2.2
  });

  const RIFT_ARENA = Object.freeze({
    id: "RIFT",
    name: "Rift Trials",
    threat: "ENDLESS",
    threatColor: "#d8a7ff",
    hasBase: false,
    rewardMult: 1.0,
    oreCount: 0,
    oreWeights: Object.freeze({}),
    spawnCounts: Object.freeze({}),
    palette: Object.freeze({
      bgCenter: "#1a1036",
      bgMid: "#0d0820",
      bgEdge: "#05030d",
      grid: "rgba(174, 118, 255, 0.18)",
      border: "rgba(216, 167, 255, 0.62)",
      nebulae: [
        { x: 1200, y: 1300, rx: 820, ry: 560, color: "rgba(144, 72, 240, 0.18)" },
        { x: 3500, y: 1500, rx: 780, ry: 600, color: "rgba(64, 168, 240, 0.12)" },
        { x: 2400, y: 2400, rx: 920, ry: 660, color: "rgba(212, 70, 160, 0.13)" },
        { x: 1300, y: 3600, rx: 760, ry: 540, color: "rgba(90, 100, 240, 0.12)" },
        { x: 3700, y: 3600, rx: 740, ry: 560, color: "rgba(230, 130, 70, 0.10)" }
      ],
      rockLight: "#756f96",
      rockLightAlt: "#8f7397",
      rockMid: "#3a3152",
      rockDark: "#181327",
      rockStroke: "#8070ad"
    }),
    gates: Object.freeze([]),
    hazards: Object.freeze([]),
    asteroids: buildSectorAsteroids(441977, 28, false, [], 30, 76)
  });

  function getSector(id) {
    return SECTORS[id] || SECTORS[WORLD.defaultSectorId];
  }

  function getUpgradeCostInfo(upgradeId, currentLevel) {
    const def = UPGRADES[upgradeId];
    if (!def || currentLevel >= def.maxLevel) return null;
    const aeCosts = Array.isArray(def.aeCosts) ? def.aeCosts : [];
    const creditLevels = def.maxLevel - aeCosts.length;
    if (currentLevel >= creditLevels) {
      return {
        currency: "aetherium",
        code: "AE",
        amount: aeCosts[currentLevel - creditLevels]
      };
    }
    return {
      currency: "credits",
      code: "CR",
      amount: Math.round((def.baseCost * Math.pow(def.costGrowth, currentLevel)) / 25) * 25
    };
  }

  function getUpgradeCost(upgradeId, currentLevel) {
    const info = getUpgradeCostInfo(upgradeId, currentLevel);
    return info ? info.amount : null;
  }

  function getLevelInfo(xp) {
    let level = 1;
    let needed = 200;
    let remaining = Math.max(0, Math.floor(xp));
    while (remaining >= needed && level < 50) {
      remaining -= needed;
      level += 1;
      needed = Math.round(200 * Math.pow(1.36, level - 1));
    }
    const rankIndex = Math.min(RANKS.length - 1, Math.floor((level - 1) / 2));
    return {
      level,
      rank: RANKS[rankIndex],
      currentXp: remaining,
      nextXp: needed,
      ratio: needed > 0 ? Math.min(1, remaining / needed) : 1
    };
  }

  function computeShipStats(shipId, upgrades, equippedModules, equippedEquipment) {
    const ship = SHIPS[shipId] || SHIPS[DEFAULT_SHIP_ID];
    const u = upgrades || {};
    const hullLvl = u.hull || 0;
    const shieldLvl = u.shield || 0;
    const laserLvl = u.laser || 0;
    const engineLvl = u.engine || 0;
    const droneLvl = Math.max(0, Math.min(UPGRADES.drone.maxLevel, Math.floor(Number(u.drone) || 0)));
    const salvageLvl = Math.max(0, Math.min(UPGRADES.salvage.maxLevel, Math.floor(Number(u.salvage) || 0)));
    const repairLvl = Math.max(0, Math.min(UPGRADES.repair.maxLevel, Math.floor(Number(u.repair) || 0)));
    const fireControlLvl = Math.max(
      0,
      Math.min(UPGRADES.firecontrol.maxLevel, Math.floor(Number(u.firecontrol) || 0))
    );
    const reactiveLvl = Math.max(0, Math.min(UPGRADES.reactive.maxLevel, Math.floor(Number(u.reactive) || 0)));
    const ordnanceLvl = Math.max(0, Math.min(UPGRADES.ordnance.maxLevel, Math.floor(Number(u.ordnance) || 0)));
    const damageReduction = Math.round(Math.min(1, reactiveLvl * UPGRADES.reactive.bonusPerLevel) * 1000) / 1000;
    const ordnanceDamageMult = 1 + ordnanceLvl * UPGRADES.ordnance.bonusPerLevel;
    const ordnanceCooldownMult = Math.max(
      0.5,
      1 - ordnanceLvl * UPGRADES.ordnance.cooldownReductionPerLevel
    );

    let railPct = 0;
    let platingPct = 0;
    let tractorPct = 0;
    let overclockPct = 0;
    const mods = Array.isArray(equippedModules) ? equippedModules : [];
    for (const item of mods) {
      if (!item || !MODULES[item.id]) continue;
      const bonus = getModuleBonus(item.id, item.rarity);
      if (item.id === "rail") railPct += bonus;
      else if (item.id === "plating") platingPct += bonus;
      else if (item.id === "tractor") tractorPct += bonus;
      else if (item.id === "overclock") overclockPct += bonus;
    }

    const eqDefs = resolveEquippedEquipmentDefs(equippedEquipment);
    const weaponDef = eqDefs.weapon;
    const shieldDef = eqDefs.shield;
    const rocketDef = eqDefs.rocket;
    const weaponDamage = weaponDef ? weaponDef.stats.damageBonus : 0;
    const weaponIntervalMult = weaponDef ? weaponDef.stats.intervalMult : 1;
    const shieldFlat = shieldDef ? shieldDef.stats.flatShield : 0;
    const shieldRegenMult = shieldDef ? shieldDef.stats.regenMult : 1;
    const rocketSalvo = rocketDef ? rocketDef.stats.salvo : 1;
    const rocketDamageMult = rocketDef ? rocketDef.stats.damageMult : 1;
    const baseRocketCooldown = rocketDef ? rocketDef.stats.cooldown : WORLD.rocketCooldown;
    const autoRocketActive = fireControlLvl > 0;
    const autoRocketDelay = autoRocketActive ? UPGRADES.firecontrol.reactDelays[fireControlLvl - 1] : 0;
    const autoRocketCooldownMult = autoRocketActive
      ? UPGRADES.firecontrol.cooldownMults[fireControlLvl - 1]
      : 1;
    const rocketCooldown =
      Math.round((baseRocketCooldown * autoRocketCooldownMult * ordnanceCooldownMult + 1e-9) * 100) / 100;

    const rangeMult = Number.isFinite(ship.rangeMult) && ship.rangeMult > 0 ? ship.rangeMult : 1;
    const laserDamage = Math.round(
      (ship.laserDamage + weaponDamage) * (1 + laserLvl * UPGRADES.laser.bonusPerLevel + railPct)
    );
    const droneActive = droneLvl > 0;
    const droneDamage = droneActive
      ? Math.round((DRONE.baseDamage + laserDamage * DRONE.laserDamageFactor) * (1 + droneLvl * UPGRADES.drone.bonusPerLevel))
      : 0;
    const droneFireInterval = droneActive
      ? Math.max(DRONE.minInterval, DRONE.baseInterval - (droneLvl - 1) * DRONE.intervalPerLevel)
      : 0;
    const salvageActive = droneActive && salvageLvl > 0;
    const salvageRange = salvageActive
      ? UPGRADES.salvage.rangeBase + (salvageLvl - 1) * UPGRADES.salvage.rangePerLevel
      : 0;
    const repairActive = droneActive && repairLvl > 0;
    const repairRate = repairActive ? UPGRADES.repair.repairRates[repairLvl - 1] : 0;

    return {
      ship,
      maxHull: Math.round(ship.hull * (1 + hullLvl * UPGRADES.hull.bonusPerLevel + platingPct)),
      maxShield: Math.round((ship.shield + shieldFlat) * (1 + shieldLvl * UPGRADES.shield.bonusPerLevel)),
      speed: Math.round(ship.speed * (1 + engineLvl * UPGRADES.engine.bonusPerLevel)),
      boostCooldown: Math.max(3.4, WORLD.baseBoostCooldown - engineLvl * 0.45),
      shieldRegenMult: (1 + shieldLvl * 0.16) * shieldRegenMult,
      laserDamage,
      rocketDamage: Math.round(
        ship.rocketDamage * (1 + laserLvl * UPGRADES.laser.bonusPerLevel) * rocketDamageMult * ordnanceDamageMult
      ),
      rocketCount: rocketSalvo,
      rocketCooldown,
      laserRange: Math.round(WORLD.laserRange * rangeMult),
      rocketRange: Math.round(WORLD.rocketRange * rangeMult),
      lockRange: Math.round(WORLD.lockRange * rangeMult),
      aimConeRange: Math.round(WORLD.aimConeRange * rangeMult),
      fireInterval: (WORLD.fireInterval * weaponIntervalMult) / (1 + overclockPct),
      pickupMagnetRadius: Math.round(WORLD.pickupMagnetRadius * (1 + tractorPct)),
      magnetPullSpeed: Math.round(280 * (1 + tractorPct)),
      droneLevel: droneLvl,
      droneActive,
      droneDamage,
      droneFireInterval,
      droneRange: droneActive ? DRONE.baseRange + droneLvl * DRONE.rangePerLevel : 0,
      droneRadius: DRONE.radius,
      salvageLevel: salvageLvl,
      salvageActive,
      salvageRange,
      repairLevel: repairLvl,
      repairActive,
      repairRate,
      autoRocketLevel: fireControlLvl,
      autoRocketActive,
      autoRocketDelay,
      autoRocketCooldownMult,
      reactiveLevel: reactiveLvl,
      damageReduction,
      ordnanceLevel: ordnanceLvl,
      ordnanceDamageMult,
      ordnanceCooldownMult,
      moduleSlots: ship.moduleSlots,
      equipment: {
        weapon: weaponDef ? weaponDef.id : null,
        shield: shieldDef ? shieldDef.id : null,
        rocket: rocketDef ? rocketDef.id : null
      },
      modulePct: {
        laser: railPct,
        hull: platingPct,
        tractor: tractorPct,
        fireRate: overclockPct
      }
    };
  }

  NS.Config = {
    FEATURES,
    PILOT_NAME_MAX_LENGTH,
    DEFAULT_PILOT_NAME,
    sanitizePilotName,
    WORLD,
    SHIPS,
    SHIP_ORDER,
    DEBUG_SHIP_ID,
    ALL_SHIP_ORDER,
    DEFAULT_SHIP_ID,
    UPGRADES,
    UPGRADE_ORDER,
    DRONE,
    CONTROL_SETTINGS,
    HAZARDS,
    AMMO_TYPES,
    AMMO_ORDER,
    DEFAULT_AMMO_ID,
    MODULE_RARITIES,
    MODULE_RARITY_ORDER,
    MODULES,
    MODULE_ORDER,
    getModuleBonus,
    resolveLoadout,
    AETHERIUM,
    EQUIPMENT_RARITIES,
    EQUIPMENT_RARITY_ORDER,
    EQUIPMENT_SLOTS,
    EQUIPMENT_SLOT_ORDER,
    EQUIPMENT,
    EQUIPMENT_ORDER,
    getEquipmentScrapValue,
    resolveEquipmentLoadout,
    NPC_TYPES,
    NPC_ORDER,
    ORE_TYPES,
    ORE_ORDER,
    RIFT,
    RIFT_ARENA,
    MISSION_TRACKS,
    MISSION_TRACK_ORDER,
    ACHIEVEMENT_CATEGORIES,
    ACHIEVEMENT_CATEGORY_ORDER,
    ACHIEVEMENTS,
    ACHIEVEMENT_ORDER,
    DEFAULT_TITLE,
    MYTHICAL_TITLES,
    isMythicalTitle,
    getTitleMeta,
    SECTORS,
    SECTOR_ORDER,
    getSector,
    getUpgradeCost,
    getUpgradeCostInfo,
    getLevelInfo,
    computeShipStats
  };
})(window);
