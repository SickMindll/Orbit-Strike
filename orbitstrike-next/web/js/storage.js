(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;
  const Missions = NS.Missions;
  const Achievements = NS.Achievements;

  const SAVE_KEY = "orbitstrike_save_v1";
  const SAVE_VERSION = 11;
  const MAX_MODULES = 60;
  const MAX_EQUIPMENT = 60;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function safeNumber(v, fallback, min, max) {
    const n = Number(v);
    return Number.isFinite(n) ? clamp(n, min, max) : fallback;
  }

  function getLocalStorage() {
    try {
      return global.localStorage || null;
    } catch (_err) {
      return null;
    }
  }

  function defaultUpgrades() {
    return {
      laser: 0,
      shield: 0,
      hull: 0,
      engine: 0,
      drone: 0,
      salvage: 0,
      repair: 0,
      firecontrol: 0,
      reactive: 0,
      ordnance: 0
    };
  }

  function defaultAmmo() {
    return {
      x2: C.AMMO_TYPES.x2.starterQty,
      x3: C.AMMO_TYPES.x3.starterQty,
      x4: C.AMMO_TYPES.x4.starterQty,
      x6: C.AMMO_TYPES.x6.starterQty,
      sab: C.AMMO_TYPES.sab.starterQty
    };
  }

  function defaultLoadouts() {
    const out = {};
    for (const id of C.ALL_SHIP_ORDER) {
      const slots = Math.max(0, C.SHIPS[id].moduleSlots || 0);
      out[id] = new Array(slots).fill(null);
    }
    return out;
  }

  function normalizeModuleInventory(rawList, rawNextUid) {
    const items = [];
    const used = new Set();
    let nextUid = Math.max(1, Math.floor(safeNumber(rawNextUid, 1, 1, 999999999)));
    if (Array.isArray(rawList)) {
      for (const raw of rawList) {
        if (items.length >= MAX_MODULES) break;
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
        if (!C.MODULES[raw.id] || !C.MODULE_RARITIES[raw.rarity]) continue;
        let uid = Math.floor(Number(raw.uid));
        if (!Number.isFinite(uid) || uid < 1 || used.has(uid)) {
          uid = nextUid;
          while (used.has(uid)) uid += 1;
        }
        used.add(uid);
        if (uid >= nextUid) nextUid = uid + 1;
        const item = { uid, id: raw.id, rarity: raw.rarity };
        if (raw.locked === true) item.locked = true;
        items.push(item);
      }
    }
    return { items, nextUid };
  }

  function normalizeModuleLoadouts(rawLoadouts, inventory) {
    const byUid = new Map(inventory.map((item) => [item.uid, item]));
    const used = new Set();
    const out = defaultLoadouts();
    const src =
      rawLoadouts && typeof rawLoadouts === "object" && !Array.isArray(rawLoadouts) ? rawLoadouts : {};
    for (const shipId of C.ALL_SHIP_ORDER) {
      const row = Array.isArray(src[shipId]) ? src[shipId] : [];
      const slots = out[shipId].length;
      for (let i = 0; i < slots; i++) {
        const uid = Math.floor(Number(row[i]));
        if (Number.isFinite(uid) && uid >= 1 && byUid.has(uid) && !used.has(uid)) {
          out[shipId][i] = uid;
          used.add(uid);
        }
      }
    }
    return out;
  }

  function defaultEquipmentLoadouts() {
    const out = {};
    for (const id of C.ALL_SHIP_ORDER) {
      out[id] = { weapon: null, shield: null, rocket: null };
    }
    return out;
  }

  function normalizeEquipmentInventory(rawList, rawNextUid) {
    const items = [];
    const used = new Set();
    let nextUid = Math.max(1, Math.floor(safeNumber(rawNextUid, 1, 1, 999999999)));
    if (Array.isArray(rawList)) {
      for (const raw of rawList) {
        if (items.length >= MAX_EQUIPMENT) break;
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
        if (!C.EQUIPMENT[raw.id]) continue;
        let uid = Math.floor(Number(raw.uid));
        if (!Number.isFinite(uid) || uid < 1 || used.has(uid)) {
          uid = nextUid;
          while (used.has(uid)) uid += 1;
        }
        used.add(uid);
        if (uid >= nextUid) nextUid = uid + 1;
        const item = { uid, id: raw.id };
        if (raw.locked === true) item.locked = true;
        items.push(item);
      }
    }
    return { items, nextUid };
  }

  function normalizeEquipmentLoadouts(rawLoadouts, inventory) {
    const byUid = new Map(inventory.map((item) => [item.uid, item]));
    const used = new Set();
    const out = defaultEquipmentLoadouts();
    const src =
      rawLoadouts && typeof rawLoadouts === "object" && !Array.isArray(rawLoadouts) ? rawLoadouts : {};
    for (const shipId of C.ALL_SHIP_ORDER) {
      const row =
        src[shipId] && typeof src[shipId] === "object" && !Array.isArray(src[shipId]) ? src[shipId] : {};
      for (const slot of C.EQUIPMENT_SLOT_ORDER) {
        const uid = Math.floor(Number(row[slot]));
        if (!Number.isFinite(uid) || uid < 1 || used.has(uid)) continue;
        const item = byUid.get(uid);
        const def = item && C.EQUIPMENT[item.id];
        if (item && def && def.slot === slot) {
          out[shipId][slot] = uid;
          used.add(uid);
        }
      }
    }
    return out;
  }

  function defaultSave() {
    const ship = C.SHIPS[C.DEFAULT_SHIP_ID];
    return {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      sectorId: C.WORLD.defaultSectorId,
      credits: C.WORLD.startingCredits,
      aetherium: 0,
      xp: 0,
      kills: 0,
      pilotName: C.DEFAULT_PILOT_NAME,
      activeShipId: C.DEFAULT_SHIP_ID,
      ownedShipIds: [C.DEFAULT_SHIP_ID],
      activeAmmoId: C.DEFAULT_AMMO_ID,
      rsbReturnAmmoId: null,
      ammo: defaultAmmo(),
      upgrades: defaultUpgrades(),
      modules: [],
      moduleLoadouts: defaultLoadouts(),
      nextModuleUid: 1,
      equipment: [],
      equipmentLoadouts: defaultEquipmentLoadouts(),
      nextEquipmentUid: 1,
      missions: Missions.defaultState(),
      stats: Achievements.defaultStats(),
      achievements: Achievements.defaultState(),
      player: {
        x: C.WORLD.baseX,
        y: C.WORLD.baseY + 95,
        hull: ship.hull,
        shield: ship.shield
      },
      droneMode: "combat",
      settings: {
        audio: true,
        audioVolume: 100,
        haptics: true,
        joystickSize: C.CONTROL_SETTINGS.defaultJoystickSize,
        leftHanded: false
      }
    };
  }

  function normalizeSave(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    // Seamlessly migrate v1–v10 saves to v11 (v9 adds equipment arsenal, Aetherium and ship loadouts; v10 adds lifetime Aetherium earned; v11 adds pilot callsign); refuse unknown/future versions.
    if (
      raw.version !== 1 &&
      raw.version !== 2 &&
      raw.version !== 3 &&
      raw.version !== 4 &&
      raw.version !== 5 &&
      raw.version !== 6 &&
      raw.version !== 7 &&
      raw.version !== 8 &&
      raw.version !== 9 &&
      raw.version !== 10 &&
      raw.version !== SAVE_VERSION
    ) {
      return { incompatibleVersion: raw.version };
    }

    const base = defaultSave();
    const owned = Array.isArray(raw.ownedShipIds)
      ? raw.ownedShipIds.filter((id) => typeof id === "string" && Object.prototype.hasOwnProperty.call(C.SHIPS, id))
      : [];
    if (!owned.includes(C.DEFAULT_SHIP_ID)) owned.unshift(C.DEFAULT_SHIP_ID);
    const uniqueOwned = Array.from(new Set(owned));

    const activeShipId =
      typeof raw.activeShipId === "string" && uniqueOwned.includes(raw.activeShipId)
        ? raw.activeShipId
        : C.DEFAULT_SHIP_ID;

    const upgrades = defaultUpgrades();
    if (raw.upgrades && typeof raw.upgrades === "object") {
      for (const id of C.UPGRADE_ORDER) {
        upgrades[id] = Math.floor(safeNumber(raw.upgrades[id], 0, 0, C.UPGRADES[id].maxLevel));
      }
    }

    const sectorId =
      typeof raw.sectorId === "string" && Object.prototype.hasOwnProperty.call(C.SECTORS, raw.sectorId)
        ? raw.sectorId
        : C.WORLD.defaultSectorId;

    const ammo = defaultAmmo();
    if (raw.ammo && typeof raw.ammo === "object") {
      for (const id of ["x2", "x3", "x4", "x6", "sab"]) {
        const fallback = id === "x4" || id === "x6" ? 0 : ammo[id];
        ammo[id] = Math.floor(safeNumber(raw.ammo[id], fallback, 0, 999999));
      }
    }
    const activeAmmoId =
      typeof raw.activeAmmoId === "string" &&
      Object.prototype.hasOwnProperty.call(C.AMMO_TYPES, raw.activeAmmoId) &&
      (C.AMMO_TYPES[raw.activeAmmoId].unlimited || ammo[raw.activeAmmoId] > 0)
        ? raw.activeAmmoId
        : C.DEFAULT_AMMO_ID;
    let rsbReturnAmmoId = null;
    if (activeAmmoId === "x6") {
      const rid = raw.rsbReturnAmmoId;
      rsbReturnAmmoId =
        typeof rid === "string" &&
        rid !== "x6" &&
        Object.prototype.hasOwnProperty.call(C.AMMO_TYPES, rid) &&
        (C.AMMO_TYPES[rid].unlimited || ammo[rid] > 0)
          ? rid
          : C.DEFAULT_AMMO_ID;
    }

    const moduleInv = normalizeModuleInventory(raw.modules, raw.nextModuleUid);
    const moduleLoadouts = normalizeModuleLoadouts(raw.moduleLoadouts, moduleInv.items);
    const equipmentInv = normalizeEquipmentInventory(raw.equipment, raw.nextEquipmentUid);
    const equipmentLoadouts = normalizeEquipmentLoadouts(raw.equipmentLoadouts, equipmentInv.items);
    const activeModules = C.resolveLoadout(moduleLoadouts, activeShipId, moduleInv.items);
    const activeEquipment = C.resolveEquipmentLoadout(equipmentLoadouts, activeShipId, equipmentInv.items);
    const stats = C.computeShipStats(activeShipId, upgrades, activeModules, activeEquipment);
    const playerIn = raw.player && typeof raw.player === "object" ? raw.player : {};
    const settingsIn = raw.settings && typeof raw.settings === "object" ? raw.settings : {};

    const droneMode =
      raw.droneMode === "collect" && stats.salvageActive
        ? "collect"
        : raw.droneMode === "repair" && stats.repairActive
          ? "repair"
          : "combat";
    const credits = Math.floor(safeNumber(raw.credits, base.credits, 0, 999999999));
    const aetherium = Math.floor(safeNumber(raw.aetherium, 0, 0, 999999999));
    const xp = Math.floor(safeNumber(raw.xp, 0, 0, 999999999));
    const kills = Math.floor(safeNumber(raw.kills, 0, 0, 999999999));
    const missions = Missions.normalize(raw.missions);

    let playerStats;
    if (raw.stats && typeof raw.stats === "object" && !Array.isArray(raw.stats)) {
      playerStats = Achievements.normalizeStats(raw.stats);
      // v9 saves tracked Aetherium balance but not lifetime earnings; seed from the current balance.
      if (raw.version === 9 && !Object.prototype.hasOwnProperty.call(raw.stats, "aetheriumEarned")) {
        playerStats.aetheriumEarned = Math.min(999999999999, aetherium);
      }
    } else {
      // v1–v4 saves predate the profile: seed lifetime counters from what the save already knows.
      const seeded = Achievements.defaultStats();
      seeded.kills = kills;
      seeded.missionsClaimed = Missions.getSummary(missions).claimed;
      seeded.creditsEarned = credits;
      seeded.xpEarned = xp;
      const sectorIndex = Math.max(0, C.SECTOR_ORDER.indexOf(sectorId));
      const sectorPath = C.SECTOR_ORDER.slice(0, sectorIndex + 1);
      seeded.sectorsVisited = [];
      for (const id of sectorPath) Achievements.markSector(seeded, id);
      playerStats = Achievements.normalizeStats(seeded);
    }

    return {
      version: SAVE_VERSION,
      savedAt: safeNumber(raw.savedAt, base.savedAt, 0, Number.MAX_SAFE_INTEGER),
      sectorId,
      credits,
      aetherium,
      xp,
      kills,
      pilotName: C.sanitizePilotName(raw.pilotName),
      activeShipId,
      ownedShipIds: uniqueOwned,
      activeAmmoId,
      rsbReturnAmmoId,
      ammo,
      upgrades,
      modules: moduleInv.items,
      moduleLoadouts,
      nextModuleUid: moduleInv.nextUid,
      equipment: equipmentInv.items,
      equipmentLoadouts,
      nextEquipmentUid: equipmentInv.nextUid,
      missions,
      stats: playerStats,
      achievements: Achievements.normalizeState(raw.achievements),
      player: {
        x: safeNumber(playerIn.x, base.player.x, C.WORLD.edgePadding, C.WORLD.width - C.WORLD.edgePadding),
        y: safeNumber(playerIn.y, base.player.y, C.WORLD.edgePadding, C.WORLD.height - C.WORLD.edgePadding),
        hull: safeNumber(playerIn.hull, stats.maxHull, 0, stats.maxHull),
        shield: safeNumber(playerIn.shield, stats.maxShield, 0, stats.maxShield)
      },
      droneMode,
      settings: {
        audio: settingsIn.audio !== false,
        audioVolume: Math.round(safeNumber(settingsIn.audioVolume, 100, 0, 100)),
        haptics: settingsIn.haptics !== false,
        joystickSize: C.CONTROL_SETTINGS.joystickSizes.includes(settingsIn.joystickSize)
          ? settingsIn.joystickSize
          : C.CONTROL_SETTINGS.defaultJoystickSize,
        leftHanded: settingsIn.leftHanded === true
      }
    };
  }

  let canWrite = true;

  function load() {
    const store = getLocalStorage();
    if (!store) {
      canWrite = false;
      return { data: defaultSave(), hasExisting: false };
    }
    let text = null;
    try {
      text = store.getItem(SAVE_KEY);
    } catch (_err) {
      canWrite = false;
      return { data: defaultSave(), hasExisting: false };
    }
    if (!text) {
      canWrite = true;
      return { data: defaultSave(), hasExisting: false };
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (_err) {
      try {
        store.removeItem(SAVE_KEY);
      } catch (_ignore) {}
      canWrite = true;
      return { data: defaultSave(), hasExisting: false };
    }
    const normalized = normalizeSave(parsed);
    if (!normalized) {
      try {
        store.removeItem(SAVE_KEY);
      } catch (_ignore) {}
      canWrite = true;
      return { data: defaultSave(), hasExisting: false };
    }
    if (normalized.incompatibleVersion !== undefined) {
      canWrite = false;
      return { data: defaultSave(), hasExisting: false };
    }
    canWrite = true;
    return { data: normalized, hasExisting: true };
  }

  function save(payload) {
    if (!canWrite) return false;
    const store = getLocalStorage();
    if (!store) return false;
    try {
      const moduleInv = normalizeModuleInventory(payload.modules, payload.nextModuleUid);
      const moduleLoadouts = normalizeModuleLoadouts(payload.moduleLoadouts, moduleInv.items);
      const equipmentInv = normalizeEquipmentInventory(payload.equipment, payload.nextEquipmentUid);
      const equipmentLoadouts = normalizeEquipmentLoadouts(payload.equipmentLoadouts, equipmentInv.items);
      const upg = payload.upgrades || {};
      const hasDrone = Math.floor(Number(upg.drone) || 0) >= 1;
      const droneMode =
        payload.droneMode === "collect" && hasDrone && Math.floor(Number(upg.salvage) || 0) >= 1
          ? "collect"
          : payload.droneMode === "repair" && hasDrone && Math.floor(Number(upg.repair) || 0) >= 1
            ? "repair"
            : "combat";
      const ammoRecord = {
        x2: Math.max(0, Math.floor((payload.ammo && payload.ammo.x2) || 0)),
        x3: Math.max(0, Math.floor((payload.ammo && payload.ammo.x3) || 0)),
        x4: Math.max(0, Math.floor((payload.ammo && payload.ammo.x4) || 0)),
        x6: Math.max(0, Math.floor((payload.ammo && payload.ammo.x6) || 0)),
        sab: Math.max(0, Math.floor((payload.ammo && payload.ammo.sab) || 0))
      };
      let activeAmmoId = payload.activeAmmoId || C.DEFAULT_AMMO_ID;
      if (
        !Object.prototype.hasOwnProperty.call(C.AMMO_TYPES, activeAmmoId) ||
        (!C.AMMO_TYPES[activeAmmoId].unlimited && ammoRecord[activeAmmoId] <= 0)
      ) {
        activeAmmoId = C.DEFAULT_AMMO_ID;
      }
      let rsbReturnAmmoId = null;
      if (activeAmmoId === "x6") {
        const rid = payload.rsbReturnAmmoId;
        rsbReturnAmmoId =
          typeof rid === "string" &&
          rid !== "x6" &&
          Object.prototype.hasOwnProperty.call(C.AMMO_TYPES, rid) &&
          (C.AMMO_TYPES[rid].unlimited || ammoRecord[rid] > 0)
            ? rid
            : C.DEFAULT_AMMO_ID;
      }
      const record = {
        version: SAVE_VERSION,
        savedAt: Date.now(),
        sectorId: payload.sectorId || C.WORLD.defaultSectorId,
        credits: Math.max(0, Math.floor(payload.credits)),
        aetherium: Math.max(0, Math.floor(payload.aetherium || 0)),
        xp: Math.max(0, Math.floor(payload.xp)),
        kills: Math.max(0, Math.floor(payload.kills)),
        pilotName: C.sanitizePilotName(payload.pilotName),
        activeShipId: payload.activeShipId,
        ownedShipIds: payload.ownedShipIds.slice(),
        activeAmmoId,
        rsbReturnAmmoId,
        ammo: ammoRecord,
        upgrades: Object.assign({}, payload.upgrades),
        modules: moduleInv.items,
        moduleLoadouts,
        nextModuleUid: moduleInv.nextUid,
        equipment: equipmentInv.items,
        equipmentLoadouts,
        nextEquipmentUid: equipmentInv.nextUid,
        missions: Missions.normalize(payload.missions),
        stats: Achievements.normalizeStats(payload.stats),
        achievements: Achievements.normalizeState(payload.achievements),
        player: {
          x: Math.round(payload.player.x * 10) / 10,
          y: Math.round(payload.player.y * 10) / 10,
          hull: Math.round(payload.player.hull * 10) / 10,
          shield: Math.round(payload.player.shield * 10) / 10
        },
        droneMode,
        settings: {
          audio: !!payload.settings.audio,
          audioVolume: Math.round(safeNumber(payload.settings.audioVolume, 100, 0, 100)),
          haptics: !!payload.settings.haptics,
          joystickSize: C.CONTROL_SETTINGS.joystickSizes.includes(payload.settings.joystickSize)
            ? payload.settings.joystickSize
            : C.CONTROL_SETTINGS.defaultJoystickSize,
          leftHanded: payload.settings.leftHanded === true
        }
      };
      store.setItem(SAVE_KEY, JSON.stringify(record));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function clear() {
    const store = getLocalStorage();
    if (!store) return false;
    try {
      store.removeItem(SAVE_KEY);
      canWrite = true;
      return true;
    } catch (_err) {
      return false;
    }
  }

  NS.Storage = {
    SAVE_KEY,
    SAVE_VERSION,
    defaultSave,
    load,
    save,
    clear
  };
})(window);
