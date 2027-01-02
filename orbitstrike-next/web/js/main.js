(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;
  const Storage = NS.Storage;
  const Audio = NS.Audio;
  const Renderer = NS.Renderer;
  const OrbitGame = NS.OrbitGame;
  const Missions = NS.Missions;
  const Achievements = NS.Achievements;

  const $ = (id) => document.getElementById(id);

  const canvas = $("gameCanvas");
  const minimapCanvas = $("minimapCanvas");
  const titleOverlay = $("titleOverlay");
  const titleSaveChip = $("titleSaveChip");
  const pilotNameInput = $("pilotNameInput");
  const launchBtn = $("launchBtn");
  const titleSettingsBtn = $("titleSettingsBtn");
  const hud = $("hud");

  const sectorBadge = $("sectorBadge");
  const shipNameBadge = $("shipNameBadge");
  const droneBadge = $("droneBadge");
  const jumpGateBtn = $("jumpGateBtn");
  const hullText = $("hullText");
  const hullBar = $("hullBar");
  const shieldText = $("shieldText");
  const shieldBar = $("shieldBar");
  const creditsText = $("creditsText");
  const aetheriumText = $("aetheriumText");
  const levelText = $("levelText");
  const rankText = $("rankText");
  const coordsText = $("coordsText");
  const xpBar = $("xpBar");
  const statusPill = $("statusPill");
  const riftHud = $("riftHud");
  const riftHudWave = $("riftHudWave");
  const riftHudScore = $("riftHudScore");
  const riftHudBest = $("riftHudBest");
  const riftHudStatus = $("riftHudStatus");
  const riftHudKills = $("riftHudKills");

  const missionTracker = $("missionTracker");
  const missionTrackLabel = $("missionTrackLabel");
  const missionTrackCount = $("missionTrackCount");
  const missionTrackTitle = $("missionTrackTitle");
  const missionTrackBar = $("missionTrackBar");
  const missionTrackObjective = $("missionTrackObjective");
  const missionTrackPct = $("missionTrackPct");

  const hangarBtn = $("hangarBtn");
  const profileBtn = $("profileBtn");
  const profileReadyDot = $("profileReadyDot");
  const menuBtn = $("menuBtn");
  const toastStack = $("toastStack");
  const killFeed = $("killFeed");
  const telemetryPanel = document.querySelector(".telemetry-panel");
  const vitalWarning = $("vitalWarning");
  const vitalWarningText = $("vitalWarningText");

  const joystick = $("joystick");
  const joystickKnob = $("joystickKnob");
  const lockBtn = $("lockBtn");
  const fireBtn = $("fireBtn");
  const boostBtn = $("boostBtn");
  const rocketBtn = $("rocketBtn");
  const rocketBtnLabel = rocketBtn ? rocketBtn.querySelector(".action-label") : null;
  const boostCdArc = $("boostCdArc");
  const rocketCdArc = $("rocketCdArc");

  const recoveryOverlay = $("recoveryOverlay");
  const recoveryCount = $("recoveryCount");
  const riftOverlay = $("riftOverlay");
  const riftResultEyebrow = $("riftResultEyebrow");
  const riftResultTitle = $("riftResultTitle");
  const riftResultScore = $("riftResultScore");
  const riftResultBadge = $("riftResultBadge");
  const riftResultWave = $("riftResultWave");
  const riftResultKills = $("riftResultKills");
  const riftResultTime = $("riftResultTime");
  const riftResultBest = $("riftResultBest");
  const riftResultSummary = $("riftResultSummary");
  const riftRetryBtn = $("riftRetryBtn");
  const riftLeaveBtn = $("riftLeaveBtn");

  const hangarModal = $("hangarModal");
  const hangarBody = $("hangarBody");
  const closeHangarBtn = $("closeHangarBtn");
  const tabShips = $("tabShips");
  const tabUpgrades = $("tabUpgrades");
  const tabAmmo = $("tabAmmo");
  const tabModules = $("tabModules");
  const tabShop = $("tabShop");
  const hangarCredits = $("hangarCredits");
  const hangarAetherium = $("hangarAetherium");
  const hangarMessage = $("hangarMessage");
  const hangarShipsView = $("hangarShipsView");
  const hangarUpgradesView = $("hangarUpgradesView");
  const hangarAmmoView = $("hangarAmmoView");
  const hangarModulesView = $("hangarModulesView");
  const hangarShopView = $("hangarShopView");
  const ammoStrip = $("ammoStrip");

  const missionsModal = $("missionsModal");
  const missionsBody = $("missionsBody");
  const missionsContent = $("missionsContent");
  const missionsMessage = $("missionsMessage");
  const missionsTabs = $("missionsTabs");
  const missionsTotal = $("missionsTotal");
  const closeMissionsBtn = $("closeMissionsBtn");

  const profileModal = $("profileModal");
  const profileBody = $("profileBody");
  const profileContent = $("profileContent");
  const profileMessage = $("profileMessage");
  const profileTabs = $("profileTabs");
  const profileAwardsDot = $("profileAwardsDot");
  const profileTotal = $("profileTotal");
  const closeProfileBtn = $("closeProfileBtn");

  const pauseModal = $("pauseModal");
  const pauseBody = $("pauseBody");
  const pauseCloseBtn = $("pauseCloseBtn");
  const pauseSectorMap = $("pauseSectorMap");
  const pauseStats = $("pauseStats");
  const resumeBtn = $("resumeBtn");
  const pauseHangarBtn = $("pauseHangarBtn");
  const pauseMissionsBtn = $("pauseMissionsBtn");
  const pauseProfileBtn = $("pauseProfileBtn");
  const returnBaseBtn = $("returnBaseBtn");
  const pauseRiftBtn = $("pauseRiftBtn");
  const pauseSettingsBtn = $("pauseSettingsBtn");
  const openResetBtn = $("openResetBtn");
  const hazardBanner = $("hazardBanner");
  const hazardBannerText = $("hazardBannerText");

  const settingsModal = $("settingsModal");
  const settingsBody = $("settingsBody");
  const settingsCloseBtn = $("settingsCloseBtn");
  const settingsAudioBtn = $("settingsAudioBtn");
  const settingsVolumeRow = $("settingsVolumeRow");
  const settingsVolDownBtn = $("settingsVolDownBtn");
  const settingsVolUpBtn = $("settingsVolUpBtn");
  const settingsVolumeSlider = $("settingsVolumeSlider");
  const settingsVolumeValue = $("settingsVolumeValue");
  const settingsHapticsBtn = $("settingsHapticsBtn");
  const settingsLeftHandedBtn = $("settingsLeftHandedBtn");
  const settingsJoystickBtns = Array.from(settingsModal.querySelectorAll("[data-joystick-size]"));
  let settingsReturn = "title";

  const resetModal = $("resetModal");
  const cancelResetBtn = $("cancelResetBtn");
  const confirmResetBtn = $("confirmResetBtn");

  const ARC_CIRCUMFERENCE = 2 * Math.PI * 29;
  boostCdArc.style.strokeDasharray = ARC_CIRCUMFERENCE;
  rocketCdArc.style.strokeDasharray = ARC_CIRCUMFERENCE;

  let hangarTab = "ships";
  let missionsTab = "combat";
  let profileTab = "pilot";
  let achievementFilter = "all";
  let lastTrackerSig = "";
  let lastProfileSig = "";
  let killFeedSig = "";
  let bulkScrapConfirm = null;
  let bulkScrapTimer = null;

  function resetBulkScrapConfirm() {
    if (bulkScrapTimer) {
      clearTimeout(bulkScrapTimer);
      bulkScrapTimer = null;
    }
    bulkScrapConfirm = null;
  }

  missionsTabs.innerHTML = C.MISSION_TRACK_ORDER.map((id) => {
    const track = C.MISSION_TRACKS[id];
    return `<button class="tab-btn mission-tab" type="button" role="tab" data-mission-track="${id}"><span>${track.name}</span><i class="tab-ready-dot"></i></button>`;
  }).join("");

  function showToast(text, tone) {
    const el = document.createElement("div");
    el.className = "toast " + (tone || "cyan");
    el.textContent = text;
    toastStack.appendChild(el);
    while (toastStack.children.length > 3) {
      toastStack.removeChild(toastStack.firstChild);
    }
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2400);
  }

  function formatNum(n) {
    return Math.floor(n).toLocaleString("en-US");
  }

  function formatRunTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function setCdRing(arc, remaining, total) {
    const ratio = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
    arc.style.strokeDashoffset = String(ARC_CIRCUMFERENCE * ratio);
  }

  function setToggleButton(btn, enabled) {
    if (!btn) return;
    btn.textContent = enabled ? "ON" : "OFF";
    btn.setAttribute("aria-pressed", String(enabled));
    btn.classList.toggle("on", enabled);
  }

  function updateAudioLabels(enabled, volume) {
    setToggleButton(settingsAudioBtn, enabled);
    if (settingsVolumeSlider && settingsVolumeValue) {
      const vol = Number.isFinite(Number(volume))
        ? Math.max(0, Math.min(100, Math.round(Number(volume))))
        : game.state.settings.audioVolume;
      settingsVolumeSlider.value = String(vol);
      settingsVolumeValue.textContent = `${vol}%`;
      if (settingsVolumeRow) settingsVolumeRow.classList.toggle("muted", !enabled || vol <= 0);
    }
  }

  function updateHapticsLabel(enabled) {
    setToggleButton(settingsHapticsBtn, enabled);
  }

  function applyControlSettings(settings) {
    const cfg = settings || {};
    const size = C.CONTROL_SETTINGS.joystickSizes.includes(cfg.joystickSize)
      ? cfg.joystickSize
      : C.CONTROL_SETTINGS.defaultJoystickSize;
    document.body.classList.toggle("left-handed", cfg.leftHanded === true);
    for (const s of C.CONTROL_SETTINGS.joystickSizes) {
      document.body.classList.toggle(`joy-${s}`, s === size);
    }
    setToggleButton(settingsLeftHandedBtn, cfg.leftHanded === true);
    settingsJoystickBtns.forEach((btn) => {
      const active = btn.getAttribute("data-joystick-size") === size;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  const game = new OrbitGame(canvas, minimapCanvas, {
    onToast: showToast,
    onHudUpdate: updateHud
  });

  function updateMissionTracker(s) {
    const info = Missions.getTrackedInfo(s.missions);
    if (!info) {
      const summary = Missions.getSummary(s.missions);
      const sig = `done|${summary.claimed}|${summary.total}`;
      if (sig === lastTrackerSig) return;
      lastTrackerSig = sig;
      missionTracker.style.setProperty("--mission-accent", "#ffcf56");
      missionTracker.classList.remove("ready");
      missionTracker.classList.add("complete");
      missionTrackLabel.textContent = "CONTRACT NETWORK";
      missionTrackCount.textContent = `${summary.claimed}/${summary.total}`;
      missionTrackTitle.textContent = "ALL CONTRACTS COMPLETE";
      missionTrackBar.style.width = "100%";
      missionTrackObjective.textContent = "Open mission log";
      missionTrackPct.textContent = "DONE";
      return;
    }
    const sig = [
      info.trackId,
      info.mission.id,
      s.missions.trackedMissionId,
      info.progress,
      info.count,
      info.ready ? 1 : 0
    ].join("|");
    if (sig === lastTrackerSig) return;
    lastTrackerSig = sig;
    missionTracker.style.setProperty("--mission-accent", info.ready ? "#ffcf56" : info.track.accent);
    missionTracker.classList.toggle("ready", info.ready);
    missionTracker.classList.remove("complete");
    missionTrackLabel.textContent = info.ready ? `${info.track.name} READY` : `${info.track.name} CONTRACT`;
    missionTrackCount.textContent = `${info.index + 1}/${info.total}`;
    missionTrackTitle.textContent = info.mission.title;
    missionTrackObjective.textContent = info.ready ? "READY TO CLAIM" : Missions.objectiveText(info.mission.objective);
    missionTrackPct.textContent = `${info.progress}/${info.count}`;
    missionTrackBar.style.width = `${Math.round((info.progress / info.count) * 100)}%`;
  }

  function updateProfileIndicators(s) {
    const summary = game.getAchievementSummary();
    const sig = `${summary.claimed}|${summary.ready}|${summary.total}`;
    if (sig === lastProfileSig) return;
    lastProfileSig = sig;
    const hasReady = summary.ready > 0;
    profileReadyDot.classList.toggle("hidden", !hasReady);
    profileBtn.classList.toggle("has-ready", hasReady);
    profileAwardsDot.classList.toggle("hidden", !hasReady);
    profileBtn.setAttribute(
      "aria-label",
      hasReady
        ? `Open pilot profile — ${summary.ready} award${summary.ready === 1 ? "" : "s"} ready to claim`
        : "Open pilot profile"
    );
    profileTotal.textContent = `${summary.claimed}/${summary.total}`;
  }

  function updateKillFeed(s) {
    if (!killFeed) return;
    const feed = Array.isArray(s.killFeed) ? s.killFeed : [];
    const sig = feed.map((e) => [
      e.id, e.kind || "", e.source || "", e.tone || "",
      e.name || "", e.verb || "", e.text || "", e.meta || ""
    ].join(":")).join(",");
    if (sig !== killFeedSig) {
      killFeedSig = sig;
      killFeed.innerHTML = "";
      for (const e of feed) {
        const row = document.createElement("div");
        row.className = "kill-feed-item " + (e.tone || "laser");
        row.dataset.kfId = String(e.id);
        const src = document.createElement("span");
        src.className = "kf-source";
        src.textContent = e.source;
        row.appendChild(src);
        if (e.text != null) {
          const txt = document.createElement("span");
          txt.className = "kf-text";
          txt.textContent = e.text;
          row.appendChild(txt);
        } else {
          const name = document.createElement("span");
          name.className = "kf-name";
          name.textContent = e.name;
          const verb = document.createElement("span");
          verb.className = "kf-verb";
          verb.textContent = e.verb || "DOWN";
          row.appendChild(name);
          row.appendChild(verb);
          if (e.meta) {
            const meta = document.createElement("span");
            meta.className = "kf-meta";
            meta.textContent = e.meta;
            row.appendChild(meta);
          }
        }
        killFeed.appendChild(row);
      }
    }
    for (const e of feed) {
      const row = killFeed.querySelector(`[data-kf-id="${e.id}"]`);
      if (!row) continue;
      const ratio = Math.max(0, Math.min(1, e.life / (e.maxLife || 4.5)));
      row.style.opacity = ratio < 0.35 ? String(Math.max(0.15, ratio / 0.35)) : "1";
    }
  }

  function updateHud(s) {
    const lvl = C.getLevelInfo(s.xp);
    const inRift = !!(s.rift && s.rift.active);
    const sector = inRift ? C.RIFT_ARENA : C.getSector(s.sectorId);
    const maxH = s.stats.maxHull;
    const maxS = s.stats.maxShield;
    sectorBadge.textContent = sector.id;
    sectorBadge.style.borderColor = sector.threatColor;
    sectorBadge.style.color = sector.threatColor;
    shipNameBadge.textContent = s.stats.ship.name.toUpperCase();
    const droneCollecting = !!(s.stats.droneActive && s.stats.salvageActive && s.droneMode === "collect");
    const droneRepairMode = !!(s.stats.droneActive && s.stats.repairActive && s.droneMode === "repair");
    const droneRepairing = !!(s.drone && s.drone.active && s.drone.repairing);
    droneBadge.classList.toggle("hidden", !s.stats.droneActive);
    droneBadge.classList.toggle("collect", droneCollecting);
    droneBadge.classList.toggle("repair", droneRepairMode);
    if (s.stats.droneActive) {
      const droneModeLabel = droneCollecting ? "COLLECT" : droneRepairMode ? "REPAIR" : "COMBAT";
      droneBadge.textContent = `DRONE: ${droneModeLabel}`;
      droneBadge.setAttribute("aria-label", `Drone mode ${droneModeLabel}, tap to cycle`);
      droneBadge.setAttribute("title", `Switch drone mode (G) · LVL ${s.stats.droneLevel}`);
      droneBadge.setAttribute("aria-pressed", droneCollecting || droneRepairMode ? "true" : "false");
    }
    if (hullBar) hullBar.classList.toggle("repairing", droneRepairing);
    hullText.textContent = `${Math.ceil(s.player.hull)}/${maxH}`;
    hullBar.style.width = `${Math.max(0, Math.min(100, (s.player.hull / maxH) * 100))}%`;
    shieldText.textContent = `${Math.ceil(s.player.shield)}/${maxS}`;
    shieldBar.style.width = `${Math.max(0, Math.min(100, (s.player.shield / maxS) * 100))}%`;
    const hullRatio = maxH > 0 ? s.player.hull / maxH : 1;
    const shieldRatio = maxS > 0 ? s.player.shield / maxS : 1;
    const hullLow = !s.player.dead && hullRatio <= 0.3;
    const hullCritical = !s.player.dead && hullRatio <= 0.15;
    const shieldLow = !s.player.dead && shieldRatio <= 0.25;
    if (telemetryPanel) {
      telemetryPanel.classList.toggle("hull-low", hullLow);
      telemetryPanel.classList.toggle("hull-critical", hullCritical);
      telemetryPanel.classList.toggle("shield-low", shieldLow);
    }
    if (vitalWarning && vitalWarningText) {
      const showWarn = hullLow || shieldLow;
      vitalWarning.classList.toggle("hidden", !showWarn);
      vitalWarning.classList.toggle("shield", showWarn && !hullLow);
      if (showWarn) {
        let msg;
        if (hullLow) {
          msg = `${hullCritical ? "HULL CRITICAL" : "HULL LOW"} · ${Math.round(hullRatio * 100)}%`;
          if (shieldLow) msg += " · SHIELD LOW";
        } else {
          msg = `SHIELD LOW · ${Math.round(shieldRatio * 100)}%`;
        }
        if (vitalWarningText.textContent !== msg) vitalWarningText.textContent = msg;
      } else if (vitalWarningText.textContent !== "") {
        vitalWarningText.textContent = "";
      }
    }
    updateKillFeed(s);
    creditsText.textContent = formatNum(s.credits);
    if (aetheriumText) aetheriumText.textContent = formatNum(s.aetherium || 0);
    levelText.textContent = `LVL ${lvl.level}`;
    rankText.textContent = lvl.rank;
    xpBar.style.width = `${Math.round(lvl.ratio * 100)}%`;
    coordsText.textContent = `${Math.round(s.player.x)}:${Math.round(s.player.y)}`;

    if (s.inSafeZone) {
      const repairing = s.player.hull < maxH - 0.5 || s.player.shield < maxS - 0.5;
      statusPill.textContent = repairing ? "SAFE ZONE · REPAIRING" : "SAFE ZONE";
      statusPill.className = "status-pill";
    } else if (s.boostTimer > 0) {
      statusPill.textContent = "AFTERBURNER";
      statusPill.className = "status-pill boost";
    } else if (s.inCombat) {
      statusPill.textContent = "IN COMBAT";
      statusPill.className = "status-pill combat";
    } else if (droneRepairing) {
      statusPill.textContent = "DRONE REPAIR";
      statusPill.className = "status-pill repair";
    } else {
      statusPill.className = "status-pill hidden";
    }

    fireBtn.classList.toggle("active", s.firing && !!s.target);
    boostBtn.classList.toggle("cooldown", s.boostCooldown > 0);
    boostBtn.classList.toggle("active-boost", s.boostTimer > 0);
    rocketBtn.classList.toggle("cooldown", s.rocketCooldown > 0);
    rocketBtn.classList.toggle("auto-armed", !!s.stats.autoRocketActive);
    const salvoCount = Math.max(1, Math.floor(s.stats.rocketCount || 1));
    if (rocketBtnLabel) rocketBtnLabel.textContent = salvoCount > 1 ? `RKT ×${salvoCount}` : "RKT";
    const autoSuffix = s.stats.autoRocketActive ? " (auto-fire enabled)" : "";
    rocketBtn.setAttribute(
      "aria-label",
      (salvoCount > 1 ? `Fire ${salvoCount}-rocket salvo` : "Fire plasma rocket") + autoSuffix
    );
    setCdRing(boostCdArc, s.boostCooldown, s.stats.boostCooldown);
    setCdRing(rocketCdArc, s.rocketCooldown, s.stats.rocketCooldown || C.WORLD.rocketCooldown);

    if (s.activeGate && !s.player.dead) {
      jumpGateBtn.textContent = `JUMP -> ${s.activeGate.targetSector}`;
      jumpGateBtn.style.borderColor = s.activeGate.color;
      jumpGateBtn.classList.remove("hidden");
    } else {
      jumpGateBtn.classList.add("hidden");
    }

    missionTracker.classList.toggle("hidden", inRift);
    riftHud.classList.toggle("hidden", !inRift);
    if (inRift) {
      const r = s.rift;
      riftHud.classList.toggle("boss-wave", !!(r.bossWave && r.phase === "combat"));
      if (r.over) riftHudWave.textContent = "RUN ENDED";
      else if (r.phase === "intro") riftHudWave.textContent = "ENTERING";
      else if (r.phase === "intermission") riftHudWave.textContent = `WAVE ${r.wave} CLEAR`;
      else riftHudWave.textContent = `WAVE ${r.wave}${r.bossWave ? " · BOSS" : ""}`;
      riftHudScore.textContent = formatNum(r.score);
      riftHudBest.textContent = `BEST ${formatNum(Math.max(r.bestScore || 0, r.score || 0))}`;
      if (r.over) riftHudStatus.textContent = "TRIAL ENDED";
      else if (r.phase === "intro" || r.phase === "intermission") {
        riftHudStatus.textContent = `NEXT WAVE IN ${Math.max(0, r.intermission).toFixed(1)}s`;
      } else {
        riftHudStatus.textContent = `${(s.enemies || []).length} HOSTILES LEFT`;
      }
      riftHudKills.textContent = `${formatNum(r.kills)} KILLS`;
    }

    if (inRift && s.rift.over) {
      const r = s.rift;
      const originId = r.origin && r.origin.sectorId ? r.origin.sectorId : C.WORLD.defaultSectorId;
      riftOverlay.classList.remove("hidden");
      riftResultEyebrow.textContent = "RIFT TRIAL COMPLETE";
      riftResultTitle.textContent = r.newBest ? "NEW HIGH SCORE" : "TRIAL ENDED";
      riftResultScore.textContent = formatNum(r.score);
      riftResultBest.textContent = formatNum(r.bestScore || 0);
      riftResultWave.textContent = String(r.cleared);
      riftResultKills.textContent = formatNum(r.kills);
      riftResultTime.textContent = formatRunTime(r.elapsed);
      riftResultBadge.classList.toggle("hidden", !r.newBest);
      riftResultSummary.textContent = `Waves cleared: ${r.cleared} · Best wave: ${r.bestWave || r.cleared}. Credits and XP are banked.`;
      riftLeaveBtn.textContent = `RETURN TO ${originId}`;
    } else {
      riftOverlay.classList.add("hidden");
    }

    if (s.player.dead && !inRift) {
      recoveryOverlay.classList.remove("hidden");
      recoveryCount.textContent = String(Math.max(1, Math.ceil(s.respawnTimer)));
    } else {
      recoveryOverlay.classList.add("hidden");
    }

    updateAudioLabels(s.settings.audio, s.settings.audioVolume);
    updateHapticsLabel(s.settings.haptics);
    applyControlSettings(s.settings);

    if (hazardBanner && hazardBannerText) {
      const hz = s.hazard;
      const show = !inRift && hz && (hz.phase === "warn" || hz.phase === "active") && hz.banner;
      hazardBanner.classList.toggle("hidden", !show);
      if (show) {
        hazardBannerText.textContent = hz.phase === "warn" ? hz.banner : `${hz.banner} · ACTIVE`;
        hazardBanner.classList.toggle("ion", hz.type === "ion");
        hazardBanner.classList.toggle("shard", hz.type === "shard");
        hazardBanner.classList.toggle("flare", hz.type === "flare");
        hazardBanner.classList.toggle("void", hz.type === "void");
      }
    }

    ammoStrip.querySelectorAll(".ammo-pill").forEach((pill) => {
      const aid = pill.getAttribute("data-ammo-id");
      const def = C.AMMO_TYPES[aid];
      const qty = def.unlimited ? null : Math.max(0, Math.floor(s.ammo[aid] || 0));
      const active = s.activeAmmoId === aid;
      const cooldown = def.cooldown ? Math.max(0, s.rsbCooldown || 0) : 0;
      pill.classList.toggle("active", active);
      pill.classList.toggle("empty", !def.unlimited && qty <= 0);
      pill.classList.toggle("cooldown", cooldown > 0);
      pill.style.setProperty("--ammo-color", def.color);
      pill.setAttribute(
        "aria-label",
        cooldown > 0 ? `${def.label} cooldown ${cooldown.toFixed(1)} seconds` : `${def.label} ammunition`
      );
      const qEl = pill.querySelector(".ammo-qty");
      if (qEl) {
        if (cooldown > 0) qEl.textContent = `${cooldown.toFixed(1)}s`;
        else qEl.textContent = def.unlimited ? "∞" : qty > 9999 ? `${Math.floor(qty / 1000)}k` : String(qty);
      }
    });

    updateMissionTracker(s);
    updateProfileIndicators(s);
  }

  // Pilot name field on the title screen
  function syncPilotNameInput() {
    if (!pilotNameInput) return;
    const next = game.setPilotName(pilotNameInput.value);
    if (pilotNameInput.value !== next) pilotNameInput.value = next;
  }

  if (pilotNameInput) {
    pilotNameInput.value = game.state.pilotName || C.DEFAULT_PILOT_NAME;
    pilotNameInput.addEventListener("change", syncPilotNameInput);
    pilotNameInput.addEventListener("blur", syncPilotNameInput);
    pilotNameInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        syncPilotNameInput();
        pilotNameInput.blur();
      }
    });
  }

  // Title save summary
  if (game.hasExistingSave) {
    const info = C.getLevelInfo(game.state.xp);
    titleSaveChip.textContent = `${game.state.pilotName} · ${game.state.sectorId} · LVL ${info.level} · ${game.state.stats.ship.name.toUpperCase()} · ${formatNum(game.state.credits)} CR`;
    titleSaveChip.classList.remove("hidden");
    launchBtn.textContent = "CONTINUE";
  }
  updateAudioLabels(game.state.settings.audio);
  updateHapticsLabel(game.state.settings.haptics);
  applyControlSettings(game.state.settings);

  launchBtn.addEventListener("click", () => {
    syncPilotNameInput();
    titleOverlay.classList.add("hidden");
    hud.classList.remove("hidden");
    hud.setAttribute("aria-hidden", "false");
    game.launch();
  });

  titleSettingsBtn.addEventListener("click", () => openSettings("title"));

  function equipmentEffectHtml(def) {
    if (!def) return "";
    if (def.slot === "weapon") {
      const cycle =
        def.stats.intervalMult < 1
          ? `fire cycle ×${def.stats.intervalMult.toFixed(2)} (faster)`
          : def.stats.intervalMult > 1
            ? `fire cycle ×${def.stats.intervalMult.toFixed(2)} (heavier)`
            : "standard fire cycle";
      return `<strong>+${def.stats.damageBonus} LASER DMG</strong> · ${cycle}`;
    }
    if (def.slot === "shield") {
      return `<strong>+${def.stats.flatShield} SHIELD</strong> · recharge ×${def.stats.regenMult.toFixed(2)}`;
    }
    const totalPct = Math.round(def.stats.salvo * def.stats.damageMult * 100);
    return `<strong>${def.stats.salvo}× ROCKET SALVO</strong> · ${Math.round(def.stats.damageMult * 100)}% DMG each (${totalPct}% total) · ${def.stats.cooldown.toFixed(1)}s CD`;
  }

  // Hangar rendering
  function renderHangar() {
    const s = game.state;
    if (hangarTab !== "modules") resetBulkScrapConfirm();
    hangarCredits.textContent = formatNum(s.credits);
    if (hangarAetherium) hangarAetherium.textContent = formatNum(s.aetherium || 0);

    tabShips.classList.toggle("active", hangarTab === "ships");
    tabShips.setAttribute("aria-selected", String(hangarTab === "ships"));
    tabUpgrades.classList.toggle("active", hangarTab === "upgrades");
    tabUpgrades.setAttribute("aria-selected", String(hangarTab === "upgrades"));
    tabAmmo.classList.toggle("active", hangarTab === "ammo");
    tabAmmo.setAttribute("aria-selected", String(hangarTab === "ammo"));
    tabModules.classList.toggle("active", hangarTab === "modules");
    tabModules.setAttribute("aria-selected", String(hangarTab === "modules"));
    tabShop.classList.toggle("active", hangarTab === "shop");
    tabShop.setAttribute("aria-selected", String(hangarTab === "shop"));

    hangarShipsView.classList.toggle("hidden", hangarTab !== "ships");
    hangarUpgradesView.classList.toggle("hidden", hangarTab !== "upgrades");
    hangarAmmoView.classList.toggle("hidden", hangarTab !== "ammo");
    hangarModulesView.classList.toggle("hidden", hangarTab !== "modules");
    hangarShopView.classList.toggle("hidden", hangarTab !== "shop");

    if (hangarTab === "ships") {
      hangarShipsView.innerHTML = C.ALL_SHIP_ORDER.map((id) => {
        const ship = C.SHIPS[id];
        const owned = s.ownedShipIds.includes(id);
        const active = s.activeShipId === id;
        const isDebug = ship.debug === true;
        const useAetherium = ship.currency === "aetherium";
        const priceBalance = useAetherium ? s.aetherium || 0 : s.credits;
        const previewStats = C.computeShipStats(
          id,
          s.upgrades,
          C.resolveLoadout(s.moduleLoadouts, id, s.modules),
          C.resolveEquipmentLoadout(s.equipmentLoadouts, id, s.equipment)
        );
        const badgeCls = active ? "badge active" : owned ? "badge owned" : "badge";
        const badgeLabel = active ? "ACTIVE" : owned ? "OWNED" : ship.role;
        const btnLabel = active ? "ACTIVE" : owned ? "EQUIP" : isDebug ? "ACTIVATE" : "BUY SHIP";
        const disabled = active || (!owned && priceBalance < ship.price);
        const priceHtml = owned
          ? "IN FLEET"
          : isDebug
            ? `<strong>DEBUG · FREE</strong>`
            : useAetherium
              ? `<span class="ship-price-ae"><i class="dot-aether"></i><strong>${formatNum(ship.price)}</strong> AE</span>`
              : `<strong>${formatNum(ship.price)} CR</strong>`;
        return `
          <article class="ship-card${active ? " active" : ""}${useAetherium ? " aetherium-ship-card" : ""}${isDebug ? " debug-ship-card" : ""}">
            <div class="ship-card-head">
              <h3>${ship.name.toUpperCase()}</h3>
              <span class="${badgeCls}">${badgeLabel}</span>
            </div>
            <div class="ship-card-layout">
              <div class="ship-preview-wrap">
                <canvas width="110" height="70" data-preview-ship="${id}"></canvas>
              </div>
              <div class="ship-card-details">
                <p class="ship-desc">${ship.description}</p>
                <div class="ship-stats">
                  <div class="mini-stat"><span>HULL</span><strong>${previewStats.maxHull}</strong></div>
                  <div class="mini-stat"><span>SHIELD</span><strong>${previewStats.maxShield}</strong></div>
                  <div class="mini-stat"><span>SPEED</span><strong>${previewStats.speed}</strong></div>
                  <div class="mini-stat"><span>LASER/RKT</span><strong>${previewStats.laserDamage}/${previewStats.rocketDamage}</strong></div>
                </div>
                <div class="ship-card-footer">
                  <div class="ship-price${useAetherium ? " ae" : ""}">${priceHtml}</div>
                  <button class="${active ? "btn-ghost" : "btn-primary"} ship-action-btn${useAetherium ? " aetherium-buy-btn" : ""}" type="button" data-ship-action="${owned ? "equip" : "buy"}" data-ship-id="${id}"${disabled ? " disabled" : ""}>${btnLabel}</button>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join("");

      hangarShipsView.querySelectorAll("canvas[data-preview-ship]").forEach((cv) => {
        const ctx = cv.getContext("2d");
        const id = cv.getAttribute("data-preview-ship");
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.save();
        ctx.translate(cv.width / 2, cv.height / 2 + 2);
        const previewScale =
          id === "debug" ? 0.8 :
          id === "typhon" ? 0.92 :
          id === "titan" ? 0.84 :
          id === "corvus" ? 0.88 :
          id === "vanguard" ? 0.92 :
          id === "phantom" ? 0.9 :
          0.96;
        Renderer.drawShipSprite(ctx, id, { scale: previewScale, thrust: 0.55, boost: false, time: 0.4, flash: 0 });
        ctx.restore();
      });
    } else if (hangarTab === "upgrades") {
      hangarUpgradesView.innerHTML = C.UPGRADE_ORDER.map((id) => {
        const u = C.UPGRADES[id];
        const lvl = s.upgrades[id] || 0;
        const costInfo = C.getUpgradeCostInfo(id, lvl);
        const maxed = costInfo === null;
        const isAe = !!costInfo && costInfo.currency === "aetherium";
        const balance = isAe ? s.aetherium || 0 : s.credits;
        const bonusPct = Math.round(lvl * u.bonusPerLevel * 100);
        const reqDef = u.requiresUpgrade ? C.UPGRADES[u.requiresUpgrade] : null;
        const locked = !!reqDef && (s.upgrades[u.requiresUpgrade] || 0) < 1;
        const aeCosts = Array.isArray(u.aeCosts) ? u.aeCosts : [];
        const creditLevels = u.maxLevel - aeCosts.length;
        const effectText =
          id === "salvage"
            ? `Current radius: <strong>${lvl > 0 ? s.stats.salvageRange : 0} px</strong> (${u.short})`
            : id === "repair"
              ? `Current repair: <strong>+${lvl > 0 ? s.stats.repairRate : 0} HULL/s</strong> (${u.short})`
              : id === "firecontrol"
                ? `Auto-salvo: <strong>${lvl > 0 ? `${s.stats.autoRocketDelay.toFixed(2)}s delay · -${Math.round((1 - s.stats.autoRocketCooldownMult) * 100)}% CD` : "LOCKED"}</strong> (${u.short})`
                : id === "reactive"
                  ? `Current mitigation: <strong>-${Math.round((s.stats.damageReduction || 0) * 100)}% DMG taken</strong> (${u.short})`
                  : id === "ordnance"
                    ? `Current rockets: <strong>+${Math.round(((s.stats.ordnanceDamageMult || 1) - 1) * 100)}% DMG · -${Math.round((1 - (s.stats.ordnanceCooldownMult || 1)) * 100)}% CD</strong> (${u.short})`
                    : `Current bonus: <strong>+${bonusPct}%</strong> (${u.short})`;
        let pips = "";
        for (let i = 0; i < u.maxLevel; i++) {
          pips += `<span class="pip${i < lvl ? " filled" : ""}${i >= creditLevels ? " ae" : ""}"></span>`;
        }
        return `
          <article class="upgrade-card">
            <div class="upgrade-head">
              <h3>${u.name.toUpperCase()}</h3>
              <span class="badge${maxed ? " active" : ""}">LVL ${lvl}/${u.maxLevel}</span>
            </div>
            <div class="upgrade-effect">${u.description}<br>${effectText}</div>
            <div class="pips">${pips}</div>
            <div class="upgrade-foot">
              <div class="ship-price${isAe ? " ae" : ""}">${locked ? `LOCKED · REQUIRES ${reqDef.name.toUpperCase()} LVL 1` : maxed ? "MAXED OUT" : `COST <strong>${formatNum(costInfo.amount)} ${costInfo.code}</strong>`}</div>
              <button class="btn-primary${isAe ? " aetherium-buy-btn" : ""}" type="button" data-upgrade-id="${id}"${locked || maxed || balance < costInfo.amount ? " disabled" : ""}>${locked ? "LOCKED" : maxed ? "MAX" : "UPGRADE"}</button>
            </div>
          </article>
        `;
      }).join("");
    } else if (hangarTab === "modules") {
      const shipId = s.activeShipId;
      const ship = C.SHIPS[shipId];
      const loadout = s.moduleLoadouts[shipId] || [];
      const inventory = Array.isArray(s.modules) ? s.modules : [];
      const equippedCount = loadout.filter((uid) => uid != null).length;
      const equippedUids = new Set();
      for (const sid of C.ALL_SHIP_ORDER) {
        const row = s.moduleLoadouts[sid];
        if (Array.isArray(row)) {
          for (const uid of row) {
            if (uid != null) equippedUids.add(uid);
          }
        }
      }
      const sellableByRarity = {};
      for (const item of inventory) {
        if (!item || equippedUids.has(item.uid) || item.locked === true) continue;
        sellableByRarity[item.rarity] = (sellableByRarity[item.rarity] || 0) + 1;
      }
      const bulkButtons = C.MODULE_RARITY_ORDER
        .filter((rid) => sellableByRarity[rid] > 0)
        .map((rid) => {
          const rar = C.MODULE_RARITIES[rid];
          const count = sellableByRarity[rid];
          const total = count * rar.scrap;
          const confirming = bulkScrapConfirm === rid;
          return `<button class="btn-ghost module-bulk-btn${confirming ? " confirming" : ""}" type="button" data-module-bulk="${rid}" style="--rarity:${rar.color}">${confirming ? `CONFIRM ${rar.name.toUpperCase()} ×${count} · +${formatNum(total)} CR` : `SELL ${rar.name.toUpperCase()} ×${count} · +${formatNum(total)} CR`}</button>`;
        })
        .join("");
      const slotCards = loadout
        .map((uid, idx) => {
          const item = uid != null ? inventory.find((m) => m.uid === uid) : null;
          if (item) {
            const rar = C.MODULE_RARITIES[item.rarity] || C.MODULE_RARITIES.common;
            const def = C.MODULES[item.id];
            const pct = Math.round(C.getModuleBonus(item.id, item.rarity) * 100);
            return `
              <article class="module-slot-card occupied rarity-${item.rarity}" style="--rarity:${rar.color}">
                <div class="module-slot-head">
                  <span class="module-slot-label">SLOT ${idx + 1}</span>
                  <span class="badge module-rarity" style="border-color:${rar.color};color:${rar.color}">${rar.name.toUpperCase()}</span>
                </div>
                <h3>${def.name.toUpperCase()}</h3>
                <div class="upgrade-effect">${def.description}<br>Bonus: <strong>+${pct}%</strong> ${def.short}</div>
                <button class="btn-ghost module-unequip-btn" type="button" data-module-unequip="${idx}">UNEQUIP</button>
              </article>
            `;
          }
          return `
            <article class="module-slot-card empty">
              <div class="module-slot-head">
                <span class="module-slot-label">SLOT ${idx + 1}</span>
                <span class="badge">EMPTY</span>
              </div>
              <h3>OPEN SOCKET</h3>
              <div class="upgrade-effect">Install a recovered module from the inventory below.</div>
            </article>
          `;
        })
        .join("");

      const sortedInventory = inventory
        .slice()
        .sort((a, b) => {
          const ra = C.MODULE_RARITY_ORDER.indexOf(a.rarity);
          const rb = C.MODULE_RARITY_ORDER.indexOf(b.rarity);
          return rb - ra || b.uid - a.uid;
        });
      const inventoryRows = sortedInventory.length
        ? sortedInventory
            .map((item) => {
              const rar = C.MODULE_RARITIES[item.rarity] || C.MODULE_RARITIES.common;
              const def = C.MODULES[item.id];
              const pct = Math.round(C.getModuleBonus(item.id, item.rarity) * 100);
              const locked = item.locked === true;
              const equippedShip = C.ALL_SHIP_ORDER.find(
                (sid) => Array.isArray(s.moduleLoadouts[sid]) && s.moduleLoadouts[sid].includes(item.uid)
              );
              const slotButtons = loadout
                .map((uid, idx) => {
                  const isHere = uid === item.uid;
                  const occupied = uid != null && !isHere;
                  const label = isHere ? `EQUIPPED S${idx + 1}` : occupied ? `REPLACE S${idx + 1}` : `EQUIP S${idx + 1}`;
                  return `<button class="${isHere ? "btn-ghost" : "btn-primary"} module-equip-btn" type="button" data-module-equip="${item.uid}" data-module-slot="${idx}"${isHere ? " disabled" : ""}>${label}</button>`;
                })
                .join("");
              const lockBtn = `<button class="btn-ghost module-lock-btn${locked ? " locked" : ""}" type="button" data-module-lock="${item.uid}" aria-pressed="${locked ? "true" : "false"}">${locked ? "UNLOCK" : "LOCK"}</button>`;
              const scrapBtn = equippedShip
                ? ""
                : locked
                  ? `<button class="btn-ghost module-scrap-btn" type="button" disabled>SCRAP LOCKED</button>`
                  : `<button class="btn-ghost module-scrap-btn" type="button" data-module-scrap="${item.uid}">SCRAP +${formatNum(rar.scrap)} CR</button>`;
              return `
                <article class="upgrade-card module-card rarity-${item.rarity}${locked ? " locked" : ""}" style="--rarity:${rar.color}">
                  <div class="upgrade-head">
                    <h3>${def.name.toUpperCase()}</h3>
                    <span class="badge module-rarity" style="border-color:${rar.color};color:${rar.color}">${rar.name.toUpperCase()}</span>
                  </div>
                  <div class="upgrade-effect">${def.description}<br>Bonus: <strong>+${pct}%</strong> ${def.short}${equippedShip ? `<br>Installed on ${C.SHIPS[equippedShip].name.toUpperCase()}` : ""}${locked ? `<br>LOCKED · protected from scrapping` : ""}</div>
                  <div class="module-card-actions">${slotButtons}${lockBtn}${scrapBtn}</div>
                </article>
              `;
            })
            .join("")
        : `
          <div class="module-empty">
            NO MODULES RECOVERED YET
            <span>Destroy hostiles to salvage rarity-coded ship modules. The Shard Warden, Forge Sovereign and Void Reaper always drop an Epic or better module; Mythical cores surface only in A-4, A-5 and A-6.</span>
          </div>
        `;

      hangarModulesView.innerHTML = `
        <div class="module-head-row">
          <span>${ship.name.toUpperCase()} · SLOTS ${equippedCount}/${loadout.length}</span>
          <span>MODULE BAY ${inventory.length}/60</span>
        </div>
        <div class="module-slots-grid">${slotCards}</div>
        <div class="module-section-head">
          <span>MODULE INVENTORY</span>
          <span>COMMON · RARE · EPIC · LEGENDARY · MYTHICAL</span>
        </div>
        ${bulkButtons ? `<div class="module-bulk-row">${bulkButtons}</div>` : ""}
        <div class="upgrades-grid">${inventoryRows}</div>
      `;
    } else if (hangarTab === "shop") {
      const shipId = s.activeShipId;
      const ship = C.SHIPS[shipId];
      const activeEq = C.resolveEquipmentLoadout(s.equipmentLoadouts, shipId, s.equipment);
      const inventory = Array.isArray(s.equipment) ? s.equipment : [];
      const equippedUids = new Set();
      for (const sid of C.ALL_SHIP_ORDER) {
        const row = s.equipmentLoadouts[sid];
        if (!row) continue;
        for (const slot of C.EQUIPMENT_SLOT_ORDER) {
          if (row[slot] != null) equippedUids.add(row[slot]);
        }
      }
      const equippedCount = C.EQUIPMENT_SLOT_ORDER.filter((slot) => activeEq[slot]).length;

      const slotCards = C.EQUIPMENT_SLOT_ORDER.map((slot) => {
        const slotDef = C.EQUIPMENT_SLOTS[slot];
        const item = activeEq[slot];
        const def = item ? C.EQUIPMENT[item.id] : null;
        if (def) {
          const rar = C.EQUIPMENT_RARITIES[def.rarity] || C.EQUIPMENT_RARITIES.common;
          return `
            <article class="module-slot-card equipment-slot-card occupied" style="--rarity:${rar.color};--slot-color:${slotDef.color}">
              <div class="module-slot-head">
                <span class="module-slot-label">${slotDef.name}</span>
                <span class="badge module-rarity" style="border-color:${rar.color};color:${rar.color}">${rar.name.toUpperCase()}</span>
              </div>
              <h3>${def.name.toUpperCase()}</h3>
              <div class="upgrade-effect">${equipmentEffectHtml(def)}</div>
              <button class="btn-ghost module-unequip-btn" type="button" data-equipment-unequip="${slot}">UNEQUIP</button>
            </article>
          `;
        }
        return `
          <article class="module-slot-card equipment-slot-card empty" style="--slot-color:${slotDef.color}">
            <div class="module-slot-head">
              <span class="module-slot-label">${slotDef.name}</span>
              <span class="badge">EMPTY</span>
            </div>
            <h3>${slotDef.label.toUpperCase()}</h3>
            <div class="upgrade-effect">${slotDef.description}</div>
          </article>
        `;
      }).join("");

      const shopCards = C.EQUIPMENT_ORDER.map((id) => {
        const def = C.EQUIPMENT[id];
        const slotDef = C.EQUIPMENT_SLOTS[def.slot];
        const rar = C.EQUIPMENT_RARITIES[def.rarity] || C.EQUIPMENT_RARITIES.common;
        const isAe = def.currency === "aetherium";
        const balance = isAe ? s.aetherium || 0 : s.credits;
        const priceLabel = `${formatNum(def.price)} ${isAe ? "AE" : "CR"}`;
        const ownedCount = inventory.filter((it) => it && it.id === id).length;
        const disabled = balance < def.price || inventory.length >= 60;
        return `
          <article class="upgrade-card module-card equipment-card" style="--rarity:${rar.color};--slot-color:${slotDef.color}">
            <div class="upgrade-head">
              <h3>${def.name.toUpperCase()}</h3>
              <span class="badge module-rarity" style="border-color:${rar.color};color:${rar.color}">${rar.name.toUpperCase()}</span>
            </div>
            <div class="equipment-slot-tag">${slotDef.name} · TIER ${def.tier}${ownedCount > 0 ? ` · OWNED ×${ownedCount}` : ""}</div>
            <div class="upgrade-effect">${def.description}<br>${equipmentEffectHtml(def)}</div>
            <div class="module-card-actions">
              <button class="${isAe ? "btn-primary aetherium-buy-btn" : "btn-primary"}" type="button" data-equipment-buy="${def.id}"${disabled ? " disabled" : ""}>BUY · ${priceLabel}</button>
            </div>
          </article>
        `;
      }).join("");

      const sortedInventory = inventory.slice().sort((a, b) => {
        const da = C.EQUIPMENT[a.id];
        const db = C.EQUIPMENT[b.id];
        const ra = da ? C.EQUIPMENT_RARITY_ORDER.indexOf(da.rarity) : -1;
        const rb = db ? C.EQUIPMENT_RARITY_ORDER.indexOf(db.rarity) : -1;
        return rb - ra || b.uid - a.uid;
      });

      const inventoryRows = sortedInventory.length
        ? sortedInventory
            .map((item) => {
              const def = C.EQUIPMENT[item.id];
              if (!def) return "";
              const slotDef = C.EQUIPMENT_SLOTS[def.slot];
              const rar = C.EQUIPMENT_RARITIES[def.rarity] || C.EQUIPMENT_RARITIES.common;
              const locked = item.locked === true;
              let equippedShip = null;
              for (const sid of C.ALL_SHIP_ORDER) {
                const row = s.equipmentLoadouts[sid];
                if (row && C.EQUIPMENT_SLOT_ORDER.some((slot) => row[slot] === item.uid)) {
                  equippedShip = sid;
                  break;
                }
              }
              const equippedHere = equippedShip === shipId;
              const equipLabel = equippedHere
                ? "EQUIPPED"
                : equippedShip
                  ? `MOVE TO ${ship.name.toUpperCase()}`
                  : `EQUIP ON ${ship.name.toUpperCase()}`;
              const scrap = C.getEquipmentScrapValue(def);
              const scrapLabel = locked
                ? "SCRAP LOCKED"
                : `SCRAP +${formatNum(scrap.amount)} ${scrap.currency === "aetherium" ? "AE" : "CR"}`;
              const scrapBtn = equippedShip
                ? ""
                : locked
                  ? `<button class="btn-ghost module-scrap-btn" type="button" disabled>${scrapLabel}</button>`
                  : `<button class="btn-ghost module-scrap-btn" type="button" data-equipment-scrap="${item.uid}">${scrapLabel}</button>`;
              return `
                <article class="upgrade-card module-card equipment-card${locked ? " locked" : ""}" style="--rarity:${rar.color};--slot-color:${slotDef.color}">
                  <div class="upgrade-head">
                    <h3>${def.name.toUpperCase()}</h3>
                    <span class="badge module-rarity" style="border-color:${rar.color};color:${rar.color}">${rar.name.toUpperCase()}</span>
                  </div>
                  <div class="equipment-slot-tag">${slotDef.name} · ${equippedShip ? `INSTALLED ON ${C.SHIPS[equippedShip].name.toUpperCase()}` : "IN STORAGE"}${locked ? " · LOCKED" : ""}</div>
                  <div class="upgrade-effect">${equipmentEffectHtml(def)}</div>
                  <div class="module-card-actions">
                    <button class="${equippedHere ? "btn-ghost" : "btn-primary"} module-equip-btn" type="button" data-equipment-equip="${item.uid}"${equippedHere ? " disabled" : ""}>${equipLabel}</button>
                    <button class="btn-ghost module-lock-btn${locked ? " locked" : ""}" type="button" data-equipment-lock="${item.uid}" aria-pressed="${locked ? "true" : "false"}">${locked ? "UNLOCK" : "LOCK"}</button>
                    ${scrapBtn}
                  </div>
                </article>
              `;
            })
            .join("")
        : `
          <div class="module-empty">
            NO EQUIPMENT IN THE ARSENAL
            <span>Buy a weapon, shield generator or rocket launcher above. Aetherium (AE) is earned from Archons, Pyres, Shard Wardens, the Forge Sovereign and contract milestones.</span>
          </div>
        `;

      hangarShopView.innerHTML = `
        <div class="module-head-row">
          <span>${ship.name.toUpperCase()} · ARSENAL ${equippedCount}/3</span>
          <span>STORAGE ${inventory.length}/60</span>
        </div>
        <div class="module-slots-grid">${slotCards}</div>
        <div class="module-section-head">
          <span>ARSENAL SHOP</span>
          <span>CREDITS · AETHERIUM</span>
        </div>
        <div class="upgrades-grid">${shopCards}</div>
        <div class="module-section-head">
          <span>OWNED EQUIPMENT</span>
          <span>COMMON · RARE · LEGENDARY</span>
        </div>
        <div class="upgrades-grid">${inventoryRows}</div>
      `;
    } else {
      hangarAmmoView.innerHTML = C.AMMO_ORDER.map((id) => {
        const a = C.AMMO_TYPES[id];
        const qty = a.unlimited ? "∞" : formatNum(s.ammo[id] || 0);
        const active = s.activeAmmoId === id;
        const canEquip = a.unlimited || (s.ammo[id] || 0) > 0;
        const bulkQty = a.unlimited ? 0 : a.packQty * a.bulkPacks;
        return `
          <article class="upgrade-card ammo-card${active ? " active-card" : ""}" style="--ammo-color:${a.color}">
            <div class="upgrade-head">
              <h3>${a.name.toUpperCase()}</h3>
              <span class="badge${active ? " active" : ""}">${active ? "EQUIPPED" : a.role}</span>
            </div>
            <div class="ammo-beam-preview"><i></i></div>
            <div class="upgrade-effect">${a.description}<br>Stock: <strong>${qty}</strong></div>
            <div class="ammo-card-actions">
              <button class="${active ? "btn-ghost" : "btn-primary"} ammo-equip-btn" type="button" data-ammo-equip="${id}"${active || !canEquip ? " disabled" : ""}>${active ? "ACTIVE" : "EQUIP"}</button>
              ${a.unlimited ? "" : `
                <button class="btn-ghost ammo-buy-btn" type="button" data-ammo-buy="${id}" data-bulk="0"${s.credits < a.packCost ? " disabled" : ""}>+${a.packQty} · ${formatNum(a.packCost)} CR</button>
                <button class="btn-ghost ammo-buy-btn" type="button" data-ammo-buy="${id}" data-bulk="1"${s.credits < a.bulkCost ? " disabled" : ""}>+${formatNum(bulkQty)} · ${formatNum(a.bulkCost)} CR</button>
              `}
            </div>
          </article>
        `;
      }).join("");
    }
  }

  function openHangar(tab) {
    resetBulkScrapConfirm();
    cancelAimGesture();
    Audio.unlock();
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    profileModal.classList.add("hidden");
    missionsModal.classList.add("hidden");
    hangarTab = tab || "ships";
    hangarMessage.textContent = "Upgrades apply fleet-wide. Modules fit recovered sockets; equipment loadouts are shared across ships via the Arsenal SHOP.";
    renderHangar();
    if (hangarBody) hangarBody.scrollTop = 0;
    hangarModal.classList.remove("hidden");
    game.setPaused(true);
  }

  function closeHangar() {
    resetBulkScrapConfirm();
    Audio.uiClick();
    hangarModal.classList.add("hidden");
    game.setPaused(false);
  }

  // Mission log rendering & controls
  function renderMissions() {
    const s = game.state;
    const summary = Missions.getSummary(s.missions);
    missionsTotal.textContent = `${summary.claimed}/${summary.total}`;

    missionsTabs.querySelectorAll(".mission-tab").forEach((btn) => {
      const id = btn.getAttribute("data-mission-track");
      const trackInfo = Missions.getTrackInfo(s.missions, id);
      const active = id === missionsTab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
      btn.classList.toggle("has-ready", !!trackInfo && trackInfo.ready);
    });

    const info =
      Missions.getTrackInfo(s.missions, missionsTab) ||
      Missions.getTrackInfo(s.missions, C.MISSION_TRACK_ORDER[0]);
    const track = info.track;

    let hero = "";
    if (info.done) {
      hero = `
        <section class="mission-hero mission-done" style="--mission-accent:${track.accent}">
          <div class="mission-hero-top">
            <span class="mission-track-tag">${track.name} · TRACK COMPLETE</span>
            <span class="badge owned">ALL CLAIMED</span>
          </div>
          <h3 class="mission-hero-title">${track.title} complete</h3>
          <p class="mission-brief">${track.tagline} Every contract in this track has been claimed.</p>
        </section>
      `;
    } else {
      const m = info.mission;
      const ready = info.ready;
      const tracked = s.missions.trackedMissionId === m.id;
      const pct = Math.round((info.progress / info.count) * 100);
      const rewards = Missions.rewardParts(m.rewards)
        .map((part) => `<span class="reward-chip ${part.kind}">${part.text}</span>`)
        .join("");
      hero = `
        <section class="mission-hero${ready ? " ready" : ""}" style="--mission-accent:${track.accent}">
          <div class="mission-hero-top">
            <span class="mission-track-tag">${track.name} · CONTRACT ${info.index + 1} OF ${info.total}</span>
            <span class="badge ${ready ? "ready" : "active"}">${ready ? "READY TO CLAIM" : "IN PROGRESS"}</span>
          </div>
          <h3 class="mission-hero-title">${m.title}</h3>
          <p class="mission-brief">${m.brief}</p>
          <div class="mission-objective-row"><span>OBJECTIVE</span><strong>${Missions.objectiveText(m.objective)}</strong></div>
          <div class="mission-progress-track"><i style="width:${pct}%"></i></div>
          <div class="mission-progress-meta"><span>${info.progress} / ${info.count}</span><span>${ready ? "COMPLETE" : pct + "%"}</span></div>
          <div class="mission-rewards-row"><span class="mission-reward-label">REWARD</span><div class="mission-rewards">${rewards}</div></div>
          <div class="mission-hero-actions">
            ${
              ready
                ? `<button class="btn-primary mission-claim-btn" type="button" data-mission-claim="${track.id}">CLAIM REWARD</button>`
                : `<button class="btn-ghost mission-track-btn" type="button" data-mission-pin="${m.id}"${tracked ? " disabled" : ""}>${tracked ? "TRACKED ON HUD" : "TRACK ON HUD"}</button>`
            }
          </div>
        </section>
      `;
    }

    const chain = track.missions
      .map((m, idx) => {
        let status = "locked";
        if (idx < info.index) status = "claimed";
        else if (idx === info.index && !info.done) status = info.ready ? "ready" : "active";
        const statusLabel =
          status === "claimed" ? "CLAIMED" : status === "ready" ? "READY" : status === "active" ? "ACTIVE" : "LOCKED";
        const stepClass = status === "ready" ? "current ready" : status === "active" ? "current" : status;
        const indexLabel = status === "claimed" ? "✓" : String(idx + 1).padStart(2, "0");
        return `
          <li class="mission-step ${stepClass}">
            <span class="mission-step-index">${indexLabel}</span>
            <div class="mission-step-body">
              <div class="mission-step-head">
                <strong>${m.title}</strong>
                <span class="step-state">${statusLabel}</span>
              </div>
              <span class="mission-step-objective">${Missions.objectiveText(m.objective)}</span>
            </div>
          </li>
        `;
      })
      .join("");

    missionsContent.innerHTML = `
      <div class="missions-track-head">
        <div>
          <h3>${track.title}</h3>
          <p>${track.tagline}</p>
        </div>
        <span class="missions-track-count">${info.index}/${info.total} CLAIMED</span>
      </div>
      ${hero}
      <div class="mission-chain-head"><span>MISSION CHAIN</span><span>${track.name} · ${info.total} CONTRACTS</span></div>
      <ol class="mission-chain">${chain}</ol>
    `;
  }

  function openMissions(trackId) {
    cancelAimGesture();
    Audio.unlock();
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    hangarModal.classList.add("hidden");
    profileModal.classList.add("hidden");
    const tracked = Missions.getTrackedInfo(game.state.missions);
    missionsTab = trackId || (tracked ? tracked.trackId : C.MISSION_TRACK_ORDER[0]);
    missionsMessage.textContent = "Contracts advance automatically as you fight, mine, salvage and explore.";
    renderMissions();
    if (missionsBody) missionsBody.scrollTop = 0;
    missionsModal.classList.remove("hidden");
    game.setPaused(true);
  }

  function closeMissions() {
    Audio.uiClick();
    missionsModal.classList.add("hidden");
    game.setPaused(false);
  }

  missionTracker.addEventListener("click", (ev) => {
    ev.stopPropagation();
    openMissions();
  });
  closeMissionsBtn.addEventListener("click", closeMissions);
  missionsTabs.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-mission-track]");
    if (!btn) return;
    missionsTab = btn.getAttribute("data-mission-track");
    Audio.uiClick();
    missionsMessage.textContent = "Contracts advance automatically as you fight, mine, salvage and explore.";
    renderMissions();
    if (missionsBody) missionsBody.scrollTop = 0;
  });
  missionsContent.addEventListener("click", (ev) => {
    const claimBtn = ev.target.closest("button[data-mission-claim]");
    if (claimBtn && !claimBtn.disabled) {
      const res = game.claimMission(claimBtn.getAttribute("data-mission-claim"));
      if (res.ok) {
        missionsMessage.textContent = res.message;
        renderMissions();
        if (missionsBody) missionsBody.scrollTop = 0;
      }
      return;
    }
    const pinBtn = ev.target.closest("button[data-mission-pin]");
    if (pinBtn && !pinBtn.disabled) {
      const res = game.trackMission(pinBtn.getAttribute("data-mission-pin"));
      missionsMessage.textContent = res.message;
      renderMissions();
    }
  });
  pauseMissionsBtn.addEventListener("click", () => {
    Audio.uiClick();
    openMissions();
  });

  // Pilot Profile & Achievements rendering
  function profileDefaultMessage(tab) {
    if (tab === "awards") return "Complete awards in combat, salvage, exploration, fleet and contracts, then claim credits, XP, ammo and titles.";
    if (tab === "titles") return "Equip any pilot title unlocked by a claimed award.";
    return "Your lifetime service record updates automatically as you play.";
  }

  function achievementRewardChips(reward) {
    const mythicalTitle = !!(reward && reward.title && C.isMythicalTitle(reward.title));
    return Achievements.rewardParts(reward)
      .map((part) => {
        const mythic = part.kind === "title" && mythicalTitle ? " mythical" : "";
        return `<span class="reward-chip ${part.kind}${mythic}">${part.text}</span>`;
      })
      .join("");
  }

  function renderProfilePilot(s, summary, info, activeTitle, metrics) {
    const stats = s.career;
    const contractTotal = C.MISSION_TRACK_ORDER.reduce((n, id) => n + C.MISSION_TRACKS[id].missions.length, 0);
    const upgradeTotal = C.UPGRADE_ORDER.reduce((n, id) => n + C.UPGRADES[id].maxLevel, 0);
    const statCards = [
      ["KILLS", formatNum(stats.kills)],
      ["ORE COLLECTED", formatNum(stats.ore)],
      ["CARGO RECOVERED", formatNum(stats.cargo)],
      ["GATE JUMPS", formatNum(stats.jumps)],
      ["CONTRACTS", `${formatNum(stats.missionsClaimed)}/${contractTotal}`],
      ["ROCKETS FIRED", formatNum(stats.rocketsFired)],
      ["SHIPS OWNED", `${C.SHIP_ORDER.filter((id) => s.ownedShipIds.includes(id)).length}/${C.SHIP_ORDER.length}`],
      ["SYSTEM UPGRADES", `${metrics.upgradesTotal}/${upgradeTotal}`],
      ["CREDITS EARNED", formatNum(stats.creditsEarned)],
      ["XP EARNED", formatNum(stats.xpEarned)],
      ["AE EARNED", formatNum(stats.aetheriumEarned || 0)],
      ["HULL LOSSES", formatNum(stats.deaths)],
      ["FLIGHT TIME", Achievements.formatDuration(stats.playSeconds)],
      ["RIFT BEST SCORE", formatNum(stats.riftBestScore || 0)],
      ["RIFT BEST WAVE", formatNum(stats.riftBestWave || 0)],
      ["RIFT TRIALS", formatNum(stats.riftRuns || 0)],
      ["WINGMAN KILLS", formatNum(stats.droneKills || 0)]
    ]
      .map(([label, value]) => `<div class="profile-stat"><span>${label}</span><strong>${value}</strong></div>`)
      .join("");

    const targetRows = C.NPC_ORDER.map((id) => {
      const t = C.NPC_TYPES[id];
      return `<div class="profile-breakdown-row"><span class="breakdown-dot" style="background:${t.color}"></span><span class="breakdown-name">${t.name.toUpperCase()}</span><strong>${formatNum(stats.killsByType[id] || 0)}</strong></div>`;
    }).join("");

    const oreRows = C.ORE_ORDER.map((id) => {
      const o = C.ORE_TYPES[id];
      return `<div class="profile-breakdown-row"><span class="breakdown-dot" style="background:${o.color}"></span><span class="breakdown-name">${o.label}</span><strong>${formatNum(stats.oreByType[id] || 0)}</strong></div>`;
    }).join("");

    return `
      <section class="profile-hero${activeTitle.mythical ? " mythical" : ""}" style="--profile-accent:${activeTitle.accent}${activeTitle.mythical ? `;--profile-glow:${activeTitle.glow}` : ""}">
        <div class="profile-hero-top">
          <span class="profile-emblem">${activeTitle.emblem}</span>
          <div class="profile-identity">
            <span class="profile-kicker">PILOT TITLE</span>
            <h3 class="profile-title">${activeTitle.title}</h3>
            <span class="profile-identity-sub">${info.rank.toUpperCase()} · LEVEL ${info.level} · ${s.stats.ship.name.toUpperCase()}</span>
          </div>
        </div>
        <div class="profile-progress">
          <div class="profile-label-row"><span>LEVEL PROGRESS</span><strong>${formatNum(info.currentXp)} / ${formatNum(info.nextXp)} XP</strong></div>
          <div class="mission-progress-track"><i style="width:${Math.round(info.ratio * 100)}%"></i></div>
          <div class="profile-pills">
            <span class="profile-pill credits"><strong>${formatNum(s.credits)}</strong> CR</span>
            <span class="profile-pill aetherium"><strong>${formatNum(s.aetherium || 0)}</strong> AE</span>
            <span class="profile-pill awards"><strong>${summary.claimed}/${summary.total}</strong> AWARDS</span>
            <span class="profile-pill${summary.ready ? " ready" : ""}"><strong>${summary.ready}</strong> READY</span>
          </div>
        </div>
      </section>
      <div class="profile-section-head"><span>SERVICE RECORD</span><span>LIFETIME STATS</span></div>
      <div class="profile-stats-grid">${statCards}</div>
      <div class="profile-split">
        <section class="profile-breakdown-panel">
          <h4>TARGETS DESTROYED</h4>
          ${targetRows}
        </section>
        <section class="profile-breakdown-panel">
          <h4>RESOURCES HARVESTED</h4>
          ${oreRows}
        </section>
      </div>
    `;
  }

  function renderProfileAwards(entries) {
    const filters = ["all"].concat(C.ACHIEVEMENT_CATEGORY_ORDER);
    const filterButtons = filters
      .map((id) => {
        const isAll = id === "all";
        const list = isAll ? entries : entries.filter((e) => e.category === id);
        const s = Achievements.getSummary(list);
        const cat = isAll ? { name: "ALL", accent: "#38e2ff" } : C.ACHIEVEMENT_CATEGORIES[id];
        const active = achievementFilter === id;
        const hasReady = list.some((e) => e.ready);
        return `<button class="achievement-filter${active ? " active" : ""}${hasReady ? " has-ready" : ""}" type="button" data-achievement-filter="${id}" style="--filter-accent:${cat.accent}" aria-pressed="${active}">${cat.name}<span class="filter-count">${s.claimed}/${s.total}</span>${hasReady ? '<i class="filter-ready-dot"></i>' : ""}</button>`;
      })
      .join("");

    const visible = achievementFilter === "all" ? entries : entries.filter((e) => e.category === achievementFilter);
    const cards = visible
      .map((entry) => {
        const statusLabel = entry.claimed ? "CLAIMED" : entry.ready ? "READY" : entry.status === "active" ? "IN PROGRESS" : "LOCKED";
        const badgeCls = entry.claimed ? "owned" : entry.ready ? "ready" : entry.status === "active" ? "active" : "";
        let action;
        if (entry.ready) {
          action = `<button class="btn-primary achievement-claim-btn" type="button" data-achievement-claim="${entry.id}">CLAIM REWARD</button>`;
        } else if (entry.claimed) {
          action = `<span class="achievement-claimed">✓ CLAIMED</span>`;
        } else {
          action = `<span class="achievement-locked">${entry.status === "active" ? "IN PROGRESS" : "LOCKED"}</span>`;
        }
        const progressRight = entry.claimed || entry.completed ? "COMPLETE" : `${entry.pct}%`;
        return `
          <article class="achievement-card ${entry.status}" style="--accent:${entry.accent}">
            <div class="achievement-head">
              <span class="achievement-emblem">${entry.emblem}</span>
              <div class="achievement-heading">
                <span class="achievement-category">${entry.categoryName}</span>
                <h3>${entry.name}</h3>
              </div>
              <span class="badge ${badgeCls}">${statusLabel}</span>
            </div>
            <p class="achievement-desc">${entry.description}</p>
            <div class="achievement-progress">
              <div class="mission-progress-track"><i style="width:${entry.pct}%"></i></div>
              <div class="mission-progress-meta"><span>${formatNum(entry.progress)} / ${formatNum(entry.goal)}</span><span>${progressRight}</span></div>
            </div>
            <div class="achievement-foot">
              <div class="achievement-rewards">${achievementRewardChips(entry.reward)}</div>
              ${action}
            </div>
          </article>
        `;
      })
      .join("");

    return `
      <div class="achievement-filters" role="group" aria-label="Achievement categories">${filterButtons}</div>
      <div class="achievement-grid">${cards}</div>
    `;
  }

  function renderProfileTitles(titles) {
    const unlockedCount = titles.filter((t) => t.unlocked).length;
    const rows = titles
      .map((t) => {
        let action;
        if (t.equipped) {
          action = `<span class="pilot-title-state equipped">✓ EQUIPPED</span>`;
        } else if (t.unlocked) {
          action = `<button class="btn-ghost pilot-title-equip-btn" type="button" data-title-select="${t.title}">EQUIP</button>`;
        } else {
          action = `<span class="pilot-title-state locked">LOCKED</span>`;
        }
        const baseSource = t.achievementId ? `${t.unlocked ? "Unlocked by" : "Unlock"}: ${t.achievementName}` : t.requirement;
        const source = `${t.mythical ? "MYTHICAL · " : ""}${baseSource}`;
        return `
          <article class="pilot-title-card${t.unlocked ? " unlocked" : " locked"}${t.equipped ? " equipped" : ""}${t.mythical ? " mythical" : ""}" style="--accent:${t.accent}${t.mythical && t.glow ? `;--glow:${t.glow}` : ""}">
            <span class="pilot-title-emblem">${t.emblem}</span>
            <div class="pilot-title-body">
              <span class="pilot-title-name">${t.title}</span>
              <span class="pilot-title-source">${source}</span>
            </div>
            <div class="pilot-title-action">${action}</div>
          </article>
        `;
      })
      .join("");
    return `
      <div class="profile-section-head"><span>PILOT TITLES</span><span>${unlockedCount}/${titles.length} UNLOCKED</span></div>
      <div class="pilot-title-list">${rows}</div>
    `;
  }

  function renderProfile() {
    const s = game.state;
    const entries = game.getAchievementEntries();
    const summary = Achievements.getSummary(entries);
    const info = C.getLevelInfo(s.xp);
    const titles = Achievements.getTitles(s.achievements);
    const activeTitle = titles.find((t) => t.equipped) || titles[0];
    const metrics = Achievements.buildMetrics(s.career, game.getAchievementContext());

    profileTotal.textContent = `${summary.claimed}/${summary.total}`;
    profileAwardsDot.classList.toggle("hidden", summary.ready <= 0);

    profileTabs.querySelectorAll(".profile-tab").forEach((btn) => {
      const id = btn.getAttribute("data-profile-tab");
      const active = id === profileTab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
      if (id === "awards") btn.classList.toggle("has-ready", summary.ready > 0);
    });

    let html;
    if (profileTab === "awards") html = renderProfileAwards(entries);
    else if (profileTab === "titles") html = renderProfileTitles(titles);
    else html = renderProfilePilot(s, summary, info, activeTitle, metrics);
    profileContent.innerHTML = html;
  }

  function openProfile(tab) {
    cancelAimGesture();
    Audio.unlock();
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    hangarModal.classList.add("hidden");
    missionsModal.classList.add("hidden");
    profileTab = tab || "pilot";
    profileMessage.textContent = profileDefaultMessage(profileTab);
    renderProfile();
    if (profileBody) profileBody.scrollTop = 0;
    profileModal.classList.remove("hidden");
    game.setPaused(true);
  }

  function closeProfile() {
    Audio.uiClick();
    profileModal.classList.add("hidden");
    game.setPaused(false);
  }

  profileTabs.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-profile-tab]");
    if (!btn) return;
    const next = btn.getAttribute("data-profile-tab");
    Audio.uiClick();
    profileTab = next;
    profileMessage.textContent = profileDefaultMessage(profileTab);
    renderProfile();
    if (profileBody) profileBody.scrollTop = 0;
  });

  profileContent.addEventListener("click", (ev) => {
    const filterBtn = ev.target.closest("button[data-achievement-filter]");
    if (filterBtn) {
      achievementFilter = filterBtn.getAttribute("data-achievement-filter");
      Audio.uiClick();
      renderProfile();
      if (profileBody) profileBody.scrollTop = 0;
      return;
    }
    const claimBtn = ev.target.closest("button[data-achievement-claim]");
    if (claimBtn && !claimBtn.disabled) {
      const res = game.claimAchievement(claimBtn.getAttribute("data-achievement-claim"));
      if (res.ok) {
        profileMessage.textContent = res.message;
        const top = profileBody ? profileBody.scrollTop : 0;
        renderProfile();
        if (profileBody) profileBody.scrollTop = top;
      }
      return;
    }
    const titleBtn = ev.target.closest("button[data-title-select]");
    if (titleBtn && !titleBtn.disabled) {
      const res = game.selectTitle(titleBtn.getAttribute("data-title-select"));
      if (res.ok) {
        profileMessage.textContent = res.message;
        const top = profileBody ? profileBody.scrollTop : 0;
        renderProfile();
        if (profileBody) profileBody.scrollTop = top;
      }
    }
  });

  profileBtn.addEventListener("click", () => openProfile("pilot"));
  pauseProfileBtn.addEventListener("click", () => {
    Audio.uiClick();
    openProfile("pilot");
  });
  closeProfileBtn.addEventListener("click", closeProfile);

  hangarBtn.addEventListener("click", () => openHangar("ships"));
  closeHangarBtn.addEventListener("click", closeHangar);
  tabShips.addEventListener("click", () => {
    hangarTab = "ships";
    Audio.uiClick();
    renderHangar();
  });
  tabUpgrades.addEventListener("click", () => {
    hangarTab = "upgrades";
    Audio.uiClick();
    renderHangar();
  });
  tabAmmo.addEventListener("click", () => {
    hangarTab = "ammo";
    Audio.uiClick();
    renderHangar();
  });
  tabModules.addEventListener("click", () => {
    hangarTab = "modules";
    Audio.uiClick();
    renderHangar();
  });
  tabShop.addEventListener("click", () => {
    hangarTab = "shop";
    Audio.uiClick();
    renderHangar();
  });

  hangarShopView.addEventListener("click", (ev) => {
    const buyBtn = ev.target.closest("button[data-equipment-buy]");
    if (buyBtn && !buyBtn.disabled) {
      const res = game.buyEquipment(buyBtn.getAttribute("data-equipment-buy"));
      hangarMessage.textContent = res.message;
      renderHangar();
      return;
    }
    const equipBtn = ev.target.closest("button[data-equipment-equip]");
    if (equipBtn && !equipBtn.disabled) {
      const res = game.equipEquipment(Number(equipBtn.getAttribute("data-equipment-equip")));
      hangarMessage.textContent = res.message;
      renderHangar();
      return;
    }
    const unequipBtn = ev.target.closest("button[data-equipment-unequip]");
    if (unequipBtn && !unequipBtn.disabled) {
      const res = game.unequipEquipment(unequipBtn.getAttribute("data-equipment-unequip"));
      hangarMessage.textContent = res.message;
      renderHangar();
      return;
    }
    const lockBtn = ev.target.closest("button[data-equipment-lock]");
    if (lockBtn && !lockBtn.disabled) {
      const res = game.toggleEquipmentLock(Number(lockBtn.getAttribute("data-equipment-lock")));
      hangarMessage.textContent = res.message;
      renderHangar();
      return;
    }
    const scrapBtn = ev.target.closest("button[data-equipment-scrap]");
    if (scrapBtn && !scrapBtn.disabled) {
      const res = game.scrapEquipment(Number(scrapBtn.getAttribute("data-equipment-scrap")));
      hangarMessage.textContent = res.message;
      renderHangar();
    }
  });

  hangarModulesView.addEventListener("click", (ev) => {
    const bulkBtn = ev.target.closest("button[data-module-bulk]");
    if (bulkBtn && !bulkBtn.disabled) {
      const rarityId = bulkBtn.getAttribute("data-module-bulk");
      const rar = C.MODULE_RARITIES[rarityId];
      if (!rar) return;
      if (bulkScrapConfirm !== rarityId) {
        if (bulkScrapTimer) clearTimeout(bulkScrapTimer);
        bulkScrapConfirm = rarityId;
        bulkScrapTimer = setTimeout(() => {
          bulkScrapTimer = null;
          if (bulkScrapConfirm === rarityId) {
            bulkScrapConfirm = null;
            if (hangarTab === "modules" && !hangarModal.classList.contains("hidden")) renderHangar();
          }
        }, 3000);
        Audio.uiClick();
        hangarMessage.textContent = `Tap again to confirm selling all unequipped ${rar.name} modules.`;
        renderHangar();
        return;
      }
      resetBulkScrapConfirm();
      const res = game.scrapModulesByRarity(rarityId);
      hangarMessage.textContent = res.message;
      renderHangar();
      return;
    }
    resetBulkScrapConfirm();
    const lockBtn = ev.target.closest("button[data-module-lock]");
    if (lockBtn && !lockBtn.disabled) {
      const res = game.toggleModuleLock(Number(lockBtn.getAttribute("data-module-lock")));
      hangarMessage.textContent = res.message;
      renderHangar();
      return;
    }
    const unequipBtn = ev.target.closest("button[data-module-unequip]");
    if (unequipBtn && !unequipBtn.disabled) {
      const res = game.unequipModule(Number(unequipBtn.getAttribute("data-module-unequip")));
      hangarMessage.textContent = res.message;
      renderHangar();
      return;
    }
    const equipBtn = ev.target.closest("button[data-module-equip]");
    if (equipBtn && !equipBtn.disabled) {
      const res = game.equipModule(
        Number(equipBtn.getAttribute("data-module-equip")),
        Number(equipBtn.getAttribute("data-module-slot"))
      );
      hangarMessage.textContent = res.message;
      renderHangar();
      return;
    }
    const scrapBtn = ev.target.closest("button[data-module-scrap]");
    if (scrapBtn && !scrapBtn.disabled) {
      const res = game.scrapModule(Number(scrapBtn.getAttribute("data-module-scrap")));
      hangarMessage.textContent = res.message;
      renderHangar();
    }
  });

  hangarAmmoView.addEventListener("click", (ev) => {
    const equipBtn = ev.target.closest("button[data-ammo-equip]");
    if (equipBtn && !equipBtn.disabled) {
      const id = equipBtn.getAttribute("data-ammo-equip");
      if (game.selectAmmo(id)) {
        hangarMessage.textContent = `${C.AMMO_TYPES[id].name} equipped.`;
      } else if (id === "x6" && (game.state.rsbCooldown || 0) > 0) {
        hangarMessage.textContent = `RSB cooling down (${(game.state.rsbCooldown || 0).toFixed(1)}s).`;
      }
      renderHangar();
      return;
    }
    const buyBtn = ev.target.closest("button[data-ammo-buy]");
    if (buyBtn && !buyBtn.disabled) {
      const id = buyBtn.getAttribute("data-ammo-buy");
      const isBulk = buyBtn.getAttribute("data-bulk") === "1";
      const res = game.buyAmmo(id, isBulk);
      hangarMessage.textContent = res.message;
      renderHangar();
    }
  });

  ammoStrip.addEventListener("pointerdown", (ev) => {
    const pill = ev.target.closest(".ammo-pill");
    if (!pill) return;
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    game.selectAmmo(pill.getAttribute("data-ammo-id"));
  }, { passive: false });

  hangarShipsView.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-ship-action]");
    if (!btn || btn.disabled) return;
    const id = btn.getAttribute("data-ship-id");
    const action = btn.getAttribute("data-ship-action");
    const res = action === "buy" ? game.buyShip(id) : game.equipShip(id);
    hangarMessage.textContent = res.message;
    renderHangar();
  });

  hangarUpgradesView.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-upgrade-id]");
    if (!btn || btn.disabled) return;
    const res = game.buyUpgrade(btn.getAttribute("data-upgrade-id"));
    hangarMessage.textContent = res.message;
    renderHangar();
  });

  // Pause & Reset modals
  function openPause() {
    cancelAimGesture();
    Audio.unlock();
    Audio.uiClick();
    const info = C.getLevelInfo(game.state.xp);
    pauseSectorMap.innerHTML = C.SECTOR_ORDER.map((id, idx) => {
      const sec = C.getSector(id);
      const current = game.state.sectorId === id;
      const node = `<div class="sector-node${current ? " current" : ""}"><strong>${sec.id}${current ? " · HERE" : ""}</strong><span style="color:${sec.threatColor}">${sec.threat} · x${sec.rewardMult.toFixed(2)}</span></div>`;
      return idx < C.SECTOR_ORDER.length - 1 ? node + `<span class="sector-arrow">⇄</span>` : node;
    }).join("");
    pauseStats.innerHTML = `
      <div class="pause-stat"><span>LEVEL</span><strong>${info.level} · ${info.rank}</strong></div>
      <div class="pause-stat"><span>KILLS</span><strong>${formatNum(game.state.kills)}</strong></div>
      <div class="pause-stat"><span>CREDITS</span><strong>${formatNum(game.state.credits)}</strong></div>
    `;
    if (game.state.rift.active) {
      returnBaseBtn.textContent = "LEAVE RIFT";
      pauseRiftBtn.classList.add("hidden");
    } else {
      returnBaseBtn.textContent = "BASE";
      pauseRiftBtn.classList.remove("hidden");
      const bestRift = game.state.career.riftBestScore || 0;
      pauseRiftBtn.textContent = bestRift > 0 ? `RIFT TRIALS · BEST ${formatNum(bestRift)}` : "RIFT TRIALS";
    }
    pauseModal.classList.remove("hidden");
    if (pauseBody) pauseBody.scrollTop = 0;
    game.setPaused(true);
  }

  function closePause() {
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    game.setPaused(false);
  }

  function openSettings(origin) {
    cancelAimGesture();
    Audio.unlock();
    Audio.uiClick();
    settingsReturn = origin === "pause" ? "pause" : "title";
    if (settingsReturn === "pause") pauseModal.classList.add("hidden");
    updateAudioLabels(game.state.settings.audio);
    updateHapticsLabel(game.state.settings.haptics);
    applyControlSettings(game.state.settings);
    settingsModal.classList.remove("hidden");
    if (settingsBody) settingsBody.scrollTop = 0;
  }

  function closeSettings() {
    Audio.uiClick();
    settingsModal.classList.add("hidden");
    if (settingsReturn === "pause") {
      pauseModal.classList.remove("hidden");
    }
  }

  function enterRiftTrials() {
    cancelAimGesture();
    Audio.unlock();
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    riftOverlay.classList.add("hidden");
    game.setPaused(false);
    game.startRiftTrial();
  }

  menuBtn.addEventListener("click", openPause);
  droneBadge.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (game.state.mode !== "playing") return;
    Audio.unlock();
    game.toggleDroneMode();
  });
  pauseCloseBtn.addEventListener("click", closePause);
  resumeBtn.addEventListener("click", closePause);
  pauseHangarBtn.addEventListener("click", () => openHangar("ships"));
  pauseRiftBtn.addEventListener("click", enterRiftTrials);
  riftRetryBtn.addEventListener("click", () => {
    Audio.uiClick();
    riftOverlay.classList.add("hidden");
    game.retryRiftTrial();
  });
  riftLeaveBtn.addEventListener("click", () => {
    Audio.uiClick();
    riftOverlay.classList.add("hidden");
    game.leaveRiftTrial(true);
  });
  returnBaseBtn.addEventListener("click", () => {
    pauseModal.classList.add("hidden");
    game.setPaused(false);
    game.returnToBase();
  });
  pauseSettingsBtn.addEventListener("click", () => openSettings("pause"));
  settingsCloseBtn.addEventListener("click", closeSettings);
  settingsAudioBtn.addEventListener("click", () => {
    Audio.unlock();
    const enabled = game.toggleAudio();
    updateAudioLabels(enabled, game.state.settings.audioVolume);
  });
  settingsVolDownBtn.addEventListener("click", () => {
    Audio.unlock();
    const next = Math.max(0, (game.state.settings.audioVolume || 0) - 10);
    game.setAudioVolume(next, true);
    updateAudioLabels(game.state.settings.audio, game.state.settings.audioVolume);
  });
  settingsVolUpBtn.addEventListener("click", () => {
    Audio.unlock();
    const next = Math.min(100, (game.state.settings.audioVolume || 0) + 10);
    game.setAudioVolume(next, true);
    updateAudioLabels(game.state.settings.audio, game.state.settings.audioVolume);
  });
  settingsVolumeSlider.addEventListener("input", () => {
    Audio.unlock();
    const next = Number(settingsVolumeSlider.value);
    game.setAudioVolume(next, false);
    updateAudioLabels(game.state.settings.audio, game.state.settings.audioVolume);
  });
  settingsVolumeSlider.addEventListener("change", () => {
    if (game.state.settings.audioVolume > 0) Audio.uiClick();
  });
  settingsHapticsBtn.addEventListener("click", () => {
    updateHapticsLabel(game.toggleHaptics());
  });
  settingsLeftHandedBtn.addEventListener("click", () => {
    game.toggleLeftHanded();
    applyControlSettings(game.state.settings);
  });
  settingsJoystickBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      game.setJoystickSize(btn.getAttribute("data-joystick-size"));
      applyControlSettings(game.state.settings);
    });
  });
  openResetBtn.addEventListener("click", () => {
    Audio.uiClick();
    pauseModal.classList.add("hidden");
    resetModal.classList.remove("hidden");
  });
  cancelResetBtn.addEventListener("click", () => {
    Audio.uiClick();
    resetModal.classList.add("hidden");
    openPause();
  });
  confirmResetBtn.addEventListener("click", () => {
    game.disableSaving();
    Storage.clear();
    global.location.reload();
  });

  // Canvas tap-to-fly & tap-to-lock
  let canvasDown = null;
  canvas.addEventListener("pointerdown", (ev) => {
    Audio.unlock();
    canvasDown = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
  });
  canvas.addEventListener("pointerup", (ev) => {
    if (!canvasDown || canvasDown.id !== ev.pointerId) return;
    game.handleCanvasTap(ev.clientX, ev.clientY);
    canvasDown = null;
  });
  canvas.addEventListener("pointercancel", () => {
    canvasDown = null;
  });

  // Interactive Minimap tap-to-fly
  minimapCanvas.addEventListener("pointerdown", (ev) => {
    ev.stopPropagation();
    const r = minimapCanvas.getBoundingClientRect();
    game.handleMinimapTap((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
  });

  // Virtual Analog Joystick
  let joyId = null;
  function updateJoy(ev) {
    const r = joystick.getBoundingClientRect();
    const maxR = Math.max(24, (r.width - joystickKnob.offsetWidth) / 2);
    let dx = ev.clientX - (r.left + r.width / 2);
    let dy = ev.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    const dead = Math.hypot(nx, ny) < 0.1;
    game.input.joyX = dead ? 0 : nx;
    game.input.joyY = dead ? 0 : ny;
    joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }
  function resetJoy() {
    joyId = null;
    game.input.joyX = 0;
    game.input.joyY = 0;
    joystick.classList.remove("active");
    joystickKnob.style.transform = "translate(-50%, -50%)";
  }
  joystick.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    joyId = ev.pointerId;
    joystick.classList.add("active");
    joystick.setPointerCapture(ev.pointerId);
    updateJoy(ev);
  }, { passive: false });
  joystick.addEventListener("pointermove", (ev) => {
    if (ev.pointerId !== joyId) return;
    ev.preventDefault();
    updateJoy(ev);
  }, { passive: false });
  joystick.addEventListener("pointerup", (ev) => {
    if (ev.pointerId === joyId) resetJoy();
  });
  joystick.addEventListener("pointercancel", resetJoy);

  // LOCK button: quick tap cycles nearest hostile; hold or drag aims targeting cone
  let aimId = null;
  let aimMoved = false;
  let aimOpened = false;
  let aimStartX = 0;
  let aimStartY = 0;
  let aimAngle = 0;
  let aimHoldTimer = null;

  function clearAimHoldTimer() {
    if (aimHoldTimer !== null) {
      clearTimeout(aimHoldTimer);
      aimHoldTimer = null;
    }
  }

  function resetAimCone() {
    game.state.aim.active = false;
    game.state.aim.candidate = null;
    game.state.aim.fade = 0;
    lockBtn.classList.remove("aiming");
  }

  function cancelAimGesture() {
    clearAimHoldTimer();
    aimId = null;
    aimMoved = false;
    aimOpened = false;
    resetAimCone();
  }

  function openAimCone() {
    if (aimOpened || aimId === null) return;
    aimOpened = true;
    clearAimHoldTimer();
    const aim = game.state.aim;
    aim.active = true;
    aim.fade = 0;
    aim.angle = aimAngle;
    aim.candidate = null;
    game.updateAimCandidate();
    lockBtn.classList.add("aiming");
  }

  lockBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    clearAimHoldTimer();
    resetAimCone();
    aimId = ev.pointerId;
    aimMoved = false;
    aimOpened = false;
    aimStartX = ev.clientX;
    aimStartY = ev.clientY;
    aimAngle = game.state.target
      ? Math.atan2(game.state.target.y - game.state.player.y, game.state.target.x - game.state.player.x)
      : game.state.player.angle;
    const delay = Math.max(0, Number(C.WORLD.aimConeOpenDelayMs) || 0);
    aimHoldTimer = setTimeout(() => {
      aimHoldTimer = null;
      openAimCone();
    }, delay);
    lockBtn.setPointerCapture(ev.pointerId);
  }, { passive: false });
  lockBtn.addEventListener("pointermove", (ev) => {
    if (ev.pointerId !== aimId) return;
    ev.preventDefault();
    const r = lockBtn.getBoundingClientRect();
    const dx = ev.clientX - (r.left + r.width / 2);
    const dy = ev.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) > 10) {
      aimAngle = Math.atan2(dy, dx);
    }
    const dragThreshold = Number(C.WORLD.aimDragThreshold) || 0;
    if (Math.hypot(ev.clientX - aimStartX, ev.clientY - aimStartY) > dragThreshold) {
      aimMoved = true;
      openAimCone();
    }
    if (aimOpened) {
      game.state.aim.angle = aimAngle;
      game.updateAimCandidate();
    }
  }, { passive: false });
  function endAim(ev, commit) {
    if (ev && ev.pointerId !== aimId) return;
    clearAimHoldTimer();
    if (commit) {
      if (aimMoved && game.state.aim.candidate) {
        game.lockTarget(game.state.aim.candidate, true);
      } else if (!aimMoved) {
        game.lockNearestOrCycle();
      }
    }
    aimId = null;
    aimMoved = false;
    aimOpened = false;
    resetAimCone();
  }
  lockBtn.addEventListener("pointerup", (ev) => endAim(ev, true));
  lockBtn.addEventListener("pointercancel", (ev) => endAim(ev, false));
  lockBtn.addEventListener("lostpointercapture", (ev) => {
    if (aimId !== null) endAim(ev, false);
  });

  fireBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    game.toggleFire();
  }, { passive: false });

  boostBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    game.triggerBoost();
  }, { passive: false });

  rocketBtn.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    Audio.unlock();
    game.triggerRocket();
  }, { passive: false });

  jumpGateBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    Audio.unlock();
    game.triggerActiveGate();
  });

  // Keyboard controls (for tablets/desktop testing)
  global.addEventListener("keydown", (ev) => {
    const key = ev.key.toLowerCase();
    if (key === "escape") {
      if (!resetModal.classList.contains("hidden")) {
        resetModal.classList.add("hidden");
        openPause();
      } else if (!settingsModal.classList.contains("hidden")) {
        closeSettings();
      } else if (!profileModal.classList.contains("hidden")) {
        closeProfile();
      } else if (!missionsModal.classList.contains("hidden")) {
        closeMissions();
      } else if (!hangarModal.classList.contains("hidden")) {
        closeHangar();
      } else if (!pauseModal.classList.contains("hidden")) {
        closePause();
      } else if (game.state.rift.active && game.state.rift.over) {
        riftOverlay.classList.add("hidden");
        game.leaveRiftTrial(true);
      } else if (game.state.mode === "playing") {
        openPause();
      }
      return;
    }
    if (game.state.mode !== "playing" || game.state.paused) return;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(key)) {
      ev.preventDefault();
    }
    game.input.keys[key] = true;
    if (key === " ") game.toggleFire();
    else if (key === "tab") game.lockNearestOrCycle();
    else if (key === "shift") game.triggerBoost();
    else if (key === "e" || key === "r") game.triggerRocket();
    else if (key === "j") game.triggerActiveGate();
    else if (key === "1") game.selectAmmo("x1");
    else if (key === "2") game.selectAmmo("x2");
    else if (key === "3") game.selectAmmo("x3");
    else if (key === "4") game.selectAmmo("sab");
    else if (key === "h") openHangar("ships");
    else if (key === "c") openMissions();
    else if (key === "p") openProfile("pilot");
    else if (key === "m") updateAudioLabels(game.toggleAudio());
    else if (key === "g") {
      if (!ev.repeat) game.toggleDroneMode();
    }
  });
  global.addEventListener("keyup", (ev) => {
    game.input.keys[ev.key.toLowerCase()] = false;
  });

  // Resize & lifecycle hooks
  global.addEventListener("resize", () => game.resize());
  global.addEventListener("pagehide", () => game.saveNow());
  global.addEventListener("beforeunload", () => game.saveNow());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      cancelAimGesture();
      game.saveNow();
      Audio.pause();
    } else {
      Audio.resume();
    }
  });

  // Android native bridge hooks
  NS.handleBack = function () {
    if (!resetModal.classList.contains("hidden")) {
      resetModal.classList.add("hidden");
      openPause();
      return true;
    }
    if (!settingsModal.classList.contains("hidden")) {
      closeSettings();
      return true;
    }
    if (!profileModal.classList.contains("hidden")) {
      closeProfile();
      return true;
    }
    if (!missionsModal.classList.contains("hidden")) {
      closeMissions();
      return true;
    }
    if (!hangarModal.classList.contains("hidden")) {
      closeHangar();
      return true;
    }
    if (!pauseModal.classList.contains("hidden")) {
      closePause();
      return true;
    }
    if (game.state.rift.active && game.state.rift.over) {
      riftOverlay.classList.add("hidden");
      game.leaveRiftTrial(true);
      return true;
    }
    if (game.state.mode === "playing") {
      openPause();
      return true;
    }
    return false;
  };
  NS.onAppPause = function () {
    game.saveNow();
    Audio.pause();
  };
  NS.onAppResume = function () {
    Audio.resume();
  };
  NS.saveNow = function () {
    game.saveNow();
  };

  game.startLoop();
})(window);
