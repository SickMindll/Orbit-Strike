(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;
  const Storage = NS.Storage;
  const Audio = NS.Audio;
  const Renderer = NS.Renderer;
  const Missions = NS.Missions;
  const Achievements = NS.Achievements;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function rand(lo, hi) {
    return lo + Math.random() * (hi - lo);
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  function angleDiff(a, b) {
    return Math.atan2(Math.sin(a - b), Math.cos(a - b));
  }

  class OrbitGame {
    constructor(canvas, minimapCanvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.minimapCanvas = minimapCanvas;
      this.miniCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;
      this.cb = callbacks || {};

      this.viewW = window.innerWidth;
      this.viewH = window.innerHeight;
      this.dpr = 1;

      const loaded = Storage.load();
      this.hasExistingSave = loaded.hasExisting;
      const s = loaded.data;

      const loadedModules = Array.isArray(s.modules)
        ? s.modules.map((m) => (m.locked === true
          ? { uid: m.uid, id: m.id, rarity: m.rarity, locked: true }
          : { uid: m.uid, id: m.id, rarity: m.rarity }))
        : [];
      const loadedLoadouts = {};
      for (const sid of C.ALL_SHIP_ORDER) {
        const slots = Math.max(0, C.SHIPS[sid].moduleSlots || 0);
        const srcRow = s.moduleLoadouts && Array.isArray(s.moduleLoadouts[sid]) ? s.moduleLoadouts[sid] : [];
        loadedLoadouts[sid] = Array.from({ length: slots }, (_, i) => (srcRow[i] != null ? srcRow[i] : null));
      }
      const startingModules = C.resolveLoadout(loadedLoadouts, s.activeShipId, loadedModules);
      const loadedNextModuleUid = Math.max(
        Math.floor(Number(s.nextModuleUid) || 1),
        ...loadedModules.map((m) => (Number(m.uid) || 0) + 1)
      );
      const loadedEquipment = Array.isArray(s.equipment)
        ? s.equipment.map((m) => (m.locked === true
          ? { uid: m.uid, id: m.id, locked: true }
          : { uid: m.uid, id: m.id }))
        : [];
      const loadedEquipmentLoadouts = {};
      for (const sid of C.ALL_SHIP_ORDER) {
        const src = s.equipmentLoadouts && typeof s.equipmentLoadouts[sid] === "object" && s.equipmentLoadouts[sid]
          ? s.equipmentLoadouts[sid]
          : {};
        loadedEquipmentLoadouts[sid] = {
          weapon: src.weapon != null ? src.weapon : null,
          shield: src.shield != null ? src.shield : null,
          rocket: src.rocket != null ? src.rocket : null
        };
      }
      const startingEquipment = C.resolveEquipmentLoadout(
        loadedEquipmentLoadouts,
        s.activeShipId,
        loadedEquipment
      );
      const loadedNextEquipmentUid = Math.max(
        Math.floor(Number(s.nextEquipmentUid) || 1),
        ...loadedEquipment.map((m) => (Number(m.uid) || 0) + 1)
      );

      this.state = {
        mode: "title", // "title" | "playing"
        paused: false,
        time: 0,
        sectorId: s.sectorId || C.WORLD.defaultSectorId,
        pilotName: C.sanitizePilotName(s.pilotName),
        camX: C.WORLD.baseX - this.viewW / (C.WORLD.cameraZoom || 1) / 2,
        camY: C.WORLD.baseY - this.viewH / (C.WORLD.cameraZoom || 1) / 2,
        credits: s.credits,
        aetherium: s.aetherium || 0,
        xp: s.xp,
        kills: s.kills,
        level: C.getLevelInfo(s.xp).level,
        activeShipId: s.activeShipId,
        ownedShipIds: s.ownedShipIds.slice(),
        activeAmmoId: s.activeAmmoId || C.DEFAULT_AMMO_ID,
        rsbReturnAmmoId: s.rsbReturnAmmoId || null,
        ammo: Object.assign({ x2: 0, x3: 0, x4: 0, x6: 0, sab: 0 }, s.ammo),
        upgrades: Object.assign({}, s.upgrades),
        droneMode: s.droneMode === "collect" || s.droneMode === "repair" ? s.droneMode : "combat",
        modules: loadedModules,
        moduleLoadouts: loadedLoadouts,
        nextModuleUid: loadedNextModuleUid,
        equipment: loadedEquipment,
        equipmentLoadouts: loadedEquipmentLoadouts,
        nextEquipmentUid: loadedNextEquipmentUid,
        missions: Missions.normalize(s.missions),
        career: Achievements.normalizeStats(s.stats),
        achievements: Achievements.normalizeState(s.achievements),
        settings: {
          audio: s.settings.audio !== false,
          audioVolume: Number.isFinite(Number(s.settings.audioVolume))
            ? Math.round(clamp(Number(s.settings.audioVolume), 0, 100))
            : 100,
          haptics: s.settings.haptics !== false,
          joystickSize: C.CONTROL_SETTINGS.joystickSizes.includes(s.settings.joystickSize)
            ? s.settings.joystickSize
            : C.CONTROL_SETTINGS.defaultJoystickSize,
          leftHanded: s.settings.leftHanded === true
        },
        stats: C.computeShipStats(s.activeShipId, s.upgrades, startingModules, startingEquipment),
        player: {
          x: s.player.x,
          y: s.player.y,
          vx: 0,
          vy: 0,
          angle: -Math.PI / 2,
          hull: s.player.hull,
          shield: s.player.shield,
          dead: false,
          hitFlash: 0,
          shieldFlash: 0
        },
        rift: {
          active: false,
          over: false,
          finalised: false,
          wave: 0,
          cleared: 0,
          waveTotal: 0,
          bossWave: false,
          bossTypeId: null,
          phase: "idle",
          intermission: 0,
          score: 0,
          kills: 0,
          elapsed: 0,
          bestScore: s.stats.riftBestScore || 0,
          bestWave: s.stats.riftBestWave || 0,
          prevBestScore: s.stats.riftBestScore || 0,
          newBest: false,
          origin: null,
          banner: "",
          bannerTimer: 0
        },
        drone: {
          x: s.player.x,
          y: s.player.y,
          angle: -Math.PI / 2,
          cooldown: 0.45,
          fireFlash: 0,
          active: false,
          fetching: false,
          fetchKind: null,
          fetchX: 0,
          fetchY: 0,
          repairing: false
        },
        hazard: {
          type: null,
          phase: "idle",
          timer: 8,
          duration: 0,
          tick: 0,
          index: 0,
          banner: "",
          flash: 0
        },
        hazards: [],
        inSafeZone: false,
        inCombat: false,
        activeGate: null,
        warpFlash: 0,
        warpColor: null,
        lastDamageAt: -99,
        lastCombatAt: -99,
        dest: null,
        target: null,
        firing: false,
        fireClock: 0,
        boostTimer: 0,
        boostCooldown: 0,
        rocketCooldown: 0,
        autoRocketTimer: 0,
        rsbCooldown: 0,
        invulnTimer: 0,
        respawnTimer: 0,
        aim: { active: false, angle: -Math.PI / 2, candidate: null, fade: 0 },
        enemies: [],
        ores: [],
        cargoBoxes: [],
        moduleDrops: [],
        beams: [],
        telegraphs: [],
        rockets: [],
        particles: [],
        shockwaves: [],
        floaters: [],
        hitMarkers: [],
        killFeed: [],
        killFeedSeq: 0,
        vitalWarn: { hullClock: 0, shieldClock: 0 }
      };

      Audio.setVolume(
        Number.isFinite(Number(this.state.settings.audioVolume))
          ? this.state.settings.audioVolume
          : 100
      );
      Audio.setEnabled(this.state.settings.audio);
      Achievements.markSector(this.state.career, this.state.sectorId);
      Achievements.syncAnnounced(this.state.achievements, this.getAchievementEntries());

      this.input = {
        joyX: 0,
        joyY: 0,
        keys: {}
      };

      this.npcSerial = 0;
      this.rafId = null;
      this.saveDisabled = false;
      this.lastFrame = 0;
      this.uiTimer = 0;
      this.saveTimer = 0;
      this.miniTimer = 0;
      this.lastSavedX = s.player.x;
      this.lastSavedY = s.player.y;
      this.cycleIndex = 0;
      this.sectorEpoch = 0;
      this.prevGateId = null;

      this.populateSector(this.state.sectorId);
      this.resize();
      if (this.state.player.hull <= 0) {
        this.state.sectorId = C.WORLD.defaultSectorId;
        this.populateSector(this.state.sectorId);
        this.state.player.hull = this.state.stats.maxHull;
        this.state.player.shield = this.state.stats.maxShield;
        this.state.player.x = C.WORLD.baseX;
        this.state.player.y = C.WORLD.baseY + 95;
      }
      this.snapCamera();
      this.resetDronePosition();
    }

    resetDronePosition() {
      const s = this.state;
      if (!s || !s.player || !s.drone) return;
      const p = s.player;
      const a = Number.isFinite(p.angle) ? p.angle : -Math.PI / 2;
      const side = C.DRONE.sideOffset;
      const trail = C.DRONE.trailOffset;
      const d = s.drone;
      d.x = clamp(p.x - Math.cos(a) * trail - Math.sin(a) * side, 18, C.WORLD.width - 18);
      d.y = clamp(p.y - Math.sin(a) * trail + Math.cos(a) * side, 18, C.WORLD.height - 18);
      d.angle = a;
      d.cooldown = 0.45;
      d.fireFlash = 0;
      d.active = !!s.stats.droneActive;
      d.fetching = false;
      d.fetchKind = null;
      d.fetchX = 0;
      d.fetchY = 0;
      d.repairing = false;
    }

    resetHazards(delay) {
      const s = this.state;
      if (!s) return;
      if (Array.isArray(s.hazards)) s.hazards.length = 0;
      const wait = Number.isFinite(delay) ? delay : rand(6.5, 10.5);
      s.hazard = {
        type: null,
        phase: "idle",
        timer: Math.max(0.5, wait),
        duration: 0,
        tick: 0,
        index: s.hazard && Number.isFinite(s.hazard.index) ? s.hazard.index : 0,
        banner: "",
        flash: 0
      };
    }

    spawnMeteor(sector, p) {
      const s = this.state;
      if (!s || !p || s.hazards.length >= 96) return;
      const def = C.HAZARDS.meteor;
      const ang = rand(0, Math.PI * 2);
      const radius = rand(42, 250);
      let tx = clamp(p.x + Math.cos(ang) * radius, 90, C.WORLD.width - 90);
      let ty = clamp(p.y + Math.sin(ang) * radius, 90, C.WORLD.height - 90);
      if (sector.hasBase && dist(tx, ty, C.WORLD.baseX, C.WORLD.baseY) < C.WORLD.safeRadius + 30) return;
      const fallAngle = rand(0, Math.PI * 2);
      const fallDist = rand(340, 500);
      const sx = clamp(tx + Math.cos(fallAngle) * fallDist, 20, C.WORLD.width - 20);
      const sy = clamp(ty + Math.sin(fallAngle) * fallDist, 20, C.WORLD.height - 20);
      const size = rand(11, 16);
      s.hazards.push({
        kind: "meteor",
        sx,
        sy,
        x: sx,
        y: sy,
        tx,
        ty,
        size,
        life: 1.15,
        maxLife: 1.15,
        color: def.color,
        accent: def.accent
      });
    }

    spawnIonStrike(sector, p) {
      const s = this.state;
      if (!s || !p || s.hazards.length >= 96) return;
      const def = C.HAZARDS.ion;
      const ang = rand(0, Math.PI * 2);
      const radius = rand(35, 285);
      let x = clamp(p.x + Math.cos(ang) * radius, 80, C.WORLD.width - 80);
      let y = clamp(p.y + Math.sin(ang) * radius, 80, C.WORLD.height - 80);
      if (sector.hasBase && dist(x, y, C.WORLD.baseX, C.WORLD.baseY) < C.WORLD.safeRadius + 24) return;
      s.hazards.push({
        kind: "ion",
        x,
        y,
        radius: rand(54, 68),
        life: 0.85,
        maxLife: 0.85,
        color: def.color,
        accent: def.accent
      });
    }

    spawnFlareStrike(sector, p) {
      const s = this.state;
      if (!s || !p || s.hazards.length >= 96) return;
      const def = C.HAZARDS.flare;
      const ang = rand(0, Math.PI * 2);
      const radius = rand(55, 310);
      const x = clamp(p.x + Math.cos(ang) * radius, 90, C.WORLD.width - 90);
      const y = clamp(p.y + Math.sin(ang) * radius, 90, C.WORLD.height - 90);
      if (sector.hasBase && dist(x, y, C.WORLD.baseX, C.WORLD.baseY) < C.WORLD.safeRadius + 30) return;
      s.hazards.push({
        kind: "flare",
        x,
        y,
        radius: rand(64, 82),
        life: 1.05,
        maxLife: 1.05,
        color: def.color,
        accent: def.accent
      });
      this.emitParticles(x, y, 4, def.color, 10, 36, 0.45, 2.2);
    }

    spawnVoidWell(sector, p) {
      const s = this.state;
      if (!s || !p || s.hazards.length >= 96) return;
      const def = C.HAZARDS.void;
      const ang = rand(0, Math.PI * 2);
      const radius = rand(60, 300);
      const x = clamp(p.x + Math.cos(ang) * radius, 90, C.WORLD.width - 90);
      const y = clamp(p.y + Math.sin(ang) * radius, 90, C.WORLD.height - 90);
      if (sector.hasBase && dist(x, y, C.WORLD.baseX, C.WORLD.baseY) < C.WORLD.safeRadius + 30) return;
      s.hazards.push({
        kind: "void",
        x,
        y,
        radius: rand(64, 82),
        life: 1.1,
        maxLife: 1.1,
        color: def.color,
        accent: def.accent
      });
      this.emitParticles(x, y, 4, def.color, 10, 36, 0.45, 2.2);
    }

    spawnShardBurst(sector, p) {
      const s = this.state;
      if (!s || !p || s.hazards.length >= 88) return;
      const def = C.HAZARDS.shard;
      const side = rand(0, Math.PI * 2);
      const ox = clamp(p.x + Math.cos(side) * 360, 70, C.WORLD.width - 70);
      const oy = clamp(p.y + Math.sin(side) * 360, 70, C.WORLD.height - 70);
      if (sector.hasBase && dist(ox, oy, C.WORLD.baseX, C.WORLD.baseY) < C.WORLD.safeRadius + 40) return;
      const aim = Math.atan2(p.y - oy, p.x - ox);
      const count = 7;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.15;
        const ang = aim + spread;
        const speed = rand(168, 208);
        s.hazards.push({
          kind: "shard",
          x: ox,
          y: oy,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          angle: ang,
          radius: 7,
          life: 3.3,
          maxLife: 3.3,
          color: def.color,
          accent: def.accent
        });
      }
      this.emitParticles(ox, oy, 12, def.color, 30, 140, 0.35, 2.6);
    }

    impactHazard(h) {
      const s = this.state;
      const p = s.player;
      if (!h) return;
      if (h.kind === "meteor") {
        const def = C.HAZARDS.meteor;
        this.emitShockwave(h.tx, h.ty, 8, h.size * 4.4, h.color, 0.5);
        this.emitParticles(h.tx, h.ty, 16, h.accent, 40, 210, 0.55, 3.2);
        this.haptic(18);
        if (!p.dead && !s.inSafeZone && s.invulnTimer <= 0) {
          const hitR = h.size * 3.3 + s.stats.ship.radius * 0.5;
          if (dist(p.x, p.y, h.tx, h.ty) <= hitR) {
            this.damagePlayer(Math.max(1, Math.round(def.damage * rand(0.9, 1.15))));
          }
        }
        for (const e of s.enemies.slice()) {
          if (dist(e.x, e.y, h.tx, h.ty) <= h.size * 3.3 + e.type.radius) {
            this.applyDamageToEnemy(e, 26, false, h.color, "hazard");
          }
        }
      } else if (h.kind === "ion") {
        const def = C.HAZARDS.ion;
        this.emitShockwave(h.x, h.y, 6, h.radius * 2.1, h.color, 0.45);
        this.emitParticles(h.x, h.y, 14, h.accent, 50, 190, 0.4, 2.8);
        this.haptic(16);
        if (!p.dead && !s.inSafeZone && s.invulnTimer <= 0) {
          if (dist(p.x, p.y, h.x, h.y) <= h.radius + s.stats.ship.radius * 0.4) {
            s.boostTimer = 0;
            this.emitFloater(p.x, p.y - 30, "ION DISRUPT", h.color);
            this.damagePlayer(Math.max(1, Math.round(def.damage * rand(0.9, 1.2))));
          }
        }
      } else if (h.kind === "flare") {
        const def = C.HAZARDS.flare;
        const radius = Math.max(24, h.radius || 70);
        this.emitShockwave(h.x, h.y, radius * 0.45, radius * 1.9, h.color, 0.55);
        this.emitParticles(h.x, h.y, 22, h.accent, 60, 300, 0.65, 3.4);
        this.emitParticles(h.x, h.y, 10, h.color, 40, 200, 0.5, 3.0);
        this.haptic(26);
        if (!p.dead && !s.inSafeZone && s.invulnTimer <= 0) {
          if (dist(p.x, p.y, h.x, h.y) <= radius + s.stats.ship.radius * 0.45) {
            s.boostTimer = 0;
            s.boostCooldown = Math.max(s.boostCooldown, 2.4);
            this.emitFloater(p.x, p.y - 30, "SYSTEM OVERHEAT", h.color);
            this.damagePlayer(Math.max(1, Math.round(def.damage * rand(0.95, 1.2))));
          }
        }
        for (const e of s.enemies.slice()) {
          if (dist(e.x, e.y, h.x, h.y) <= radius * 0.9 + e.type.radius) {
            this.applyDamageToEnemy(e, 18, false, h.color, "hazard");
          }
        }
      } else if (h.kind === "void") {
        const def = C.HAZARDS.void;
        const radius = Math.max(28, h.radius || 70);
        this.emitShockwave(h.x, h.y, radius * 0.45, radius * 1.9, h.color, 0.55);
        this.emitParticles(h.x, h.y, 22, h.accent, 60, 300, 0.65, 3.4);
        this.emitParticles(h.x, h.y, 10, h.color, 40, 200, 0.5, 3.0);
        this.haptic(24);
        if (!p.dead && !s.inSafeZone && s.invulnTimer <= 0) {
          if (dist(p.x, p.y, h.x, h.y) <= radius + s.stats.ship.radius * 0.45) {
            this.emitFloater(p.x, p.y - 30, "GRAVITY CRUSH", h.color);
            this.damagePlayer(Math.max(1, Math.round(def.damage * rand(0.95, 1.2))));
          }
        }
        for (const e of s.enemies.slice()) {
          if (dist(e.x, e.y, h.x, h.y) <= radius * 0.9 + e.type.radius) {
            this.applyDamageToEnemy(e, 20, false, h.color, "hazard");
          }
        }
      }
    }

    updateHazards(dt) {
      const s = this.state;
      if (!s) return;
      const p = s.player;
      if (s.rift && s.rift.active) {
        if (s.hazards.length) s.hazards.length = 0;
        if (s.hazard && s.hazard.phase !== "idle") {
          s.hazard.type = null;
          s.hazard.phase = "idle";
          s.hazard.banner = "";
        }
        return;
      }
      const hz = s.hazard;
      if (hz && hz.flash > 0) hz.flash = Math.max(0, hz.flash - dt);

      for (let i = s.hazards.length - 1; i >= 0; i--) {
        const h = s.hazards[i];
        if (h.kind === "meteor") {
          h.life -= dt;
          const t = clamp(1 - h.life / h.maxLife, 0, 1);
          h.x = h.sx + (h.tx - h.sx) * t;
          h.y = h.sy + (h.ty - h.sy) * t;
          if (h.life <= 0) {
            s.hazards.splice(i, 1);
            this.impactHazard(h);
          }
        } else if (h.kind === "ion") {
          h.life -= dt;
          if (h.life <= 0) {
            s.hazards.splice(i, 1);
            this.impactHazard(h);
          }
        } else if (h.kind === "flare") {
          h.life -= dt;
          if (h.life <= 0) {
            s.hazards.splice(i, 1);
            this.impactHazard(h);
          }
        } else if (h.kind === "void") {
          h.life -= dt;
          if (!p.dead && !s.inSafeZone && s.invulnTimer <= 0) {
            const dx = h.x - p.x;
            const dy = h.y - p.y;
            const d = Math.hypot(dx, dy);
            const pullR = (h.radius || 70) * 3.2;
            if (d > 1 && d < pullR) {
              const force = (1 - d / pullR) * 210 * dt;
              p.x = clamp(p.x + (dx / d) * force, C.WORLD.edgePadding, C.WORLD.width - C.WORLD.edgePadding);
              p.y = clamp(p.y + (dy / d) * force, C.WORLD.edgePadding, C.WORLD.height - C.WORLD.edgePadding);
            }
          }
          if (h.life <= 0) {
            s.hazards.splice(i, 1);
            this.impactHazard(h);
          }
        } else if (h.kind === "shard") {
          h.life -= dt;
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          if (Math.random() < dt * 9) {
            this.emitParticles(h.x, h.y, 1, h.color, 8, 32, 0.22, 2.0);
          }
          let remove = h.life <= 0 || h.x < 30 || h.y < 30 || h.x > C.WORLD.width - 30 || h.y > C.WORLD.height - 30;
          if (!remove && !p.dead && !s.inSafeZone && s.invulnTimer <= 0) {
            if (dist(p.x, p.y, h.x, h.y) <= h.radius + s.stats.ship.radius * 0.55) {
              const def = C.HAZARDS.shard;
              this.damagePlayer(Math.max(1, Math.round(def.damage * rand(0.9, 1.15))));
              this.emitParticles(h.x, h.y, 10, h.accent, 40, 150, 0.35, 2.4);
              remove = true;
            }
          }
          if (remove) s.hazards.splice(i, 1);
        }
      }

      const sector = this.getCurrentSector();
      const list = (sector && sector.hazards) || [];
      if (!list.length) {
        hz.phase = "idle";
        hz.type = null;
        hz.banner = "";
        return;
      }
      if (p.dead) {
        if (hz.phase !== "idle") {
          hz.phase = "idle";
          hz.type = null;
          hz.banner = "";
          hz.timer = rand(25, 40);
        }
        return;
      }
      if (hz.phase === "idle") {
        hz.timer -= dt;
        if (hz.timer <= 0) {
          const type = list[hz.index % list.length];
          const def = C.HAZARDS[type];
          hz.index = (hz.index + 1) % list.length;
          if (!def) {
            hz.timer = 35;
            return;
          }
          hz.type = type;
          hz.phase = "warn";
          hz.timer = def.warnTime;
          hz.duration = def.duration;
          hz.banner = def.warning;
          hz.flash = 0.35;
          this.toast(`${def.warning} · SECTOR HAZARD`, def.tone || "danger");
          this.haptic(def.id === "shard" ? 38 : 30);
          if (Audio.hazardAlert) Audio.hazardAlert(type);
        }
        return;
      }
      const def = C.HAZARDS[hz.type];
      if (!def) {
        hz.phase = "idle";
        hz.type = null;
        hz.banner = "";
        hz.timer = 35;
        return;
      }
      hz.timer -= dt;
      if (hz.phase === "warn") {
        if (hz.timer <= 0) {
          hz.phase = "active";
          hz.timer = def.duration;
          hz.duration = def.duration;
          hz.tick = 0.12;
          hz.banner = def.activeLabel;
          hz.flash = 0.3;
          this.toast(`${def.activeLabel} · TAKE COVER OR DODGE`, def.tone || "danger");
        }
        return;
      }
      if (hz.phase === "active") {
        hz.tick -= dt;
        if (hz.tick <= 0) {
          if (hz.type === "meteor") {
            hz.tick = rand(0.22, 0.36);
            this.spawnMeteor(sector, p);
          } else if (hz.type === "ion") {
            hz.tick = rand(0.48, 0.72);
            this.spawnIonStrike(sector, p);
          } else if (hz.type === "shard") {
            hz.tick = rand(0.9, 1.25);
            this.spawnShardBurst(sector, p);
          } else if (hz.type === "flare") {
            hz.tick = rand(0.72, 1.0);
            this.spawnFlareStrike(sector, p);
          } else if (hz.type === "void") {
            hz.tick = rand(0.78, 1.08);
            this.spawnVoidWell(sector, p);
          } else {
            hz.tick = 0.5;
          }
        }
        if (hz.timer <= 0) {
          hz.phase = "idle";
          hz.type = null;
          hz.banner = "";
          hz.duration = 0;
          hz.timer = rand(def.cooldownMin, def.cooldownMax);
        }
      }
    }

    getCurrentSector() {
      if (this.state.rift && this.state.rift.active) return C.RIFT_ARENA;
      return C.getSector(this.state.sectorId);
    }

    captureRiftOrigin() {
      const s = this.state;
      return {
        sectorId: s.sectorId,
        x: s.player.x,
        y: s.player.y,
        hull: Math.max(1, s.player.hull),
        shield: Math.max(0, s.player.shield)
      };
    }

    startRiftTrial() {
      const s = this.state;
      const priorOrigin = s.rift && s.rift.active && s.rift.origin ? s.rift.origin : null;
      const origin = priorOrigin || this.captureRiftOrigin();
      const prevBest = s.career.riftBestScore || 0;
      this.sectorEpoch += 1;
      s.mode = "playing";
      s.paused = false;
      s.rift = {
        active: true,
        over: false,
        finalised: false,
        wave: 0,
        cleared: 0,
        waveTotal: 0,
        bossWave: false,
        bossTypeId: null,
        phase: "intro",
        intermission: C.RIFT.introSeconds,
        score: 0,
        kills: 0,
        elapsed: 0,
        bestScore: prevBest,
        bestWave: s.career.riftBestWave || 0,
        prevBestScore: prevBest,
        newBest: false,
        origin,
        banner: "RIFT TRIALS",
        bannerTimer: 2.0
      };
      s.enemies.length = 0;
      s.ores.length = 0;
      s.cargoBoxes.length = 0;
      s.moduleDrops.length = 0;
      s.beams.length = 0;
      s.telegraphs.length = 0;
      s.rockets.length = 0;
      s.particles.length = 0;
      s.shockwaves.length = 0;
      s.floaters.length = 0;
      if (Array.isArray(s.hitMarkers)) s.hitMarkers.length = 0; else s.hitMarkers = [];
      if (Array.isArray(s.killFeed)) s.killFeed.length = 0; else s.killFeed = [];
      s.vitalWarn = { hullClock: 0, shieldClock: 0 };
      if (Array.isArray(s.hazards)) s.hazards.length = 0;
      s.hazard = { type: null, phase: "idle", timer: 999, duration: 0, tick: 0, index: 0, banner: "", flash: 0 };
      s.target = null;
      s.firing = false;
      s.dest = null;
      s.activeGate = null;
      s.aim.active = false;
      s.aim.candidate = null;
      s.aim.fade = 0;
      this.prevGateId = null;
      s.boostTimer = 0;
      s.boostCooldown = 0;
      s.rocketCooldown = 0;
      s.rsbCooldown = 0;
      s.fireClock = 0;
      s.respawnTimer = 0;
      s.invulnTimer = 2.4;
      s.lastDamageAt = s.time - 10;
      s.lastCombatAt = s.time - 10;
      const p = s.player;
      p.x = C.WORLD.baseX;
      p.y = C.WORLD.baseY;
      p.vx = 0;
      p.vy = 0;
      p.angle = -Math.PI / 2;
      p.dead = false;
      p.hull = s.stats.maxHull;
      p.shield = s.stats.maxShield;
      p.hitFlash = 0;
      p.shieldFlash = 0;
      this.resetDronePosition();
      s.warpFlash = 0.95;
      s.warpColor = "#d8a7ff";
      this.snapCamera();
      this.emitShockwave(p.x, p.y, 16, 190, "#d8a7ff", 0.75);
      this.emitParticles(p.x, p.y, 22, "#c79bff", 60, 240, 0.6, 3.6);
      Audio.jumpWarp();
      this.haptic(40);
      this.toast("RIFT TRIALS · SURVIVE THE ENDLESS WAVES", "cyan");
      this.notifyHud();
      return s.rift;
    }

    finalizeRiftTrial() {
      const s = this.state;
      const r = s.rift;
      if (!r || !r.active || r.finalised) return;
      r.finalised = true;
      Achievements.recordRiftRun(s.career, r.score, r.cleared);
      r.bestScore = s.career.riftBestScore;
      r.bestWave = s.career.riftBestWave;
      if (r.score > r.prevBestScore) r.newBest = true;
      this.refreshAchievements();
      this.saveNow();
    }

    finishRiftTrial() {
      const s = this.state;
      const r = s.rift;
      if (!r || !r.active) return;
      r.over = true;
      r.phase = "over";
      this.finalizeRiftTrial();
      this.notifyHud();
    }

    leaveRiftTrial(restoreOrigin) {
      const s = this.state;
      const r = s.rift;
      if (!r || !r.active) return false;
      this.finalizeRiftTrial();
      const origin = r.origin;
      s.paused = false;
      s.rift = {
        active: false,
        over: false,
        finalised: true,
        wave: 0,
        cleared: 0,
        waveTotal: 0,
        bossWave: false,
        bossTypeId: null,
        phase: "idle",
        intermission: 0,
        score: 0,
        kills: 0,
        elapsed: 0,
        bestScore: s.career.riftBestScore || 0,
        bestWave: s.career.riftBestWave || 0,
        prevBestScore: s.career.riftBestScore || 0,
        newBest: false,
        origin: null,
        banner: "",
        bannerTimer: 0
      };
      this.sectorEpoch += 1;
      s.enemies.length = 0;
      s.ores.length = 0;
      s.cargoBoxes.length = 0;
      s.moduleDrops.length = 0;
      s.beams.length = 0;
      s.telegraphs.length = 0;
      s.rockets.length = 0;
      s.particles.length = 0;
      s.shockwaves.length = 0;
      s.floaters.length = 0;
      if (Array.isArray(s.hitMarkers)) s.hitMarkers.length = 0; else s.hitMarkers = [];
      if (Array.isArray(s.killFeed)) s.killFeed.length = 0; else s.killFeed = [];
      s.vitalWarn = { hullClock: 0, shieldClock: 0 };
      s.target = null;
      s.firing = false;
      s.dest = null;
      s.activeGate = null;
      this.prevGateId = null;
      const p = s.player;
      p.dead = false;
      p.vx = 0;
      p.vy = 0;
      p.hitFlash = 0;
      p.shieldFlash = 0;
      s.boostTimer = 0;
      s.boostCooldown = 0;
      s.rocketCooldown = 0;
      s.rsbCooldown = 0;
      s.respawnTimer = 0;
      if (restoreOrigin && origin && C.SECTORS[origin.sectorId]) {
        s.sectorId = origin.sectorId;
        this.populateSector(s.sectorId);
        p.x = origin.x;
        p.y = origin.y;
        p.hull = clamp(origin.hull, 1, s.stats.maxHull);
        p.shield = clamp(origin.shield, 0, s.stats.maxShield);
        this.toast(`RIFT TRIAL CLOSED · RETURNED TO ${s.sectorId}`, "cyan");
      } else {
        s.sectorId = C.WORLD.defaultSectorId;
        this.populateSector(s.sectorId);
        p.x = C.WORLD.baseX;
        p.y = C.WORLD.baseY + 95;
        p.hull = s.stats.maxHull;
        p.shield = s.stats.maxShield;
        this.toast("RIFT TRIAL CLOSED · RETURNED TO A-1 BASE", "cyan");
      }
      s.invulnTimer = 2.0;
      s.lastDamageAt = s.time - 10;
      s.lastCombatAt = s.time - 10;
      this.resetDronePosition();
      s.warpFlash = 0.8;
      s.warpColor = "#d8a7ff";
      this.snapCamera();
      this.emitShockwave(p.x, p.y, 12, 90, "#d8a7ff", 0.5);
      Audio.jumpWarp();
      this.haptic(30);
      this.saveNow();
      this.notifyHud();
      return true;
    }

    retryRiftTrial() {
      return this.startRiftTrial();
    }

    riftScale(wave) {
      const w = Math.max(1, Math.floor(Number(wave) || 1));
      return {
        hull: 1 + (w - 1) * C.RIFT.hullScale,
        shield: 1 + (w - 1) * C.RIFT.shieldScale,
        damage: Math.min(2.4, 1 + (w - 1) * C.RIFT.damageScale),
        speed: Math.min(1.32, 1 + (w - 1) * C.RIFT.speedScale)
      };
    }

    riftWaveCount(wave) {
      const w = Math.max(1, Math.floor(Number(wave) || 1));
      return Math.min(C.RIFT.maxEnemies, 2 + Math.ceil(w * 1.2));
    }

    riftBossTypeFor(wave) {
      const w = Math.max(1, Math.floor(Number(wave) || 1));
      const slot = Math.max(1, Math.floor(w / C.RIFT.bossEvery));
      const order = (C.RIFT.bossOrder || ["warden"]).filter((id) => C.NPC_TYPES[id]);
      if (!order.length) return "warden";
      return order[(slot - 1) % order.length];
    }

    riftPickEnemyType(wave) {
      const w = Math.max(1, Math.floor(Number(wave) || 1));
      const pool = [
        { id: "skimmer", minWave: 1, weight: Math.max(1, 6 - Math.floor(w / 4)) },
        { id: "corsair", minWave: 2, weight: 4 },
        { id: "viperion", minWave: 3, weight: 4 },
        { id: "sentinel", minWave: 4, weight: 3.5 },
        { id: "pyre", minWave: 5, weight: 2.4 },
        { id: "overlord", minWave: 6, weight: 2.5 },
        { id: "lancer", minWave: 7, weight: 2 },
        { id: "wraith", minWave: 8, weight: 1.8 },
        { id: "archon", minWave: 9, weight: 1.2 },
        { id: "aegis", minWave: 10, weight: 1.2 }
      ].filter((entry) => w >= entry.minWave && C.NPC_TYPES[entry.id]);
      const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
      let roll = Math.random() * total;
      for (const entry of pool) {
        roll -= entry.weight;
        if (roll <= 0) return entry.id;
      }
      return pool[0] ? pool[0].id : "skimmer";
    }

    riftSpawnPoint(index, total) {
      const p = this.state.player;
      const baseAngle = (index / Math.max(1, total)) * Math.PI * 2 + rand(-0.22, 0.22);
      for (let attempt = 0; attempt < 8; attempt++) {
        const angle = baseAngle + attempt * 0.83;
        const radius = attempt === 0 ? rand(480, 690) : rand(400, 780);
        const x = clamp(p.x + Math.cos(angle) * radius, 110, C.WORLD.width - 110);
        const y = clamp(p.y + Math.sin(angle) * radius, 110, C.WORLD.height - 110);
        if (dist(x, y, p.x, p.y) > 280) return { x, y };
      }
      const angle = baseAngle;
      return {
        x: clamp(p.x + Math.cos(angle) * 520, 110, C.WORLD.width - 110),
        y: clamp(p.y + Math.sin(angle) * 520, 110, C.WORLD.height - 110)
      };
    }

    riftEnemyScoreFor(type, isBoss, wave) {
      const w = Math.max(1, Math.floor(Number(wave) || 1));
      const base = (type.xp + type.credits * 0.4) * (isBoss ? C.RIFT.bossScoreMult : 1);
      return Math.max(35, Math.round(base * (1 + (w - 1) * 0.16)));
    }

    spawnRiftEnemy(typeId, wave, opts) {
      const t = C.NPC_TYPES[typeId];
      if (!t) return null;
      const o = opts || {};
      const isBoss = !!(o.boss || t.boss);
      const w = Math.max(1, Math.floor(Number(wave) || 1));
      const scale = this.riftScale(w);
      let hullMult = scale.hull;
      let shieldMult = scale.shield;
      if (isBoss) {
        const bossIndex = Math.max(0, Math.floor((w - C.RIFT.bossEvery) / C.RIFT.bossEvery));
        const bossHp = 0.26 + bossIndex * 0.07;
        hullMult = bossHp;
        shieldMult = bossHp * 0.82;
      }
      const total = o.total || this.state.rift.waveTotal || 1;
      const pos = this.riftSpawnPoint(o.index || 0, total);
      const maxHull = Math.max(1, Math.round(t.hull * hullMult));
      const maxShield = Math.max(0, Math.round(t.shield * shieldMult));
      const npc = {
        id: ++this.npcSerial,
        type: t,
        x: pos.x,
        y: pos.y,
        tx: clamp(C.WORLD.baseX + rand(-460, 460), 100, C.WORLD.width - 100),
        ty: clamp(C.WORLD.baseY + rand(-460, 460), 100, C.WORLD.height - 100),
        angle: rand(0, Math.PI * 2),
        hull: maxHull,
        maxHull,
        shield: maxShield,
        maxShield,
        fireClock: rand(1.0, Math.max(1.5, t.fireRate)),
        lastHit: -99,
        hitFlash: 0,
        strafeDir: Math.random() < 0.5 ? -1 : 1,
        damageMult: scale.damage,
        speedMult: scale.speed,
        rift: true,
        riftWave: w
      };
      if (isBoss) {
        npc.isBoss = true;
        npc.phase = 1;
        npc.phaseFlash = 0;
        npc.salvoClock = rand(4.0, 5.6);
        npc.summonClock = rand(6.5, 8.5);
        npc.fireClock = rand(1.5, 2.2);
        npc.riftBoss = true;
      }
      this.state.enemies.push(npc);
      this.emitShockwave(pos.x, pos.y, 8, isBoss ? 150 : 72, isBoss ? "#ffd166" : "#b994ff", isBoss ? 0.65 : 0.4);
      this.emitParticles(pos.x, pos.y, isBoss ? 26 : 10, isBoss ? "#ffd166" : "#b994ff", 30, isBoss ? 220 : 130, 0.5, isBoss ? 3.6 : 2.6);
      return npc;
    }

    startRiftWave(wave) {
      const s = this.state;
      const r = s.rift;
      if (!r || !r.active || r.over) return false;
      const w = Math.max(1, Math.floor(Number(wave) || 1));
      r.wave = w;
      r.phase = "combat";
      r.intermission = 0;
      r.bossWave = w % C.RIFT.bossEvery === 0;
      r.bannerTimer = 1.9;
      s.enemies.length = 0;
      s.telegraphs.length = 0;
      s.rockets.length = 0;
      s.beams.length = 0;
      if (r.bossWave) {
        const bossTypeId = this.riftBossTypeFor(w);
        const bossType = C.NPC_TYPES[bossTypeId];
        r.bossTypeId = bossTypeId;
        const escortCount = Math.min(4, 1 + Math.floor((w - C.RIFT.bossEvery) / C.RIFT.bossEvery));
        const escorts = bossTypeId === "sovereign" ? ["pyre", "lancer"] : ["lancer", "sentinel"];
        r.waveTotal = 1 + escortCount;
        r.banner = `BOSS WAVE ${w}`;
        const boss = this.spawnRiftEnemy(bossTypeId, w, { boss: true, index: 0, total: r.waveTotal });
        for (let i = 0; i < escortCount; i++) {
          this.spawnRiftEnemy(escorts[i % escorts.length], w, {
            index: i + 1,
            total: r.waveTotal
          });
        }
        if (boss) boss.angle = Math.atan2(s.player.y - boss.y, s.player.x - boss.x);
        this.toast(`RIFT BOSS · ${bossType ? bossType.name.toUpperCase() : bossTypeId.toUpperCase()} · WAVE ${w}`, "danger");
        this.haptic(60);
      } else {
        r.bossTypeId = null;
        const count = this.riftWaveCount(w);
        r.waveTotal = count;
        r.banner = `WAVE ${w}`;
        for (let i = 0; i < count; i++) {
          this.spawnRiftEnemy(this.riftPickEnemyType(w), w, { index: i, total: count });
        }
        this.toast(`RIFT WAVE ${w} · ${count} HOSTILES`, "cyan");
        this.haptic(22);
      }
      this.emitShockwave(C.WORLD.baseX, C.WORLD.baseY, 24, 220, "#d8a7ff", 0.55);
      Audio.gateReady();
      this.notifyHud();
      return true;
    }

    completeRiftWave() {
      const s = this.state;
      const r = s.rift;
      if (!r || !r.active || r.over || r.phase !== "combat") return;
      r.cleared = Math.max(r.cleared, r.wave);
      const bonus = Math.round(C.RIFT.waveScoreBonus * r.wave * (r.bossWave ? 2 : 1));
      r.score += bonus;
      Achievements.recordRiftScore(s.career, r.score);
      Achievements.recordRiftWave(s.career, r.cleared);
      r.bestScore = s.career.riftBestScore;
      r.bestWave = s.career.riftBestWave;
      if (r.score > r.prevBestScore && !r.newBest) {
        r.newBest = true;
        this.toast("NEW RIFT HIGH SCORE", "gold");
      }
      const p = s.player;
      p.hull = Math.min(s.stats.maxHull, p.hull + s.stats.maxHull * 0.16);
      p.shield = Math.min(s.stats.maxShield, p.shield + s.stats.maxShield * 0.22);
      s.telegraphs.length = 0;
      s.rockets.length = 0;
      s.beams.length = 0;
      r.phase = "intermission";
      r.intermission = C.RIFT.intermissionSeconds;
      this.emitShockwave(p.x, p.y, 14, 120, "#d8a7ff", 0.6);
      this.emitFloater(p.x, p.y - 34, `WAVE ${r.wave} CLEARED · +${bonus} PTS`, "#e9c8ff");
      const bossType = r.bossWave && r.bossTypeId ? C.NPC_TYPES[r.bossTypeId] : null;
      const bossDown = r.bossWave ? ` · ${bossType ? bossType.name.toUpperCase() : "BOSS"} DOWN` : "";
      this.toast(`RIFT WAVE ${r.wave} CLEARED · +${bonus} SCORE${bossDown}`, "gold");
      Audio.missionClaim();
      this.haptic(46);
      this.refreshAchievements();
      this.saveNow();
      this.notifyHud();
    }

    updateRift(dt) {
      const s = this.state;
      const r = s.rift;
      if (!r || !r.active || r.over) return;
      r.elapsed += dt;
      if (r.bannerTimer > 0) r.bannerTimer = Math.max(0, r.bannerTimer - dt);
      if (r.phase === "intro" || r.phase === "intermission") {
        r.intermission = Math.max(0, r.intermission - dt);
        if (r.intermission <= 0) this.startRiftWave(r.wave + 1);
      }
    }

    getModuleByUid(uid) {
      const target = Number(uid);
      return this.state.modules.find((m) => m.uid === target) || null;
    }

    getActiveModuleItems() {
      return C.resolveLoadout(this.state.moduleLoadouts, this.state.activeShipId, this.state.modules);
    }

    getActiveEquipmentItems() {
      return C.resolveEquipmentLoadout(
        this.state.equipmentLoadouts,
        this.state.activeShipId,
        this.state.equipment
      );
    }

    getEquipmentByUid(uid) {
      const target = Number(uid);
      return this.state.equipment.find((m) => m.uid === target) || null;
    }

    refreshStatsAfterModuleChange() {
      const p = this.state.player;
      const old = this.state.stats;
      const hullRatio = old.maxHull > 0 ? clamp(p.hull / old.maxHull, 0, 1) : 1;
      const shieldRatio = old.maxShield > 0 ? clamp(p.shield / old.maxShield, 0, 1) : 0;
      this.state.stats = C.computeShipStats(
        this.state.activeShipId,
        this.state.upgrades,
        this.getActiveModuleItems(),
        this.getActiveEquipmentItems()
      );
      p.hull = Math.min(this.state.stats.maxHull, Math.max(1, Math.round(this.state.stats.maxHull * hullRatio)));
      p.shield = Math.min(this.state.stats.maxShield, Math.round(this.state.stats.maxShield * shieldRatio));
    }

    addAetherium(amount) {
      const add = Math.max(0, Math.floor(Number(amount) || 0));
      if (add <= 0) return 0;
      this.state.aetherium = Math.min(999999999, (this.state.aetherium || 0) + add);
      return add;
    }

    buyEquipment(equipmentId) {
      const def = C.EQUIPMENT[equipmentId];
      if (!def) {
        Audio.error();
        return { ok: false, message: "Equipment unavailable." };
      }
      if (this.state.equipment.length >= 60) {
        Audio.error();
        return { ok: false, message: "Arsenal inventory is full (60/60)." };
      }
      const currency = def.currency === "aetherium" ? "aetherium" : "credits";
      const balance = currency === "aetherium" ? this.state.aetherium : this.state.credits;
      if (balance < def.price) {
        Audio.error();
        const missing = def.price - balance;
        return {
          ok: false,
          message:
            currency === "aetherium"
              ? `Need ${missing.toLocaleString("en-US")} more AE for ${def.name}.`
              : `Need ${missing.toLocaleString("en-US")} more CR for ${def.name}.`
        };
      }
      if (currency === "aetherium") this.state.aetherium -= def.price;
      else this.state.credits -= def.price;
      const item = { uid: this.state.nextEquipmentUid++, id: def.id };
      this.state.equipment.push(item);
      Audio.purchase();
      this.haptic(26);
      this.toast(`EQUIPMENT BOUGHT · ${def.name.toUpperCase()}`, def.rarity === "legendary" ? "gold" : "cyan");
      this.saveNow();
      this.notifyHud();
      return {
        ok: true,
        item,
        message: `Bought ${def.name} for ${def.price.toLocaleString("en-US")} ${currency === "aetherium" ? "AE" : "CR"}.`
      };
    }

    equipEquipment(uid) {
      const item = this.getEquipmentByUid(uid);
      if (!item) {
        Audio.error();
        return { ok: false, message: "Equipment not found." };
      }
      const def = C.EQUIPMENT[item.id];
      if (!def) {
        Audio.error();
        return { ok: false, message: "Equipment unavailable." };
      }
      const shipId = this.state.activeShipId;
      const loadout = this.state.equipmentLoadouts[shipId];
      if (!loadout || !C.EQUIPMENT_SLOT_ORDER.includes(def.slot)) {
        Audio.error();
        return { ok: false, message: "This ship cannot mount that equipment." };
      }
      for (const sid of C.ALL_SHIP_ORDER) {
        const row = this.state.equipmentLoadouts[sid];
        if (!row) continue;
        for (const slot of C.EQUIPMENT_SLOT_ORDER) {
          if (row[slot] === item.uid) row[slot] = null;
        }
      }
      loadout[def.slot] = item.uid;
      this.refreshStatsAfterModuleChange();
      Audio.ammoSwitch();
      this.haptic(20);
      const rar = C.EQUIPMENT_RARITIES[def.rarity] || C.EQUIPMENT_RARITIES.common;
      this.toast(`EQUIPPED · ${rar.name.toUpperCase()} ${def.name.toUpperCase()}`, "cyan");
      this.saveNow();
      this.notifyHud();
      return {
        ok: true,
        message: `${def.name} mounted in ${C.EQUIPMENT_SLOTS[def.slot].name} slot on ${C.SHIPS[shipId].name}.`
      };
    }

    unequipEquipment(slot) {
      const shipId = this.state.activeShipId;
      const loadout = this.state.equipmentLoadouts[shipId];
      if (!loadout || !C.EQUIPMENT_SLOT_ORDER.includes(slot)) {
        Audio.error();
        return { ok: false, message: "Invalid equipment slot." };
      }
      if (loadout[slot] == null) {
        Audio.error();
        return { ok: false, message: "That equipment slot is already empty." };
      }
      const uid = loadout[slot];
      const item = this.getEquipmentByUid(uid);
      const def = item ? C.EQUIPMENT[item.id] : null;
      loadout[slot] = null;
      this.refreshStatsAfterModuleChange();
      Audio.uiClick();
      this.haptic(14);
      const message = def
        ? `${def.name} removed from ${C.SHIPS[shipId].name}'s ${C.EQUIPMENT_SLOTS[slot].label.toLowerCase()} slot.`
        : "Equipment removed.";
      this.toast(message.toUpperCase(), "cyan");
      this.saveNow();
      this.notifyHud();
      return { ok: true, message };
    }

    toggleEquipmentLock(uid) {
      const item = this.getEquipmentByUid(uid);
      if (!item) {
        Audio.error();
        return { ok: false, message: "Equipment not found." };
      }
      const locked = item.locked !== true;
      if (locked) item.locked = true;
      else delete item.locked;
      const def = C.EQUIPMENT[item.id];
      Audio.uiClick();
      this.haptic(14);
      this.saveNow();
      this.notifyHud();
      return {
        ok: true,
        locked,
        message: locked
          ? `${def.name} locked. It cannot be scrapped.`
          : `${def.name} unlocked.`
      };
    }

    scrapEquipment(uid) {
      const item = this.getEquipmentByUid(uid);
      if (!item) {
        Audio.error();
        return { ok: false, message: "Equipment not found." };
      }
      if (item.locked === true) {
        Audio.error();
        return { ok: false, message: "Unlock this equipment before scrapping it." };
      }
      for (const sid of C.ALL_SHIP_ORDER) {
        const row = this.state.equipmentLoadouts[sid];
        if (row && C.EQUIPMENT_SLOT_ORDER.some((slot) => row[slot] === item.uid)) {
          Audio.error();
          return { ok: false, message: "Unequip this equipment before scrapping it." };
        }
      }
      const def = C.EQUIPMENT[item.id];
      const scrap = C.getEquipmentScrapValue(def);
      if (!def || !scrap) {
        Audio.error();
        return { ok: false, message: "Equipment unavailable." };
      }
      const idx = this.state.equipment.indexOf(item);
      if (idx >= 0) this.state.equipment.splice(idx, 1);
      if (scrap.currency === "aetherium") {
        this.addAetherium(scrap.amount);
        Achievements.recordEarned(this.state.career, 0, 0, scrap.amount);
        Audio.purchase();
        this.haptic(24);
        this.toast(`SCRAPPED · +${scrap.amount.toLocaleString("en-US")} AE`, "gold");
        this.saveNow();
        this.notifyHud();
      } else {
        Audio.purchase();
        this.haptic(24);
        this.toast(`SCRAPPED · +${scrap.amount.toLocaleString("en-US")} CR`, "gold");
        this.addRewards(scrap.amount, 0);
        this.notifyHud();
      }
      return {
        ok: true,
        message: `Scrapped ${def.name} for ${scrap.amount.toLocaleString("en-US")} ${scrap.currency === "aetherium" ? "AE" : "CR"}.`,
        ...(scrap.currency === "aetherium" ? { aetherium: scrap.amount } : { credits: scrap.amount })
      };
    }

    moduleDropChance(typeId) {
      const base = {
        skimmer: 0.035,
        corsair: 0.055,
        viperion: 0.09,
        sentinel: 0.1,
        lancer: 0.17,
        overlord: 0.22,
        pyre: 0.27,
        archon: 0.36,
        wraith: 0.2,
        aegis: 0.32,
        warden: 1.0,
        sovereign: 1.0,
        reaper: 1.0
      }[typeId];
      if (!base) return 0;
      const idx = Math.max(0, C.SECTOR_ORDER.indexOf(this.state.sectorId));
      return Math.min(1, base * (1 + idx * 0.12));
    }

    rollModuleRarity(sectorId, minRarity) {
      const idx = Math.max(0, Math.min(5, C.SECTOR_ORDER.indexOf(sectorId || this.state.sectorId)));
      const tables = {
        common: [68, 58, 46, 33, 29, 24],
        rare: [24, 29, 33, 36, 34, 34],
        epic: [7, 11, 17, 22, 24, 25],
        legendary: [1, 2, 4, 8, 11, 14],
        mythical: [0, 0, 0, 1, 2, 3]
      };
      const minIdx = minRarity ? Math.max(0, C.MODULE_RARITY_ORDER.indexOf(minRarity)) : 0;
      const weights = C.MODULE_RARITY_ORDER.map((r, i) => (i < minIdx ? 0 : tables[r][idx]));
      const total = weights.reduce((a, b) => a + b, 0);
      let roll = Math.random() * total;
      for (let i = 0; i < weights.length; i++) {
        if (weights[i] <= 0) continue;
        roll -= weights[i];
        if (roll <= 0) return C.MODULE_RARITY_ORDER[i];
      }
      return C.MODULE_RARITY_ORDER[minIdx];
    }

    spawnModuleDrop(x, y, moduleId, rarity) {
      const id = C.MODULES[moduleId] ? moduleId : C.MODULE_ORDER[0];
      const rar = C.MODULE_RARITIES[rarity] ? rarity : "common";
      if (this.state.moduleDrops.length >= 24) this.state.moduleDrops.shift();
      const item = { uid: this.state.nextModuleUid++, id, rarity: rar };
      this.state.moduleDrops.push({
        x: clamp(x, 90, C.WORLD.width - 90),
        y: clamp(y, 90, C.WORLD.height - 90),
        item,
        phase: rand(0, Math.PI * 2),
        life: 60,
        magnetized: false
      });
      return item;
    }

    rollModuleDrop(e) {
      const typeId = e.type.id;
      const isBoss = !!e.isBoss;
      const chance = isBoss ? 1 : this.moduleDropChance(typeId);
      if (Math.random() >= chance) return null;
      const minRarity = isBoss ? "epic" : typeId === "archon" ? "rare" : null;
      const rarity = this.rollModuleRarity(this.state.sectorId, minRarity);
      const rollIndex = Math.floor(Math.random() * C.MODULE_ORDER.length) % C.MODULE_ORDER.length;
      const moduleId = C.MODULE_ORDER[Math.max(0, rollIndex)];
      return this.spawnModuleDrop(e.x + rand(-30, 30), e.y + rand(-30, 30), moduleId, rarity);
    }

    collectModuleDrop(drop, index) {
      const s = this.state;
      if (index >= 0 && index < s.moduleDrops.length) s.moduleDrops.splice(index, 1);
      const item = { uid: drop.item.uid, id: drop.item.id, rarity: drop.item.rarity };
      const def = C.MODULES[item.id];
      const rar = C.MODULE_RARITIES[item.rarity];
      if (!def || !rar) return false;
      if (s.modules.length >= 60) {
        const scrap = rar.scrap;
        this.addRewards(scrap, 0);
        this.pushFeedEntry("MODULE", `BAY FULL · SCRAPPED +${scrap.toLocaleString("en-US")} CR`, {
          kind: "module",
          tone: "cargo"
        });
        return false;
      }
      s.modules.push(item);
      Audio.pickupCargo();
      this.haptic(22);
      this.emitParticles(drop.x, drop.y, 12, rar.color, 30, 150, 0.5, 2.8);
      this.pushFeedEntry("MODULE", `${rar.name.toUpperCase()} ${def.name.toUpperCase()}`, {
        kind: "module",
        tone: `module-${item.rarity}`
      });
      this.saveNow();
      this.notifyHud();
      return true;
    }

    collectOrePickup(index) {
      const s = this.state;
      const ore = s.ores[index];
      if (!ore) return false;
      s.ores.splice(index, 1);
      const p = s.player;
      if (ore.type.shieldRestore > 0) {
        p.shield = Math.min(s.stats.maxShield, p.shield + s.stats.maxShield * ore.type.shieldRestore);
        Audio.pickupEnergy();
      } else {
        Audio.pickupOre();
      }
      this.haptic(12);
      Achievements.recordOre(this.state.career, ore.type.id);
      this.trackMissionEvent({ type: "ore", ore: ore.type.id, sector: this.state.sectorId });
      this.addRewards(ore.type.credits, ore.type.xp);
      this.pushFeedEntry(ore.type.label || ore.type.id.toUpperCase(), "", {
        kind: "ore",
        tone: `ore-${ore.type.id}`,
        mergeKey: `ore:${ore.type.id}`,
        credits: ore.type.credits,
        xp: ore.type.xp,
        suffix: ore.type.shieldRestore > 0 ? " · +SHD" : ""
      });
      this.refreshAchievements();
      const sector = this.getCurrentSector();
      const epoch = this.sectorEpoch;
      setTimeout(() => {
        if (this.sectorEpoch !== epoch) return;
        if (this.state.ores.length < sector.oreCount) this.spawnOre();
      }, 4500);
      return true;
    }

    collectCargoPickup(index) {
      const s = this.state;
      const box = s.cargoBoxes[index];
      if (!box) return false;
      s.cargoBoxes.splice(index, 1);
      Audio.pickupCargo();
      this.haptic(16);
      let ammoNote = "";
      if (box.bonusAmmo && C.AMMO_TYPES[box.bonusAmmo.id]) {
        const aid = box.bonusAmmo.id;
        const aqty = box.bonusAmmo.qty;
        s.ammo[aid] = Math.min(999999, (s.ammo[aid] || 0) + aqty);
        ammoNote = ` · +${aqty} ${C.AMMO_TYPES[aid].label}`;
      }
      Achievements.recordCargo(this.state.career);
      this.trackMissionEvent({ type: "cargo" });
      this.addRewards(box.credits, box.xp);
      this.pushFeedEntry("CARGO", `+${box.credits} CR · +${box.xp} XP${ammoNote}`, {
        kind: "cargo",
        tone: "cargo"
      });
      this.refreshAchievements();
      return true;
    }

    findDroneSalvage(x, y, range) {
      const s = this.state;
      if (!(range > 0)) return null;
      const scan = (list, kind) => {
        if (!Array.isArray(list)) return null;
        let best = null;
        let bestD = range;
        for (const obj of list) {
          if (!obj) continue;
          if (kind !== "ore" && obj.life !== undefined && obj.life <= 0) continue;
          const dd = dist(x, y, obj.x, obj.y);
          if (dd <= bestD) {
            bestD = dd;
            best = { kind, obj };
          }
        }
        return best;
      };
      return scan(s.moduleDrops, "module") || scan(s.cargoBoxes, "cargo") || scan(s.ores, "ore");
    }

    collectDroneSalvage(pickup) {
      const s = this.state;
      if (!pickup || !pickup.obj) return false;
      if (pickup.kind === "module") {
        const idx = s.moduleDrops.indexOf(pickup.obj);
        return idx >= 0 ? this.collectModuleDrop(pickup.obj, idx) : false;
      }
      if (pickup.kind === "cargo") {
        const idx = s.cargoBoxes.indexOf(pickup.obj);
        return idx >= 0 ? this.collectCargoPickup(idx) : false;
      }
      if (pickup.kind === "ore") {
        const idx = s.ores.indexOf(pickup.obj);
        return idx >= 0 ? this.collectOrePickup(idx) : false;
      }
      return false;
    }

    equipModule(uid, slot) {
      const item = this.getModuleByUid(uid);
      if (!item) {
        Audio.error();
        return { ok: false, message: "Module not found." };
      }
      const shipId = this.state.activeShipId;
      const loadout = this.state.moduleLoadouts[shipId];
      const slotIdx = Math.floor(Number(slot));
      if (!Array.isArray(loadout) || !Number.isFinite(slotIdx) || slotIdx < 0 || slotIdx >= loadout.length) {
        Audio.error();
        return { ok: false, message: `${C.SHIPS[shipId].name} has ${loadout ? loadout.length : 0} module slots.` };
      }
      for (const sid of C.ALL_SHIP_ORDER) {
        const row = this.state.moduleLoadouts[sid];
        if (!Array.isArray(row)) continue;
        for (let i = 0; i < row.length; i++) {
          if (row[i] === item.uid) row[i] = null;
        }
      }
      loadout[slotIdx] = item.uid;
      this.refreshStatsAfterModuleChange();
      Audio.ammoSwitch();
      this.haptic(20);
      const rar = C.MODULE_RARITIES[item.rarity];
      const def = C.MODULES[item.id];
      this.toast(`MODULE EQUIPPED · ${rar.name.toUpperCase()} ${def.name.toUpperCase()}`, "cyan");
      this.saveNow();
      this.notifyHud();
      return {
        ok: true,
        message: `${def.name} (${rar.name}) installed in slot ${slotIdx + 1}.`
      };
    }

    unequipModule(slot) {
      const shipId = this.state.activeShipId;
      const loadout = this.state.moduleLoadouts[shipId];
      const slotIdx = Math.floor(Number(slot));
      if (!Array.isArray(loadout) || !Number.isFinite(slotIdx) || slotIdx < 0 || slotIdx >= loadout.length) {
        Audio.error();
        return { ok: false, message: "Invalid module slot." };
      }
      if (loadout[slotIdx] == null) {
        Audio.error();
        return { ok: false, message: "That module slot is already empty." };
      }
      const item = this.getModuleByUid(loadout[slotIdx]);
      loadout[slotIdx] = null;
      this.refreshStatsAfterModuleChange();
      Audio.uiClick();
      this.haptic(14);
      const def = item ? C.MODULES[item.id] : null;
      const message = def ? `${def.name} removed from slot ${slotIdx + 1}.` : "Module removed.";
      this.toast(message.toUpperCase(), "cyan");
      this.saveNow();
      this.notifyHud();
      return { ok: true, message };
    }

    toggleModuleLock(uid) {
      const item = this.getModuleByUid(uid);
      if (!item) {
        Audio.error();
        return { ok: false, message: "Module not found." };
      }
      const locked = item.locked !== true;
      if (locked) item.locked = true;
      else delete item.locked;
      const def = C.MODULES[item.id];
      const name = def ? def.name : "Module";
      Audio.uiClick();
      this.haptic(14);
      this.saveNow();
      this.notifyHud();
      return {
        ok: true,
        locked,
        message: locked ? `${name} locked. Bulk and single scrap will skip it.` : `${name} unlocked.`
      };
    }

    scrapModule(uid) {
      const item = this.getModuleByUid(uid);
      if (!item) {
        Audio.error();
        return { ok: false, message: "Module not found." };
      }
      if (item.locked === true) {
        Audio.error();
        return { ok: false, message: "Unlock this module before scrapping it." };
      }
      for (const sid of C.ALL_SHIP_ORDER) {
        const row = this.state.moduleLoadouts[sid];
        if (Array.isArray(row) && row.includes(item.uid)) {
          Audio.error();
          return { ok: false, message: "Unequip this module before scrapping it." };
        }
      }
      const def = C.MODULES[item.id];
      const rar = C.MODULE_RARITIES[item.rarity];
      const idx = this.state.modules.indexOf(item);
      if (idx >= 0) this.state.modules.splice(idx, 1);
      this.addRewards(rar.scrap, 0);
      Audio.purchase();
      this.haptic(24);
      this.toast(`MODULE SCRAPPED · +${rar.scrap.toLocaleString("en-US")} CR`, "gold");
      this.saveNow();
      this.notifyHud();
      return {
        ok: true,
        message: `Scrapped ${def.name} (${rar.name}) for ${rar.scrap.toLocaleString("en-US")} CR.`,
        credits: rar.scrap
      };
    }

    scrapModulesByRarity(rarityId) {
      const rar = C.MODULE_RARITIES[rarityId];
      if (!rar) {
        Audio.error();
        return { ok: false, message: "Unknown module rarity." };
      }
      const modules = Array.isArray(this.state.modules) ? this.state.modules : [];
      const equippedUids = new Set();
      for (const sid of C.ALL_SHIP_ORDER) {
        const row = this.state.moduleLoadouts[sid];
        if (Array.isArray(row)) {
          for (const uid of row) {
            if (uid != null) equippedUids.add(uid);
          }
        }
      }
      const rarityItems = modules.filter((item) => item && item.rarity === rarityId);
      const sellable = rarityItems.filter((item) => !equippedUids.has(item.uid) && item.locked !== true);
      const keptEquipped = rarityItems.filter((item) => equippedUids.has(item.uid)).length;
      const keptLocked = rarityItems.filter((item) => !equippedUids.has(item.uid) && item.locked === true).length;
      if (!sellable.length) {
        Audio.error();
        return {
          ok: false,
          message: rarityItems.length > 0
            ? keptLocked > 0
              ? `All ${rar.name} modules are equipped or locked.`
              : `All ${rar.name} modules are equipped.`
            : `No ${rar.name} modules to scrap.`
        };
      }
      const removed = new Set(sellable);
      this.state.modules = modules.filter((item) => !removed.has(item));
      const credits = sellable.length * rar.scrap;
      const kept = keptEquipped + keptLocked;
      const keptParts = [];
      if (keptEquipped > 0) keptParts.push(`${keptEquipped} equipped`);
      if (keptLocked > 0) keptParts.push(`${keptLocked} locked`);
      const keptNote = kept > 0 ? ` · ${keptParts.join(" + ").toUpperCase()} KEPT` : "";
      this.addRewards(credits, 0);
      Audio.purchase();
      this.haptic(24);
      this.toast(
        `SCRAPPED ${sellable.length} ${rar.name.toUpperCase()}${keptNote} · +${credits.toLocaleString("en-US")} CR`,
        "gold"
      );
      this.saveNow();
      this.notifyHud();
      return {
        ok: true,
        message: `Scrapped ${sellable.length} ${rar.name} module${sellable.length === 1 ? "" : "s"} for ${credits.toLocaleString("en-US")} CR${kept > 0 ? ` (${keptParts.join(", ")} kept).` : "."}`,
        count: sellable.length,
        credits,
        kept,
        keptEquipped,
        keptLocked
      };
    }

    haptic(ms) {
      if (!this.state.settings.haptics) return;
      try {
        if (global.OrbitNative && typeof global.OrbitNative.vibrate === "function") {
          global.OrbitNative.vibrate(ms);
        } else if (navigator.vibrate) {
          navigator.vibrate(ms);
        }
      } catch (_err) {}
    }

    resize() {
      this.dpr = Math.min(2, global.devicePixelRatio || 1);
      this.viewW = Math.max(320, global.innerWidth);
      this.viewH = Math.max(240, global.innerHeight);
      this.canvas.width = Math.round(this.viewW * this.dpr);
      this.canvas.height = Math.round(this.viewH * this.dpr);
      this.canvas.style.width = this.viewW + "px";
      this.canvas.style.height = this.viewH + "px";
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    getCameraWorldView() {
      const zoom = C.WORLD.cameraZoom || 1;
      return { zoom, width: this.viewW / zoom, height: this.viewH / zoom };
    }

    snapCamera() {
      const view = this.getCameraWorldView();
      this.state.camX = clamp(this.state.player.x - view.width / 2, 0, Math.max(0, C.WORLD.width - view.width));
      this.state.camY = clamp(this.state.player.y - view.height / 2, 0, Math.max(0, C.WORLD.height - view.height));
    }

    startLoop() {
      if (this.rafId !== null) return;
      this.lastFrame = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
        this.lastFrame = now;
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    setPilotName(name) {
      const next = C.sanitizePilotName(name);
      if (this.state.pilotName === next) return next;
      this.state.pilotName = next;
      this.saveNow();
      this.notifyHud();
      return next;
    }

    launch() {
      Audio.unlock();
      Audio.uiClick();
      this.state.mode = "playing";
      this.state.paused = false;
      this.resetDronePosition();
      this.snapCamera();
      const sector = this.getCurrentSector();
      this.notifyHud();
      this.toast(`SECTOR ${sector.id} · ${sector.name.toUpperCase()}`, "cyan");
    }

    setPaused(flag) {
      this.state.paused = !!flag;
      if (flag) {
        this.input.keys = {};
        this.input.joyX = 0;
        this.input.joyY = 0;
        this.saveNow();
      }
      this.notifyHud();
    }

    toast(text, tone) {
      if (this.cb.onToast) this.cb.onToast(text, tone || "cyan");
    }

    chooseWeightedOre(sector) {
      const weights = sector.oreWeights;
      const entries = Object.entries(weights);
      const total = entries.reduce((sum, pair) => sum + pair[1], 0);
      let roll = Math.random() * total;
      for (const [id, w] of entries) {
        roll -= w;
        if (roll <= 0) return id;
      }
      return "gold";
    }

    spawnPointInBand(sector, minR, maxR, awayFromPlayer) {
      for (let i = 0; i < 32; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = rand(minR, maxR);
        const x = clamp(C.WORLD.baseX + Math.cos(a) * r, 120, C.WORLD.width - 120);
        const y = clamp(C.WORLD.baseY + Math.sin(a) * r, 120, C.WORLD.height - 120);
        if (sector.hasBase && dist(x, y, C.WORLD.baseX, C.WORLD.baseY) < C.WORLD.safeRadius + 90) continue;
        let nearGate = false;
        for (const g of sector.gates) {
          if (dist(x, y, g.x, g.y) < C.WORLD.gateRadius + 160) {
            nearGate = true;
            break;
          }
        }
        if (nearGate) continue;
        if (awayFromPlayer && dist(x, y, this.state.player.x, this.state.player.y) < 520) continue;
        return { x, y };
      }
      return { x: C.WORLD.baseX + 520, y: C.WORLD.baseY + 520 };
    }

    spawnNpc(typeId, awayFromPlayer) {
      const sector = this.getCurrentSector();
      const t = C.NPC_TYPES[typeId];
      if (!t) return null;
      const minB = sector.hasBase ? t.minBand : Math.min(t.minBand, 260);
      const pos = this.spawnPointInBand(sector, minB, t.maxBand, awayFromPlayer);
      const dest = this.spawnPointInBand(sector, minB, t.maxBand, false);
      const npc = {
        id: ++this.npcSerial,
        type: t,
        x: pos.x,
        y: pos.y,
        tx: dest.x,
        ty: dest.y,
        angle: rand(0, Math.PI * 2),
        hull: t.hull,
        maxHull: t.hull,
        shield: t.shield,
        maxShield: t.shield,
        fireClock: rand(0.6, t.fireRate),
        lastHit: -99,
        hitFlash: 0,
        strafeDir: Math.random() < 0.5 ? -1 : 1
      };
      if (typeId === "wraith") {
        npc.blinkClock = rand(2.8, 4.2);
        npc.phaseTimer = 0;
      }
      if (t.boss) {
        npc.isBoss = true;
        npc.phase = 1;
        npc.phaseFlash = 0;
        npc.salvoClock = rand(4.6, 6.6);
        npc.summonClock = rand(6.5, 9.5);
        npc.meteorClock = rand(5.5, 7.5);
        npc.fireClock = rand(1.4, 2.2);
      }
      this.state.enemies.push(npc);
      if (t.boss && this.state.mode === "playing") {
        this.toast(`WARNING · ${t.name.toUpperCase()} SIGNATURE DETECTED`, "danger");
        this.haptic(55);
      }
      return npc;
    }

    spawnOre(kind, nearX, nearY) {
      const sector = this.getCurrentSector();
      const id = kind || this.chooseWeightedOre(sector);
      const type = C.ORE_TYPES[id] || C.ORE_TYPES.gold;
      let x, y;
      if (nearX !== undefined && nearY !== undefined) {
        const a = rand(0, Math.PI * 2);
        const r = rand(24, 62);
        x = clamp(nearX + Math.cos(a) * r, 90, C.WORLD.width - 90);
        y = clamp(nearY + Math.sin(a) * r, 90, C.WORLD.height - 90);
      } else {
        const p = this.spawnPointInBand(sector, sector.hasBase ? 400 : 120, 2180, false);
        x = p.x;
        y = p.y;
      }
      this.state.ores.push({ x, y, type, phase: rand(0, Math.PI * 2), magnetized: false });
    }

    spawnCargo(x, y, credits, xp, bonusAmmo) {
      if (this.state.cargoBoxes.length >= 36) {
        this.state.cargoBoxes.shift();
      }
      this.state.cargoBoxes.push({
        x: clamp(x, 90, C.WORLD.width - 90),
        y: clamp(y, 90, C.WORLD.height - 90),
        credits,
        xp,
        bonusAmmo: bonusAmmo || null,
        phase: rand(0, Math.PI * 2),
        life: 45,
        magnetized: false
      });
    }

    populateSector(sectorId) {
      this.sectorEpoch += 1;
      const sector = C.getSector(sectorId);
      this.state.enemies.length = 0;
      this.state.ores.length = 0;
      this.state.cargoBoxes.length = 0;
      this.state.moduleDrops.length = 0;
      this.state.beams.length = 0;
      this.state.telegraphs.length = 0;
      this.state.rockets.length = 0;
      this.state.particles.length = 0;
      this.state.shockwaves.length = 0;
      this.state.floaters.length = 0;
      if (Array.isArray(this.state.hitMarkers)) this.state.hitMarkers.length = 0; else this.state.hitMarkers = [];
      if (Array.isArray(this.state.killFeed)) this.state.killFeed.length = 0; else this.state.killFeed = [];
      this.state.vitalWarn = { hullClock: 0, shieldClock: 0 };
      this.state.target = null;
      this.state.firing = false;
      this.state.dest = null;
      this.state.activeGate = null;
      this.prevGateId = null;
      this.resetHazards(rand(25, 40));

      for (const [id, count] of Object.entries(sector.spawnCounts)) {
        for (let i = 0; i < count; i++) {
          this.spawnNpc(id, false);
        }
      }

      if (sector.hasBase) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          this.spawnOre(i % 2 === 0 ? "gold" : "cyan", C.WORLD.baseX + Math.cos(a) * 410, C.WORLD.baseY + Math.sin(a) * 410);
        }
      }
      for (let i = 0; i < sector.oreCount; i++) {
        this.spawnOre();
      }
    }

    jumpToSector(gate) {
      if (!gate || this.state.player.dead) return false;
      const nextSector = C.getSector(gate.targetSector);
      this.state.sectorId = nextSector.id;
      this.populateSector(nextSector.id);
      this.state.player.x = gate.spawnX;
      this.state.player.y = gate.spawnY;
      this.state.player.vx = 0;
      this.state.player.vy = 0;
      this.state.invulnTimer = 3.0;
      this.state.rsbCooldown = 0;
      this.resetDronePosition();
      this.state.warpFlash = 1.0;
      this.state.warpColor = gate.color;
      this.lastSavedX = gate.spawnX;
      this.lastSavedY = gate.spawnY;
      this.snapCamera();
      this.emitShockwave(gate.spawnX, gate.spawnY, 16, 120, gate.color, 0.55);
      Audio.jumpWarp();
      this.haptic(45);
      const dangerSector =
        nextSector.threat === "HIGH" ||
        nextSector.threat === "EXTREME" ||
        nextSector.threat === "APEX" ||
        nextSector.threat === "VOID";
      this.toast(`SECTOR ${nextSector.id} · ${nextSector.name.toUpperCase()}`, dangerSector ? "danger" : "cyan");
      Achievements.recordJump(this.state.career, nextSector.id);
      this.trackMissionEvent({ type: "jump", to: nextSector.id });
      this.refreshAchievements();
      this.saveNow();
      this.notifyHud();
      return true;
    }

    triggerActiveGate() {
      if (!this.state.activeGate || this.state.player.dead) return false;
      return this.jumpToSector(this.state.activeGate);
    }

    emitParticles(x, y, count, color, speedMin, speedMax, life, size) {
      for (let i = 0; i < count; i++) {
        const a = rand(0, Math.PI * 2);
        const sp = rand(speedMin, speedMax);
        this.state.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          size: rand(size * 0.6, size * 1.3),
          life: rand(life * 0.6, life),
          maxLife: life
        });
      }
    }

    emitShockwave(x, y, r0, r1, color, life) {
      this.state.shockwaves.push({ x, y, r0, r1, color, life, maxLife: life });
    }

    emitFloater(x, y, text, color, opts) {
      const o = opts || {};
      const kind = o.kind || "text";
      const spread = o.spread == null ? 12 : o.spread;
      const life = o.life || 0.95;
      this.state.floaters.push({
        x: x + (o.offsetX != null ? o.offsetX : rand(-spread, spread)),
        y: y + (o.offsetY != null ? o.offsetY : rand(-10, 4)),
        vy: o.vy != null ? o.vy : -36,
        text,
        color,
        kind,
        size: o.size || (kind === "damage" ? 13.5 : 12),
        life,
        maxLife: life
      });
    }

    emitDamageNumber(x, y, amount, kind, opts) {
      const value = Math.max(1, Math.round(amount));
      const shield = kind === "shield";
      this.emitFloater(x, y, `${shield ? "SHD" : "HULL"} -${value}`, shield ? "#78e6ff" : "#ff916b", {
        kind: "damage",
        spread: opts && opts.spread != null ? opts.spread : 9,
        offsetX: opts && opts.offsetX,
        offsetY: opts && opts.offsetY,
        vy: opts && opts.vy != null ? opts.vy : -46,
        life: opts && opts.life ? opts.life : 0.85,
        size: opts && opts.size ? opts.size : shield ? 13 : 13.5
      });
    }

    emitHitMarker(x, y, shieldHit, hullHit, lethal, opts) {
      const o = opts || {};
      if (!Array.isArray(this.state.hitMarkers)) this.state.hitMarkers = [];
      const life = o.life || 0.22;
      this.state.hitMarkers.push({
        x,
        y,
        shield: !!shieldHit,
        hull: !!hullHit,
        lethal: !!lethal,
        big: !!o.big,
        life,
        maxLife: life
      });
      if (this.state.hitMarkers.length > 48) {
        this.state.hitMarkers.splice(0, this.state.hitMarkers.length - 48);
      }
    }

    pushKillFeed(name, source, opts) {
      const o = opts || {};
      if (!Array.isArray(this.state.killFeed)) this.state.killFeed = [];
      const labels = { laser: "LASER", rocket: "RKT", drone: "DRONE", hazard: "HAZARD" };
      const src = labels[source] ? source : "laser";
      this.state.killFeedSeq = (this.state.killFeedSeq || 0) + 1;
      this.state.killFeed.push({
        id: this.state.killFeedSeq,
        kind: "kill",
        name: String(name || "TARGET").toUpperCase(),
        source: labels[src],
        verb: o.verb || (o.boss ? "SHATTERED" : "DOWN"),
        meta: o.meta || "",
        tone: o.boss ? "boss" : o.rift ? "rift" : src,
        life: 4.5,
        maxLife: 4.5
      });
      while (this.state.killFeed.length > 4) this.state.killFeed.shift();
    }

    formatFeedRewardText(entry) {
      const count = entry.count > 1 ? `x${entry.count} · ` : "";
      return `${count}+${entry.credits} CR · +${entry.xp} XP${entry.suffix || ""}`;
    }

    pushFeedEntry(source, text, opts) {
      const o = opts || {};
      if (!Array.isArray(this.state.killFeed)) this.state.killFeed = [];
      const life = o.life || 4.5;
      const now = this.state.time || 0;
      if (o.mergeKey) {
        const last = this.state.killFeed[this.state.killFeed.length - 1];
        if (last && last.mergeKey === o.mergeKey && now - (last.at || 0) <= 1.25) {
          last.count = (last.count || 1) + 1;
          last.credits = (last.credits || 0) + (o.credits || 0);
          last.xp = (last.xp || 0) + (o.xp || 0);
          last.at = now;
          last.life = life;
          last.maxLife = life;
          last.text = this.formatFeedRewardText(last);
          return last;
        }
      }
      this.state.killFeedSeq = (this.state.killFeedSeq || 0) + 1;
      const entry = {
        id: this.state.killFeedSeq,
        kind: o.kind || "reward",
        source: String(source || "INFO").toUpperCase(),
        text: String(text || ""),
        tone: o.tone || "cargo",
        life,
        maxLife: life
      };
      if (o.mergeKey) {
        entry.mergeKey = o.mergeKey;
        entry.count = 1;
        entry.credits = o.credits || 0;
        entry.xp = o.xp || 0;
        entry.suffix = o.suffix || "";
        entry.at = now;
        entry.text = this.formatFeedRewardText(entry);
      }
      this.state.killFeed.push(entry);
      while (this.state.killFeed.length > 4) this.state.killFeed.shift();
      return entry;
    }

    addRewards(credits, xp, aetherium) {
      this.state.credits += credits;
      this.state.xp += xp;
      if (aetherium) this.addAetherium(aetherium);
      Achievements.recordEarned(this.state.career, credits, xp, aetherium);
      const info = C.getLevelInfo(this.state.xp);
      if (info.level > this.state.level) {
        this.state.level = info.level;
        this.state.player.hull = Math.min(this.state.stats.maxHull, this.state.player.hull + this.state.stats.maxHull * 0.35);
        this.state.player.shield = this.state.stats.maxShield;
        this.emitShockwave(this.state.player.x, this.state.player.y, 14, 96, "#ffe285", 0.6);
        Audio.levelUp();
        this.haptic(60);
        this.toast(`LEVEL ${info.level} · ${info.rank.toUpperCase()}`, "gold");
      }
      this.saveNow();
    }

    triggerMissionReadyFx() {
      Audio.missionReady();
      this.haptic(34);
    }

    trackMissionEvent(event) {
      const res = Missions.applyEvent(this.state.missions, event);
      if (!res.changed) return res;
      if (res.completed.length) {
        for (const done of res.completed) {
          this.toast(`CONTRACT READY · ${done.mission.title.toUpperCase()}`, "gold");
        }
        this.triggerMissionReadyFx();
      }
      this.saveNow();
      this.notifyHud();
      return res;
    }

    claimMission(trackId) {
      const res = Missions.claim(this.state.missions, trackId);
      if (!res.ok) {
        Audio.error();
        return res;
      }
      Achievements.recordMissionClaimed(this.state.career);
      const rw = res.rewards || {};
      let ammoText = "";
      if (rw.ammo && C.AMMO_TYPES[rw.ammo.id]) {
        const aid = rw.ammo.id;
        this.state.ammo[aid] = Math.min(999999, (this.state.ammo[aid] || 0) + rw.ammo.qty);
        ammoText = ` · +${rw.ammo.qty} ${C.AMMO_TYPES[aid].label}`;
      }
      const aeText = rw.aetherium ? ` · +${Math.floor(rw.aetherium).toLocaleString("en-US")} AE` : "";
      Audio.missionClaim();
      this.haptic(40);
      this.toast(`CONTRACT CLAIMED · +${Math.floor(rw.credits || 0).toLocaleString("en-US")} CR${aeText}${ammoText}`, "gold");
      this.addRewards(rw.credits || 0, rw.xp || 0, rw.aetherium || 0);
      if (res.nextMission) {
        this.toast(`NEW CONTRACT · ${res.nextMission.title.toUpperCase()}`, "cyan");
      } else if (res.trackComplete) {
        this.toast(`${res.track.name.toUpperCase()} TRACK COMPLETE`, "gold");
      }
      this.refreshAchievements();
      this.notifyHud();
      return {
        ok: true,
        message: res.nextMission
          ? `${res.mission.title} claimed! New contract: ${res.nextMission.title}.`
          : `${res.mission.title} claimed! ${res.track.name} track complete.`,
        mission: res.mission,
        rewards: rw,
        nextMission: res.nextMission,
        trackComplete: res.trackComplete
      };
    }

    trackMission(missionId) {
      if (!Missions.trackMission(this.state.missions, missionId)) {
        Audio.error();
        return { ok: false, message: "That contract is no longer active." };
      }
      Audio.uiClick();
      this.haptic(12);
      this.saveNow();
      this.notifyHud();
      return { ok: true, message: "Contract pinned to the HUD tracker." };
    }

    getAchievementContext() {
      return {
        level: C.getLevelInfo(this.state.xp).level,
        ownedShipIds: this.state.ownedShipIds,
        upgrades: this.state.upgrades
      };
    }

    getAchievementEntries() {
      return Achievements.list(this.state.achievements, this.state.career, this.getAchievementContext());
    }

    getAchievementSummary() {
      return Achievements.getSummary(this.getAchievementEntries());
    }

    refreshAchievements() {
      const entries = this.getAchievementEntries();
      const newly = Achievements.announce(this.state.achievements, entries);
      if (newly.length) {
        for (const def of newly) {
          this.toast(`ACHIEVEMENT READY · ${def.name.toUpperCase()}`, "gold");
        }
        Audio.achievementReady();
        this.haptic(32);
        this.saveNow();
        this.notifyHud();
      }
      return newly;
    }

    claimAchievement(id) {
      const res = Achievements.claim(this.state.achievements, id, this.state.career, this.getAchievementContext());
      if (!res.ok) {
        Audio.error();
        return res;
      }
      const rw = res.rewards || {};
      let ammoText = "";
      if (rw.ammo && C.AMMO_TYPES[rw.ammo.id]) {
        const aid = rw.ammo.id;
        this.state.ammo[aid] = Math.min(999999, (this.state.ammo[aid] || 0) + rw.ammo.qty);
        ammoText = ` · +${rw.ammo.qty} ${C.AMMO_TYPES[aid].label}`;
      }
      const aeText = rw.aetherium ? ` · +${Math.floor(rw.aetherium).toLocaleString("en-US")} AE` : "";
      Audio.achievementClaim();
      this.haptic(42);
      this.toast(`ACHIEVEMENT CLAIMED · ${res.achievement.name.toUpperCase()}${aeText}`, "gold");
      this.addRewards(rw.credits || 0, rw.xp || 0, rw.aetherium || 0);
      if (res.titleUnlocked) {
        const titleTone = C.isMythicalTitle(res.titleUnlocked) ? "mythical" : "cyan";
        this.toast(`TITLE UNLOCKED · ${res.titleUnlocked}${res.titleEquipped ? " · EQUIPPED" : ""}`, titleTone);
      }
      this.refreshAchievements();
      this.saveNow();
      this.notifyHud();
      let message = `${res.achievement.name} reward claimed!`;
      if (ammoText) message += ammoText;
      if (res.titleUnlocked) {
        message += res.titleEquipped
          ? ` Title unlocked and equipped: ${res.titleUnlocked}.`
          : ` Title unlocked: ${res.titleUnlocked}.`;
      }
      return {
        ok: true,
        id,
        achievement: res.achievement,
        rewards: rw,
        titleUnlocked: res.titleUnlocked,
        titleEquipped: res.titleEquipped,
        message
      };
    }

    selectTitle(title) {
      const res = Achievements.selectTitle(this.state.achievements, title);
      if (!res.ok) {
        Audio.error();
        return res;
      }
      if (!res.unchanged) {
        Audio.uiClick();
        this.haptic(12);
        this.saveNow();
        this.notifyHud();
      }
      return res;
    }

    lockTarget(enemy, autoFire) {
      if (this.state.player.dead || !enemy) return;
      if (this.state.target !== enemy) this.state.autoRocketTimer = 0;
      this.state.target = enemy;
      if (autoFire) this.state.firing = true;
      Audio.lockTarget();
      this.haptic(18);
      this.notifyHud();
    }

    clearTarget() {
      this.state.target = null;
      this.state.firing = false;
      this.state.autoRocketTimer = 0;
      this.notifyHud();
    }

    lockNearestOrCycle() {
      if (this.state.player.dead) return;
      const px = this.state.player.x;
      const py = this.state.player.y;
      const lockRange = (this.state.stats && this.state.stats.lockRange) || C.WORLD.lockRange;
      const candidates = this.state.enemies
        .filter((e) => dist(px, py, e.x, e.y) <= lockRange)
        .sort((a, b) => dist(px, py, a.x, a.y) - dist(px, py, b.x, b.y));
      if (!candidates.length) {
        Audio.error();
        this.toast("NO HOSTILES IN RANGE", "danger");
        return;
      }
      if (!this.state.target || !candidates.includes(this.state.target)) {
        this.cycleIndex = 0;
        this.lockTarget(candidates[0], true);
        return;
      }
      this.cycleIndex = (candidates.indexOf(this.state.target) + 1) % candidates.length;
      this.lockTarget(candidates[this.cycleIndex], true);
    }

    toggleFire() {
      if (this.state.player.dead) return;
      if (!this.state.target) {
        this.lockNearestOrCycle();
        return;
      }
      this.state.firing = !this.state.firing;
      this.state.autoRocketTimer = 0;
      Audio.uiClick();
      this.haptic(15);
      this.notifyHud();
    }

    triggerBoost() {
      if (this.state.player.dead || this.state.boostCooldown > 0) return;
      this.state.boostTimer = C.WORLD.boostDuration;
      this.state.boostCooldown = this.state.stats.boostCooldown;
      this.emitShockwave(this.state.player.x, this.state.player.y, 8, 52, "#38e2ff", 0.35);
      Audio.boost();
      this.haptic(25);
      this.toast("AFTERBURNER ENGAGED", "cyan");
      this.notifyHud();
    }

    triggerRocket(auto) {
      if (this.state.player.dead || this.state.rocketCooldown > 0) return 0;
      const target = this.state.target;
      if (!target) {
        if (auto) return 0;
        this.lockNearestOrCycle();
        if (!this.state.target) return 0;
      }
      const locked = this.state.target;
      const rocketRange = (this.state.stats && this.state.stats.rocketRange) || C.WORLD.rocketRange;
      if (dist(this.state.player.x, this.state.player.y, locked.x, locked.y) > rocketRange) {
        if (auto) return 0;
        Audio.error();
        this.toast("TARGET OUT OF ROCKET RANGE", "danger");
        return 0;
      }
      const s = this.state;
      const p = s.player;
      const count = Math.max(1, Math.floor(s.stats.rocketCount || 1));
      const cooldown = Number.isFinite(s.stats.rocketCooldown)
        ? s.stats.rocketCooldown
        : C.WORLD.rocketCooldown;
      s.rocketCooldown = cooldown;
      s.autoRocketTimer = 0;

      // All rockets in the salvo strictly home on the currently locked target.
      const perp = p.angle + Math.PI / 2;
      for (let i = 0; i < count; i++) {
        const side = i - (count - 1) / 2;
        const offset = count > 1 ? side * 14 : 0;
        s.rockets.push({
          x: p.x + Math.cos(perp) * offset,
          y: p.y + Math.sin(perp) * offset,
          angle: p.angle + (count > 1 ? side * 0.08 : 0),
          speed: 470,
          target: locked,
          damage: s.stats.rocketDamage,
          life: 3.0,
          salvoIndex: i,
          salvoSize: count
        });
        Achievements.recordRocket(s.career);
      }
      s.lastCombatAt = s.time;
      Audio.rocketLaunch();
      this.haptic(30);
      this.refreshAchievements();
      this.notifyHud();
      return count;
    }

    returnToBase() {
      if (this.state.rift.active) {
        this.leaveRiftTrial(true);
        return;
      }
      if (this.state.player.dead) return;
      const changedSector = this.state.sectorId !== C.WORLD.defaultSectorId;
      if (changedSector) {
        this.state.sectorId = C.WORLD.defaultSectorId;
        this.populateSector(this.state.sectorId);
        this.state.warpFlash = 0.85;
        this.state.warpColor = "#38e2ff";
      }
      this.state.player.x = C.WORLD.baseX;
      this.state.player.y = C.WORLD.baseY + 95;
      this.state.player.vx = 0;
      this.state.player.vy = 0;
      this.state.dest = null;
      this.clearTarget();
      this.state.invulnTimer = 2.0;
      this.resetDronePosition();
      this.snapCamera();
      this.emitShockwave(this.state.player.x, this.state.player.y, 12, 74, "#38e2ff", 0.45);
      Audio.jumpWarp();
      this.toast("WARPED TO SECTOR A-1 BASE", "cyan");
      this.saveNow();
      this.notifyHud();
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const zoom = C.WORLD.cameraZoom || 1;
      return {
        x: clamp(this.state.camX + (clientX - rect.left) / zoom, C.WORLD.edgePadding, C.WORLD.width - C.WORLD.edgePadding),
        y: clamp(this.state.camY + (clientY - rect.top) / zoom, C.WORLD.edgePadding, C.WORLD.height - C.WORLD.edgePadding)
      };
    }

    handleCanvasTap(clientX, clientY) {
      if (this.state.mode !== "playing" || this.state.paused || this.state.player.dead) return;
      const wp = this.screenToWorld(clientX, clientY);

      // Tapping an active jump gate jumps immediately; tapping a distant one flies to it.
      const sector = this.getCurrentSector();
      for (const gate of sector.gates) {
        if (dist(wp.x, wp.y, gate.x, gate.y) <= C.WORLD.gateRadius + 16) {
          if (this.state.activeGate === gate) {
            this.jumpToSector(gate);
            return;
          }
          this.state.dest = { x: gate.x, y: gate.y };
          Audio.uiClick();
          this.toast(`COURSE SET -> ${gate.targetSector}`, "cyan");
          return;
        }
      }

      let closest = null;
      let bestD = 44;
      for (const e of this.state.enemies) {
        const d = dist(wp.x, wp.y, e.x, e.y) - e.type.radius;
        if (d < bestD) {
          bestD = d;
          closest = e;
        }
      }
      if (closest) {
        this.lockTarget(closest, true);
        return;
      }
      this.state.dest = wp;
      Audio.uiClick();
    }

    handleMinimapTap(normX, normY) {
      if (this.state.mode !== "playing" || this.state.paused || this.state.player.dead) return;
      this.state.dest = {
        x: clamp(normX * C.WORLD.width, C.WORLD.edgePadding, C.WORLD.width - C.WORLD.edgePadding),
        y: clamp(normY * C.WORLD.height, C.WORLD.edgePadding, C.WORLD.height - C.WORLD.edgePadding)
      };
      Audio.uiClick();
    }

    updateAimCandidate() {
      let best = null;
      let bestAng = Infinity;
      let bestRange = Infinity;
      const aimConeRange = (this.state.stats && this.state.stats.aimConeRange) || C.WORLD.aimConeRange;
      for (const e of this.state.enemies) {
        const d = dist(this.state.player.x, this.state.player.y, e.x, e.y);
        if (d > aimConeRange) continue;
        const a = Math.abs(angleDiff(Math.atan2(e.y - this.state.player.y, e.x - this.state.player.x), this.state.aim.angle));
        if (a <= C.WORLD.aimConeHalfAngle && (a < bestAng - 0.01 || (Math.abs(a - bestAng) <= 0.01 && d < bestRange))) {
          best = e;
          bestAng = a;
          bestRange = d;
        }
      }
      this.state.aim.candidate = best;
      return best;
    }

    getAmmoCount(ammoId) {
      const def = C.AMMO_TYPES[ammoId];
      if (!def) return 0;
      if (def.unlimited) return Infinity;
      return Math.max(0, Math.floor(this.state.ammo[ammoId] || 0));
    }

    resolveRsbReturnAmmo() {
      const s = this.state;
      const prev = s.rsbReturnAmmoId;
      if (typeof prev === "string" && prev !== "x6" && C.AMMO_TYPES[prev]) {
        const def = C.AMMO_TYPES[prev];
        if (def.unlimited || this.getAmmoCount(prev) > 0) return prev;
      }
      return C.DEFAULT_AMMO_ID;
    }

    selectAmmo(ammoId) {
      const def = C.AMMO_TYPES[ammoId];
      if (!def) return false;
      if (!def.unlimited && this.getAmmoCount(ammoId) <= 0) {
        Audio.error();
        this.toast(`OUT OF ${def.label} · BUY IN HANGAR`, "danger");
        return false;
      }
      if (def.cooldown && (this.state.rsbCooldown || 0) > 0) {
        Audio.error();
        this.toast(`RSB COOLDOWN · ${(this.state.rsbCooldown || 0).toFixed(1)}s`, "danger");
        return false;
      }
      if (this.state.activeAmmoId === ammoId) return true;
      if (ammoId === "x6") {
        this.state.rsbReturnAmmoId =
          this.state.activeAmmoId !== "x6"
            ? this.state.activeAmmoId
            : this.state.rsbReturnAmmoId || C.DEFAULT_AMMO_ID;
      } else {
        this.state.rsbReturnAmmoId = null;
      }
      this.state.activeAmmoId = ammoId;
      Audio.ammoSwitch();
      this.haptic(10);
      this.saveNow();
      this.notifyHud();
      return true;
    }

    buyAmmo(ammoId, isBulk) {
      const def = C.AMMO_TYPES[ammoId];
      if (!def || def.unlimited) return { ok: false, message: "Standard ammo is unlimited." };
      const qty = isBulk ? def.packQty * def.bulkPacks : def.packQty;
      const cost = isBulk ? def.bulkCost : def.packCost;
      if (this.state.credits < cost) {
        Audio.error();
        return { ok: false, message: `Need ${(cost - this.state.credits).toLocaleString("en-US")} more CR.` };
      }
      this.state.credits -= cost;
      this.state.ammo[ammoId] = Math.min(999999, (this.state.ammo[ammoId] || 0) + qty);
      Audio.purchase();
      this.haptic(24);
      this.saveNow();
      this.notifyHud();
      return { ok: true, message: `Bought +${qty.toLocaleString("en-US")} ${def.label} ammo.` };
    }

    updateDrone(dt) {
      const s = this.state;
      const d = s.drone;
      if (!d) return;
      if (d.fireFlash > 0) d.fireFlash = Math.max(0, d.fireFlash - dt);
      const p = s.player;
      const stats = s.stats;
      if (!stats.droneActive || p.dead) {
        d.active = false;
        d.fetching = false;
        d.fetchKind = null;
        d.fetchX = 0;
        d.fetchY = 0;
        d.repairing = false;
        return;
      }
      d.active = true;
      const a = Number.isFinite(p.angle) ? p.angle : -Math.PI / 2;
      const bob = Math.sin(s.time * 3.2) * 4;
      const side = C.DRONE.sideOffset + bob;
      const tx = p.x - Math.cos(a) * C.DRONE.trailOffset - Math.sin(a) * side;
      const ty = p.y - Math.sin(a) * C.DRONE.trailOffset + Math.cos(a) * side;
      const blend = 1 - Math.exp(-7.5 * dt);
      const clearFetch = () => {
        d.fetching = false;
        d.fetchKind = null;
        d.fetchX = 0;
        d.fetchY = 0;
      };

      let mode = s.droneMode === "collect" || s.droneMode === "repair" ? s.droneMode : "combat";
      if (mode === "collect" && !stats.salvageActive) mode = "combat";
      if (mode === "repair" && !stats.repairActive) mode = "combat";

      if (mode === "repair") {
        // REPAIR mode auto-switches to COMBAT the moment combat starts or a hostile closes in.
        let threat = !!s.inCombat;
        if (!threat) {
          const baseRange = stats.droneRange || C.DRONE.baseRange;
          for (const e of s.enemies) {
            const threatRange = Math.max(baseRange, (e.type && e.type.attackRange ? e.type.attackRange : 0) + 30);
            if (dist(p.x, p.y, e.x, e.y) <= threatRange || dist(d.x, d.y, e.x, e.y) <= threatRange) {
              threat = true;
              break;
            }
          }
        }
        if (threat) {
          const res = this.setDroneMode("combat", { auto: true });
          if (res.ok) mode = "combat";
        }
        if (mode === "repair") {
          clearFetch();
          d.x = clamp(d.x + (tx - d.x) * blend, 18, C.WORLD.width - 18);
          d.y = clamp(d.y + (ty - d.y) * blend, 18, C.WORLD.height - 18);
          d.angle += angleDiff(a, d.angle) * Math.min(1, dt * 5);
          d.cooldown = Math.max(0, d.cooldown - dt);
          const canRepair =
            !s.inSafeZone &&
            !s.inCombat &&
            stats.repairRate > 0 &&
            p.hull < stats.maxHull - 0.001;
          d.repairing = canRepair;
          if (canRepair) {
            p.hull = Math.min(stats.maxHull, p.hull + stats.repairRate * dt);
          }
          return;
        }
      }

      d.repairing = false;
      const collectMode = mode === "collect";
      if (collectMode) {
        const pickup = this.findDroneSalvage(d.x, d.y, stats.salvageRange);
        if (pickup) {
          const dx = pickup.obj.x - d.x;
          const dy = pickup.obj.y - d.y;
          const dd = Math.hypot(dx, dy);
          d.fetching = true;
          d.fetchKind = pickup.kind;
          d.fetchX = pickup.obj.x;
          d.fetchY = pickup.obj.y;
          d.cooldown = Math.max(0, d.cooldown - dt);
          const ang = Math.atan2(dy, dx);
          d.angle += angleDiff(ang, d.angle) * Math.min(1, dt * 10);
          const speed = C.DRONE.salvageSpeed || 260;
          const step = Math.min(dd, speed * dt);
          if (dd > 0.001) {
            d.x = clamp(d.x + (dx / dd) * step, 18, C.WORLD.width - 18);
            d.y = clamp(d.y + (dy / dd) * step, 18, C.WORLD.height - 18);
          }
          if (dd <= (C.DRONE.salvageCollectRadius || 18)) {
            this.collectDroneSalvage(pickup);
            clearFetch();
          }
          return;
        }
        // COLLECT mode never fires; without a pickup the drone simply holds formation.
        clearFetch();
        d.x = clamp(d.x + (tx - d.x) * blend, 18, C.WORLD.width - 18);
        d.y = clamp(d.y + (ty - d.y) * blend, 18, C.WORLD.height - 18);
        d.angle += angleDiff(a, d.angle) * Math.min(1, dt * 5);
        d.cooldown = Math.max(0, d.cooldown - dt);
        return;
      }

      // COMBAT mode
      clearFetch();
      const range = stats.droneRange || C.DRONE.baseRange;
      let target = null;
      if (s.target && s.enemies.includes(s.target) && dist(d.x, d.y, s.target.x, s.target.y) <= range) {
        target = s.target;
      } else {
        let best = range;
        for (const e of s.enemies) {
          const dd = dist(d.x, d.y, e.x, e.y);
          if (dd <= best) {
            best = dd;
            target = e;
          }
        }
      }

      d.x = clamp(d.x + (tx - d.x) * blend, 18, C.WORLD.width - 18);
      d.y = clamp(d.y + (ty - d.y) * blend, 18, C.WORLD.height - 18);
      if (!target) {
        d.angle += angleDiff(a, d.angle) * Math.min(1, dt * 5);
        d.cooldown = Math.max(0, d.cooldown - dt);
        return;
      }
      const ang = Math.atan2(target.y - d.y, target.x - d.x);
      d.angle += angleDiff(ang, d.angle) * Math.min(1, dt * 10);
      d.cooldown = Math.max(0, d.cooldown - dt);
      if (d.cooldown > 0) return;
      d.cooldown = stats.droneFireInterval || 1.0;
      d.fireFlash = 0.16;
      const beamColor = (stats.ship && stats.ship.accent) || "#ffd166";
      s.beams.push({
        x1: d.x,
        y1: d.y,
        x2: target.x + rand(-3, 3),
        y2: target.y + rand(-3, 3),
        color: beamColor,
        width: 1.7,
        life: 0.13,
        maxLife: 0.13,
        drone: true
      });
      const dmg = Math.max(1, Math.round(stats.droneDamage * rand(0.92, 1.08)));
      this.applyDamageToEnemy(target, dmg, false, beamColor, "drone");
      Audio.droneLaser();
    }

    firePlayerLaser() {
      const target = this.state.target;
      if (!target || this.state.player.dead) return;
      const d = dist(this.state.player.x, this.state.player.y, target.x, target.y);
      const laserRange = (this.state.stats && this.state.stats.laserRange) || C.WORLD.laserRange;
      if (d > laserRange) return;

      const s = this.state;
      let ammo = C.AMMO_TYPES[s.activeAmmoId] || C.AMMO_TYPES[C.DEFAULT_AMMO_ID];
      let firedRsb = false;
      let rsbDepleted = false;
      if (!ammo.unlimited) {
        const left = this.getAmmoCount(ammo.id);
        if (left <= 0) {
          const prevLabel = ammo.label;
          let fallbackId = C.DEFAULT_AMMO_ID;
          if (ammo.id === "x6") {
            fallbackId = this.resolveRsbReturnAmmo();
          }
          s.activeAmmoId = fallbackId;
          s.rsbReturnAmmoId = null;
          ammo = C.AMMO_TYPES[fallbackId] || C.AMMO_TYPES[C.DEFAULT_AMMO_ID];
          this.toast(`${prevLabel} DEPLETED · SWITCHED TO ${ammo.label.toUpperCase()}`, "danger");
        } else {
          s.ammo[ammo.id] = left - 1;
          if (ammo.id === "x6") {
            const returnId = this.resolveRsbReturnAmmo();
            s.activeAmmoId = returnId;
            s.rsbReturnAmmoId = null;
            s.rsbCooldown = ammo.cooldown || 3.0;
            firedRsb = true;
            rsbDepleted = s.ammo.x6 <= 0;
          }
        }
      }

      s.lastCombatAt = s.time;
      const ship = s.stats.ship;
      const ang = Math.atan2(target.y - s.player.y, target.x - s.player.x);
      s.player.angle = ang;

      const perpX = -Math.sin(ang);
      const perpY = Math.cos(ang);
      const heavyShot = firedRsb;
      const offsets = heavyShot ? [0] : ship.id === "titan" ? [-12, 0, 12] : [-8, 8];
      const beamLife = heavyShot ? 0.24 : 0.14;
      for (const off of offsets) {
        s.beams.push({
          x1: s.player.x + perpX * off + Math.cos(ang) * 14,
          y1: s.player.y + perpY * off + Math.sin(ang) * 14,
          x2: target.x + (heavyShot ? 0 : rand(-4, 4)),
          y2: target.y + (heavyShot ? 0 : rand(-4, 4)),
          color: ammo.color,
          width: heavyShot ? ammo.beamWidth : ammo.beamWidth + (ship.id === "titan" ? 0.5 : 0),
          life: beamLife,
          maxLife: beamLife,
          heavy: heavyShot || undefined
        });
      }

      const baseDmg = s.stats.laserDamage * rand(0.92, 1.09);
      if (ammo.shieldDrain) {
        if (target.shield > 0) {
          const power = Math.round(baseDmg * ammo.multiplier);
          const drained = Math.min(target.shield, power);
          target.shield -= drained;
          target.lastHit = s.time;
          target.hitFlash = 0.1;
          const gain = Math.round(drained * ammo.drainRatio);
          s.player.shield = Math.min(s.stats.maxShield, s.player.shield + gain);
          s.player.shieldFlash = 0.2;
          s.beams.push({
            x1: target.x,
            y1: target.y,
            x2: s.player.x,
            y2: s.player.y,
            color: ammo.color,
            width: 2.0,
            siphon: true,
            life: 0.24,
            maxLife: 0.24
          });
          this.emitParticles(target.x, target.y, 6, ammo.color, 40, 125, 0.34, 2.6);
          this.emitHitMarker(target.x, target.y, true, false, false, {});
          this.emitDamageNumber(target.x, target.y - target.type.radius, drained, "shield");
          if (gain > 0) {
            this.emitFloater(s.player.x, s.player.y - 26, `+${gain} SHD`, "#c4a8ff");
          }
        } else {
          // Small hull bleed when enemy shield is already depleted so firing stays responsive.
          const bleed = Math.max(4, Math.round(baseDmg * 0.5));
          this.applyDamageToEnemy(target, bleed, false, ammo.color);
        }
      } else {
        const dmg = Math.round(baseDmg * ammo.multiplier);
        this.applyDamageToEnemy(target, dmg, false, ammo.color);
        if (heavyShot) {
          this.emitShockwave(target.x, target.y, 7, 46, ammo.color, 0.34);
          this.emitParticles(target.x, target.y, 16, ammo.color, 65, 265, 0.5, 3.4);
          this.emitHitMarker(target.x, target.y, false, true, false, { big: true });
        }
      }

      if (!ammo.unlimited && !firedRsb && s.ammo[ammo.id] <= 0) {
        const depletedLabel = ammo.label;
        s.activeAmmoId = C.DEFAULT_AMMO_ID;
        this.toast(`${depletedLabel} DEPLETED · SWITCHED TO x1`, "danger");
      }
      if (rsbDepleted) {
        this.toast("x6 DEPLETED · BUY IN HANGAR", "danger");
      }

      Audio.playerLaser(ammo.id);
      if (firedRsb) this.notifyHud();
    }

    applyDamageToEnemy(e, rawDmg, isRocket, beamColor, source) {
      if (e.type.id === "wraith" && (e.phaseTimer || 0) > 0) {
        this.emitFloater(e.x, e.y - e.type.radius, "PHASED", "#c58cff");
        return;
      }
      e.lastHit = this.state.time;
      e.hitFlash = 0.1;
      let dmg = Math.max(1, Math.round(rawDmg));
      if (e.aegisLinked) dmg = Math.max(1, Math.round(dmg * 0.75));
      if (e.isBoss) {
        if ((e.phase || 1) <= 1) dmg = Math.max(1, Math.round(dmg * 0.8));
        else if (e.phase === 2) dmg = Math.max(1, Math.round(dmg * 1.15));
      }
      let remain = dmg;
      const shieldAbsorb = Math.min(e.shield, remain * (isRocket ? 0.65 : 1));
      e.shield -= shieldAbsorb;
      remain -= shieldAbsorb;
      const hullRemoved = Math.max(0, Math.min(e.hull, remain));
      if (remain > 0) e.hull = Math.max(0, e.hull - remain);

      const fxColor = isRocket ? "#ffb84a" : beamColor || "#7ff0ff";
      this.emitParticles(e.x, e.y, isRocket ? 14 : 5, fxColor, 40, isRocket ? 180 : 120, 0.32, isRocket ? 3.5 : 2.4);

      const lethal = e.hull <= 0;
      const hasShieldHit = shieldAbsorb > 0.001;
      const hasHullHit = hullRemoved > 0.001;
      this.emitHitMarker(e.x, e.y, hasShieldHit, hasHullHit, lethal, { big: isRocket || !!e.isBoss || lethal });
      const numberY = e.y - e.type.radius;
      if (hasShieldHit) {
        this.emitDamageNumber(e.x, numberY, shieldAbsorb, "shield", {
          offsetX: hasHullHit ? -16 : 0,
          offsetY: hasHullHit ? -6 : 0
        });
      }
      if (hasHullHit) {
        this.emitDamageNumber(e.x, numberY, hullRemoved, "hull", {
          offsetX: hasShieldHit ? 16 : 0,
          offsetY: hasShieldHit ? 10 : 0,
          size: isRocket ? 15 : undefined
        });
      }

      if (e.isBoss && e.hull > 0) {
        this.updateBossPhase(e);
      }
      if (lethal) {
        this.destroyEnemy(e, source || (isRocket ? "rocket" : "laser"));
      }
    }

    updateBossPhase(e) {
      const ratio = e.maxHull > 0 ? e.hull / e.maxHull : 1;
      const nextPhase = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
      if (nextPhase <= (e.phase || 1)) return;
      e.phase = nextPhase;
      e.phaseFlash = 0.6;
      const reaper = e.type.id === "reaper";
      const sovereign = e.type.id === "sovereign";
      const labels = reaper
        ? ["", "GRAVE VEIL", "RIFT CORE", "VOID COLLAPSE"]
        : sovereign
          ? ["", "FURNACE AEGIS", "CORE VENT", "SOLAR OVERDRIVE"]
          : ["", "CRYSTAL SHELL", "CORE EXPOSED", "SHARD STORM"];
      const label = labels[nextPhase];
      const shockColor = reaper
        ? (nextPhase === 2 ? "#e6d6ff" : "#8a63ff")
        : sovereign
          ? (nextPhase === 2 ? "#ffcf66" : "#ff6b3d")
          : (nextPhase === 2 ? "#ffcf66" : "#ff7b5c");
      this.emitShockwave(e.x, e.y, 24, nextPhase === 2 ? 210 : 260, shockColor, 0.9);
      this.emitParticles(e.x, e.y, nextPhase === 2 ? 36 : 52, reaper ? "#d9c2ff" : sovereign ? "#ffd166" : "#9ffbe6", 60, 320, 0.95, 4.4);
      this.emitParticles(
        e.x,
        e.y,
        24,
        reaper
          ? (nextPhase === 2 ? "#b48cff" : "#6d4cff")
          : sovereign
            ? (nextPhase === 2 ? "#ffb347" : "#ff7b3d")
            : (nextPhase === 2 ? "#ffd166" : "#ff8a5c"),
        50,
        260,
        0.85,
        3.8
      );
      Audio.explosion(true);
      this.haptic(75);
      this.toast(`${e.type.name.toUpperCase()} · PHASE ${nextPhase} · ${label}`, "danger");
      if (nextPhase === 2) {
        e.shield = 0;
        e.salvoClock = Math.min(e.salvoClock, 1.6);
        if (reaper) e.meteorClock = Math.min(e.meteorClock == null ? 4.2 : e.meteorClock, 3.2);
        else if (sovereign) e.meteorClock = Math.min(e.meteorClock == null ? 4.2 : e.meteorClock, 3.2);
      } else {
        e.shield = 0;
        e.salvoClock = Math.min(e.salvoClock, 1.1);
        e.summonClock = Math.min(e.summonClock, 1.6);
        if (reaper) {
          e.meteorClock = Math.min(e.meteorClock == null ? 3.6 : e.meteorClock, 2.2);
          this.spawnReaperAdds(e, 3);
        } else if (sovereign) {
          e.meteorClock = Math.min(e.meteorClock == null ? 3.6 : e.meteorClock, 2.2);
          this.spawnSovereignAdds(e, 3);
        } else {
          this.spawnWardenAdds(e, 3);
        }
      }
      this.notifyHud();
    }

    spawnWardenAdds(e, count) {
      const sector = this.getCurrentSector();
      const inRift = !!(this.state.rift && this.state.rift.active);
      if (!sector || (!inRift && !(sector.spawnCounts && sector.spawnCounts.warden))) return;
      const room = Math.max(0, (inRift ? 16 : 28) - this.state.enemies.length);
      const total = Math.min(count, room);
      const waveScale = inRift ? this.riftScale(e.riftWave || this.state.rift.wave) : null;
      const addWave = inRift ? e.riftWave || this.state.rift.wave : 0;
      for (let i = 0; i < total; i++) {
        const typeId = i % 2 === 0 ? "viperion" : "sentinel";
        const t = C.NPC_TYPES[typeId];
        if (!t) continue;
        const a = rand(0, Math.PI * 2);
        const r = rand(80, 140);
        const x = clamp(e.x + Math.cos(a) * r, 90, C.WORLD.width - 90);
        const y = clamp(e.y + Math.sin(a) * r, 90, C.WORLD.height - 90);
        const hull = Math.round(t.hull * 0.7 * (waveScale ? waveScale.hull : 1));
        const shield = Math.round(t.shield * 0.7 * (waveScale ? waveScale.shield : 1));
        this.state.enemies.push({
          id: ++this.npcSerial,
          type: t,
          x,
          y,
          tx: e.x,
          ty: e.y,
          angle: a,
          hull,
          maxHull: hull,
          shield,
          maxShield: shield,
          fireClock: rand(0.8, 1.6),
          lastHit: -99,
          hitFlash: 0,
          strafeDir: Math.random() < 0.5 ? -1 : 1,
          shardling: true,
          damageMult: waveScale ? waveScale.damage : 1,
          speedMult: waveScale ? waveScale.speed : 1,
          rift: inRift,
          riftWave: addWave
        });
      }
      this.emitParticles(e.x, e.y, 26, "#9ffbe6", 70, 280, 0.75, 3.6);
      this.emitShockwave(e.x, e.y, 18, 150, "#7ef7d4", 0.6);
      this.toast("SHARD WARDEN · SHARDS SPLIT", "danger");
    }

    spawnSovereignAdds(e, count) {
      const sector = this.getCurrentSector();
      const inRift = !!(this.state.rift && this.state.rift.active);
      if (!sector || (!inRift && !(sector.spawnCounts && sector.spawnCounts.sovereign))) return;
      const room = Math.max(0, (inRift ? 16 : 28) - this.state.enemies.length);
      const total = Math.min(count, room);
      const waveScale = inRift ? this.riftScale(e.riftWave || this.state.rift.wave) : null;
      const addWave = inRift ? e.riftWave || this.state.rift.wave : 0;
      for (let i = 0; i < total; i++) {
        const typeId = i % 2 === 0 ? "pyre" : "lancer";
        const t = C.NPC_TYPES[typeId];
        if (!t) continue;
        const a = rand(0, Math.PI * 2);
        const r = rand(90, 150);
        const x = clamp(e.x + Math.cos(a) * r, 90, C.WORLD.width - 90);
        const y = clamp(e.y + Math.sin(a) * r, 90, C.WORLD.height - 90);
        const hull = Math.round(t.hull * 0.7 * (waveScale ? waveScale.hull : 1));
        const shield = Math.round(t.shield * 0.7 * (waveScale ? waveScale.shield : 1));
        this.state.enemies.push({
          id: ++this.npcSerial,
          type: t,
          x,
          y,
          tx: e.x,
          ty: e.y,
          angle: a,
          hull,
          maxHull: hull,
          shield,
          maxShield: shield,
          fireClock: rand(0.9, 1.7),
          lastHit: -99,
          hitFlash: 0,
          strafeDir: Math.random() < 0.5 ? -1 : 1,
          forgeAdd: true,
          shardling: true,
          damageMult: waveScale ? waveScale.damage : 0.8,
          speedMult: waveScale ? waveScale.speed : 0.92,
          rift: inRift,
          riftWave: addWave
        });
      }
      this.emitParticles(e.x, e.y, 26, "#ffb347", 70, 280, 0.75, 3.6);
      this.emitShockwave(e.x, e.y, 18, 150, "#ff8a3d", 0.6);
      this.toast("FORGE SOVEREIGN · FOUNDRY ESCORT LAUNCHED", "danger");
    }

    spawnReaperAdds(e, count) {
      const sector = this.getCurrentSector();
      const inRift = !!(this.state.rift && this.state.rift.active);
      if (!sector || (!inRift && !(sector.spawnCounts && sector.spawnCounts.reaper))) return;
      const room = Math.max(0, (inRift ? 16 : 28) - this.state.enemies.length);
      const total = Math.min(count, room);
      const waveScale = inRift ? this.riftScale(e.riftWave || this.state.rift.wave) : null;
      const addWave = inRift ? e.riftWave || this.state.rift.wave : 0;
      for (let i = 0; i < total; i++) {
        const typeId = i % 2 === 0 ? "wraith" : "aegis";
        const t = C.NPC_TYPES[typeId];
        if (!t) continue;
        const a = rand(0, Math.PI * 2);
        const r = rand(90, 160);
        const x = clamp(e.x + Math.cos(a) * r, 90, C.WORLD.width - 90);
        const y = clamp(e.y + Math.sin(a) * r, 90, C.WORLD.height - 90);
        const hull = Math.round(t.hull * 0.7 * (waveScale ? waveScale.hull : 1));
        const shield = Math.round(t.shield * 0.7 * (waveScale ? waveScale.shield : 1));
        const npc = {
          id: ++this.npcSerial,
          type: t,
          x,
          y,
          tx: e.x,
          ty: e.y,
          angle: a,
          hull,
          maxHull: hull,
          shield,
          maxShield: shield,
          fireClock: rand(0.9, 1.7),
          lastHit: -99,
          hitFlash: 0,
          strafeDir: Math.random() < 0.5 ? -1 : 1,
          voidAdd: true,
          damageMult: waveScale ? waveScale.damage : 0.86,
          speedMult: waveScale ? waveScale.speed : 0.96,
          rift: inRift,
          riftWave: addWave
        };
        if (typeId === "wraith") {
          npc.blinkClock = rand(2.4, 3.6);
          npc.phaseTimer = 0;
        }
        this.state.enemies.push(npc);
      }
      this.emitParticles(e.x, e.y, 26, "#c58cff", 70, 280, 0.75, 3.6);
      this.emitShockwave(e.x, e.y, 18, 150, "#8a63ff", 0.6);
      this.toast("VOID REAPER · GRAVE ESCORTS PHASED IN", "danger");
    }

    fireBossAttack(e, p) {
      if (e.type.id === "sovereign") this.fireSovereignBossAttack(e, p);
      else if (e.type.id === "reaper") this.fireReaperBossAttack(e, p);
      else this.fireWardenBossAttack(e, p);
    }

    fireReaperBossAttack(e, p) {
      const phase = e.phase || 1;
      e.fireClock = phase >= 3 ? 1.55 : phase === 2 ? 1.85 : e.type.fireRate;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const px = -dy / d;
      const py = dx / d;
      const sides = phase === 1 ? [-1, 1] : phase === 2 ? [-1, 0, 1] : [-1.5, -0.5, 0.5, 1.5];
      const spacing = phase >= 3 ? 30 : 24;
      const color = phase >= 3 ? "#d9c2ff" : phase === 2 ? "#b48cff" : "#8f6bff";
      for (const side of sides) {
        const tx = p.x + px * side * spacing;
        const ty = p.y + py * side * spacing;
        this.state.beams.push({
          x1: e.x,
          y1: e.y,
          x2: tx,
          y2: ty,
          color,
          width: side === 0 ? 3.8 : 2.6,
          life: 0.16,
          maxLife: 0.16
        });
      }
      Audio.enemyLaser();
      const scaled = (e.type.damage + (phase >= 2 ? 4 : 0) + (phase >= 3 ? 2 : 0)) * (e.damageMult || 1);
      this.damagePlayer(Math.max(1, Math.round(scaled)));
    }

    queueReaperSalvo(e, p, phase) {
      const baseAngle = Math.atan2(p.y - e.y, p.x - e.x);
      const color = phase >= 3 ? "#d9c2ff" : phase === 2 ? "#b48cff" : "#8f6bff";
      if (phase <= 1) {
        const range = 430;
        const tx = clamp(e.x + Math.cos(baseAngle) * range, 30, C.WORLD.width - 30);
        const ty = clamp(e.y + Math.sin(baseAngle) * range, 30, C.WORLD.height - 30);
        const damage = Math.max(1, Math.round(28 * (e.damageMult || 1)));
        this.state.telegraphs.push({
          x1: e.x,
          y1: e.y,
          x2: tx,
          y2: ty,
          width: 7.2,
          color,
          life: 0.95,
          maxLife: 0.95,
          damage
        });
        this.emitFloater(e.x, e.y - e.type.radius - 16, "VOID LANCE CHARGING", "#b48cff");
      } else {
        const range = 380;
        const offsets =
          phase >= 3
            ? [0, Math.PI / 3, (Math.PI * 2) / 3, Math.PI, (Math.PI * 4) / 3, (Math.PI * 5) / 3]
            : [0, Math.PI / 2, Math.PI, -Math.PI / 2];
        const damage = Math.max(1, Math.round((phase >= 3 ? 28 : 24) * (e.damageMult || 1)));
        for (const off of offsets) {
          const a = baseAngle + off;
          const tx = clamp(e.x + Math.cos(a) * range, 30, C.WORLD.width - 30);
          const ty = clamp(e.y + Math.sin(a) * range, 30, C.WORLD.height - 30);
          this.state.telegraphs.push({
            x1: e.x,
            y1: e.y,
            x2: tx,
            y2: ty,
            width: phase >= 3 ? 5.0 : 5.4,
            color,
            life: phase >= 3 ? 0.85 : 1.0,
            maxLife: phase >= 3 ? 0.85 : 1.0,
            damage
          });
        }
        this.emitFloater(e.x, e.y - e.type.radius - 16, phase >= 3 ? "VOID STAR CHARGING" : "ECLIPSE CROSS CHARGING", color);
      }
      Audio.gateReady();
    }

    queueReaperRifts(e, p, phase) {
      const count = phase >= 3 ? 4 : 3;
      const damage = Math.max(1, Math.round((phase >= 3 ? 26 : 22) * (e.damageMult || 1)));
      for (let i = 0; i < count; i++) {
        let tx = p.x;
        let ty = p.y;
        if (i > 0) {
          const a = (i / count) * Math.PI * 2 + (e.id || 1) * 0.7;
          const r = i % 2 === 0 ? rand(72, 100) : rand(110, 150);
          tx = clamp(p.x + Math.cos(a) * r, 80, C.WORLD.width - 80);
          ty = clamp(p.y + Math.sin(a) * r, 80, C.WORLD.height - 80);
        }
        this.state.telegraphs.push({
          zone: true,
          x: tx,
          y: ty,
          radius: phase >= 3 ? 58 : 64,
          color: "#8f6bff",
          accent: "#e6d6ff",
          damage,
          life: 1.05,
          maxLife: 1.05
        });
      }
      this.emitFloater(e.x, e.y - e.type.radius - 16, "GRAVITY RIFTS INBOUND", "#b48cff");
      Audio.gateReady();
    }

    fireSovereignBossAttack(e, p) {
      const phase = e.phase || 1;
      e.fireClock = phase >= 3 ? 1.5 : phase === 2 ? 1.8 : e.type.fireRate;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const px = -dy / d;
      const py = dx / d;
      const sides = phase === 1 ? [-1, 1] : phase === 2 ? [-1, 0, 1] : [-1.5, -0.5, 0.5, 1.5];
      const spacing = phase >= 3 ? 30 : 24;
      const color = phase >= 3 ? "#ff6b3d" : phase === 2 ? "#ff8a3d" : "#ffb347";
      for (const side of sides) {
        const tx = p.x + px * side * spacing;
        const ty = p.y + py * side * spacing;
        this.state.beams.push({
          x1: e.x,
          y1: e.y,
          x2: tx,
          y2: ty,
          color,
          width: side === 0 ? 3.8 : 2.6,
          life: 0.16,
          maxLife: 0.16
        });
      }
      Audio.enemyLaser();
      const scaled = (e.type.damage + (phase >= 2 ? 4 : 0) + (phase >= 3 ? 2 : 0)) * (e.damageMult || 1);
      this.damagePlayer(Math.max(1, Math.round(scaled)));
    }

    queueSovereignSalvo(e, p, phase) {
      const baseAngle = Math.atan2(p.y - e.y, p.x - e.x);
      if (phase <= 1) {
        const range = 340;
        const tx = clamp(e.x + Math.cos(baseAngle) * range, 30, C.WORLD.width - 30);
        const ty = clamp(e.y + Math.sin(baseAngle) * range, 30, C.WORLD.height - 30);
        const damage = Math.max(1, Math.round(26 * (e.damageMult || 1)));
        this.state.telegraphs.push({
          x1: e.x,
          y1: e.y,
          x2: tx,
          y2: ty,
          width: 6.4,
          color: "#ffb347",
          life: 0.95,
          maxLife: 0.95,
          damage
        });
        this.emitFloater(e.x, e.y - e.type.radius - 16, "SOLAR LANCE CHARGING", "#ffb347");
      } else {
        const range = 360;
        const offsets = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
        const damage = Math.max(1, Math.round((phase >= 3 ? 28 : 24) * (e.damageMult || 1)));
        const color = phase >= 3 ? "#ff6b3d" : "#ff8a3d";
        for (const off of offsets) {
          const a = baseAngle + off;
          const tx = clamp(e.x + Math.cos(a) * range, 30, C.WORLD.width - 30);
          const ty = clamp(e.y + Math.sin(a) * range, 30, C.WORLD.height - 30);
          this.state.telegraphs.push({
            x1: e.x,
            y1: e.y,
            x2: tx,
            y2: ty,
            width: phase >= 3 ? 5.6 : 5.2,
            color,
            life: phase >= 3 ? 0.85 : 1.0,
            maxLife: phase >= 3 ? 0.85 : 1.0,
            damage
          });
        }
        this.emitFloater(e.x, e.y - e.type.radius - 16, "SOLAR CROSS CHARGING", color);
      }
      Audio.gateReady();
    }

    queueSovereignMeteors(e, p, phase) {
      const count = phase >= 3 ? 5 : 3;
      const damage = Math.max(1, Math.round((phase >= 3 ? 22 : 18) * (e.damageMult || 1)));
      for (let i = 0; i < count; i++) {
        let tx = p.x;
        let ty = p.y;
        if (i > 0) {
          const a = (i / count) * Math.PI * 2 + (e.id || 1) * 0.7;
          const r = i % 2 === 0 ? rand(72, 96) : rand(104, 140);
          tx = clamp(p.x + Math.cos(a) * r, 80, C.WORLD.width - 80);
          ty = clamp(p.y + Math.sin(a) * r, 80, C.WORLD.height - 80);
        }
        this.state.telegraphs.push({
          zone: true,
          x: tx,
          y: ty,
          radius: phase >= 3 ? 58 : 64,
          color: "#ff9748",
          accent: "#ffd166",
          damage,
          life: 1.05,
          maxLife: 1.05
        });
      }
      this.emitFloater(e.x, e.y - e.type.radius - 16, "METEOR RAIN INBOUND", "#ff9748");
      Audio.gateReady();
    }

    resolveSovereignZone(tg) {
      const s = this.state;
      const p = s.player;
      this.emitShockwave(tg.x, tg.y, 8, (tg.radius || 60) * 1.6, tg.color || "#ff9748", 0.45);
      this.emitParticles(tg.x, tg.y, 16, tg.accent || tg.color || "#ffd166", 40, 220, 0.5, 3.2);
      this.haptic(16);
      if (!p || p.dead) return;
      if (s.inSafeZone || s.invulnTimer > 0) return;
      const hitR = (tg.radius || 60) + s.stats.ship.radius * 0.5;
      if (dist(p.x, p.y, tg.x, tg.y) <= hitR) {
        this.damagePlayer(tg.damage || 18);
      }
    }

    fireWardenBossAttack(e, p) {
      const phase = e.phase || 1;
      e.fireClock = phase >= 3 ? 1.6 : phase === 2 ? 2.0 : e.type.fireRate;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const px = -dy / d;
      const py = dx / d;
      const sides = phase === 1 ? [0] : phase === 2 ? [-1, 0, 1] : [-1.5, -0.5, 0.5, 1.5];
      const spacing = phase >= 3 ? 34 : 28;
      for (const side of sides) {
        const tx = p.x + px * side * spacing;
        const ty = p.y + py * side * spacing;
        this.state.beams.push({
          x1: e.x,
          y1: e.y,
          x2: tx,
          y2: ty,
          color: phase >= 3 ? "#ff8a5c" : e.type.color,
          width: side === 0 ? 3.8 : 2.2,
          life: 0.16,
          maxLife: 0.16
        });
      }
      Audio.enemyLaser();
      const scaled = (e.type.damage + (phase >= 2 ? 4 : 0) + (phase >= 3 ? 2 : 0)) * (e.damageMult || 1);
      this.damagePlayer(Math.max(1, Math.round(scaled)));
    }

    queuePyreLance(e, p) {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const range = Math.min(430, Math.max(230, d + 70));
      const tx = clamp(e.x + (dx / d) * range, 30, C.WORLD.width - 30);
      const ty = clamp(e.y + (dy / d) * range, 30, C.WORLD.height - 30);
      const damage = Math.max(1, Math.round(e.type.damage * (e.damageMult || 1)));
      this.state.telegraphs.push({
        x1: e.x,
        y1: e.y,
        x2: tx,
        y2: ty,
        width: 5.2,
        color: e.type.color,
        life: 0.9,
        maxLife: 0.9,
        damage,
        overheat: true
      });
      this.emitFloater(e.x, e.y - e.type.radius - 16, "SOLAR LANCE CHARGING", "#ffb36b");
      Audio.gateReady();
    }

    queueWardenSalvo(e, p, phase) {
      const baseAngle = Math.atan2(p.y - e.y, p.x - e.x);
      const range = 320;
      const offsets = phase >= 3 ? [-0.22, 0, 0.22] : phase === 2 ? [-0.1, 0.1] : [0];
      const railDamage = Math.max(1, Math.round((phase >= 3 ? 20 : phase === 2 ? 26 : 18) * (e.damageMult || 1)));
      for (const off of offsets) {
        const a = baseAngle + off;
        this.state.telegraphs.push({
          x1: e.x,
          y1: e.y,
          x2: e.x + Math.cos(a) * range,
          y2: e.y + Math.sin(a) * range,
          width: phase >= 3 ? 5.0 : phase === 2 ? 5.6 : 5.2,
          color: phase >= 3 ? "#ff8a5c" : phase === 2 ? "#ffd166" : "#7ef7d4",
          life: 0.95,
          maxLife: 0.95,
          damage: railDamage
        });
      }
      this.emitFloater(e.x, e.y - e.type.radius - 16, "RAIL SALVO CHARGING", phase >= 2 ? "#ffd166" : "#9ffbe6");
      Audio.gateReady();
    }

    resolveWardenRail(tg) {
      const p = this.state.player;
      if (!p || p.dead) return;
      const vx = tg.x2 - tg.x1;
      const vy = tg.y2 - tg.y1;
      const len2 = vx * vx + vy * vy;
      if (len2 <= 0.0001) return;
      const t = clamp(((p.x - tg.x1) * vx + (p.y - tg.y1) * vy) / len2, 0, 1);
      const cx = tg.x1 + vx * t;
      const cy = tg.y1 + vy * t;
      const d = dist(p.x, p.y, cx, cy);
      const radius = Math.max(18, (tg.width || 5) * 3.2 + this.state.stats.ship.radius * 0.5);
      this.emitParticles(cx, cy, 8, tg.color, 30, 140, 0.35, 2.8);
      if (d <= radius) {
        this.emitShockwave(p.x, p.y, 8, 56, tg.color, 0.35);
        if (tg.overheat) {
          this.state.boostTimer = 0;
          this.state.boostCooldown = Math.max(this.state.boostCooldown, 2.0);
          this.emitFloater(p.x, p.y - 30, "SYSTEM OVERHEAT", tg.color);
        }
        this.damagePlayer(tg.damage || 18);
      }
    }

    destroyEnemy(e, source) {
      const idx = this.state.enemies.indexOf(e);
      if (idx === -1) return;
      this.state.enemies.splice(idx, 1);
      if (this.state.target === e) {
        this.state.target = null;
        this.state.firing = false;
      }

      const sector = this.getCurrentSector();
      const mult = sector.rewardMult;
      const isBoss = !!e.isBoss;
      const large =
        isBoss ||
        e.type.id === "sentinel" ||
        e.type.id === "overlord" ||
        e.type.id === "archon" ||
        e.type.id === "lancer" ||
        e.type.id === "pyre" ||
        e.type.id === "aegis" ||
        e.type.id === "sovereign" ||
        e.type.id === "reaper";
      if (isBoss) {
        const bossCore = e.type.id === "reaper" ? "#d9c2ff" : e.type.id === "sovereign" ? "#ffd166" : "#fff0a8";
        const bossAccent = e.type.id === "reaper" ? "#7c56ff" : e.type.id === "sovereign" ? "#ff6b3d" : "#ff9a66";
        const bossShock = e.type.id === "reaper" ? "#b48cff" : e.type.id === "sovereign" ? "#ffb347" : "#9ffbe6";
        this.emitParticles(e.x, e.y, 78, e.type.color, 50, 430, 1.3, 6.4);
        this.emitParticles(e.x, e.y, 36, bossCore, 50, 320, 0.85, 4.2);
        this.emitParticles(e.x, e.y, 28, bossAccent, 40, 280, 0.9, 3.8);
        this.emitShockwave(e.x, e.y, 18, 330, bossShock, 0.95);
        this.emitShockwave(e.x, e.y, 8, 220, "#ffd166", 0.75);
      } else {
        this.emitParticles(e.x, e.y, large ? 36 : 20, e.type.color, 40, large ? 260 : 180, large ? 0.9 : 0.6, large ? 4.8 : 3.2);
        this.emitParticles(e.x, e.y, 12, "#fff0a8", 30, 140, 0.45, 3);
        this.emitShockwave(e.x, e.y, 10, e.type.radius * 3.2, e.type.color, 0.55);
      }

      Audio.explosion(large);
      this.haptic(isBoss ? 120 : large ? 58 : 28);
      const baseAe = Math.max(0, Math.floor(Number(e.type.aetherium) || 0));

      if (this.state.rift.active) {
        const r = this.state.rift;
        const baseScore = this.riftEnemyScoreFor(e.type, isBoss, r.wave);
        r.score += baseScore;
        r.kills += 1;
        const rewardMult = 1 + Math.min(1.5, (r.wave - 1) * 0.06);
        const cr = Math.max(10, Math.round(e.type.credits * 0.35 * rewardMult));
        const xp = Math.max(10, Math.round(e.type.xp * 0.4 * rewardMult));
        const ae = baseAe > 0 ? Math.max(1, Math.ceil(baseAe * 0.5)) : 0;
        this.state.kills += 1;
        Achievements.recordKill(this.state.career, e.type.id);
        if (source === "drone") Achievements.recordDroneKill(this.state.career);
        const beatBest = Achievements.recordRiftScore(this.state.career, r.score);
        r.bestScore = this.state.career.riftBestScore;
        if (r.score > r.prevBestScore) r.newBest = true;
        this.addRewards(cr, xp, ae);
        if (ae > 0) this.emitFloater(e.x, e.y - e.type.radius - 20, `+${ae} AE`, "#c58cff");
        this.rollModuleDrop(e);
        this.emitFloater(e.x, e.y - e.type.radius - 8, `+${baseScore} PTS`, isBoss ? "#ffd166" : "#d8a7ff");
        this.pushKillFeed(e.type.name, source || "laser", {
          meta: `+${baseScore} PTS`,
          boss: isBoss,
          rift: !isBoss
        });
        if (beatBest && r.prevBestScore > 0) this.toast("NEW RIFT HIGH SCORE", "gold");
        this.refreshAchievements();
        if (this.state.enemies.length === 0 && r.phase === "combat") this.completeRiftWave();
        this.notifyHud();
        return;
      }

      const cr = Math.round(e.type.credits * mult);
      const xp = Math.round(e.type.xp * mult);
      const ae = baseAe;
      this.state.kills += 1;
      Achievements.recordKill(this.state.career, e.type.id);
      if (source === "drone") Achievements.recordDroneKill(this.state.career);
      this.addRewards(cr, xp, ae);
      if (ae > 0) this.emitFloater(e.x, e.y - e.type.radius - 20, `+${ae} AE`, "#c58cff");
      this.pushKillFeed(e.type.name, source || "laser", {
        meta: `+${cr} CR · +${xp} XP${ae > 0 ? ` · +${ae} AE` : ""}`,
        boss: isBoss
      });
      this.trackMissionEvent({ type: "kill", enemy: e.type.id, sector: this.state.sectorId });
      this.refreshAchievements();

      const dropCr = Math.round(cr * rand(0.35, 0.62));
      const dropXp = Math.round(xp * rand(0.2, 0.38));
      let bonusAmmo = null;
      if (e.type.id === "reaper") {
        bonusAmmo = { id: "x4", qty: 80 };
      } else if (e.type.id === "wraith") {
        bonusAmmo = { id: "sab", qty: 26 };
      } else if (e.type.id === "aegis") {
        bonusAmmo = { id: "x4", qty: 28 };
      } else if (e.type.id === "warden") {
        bonusAmmo = { id: "sab", qty: 110 };
      } else if (e.type.id === "sovereign") {
        bonusAmmo = { id: "x3", qty: 90 };
      } else if (e.type.id === "archon") {
        bonusAmmo = { id: "x3", qty: 55 };
      } else if (e.type.id === "lancer") {
        bonusAmmo = { id: "x3", qty: 22 };
      } else if (e.type.id === "pyre") {
        bonusAmmo = { id: "x3", qty: 30 };
      } else if (e.type.id === "overlord") {
        bonusAmmo = { id: Math.random() < 0.55 ? "x3" : "sab", qty: 28 };
      } else if (e.type.id === "sentinel" || e.type.id === "viperion") {
        bonusAmmo = { id: Math.random() < 0.5 ? "x2" : "sab", qty: 22 };
      } else if (e.type.id === "corsair" && Math.random() < 0.55) {
        bonusAmmo = { id: "x2", qty: 18 };
      } else if (e.type.id === "skimmer" && Math.random() < 0.35) {
        bonusAmmo = { id: "x2", qty: 12 };
      }
      this.spawnCargo(e.x + rand(-24, 24), e.y + rand(-24, 24), dropCr, dropXp, bonusAmmo);
      if (isBoss) {
        this.spawnCargo(e.x + rand(-60, 60), e.y + rand(-60, 60), Math.round(cr * 0.45), Math.round(xp * 0.3), { id: "x3", qty: 70 });
        this.spawnCargo(e.x + rand(-60, 60), e.y + rand(-60, 60), Math.round(cr * 0.3), Math.round(xp * 0.2), { id: "sab", qty: 45 });
        if (e.type.id === "sovereign") {
          this.spawnCargo(e.x + rand(-60, 60), e.y + rand(-60, 60), Math.round(cr * 0.24), Math.round(xp * 0.16), { id: "sab", qty: 60 });
        } else if (e.type.id === "reaper") {
          this.spawnCargo(e.x + rand(-60, 60), e.y + rand(-60, 60), Math.round(cr * 0.24), Math.round(xp * 0.16), { id: "x4", qty: 60 });
        }
      }

      if (e.type.id === "reaper") {
        for (let i = 0; i < 5; i++) this.spawnOre("solarite", e.x, e.y);
        for (let i = 0; i < 2; i++) this.spawnOre("nova", e.x, e.y);
        this.spawnOre("cyan", e.x, e.y);
      } else if (e.type.id === "wraith") {
        this.spawnOre("solarite", e.x, e.y);
        this.spawnOre("nova", e.x, e.y);
      } else if (e.type.id === "aegis") {
        this.spawnOre("solarite", e.x, e.y);
        this.spawnOre("solarite", e.x, e.y);
        this.spawnOre("cyan", e.x, e.y);
      } else if (e.type.id === "warden") {
        for (let i = 0; i < 2; i++) this.spawnOre("solarite", e.x, e.y);
        for (let i = 0; i < 2; i++) this.spawnOre("nova", e.x, e.y);
      } else if (e.type.id === "sovereign") {
        for (let i = 0; i < 4; i++) this.spawnOre("solarite", e.x, e.y);
        for (let i = 0; i < 2; i++) this.spawnOre("nova", e.x, e.y);
      } else if (e.type.id === "lancer") {
        this.spawnOre("nova", e.x, e.y);
      } else if (e.type.id === "pyre") {
        this.spawnOre("solarite", e.x, e.y);
        this.spawnOre("nova", e.x, e.y);
      } else if (e.type.id === "overlord") {
        this.spawnOre("nova", e.x, e.y);
        this.spawnOre("nova", e.x, e.y);
      } else if (e.type.id === "archon") {
        this.spawnOre("solarite", e.x, e.y);
        this.spawnOre("solarite", e.x, e.y);
        this.spawnOre("nova", e.x, e.y);
      }

      this.rollModuleDrop(e);

      // Guard respawn timer by sectorEpoch so changing sectors never leaks cross-sector spawns.
      const epoch = this.sectorEpoch;
      const typeId = e.type.id;
      if (isBoss) {
        const bossTypeId = e.type.id;
        const bossName = e.type.name.toUpperCase();
        setTimeout(() => {
          if (this.state.rift && this.state.rift.active) return;
          if (this.sectorEpoch !== epoch) return;
          const currentSector = C.getSector(this.state.sectorId);
          if (!currentSector || !(currentSector.spawnCounts && currentSector.spawnCounts[bossTypeId])) return;
          if (this.state.enemies.some((n) => n.isBoss)) return;
          const boss = this.spawnNpc(bossTypeId, true);
          if (boss && this.state.mode === "playing") {
            this.toast(`${bossName} REFORMED · PHASE 1`, "danger");
            this.haptic(50);
          }
        }, 12000);
      } else {
        const targetCount = sector.spawnCounts[typeId] || 0;
        setTimeout(() => {
          if (this.sectorEpoch !== epoch) return;
          if (this.state.enemies.filter((n) => n.type.id === typeId).length < targetCount) {
            this.spawnNpc(typeId, true);
          }
        }, 3400);
      }
      this.notifyHud();
    }

    updateVitalWarnings(dt, s, p) {
      if (!s.vitalWarn) s.vitalWarn = { hullClock: 0, shieldClock: 0 };
      const vw = s.vitalWarn;
      const maxHull = Math.max(1, s.stats.maxHull);
      const maxShield = Math.max(1, s.stats.maxShield);
      const hullRatio = p.hull / maxHull;
      const shieldRatio = p.shield / maxShield;
      const hullLow = !p.dead && !s.inSafeZone && hullRatio <= 0.3;
      const shieldLow = !p.dead && !s.inSafeZone && s.inCombat && shieldRatio <= 0.25;

      if (hullLow) {
        vw.hullClock = (vw.hullClock || 0) - dt;
        if (vw.hullClock <= 0) {
          const severe = hullRatio <= 0.15;
          if (Audio.lowHullWarning) Audio.lowHullWarning(severe);
          vw.hullClock = severe ? 1.3 : 1.9;
        }
      } else {
        vw.hullClock = 0;
      }

      if (shieldLow) {
        vw.shieldClock = (vw.shieldClock || 0) - dt;
        if (vw.shieldClock <= 0) {
          if (Audio.lowShieldWarning) Audio.lowShieldWarning();
          vw.shieldClock = 2.6;
        }
      } else {
        vw.shieldClock = 0;
      }
    }

    damagePlayer(amount) {
      if (this.state.player.dead || this.state.invulnTimer > 0 || this.state.inSafeZone) return;
      this.state.lastDamageAt = this.state.time;
      this.state.lastCombatAt = this.state.time;

      const reduction = clamp(Number(this.state.stats && this.state.stats.damageReduction) || 0, 0, 0.9);
      let remain = Math.max(1, Math.round(Number(amount) * (1 - reduction)));
      const absorbed = Math.min(this.state.player.shield, remain);
      this.state.player.shield -= absorbed;
      remain -= absorbed;
      const p = this.state.player;
      if (absorbed > 0) {
        p.shieldFlash = 0.28;
        this.emitDamageNumber(p.x, p.y - 30, absorbed, "shield", {
          offsetX: remain > 0 ? -16 : 0,
          offsetY: remain > 0 ? -4 : 0,
          life: 0.8
        });
      }
      if (remain > 0) {
        p.hull = Math.max(0, p.hull - remain);
        p.hitFlash = 0.14;
        this.emitDamageNumber(p.x, p.y - 24, remain, "hull", {
          offsetX: absorbed > 0 ? 16 : 0,
          offsetY: absorbed > 0 ? 8 : 0,
          size: 14,
          life: 0.8
        });
      }

      if (this.state.player.hull <= 0) {
        this.state.player.dead = true;
        this.state.player.vx = 0;
        this.state.player.vy = 0;
        this.state.dest = null;
        this.clearTarget();
        this.emitParticles(this.state.player.x, this.state.player.y, 40, "#38e2ff", 50, 260, 0.9, 4.2);
        this.emitParticles(this.state.player.x, this.state.player.y, 24, "#ff9e58", 40, 220, 0.75, 3.6);
        this.emitShockwave(this.state.player.x, this.state.player.y, 12, 110, "#ff5c77", 0.65);
        Audio.explosion(true);
        this.haptic(90);
        Achievements.recordDeath(this.state.career);
        if (this.state.rift.active && !this.state.rift.over) {
          this.toast("RIFT TRIAL ENDED · SHIP DESTROYED", "danger");
          this.finishRiftTrial();
          return;
        }
        if (!this.state.rift.active) this.state.respawnTimer = C.WORLD.respawnSeconds;
        this.saveNow();
        this.notifyHud();
      }
    }

    respawnPlayer() {
      if (this.state.rift.active) return;
      this.state.player.dead = false;
      this.state.sectorId = C.WORLD.defaultSectorId;
      this.populateSector(this.state.sectorId);
      this.state.player.x = C.WORLD.baseX;
      this.state.player.y = C.WORLD.baseY + 95;
      this.state.player.vx = 0;
      this.state.player.vy = 0;
      this.state.player.hull = this.state.stats.maxHull;
      this.state.player.shield = this.state.stats.maxShield;
      this.state.invulnTimer = C.WORLD.invulnSeconds;
      this.resetDronePosition();
      this.state.warpFlash = 0.7;
      this.state.warpColor = "#38e2ff";
      this.state.lastDamageAt = this.state.time - 10;
      this.state.lastCombatAt = this.state.time - 10;
      this.state.rsbCooldown = 0;
      this.state.vitalWarn = { hullClock: 0, shieldClock: 0 };
      this.snapCamera();
      this.emitShockwave(this.state.player.x, this.state.player.y, 14, 90, "#38e2ff", 0.55);
      Audio.respawn();
      this.toast("SHIP RECOVERED AT A-1 BASE", "cyan");
      this.saveNow();
      this.notifyHud();
    }

    buyShip(shipId) {
      const ship = C.SHIPS[shipId];
      if (!ship) return { ok: false, message: "Ship unavailable." };
      if (this.state.ownedShipIds.includes(shipId)) return { ok: false, message: `${ship.name} is already in your fleet.` };
      const useAetherium = ship.currency === "aetherium";
      const balance = useAetherium ? this.state.aetherium || 0 : this.state.credits;
      const currencyCode = useAetherium ? "AE" : "CR";
      if (balance < ship.price) {
        Audio.error();
        const missing = (ship.price - balance).toLocaleString("en-US");
        return { ok: false, message: `Need ${missing} more ${currencyCode} for ${ship.name}.` };
      }
      if (useAetherium) this.state.aetherium -= ship.price;
      else this.state.credits -= ship.price;
      this.state.ownedShipIds.push(shipId);
      Achievements.recordShipBought(this.state.career);
      Audio.purchase();
      this.haptic(30);
      this.saveNow();
      this.refreshAchievements();
      this.notifyHud();
      return {
        ok: true,
        message: `${ship.name} acquired for ${ship.price.toLocaleString("en-US")} ${currencyCode}! Tap EQUIP to fly it.`
      };
    }

    equipShip(shipId) {
      if (!this.state.ownedShipIds.includes(shipId)) return { ok: false, message: "Purchase this ship first." };
      if (this.state.activeShipId === shipId) return { ok: true, message: `${C.SHIPS[shipId].name} is active.` };
      const hullRatio = clamp(this.state.player.hull / this.state.stats.maxHull, 0.1, 1);
      const shieldRatio = clamp(this.state.player.shield / this.state.stats.maxShield, 0, 1);
      this.state.activeShipId = shipId;
      this.state.stats = C.computeShipStats(
        shipId,
        this.state.upgrades,
        C.resolveLoadout(this.state.moduleLoadouts, shipId, this.state.modules),
        C.resolveEquipmentLoadout(this.state.equipmentLoadouts, shipId, this.state.equipment)
      );
      this.state.player.hull = Math.round(this.state.stats.maxHull * hullRatio);
      this.state.player.shield = Math.round(this.state.stats.maxShield * shieldRatio);
      this.resetDronePosition();
      Audio.purchase();
      this.haptic(20);
      this.saveNow();
      this.notifyHud();
      return { ok: true, message: `${this.state.stats.ship.name} equipped.` };
    }

    buyUpgrade(upgradeId) {
      const def = C.UPGRADES[upgradeId];
      if (!def) return { ok: false, message: "Upgrade unavailable." };
      const cur = this.state.upgrades[upgradeId] || 0;
      if (cur >= def.maxLevel) return { ok: false, message: `${def.name} is at max level.` };
      if (def.requiresUpgrade) {
        const reqDef = C.UPGRADES[def.requiresUpgrade];
        const reqLvl = this.state.upgrades[def.requiresUpgrade] || 0;
        if (reqDef && reqLvl < 1) {
          Audio.error();
          return { ok: false, message: `Requires ${reqDef.name} LVL 1.` };
        }
      }
      const costInfo = C.getUpgradeCostInfo(upgradeId, cur);
      if (!costInfo) return { ok: false, message: `${def.name} is at max level.` };
      const useAe = costInfo.currency === "aetherium";
      const balance = useAe ? this.state.aetherium || 0 : this.state.credits;
      if (balance < costInfo.amount) {
        Audio.error();
        const missing = (costInfo.amount - balance).toLocaleString("en-US");
        return { ok: false, message: `Need ${missing} more ${costInfo.code}.` };
      }
      if (useAe) this.state.aetherium -= costInfo.amount;
      else this.state.credits -= costInfo.amount;
      this.state.upgrades[upgradeId] = cur + 1;
      Achievements.recordUpgradeBought(this.state.career);

      const hullRatio = clamp(this.state.player.hull / this.state.stats.maxHull, 0, 1);
      const shieldRatio = clamp(this.state.player.shield / this.state.stats.maxShield, 0, 1);
      this.state.stats = C.computeShipStats(
        this.state.activeShipId,
        this.state.upgrades,
        this.getActiveModuleItems(),
        this.getActiveEquipmentItems()
      );
      this.state.player.hull = Math.min(this.state.stats.maxHull, Math.round(this.state.stats.maxHull * Math.max(hullRatio, upgradeId === "hull" ? 1 : hullRatio)));
      this.state.player.shield = Math.min(this.state.stats.maxShield, Math.round(this.state.stats.maxShield * Math.max(shieldRatio, upgradeId === "shield" ? 1 : shieldRatio)));
      if (upgradeId === "drone") this.resetDronePosition();

      Audio.purchase();
      this.haptic(28);
      this.saveNow();
      this.refreshAchievements();
      this.notifyHud();
      return {
        ok: true,
        message: `${def.name} upgraded to LVL ${cur + 1}!`,
        currency: costInfo.currency,
        cost: costInfo.amount
      };
    }

    toggleAudio() {
      this.state.settings.audio = !this.state.settings.audio;
      if (this.state.settings.audio && !(this.state.settings.audioVolume > 0)) {
        this.state.settings.audioVolume = 100;
        Audio.setVolume(100);
      }
      Audio.setEnabled(this.state.settings.audio);
      if (this.state.settings.audio) Audio.uiClick();
      this.saveNow();
      this.notifyHud();
      return this.state.settings.audio;
    }

    setAudioVolume(percent, playPreview) {
      const n = Number(percent);
      const clamped = Number.isFinite(n) ? Math.round(clamp(n, 0, 100)) : 100;
      this.state.settings.audioVolume = clamped;
      this.state.settings.audio = clamped > 0;
      Audio.setVolume(clamped);
      Audio.setEnabled(this.state.settings.audio);
      if (playPreview && clamped > 0) Audio.uiClick();
      this.saveNow();
      this.notifyHud();
      return clamped;
    }

    toggleHaptics() {
      this.state.settings.haptics = !this.state.settings.haptics;
      if (this.state.settings.haptics) this.haptic(18);
      this.saveNow();
      return this.state.settings.haptics;
    }

    setJoystickSize(size) {
      if (!C.CONTROL_SETTINGS.joystickSizes.includes(size)) return this.state.settings.joystickSize;
      this.state.settings.joystickSize = size;
      Audio.uiClick();
      this.haptic(12);
      this.saveNow();
      this.notifyHud();
      return this.state.settings.joystickSize;
    }

    cycleJoystickSize() {
      const sizes = C.CONTROL_SETTINGS.joystickSizes;
      const cur = sizes.indexOf(this.state.settings.joystickSize);
      return this.setJoystickSize(sizes[(cur + 1) % sizes.length]);
    }

    toggleLeftHanded() {
      this.state.settings.leftHanded = !this.state.settings.leftHanded;
      Audio.uiClick();
      this.haptic(12);
      this.saveNow();
      this.notifyHud();
      return this.state.settings.leftHanded;
    }

    setDroneMode(mode, options) {
      const s = this.state;
      const stats = s.stats;
      if (!stats.droneActive) {
        Audio.error();
        this.toast("REQUIRES WINGMAN BAY LVL 1", "danger");
        return { ok: false, mode: s.droneMode, message: "Requires Wingman Bay LVL 1." };
      }
      const next = mode === "collect" ? "collect" : mode === "repair" ? "repair" : "combat";
      if (next === "collect" && !stats.salvageActive) {
        Audio.error();
        this.toast("REQUIRES SALVAGE LINK", "danger");
        return { ok: false, mode: s.droneMode, message: "Requires Salvage Link." };
      }
      if (next === "repair" && !stats.repairActive) {
        Audio.error();
        this.toast("REQUIRES REPAIR LINK", "danger");
        return { ok: false, mode: s.droneMode, message: "Requires Repair Link." };
      }
      if (s.droneMode === next) return { ok: true, mode: next, message: "" };
      s.droneMode = next;
      if (s.drone) {
        s.drone.fetching = false;
        s.drone.fetchKind = null;
        s.drone.fetchX = 0;
        s.drone.fetchY = 0;
        s.drone.repairing = false;
      }
      const auto = !!(options && options.auto);
      Audio.uiClick();
      this.haptic(12);
      if (auto) {
        this.toast("THREAT DETECTED · DRONE MODE: COMBAT", "danger");
      } else {
        this.toast(`DRONE MODE: ${next.toUpperCase()}`, next === "collect" ? "cyan" : next === "repair" ? "cyan" : "gold");
      }
      this.saveNow();
      this.notifyHud();
      return { ok: true, mode: next, message: auto ? "Threat detected, drone switched to COMBAT." : `Drone mode set to ${next.toUpperCase()}.` };
    }

    toggleDroneMode() {
      const s = this.state;
      const stats = s.stats;
      if (!stats.droneActive) return this.setDroneMode("combat");
      const modes = ["combat"];
      if (stats.salvageActive) modes.push("collect");
      if (stats.repairActive) modes.push("repair");
      if (modes.length === 1) {
        Audio.error();
        this.toast("REQUIRES SALVAGE LINK OR REPAIR LINK", "danger");
        return { ok: false, mode: "combat", message: "Requires Salvage Link or Repair Link." };
      }
      const current = modes.includes(s.droneMode) ? s.droneMode : "combat";
      const next = modes[(modes.indexOf(current) + 1) % modes.length];
      return this.setDroneMode(next);
    }

    resolveAsteroidPush(sector, ent, radius) {
      for (const a of sector.asteroids) {
        const dx = ent.x - a.x;
        const dy = ent.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = a.radius + radius;
        if (d < minD && d > 0.001) {
          const push = minD - d;
          ent.x += (dx / d) * push;
          ent.y += (dy / d) * push;
        }
      }
    }

    update(dt) {
      this.state.time += dt;
      const sector = this.getCurrentSector();

      if (this.state.mode === "title") {
        const orbit = this.state.time * 0.14;
        const anchorX = sector.hasBase ? C.WORLD.baseX : this.state.player.x;
        const anchorY = sector.hasBase ? C.WORLD.baseY : this.state.player.y;
        const tx = anchorX + Math.cos(orbit) * 140;
        const ty = anchorY + Math.sin(orbit) * 90;
        const camView = this.getCameraWorldView();
        this.state.camX = clamp(tx - camView.width / 2, 0, Math.max(0, C.WORLD.width - camView.width));
        this.state.camY = clamp(ty - camView.height / 2, 0, Math.max(0, C.WORLD.height - camView.height));
        if (sector.hasBase) {
          this.state.player.x = C.WORLD.baseX + Math.cos(orbit * 1.6) * 135;
          this.state.player.y = C.WORLD.baseY + Math.sin(orbit * 1.6) * 135;
          this.state.player.angle = orbit * 1.6 + Math.PI / 2;
        }
        this.state.player.vx = 100;
        this.state.player.vy = 0;
        return;
      }

      if (this.state.paused) return;

      const s = this.state;
      const p = s.player;

      if (s.rift.active) {
        if (s.rift.over) return;
        this.updateRift(dt);
      }

      Achievements.addPlaySeconds(this.state.career, dt);

      s.boostTimer = Math.max(0, s.boostTimer - dt);
      s.boostCooldown = Math.max(0, s.boostCooldown - dt);
      s.rocketCooldown = Math.max(0, s.rocketCooldown - dt);
      s.rsbCooldown = Math.max(0, (s.rsbCooldown || 0) - dt);
      s.invulnTimer = Math.max(0, s.invulnTimer - dt);
      s.warpFlash = Math.max(0, s.warpFlash - dt * 1.9);
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      p.shieldFlash = Math.max(0, p.shieldFlash - dt);

      if (p.dead && !s.rift.active) {
        s.respawnTimer = Math.max(0, s.respawnTimer - dt);
        if (s.respawnTimer <= 0) this.respawnPlayer();
      }

      s.inSafeZone = sector.hasBase && dist(p.x, p.y, C.WORLD.baseX, C.WORLD.baseY) <= C.WORLD.safeRadius;
      s.inCombat = !s.inSafeZone && s.time - s.lastCombatAt < 5.0;
      this.updateVitalWarnings(dt, s, p);

      // Detect active jump gate proximity
      let nearGate = null;
      if (!p.dead) {
        for (const gate of sector.gates) {
          if (dist(p.x, p.y, gate.x, gate.y) <= C.WORLD.gateRadius) {
            nearGate = gate;
            break;
          }
        }
      }
      s.activeGate = nearGate;
      const nextGateId = nearGate ? nearGate.id : null;
      if (nextGateId && nextGateId !== this.prevGateId) {
        Audio.gateReady();
        this.haptic(15);
      }
      this.prevGateId = nextGateId;

      if (!p.dead) {
        const k = this.input.keys;
        let ix = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0) + this.input.joyX;
        let iy = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0) + this.input.joyY;
        const mag = Math.hypot(ix, iy);
        if (mag > 0.08) {
          ix /= Math.max(1, mag);
          iy /= Math.max(1, mag);
          s.dest = null;
        } else if (s.dest) {
          const dx = s.dest.x - p.x;
          const dy = s.dest.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 16) {
            s.dest = null;
            ix = 0;
            iy = 0;
          } else {
            ix = dx / d;
            iy = dy / d;
          }
        } else {
          ix = 0;
          iy = 0;
        }

        const speedMult = s.boostTimer > 0 ? C.WORLD.boostSpeedMult : 1.0;
        const maxSp = s.stats.speed * speedMult;
        const blend = 1 - Math.exp(-8.5 * dt);
        p.vx += (ix * maxSp - p.vx) * blend;
        p.vy += (iy * maxSp - p.vy) * blend;

        p.x = clamp(p.x + p.vx * dt, C.WORLD.edgePadding, C.WORLD.width - C.WORLD.edgePadding);
        p.y = clamp(p.y + p.vy * dt, C.WORLD.edgePadding, C.WORLD.height - C.WORLD.edgePadding);
        this.resolveAsteroidPush(sector, p, s.stats.ship.radius);

        if (Math.hypot(p.vx, p.vy) > 16) {
          const desiredAngle = Math.atan2(p.vy, p.vx);
          p.angle += angleDiff(desiredAngle, p.angle) * Math.min(1, dt * 11);
        }

        if (s.boostTimer > 0 && Math.random() < 0.7) {
          this.state.particles.push({
            x: p.x - Math.cos(p.angle) * 20 + rand(-5, 5),
            y: p.y - Math.sin(p.angle) * 20 + rand(-5, 5),
            vx: -p.vx * 0.15 + rand(-20, 20),
            vy: -p.vy * 0.15 + rand(-20, 20),
            color: "#ffe285",
            size: rand(2.2, 4.0),
            life: 0.28,
            maxLife: 0.28
          });
        }
      }

      if (!p.dead) {
        if (s.inSafeZone) {
          p.hull = Math.min(s.stats.maxHull, p.hull + s.stats.maxHull * 0.18 * dt);
          p.shield = Math.min(s.stats.maxShield, p.shield + s.stats.maxShield * 0.28 * dt);
        } else if (!s.inCombat) {
          if (s.time - s.lastDamageAt >= 3.0) {
            p.shield = Math.min(s.stats.maxShield, p.shield + 7.5 * s.stats.shieldRegenMult * dt);
          }
          if (s.time - s.lastDamageAt >= 6.0) {
            p.hull = Math.min(s.stats.maxHull, p.hull + 3.2 * dt);
          }
        }
      }

      const stats = s.stats || {};
      const lockRange = stats.lockRange || C.WORLD.lockRange;
      const laserRange = stats.laserRange || C.WORLD.laserRange;
      const rocketRange = stats.rocketRange || C.WORLD.rocketRange;
      if (s.target) {
        const d = dist(p.x, p.y, s.target.x, s.target.y);
        if (d > lockRange || !s.enemies.includes(s.target)) {
          this.clearTarget();
        } else if (s.firing && !p.dead && d <= laserRange) {
          s.fireClock -= dt;
          if (s.fireClock <= 0) {
            s.fireClock = s.stats.fireInterval || C.WORLD.fireInterval;
            this.firePlayerLaser();
          }
        }
      }

      if (s.stats.autoRocketActive) {
        const target = s.target;
        let eligible = false;
        if (
          target &&
          s.enemies.includes(target) &&
          s.firing &&
          !p.dead &&
          !s.inSafeZone &&
          s.rocketCooldown <= 0
        ) {
          const d = dist(p.x, p.y, target.x, target.y);
          eligible = d <= rocketRange && d <= laserRange;
        }
        if (eligible) {
          s.autoRocketTimer = (s.autoRocketTimer || 0) + dt;
          if (s.autoRocketTimer >= s.stats.autoRocketDelay) {
            s.autoRocketTimer = 0;
            this.triggerRocket(true);
          }
        } else {
          s.autoRocketTimer = 0;
        }
      }

      if (s.aim.active) {
        const fadeMs = C.WORLD.aimConeFadeMs || 0;
        s.aim.fade = fadeMs > 0 ? Math.min(1, (s.aim.fade || 0) + (dt * 1000) / fadeMs) : 1;
        this.updateAimCandidate();
      } else {
        s.aim.fade = 0;
      }
      this.updateDrone(dt);
      this.updateHazards(dt);

      for (const e of s.enemies) e.aegisLinked = false;
      for (const e of s.enemies) {
        if (e.type.id !== "aegis") continue;
        let links = 0;
        for (const ally of s.enemies) {
          if (ally === e || ally.type.id === "aegis") continue;
          if (dist(e.x, e.y, ally.x, ally.y) <= 400) {
            ally.aegisLinked = true;
            links += 1;
            if (s.time - ally.lastHit > 2.5 && ally.shield < ally.maxShield) {
              ally.shield = Math.min(ally.maxShield, ally.shield + ally.maxShield * 0.045 * dt);
            }
          }
        }
        e.aegisLinks = links;
      }
      for (const e of s.enemies) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.isBoss) e.phaseFlash = Math.max(0, (e.phaseFlash || 0) - dt);
        if (s.time - e.lastHit > 5.0 && e.shield < e.maxShield && !(e.isBoss && e.phase >= 2)) {
          e.shield = Math.min(e.maxShield, e.shield + e.maxShield * (e.isBoss ? 0.055 : 0.04) * dt);
        }
        if (e.type.id === "wraith") {
          if ((e.phaseTimer || 0) > 0) {
            e.phaseTimer -= dt;
            if (e.phaseTimer <= 0) {
              e.phaseTimer = 0;
              e.fireClock = Math.min(e.fireClock, 0.35);
              this.emitShockwave(e.x, e.y, 6, 46, "#c58cff", 0.35);
              this.emitParticles(e.x, e.y, 8, "#e6d6ff", 30, 120, 0.4, 2.4);
            }
          } else if (!p.dead && !s.inSafeZone) {
            e.blinkClock = (e.blinkClock == null ? 3.2 : e.blinkClock) - dt;
            if (e.blinkClock <= 0) {
              e.blinkClock = rand(3.6, 5.2);
              e.phaseTimer = 1.25;
              const ang = Math.atan2(p.y - e.y, p.x - e.x) + rand(-0.9, 0.9);
              const r = rand(150, 235);
              e.x = clamp(p.x - Math.cos(ang) * r, 90, C.WORLD.width - 90);
              e.y = clamp(p.y - Math.sin(ang) * r, 90, C.WORLD.height - 90);
              e.tx = e.x;
              e.ty = e.y;
              this.emitShockwave(e.x, e.y, 5, 44, "#c58cff", 0.35);
              this.emitParticles(e.x, e.y, 10, "#c58cff", 40, 160, 0.5, 2.8);
            }
          }
        }
        e.fireClock -= dt;
        const dToP = dist(e.x, e.y, p.x, p.y);
        const aggro = !p.dead && !s.inSafeZone && s.invulnTimer <= 0 && dToP < e.type.aggression;

        let dx = 0;
        let dy = 0;
        if (aggro) {
          const toPX = p.x - e.x;
          const toPY = p.y - e.y;
          const n = Math.max(1, dToP);
          if (dToP > e.type.attackRange * 0.72) {
            dx = toPX / n;
            dy = toPY / n;
          } else {
            dx = (-toPY / n) * e.strafeDir * 0.65;
            dy = (toPX / n) * e.strafeDir * 0.65;
          }
          e.angle += angleDiff(Math.atan2(toPY, toPX), e.angle) * Math.min(1, dt * 6);

          if (dToP <= e.type.attackRange && e.fireClock <= 0) {
            if (e.isBoss) {
              this.fireBossAttack(e, p);
            } else if (e.type.id === "wraith" && (e.phaseTimer || 0) > 0) {
              e.fireClock = 0.2;
            } else if (e.type.id === "pyre") {
              e.fireClock = e.type.fireRate;
              this.queuePyreLance(e, p);
            } else {
              e.fireClock = e.type.fireRate;
              this.state.beams.push({
                x1: e.x,
                y1: e.y,
                x2: p.x + rand(-6, 6),
                y2: p.y + rand(-6, 6),
                color: e.type.color,
                width: e.type.id === "archon" ? 3.2 : e.type.id === "lancer" ? 3.0 : e.type.id === "overlord" ? 2.6 : 1.7,
                life: 0.14,
                maxLife: 0.14
              });
              Audio.enemyLaser();
              this.damagePlayer(Math.max(1, Math.round(e.type.damage * (e.damageMult || 1))));
            }
          }
          if (e.isBoss) {
            const phase = e.phase || 1;
            const sovereignBoss = e.type.id === "sovereign";
            const reaperBoss = e.type.id === "reaper";
            e.salvoClock = (e.salvoClock == null ? 4.6 : e.salvoClock) - dt;
            if (e.salvoClock <= 0) {
              if (reaperBoss) {
                e.salvoClock = phase >= 3 ? 4.2 : phase === 2 ? 5.4 : 7.2;
                this.queueReaperSalvo(e, p, phase);
              } else if (sovereignBoss) {
                e.salvoClock = phase >= 3 ? 4.4 : phase === 2 ? 5.8 : 7.6;
                this.queueSovereignSalvo(e, p, phase);
              } else {
                e.salvoClock = phase >= 3 ? 4.6 : phase === 2 ? 6.0 : 8.5;
                this.queueWardenSalvo(e, p, phase);
              }
            }
            if (reaperBoss) {
              if (phase >= 2) {
                e.meteorClock = (e.meteorClock == null ? 5.5 : e.meteorClock) - dt;
                if (e.meteorClock <= 0) {
                  e.meteorClock = phase >= 3 ? 7.0 : 8.8;
                  this.queueReaperRifts(e, p, phase);
                }
                e.summonClock = (e.summonClock == null ? 6.5 : e.summonClock) - dt;
                if (e.summonClock <= 0) {
                  e.summonClock = 12.5;
                  this.spawnReaperAdds(e, phase >= 3 ? 2 : 1);
                }
              }
            } else if (sovereignBoss) {
              if (phase >= 2) {
                e.meteorClock = (e.meteorClock == null ? 5.5 : e.meteorClock) - dt;
                if (e.meteorClock <= 0) {
                  e.meteorClock = phase >= 3 ? 7.2 : 9.0;
                  this.queueSovereignMeteors(e, p, phase);
                }
                e.summonClock = (e.summonClock == null ? 6.5 : e.summonClock) - dt;
                if (e.summonClock <= 0) {
                  e.summonClock = 13.0;
                  this.spawnSovereignAdds(e, phase >= 3 ? 2 : 1);
                }
              }
            } else if (phase >= 3) {
              e.summonClock = (e.summonClock == null ? 7 : e.summonClock) - dt;
              if (e.summonClock <= 0) {
                e.summonClock = 9.5;
                this.spawnWardenAdds(e, 2);
              }
            }
          }
        } else {
          const dDest = dist(e.x, e.y, e.tx, e.ty);
          if (dDest < 42) {
            const minB = sector.hasBase ? e.type.minBand : Math.min(e.type.minBand, 260);
            const np = this.spawnPointInBand(sector, minB, e.type.maxBand, false);
            e.tx = np.x;
            e.ty = np.y;
          }
          const pdx = e.tx - e.x;
          const pdy = e.ty - e.y;
          const pn = Math.max(1, Math.hypot(pdx, pdy));
          dx = pdx / pn;
          dy = pdy / pn;
          e.angle += angleDiff(Math.atan2(dy, dx), e.angle) * Math.min(1, dt * 4);
        }

        const moveMult = e.isBoss ? ((e.phase || 1) >= 3 ? 1.3 : e.phase === 2 ? 1.14 : 0.92) : 1;
        const speedMult = (e.speedMult || 1) * (e.type.id === "wraith" && (e.phaseTimer || 0) > 0 ? 1.7 : 1);
        e.x = clamp(e.x + dx * e.type.speed * moveMult * speedMult * dt, 70, C.WORLD.width - 70);
        e.y = clamp(e.y + dy * e.type.speed * moveMult * speedMult * dt, 70, C.WORLD.height - 70);

        if (sector.hasBase) {
          const dBase = dist(e.x, e.y, C.WORLD.baseX, C.WORLD.baseY);
          const minBase = C.WORLD.safeRadius + e.type.radius + 14;
          if (dBase < minBase && dBase > 0.001) {
            e.x = C.WORLD.baseX + ((e.x - C.WORLD.baseX) / dBase) * minBase;
            e.y = C.WORLD.baseY + ((e.y - C.WORLD.baseY) / dBase) * minBase;
          }
        }
        // Keep NPCs clear of Jump Gate pads so players aren't spawn-camped on entry.
        for (const gate of sector.gates) {
          const dg = dist(e.x, e.y, gate.x, gate.y);
          const minG = C.WORLD.gateRadius + e.type.radius + 40;
          if (dg < minG && dg > 0.001) {
            e.x = gate.x + ((e.x - gate.x) / dg) * minG;
            e.y = gate.y + ((e.y - gate.y) / dg) * minG;
          }
        }
        this.resolveAsteroidPush(sector, e, e.type.radius);
      }

      const magnetRadius = s.stats.pickupMagnetRadius || C.WORLD.pickupMagnetRadius;
      const magnetPull = (s.stats.magnetPullSpeed || 280) * dt;
      for (let i = s.ores.length - 1; i >= 0; i--) {
        const ore = s.ores[i];
        const d = dist(p.x, p.y, ore.x, ore.y);
        ore.magnetized = !p.dead && d < magnetRadius;
        if (ore.magnetized) {
          const pull = magnetPull;
          ore.x += ((p.x - ore.x) / Math.max(1, d)) * pull;
          ore.y += ((p.y - ore.y) / Math.max(1, d)) * pull;
        }
        if (!p.dead && d < C.WORLD.pickupCollectRadius) {
          this.collectOrePickup(i);
        }
      }

      for (let i = s.cargoBoxes.length - 1; i >= 0; i--) {
        const box = s.cargoBoxes[i];
        box.life -= dt;
        if (box.life <= 0) {
          s.cargoBoxes.splice(i, 1);
          continue;
        }
        const d = dist(p.x, p.y, box.x, box.y);
        box.magnetized = !p.dead && d < magnetRadius + 12;
        if (box.magnetized) {
          const pull = magnetPull * 1.07;
          box.x += ((p.x - box.x) / Math.max(1, d)) * pull;
          box.y += ((p.y - box.y) / Math.max(1, d)) * pull;
        }
        if (!p.dead && d < C.WORLD.pickupCollectRadius + 6) {
          this.collectCargoPickup(i);
        }
      }

      for (let i = s.moduleDrops.length - 1; i >= 0; i--) {
        const drop = s.moduleDrops[i];
        drop.life -= dt;
        if (drop.life <= 0) {
          s.moduleDrops.splice(i, 1);
          continue;
        }
        const d = dist(p.x, p.y, drop.x, drop.y);
        drop.magnetized = !p.dead && d < magnetRadius + 8;
        if (drop.magnetized) {
          const pull = magnetPull * 1.12;
          drop.x += ((p.x - drop.x) / Math.max(1, d)) * pull;
          drop.y += ((p.y - drop.y) / Math.max(1, d)) * pull;
        }
        if (!p.dead && d < C.WORLD.pickupCollectRadius + 8) {
          this.collectModuleDrop(drop, i);
        }
      }

      for (let i = s.rockets.length - 1; i >= 0; i--) {
        const r = s.rockets[i];
        r.life -= dt;
        if (r.life <= 0 || !r.target || !s.enemies.includes(r.target)) {
          s.rockets.splice(i, 1);
          continue;
        }
        const desired = Math.atan2(r.target.y - r.y, r.target.x - r.x);
        r.angle += angleDiff(desired, r.angle) * Math.min(1, dt * 8.5);
        r.x += Math.cos(r.angle) * r.speed * dt;
        r.y += Math.sin(r.angle) * r.speed * dt;
        s.particles.push({
          x: r.x - Math.cos(r.angle) * 8,
          y: r.y - Math.sin(r.angle) * 8,
          vx: rand(-18, 18),
          vy: rand(-18, 18),
          color: "#ffd166",
          size: 2.8,
          life: 0.25,
          maxLife: 0.25
        });
        if (dist(r.x, r.y, r.target.x, r.target.y) < r.target.type.radius + 14) {
          s.rockets.splice(i, 1);
          Audio.rocketHit();
          this.emitShockwave(r.x, r.y, 6, 48, "#ffb84a", 0.35);
          this.applyDamageToEnemy(r.target, Math.round(r.damage * rand(0.95, 1.12)), true, "#ffb84a", "rocket");
        }
      }

      for (let i = s.telegraphs.length - 1; i >= 0; i--) {
        const tg = s.telegraphs[i];
        tg.life -= dt;
        if (tg.life <= 0) {
          s.telegraphs.splice(i, 1);
          if (tg.zone) {
            this.resolveSovereignZone(tg);
            continue;
          }
          s.beams.push({
            x1: tg.x1,
            y1: tg.y1,
            x2: tg.x2,
            y2: tg.y2,
            color: tg.color,
            width: tg.width,
            life: 0.24,
            maxLife: 0.24
          });
          this.resolveWardenRail(tg);
        }
      }
      for (let i = s.beams.length - 1; i >= 0; i--) {
        s.beams[i].life -= dt;
        if (s.beams[i].life <= 0) s.beams.splice(i, 1);
      }
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.2, dt);
        pt.vy *= Math.pow(0.2, dt);
        pt.life -= dt;
        if (pt.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.shockwaves.length - 1; i >= 0; i--) {
        s.shockwaves[i].life -= dt;
        if (s.shockwaves[i].life <= 0) s.shockwaves.splice(i, 1);
      }
      for (let i = s.floaters.length - 1; i >= 0; i--) {
        const ft = s.floaters[i];
        ft.y += ft.vy * dt;
        ft.life -= dt;
        if (ft.life <= 0) s.floaters.splice(i, 1);
      }
      if (Array.isArray(s.hitMarkers)) {
        for (let i = s.hitMarkers.length - 1; i >= 0; i--) {
          const hm = s.hitMarkers[i];
          hm.life -= dt;
          if (hm.life <= 0) s.hitMarkers.splice(i, 1);
        }
      }
      if (Array.isArray(s.killFeed)) {
        for (let i = s.killFeed.length - 1; i >= 0; i--) {
          const kf = s.killFeed[i];
          kf.life -= dt;
          if (kf.life <= 0) s.killFeed.splice(i, 1);
        }
      }

      const camView = this.getCameraWorldView();
      const targetCamX = clamp(p.x - camView.width / 2, 0, Math.max(0, C.WORLD.width - camView.width));
      const targetCamY = clamp(p.y - camView.height / 2, 0, Math.max(0, C.WORLD.height - camView.height));
      const camBlend = 1 - Math.exp(-9 * dt);
      s.camX += (targetCamX - s.camX) * camBlend;
      s.camY += (targetCamY - s.camY) * camBlend;

      this.uiTimer += dt;
      if (this.uiTimer >= 0.08) {
        this.uiTimer = 0;
        this.notifyHud();
      }

      this.saveTimer += dt;
      if (this.saveTimer >= 5.0 || dist(p.x, p.y, this.lastSavedX, this.lastSavedY) > 260) {
        this.saveTimer = 0;
        this.lastSavedX = p.x;
        this.lastSavedY = p.y;
        this.saveNow();
      }
    }

    render() {
      Renderer.renderWorld(this.ctx, this.viewW, this.viewH, this.state);
      if (this.miniCtx && this.state.mode === "playing") {
        this.miniTimer += 1;
        if (this.miniTimer % 2 === 0) {
          Renderer.renderMinimap(
            this.miniCtx,
            this.minimapCanvas.width,
            this.minimapCanvas.height,
            this.state,
            this.viewW,
            this.viewH
          );
        }
      }
    }

    notifyHud() {
      if (this.cb.onHudUpdate) this.cb.onHudUpdate(this.state);
    }

    disableSaving() {
      this.saveDisabled = true;
      if (this.rafId !== null) {
        if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.state.paused = true;
      this.input.keys = {};
      this.input.joyX = 0;
      this.input.joyY = 0;
    }

    saveNow() {
      if (this.saveDisabled) return false;
      const s = this.state;
      const inRift = !!(s.rift && s.rift.active && s.rift.origin);
      const origin = inRift ? s.rift.origin : null;
      return Storage.save({
        sectorId: origin ? origin.sectorId : s.sectorId,
        credits: s.credits,
        aetherium: s.aetherium,
        xp: s.xp,
        kills: s.kills,
        pilotName: s.pilotName,
        activeShipId: s.activeShipId,
        ownedShipIds: s.ownedShipIds,
        activeAmmoId: s.activeAmmoId,
        rsbReturnAmmoId: s.rsbReturnAmmoId,
        ammo: s.ammo,
        upgrades: s.upgrades,
        modules: s.modules,
        moduleLoadouts: s.moduleLoadouts,
        nextModuleUid: s.nextModuleUid,
        equipment: s.equipment,
        equipmentLoadouts: s.equipmentLoadouts,
        nextEquipmentUid: s.nextEquipmentUid,
        missions: s.missions,
        stats: s.career,
        achievements: s.achievements,
        player: origin
          ? { x: origin.x, y: origin.y, hull: origin.hull, shield: origin.shield }
          : {
              x: s.player.x,
              y: s.player.y,
              hull: s.player.dead ? 0 : s.player.hull,
              shield: s.player.dead ? 0 : s.player.shield
            },
        droneMode: s.droneMode,
        settings: s.settings
      });
    }
  }

  NS.OrbitGame = OrbitGame;
})(window);
