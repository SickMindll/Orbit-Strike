(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});
  const C = NS.Config;

  function createRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function withAlpha(color, alpha) {
    if (typeof color !== "string" || color[0] !== "#") return color;
    let h = color.slice(1);
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (h.length !== 6) return color;
    const n = parseInt(h, 16);
    if (isNaN(n)) return color;
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  function tracePoly(ctx, pts) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
  }

  function drawShipFlame(ctx, x, y, w, length, time, boost, tint) {
    const flicker = 0.84 + Math.sin(time * 44 + x * 0.9) * 0.13 + Math.sin(time * 73 + x) * 0.04;
    const len = Math.max(2, length * flicker);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, w * 2.8);
    glow.addColorStop(0, boost ? "rgba(255, 214, 122, 0.55)" : "rgba(96, 232, 255, 0.5)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, w * 2.8, 0, Math.PI * 2);
    ctx.fill();

    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, boost ? "#fffdf0" : "#f2feff");
    g.addColorStop(0.28, boost ? "#ffd166" : tint);
    g.addColorStop(0.72, boost ? "rgba(255, 122, 48, 0.72)" : "rgba(34, 164, 255, 0.62)");
    g.addColorStop(1, "rgba(10, 40, 110, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 0.85, y + len * 0.45, x, y + len);
    ctx.quadraticCurveTo(x + w * 0.85, y + len * 0.45, x + w, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.42, y);
    ctx.quadraticCurveTo(x - w * 0.25, y + len * 0.3, x, y + len * 0.5);
    ctx.quadraticCurveTo(x + w * 0.25, y + len * 0.3, x + w * 0.42, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawBeacon(ctx, x, y, r, color, time, speed, phase) {
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(time * speed + (phase || 0)));
    ctx.save();
    ctx.fillStyle = withAlpha(color, 0.2 * pulse);
    ctx.beginPath();
    ctx.arc(x, y, r * 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = withAlpha(color, pulse);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = withAlpha("#ffffff", 0.8 * pulse);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGlowDot(ctx, x, y, radius, color, alpha) {
    const a = alpha == null ? 1 : alpha;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, withAlpha("#ffffff", 0.95 * a));
    g.addColorStop(0.32, withAlpha(color, 0.85 * a));
    g.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  class Renderer {
    constructor() {
      this.stars = [];
      this.initBackground();
    }

    initBackground() {
      const rng = createRng(991427);
      const layers = [
        { count: 140, parallax: 0.14, minR: 0.6, maxR: 1.4, alpha: 0.55 },
        { count: 95, parallax: 0.3, minR: 0.9, maxR: 1.9, alpha: 0.72 },
        { count: 48, parallax: 0.52, minR: 1.2, maxR: 2.3, alpha: 0.9 }
      ];
      for (const layer of layers) {
        for (let i = 0; i < layer.count; i++) {
          const tint = rng();
          const color = tint < 0.18 ? "#9be7ff" : tint < 0.3 ? "#ffdca8" : tint < 0.38 ? "#c9b5ff" : "#e5f3ff";
          this.stars.push({
            x: rng() * 1800,
            y: rng() * 1200,
            r: layer.minR + rng() * (layer.maxR - layer.minR),
            parallax: layer.parallax,
            baseAlpha: layer.alpha * (0.5 + rng() * 0.5),
            phase: rng() * Math.PI * 2,
            color
          });
        }
      }
    }

    drawDroneSprite(ctx, drone, stats, time, mode) {
      if (!drone || !stats || !stats.droneActive) return;
      const accent = stats.ship && stats.ship.accent ? stats.ship.accent : "#ffd166";
      const laser = stats.ship && stats.ship.laserColor ? stats.ship.laserColor : "#7ef7ff";
      const pulse = 0.5 + 0.5 * Math.abs(Math.sin(time * 4.2));
      ctx.save();
      ctx.translate(drone.x, drone.y);
      if ((mode === "collect" && !drone.fetching) || mode === "repair") {
        ctx.save();
        const ringPulse = 0.55 + 0.45 * Math.abs(Math.sin(time * 3.4));
        const ringRgb = mode === "repair" ? "126, 255, 176" : "126, 247, 212";
        ctx.strokeStyle = `rgba(${ringRgb}, ${0.35 + ringPulse * 0.35})`;
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4.5, 4]);
        ctx.lineDashOffset = time * 16;
        ctx.beginPath();
        ctx.arc(0, 0, 15.5 + ringPulse * 1.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(${ringRgb}, ${0.5 + ringPulse * 0.35})`;
        ctx.beginPath();
        ctx.arc(0, -16.2 - ringPulse * 1.2, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 0.14 + pulse * 0.1;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.rotate((drone.angle || 0) + Math.PI / 2);

      const thrust = 0.7 + 0.22 * Math.sin(time * 26 + drone.x * 0.05);
      const flame = ctx.createLinearGradient(0, 7, 0, 20);
      flame.addColorStop(0, "#ffffff");
      flame.addColorStop(0.35, laser);
      flame.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-3.4, 7.5);
      ctx.quadraticCurveTo(-1.8, 12 + 7 * thrust, 0, 13 + 9 * thrust);
      ctx.quadraticCurveTo(1.8, 12 + 7 * thrust, 3.4, 7.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#1a2b45";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.1;
      tracePoly(ctx, [[0, -11.5], [6.2, -4.5], [10.6, 3.2], [7.4, 7.6], [2.6, 5.4], [0, 7.8], [-2.6, 5.4], [-7.4, 7.6], [-10.6, 3.2], [-6.2, -4.5]]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#d9f6ff";
      ctx.strokeStyle = "#8fb8d6";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(0, -1.8, 3.1, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#102338";
      ctx.beginPath();
      ctx.arc(0, 0.4, 2.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0.4, 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = laser;
      ctx.beginPath();
      ctx.arc(8.3, 2.2, 1.05, 0, Math.PI * 2);
      ctx.arc(-8.3, 2.2, 1.05, 0, Math.PI * 2);
      ctx.fill();

      if (drone.fireFlash > 0) {
        ctx.globalAlpha = Math.min(1, drone.fireFlash / 0.16);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, -10.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawShipSprite(ctx, shipId, opts) {
      const key = C.SHIPS[shipId] ? shipId : C.DEFAULT_SHIP_ID;
      const ship = C.SHIPS[key];
      const o = opts || {};
      const scale = o.scale || 1;
      const thrust = o.thrust || 0;
      const boost = !!o.boost;
      const time = o.time || 0;
      const F = (o.flash || 0) > 0;

      ctx.save();
      ctx.scale(scale, scale);

      if (thrust > 0.05) {
        const boostMult = boost ? 1.65 : 1;
        if (key === "viper") {
          drawShipFlame(ctx, -6.3, 18, 3.3, 17 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 6.3, 18, 3.3, 17 * thrust * boostMult, time, boost, ship.laserColor);
        } else if (key === "vanguard") {
          drawShipFlame(ctx, -9.4, 22.6, 4, 20 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 9.4, 22.6, 4, 20 * thrust * boostMult, time, boost, ship.laserColor);
        } else if (key === "phantom") {
          drawShipFlame(ctx, -6.8, 19.2, 3.1, 19 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 6.8, 19.2, 3.1, 19 * thrust * boostMult, time, boost, ship.laserColor);
        } else if (key === "corvus") {
          drawShipFlame(ctx, -11.2, 23.6, 4.2, 22 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 11.2, 23.6, 4.2, 22 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 0, 22.2, 3.4, 17 * thrust * boostMult, time, boost, ship.accent);
        } else if (key === "typhon") {
          drawShipFlame(ctx, -6.9, 23.4, 3.7, 21 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 6.9, 23.4, 3.7, 21 * thrust * boostMult, time, boost, ship.laserColor);
        } else {
          drawShipFlame(ctx, -13, 24.4, 5.1, 24 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 0, 24.4, 5.4, 25 * thrust * boostMult, time, boost, ship.laserColor);
          drawShipFlame(ctx, 13, 24.4, 5.1, 24 * thrust * boostMult, time, boost, ship.laserColor);
        }
      }

      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      if (key === "viper") {
        const wingG = ctx.createLinearGradient(-24, 0, 24, 18);
        wingG.addColorStop(0, F ? "#ffffff" : "#3b80ab");
        wingG.addColorStop(0.5, F ? "#ffffff" : ship.wingColor);
        wingG.addColorStop(1, F ? "#ffffff" : "#102d49");
        ctx.fillStyle = wingG;
        ctx.strokeStyle = F ? "#ffffff" : "#74ecff";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(9, 0);
        ctx.lineTo(25, 12);
        ctx.lineTo(23, 17);
        ctx.lineTo(13, 12);
        ctx.lineTo(9, 18);
        ctx.lineTo(4, 15);
        ctx.lineTo(-4, 15);
        ctx.lineTo(-9, 18);
        ctx.lineTo(-13, 12);
        ctx.lineTo(-23, 17);
        ctx.lineTo(-25, 12);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(10, 32, 54, 0.55)";
        tracePoly(ctx, [[11, 4], [20, 11], [18, 13], [11, 9]]); ctx.fill();
        tracePoly(ctx, [[-11, 4], [-20, 11], [-18, 13], [-11, 9]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[9.5, 1.5], [22, 11.2], [20.5, 12.2], [8.5, 3.2]]); ctx.fill();
        tracePoly(ctx, [[-9.5, 1.5], [-22, 11.2], [-20.5, 12.2], [-8.5, 3.2]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0d2238";
        ctx.strokeStyle = F ? "#ffffff" : "#58d6f5";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[21.5, 4], [24.3, 9.5], [23.2, 13], [20.5, 8]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-21.5, 4], [-24.3, 9.5], [-23.2, 13], [-20.5, 8]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.beginPath(); ctx.arc(23.4, 5.8, 1.15, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-23.4, 5.8, 1.15, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : ship.wingColor;
        ctx.strokeStyle = F ? "#ffffff" : "rgba(130, 240, 255, 0.8)";
        tracePoly(ctx, [[4.6, -10], [11, -2], [8.2, 1.5], [3.2, -5.5]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-4.6, -10], [-11, -2], [-8.2, 1.5], [-3.2, -5.5]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[7, -6.5], [10, -2.4], [8.8, -1.4], [6.4, -4.4]]); ctx.fill();
        tracePoly(ctx, [[-7, -6.5], [-10, -2.4], [-8.8, -1.4], [-6.4, -4.4]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#122b44";
        ctx.strokeStyle = F ? "#ffffff" : "#4cc9e8";
        ctx.lineWidth = 1;
        ctx.fillRect(-8.4, 11, 4.4, 7.2); ctx.strokeRect(-8.4, 11, 4.4, 7.2);
        ctx.fillRect(4, 11, 4.4, 7.2); ctx.strokeRect(4, 11, 4.4, 7.2);
        ctx.fillStyle = boost ? "#ffdf8e" : "#9ff5ff";
        ctx.beginPath(); ctx.ellipse(-6.2, 18.2, 2.1, 0.9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(6.2, 18.2, 2.1, 0.9, 0, 0, Math.PI * 2); ctx.fill();

        const hullG = ctx.createLinearGradient(-8, 0, 8, 0);
        hullG.addColorStop(0, F ? "#ffffff" : "#234f70");
        hullG.addColorStop(0.28, F ? "#ffffff" : "#8cc9e0");
        hullG.addColorStop(0.54, F ? "#ffffff" : ship.hullColor);
        hullG.addColorStop(0.78, F ? "#ffffff" : "#7fb4cd");
        hullG.addColorStop(1, F ? "#ffffff" : "#173a55");
        ctx.fillStyle = hullG;
        ctx.strokeStyle = F ? "#ffffff" : "#c5f8ff";
        ctx.lineWidth = 1.15;
        tracePoly(ctx, [[0, -26], [3.8, -17], [6.2, -7], [7.6, 4], [6.6, 14], [3, 19], [0, 16.5], [-3, 19], [-6.6, 14], [-7.6, 4], [-6.2, -7], [-3.8, -17]]);
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(14, 48, 76, 0.8)";
        tracePoly(ctx, [[0, -21], [2.7, -8], [3, 10], [0, 16], [-3, 10], [-2.7, -8]]); ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(168, 240, 255, 0.45)";
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 14); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[0, -23.5], [2.6, -16.5], [1.5, -15.6], [0, -19.5], [-1.5, -15.6], [-2.6, -16.5]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0a1e33";
        ctx.fillRect(-5.5, 3.2, 1.4, 5.4); ctx.fillRect(4.1, 3.2, 1.4, 5.4);
        ctx.fillStyle = F ? "#ffffff" : "rgba(72, 240, 255, 0.7)";
        ctx.fillRect(-5.2, 3.4, 0.8, 4.8); ctx.fillRect(4.4, 3.4, 0.8, 4.8);

        const canG = ctx.createLinearGradient(0, -16, 0, -2);
        canG.addColorStop(0, F ? "#ffffff" : "#e8ffff");
        canG.addColorStop(0.4, F ? "#ffffff" : "#59d6f7");
        canG.addColorStop(1, F ? "#ffffff" : "#0a3c61");
        ctx.fillStyle = canG;
        ctx.strokeStyle = F ? "#ffffff" : "#d2fbff";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[0, -16.2], [2.5, -10.7], [2.2, -5], [0, -2.8], [-2.2, -5], [-2.5, -10.7]]);
        ctx.fill(); ctx.stroke();
        if (!F) {
          ctx.fillStyle = "rgba(255,255,255,0.75)";
          tracePoly(ctx, [[-0.7, -13.6], [0.5, -11.2], [-0.4, -8.2], [-1.5, -10.4]]); ctx.fill();
          drawBeacon(ctx, -21.5, 14.2, 1.15, "#ff5c77", time, 4.2);
          drawBeacon(ctx, 21.5, 14.2, 1.15, "#59ff9e", time, 4.2);
          drawBeacon(ctx, 0, -6.5, 0.9, ship.accent, time, 2.6);
        }
      } else if (key === "vanguard") {
        ctx.fillStyle = F ? "#ffffff" : "#173a5a";
        ctx.strokeStyle = F ? "#ffffff" : "#55cfe8";
        ctx.lineWidth = 1.1;
        tracePoly(ctx, [[6.8, 8], [12.4, 8], [13, 20], [10.8, 23.5], [7.8, 23.5], [6.2, 20]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-6.8, 8], [-12.4, 8], [-13, 20], [-10.8, 23.5], [-7.8, 23.5], [-6.2, 20]]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.fillRect(7.4, 14.2, 4.8, 1.2); ctx.fillRect(-12.2, 14.2, 4.8, 1.2);
        ctx.fillStyle = F ? "#ffffff" : "#0b1e32";
        ctx.fillRect(7.9, 21.8, 2.8, 2.6); ctx.fillRect(-10.7, 21.8, 2.8, 2.6);
        ctx.fillStyle = boost ? "#ffdf8e" : "#8ef2ff";
        ctx.beginPath(); ctx.ellipse(9.3, 23.2, 1.9, 0.85, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-9.3, 23.2, 1.9, 0.85, 0, 0, Math.PI * 2); ctx.fill();

        const wingG = ctx.createLinearGradient(-26, -10, 26, 20);
        wingG.addColorStop(0, F ? "#ffffff" : "#4a8eb8");
        wingG.addColorStop(0.45, F ? "#ffffff" : ship.wingColor);
        wingG.addColorStop(1, F ? "#ffffff" : "#102b45");
        ctx.fillStyle = wingG;
        ctx.strokeStyle = F ? "#ffffff" : "#7eeeff";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(9, -10);
        ctx.lineTo(13.5, -19);
        ctx.lineTo(19, -9);
        ctx.lineTo(27, 5);
        ctx.lineTo(23.5, 18);
        ctx.lineTo(14, 14);
        ctx.lineTo(9.5, 19.5);
        ctx.lineTo(4, 16);
        ctx.lineTo(-4, 16);
        ctx.lineTo(-9.5, 19.5);
        ctx.lineTo(-14, 14);
        ctx.lineTo(-23.5, 18);
        ctx.lineTo(-27, 5);
        ctx.lineTo(-19, -9);
        ctx.lineTo(-13.5, -19);
        ctx.lineTo(-9, -10);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(9, 30, 50, 0.58)";
        tracePoly(ctx, [[14, -6], [22, 5], [19.5, 13], [13.5, 7]]); ctx.fill();
        tracePoly(ctx, [[-14, -6], [-22, 5], [-19.5, 13], [-13.5, 7]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[14.2, -16.4], [18, -8.6], [24.6, 3.4], [23.4, 4.8], [16.8, -6.8], [13.2, -14.2]]); ctx.fill();
        tracePoly(ctx, [[-14.2, -16.4], [-18, -8.6], [-24.6, 3.4], [-23.4, 4.8], [-16.8, -6.8], [-13.2, -14.2]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0d2338";
        ctx.strokeStyle = F ? "#ffffff" : "#5bd8ef";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[17.4, -1], [21, -1], [20.5, 10.5], [16.6, 10.5]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-17.4, -1], [-21, -1], [-20.5, 10.5], [-16.6, 10.5]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : "#dffcff";
        ctx.fillRect(17.9, -8.2, 2.4, 8.2); ctx.fillRect(-20.3, -8.2, 2.4, 8.2);
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.beginPath(); ctx.arc(19.1, -8.4, 1.35, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-19.1, -8.4, 1.35, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0b2035";
        tracePoly(ctx, [[12.4, 8.6], [17.6, 8.2], [18.6, 13.4], [13.4, 14.2]]); ctx.fill();
        tracePoly(ctx, [[-12.4, 8.6], [-17.6, 8.2], [-18.6, 13.4], [-13.4, 14.2]]); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : "rgba(72, 226, 255, 0.8)";
        ctx.fillRect(13.2, 10.2, 3.8, 0.9); ctx.fillRect(-17, 10.2, 3.8, 0.9);

        const hullG = ctx.createLinearGradient(-9, 0, 9, 0);
        hullG.addColorStop(0, F ? "#ffffff" : "#274f70");
        hullG.addColorStop(0.3, F ? "#ffffff" : "#8ac2da");
        hullG.addColorStop(0.52, F ? "#ffffff" : ship.hullColor);
        hullG.addColorStop(0.78, F ? "#ffffff" : "#7ba8c4");
        hullG.addColorStop(1, F ? "#ffffff" : "#17344f");
        ctx.fillStyle = hullG;
        ctx.strokeStyle = F ? "#ffffff" : "#c9f9ff";
        ctx.lineWidth = 1.2;
        tracePoly(ctx, [[0, -20], [4.6, -12], [8, -3], [9, 8], [7, 16], [3, 21], [0, 18.5], [-3, 21], [-7, 16], [-9, 8], [-8, -3], [-4.6, -12]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[3, -12], [5.6, -24.5], [8.4, -22.5], [7.4, -9], [4.6, -7]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-3, -12], [-5.6, -24.5], [-8.4, -22.5], [-7.4, -9], [-4.6, -7]]);
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(15, 44, 70, 0.82)";
        tracePoly(ctx, [[0, -16], [3.3, -6], [4.4, 8], [0, 16], [-4.4, 8], [-3.3, -6]]); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[-4.4, 2], [0, -1.4], [4.4, 2], [4.4, 3.8], [0, 0.4], [-4.4, 3.8]]); ctx.fill();
        tracePoly(ctx, [[-3.8, 6], [0, 2.8], [3.8, 6], [3.8, 7.6], [0, 4.4], [-3.8, 7.6]]); ctx.fill();

        ctx.strokeStyle = F ? "#ffffff" : "rgba(180, 243, 255, 0.35)";
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(0, -17); ctx.lineTo(0, 13);
        ctx.moveTo(-6, -2); ctx.lineTo(-3.4, -2);
        ctx.moveTo(6, -2); ctx.lineTo(3.4, -2);
        ctx.stroke();

        const canG = ctx.createLinearGradient(0, -15, 0, -3);
        canG.addColorStop(0, F ? "#ffffff" : "#edffff");
        canG.addColorStop(0.42, F ? "#ffffff" : "#57e0f2");
        canG.addColorStop(1, F ? "#ffffff" : "#0a3f55");
        ctx.fillStyle = canG;
        ctx.strokeStyle = F ? "#ffffff" : "#d5fdff";
        ctx.lineWidth = 0.85;
        tracePoly(ctx, [[0, -15.5], [2.8, -10.4], [2.5, -5.2], [0, -3.4], [-2.5, -5.2], [-2.8, -10.4]]);
        ctx.fill(); ctx.stroke();
        if (!F) {
          ctx.fillStyle = "rgba(255,255,255,0.7)";
          tracePoly(ctx, [[-0.8, -13.2], [0.5, -10.8], [-0.4, -8.2], [-1.6, -10.2]]); ctx.fill();
        }

        ctx.strokeStyle = F ? "#ffffff" : "#78e8ff";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -27.5); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.beginPath(); ctx.arc(0, -28, 1.25, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#143652";
        ctx.strokeStyle = F ? "#ffffff" : "#69d9ee";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[4.8, 15], [12.5, 21], [11.8, 17.2], [6.8, 12.6]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-4.8, 15], [-12.5, 21], [-11.8, 17.2], [-6.8, 12.6]]); ctx.fill(); ctx.stroke();

        if (!F) {
          drawBeacon(ctx, -24.8, 14.2, 1.15, "#ff5c77", time, 4.2);
          drawBeacon(ctx, 24.8, 14.2, 1.15, "#59ff9e", time, 4.2);
          drawBeacon(ctx, 0, 1.2, 0.9, ship.accent, time, 2.6);
        }
      } else if (key === "phantom") {
        // Twin stealth engine pods
        ctx.fillStyle = F ? "#ffffff" : "#24123f";
        ctx.strokeStyle = F ? "#ffffff" : "#c48aff";
        ctx.lineWidth = 1.05;
        tracePoly(ctx, [[6.2, 7], [11.4, 9.4], [11.8, 17.8], [9.2, 20.6], [6.1, 17.4]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-6.2, 7], [-11.4, 9.4], [-11.8, 17.8], [-9.2, 20.6], [-6.1, 17.4]]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.fillRect(7.1, 11.6, 3.9, 1.15); ctx.fillRect(-11, 11.6, 3.9, 1.15);
        ctx.fillRect(7.4, 14.6, 3.3, 0.9); ctx.fillRect(-10.7, 14.6, 3.3, 0.9);
        ctx.fillStyle = boost ? "#ffdf8e" : "#ff9cf3";
        ctx.beginPath(); ctx.ellipse(8.7, 19.8, 1.75, 0.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-8.7, 19.8, 1.75, 0.8, 0, 0, Math.PI * 2); ctx.fill();

        // Razor swept wings
        const wingG = ctx.createLinearGradient(-28, -12, 28, 20);
        wingG.addColorStop(0, F ? "#ffffff" : "#6b4aa4");
        wingG.addColorStop(0.42, F ? "#ffffff" : ship.wingColor);
        wingG.addColorStop(1, F ? "#ffffff" : "#160b2a");
        ctx.fillStyle = wingG;
        ctx.strokeStyle = F ? "#ffffff" : "#e5bcff";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(8, -9);
        ctx.lineTo(16.5, -20);
        ctx.lineTo(20.4, -8);
        ctx.lineTo(27, 8.5);
        ctx.lineTo(21.2, 18.2);
        ctx.lineTo(13, 13.2);
        ctx.lineTo(8.8, 17.6);
        ctx.lineTo(4, 15.6);
        ctx.lineTo(-4, 15.6);
        ctx.lineTo(-8.8, 17.6);
        ctx.lineTo(-13, 13.2);
        ctx.lineTo(-21.2, 18.2);
        ctx.lineTo(-27, 8.5);
        ctx.lineTo(-20.4, -8);
        ctx.lineTo(-16.5, -20);
        ctx.lineTo(-8, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(12, 6, 28, 0.62)";
        tracePoly(ctx, [[14.4, -11], [21.8, 5], [20.4, 13.2], [15.6, 8.6], [12.8, -3]]);
        ctx.fill();
        tracePoly(ctx, [[-14.4, -11], [-21.8, 5], [-20.4, 13.2], [-15.6, 8.6], [-12.8, -3]]);
        ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[16.4, -16.2], [19.6, -7.4], [25.4, 7.4], [24.1, 8.6], [18, -6.2], [14.8, -14.4]]);
        ctx.fill();
        tracePoly(ctx, [[-16.4, -16.2], [-19.6, -7.4], [-25.4, 7.4], [-24.1, 8.6], [-18, -6.2], [-14.8, -14.4]]);
        ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#170d2c";
        ctx.strokeStyle = F ? "#ffffff" : "#d59bff";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[23.8, 4.4], [26.6, 8.4], [25.6, 12.6], [22.8, 9.2]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-23.8, 4.4], [-26.6, 8.4], [-25.6, 12.6], [-22.8, 9.2]]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.beginPath(); ctx.arc(23.6, 2.8, 1.25, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-23.6, 2.8, 1.25, 0, Math.PI * 2); ctx.fill();

        // Central stealth fuselage
        const hullG = ctx.createLinearGradient(-9, 0, 9, 0);
        hullG.addColorStop(0, F ? "#ffffff" : "#3a245f");
        hullG.addColorStop(0.3, F ? "#ffffff" : "#9b7bd0");
        hullG.addColorStop(0.52, F ? "#ffffff" : ship.hullColor);
        hullG.addColorStop(0.76, F ? "#ffffff" : "#8e6cc4");
        hullG.addColorStop(1, F ? "#ffffff" : "#24143f");
        ctx.fillStyle = hullG;
        ctx.strokeStyle = F ? "#ffffff" : "#f1dcff";
        ctx.lineWidth = 1.2;
        tracePoly(ctx, [[0, -30], [3.8, -21], [6.4, -9], [7.7, 3], [6.2, 12], [2.8, 17.2], [0, 15], [-2.8, 17.2], [-6.2, 12], [-7.7, 3], [-6.4, -9], [-3.8, -21]]);
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(18, 8, 38, 0.86)";
        tracePoly(ctx, [[0, -25], [3.1, -16], [4.4, 1], [3.5, 14], [0, 16.8], [-3.5, 14], [-4.4, 1], [-3.1, -16]]);
        ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(255, 156, 243, 0.55)";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, -24); ctx.lineTo(0, 14.5);
        ctx.moveTo(-4.8, 2.5); ctx.lineTo(-1.8, 2.5);
        ctx.moveTo(4.8, 2.5); ctx.lineTo(1.8, 2.5);
        ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[0, -27.6], [2.3, -20], [1.2, -18.8], [0, -22.6], [-1.2, -18.8], [-2.3, -20]]);
        ctx.fill();

        const canG = ctx.createLinearGradient(0, -18, 0, -3);
        canG.addColorStop(0, F ? "#ffffff" : "#fff0ff");
        canG.addColorStop(0.42, F ? "#ffffff" : "#ff8ce8");
        canG.addColorStop(1, F ? "#ffffff" : "#5d1c6e");
        ctx.fillStyle = canG;
        ctx.strokeStyle = F ? "#ffffff" : "#ffe4ff";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[0, -18.2], [2.7, -12.6], [2.4, -6.4], [0, -4], [-2.4, -6.4], [-2.7, -12.6]]);
        ctx.fill(); ctx.stroke();
        if (!F) {
          ctx.fillStyle = "rgba(255,255,255,0.72)";
          tracePoly(ctx, [[-0.8, -15.6], [0.5, -12.8], [-0.4, -9.8], [-1.6, -12.2]]); ctx.fill();
        }

        // Dorsal energy vanes
        ctx.strokeStyle = F ? "#ffffff" : "rgba(255, 110, 235, 0.55)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-5.2, -5.5); ctx.lineTo(-3.4, -7.2);
        ctx.moveTo(5.2, -5.5); ctx.lineTo(3.4, -7.2);
        ctx.moveTo(-5.4, 7.2); ctx.lineTo(-3.6, 8.8);
        ctx.moveTo(5.4, 7.2); ctx.lineTo(3.6, 8.8);
        ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "#1c0f34";
        ctx.strokeStyle = F ? "#ffffff" : "#a477e6";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[4.6, 15.2], [11.2, 19.8], [10.6, 15.8], [5.8, 12.4]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-4.6, 15.2], [-11.2, 19.8], [-10.6, 15.8], [-5.8, 12.4]]);
        ctx.fill(); ctx.stroke();

        if (!F) {
          drawBeacon(ctx, -23.6, 2.8, 1.05, ship.laserColor, time, 3.4);
          drawBeacon(ctx, 23.6, 2.8, 1.05, ship.laserColor, time, 3.4, 1.5);
          drawBeacon(ctx, 0, 8.6, 0.9, ship.accent, time, 2.3);
        }
      } else if (key === "corvus") {
        // Broad command-cruiser wings
        const wingG = ctx.createLinearGradient(-28, -16, 28, 20);
        wingG.addColorStop(0, F ? "#ffffff" : "#3d8a72");
        wingG.addColorStop(0.45, F ? "#ffffff" : ship.wingColor);
        wingG.addColorStop(1, F ? "#ffffff" : "#0b211c");
        ctx.fillStyle = wingG;
        ctx.strokeStyle = F ? "#ffffff" : "#8dffd6";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(8, -11);
        ctx.lineTo(15, -17);
        ctx.lineTo(24, -9);
        ctx.lineTo(28, 1);
        ctx.lineTo(25, 13);
        ctx.lineTo(16, 15);
        ctx.lineTo(10, 11);
        ctx.lineTo(7, 17);
        ctx.lineTo(-7, 17);
        ctx.lineTo(-10, 11);
        ctx.lineTo(-16, 15);
        ctx.lineTo(-25, 13);
        ctx.lineTo(-28, 1);
        ctx.lineTo(-24, -9);
        ctx.lineTo(-15, -17);
        ctx.lineTo(-8, -11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Wing armor panels
        ctx.fillStyle = F ? "#ffffff" : "rgba(7, 28, 23, 0.62)";
        tracePoly(ctx, [[15, -8], [23, -3], [22, 9], [16, 11], [12, 4]]); ctx.fill();
        tracePoly(ctx, [[-15, -8], [-23, -3], [-22, 9], [-16, 11], [-12, 4]]); ctx.fill();

        // Side drone-bay gondolas
        const podG = ctx.createLinearGradient(-25, 0, 25, 23);
        podG.addColorStop(0, F ? "#ffffff" : "#2f735f");
        podG.addColorStop(0.55, F ? "#ffffff" : ship.wingColor);
        podG.addColorStop(1, F ? "#ffffff" : "#081a16");
        ctx.fillStyle = podG;
        ctx.strokeStyle = F ? "#ffffff" : "#63ffc4";
        ctx.lineWidth = 1.15;
        tracePoly(ctx, [[14, -3], [21, -6], [25, 2], [23.5, 16], [18.5, 21], [13.5, 18], [12, 7]]);
        ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-14, -3], [-21, -6], [-25, 2], [-23.5, 16], [-18.5, 21], [-13.5, 18], [-12, 7]]);
        ctx.fill(); ctx.stroke();

        // Recessed drone racks
        ctx.fillStyle = F ? "#ffffff" : "#071511";
        ctx.strokeStyle = F ? "#ffffff" : "rgba(99, 255, 196, 0.55)";
        ctx.lineWidth = 0.8;
        ctx.fillRect(15.4, 2.2, 7.4, 11.6); ctx.strokeRect(15.4, 2.2, 7.4, 11.6);
        ctx.fillRect(-22.8, 2.2, 7.4, 11.6); ctx.strokeRect(-22.8, 2.2, 7.4, 11.6);
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(16.6, 4.0 + i * 3.2, 5.0, 1.25);
          ctx.fillRect(-21.6, 4.0 + i * 3.2, 5.0, 1.25);
        }

        // Gold command stripes on wings
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[10.5, -12.5], [13.2, -14.2], [20.5, -7.2], [19.2, -5.6], [12.2, -11.2]]); ctx.fill();
        tracePoly(ctx, [[-10.5, -12.5], [-13.2, -14.2], [-20.5, -7.2], [-19.2, -5.6], [-12.2, -11.2]]); ctx.fill();

        // Central command hull
        const hullG = ctx.createLinearGradient(-10, 0, 10, 0);
        hullG.addColorStop(0, F ? "#ffffff" : "#174237");
        hullG.addColorStop(0.28, F ? "#ffffff" : "#74c7ad");
        hullG.addColorStop(0.54, F ? "#ffffff" : ship.hullColor);
        hullG.addColorStop(0.8, F ? "#ffffff" : "#579b87");
        hullG.addColorStop(1, F ? "#ffffff" : "#0e2c25");
        ctx.fillStyle = hullG;
        ctx.strokeStyle = F ? "#ffffff" : "#d8fff2";
        ctx.lineWidth = 1.3;
        tracePoly(ctx, [[0, -28], [5, -21], [8, -10], [9, 4], [7, 16], [3, 22], [0, 19.5], [-3, 22], [-7, 16], [-9, 4], [-8, -10], [-5, -21]]);
        ctx.fill(); ctx.stroke();

        // Armored spine
        ctx.fillStyle = F ? "#ffffff" : "rgba(8, 30, 25, 0.84)";
        tracePoly(ctx, [[0, -23], [3.4, -14], [4.6, 4], [3.6, 17], [0, 20], [-3.6, 17], [-4.6, 4], [-3.4, -14]]);
        ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(141, 255, 214, 0.42)";
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, -22); ctx.lineTo(0, 18);
        ctx.moveTo(-5.4, -2); ctx.lineTo(-2.2, -2);
        ctx.moveTo(5.4, -2); ctx.lineTo(2.2, -2);
        ctx.moveTo(-5, 8); ctx.lineTo(-2, 8);
        ctx.moveTo(5, 8); ctx.lineTo(2, 8);
        ctx.stroke();

        // Command canopy
        const canG = ctx.createLinearGradient(0, -19, 0, -5);
        canG.addColorStop(0, F ? "#ffffff" : "#f0fff9");
        canG.addColorStop(0.45, F ? "#ffffff" : "#5dffc8");
        canG.addColorStop(1, F ? "#ffffff" : "#0c4a3c");
        ctx.fillStyle = canG;
        ctx.strokeStyle = F ? "#ffffff" : "#d6fff1";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[0, -19.2], [3, -13.4], [2.7, -7.2], [0, -4.6], [-2.7, -7.2], [-3, -13.4]]);
        ctx.fill(); ctx.stroke();
        if (!F) {
          ctx.fillStyle = "rgba(255,255,255,0.72)";
          tracePoly(ctx, [[-0.9, -16.4], [0.5, -13.4], [-0.4, -10.2], [-1.7, -12.8]]); ctx.fill();
        }

        // Gold spine crest + engine collars
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[0, -27], [2.4, -21], [1.2, -19.8], [0, -23.4], [-1.2, -19.8], [-2.4, -21]]); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : "#0a1d18";
        ctx.fillRect(-13.4, 20.6, 5.2, 3.4); ctx.strokeRect(-13.4, 20.6, 5.2, 3.4);
        ctx.fillRect(8.2, 20.6, 5.2, 3.4); ctx.strokeRect(8.2, 20.6, 5.2, 3.4);
        ctx.fillStyle = F ? "#ffffff" : "#b8ffe6";
        ctx.beginPath(); ctx.ellipse(-10.8, 23.8, 2.1, 0.85, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(10.8, 23.8, 2.1, 0.85, 0, 0, Math.PI * 2); ctx.fill();

        // ---- Corvus detail pass: panel breaks, sensors, drone racks, lights ----
        ctx.lineCap = "round";
        ctx.strokeStyle = F ? "#ffffff" : "rgba(150, 255, 222, 0.28)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(11, -9); ctx.lineTo(22.5, -3.2);
        ctx.moveTo(12.5, 1.5); ctx.lineTo(25, 3.5);
        ctx.moveTo(12, 8.5); ctx.lineTo(22.5, 10.5);
        ctx.moveTo(16.5, -14.5); ctx.lineTo(19.5, -8.5);
        ctx.moveTo(-11, -9); ctx.lineTo(-22.5, -3.2);
        ctx.moveTo(-12.5, 1.5); ctx.lineTo(-25, 3.5);
        ctx.moveTo(-12, 8.5); ctx.lineTo(-22.5, 10.5);
        ctx.moveTo(-16.5, -14.5); ctx.lineTo(-19.5, -8.5);
        ctx.stroke();

        // Wingtip sensor rails
        ctx.fillStyle = F ? "#ffffff" : "#0a211b";
        ctx.strokeStyle = F ? "#ffffff" : "rgba(99, 255, 196, 0.6)";
        ctx.lineWidth = 0.7;
        ctx.fillRect(25.4, -3.5, 2.4, 8.5); ctx.strokeRect(25.4, -3.5, 2.4, 8.5);
        ctx.fillRect(-27.8, -3.5, 2.4, 8.5); ctx.strokeRect(-27.8, -3.5, 2.4, 8.5);
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.beginPath(); ctx.arc(26.6, -1.4, 0.85, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-26.6, -1.4, 0.85, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(26.6, 2.6, 0.6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-26.6, 2.6, 0.6, 0, Math.PI * 2); ctx.fill();

        // Drone rack door rails and micro-drone silhouettes
        ctx.strokeStyle = F ? "#ffffff" : "rgba(180, 255, 232, 0.35)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(15.4, 8.0); ctx.lineTo(22.8, 8.0);
        ctx.moveTo(-22.8, 8.0); ctx.lineTo(-15.4, 8.0);
        ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : "#0e3a2f";
        for (const dx of [17.4, 19.1, 20.8]) {
          tracePoly(ctx, [[dx, 9.4], [dx + 0.9, 10.6], [dx, 11.8], [dx - 0.9, 10.6]]); ctx.fill();
          tracePoly(ctx, [[-dx, 9.4], [-dx + 0.9, 10.6], [-dx, 11.8], [-dx - 0.9, 10.6]]); ctx.fill();
        }
        // Gondola caution ticks
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(23.9, 4.2 + i * 3.4, 1.1, 1.7);
          ctx.fillRect(-25.0, 4.2 + i * 3.4, 1.1, 1.7);
        }

        // Hull side armor cheeks
        ctx.fillStyle = F ? "#ffffff" : "rgba(9, 34, 28, 0.72)";
        tracePoly(ctx, [[5.4, -12], [8.2, -8], [8.4, 6], [6.4, 13], [4.6, 10], [4.8, -6]]); ctx.fill();
        tracePoly(ctx, [[-5.4, -12], [-8.2, -8], [-8.4, 6], [-6.4, 13], [-4.6, 10], [-4.8, -6]]); ctx.fill();

        // Hull side panel segmentation
        ctx.strokeStyle = F ? "#ffffff" : "rgba(216, 255, 242, 0.30)";
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        for (const py of [-16, -10, -4, 3, 9, 15]) {
          const hw = py < -12 ? 4.6 : py < 0 ? 6.4 : py < 12 ? 6.8 : 5.2;
          ctx.moveTo(hw - 1.2, py); ctx.lineTo(hw + 1.6, py + 0.6);
          ctx.moveTo(-hw + 1.2, py); ctx.lineTo(-hw - 1.6, py + 0.6);
        }
        ctx.stroke();

        // Twin chin barrels
        ctx.strokeStyle = F ? "#ffffff" : "#0a1d18";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-1.3, 1.5); ctx.lineTo(-1.3, -7.5);
        ctx.moveTo(1.3, 1.5); ctx.lineTo(1.3, -7.5);
        ctx.stroke();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(99, 255, 196, 0.7)";
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(-1.3, -7.5); ctx.lineTo(-1.3, -9.2);
        ctx.moveTo(1.3, -7.5); ctx.lineTo(1.3, -9.2);
        ctx.stroke();

        // Rear communications mast
        ctx.strokeStyle = F ? "#ffffff" : "rgba(216, 255, 242, 0.55)";
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(0, 18.5); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.beginPath(); ctx.arc(0, 18.8, 0.9, 0, Math.PI * 2); ctx.fill();

        // Hull running lights
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        for (const [lx, ly] of [[-6.2, -15], [6.2, -15], [-7.1, 5], [7.1, 5], [-4.6, 16], [4.6, 16]]) {
          ctx.beginPath(); ctx.arc(lx, ly, 0.75, 0, Math.PI * 2); ctx.fill();
        }

        // Nozzle inner rings
        ctx.strokeStyle = F ? "#ffffff" : "rgba(184, 255, 230, 0.75)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(-10.8, 23.8, 1.15, 0.42, 0, 0, Math.PI * 2);
        ctx.ellipse(10.8, 23.8, 1.15, 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (!F) {
          drawBeacon(ctx, -24.2, 8.5, 1.1, "#ff5c77", time, 4.2);
          drawBeacon(ctx, 24.2, 8.5, 1.1, "#59ff9e", time, 4.2);
          drawBeacon(ctx, 0, 12.5, 0.95, ship.accent, time, 2.5);
        }
      } else if (key === "typhon") {
        // Swept delta fighter wings
        const wingG = ctx.createLinearGradient(-27, -14, 27, 20);
        wingG.addColorStop(0, F ? "#ffffff" : "#5b6578");
        wingG.addColorStop(0.42, F ? "#ffffff" : ship.wingColor);
        wingG.addColorStop(1, F ? "#ffffff" : "#151a26");
        ctx.fillStyle = wingG;
        ctx.strokeStyle = F ? "#ffffff" : "#e3ebfa";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(7, -11);
        ctx.lineTo(24, 7);
        ctx.lineTo(27, 14);
        ctx.lineTo(20, 17);
        ctx.lineTo(10, 13);
        ctx.lineTo(7, 20);
        ctx.lineTo(-7, 20);
        ctx.lineTo(-10, 13);
        ctx.lineTo(-20, 17);
        ctx.lineTo(-27, 14);
        ctx.lineTo(-24, 7);
        ctx.lineTo(-7, -11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Wing control surfaces
        ctx.fillStyle = F ? "#ffffff" : "rgba(10, 15, 26, 0.64)";
        tracePoly(ctx, [[13, 2], [23, 11], [21, 14.5], [12, 9]]); ctx.fill();
        tracePoly(ctx, [[-13, 2], [-23, 11], [-21, 14.5], [-12, 9]]); ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(210, 224, 248, 0.35)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(12, 9); ctx.lineTo(21, 14.5);
        ctx.moveTo(-12, 9); ctx.lineTo(-21, 14.5);
        ctx.stroke();

        // Rear stabilizers
        ctx.fillStyle = F ? "#ffffff" : "#2a3142";
        ctx.strokeStyle = F ? "#ffffff" : "#aebbd2";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[6, 15], [14, 18], [13, 22], [5, 19]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-6, 15], [-14, 18], [-13, 22], [-5, 19]]); ctx.fill(); ctx.stroke();

        // Wing missile pylons: four compact rockets
        for (const mx of [-18, -12, 12, 18]) {
          ctx.fillStyle = F ? "#ffffff" : "#0d121d";
          ctx.fillRect(mx - 1.7, 5.5, 3.4, 11.5);
          ctx.fillStyle = F ? "#ffffff" : "#c9d2e2";
          ctx.fillRect(mx - 1.15, 4.2, 2.3, 11.2);
          ctx.fillStyle = F ? "#ffffff" : ship.accent;
          tracePoly(ctx, [[mx - 1.15, 4.4], [mx, 1.4], [mx + 1.15, 4.4]]); ctx.fill();
          ctx.fillStyle = F ? "#ffffff" : "#8d9bb4";
          tracePoly(ctx, [[mx - 1.15, 13.4], [mx - 2.5, 16.2], [mx - 1.15, 15.4]]); ctx.fill();
          tracePoly(ctx, [[mx + 1.15, 13.4], [mx + 2.5, 16.2], [mx + 1.15, 15.4]]); ctx.fill();
          ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
          ctx.fillRect(mx - 1.15, 6.4, 2.3, 1.5);
        }

        // Twin rear engine nacelles
        const nacG = ctx.createLinearGradient(-10, 14, 10, 24);
        nacG.addColorStop(0, F ? "#ffffff" : "#4a5468");
        nacG.addColorStop(1, F ? "#ffffff" : "#141a27");
        ctx.fillStyle = nacG;
        ctx.strokeStyle = F ? "#ffffff" : "#c6d2e8";
        ctx.lineWidth = 1.05;
        tracePoly(ctx, [[3.8, 13], [8.4, 14.5], [8.8, 21.5], [6.4, 23.6], [3.6, 21.4]]); ctx.fill(); ctx.stroke();
        tracePoly(ctx, [[-3.8, 13], [-8.4, 14.5], [-8.8, 21.5], [-6.4, 23.6], [-3.6, 21.4]]); ctx.fill(); ctx.stroke();

        // Long fighter fuselage
        const hullG = ctx.createLinearGradient(-8, 0, 8, 0);
        hullG.addColorStop(0, F ? "#ffffff" : "#222938");
        hullG.addColorStop(0.26, F ? "#ffffff" : "#8b95a8");
        hullG.addColorStop(0.52, F ? "#ffffff" : ship.hullColor);
        hullG.addColorStop(0.78, F ? "#ffffff" : "#6d788d");
        hullG.addColorStop(1, F ? "#ffffff" : "#171d2b");
        ctx.fillStyle = hullG;
        ctx.strokeStyle = F ? "#ffffff" : "#f0f5ff";
        ctx.lineWidth = 1.35;
        tracePoly(ctx, [[0, -31], [3.4, -24], [5.2, -12], [5.8, 2], [5, 14], [2.4, 22], [0, 24.5], [-2.4, 22], [-5, 14], [-5.8, 2], [-5.2, -12], [-3.4, -24]]);
        ctx.fill(); ctx.stroke();

        // Dark center spine
        ctx.fillStyle = F ? "#ffffff" : "rgba(13, 18, 30, 0.86)";
        tracePoly(ctx, [[0, -26], [2.5, -18], [3.4, -2], [3, 13], [0, 20], [-3, 13], [-3.4, -2], [-2.5, -18]]);
        ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(222, 233, 255, 0.4)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -25); ctx.lineTo(0, 19);
        ctx.moveTo(-4.4, -4); ctx.lineTo(-1.6, -4);
        ctx.moveTo(4.4, -4); ctx.lineTo(1.6, -4);
        ctx.moveTo(-4, 8); ctx.lineTo(-1.4, 8);
        ctx.moveTo(4, 8); ctx.lineTo(1.4, 8);
        ctx.stroke();

        // Acid-yellow chine stripes
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[-4.9, -10], [-3.5, -10], [-3.2, 12], [-4.6, 13]]); ctx.fill();
        tracePoly(ctx, [[4.9, -10], [3.5, -10], [3.2, 12], [4.6, 13]]); ctx.fill();

        // Angular fighter canopy
        const canG = ctx.createLinearGradient(0, -25, 0, -9);
        canG.addColorStop(0, F ? "#ffffff" : "#fffbdc");
        canG.addColorStop(0.45, F ? "#ffffff" : "#ffe15c");
        canG.addColorStop(1, F ? "#ffffff" : "#5c4310");
        ctx.fillStyle = canG;
        ctx.strokeStyle = F ? "#ffffff" : "#fff3b0";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[0, -25.2], [2.7, -19.4], [2.5, -12.2], [0, -9.4], [-2.5, -12.2], [-2.7, -19.4]]);
        ctx.fill(); ctx.stroke();
        if (!F) {
          ctx.fillStyle = "rgba(255,255,255,0.75)";
          tracePoly(ctx, [[-0.8, -22.4], [0.5, -19.2], [-0.4, -15.8], [-1.6, -18.8]]); ctx.fill();
        }

        // Exhaust nozzles
        ctx.fillStyle = F ? "#ffffff" : "#0b101a";
        ctx.strokeStyle = F ? "#ffffff" : "#8d9bb4";
        ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.ellipse(-6.2, 22.8, 2.5, 1.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(6.2, 22.8, 2.5, 1.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : "#fff0a8";
        ctx.beginPath(); ctx.ellipse(-6.2, 23.1, 1.35, 0.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(6.2, 23.1, 1.35, 0.6, 0, 0, Math.PI * 2); ctx.fill();

        // ---- Typhon detail pass: panel grid, intakes, rails, rivets, optics ----
        ctx.lineCap = "round";

        // Wing panel grid
        ctx.strokeStyle = F ? "#ffffff" : "rgba(214, 228, 250, 0.26)";
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(-6, -10); ctx.lineTo(-22, 6);
        ctx.moveTo(6, -10); ctx.lineTo(22, 6);
        ctx.moveTo(-9, -2); ctx.lineTo(-25.5, 12.5);
        ctx.moveTo(9, -2); ctx.lineTo(25.5, 12.5);
        ctx.moveTo(-11, 6); ctx.lineTo(-20, 15.5);
        ctx.moveTo(11, 6); ctx.lineTo(20, 15.5);
        ctx.moveTo(-15, -12); ctx.lineTo(-17.5, -4);
        ctx.moveTo(15, -12); ctx.lineTo(17.5, -4);
        ctx.stroke();

        // Wingtip launch rails + nav lenses
        ctx.fillStyle = F ? "#ffffff" : "#101623";
        ctx.strokeStyle = F ? "#ffffff" : "rgba(198, 210, 232, 0.6)";
        ctx.lineWidth = 0.7;
        ctx.fillRect(-27.4, 0.5, 2.2, 12.5); ctx.strokeRect(-27.4, 0.5, 2.2, 12.5);
        ctx.fillRect(25.2, 0.5, 2.2, 12.5); ctx.strokeRect(25.2, 0.5, 2.2, 12.5);
        ctx.fillStyle = F ? "#ffffff" : "#ff5c77";
        ctx.beginPath(); ctx.arc(-26.3, 2.2, 0.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : "#59ff9e";
        ctx.beginPath(); ctx.arc(26.3, 2.2, 0.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.beginPath(); ctx.arc(-26.3, 11.4, 0.6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(26.3, 11.4, 0.6, 0, Math.PI * 2); ctx.fill();

        // Missile rack rails and warhead bands
        ctx.strokeStyle = F ? "#ffffff" : "rgba(226, 236, 255, 0.4)";
        ctx.lineWidth = 0.55;
        for (const mx of [-18, -12, 12, 18]) {
          ctx.beginPath();
          ctx.moveTo(mx - 2.1, 9.6); ctx.lineTo(mx + 2.1, 9.6);
          ctx.moveTo(mx - 2.1, 13.2); ctx.lineTo(mx + 2.1, 13.2);
          ctx.stroke();
        }

        // Side air intakes with grilles
        ctx.fillStyle = F ? "#ffffff" : "#0a0f1a";
        tracePoly(ctx, [[5.7, 1.5], [9.6, 3.6], [9.3, 11.5], [6.3, 13.2], [5.2, 7.5]]); ctx.fill();
        tracePoly(ctx, [[-5.7, 1.5], [-9.6, 3.6], [-9.3, 11.5], [-6.3, 13.2], [-5.2, 7.5]]); ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(184, 255, 61, 0.55)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (const iy of [5.2, 7.4, 9.6]) {
          ctx.moveTo(6.1, iy); ctx.lineTo(9.0, iy + 0.5);
          ctx.moveTo(-6.1, iy); ctx.lineTo(-9.0, iy + 0.5);
        }
        ctx.stroke();

        // Fuselage panel segmentation
        ctx.strokeStyle = F ? "#ffffff" : "rgba(232, 240, 255, 0.28)";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (const py of [-20, -14, -8, -2, 4, 10, 16]) {
          const hw = py < -16 ? 3.4 : py < -6 ? 4.6 : py < 12 ? 5.4 : 4.2;
          ctx.moveTo(-hw, py); ctx.lineTo(hw, py + 0.4);
        }
        ctx.stroke();

        // Hull rivets
        ctx.fillStyle = F ? "#ffffff" : "rgba(220, 232, 250, 0.5)";
        for (const ry of [-22, -16, -10, -4, 2, 8, 14]) {
          const rw = ry < -16 ? 2.6 : ry < 10 ? 4.1 : 3.2;
          ctx.beginPath(); ctx.arc(-rw, ry, 0.55, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(rw, ry, 0.55, 0, Math.PI * 2); ctx.fill();
        }

        // Nose cannon + targeting tip
        ctx.fillStyle = F ? "#ffffff" : "#141a27";
        ctx.fillRect(-0.9, -35.5, 1.8, 5.2);
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.beginPath(); ctx.arc(0, -35.8, 0.85, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : "rgba(255, 216, 77, 0.85)";
        ctx.beginPath(); ctx.arc(0, -29.6, 0.7, 0, Math.PI * 2); ctx.fill();

        // Canopy frame
        ctx.strokeStyle = F ? "#ffffff" : "rgba(74, 54, 12, 0.8)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(0, -24.6); ctx.lineTo(0, -10.2);
        ctx.moveTo(-2.3, -17.2); ctx.lineTo(2.3, -17.2);
        ctx.stroke();

        // Dorsal avionics hump behind canopy
        ctx.fillStyle = F ? "#ffffff" : "#202737";
        ctx.strokeStyle = F ? "#ffffff" : "rgba(198, 210, 232, 0.55)";
        ctx.lineWidth = 0.7;
        tracePoly(ctx, [[-2.6, -8.6], [2.6, -8.6], [3.1, -4.2], [-3.1, -4.2]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.fillRect(-1.4, -7.2, 2.8, 1.0);

        // Chaff / flare dispenser strips
        ctx.fillStyle = F ? "#ffffff" : "#0c111c";
        ctx.fillRect(-5.9, 14.2, 1.5, 4.6);
        ctx.fillRect(4.4, 14.2, 1.5, 4.6);
        ctx.fillStyle = F ? "#ffffff" : "rgba(255, 180, 84, 0.8)";
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(-5.6, 14.8 + i * 1.3, 0.9, 0.55);
          ctx.fillRect(4.7, 14.8 + i * 1.3, 0.9, 0.55);
        }

        // Nozzle outer rings
        ctx.strokeStyle = F ? "#ffffff" : "rgba(255, 216, 77, 0.55)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(-6.2, 22.8, 3.1, 1.85, 0, 0, Math.PI * 2);
        ctx.ellipse(6.2, 22.8, 3.1, 1.85, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Tail hazard chevrons
        ctx.strokeStyle = F ? "#ffffff" : ship.accent;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-12.5, 18.2); ctx.lineTo(-10.5, 20.6); ctx.lineTo(-8.5, 18.4);
        ctx.moveTo(8.5, 18.4); ctx.lineTo(10.5, 20.6); ctx.lineTo(12.5, 18.2);
        ctx.stroke();

        if (!F) {
          drawBeacon(ctx, -25.4, 13.2, 1.15, "#ff5c77", time, 4.2);
          drawBeacon(ctx, 25.4, 13.2, 1.15, "#59ff9e", time, 4.2);
          drawBeacon(ctx, 0, 15.5, 0.9, ship.accent, time, 2.5, 1.2);
        }
      } else {
        const wingG = ctx.createLinearGradient(-32, 0, 32, 22);
        wingG.addColorStop(0, F ? "#ffffff" : "#526f8f");
        wingG.addColorStop(0.32, F ? "#ffffff" : "#829eb8");
        wingG.addColorStop(0.62, F ? "#ffffff" : ship.wingColor);
        wingG.addColorStop(1, F ? "#ffffff" : "#14253a");
        ctx.fillStyle = wingG;
        ctx.strokeStyle = F ? "#ffffff" : "#a8d5f2";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(10, -17);
        ctx.lineTo(18, -23);
        ctx.lineTo(25, -13);
        ctx.lineTo(32, -2);
        ctx.lineTo(31, 13);
        ctx.lineTo(26, 20);
        ctx.lineTo(17, 18);
        ctx.lineTo(14, 24);
        ctx.lineTo(5, 21);
        ctx.lineTo(-5, 21);
        ctx.lineTo(-14, 24);
        ctx.lineTo(-17, 18);
        ctx.lineTo(-26, 20);
        ctx.lineTo(-31, 13);
        ctx.lineTo(-32, -2);
        ctx.lineTo(-25, -13);
        ctx.lineTo(-18, -23);
        ctx.lineTo(-10, -17);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(10, 26, 44, 0.62)";
        tracePoly(ctx, [[21, -8], [29, -2], [28.5, 11], [22, 15], [18, 8]]); ctx.fill();
        tracePoly(ctx, [[-21, -8], [-29, -2], [-28.5, 11], [-22, 15], [-18, 8]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[22, -4], [27, -1], [26.6, 2.2], [21.6, -0.8]]); ctx.fill();
        tracePoly(ctx, [[22, 3], [27, 6], [26.6, 9.2], [21.6, 6.2]]); ctx.fill();
        tracePoly(ctx, [[-22, -4], [-27, -1], [-26.6, 2.2], [-21.6, -0.8]]); ctx.fill();
        tracePoly(ctx, [[-22, 3], [-27, 6], [-26.6, 9.2], [-21.6, 6.2]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#12263b";
        ctx.strokeStyle = F ? "#ffffff" : "#7fb8dc";
        ctx.lineWidth = 1.1;
        ctx.fillRect(22, -12, 2.6, 10); ctx.fillRect(-24.6, -12, 2.6, 10);
        ctx.fillRect(26.2, -8, 2.4, 9); ctx.fillRect(-28.6, -8, 2.4, 9);
        ctx.beginPath(); ctx.arc(23.3, 0.5, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(-23.3, 0.5, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.beginPath(); ctx.arc(23.3, 0.5, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-23.3, 0.5, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : ship.laserColor;
        ctx.beginPath(); ctx.arc(23.3, -12.5, 1.4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-23.3, -12.5, 1.4, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0b1c30";
        tracePoly(ctx, [[17, 5], [20.5, 5], [20.5, 17], [16.3, 17]]); ctx.fill();
        tracePoly(ctx, [[-17, 5], [-20.5, 5], [-20.5, 17], [-16.3, 17]]); ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(16.9, 7.2 + i * 3.1, 3.2, 1.1);
          ctx.fillRect(-20.1, 7.2 + i * 3.1, 3.2, 1.1);
        }

        const hullG = ctx.createLinearGradient(-15, 0, 15, 0);
        hullG.addColorStop(0, F ? "#ffffff" : "#2b4159");
        hullG.addColorStop(0.26, F ? "#ffffff" : "#7d9cb7");
        hullG.addColorStop(0.52, F ? "#ffffff" : ship.hullColor);
        hullG.addColorStop(0.76, F ? "#ffffff" : "#7490aa");
        hullG.addColorStop(1, F ? "#ffffff" : "#172a40");
        ctx.fillStyle = hullG;
        ctx.strokeStyle = F ? "#ffffff" : "#d5e8f8";
        ctx.lineWidth = 1.35;
        tracePoly(ctx, [[0, -30], [6.4, -24], [11.5, -14], [14, -3], [14, 11], [10.6, 21], [5.4, 26], [0, 22.8], [-5.4, 26], [-10.6, 21], [-14, 11], [-14, -3], [-11.5, -14], [-6.4, -24]]);
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(18, 42, 66, 0.88)";
        tracePoly(ctx, [[0, -25], [5, -16], [6.5, 6], [5.4, 20], [0, 23], [-5.4, 20], [-6.5, 6], [-5, -16]]);
        ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(190, 230, 250, 0.5)";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[0, -25], [5, -16], [6.5, 6], [5.4, 20], [0, 23], [-5.4, 20], [-6.5, 6], [-5, -16]]);
        ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : "rgba(92, 122, 150, 0.55)";
        tracePoly(ctx, [[0, -29], [4.2, -22], [5.8, -11], [0, -7], [-5.8, -11], [-4.2, -22]]); ctx.fill();
        ctx.strokeStyle = F ? "#ffffff" : "rgba(230, 247, 255, 0.55)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-5.8, -11); ctx.lineTo(0, -7); ctx.lineTo(5.8, -11);
        ctx.moveTo(-6.5, 6); ctx.lineTo(0, 9); ctx.lineTo(6.5, 6);
        ctx.moveTo(-5.4, 20); ctx.lineTo(0, 23); ctx.lineTo(5.4, 20);
        ctx.stroke();

        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        tracePoly(ctx, [[-9.5, -8], [-7.4, -8], [-7, 16], [-9, 16]]); ctx.fill();
        tracePoly(ctx, [[9.5, -8], [7.4, -8], [7, 16], [9, 16]]); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#0b1e32";
        ctx.fillRect(-5, -2.4, 10, 4.6);
        ctx.fillStyle = F ? "#ffffff" : "#9feaff";
        for (let i = 0; i < 4; i++) ctx.fillRect(-4.1 + i * 2.15, -1.3, 1.35, 1.4);
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.fillRect(-1.2, 2.8, 2.4, 1.6);

        const canG = ctx.createLinearGradient(0, -21, 0, -11);
        canG.addColorStop(0, F ? "#ffffff" : "#f2fdff");
        canG.addColorStop(0.45, F ? "#ffffff" : "#7fdcf7");
        canG.addColorStop(1, F ? "#ffffff" : "#123e5a");
        ctx.fillStyle = canG;
        ctx.strokeStyle = F ? "#ffffff" : "#dcfbff";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[0, -20.5], [3, -16.2], [2.6, -12.2], [0, -11], [-2.6, -12.2], [-3, -16.2]]);
        ctx.fill(); ctx.stroke();
        if (!F) {
          ctx.fillStyle = "rgba(255,255,255,0.7)";
          tracePoly(ctx, [[-0.9, -18.3], [0.4, -16], [-0.4, -13.8], [-1.6, -15.8]]); ctx.fill();
        }

        ctx.strokeStyle = F ? "#ffffff" : "#8fb6d2";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, -31); ctx.stroke();
        ctx.fillStyle = F ? "#ffffff" : ship.accent;
        ctx.beginPath(); ctx.arc(0, -31.5, 1.5, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = F ? "#ffffff" : "#12263b";
        ctx.strokeStyle = F ? "#ffffff" : "#7d94ab";
        ctx.lineWidth = 1;
        ctx.fillRect(-17, 18.5, 34, 5.2); ctx.strokeRect(-17, 18.5, 34, 5.2);
        ctx.fillStyle = F ? "#ffffff" : "#0a1828";
        for (const nx of [-13, 0, 13]) ctx.fillRect(nx - 3, 22.5, 6, 2.6);
        ctx.fillStyle = boost ? "#ffdf8e" : "#a9e7ff";
        for (const nx of [-13, 0, 13]) {
          ctx.beginPath(); ctx.ellipse(nx, 24.2, 2.4, 0.85, 0, 0, Math.PI * 2); ctx.fill();
        }

        if (!F) {
          drawBeacon(ctx, -30, 12.5, 1.35, "#ff5c77", time, 4.2);
          drawBeacon(ctx, 30, 12.5, 1.35, "#59ff9e", time, 4.2);
          drawBeacon(ctx, 0, 14.5, 1.1, ship.accent, time, 2.4, 1.2);
          drawBeacon(ctx, -23.3, 0.5, 0.9, ship.laserColor, time, 3.0);
          drawBeacon(ctx, 23.3, 0.5, 0.9, ship.laserColor, time, 3.0, 1.5);
        }
      }

      ctx.restore();
    }

    drawNpcSprite(ctx, e, time) {
      const t = e.type;
      const flash = e.hitFlash > 0;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle + Math.PI / 2);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      if (t.id === "skimmer") this.drawSkimmerModel(ctx, t, e, time, flash);
      else if (t.id === "corsair") this.drawCorsairModel(ctx, t, e, time, flash);
      else if (t.id === "viperion") this.drawViperionModel(ctx, t, e, time, flash);
      else if (t.id === "sentinel") this.drawSentinelModel(ctx, t, e, time, flash);
      else if (t.id === "overlord") this.drawOverlordModel(ctx, t, e, time, flash);
      else if (t.id === "lancer") this.drawLancerModel(ctx, t, e, time, flash);
      else if (t.id === "pyre") this.drawPyreModel(ctx, t, e, time, flash);
      else if (t.id === "wraith") this.drawWraithModel(ctx, t, e, time, flash);
      else if (t.id === "aegis") this.drawAegisModel(ctx, t, e, time, flash);
      else if (t.id === "warden") this.drawWardenModel(ctx, t, e, time, flash);
      else if (t.id === "sovereign") this.drawSovereignModel(ctx, t, e, time, flash);
      else if (t.id === "reaper") this.drawReaperModel(ctx, t, e, time, flash);
      else this.drawArchonModel(ctx, t, e, time, flash);
      ctx.restore();
    }

    drawEnemyFlame(ctx, x, y, w, len, color, phase, time, flash) {
      if (flash) return;
      const flicker = 0.8 + Math.sin(time * 36 + phase) * 0.16 + Math.sin(time * 61 + phase * 2.3) * 0.06;
      const L = len * flicker;
      ctx.save();
      ctx.fillStyle = withAlpha(color, 0.18);
      ctx.beginPath();
      ctx.ellipse(x, y + L * 0.25, w * 2.2, L * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.quadraticCurveTo(x - w * 0.55, y + L * 0.55, x, y + L);
      ctx.quadraticCurveTo(x + w * 0.55, y + L * 0.55, x + w, y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x - w * 0.42, y);
      ctx.quadraticCurveTo(x - w * 0.2, y + L * 0.35, x, y + L * 0.58);
      ctx.quadraticCurveTo(x + w * 0.2, y + L * 0.35, x + w * 0.42, y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    drawSkimmerModel(ctx, t, e, time, flash) {
      const ph = e.id * 1.7;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -4.6, 10.5, 2.3, 8, t.color, ph, time, flash);
      this.drawEnemyFlame(ctx, 4.6, 10.5, 2.3, 8, t.color, ph + 1.2, time, flash);

      const flap = 0.07 + Math.sin(time * 11 + ph) * 0.06;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 3.4, 2.2);
        ctx.rotate(side * (flap + 0.1));
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(0, -6, 14, 12);
        wg.addColorStop(0, flash ? "#ffffff" : "#2a6f50");
        wg.addColorStop(0.55, flash ? "#ffffff" : "#143f2e");
        wg.addColorStop(1, flash ? "#ffffff" : "#071814");
        ctx.fillStyle = wg;
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.lineTo(13.5, -4.5);
        ctx.lineTo(15.2, 6.5);
        ctx.lineTo(9.5, 11);
        ctx.lineTo(4, 8.5);
        ctx.lineTo(0.5, 5);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.7);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(1.5, 1.6); ctx.lineTo(12, -2.2);
        ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : withAlpha(t.color, 0.85);
        tracePoly(ctx, [[13.2, 3.2], [17.2, 5.8], [13.4, 7.6]]);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = flash ? "#ffffff" : "#0e2b20";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1;
      tracePoly(ctx, [[-2.8, 7.5], [0, 15.5], [2.8, 7.5]]);
      ctx.fill(); ctx.stroke();

      const bg = ctx.createLinearGradient(-6, -16, 6, 13);
      bg.addColorStop(0, flash ? "#ffffff" : "#5bca8e");
      bg.addColorStop(0.35, flash ? "#ffffff" : "#2a7a55");
      bg.addColorStop(1, flash ? "#ffffff" : "#0d2c1f");
      ctx.fillStyle = bg;
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.35;
      tracePoly(ctx, [[0, -18], [4.4, -9], [6.4, -1], [5, 7], [2.8, 12], [0, 10.6], [-2.8, 12], [-5, 7], [-6.4, -1], [-4.4, -9]]);
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = flash ? "#ffffff" : "rgba(6, 20, 14, 0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-4.6, -5.2); ctx.lineTo(0, -3.4); ctx.lineTo(4.6, -5.2);
      ctx.moveTo(-5.2, 2.2); ctx.lineTo(0, 3.8); ctx.lineTo(5.2, 2.2);
      ctx.stroke();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-3.6, -11); ctx.quadraticCurveTo(-7.6, -13.5, -6.4, -17);
      ctx.moveTo(3.6, -11); ctx.quadraticCurveTo(7.6, -13.5, 6.4, -17);
      ctx.stroke();

      if (!flash) {
        drawGlowDot(ctx, 0, -7.4, 6.2, t.color, 0.75 + Math.sin(time * 5 + ph) * 0.12);
        ctx.fillStyle = "#eafff4";
        ctx.beginPath(); ctx.ellipse(0, -7.4, 2.6, 1.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(-2.9, -11.8, 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(2.9, -11.8, 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawCorsairModel(ctx, t, e, time, flash) {
      const ph = e.id * 2.1;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -6.4, 14.5, 2.9, 10, t.color, ph, time, flash);
      this.drawEnemyFlame(ctx, 6.4, 14.5, 2.9, 10, t.color, ph + 1.4, time, flash);

      ctx.fillStyle = flash ? "#ffffff" : "#2e1018";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.1;
      tracePoly(ctx, [[3.2, 10], [10.5, 21], [9, 15], [5.2, 8]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-3.2, 10], [-10.5, 21], [-9, 15], [-5.2, 8]]); ctx.fill(); ctx.stroke();

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(2, -8, 22, 16);
        wg.addColorStop(0, flash ? "#ffffff" : "#7d2a40");
        wg.addColorStop(0.48, flash ? "#ffffff" : "#471a29");
        wg.addColorStop(1, flash ? "#ffffff" : "#1a0a11");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ff8aa0";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(4, -4);
        ctx.lineTo(14.5, -9.5);
        ctx.lineTo(22.5, 1);
        ctx.lineTo(20.5, 15.5);
        ctx.lineTo(13, 12.5);
        ctx.lineTo(10, 17);
        ctx.lineTo(4, 13);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "rgba(12, 5, 10, 0.55)";
        tracePoly(ctx, [[11.5, 1], [18.6, 3.4], [17.8, 11.8], [12, 10]]); ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : t.color;
        tracePoly(ctx, [[14.8, -8.8], [20.6, -0.4], [19.4, 0.6], [13.8, -6.6]]); ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : "#1a0a11";
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1;
        tracePoly(ctx, [[18.2, -8.5], [21.6, -8.5], [21.6, 4.2], [17.8, 4.2]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "#ffd0a8";
        ctx.fillRect(19.1, -14, 1.8, 6);
        ctx.fillStyle = flash ? "#ffffff" : "#ff9c6b";
        ctx.beginPath(); ctx.arc(20, -14.2, 1.45, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = flash ? "#ffffff" : "#3c1422";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.15;
      tracePoly(ctx, [[3.2, -11], [8.4, -21.5], [6.6, -11.5], [3.4, -7]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-3.2, -11], [-8.4, -21.5], [-6.6, -11.5], [-3.4, -7]]); ctx.fill(); ctx.stroke();
      if (!flash) {
        ctx.fillStyle = withAlpha(t.color, 0.85);
        ctx.beginPath(); ctx.arc(8, -20.5, 1.25, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-8, -20.5, 1.25, 0, Math.PI * 2); ctx.fill();
      }

      const bg = ctx.createLinearGradient(-8, -20, 8, 16);
      bg.addColorStop(0, flash ? "#ffffff" : "#b14460");
      bg.addColorStop(0.36, flash ? "#ffffff" : "#5e2236");
      bg.addColorStop(1, flash ? "#ffffff" : "#1a0a12");
      ctx.fillStyle = bg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ff9ab0";
      ctx.lineWidth = 1.3;
      tracePoly(ctx, [[0, -20.5], [4.6, -12.5], [7.8, -2.5], [6.8, 9.5], [3, 17], [0, 14.8], [-3, 17], [-6.8, 9.5], [-7.8, -2.5], [-4.6, -12.5]]);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = flash ? "#ffffff" : "rgba(14, 4, 10, 0.75)";
      tracePoly(ctx, [[0, -16], [2.9, -7], [3.4, 9], [0, 14.5], [-3.4, 9], [-2.9, -7]]); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 150, 170, 0.38)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -15); ctx.lineTo(0, 13);
      ctx.moveTo(-6.8, 9.5); ctx.lineTo(-3.6, 11);
      ctx.moveTo(6.8, 9.5); ctx.lineTo(3.6, 11);
      ctx.stroke();

      if (!flash) {
        const cg = ctx.createLinearGradient(0, -12, 0, -3);
        cg.addColorStop(0, "#ffe3ea");
        cg.addColorStop(0.45, "#ff6a88");
        cg.addColorStop(1, "#5b1126");
        ctx.fillStyle = cg;
        ctx.strokeStyle = "#ffd4de";
        ctx.lineWidth = 0.8;
        tracePoly(ctx, [[0, -11.4], [3, -7], [2.5, -3.4], [0, -2], [-2.5, -3.4], [-3, -7]]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        tracePoly(ctx, [[-0.8, -9.6], [0.5, -7.6], [-0.4, -5.6], [-1.6, -7.2]]); ctx.fill();
        ctx.fillStyle = "#0b0509";
        ctx.fillRect(-4.6, 13.6, 2.2, 2.4); ctx.fillRect(2.4, 13.6, 2.2, 2.4);
        drawBeacon(ctx, -20, 13.2, 1.05, "#ff9f6b", time, 4.6, ph);
        drawBeacon(ctx, 20, 13.2, 1.05, "#ff9f6b", time, 4.6, ph + 0.6);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-4.6, 13.6, 2.2, 2.4); ctx.fillRect(2.4, 13.6, 2.2, 2.4);
      }
    }

    drawViperionModel(ctx, t, e, time, flash) {
      const ph = e.id * 1.9;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -5.2, 15, 2.8, 13, t.color, ph, time, flash);
      this.drawEnemyFlame(ctx, 5.2, 15, 2.8, 13, t.color, ph + 1.3, time, flash);

      ctx.fillStyle = flash ? "#ffffff" : "#0b3330";
      ctx.strokeStyle = flash ? "#ffffff" : "#7bfff0";
      ctx.lineWidth = 1.15;
      tracePoly(ctx, [[2.6, 10], [9.5, 22], [6.4, 21.5], [2.4, 14]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-2.6, 10], [-9.5, 22], [-6.4, 21.5], [-2.4, 14]]); ctx.fill(); ctx.stroke();

      if (!flash) {
        const pulse = 0.35 + 0.3 * Math.max(0, Math.sin(time * 12 + ph));
        ctx.save();
        ctx.strokeStyle = withAlpha(t.color, pulse);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16, -10);
        ctx.quadraticCurveTo(-8, -3 + Math.sin(time * 9 + ph) * 2, 0, -8);
        ctx.quadraticCurveTo(8, -3 - Math.sin(time * 9 + ph) * 2, 16, -10);
        ctx.stroke();
        ctx.restore();
      }

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(3, -18, 20, 12);
        wg.addColorStop(0, flash ? "#ffffff" : "#1d9088");
        wg.addColorStop(0.42, flash ? "#ffffff" : "#0f514d");
        wg.addColorStop(1, flash ? "#ffffff" : "#062220");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#8afff2";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(3, -3);
        ctx.lineTo(11.5, -19);
        ctx.lineTo(21.5, -16.5);
        ctx.lineTo(18.5, 1.5);
        ctx.lineTo(11.5, 12);
        ctx.lineTo(4.5, 9);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "rgba(4, 22, 21, 0.58)";
        tracePoly(ctx, [[9, -4], [15, -13.8], [17.4, -2.6], [12.6, 7]]); ctx.fill();
        if (!flash) {
          const glow = 0.55 + 0.3 * Math.sin(time * 8 + ph + side);
          ctx.strokeStyle = withAlpha("#b6fff7", glow);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(11.5, -18.6); ctx.lineTo(21.2, -16.2);
          ctx.stroke();
        }
        ctx.fillStyle = flash ? "#ffffff" : "#12706b";
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1;
        tracePoly(ctx, [[10.8, -14], [16.5, -24], [13.4, -15.5], [10.6, -11]]); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      const bg = ctx.createLinearGradient(-6, -24, 6, 15);
      bg.addColorStop(0, flash ? "#ffffff" : "#86fff1");
      bg.addColorStop(0.3, flash ? "#ffffff" : "#1c8b82");
      bg.addColorStop(1, flash ? "#ffffff" : "#06302d");
      ctx.fillStyle = bg;
      ctx.strokeStyle = flash ? "#ffffff" : "#a5fff5";
      ctx.lineWidth = 1.3;
      tracePoly(ctx, [[0, -25], [4.4, -14], [6.3, -3], [5.2, 8], [2.3, 15], [0, 13], [-2.3, 15], [-5.2, 8], [-6.3, -3], [-4.4, -14]]);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = flash ? "#ffffff" : "rgba(4, 36, 34, 0.78)";
      tracePoly(ctx, [[0, -21], [2.6, -10], [3, 6], [0, 12.5], [-3, 6], [-2.6, -10]]); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.5);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(0, 11);
      ctx.moveTo(-4.4, -8); ctx.lineTo(-2.4, -5);
      ctx.moveTo(4.4, -8); ctx.lineTo(2.4, -5);
      ctx.stroke();

      if (!flash) {
        drawGlowDot(ctx, 0, -12.4, 5.8, t.color, 0.66 + Math.sin(time * 6 + ph) * 0.12);
        ctx.fillStyle = "#f0fffd";
        tracePoly(ctx, [[0, -15], [2.4, -11.6], [1.9, -9.4], [0, -8.6], [-1.9, -9.4], [-2.4, -11.6]]); ctx.fill();
        ctx.fillStyle = t.color;
        ctx.beginPath(); ctx.ellipse(-3.3, -14, 0.9, 1.6, -0.22, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(3.3, -14, 0.9, 1.6, 0.22, 0, Math.PI * 2); ctx.fill();
        drawBeacon(ctx, -17.5, -15.4, 1, "#b6fff7", time, 5.0, ph);
        drawBeacon(ctx, 17.5, -15.4, 1, "#b6fff7", time, 5.0, ph + 0.8);
      }
    }

    drawSentinelModel(ctx, t, e, time, flash) {
      const ph = e.id * 2.4;
      const edge = flash ? "#ffffff" : t.color;
      if (!flash) {
        ctx.save();
        ctx.fillStyle = withAlpha(t.color, 0.16 + 0.08 * Math.sin(time * 4 + ph));
        ctx.beginPath(); ctx.ellipse(0, 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.rotate(time * 0.55 + ph * 0.3);
      const sg = ctx.createLinearGradient(-25, -25, 25, 25);
      sg.addColorStop(0, flash ? "#ffffff" : "#5c4a9e");
      sg.addColorStop(0.5, flash ? "#ffffff" : "#2b1f58");
      sg.addColorStop(1, flash ? "#ffffff" : "#120c28");
      for (let i = 0; i < 6; i++) {
        const a0 = (i * Math.PI) / 3 - 0.4;
        const a1 = a0 + 0.8;
        const rO = 25.2;
        const rI = 19.2;
        ctx.beginPath();
        ctx.arc(0, 0, rO, a0, a1);
        ctx.arc(0, 0, rI, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = sg;
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.4;
        ctx.fill(); ctx.stroke();
        if (!flash) {
          ctx.strokeStyle = "rgba(224, 212, 255, 0.42)";
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(0, 0, rO - 1.7, a0 + 0.1, a1 - 0.1);
          ctx.stroke();
        }
      }
      ctx.restore();

      const hexPts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        hexPts.push([Math.cos(a) * 18.2, Math.sin(a) * 18.2]);
      }
      const hg = ctx.createLinearGradient(-16, -18, 16, 18);
      hg.addColorStop(0, flash ? "#ffffff" : "#7b65c8");
      hg.addColorStop(0.36, flash ? "#ffffff" : "#3a2a72");
      hg.addColorStop(1, flash ? "#ffffff" : "#120c28");
      ctx.fillStyle = hg;
      ctx.strokeStyle = flash ? "#ffffff" : "#c7b4ff";
      ctx.lineWidth = 1.5;
      tracePoly(ctx, hexPts); ctx.fill(); ctx.stroke();

      const innerPts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        innerPts.push([Math.cos(a) * 12.4, Math.sin(a) * 12.4]);
      }
      ctx.fillStyle = flash ? "#ffffff" : "rgba(16, 10, 40, 0.7)";
      tracePoly(ctx, innerPts); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(210, 192, 255, 0.38)";
      ctx.lineWidth = 0.9;
      tracePoly(ctx, innerPts);
      ctx.stroke();

      if (!flash) {
        ctx.strokeStyle = "rgba(198, 178, 255, 0.32)";
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 11, Math.sin(a) * 11);
          ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
          ctx.stroke();
        }
      }

      ctx.save();
      ctx.rotate(-time * 1.6 + ph);
      ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.85);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 2; i++) {
        const a = i * Math.PI + 0.3;
        ctx.beginPath(); ctx.arc(0, 0, 15.2, a, a + 1.8); ctx.stroke();
      }
      ctx.restore();

      if (!flash) {
        const pulse = 0.85 + 0.15 * Math.sin(time * 3.4 + ph);
        drawGlowDot(ctx, 0, 0, 13 * pulse, t.color, 0.9);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, 3.1 + 0.5 * Math.sin(time * 4 + ph), 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 3; i++) {
          const a = time * 1.5 + ph + (i * Math.PI * 2) / 3;
          const nx = Math.cos(a) * 15.8;
          const ny = Math.sin(a) * 15.8;
          ctx.fillStyle = withAlpha(t.color, 0.65);
          ctx.beginPath(); ctx.arc(nx, ny, 2.4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#f4efff";
          ctx.beginPath(); ctx.arc(nx, ny, 1.15, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawOverlordModel(ctx, t, e, time, flash) {
      const ph = e.id * 1.8;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -19.5, 25, 3.6, 13, "#ff8b3d", ph, time, flash);
      this.drawEnemyFlame(ctx, -8.5, 28, 3.8, 15, "#ffb04d", ph + 1.1, time, flash);
      this.drawEnemyFlame(ctx, 8.5, 28, 3.8, 15, "#ffb04d", ph + 1.9, time, flash);
      this.drawEnemyFlame(ctx, 19.5, 25, 3.6, 13, "#ff8b3d", ph + 2.6, time, flash);

      ctx.fillStyle = flash ? "#ffffff" : "#34201a";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.15;
      tracePoly(ctx, [[6, 20], [14, 32], [17, 29], [10, 18]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-6, 20], [-14, 32], [-17, 29], [-10, 18]]); ctx.fill(); ctx.stroke();

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(8, -18, 34, 22);
        wg.addColorStop(0, flash ? "#ffffff" : "#a05a32");
        wg.addColorStop(0.4, flash ? "#ffffff" : "#5a3320");
        wg.addColorStop(1, flash ? "#ffffff" : "#1b100c");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffb066";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(9, -12);
        ctx.lineTo(21, -19);
        ctx.lineTo(32.5, -6);
        ctx.lineTo(31.5, 10);
        ctx.lineTo(25, 18.5);
        ctx.lineTo(18, 16);
        ctx.lineTo(14, 22);
        ctx.lineTo(8, 14);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = flash ? "#ffffff" : "rgba(14, 8, 6, 0.6)";
        tracePoly(ctx, [[17, -10], [27, -5], [26.6, 9], [19, 12]]); ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : t.color;
        tracePoly(ctx, [[21.5, -1.5], [26.4, 1.5], [26, 4.4], [21, 1.4]]); ctx.fill();
        tracePoly(ctx, [[21.5, 4], [26.4, 7], [26, 9.9], [21, 6.9]]); ctx.fill();

        ctx.fillStyle = flash ? "#ffffff" : "#1c0f0a";
        ctx.strokeStyle = flash ? "#ffffff" : "#d98a4a";
        ctx.lineWidth = 1;
        tracePoly(ctx, [[22.2, -18.5], [26, -18.5], [26.4, -2.8], [21.8, -2.8]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "#ffd29b";
        ctx.fillRect(23.1, -27, 2, 9);
        ctx.fillStyle = flash ? "#ffffff" : "#ff9b45";
        ctx.beginPath(); ctx.arc(24.1, -27.5, 1.65, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = flash ? "#ffffff" : "#1c0f0a";
        ctx.beginPath(); ctx.arc(24.1, -5.5, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      const hg = ctx.createLinearGradient(-20, -32, 20, 30);
      hg.addColorStop(0, flash ? "#ffffff" : "#c27a4c");
      hg.addColorStop(0.32, flash ? "#ffffff" : "#7a4a2d");
      hg.addColorStop(0.66, flash ? "#ffffff" : "#3c2318");
      hg.addColorStop(1, flash ? "#ffffff" : "#170d09");
      ctx.fillStyle = hg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffc081";
      ctx.lineWidth = 1.5;
      tracePoly(ctx, [[0, -34], [9, -25], [16, -18], [20, -4], [19, 10], [15, 22], [8, 29], [0, 26.5], [-8, 29], [-15, 22], [-19, 10], [-20, -4], [-16, -18], [-9, -25]]);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = flash ? "#ffffff" : "rgba(16, 9, 6, 0.65)";
      tracePoly(ctx, [[0, -31], [6.6, -23], [9, -12], [0, -17], [-9, -12], [-6.6, -23]]); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 192, 129, 0.65)";
      ctx.lineWidth = 1;
      tracePoly(ctx, [[0, -31], [6.6, -23], [9, -12], [0, -17], [-9, -12], [-6.6, -23]]); ctx.stroke();

      const bg = ctx.createLinearGradient(-10, -8, 10, 10);
      bg.addColorStop(0, flash ? "#ffffff" : "#8a5636");
      bg.addColorStop(0.5, flash ? "#ffffff" : "#45291c");
      bg.addColorStop(1, flash ? "#ffffff" : "#1a0e09");
      ctx.fillStyle = bg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffbf84";
      ctx.lineWidth = 1.15;
      tracePoly(ctx, [[-8.5, -8], [8.5, -8], [11, 1.5], [7, 8], [-7, 8], [-11, 1.5]]);
      ctx.fill(); ctx.stroke();

      if (!flash) {
        ctx.fillStyle = "#ffd9a0";
        ctx.fillRect(-5.4, -3.6, 2.8, 1.8);
        ctx.fillRect(-1.4, -3.6, 2.8, 1.8);
        ctx.fillRect(2.6, -3.6, 2.8, 1.8);
        ctx.fillStyle = "rgba(255, 190, 120, 0.4)";
        ctx.fillRect(-6.4, 1.2, 12.8, 1.2);
      }

      ctx.save();
      ctx.rotate(time * 0.8 + ph);
      ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.85);
      ctx.lineWidth = 1.7;
      ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(0, 7.5, 10.2, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (!flash) {
        const pulse = 0.9 + 0.1 * Math.sin(time * 4.2 + ph);
        drawGlowDot(ctx, 0, 7.5, 12.5 * pulse, t.color, 0.95);
        ctx.fillStyle = "#fff7e0";
        ctx.beginPath(); ctx.arc(0, 7.5, 3.4 + 0.45 * Math.sin(time * 5 + ph), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = withAlpha(t.color, 0.55);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-12.5, -9); ctx.lineTo(-15.5, 6); ctx.lineTo(-11, 21);
        ctx.moveTo(12.5, -9); ctx.lineTo(15.5, 6); ctx.lineTo(11, 21);
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = withAlpha("#ffb45c", 0.55 + 0.25 * Math.sin(time * 4 + i));
          ctx.fillRect(-5.4 + i * 3.6, 18.8, 2.4, 1.8);
        }
        drawBeacon(ctx, 0, -22.5, 1.15, "#ffd08a", time, 3.2, ph);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 7.5, 6, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawArchonModel(ctx, t, e, time, flash) {
      const ph = e.id * 2.2;

      if (!flash) {
        const aura = 0.1 + 0.05 * Math.sin(time * 2.4 + ph);
        ctx.save();
        const ag = ctx.createRadialGradient(0, 0, 20, 0, 0, 52);
        ag.addColorStop(0, withAlpha(t.color, aura * 1.6));
        ag.addColorStop(0.6, withAlpha(t.color, aura));
        ag.addColorStop(1, withAlpha(t.color, 0));
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = withAlpha("#ffcb47", 0.16 + 0.08 * Math.sin(time * 3 + ph));
        ctx.lineWidth = 1.4;
        ctx.setLineDash([12, 9]);
        ctx.lineDashOffset = -time * 16;
        ctx.beginPath(); ctx.arc(0, 0, 45, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const flameColors = ["#ff6b5e", "#ff8f4d", "#ff8f4d", "#ff6b5e"];
      this.drawEnemyFlame(ctx, -23, 29, 4.4, 15, flameColors[0], ph, time, flash);
      this.drawEnemyFlame(ctx, -10, 34, 4.8, 18, flameColors[1], ph + 1.2, time, flash);
      this.drawEnemyFlame(ctx, 10, 34, 4.8, 18, flameColors[2], ph + 1.9, time, flash);
      this.drawEnemyFlame(ctx, 23, 29, 4.4, 15, flameColors[3], ph + 2.7, time, flash);

      ctx.fillStyle = flash ? "#ffffff" : "#240d19";
      ctx.strokeStyle = flash ? "#ffffff" : "#ffcb47";
      ctx.lineWidth = 1.2;
      tracePoly(ctx, [[5, 24], [13, 38], [17, 35], [10, 21]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[-5, 24], [-13, 38], [-17, 35], [-10, 21]]); ctx.fill(); ctx.stroke();

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(6, -8, 42, 28);
        wg.addColorStop(0, flash ? "#ffffff" : "#5e2038");
        wg.addColorStop(0.42, flash ? "#ffffff" : "#35111f");
        wg.addColorStop(1, flash ? "#ffffff" : "#13060c");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffcb47";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(6, -2);
        ctx.lineTo(24, -10);
        ctx.lineTo(40, -4);
        ctx.lineTo(42, 10);
        ctx.lineTo(34, 22);
        ctx.lineTo(26, 20);
        ctx.lineTo(19, 30);
        ctx.lineTo(8, 22);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.fillStyle = flash ? "#ffffff" : "rgba(10, 4, 8, 0.62)";
        tracePoly(ctx, [[18, -3], [36, 1], [35, 12], [24, 15], [16, 8]]); ctx.fill();
        if (!flash) {
          const pulse = 0.45 + 0.3 * Math.sin(time * 4.6 + ph + side);
          ctx.strokeStyle = withAlpha(t.color, pulse);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(18, 1); ctx.lineTo(25, 5.5); ctx.lineTo(23, 10); ctx.lineTo(31, 14);
          ctx.stroke();
          ctx.strokeStyle = "rgba(255, 203, 71, 0.7)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(25, -8.2); ctx.lineTo(39, -3);
          ctx.moveTo(34, 21); ctx.lineTo(30, 14);
          ctx.stroke();
        }

        ctx.fillStyle = flash ? "#ffffff" : "#1b0a12";
        ctx.strokeStyle = flash ? "#ffffff" : "#ff8a78";
        ctx.lineWidth = 1.05;
        tracePoly(ctx, [[24, -13], [29.6, -13], [30, 4.6], [23.6, 4.6]]); ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "#ffb199";
        ctx.fillRect(25.2, -21.5, 2.1, 9);
        ctx.fillRect(27.4, -18.5, 1.9, 6);
        ctx.fillStyle = flash ? "#ffffff" : "#ff5266";
        ctx.beginPath(); ctx.arc(26.3, -22, 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const hg = ctx.createLinearGradient(6, -42, 34, -16);
        hg.addColorStop(0, flash ? "#ffffff" : "#7c2940");
        hg.addColorStop(0.5, flash ? "#ffffff" : "#3e1322");
        hg.addColorStop(1, flash ? "#ffffff" : "#180810");
        ctx.fillStyle = hg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffcb47";
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(4, -25);
        ctx.lineTo(19, -27.5);
        ctx.lineTo(34, -40);
        ctx.lineTo(30.5, -23);
        ctx.lineTo(18.5, -16.5);
        ctx.lineTo(8, -17);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "rgba(10, 4, 8, 0.55)";
        tracePoly(ctx, [[12, -24.4], [28, -34.5], [25.5, -24.2], [15, -19.2]]); ctx.fill();
        if (!flash) {
          drawGlowDot(ctx, 32.6, -38.6, 4.6, t.color, 0.85);
          ctx.fillStyle = "#ffd7a3";
          ctx.beginPath(); ctx.arc(32.6, -38.6, 1.35, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      const hg2 = ctx.createLinearGradient(-18, -44, 18, 36);
      hg2.addColorStop(0, flash ? "#ffffff" : "#b13f58");
      hg2.addColorStop(0.28, flash ? "#ffffff" : "#6d2138");
      hg2.addColorStop(0.62, flash ? "#ffffff" : "#35101e");
      hg2.addColorStop(1, flash ? "#ffffff" : "#14060c");
      ctx.fillStyle = hg2;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffd27a";
      ctx.lineWidth = 1.6;
      tracePoly(ctx, [[0, -45], [7, -35], [13, -25], [17, -11], [16, 6], [12, 20], [8, 30], [0, 36], [-8, 30], [-12, 20], [-16, 6], [-17, -11], [-13, -25], [-7, -35]]);
      ctx.fill(); ctx.stroke();

      const inner = [[0, -38], [5.5, -28], [9.5, -14], [9, 5], [6, 17], [0, 25], [-6, 17], [-9, 5], [-9.5, -14], [-5.5, -28]];
      ctx.fillStyle = flash ? "#ffffff" : "rgba(12, 5, 9, 0.65)";
      tracePoly(ctx, inner); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 203, 71, 0.72)";
      ctx.lineWidth = 1.1;
      tracePoly(ctx, inner); ctx.stroke();

      if (!flash) {
        const pulse = 0.46 + 0.28 * Math.sin(time * 4 + ph);
        ctx.strokeStyle = withAlpha("#ff6b7f", pulse);
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-8, -18); ctx.lineTo(-3.8, -15.5);
        ctx.moveTo(8, -18); ctx.lineTo(3.8, -15.5);
        ctx.moveTo(-8.8, 3); ctx.lineTo(-4, 6.5);
        ctx.moveTo(8.8, 3); ctx.lineTo(4, 6.5);
        ctx.moveTo(-5.6, 18); ctx.lineTo(0, 22); ctx.lineTo(5.6, 18);
        ctx.stroke();
      }

      ctx.fillStyle = flash ? "#ffffff" : "#ffcb47";
      tracePoly(ctx, [[0, -43.6], [2.6, -35.6], [0, -32.4], [-2.6, -35.6]]); ctx.fill();
      ctx.fillStyle = flash ? "#ffffff" : "#2a0d17";
      tracePoly(ctx, [[0, -39], [1.6, -35], [0, -33.2], [-1.6, -35]]); ctx.fill();

      if (!flash) {
        drawGlowDot(ctx, -3.7, -27.4, 4.4, t.color, 0.74);
        drawGlowDot(ctx, 3.7, -27.4, 4.4, t.color, 0.74);
        ctx.fillStyle = "#fff0e8";
        ctx.beginPath(); ctx.ellipse(-3.7, -27.4, 1.5, 2.1, -0.28, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(3.7, -27.4, 1.5, 2.1, 0.28, 0, Math.PI * 2); ctx.fill();
      }

      ctx.save();
      ctx.rotate(time * 0.85 + ph);
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 203, 71, 0.78)";
      ctx.lineWidth = 1.7;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.save();
      ctx.rotate(-time * 1.15 + ph);
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(255, 120, 140, 0.62)";
      ctx.lineWidth = 1.35;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        ctx.beginPath(); ctx.arc(0, 0, 17.8, a, a + 1.45); ctx.stroke();
      }
      ctx.restore();

      if (!flash) {
        const pulse = 0.9 + 0.1 * Math.sin(time * 5 + ph);
        drawGlowDot(ctx, 0, -1, 15.5 * pulse, t.color, 0.95);
        ctx.fillStyle = "#ff5266";
        ctx.beginPath(); ctx.arc(0, -1, 6.2 + 0.8 * Math.sin(time * 5.4 + ph), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff2e6";
        ctx.beginPath(); ctx.arc(0, -1, 2.8, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 4; i++) {
          const a = time * 1.75 + ph + (i * Math.PI) / 2;
          const ox = Math.cos(a) * 20;
          const oy = Math.sin(a) * 20;
          const col = i % 2 === 0 ? "#ffcb47" : t.color;
          ctx.fillStyle = withAlpha(col, 0.35);
          ctx.beginPath(); ctx.arc(ox, oy, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(ox, oy, 1.65, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff5e0";
          ctx.beginPath(); ctx.arc(ox, oy, 0.7, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = withAlpha("#ff9b45", 0.55 + 0.25 * Math.sin(time * 4.2 + ph));
        ctx.fillRect(-4.8, 27.4, 3, 2);
        ctx.fillRect(1.8, 27.4, 3, 2);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, -1, 7, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawLancerModel(ctx, t, e, time, flash) {
      const ph = e.id * 2.3;
      const edge = flash ? "#ffffff" : t.color;
      this.drawEnemyFlame(ctx, -8.2, 21.5, 3.1, 13, "#ffb347", ph, time, flash);
      this.drawEnemyFlame(ctx, 8.2, 21.5, 3.1, 13, "#ffb347", ph + 1.4, time, flash);

      // Rear stabilizer fins
      ctx.fillStyle = flash ? "#ffffff" : "#33260f";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.1;
      tracePoly(ctx, [[-15, 10], [-25, 24], [-19, 26], [-9, 16]]); ctx.fill(); ctx.stroke();
      tracePoly(ctx, [[15, 10], [25, 24], [19, 26], [9, 16]]); ctx.fill(); ctx.stroke();

      // Twin outrigger hulls with capacitor cells and forward rail prongs
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const wg = ctx.createLinearGradient(4, -22, 24, 22);
        wg.addColorStop(0, flash ? "#ffffff" : "#d6a64c");
        wg.addColorStop(0.35, flash ? "#ffffff" : "#7a5a24");
        wg.addColorStop(0.72, flash ? "#ffffff" : "#3a2a12");
        wg.addColorStop(1, flash ? "#ffffff" : "#171006");
        ctx.fillStyle = wg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffdf96";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(5.2, -18);
        ctx.lineTo(12.5, -15.5);
        ctx.lineTo(21, -5);
        ctx.lineTo(23, 9);
        ctx.lineTo(20.5, 20);
        ctx.lineTo(13.5, 21);
        ctx.lineTo(9, 14);
        ctx.lineTo(6.6, 3);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Armor panels and seams
        ctx.fillStyle = flash ? "#ffffff" : "rgba(14, 10, 4, 0.56)";
        tracePoly(ctx, [[11.5, -11], [18.2, -3.4], [19.6, 7], [13, 9], [10.4, 1]]); ctx.fill();
        ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.5);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(8.4, -8); ctx.lineTo(16.6, -2);
        ctx.moveTo(8.8, 0); ctx.lineTo(18.8, 4);
        ctx.stroke();

        // Capacitor coils along the hull
        for (let c = 0; c < 3; c++) {
          const cy = -9 + c * 6.2;
          const lit = flash ? 1 : 0.45 + 0.55 * Math.max(0, Math.sin(time * 4.4 + ph - c * 0.7));
          ctx.fillStyle = flash ? "#ffffff" : withAlpha("#ffe6a3", 0.22 + lit * 0.55);
          ctx.fillRect(11.2 - c * 0.35, cy, 5.8, 2.3);
          if (!flash) {
            ctx.fillStyle = withAlpha(t.color, 0.32 + lit * 0.5);
            ctx.beginPath();
            ctx.arc(12.1 - c * 0.35, cy + 1.15, 1.05, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Forward rail prong
        ctx.fillStyle = flash ? "#ffffff" : "#241b0c";
        ctx.strokeStyle = flash ? "#ffffff" : "#ffd98c";
        ctx.lineWidth = 1.1;
        tracePoly(ctx, [[8.2, -17], [11.8, -16], [10.8, -29], [8.4, -32], [7.2, -29]]); ctx.fill(); ctx.stroke();
        if (!flash) {
          ctx.strokeStyle = withAlpha(t.color, 0.55 + 0.3 * Math.sin(time * 5 + ph + side));
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(9.6, -30); ctx.lineTo(8.9, -19);
          ctx.stroke();
        }
        drawBeacon(ctx, 20.6, 16.5, 1.05, "#ffd98c", time, 4.2, ph + side * 0.9);
        ctx.restore();
      }

      // Central railgun capacitor housing
      const cg = ctx.createLinearGradient(-9, -8, 9, 16);
      cg.addColorStop(0, flash ? "#ffffff" : "#9a7230");
      cg.addColorStop(0.45, flash ? "#ffffff" : "#4d3717");
      cg.addColorStop(1, flash ? "#ffffff" : "#1a1207");
      ctx.fillStyle = cg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffe3a1";
      ctx.lineWidth = 1.3;
      tracePoly(ctx, [[0, -11], [7.4, -5], [8.6, 5], [5.6, 12], [0, 9.6], [-5.6, 12], [-8.6, 5], [-7.4, -5]]);
      ctx.fill(); ctx.stroke();

      // Twin magnetic rails
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const rg = ctx.createLinearGradient(2.2, -36, 5.4, -10);
        rg.addColorStop(0, flash ? "#ffffff" : "#ffe6ae");
        rg.addColorStop(0.45, flash ? "#ffffff" : "#a47b34");
        rg.addColorStop(1, flash ? "#ffffff" : "#3b2a10");
        ctx.fillStyle = rg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffe8b5";
        ctx.lineWidth = 1.05;
        tracePoly(ctx, [[2.4, -9], [2.4, -34.5], [4.9, -36.5], [5.8, -34], [5.8, -9]]);
        ctx.fill(); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const ry = -32 + k * 5.8;
          ctx.fillStyle = flash ? "#ffffff" : "#1e1608";
          ctx.fillRect(1.9, ry, 4.5, 1.9);
          ctx.fillStyle = flash ? "#ffffff" : withAlpha(t.color, 0.45 + 0.4 * Math.max(0, Math.sin(time * 6 + ph + k)));
          ctx.fillRect(4.5, ry + 0.35, 1.5, 1.2);
        }
        ctx.restore();
      }

      // Glowing charge channel between the rails
      if (!flash) {
        const charge = 0.55 + 0.45 * Math.max(0, Math.sin(time * 3.6 + ph));
        const beamG = ctx.createLinearGradient(0, -35, 0, -11);
        beamG.addColorStop(0, withAlpha("#fff4d2", 0.1 + charge * 0.35));
        beamG.addColorStop(0.55, withAlpha(t.color, 0.32 + charge * 0.55));
        beamG.addColorStop(1, "rgba(255, 209, 102, 0)");
        ctx.fillStyle = beamG;
        ctx.fillRect(-1.8, -35, 3.6, 24);
        drawGlowDot(ctx, 0, -23, 4.2 + charge * 1.8, t.color, 0.95);
        ctx.fillStyle = "#fff8e6";
        ctx.beginPath(); ctx.ellipse(0, -23, 1.25, 3.4 + charge, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Fuselage spine and cockpit
      const bg = ctx.createLinearGradient(-7, -16, 7, 16);
      bg.addColorStop(0, flash ? "#ffffff" : "#e2b65c");
      bg.addColorStop(0.38, flash ? "#ffffff" : "#74541f");
      bg.addColorStop(1, flash ? "#ffffff" : "#231809");
      ctx.fillStyle = bg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffe4a8";
      ctx.lineWidth = 1.25;
      tracePoly(ctx, [[0, -16], [5.2, -10], [6.6, -1], [5.6, 8], [2.8, 15], [0, 13.4], [-2.8, 15], [-5.6, 8], [-6.6, -1], [-5.2, -10]]);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = flash ? "#ffffff" : "rgba(20, 12, 4, 0.8)";
      tracePoly(ctx, [[0, -13], [2.6, -8.6], [2, -4.4], [-2, -4.4], [-2.6, -8.6]]); ctx.fill();
      if (!flash) {
        ctx.fillStyle = withAlpha("#fff1c7", 0.8);
        ctx.fillRect(-1.4, -8.4, 2.8, 1.5);
      }

      // Engine and bridge core
      if (!flash) {
        const pulse = 0.85 + 0.15 * Math.sin(time * 4 + ph);
        drawGlowDot(ctx, 0, 6.5, 9.5 * pulse, t.color, 0.9);
        ctx.fillStyle = "#fff7dd";
        ctx.beginPath(); ctx.arc(0, 6.5, 2.5 + 0.4 * Math.sin(time * 5 + ph), 0, Math.PI * 2); ctx.fill();
        drawBeacon(ctx, 0, -1.2, 1.15, "#ffd98c", time, 4.6, ph);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 6.5, 5, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawPyreModel(ctx, t, e, time, flash) {
      const ph = (e.id || 1) * 2.4;
      const heat = flash ? 1 : 0.55 + 0.45 * Math.max(0, Math.sin(time * 4.6 + ph));

      // Twin main thrusters and a central furnace exhaust
      this.drawEnemyFlame(ctx, -9.5, 21.5, 3.6, 15, "#ff8a3d", ph, time, flash);
      this.drawEnemyFlame(ctx, 9.5, 21.5, 3.6, 15, "#ff8a3d", ph + 1.3, time, flash);
      this.drawEnemyFlame(ctx, 0, 25.5, 4.4, 19, "#ffd166", ph + 0.6, time, flash);

      // Swept solar collector vanes
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        const vg = ctx.createLinearGradient(7, -15, 31, 22);
        vg.addColorStop(0, flash ? "#ffffff" : "#b8441f");
        vg.addColorStop(0.42, flash ? "#ffffff" : "#5c1f0d");
        vg.addColorStop(1, flash ? "#ffffff" : "#1a0804");
        ctx.fillStyle = vg;
        ctx.strokeStyle = flash ? "#ffffff" : "#ffb066";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(8.5, -15);
        ctx.lineTo(20.5, -10.5);
        ctx.lineTo(31.5, -1);
        ctx.lineTo(29.5, 11);
        ctx.lineTo(22, 22);
        ctx.lineTo(12.5, 20.5);
        ctx.lineTo(8.5, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Solar collector cells
        ctx.strokeStyle = flash ? "#ffffff" : withAlpha("#ffd28a", 0.55);
        ctx.lineWidth = 1.0;
        for (let k = 0; k < 3; k++) {
          const y = -9 + k * 8;
          ctx.beginPath();
          ctx.moveTo(12.5, y);
          ctx.lineTo(27.5 - k * 1.2, y + 1.6);
          ctx.stroke();
        }
        // Glowing heat slits
        if (!flash) {
          ctx.fillStyle = withAlpha("#ff9a3d", 0.35 + 0.45 * heat);
          tracePoly(ctx, [[15, -6.5], [24, -3], [23.2, 5], [15.5, 4]]);
          ctx.fill();
        }
        drawBeacon(ctx, 28.5, 4.5, 1.1, "#ffcf66", time, 4.4, ph + side);
        ctx.restore();
      }

      // Central crucible hull
      const hg = ctx.createLinearGradient(-11, -24, 11, 24);
      hg.addColorStop(0, flash ? "#ffffff" : "#ff9a45");
      hg.addColorStop(0.35, flash ? "#ffffff" : "#8a3215");
      hg.addColorStop(0.75, flash ? "#ffffff" : "#3a1309");
      hg.addColorStop(1, flash ? "#ffffff" : "#160604");
      ctx.fillStyle = hg;
      ctx.strokeStyle = flash ? "#ffffff" : "#ffd08a";
      ctx.lineWidth = 1.35;
      tracePoly(ctx, [
        [0, -27],
        [7.4, -16],
        [10.5, -2],
        [8.5, 15],
        [4.6, 24],
        [0, 21.5],
        [-4.6, 24],
        [-8.5, 15],
        [-10.5, -2],
        [-7.4, -16]
      ]);
      ctx.fill();
      ctx.stroke();

      // Armor seams
      ctx.strokeStyle = flash ? "#ffffff" : "rgba(20, 8, 4, 0.62)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-6, -10);
      ctx.lineTo(0, -6.5);
      ctx.lineTo(6, -10);
      ctx.moveTo(-7.5, 5);
      ctx.lineTo(0, 8);
      ctx.lineTo(7.5, 5);
      ctx.stroke();

      // Forward solar-lance emitter prongs
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.fillStyle = flash ? "#ffffff" : "#2a1008";
        ctx.strokeStyle = flash ? "#ffffff" : "#ffc27a";
        ctx.lineWidth = 1.1;
        tracePoly(ctx, [[3.6, -22], [6.4, -21.5], [6.2, -38], [4.4, -42], [3.2, -38]]);
        ctx.fill();
        ctx.stroke();
        if (!flash) {
          ctx.strokeStyle = withAlpha("#ffd98c", 0.5 + 0.4 * heat);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(4.8, -39);
          ctx.lineTo(4.8, -25);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Furnace core, charging channel and cockpit
      if (!flash) {
        const channelG = ctx.createLinearGradient(0, -38, 0, -12);
        channelG.addColorStop(0, withAlpha("#fff0c4", 0.12 + heat * 0.35));
        channelG.addColorStop(0.55, withAlpha(t.color, 0.32 + heat * 0.55));
        channelG.addColorStop(1, "rgba(255, 138, 61, 0)");
        ctx.fillStyle = channelG;
        ctx.fillRect(-2.2, -38, 4.4, 25);

        drawGlowDot(ctx, 0, 1.5, 12.5 + heat * 3.5, t.color, 0.95);
        const core = ctx.createRadialGradient(0, 1.5, 1.2, 0, 1.5, 8.2);
        core.addColorStop(0, "#fffbe8");
        core.addColorStop(0.45, "#ffd166");
        core.addColorStop(1, "rgba(255, 92, 44, 0)");
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(0, 1.5, 8.2 + heat * 1.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = withAlpha("#ffe0a8", 0.55 + heat * 0.3);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 1.5, 5.4 + heat * 0.6, time * 1.8, time * 1.8 + Math.PI * 1.55);
        ctx.stroke();

        ctx.fillStyle = "rgba(26, 10, 6, 0.82)";
        tracePoly(ctx, [[0, -20], [3.1, -14], [2.4, -9], [-2.4, -9], [-3.1, -14]]);
        ctx.fill();
        ctx.fillStyle = withAlpha("#fff1c7", 0.78);
        ctx.fillRect(-1.6, -13.4, 3.2, 1.4);
        drawBeacon(ctx, 0, 16.5, 1.2, "#ffd98c", time, 4.4, ph);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 1.5, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawWardenModel(ctx, t, e, time, flash) {
      const ph = (e.id || 1) * 2.7;
      const phase = e.phase || 1;
      const edge = flash ? "#ffffff" : t.color;
      const coreColor = phase >= 3 ? "#ff7b5c" : phase === 2 ? "#ffd166" : "#9ffbe6";

      // Outer aura and phase halo
      if (!flash) {
        const aura = 0.12 + 0.05 * Math.sin(time * 2.6 + ph);
        ctx.save();
        const ag = ctx.createRadialGradient(0, 0, 18, 0, 0, 68);
        ag.addColorStop(0, withAlpha(coreColor, aura * 1.8));
        ag.addColorStop(0.55, withAlpha(t.color, aura));
        ag.addColorStop(1, withAlpha(t.color, 0));
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = withAlpha(coreColor, 0.2 + 0.1 * Math.sin(time * 3.4 + ph));
        ctx.lineWidth = 1.5;
        ctx.setLineDash([14, 10]);
        ctx.lineDashOffset = -time * (phase >= 3 ? 34 : 18);
        ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Rear engine bloom
      this.drawEnemyFlame(ctx, -25, 30, 4.6, 16, t.color, ph, time, flash);
      this.drawEnemyFlame(ctx, -9, 35, 5.2, 20, "#8ff4ff", ph + 1.1, time, flash);
      this.drawEnemyFlame(ctx, 9, 35, 5.2, 20, "#8ff4ff", ph + 1.8, time, flash);
      this.drawEnemyFlame(ctx, 25, 30, 4.6, 16, t.color, ph + 2.5, time, flash);

      // Orbiting crystal shards
      if (!flash) {
        const orbitSpeed = phase >= 3 ? 1.5 : phase === 2 ? 1.05 : 0.72;
        const shardCount = phase >= 3 ? 8 : 6;
        for (let i = 0; i < shardCount; i++) {
          const a = time * orbitSpeed + (i / shardCount) * Math.PI * 2 + ph;
          const ox = Math.cos(a) * (phase >= 3 ? 50 : 46);
          const oy = Math.sin(a) * (phase >= 3 ? 36 : 33);
          const rx = -Math.sin(a);
          const ry = Math.cos(a);
          const nx = Math.cos(a);
          const ny = Math.sin(a);
          const len = phase >= 3 ? 8.5 : 7.2;
          const wid = phase >= 3 ? 3.4 : 3.0;
          ctx.fillStyle = withAlpha(coreColor, 0.35);
          ctx.beginPath(); ctx.arc(ox, oy, len * 1.55, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = flash ? "#ffffff" : t.color;
          ctx.strokeStyle = flash ? "#ffffff" : "#e8fff9";
          ctx.lineWidth = 0.9;
          tracePoly(ctx, [
            [ox + rx * len, oy + ry * len],
            [ox + nx * wid, oy + ny * wid],
            [ox - rx * len, oy - ry * len],
            [ox - nx * wid, oy - ny * wid]
          ]);
          ctx.fill(); ctx.stroke();
        }
      }

      // Crystal shell arcs in phase 1
      if (!flash && phase <= 1) {
        const shell = Math.max(0, Math.min(1, (e.shield || 0) / Math.max(1, e.maxShield || 1)));
        ctx.strokeStyle = withAlpha("#9ffbe6", 0.25 + shell * 0.4);
        ctx.lineWidth = 2.2;
        for (let q = 0; q < 6; q++) {
          const a = time * 0.35 + (q * Math.PI) / 3 + ph;
          ctx.beginPath();
          ctx.arc(0, 0, 42, a, a + 0.62);
          ctx.stroke();
        }
        ctx.lineWidth = 1.1;
        for (let q = 0; q < 6; q++) {
          const a = -time * 0.28 + (q * Math.PI) / 3;
          ctx.strokeStyle = withAlpha("#d9fff7", 0.18 + shell * 0.25);
          ctx.beginPath(); ctx.arc(0, 0, 47, a, a + 0.32); ctx.stroke();
        }
      }

      // Rear crystal wing fins
      for (const side of [-1, 1]) {
        ctx.fillStyle = flash ? "#ffffff" : "#123c3a";
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.2;
        tracePoly(ctx, [
          [side * 18, 6], [side * 36, 16], [side * 40, 32], [side * 28, 28], [side * 16, 18]
        ]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "rgba(159, 251, 230, 0.16)";
        tracePoly(ctx, [
          [side * 22, 10], [side * 34, 18], [side * 36, 27], [side * 26, 22]
        ]);
        ctx.fill();
      }

      // Twin rail cannons
      for (const side of [-1, 1]) {
        const railGlow = phase >= 2 ? 0.55 + 0.35 * Math.max(0, Math.sin(time * 6 + ph + side)) : 0.25;
        ctx.fillStyle = flash ? "#ffffff" : "#0d2e2d";
        ctx.strokeStyle = flash ? "#ffffff" : "#bffdf0";
        ctx.lineWidth = 1.15;
        tracePoly(ctx, [
          [side * 20, -8], [side * 28, -6], [side * 27, -38], [side * 23.5, -44], [side * 20.5, -38], [side * 19, -14]
        ]);
        ctx.fill(); ctx.stroke();
        for (let k = 0; k < 3; k++) {
          const ry = -34 + k * 8;
          ctx.fillStyle = flash ? "#ffffff" : withAlpha(coreColor, railGlow);
          ctx.fillRect(side * 22.4 - 1.7, ry, 3.4, 2.2);
        }
        if (!flash) {
          drawGlowDot(ctx, side * 24.2, -40, 5.5 + railGlow * 2.5, coreColor, 0.85);
        }
      }

      // Main faceted hull
      const hg = ctx.createLinearGradient(-26, -22, 26, 30);
      hg.addColorStop(0, flash ? "#ffffff" : "#2a8a80");
      hg.addColorStop(0.42, flash ? "#ffffff" : "#155551");
      hg.addColorStop(0.78, flash ? "#ffffff" : "#0a2c2c");
      hg.addColorStop(1, flash ? "#ffffff" : "#041616");
      ctx.fillStyle = hg;
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.5;
      tracePoly(ctx, [
        [0, -34], [12, -24], [20, -8], [19, 10], [12, 27], [5, 34], [0, 30], [-5, 34], [-12, 27], [-19, 10], [-20, -8], [-12, -24]
      ]);
      ctx.fill(); ctx.stroke();

      // Crystal facets
      ctx.fillStyle = flash ? "#ffffff" : "rgba(214, 255, 247, 0.14)";
      tracePoly(ctx, [[0, -34], [12, -24], [4, -16], [0, -22]]); ctx.fill();
      tracePoly(ctx, [[0, -34], [-12, -24], [-4, -16], [0, -22]]); ctx.fill();
      ctx.fillStyle = flash ? "#ffffff" : "rgba(4, 18, 18, 0.5)";
      tracePoly(ctx, [[-20, -8], [-9, -4], [-12, 18], [-19, 10]]); ctx.fill();
      tracePoly(ctx, [[20, -8], [9, -4], [12, 18], [19, 10]]); ctx.fill();
      ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.55);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-12, -24); ctx.lineTo(-4, -16); ctx.lineTo(0, -22);
      ctx.moveTo(12, -24); ctx.lineTo(4, -16); ctx.lineTo(0, -22);
      ctx.moveTo(-12, 18); ctx.lineTo(0, 10); ctx.lineTo(12, 18);
      ctx.stroke();

      // Central exposed core
      const open = phase >= 2 ? 13 : 0;
      if (!flash) {
        const pulse = 0.85 + 0.15 * Math.sin(time * (phase >= 2 ? 7 : 3.6) + ph);
        drawGlowDot(ctx, 0, 0, (phase >= 2 ? 23 : 15) * pulse, coreColor, phase >= 2 ? 0.98 : 0.75);
        ctx.fillStyle = withAlpha(coreColor, phase >= 2 ? 0.95 : 0.6);
        ctx.beginPath(); ctx.arc(0, 0, phase >= 2 ? 8.2 : 6.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fffdf2";
        ctx.beginPath(); ctx.arc(0, 0, phase >= 2 ? 4.2 + 0.8 * pulse : 3.1, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      }

      // Crystal shell plates over core (split open in phase 2+)
      if (!flash || phase >= 2) {
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * open, 0);
          ctx.fillStyle = flash ? "#ffffff" : phase >= 2 ? "#1d6a64" : "#2c9c90";
          ctx.strokeStyle = flash ? "#ffffff" : "#d6fff7";
          ctx.lineWidth = 1.1;
          tracePoly(ctx, side < 0
            ? [[-2, -15], [-17, -9], [-18, 8], [-7, 16], [-2, 9]]
            : [[2, -15], [17, -9], [18, 8], [7, 16], [2, 9]]
          );
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }

      // Forward prow crystal
      ctx.fillStyle = flash ? "#ffffff" : withAlpha(coreColor, 0.9);
      ctx.strokeStyle = flash ? "#ffffff" : "#effffb";
      ctx.lineWidth = 0.9;
      tracePoly(ctx, [[0, -42], [4.4, -32], [0, -28], [-4.4, -32]]);
      ctx.fill(); ctx.stroke();

      drawBeacon(ctx, -24.2, -40, 1.25, coreColor, time, 4.6, ph);
      drawBeacon(ctx, 24.2, -40, 1.25, coreColor, time, 4.6, ph + 1.4);

      // Phase transition flash ring
      const flashRing = Math.max(0, Math.min(1, (e.phaseFlash || 0) / 0.6));
      if (flashRing > 0 && !flash) {
        ctx.strokeStyle = withAlpha("#ffffff", 0.55 * flashRing);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 34 + (1 - flashRing) * 44, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawSovereignModel(ctx, t, e, time, flash) {
      const ph = (e.id || 1) * 2.3;
      const phase = e.phase || 1;
      const edge = flash ? "#ffffff" : t.color;
      const coreColor = phase >= 3 ? "#fff2b0" : phase === 2 ? "#ff9b3d" : "#ffd166";
      const glowColor = phase >= 3 ? "#ff5e3a" : phase === 2 ? "#ff8a3d" : "#ffb347";

      // Furnace aura and rotating targeting halo
      if (!flash) {
        const aura = 0.14 + 0.06 * Math.sin(time * (phase >= 3 ? 5.2 : 3.1) + ph);
        ctx.save();
        const ag = ctx.createRadialGradient(0, 0, 20, 0, 0, 78);
        ag.addColorStop(0, withAlpha(glowColor, aura * 2.0));
        ag.addColorStop(0.55, withAlpha(t.color, aura));
        ag.addColorStop(1, withAlpha(t.color, 0));
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.arc(0, 0, 78, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = withAlpha(coreColor, 0.22 + 0.1 * Math.sin(time * 3.8 + ph));
        ctx.lineWidth = 1.5;
        ctx.setLineDash([16, 9]);
        ctx.lineDashOffset = -time * (phase >= 3 ? 42 : 22);
        ctx.beginPath(); ctx.arc(0, 0, 63, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Four quad rear furnace thrusters
      this.drawEnemyFlame(ctx, -22, 32, 4.6, 17, t.color, ph, time, flash);
      this.drawEnemyFlame(ctx, -8, 38, 5.0, 21, "#ffd166", ph + 0.9, time, flash);
      this.drawEnemyFlame(ctx, 8, 38, 5.0, 21, "#ffd166", ph + 1.7, time, flash);
      this.drawEnemyFlame(ctx, 22, 32, 4.6, 17, t.color, ph + 2.4, time, flash);

      // Orbiting solar vanes
      if (!flash) {
        const vaneCount = phase >= 3 ? 4 : 4;
        const vaneSpeed = phase >= 3 ? 1.15 : phase === 2 ? 0.85 : 0.6;
        for (let i = 0; i < vaneCount; i++) {
          const a = time * vaneSpeed + (i / vaneCount) * Math.PI * 2 + ph;
          const ox = Math.cos(a) * 57;
          const oy = Math.sin(a) * 41;
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(a + Math.PI / 2);
          const vg = ctx.createLinearGradient(-14, -5, 14, 5);
          vg.addColorStop(0, phase >= 3 ? "#ff7a45" : "#8a3a17");
          vg.addColorStop(0.5, phase >= 3 ? "#ffd166" : "#c46a26");
          vg.addColorStop(1, "#2a0f07");
          ctx.fillStyle = vg;
          ctx.strokeStyle = withAlpha(coreColor, 0.85);
          ctx.lineWidth = 1.1;
          tracePoly(ctx, [[-11, -4.4], [11, -4.4], [15, 0], [11, 4.4], [-11, 4.4], [-15, 0]]);
          ctx.fill(); ctx.stroke();
          ctx.strokeStyle = withAlpha("#1a0804", 0.55);
          ctx.lineWidth = 0.7;
          for (let k = -1; k <= 1; k++) {
            ctx.beginPath();
            ctx.moveTo(k * 6.5, -3.8);
            ctx.lineTo(k * 6.5, 3.8);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Rear obsidian stabilizer fins
      for (const side of [-1, 1]) {
        ctx.fillStyle = flash ? "#ffffff" : "#1c0c07";
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.25;
        tracePoly(ctx, [
          [side * 17, 10], [side * 36, 22], [side * 42, 37], [side * 27, 32], [side * 15, 22]
        ]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : withAlpha(glowColor, 0.35);
        tracePoly(ctx, [
          [side * 20, 14], [side * 33, 23], [side * 37, 31], [side * 27, 27]
        ]);
        ctx.fill();
      }

      // Twin fusion lances
      for (const side of [-1, 1]) {
        const coilGlow = phase >= 2 ? 0.6 + 0.35 * Math.max(0, Math.sin(time * 6.5 + ph + side)) : 0.28;
        const lg = ctx.createLinearGradient(side * 20, -10, side * 30, -48);
        lg.addColorStop(0, flash ? "#ffffff" : "#3a1a0c");
        lg.addColorStop(0.55, flash ? "#ffffff" : "#1b0a05");
        lg.addColorStop(1, flash ? "#ffffff" : "#45180a");
        ctx.fillStyle = lg;
        ctx.strokeStyle = flash ? "#ffffff" : withAlpha(t.color, 0.9);
        ctx.lineWidth = 1.15;
        tracePoly(ctx, [
          [side * 22, -10], [side * 30, -7], [side * 29, -40], [side * 25, -49], [side * 21, -40], [side * 20, -16]
        ]);
        ctx.fill(); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const ry = -36 + k * 7;
          ctx.fillStyle = flash ? "#ffffff" : withAlpha(coreColor, coilGlow);
          ctx.fillRect(side * 23.6 - 2.0, ry, 4.0, 2.4);
        }
        if (!flash) drawGlowDot(ctx, side * 25.2, -47, 5.8 + coilGlow * 2.6, coreColor, 0.9);
      }

      // Main obsidian hull
      const hg = ctx.createLinearGradient(-30, -34, 30, 36);
      hg.addColorStop(0, flash ? "#ffffff" : "#4a2213");
      hg.addColorStop(0.38, flash ? "#ffffff" : "#2a120a");
      hg.addColorStop(0.75, flash ? "#ffffff" : "#170905");
      hg.addColorStop(1, flash ? "#ffffff" : "#080302");
      ctx.fillStyle = hg;
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1.6;
      tracePoly(ctx, [
        [0, -52], [10, -39], [23, -25], [28, -6], [25, 12], [19, 30],
        [10, 39], [0, 35], [-10, 39], [-19, 30], [-25, 12], [-28, -6], [-23, -25], [-10, -39]
      ]);
      ctx.fill(); ctx.stroke();

      // Molten armor plates along the flanks
      for (const side of [-1, 1]) {
        ctx.fillStyle = flash ? "#ffffff" : withAlpha(glowColor, 0.62);
        ctx.strokeStyle = flash ? "#ffffff" : withAlpha("#ffe6b8", 0.75);
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [
          [side * 13, -31], [side * 21, -20], [side * 24, -4], [side * 18, -7], [side * 14, -21]
        ]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : "rgba(255, 209, 102, 0.22)";
        tracePoly(ctx, [
          [side * 17, 2], [side * 24, 8], [side * 21, 22], [side * 15, 26], [side * 13, 12]
        ]);
        ctx.fill();
      }

      // Forward prow armor wedge
      ctx.fillStyle = flash ? "#ffffff" : "#5c2a14";
      ctx.strokeStyle = flash ? "#ffffff" : withAlpha("#ffd9a0", 0.8);
      ctx.lineWidth = 1.0;
      tracePoly(ctx, [[0, -52], [8, -40], [0, -33], [-8, -40]]);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = flash ? "#ffffff" : withAlpha(coreColor, 0.85);
      tracePoly(ctx, [[0, -45], [3.6, -38], [0, -35], [-3.6, -38]]);
      ctx.fill();

      // Furnace vent slits either side of the core
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = flash ? "#ffffff" : withAlpha(glowColor, 0.55 + 0.25 * Math.sin(time * 5 + ph + k));
          ctx.fillRect(side * (10 + k * 4.4) - 1.2, -11, 2.4, 15);
        }
      }

      // Central furnace core
      if (!flash) {
        const pulse = 0.85 + 0.15 * Math.sin(time * (phase >= 3 ? 8 : phase === 2 ? 6 : 4.2) + ph);
        drawGlowDot(ctx, 0, 0, (phase >= 3 ? 30 : phase >= 2 ? 25 : 19) * pulse, coreColor, phase >= 2 ? 0.98 : 0.82);
        ctx.fillStyle = withAlpha(glowColor, phase >= 2 ? 0.95 : 0.7);
        ctx.beginPath(); ctx.arc(0, 0, phase >= 2 ? 10.5 : 8.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fffbee";
        ctx.beginPath(); ctx.arc(0, 0, phase >= 3 ? 6.2 + pulse : phase >= 2 ? 5.0 + pulse * 0.7 : 3.6, 0, Math.PI * 2); ctx.fill();
        // Rotating furnace containment ring
        ctx.strokeStyle = withAlpha("#ffe6b8", 0.55);
        ctx.lineWidth = 1.3;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = time * (phase >= 3 ? 28 : 14);
        ctx.beginPath(); ctx.arc(0, 0, phase >= 2 ? 17 : 14, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      }

      // Furnace shutters: closed in phase 1, vented open in phase 2+
      for (const side of [-1, 1]) {
        const open = phase >= 2 ? (phase >= 3 ? 16 : 13) : 0;
        ctx.save();
        ctx.translate(side * open, 0);
        ctx.fillStyle = flash ? "#ffffff" : phase >= 2 ? "#6b2a12" : "#3a160b";
        ctx.strokeStyle = flash ? "#ffffff" : "#ffcf8a";
        ctx.lineWidth = 1.1;
        tracePoly(ctx, side < 0
          ? [[-2, -17], [-18, -11], [-20, 8], [-8, 18], [-2, 10]]
          : [[2, -17], [18, -11], [20, 8], [8, 18], [2, 10]]
        );
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = flash ? "#ffffff" : withAlpha(glowColor, phase >= 2 ? 0.5 : 0.28);
        tracePoly(ctx, side < 0
          ? [[-4, -10], [-13, -7], [-14, 5], [-6, 10], [-4, 5]]
          : [[4, -10], [13, -7], [14, 5], [6, 10], [4, 5]]
        );
        ctx.fill();
        ctx.restore();
      }

      // Drifting embers
      if (!flash) {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + ph;
          const dist = 30 + ((time * 18 + i * 17) % 34);
          const ex = Math.cos(a) * dist * 0.75;
          const ey = Math.sin(a) * dist * 0.65;
          const fade = 1 - (dist - 30) / 34;
          ctx.fillStyle = withAlpha(i % 2 === 0 ? "#ffd166" : "#ff7a3d", Math.max(0, fade) * 0.8);
          ctx.beginPath();
          ctx.arc(ex, ey, 1.3 + fade * 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawBeacon(ctx, -25.2, -47, 1.25, coreColor, time, 5.0, ph);
      drawBeacon(ctx, 25.2, -47, 1.25, coreColor, time, 5.0, ph + 1.5);
      drawBeacon(ctx, -21, 30, 1.0, glowColor, time, 3.2, ph + 0.6);
      drawBeacon(ctx, 21, 30, 1.0, glowColor, time, 3.2, ph + 2.1);

      // Phase transition flash ring
      const flashRing = Math.max(0, Math.min(1, (e.phaseFlash || 0) / 0.6));
      if (flashRing > 0 && !flash) {
        ctx.strokeStyle = withAlpha("#ffe6b8", 0.55 * flashRing);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 38 + (1 - flashRing) * 46, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawWraithModel(ctx, t, e, time, flash) {
      const ph = (e.id || 1) * 1.7;
      const phased = (e.phaseTimer || 0) > 0;
      const F = flash && !phased;
      ctx.save();
      if (phased) {
        ctx.globalAlpha = 0.3 + 0.25 * Math.abs(Math.sin(time * 12 + ph));
        ctx.translate(0, Math.sin(time * 8 + ph) * 2.2);
      }
      if (!F) {
        ctx.fillStyle = withAlpha(t.color, phased ? 0.22 : 0.14);
        ctx.beginPath();
        ctx.moveTo(0, 14);
        ctx.lineTo(-9, 30 + (phased ? 10 : 0));
        ctx.lineTo(0, 24);
        ctx.lineTo(9, 30 + (phased ? 10 : 0));
        ctx.closePath();
        ctx.fill();
      }
      for (const s of [-1, 1]) {
        ctx.fillStyle = F ? "rgba(255,255,255,0.85)" : s < 0 ? "#3d2370" : "#2c1a54";
        ctx.strokeStyle = F ? "#ffffff" : "#a47bff";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(s * 4, -6);
        ctx.lineTo(s * 22, 5);
        ctx.lineTo(s * 17, 16);
        ctx.lineTo(s * 6, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (!F) {
          ctx.strokeStyle = withAlpha("#e6d6ff", phased ? 0.5 : 0.28);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(s * 8, -1);
          ctx.lineTo(s * 18, 7);
          ctx.stroke();
        }
      }
      ctx.fillStyle = F ? "#ffffff" : "#4b2d8a";
      ctx.strokeStyle = F ? "#ffffff" : "#cbaaff";
      ctx.lineWidth = 1.2;
      tracePoly(ctx, [[0, -17], [7, -3], [5.5, 11], [0, 15], [-5.5, 11], [-7, -3]]);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = F ? "#ffffff" : "#c58cff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(-8, -19);
      ctx.moveTo(4, -9);
      ctx.lineTo(8, -19);
      ctx.stroke();
      if (!phased) {
        ctx.fillStyle = withAlpha(t.color, 0.35);
        ctx.beginPath();
        ctx.arc(0, 0, 7 + 1.5 * Math.sin(time * 4 + ph), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = F ? "#ffffff" : withAlpha("#e6d6ff", 0.8 + 0.2 * Math.sin(time * 6 + ph));
        ctx.beginPath();
        ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (phased) {
        for (let i = 0; i < 5; i++) {
          const a = time * 4 + i * 1.26 + ph;
          ctx.fillStyle = withAlpha("#e6d6ff", 0.55);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 15, Math.sin(a) * 12, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    drawAegisModel(ctx, t, e, time, flash) {
      const ph = (e.id || 1) * 2.1;
      const links = e.aegisLinks || 0;
      const F = !!flash;
      if (!F) {
        ctx.save();
        ctx.rotate(time * 0.5 + ph);
        ctx.strokeStyle = withAlpha("#8fe6ff", 0.28 + Math.min(0.25, links * 0.06));
        ctx.lineWidth = 1.3;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.arc(0, 0, 29 + Math.sin(time * 2.4 + ph) * 1.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          ctx.strokeStyle = withAlpha("#6fd6ff", 0.5);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
          ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.fillStyle = F ? "#ffffff" : "#123b55";
      ctx.strokeStyle = F ? "#ffffff" : "#7fe0ff";
      ctx.lineWidth = 1.4;
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        pts.push([Math.cos(a) * 17, Math.sin(a) * 19]);
      }
      tracePoly(ctx, pts);
      ctx.fill();
      ctx.stroke();
      if (!F) {
        ctx.strokeStyle = withAlpha("#bff3ff", 0.55);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = withAlpha("#6fd6ff", 0.32);
        ctx.beginPath();
        ctx.arc(0, 0, 23, time * 1.8, time * 1.8 + Math.PI * 1.3);
        ctx.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
        const ex = Math.cos(a) * 15;
        const ey = Math.sin(a) * 16;
        ctx.fillStyle = F ? "#ffffff" : "#8fe6ff";
        ctx.beginPath();
        ctx.arc(ex, ey, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      const pulse = 0.65 + 0.35 * Math.sin(time * 3.4 + ph);
      ctx.fillStyle = F ? "#ffffff" : withAlpha("#d6f7ff", pulse);
      ctx.beginPath();
      ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = F ? "#ffffff" : withAlpha("#4fc8ff", 0.32 + pulse * 0.2);
      ctx.beginPath();
      ctx.arc(0, 0, 8.5 + pulse * 1.5, 0, Math.PI * 2);
      ctx.fill();
      drawBeacon(ctx, 0, -18, 1.0, "#6fd6ff", time, 3.2, ph);
    }

    drawReaperModel(ctx, t, e, time, flash) {
      const ph = (e.id || 1) * 2.7;
      const phase = e.phase || 1;
      const coreColor = phase >= 3 ? "#f1e6ff" : phase === 2 ? "#d9c2ff" : "#b48cff";
      const glowColor = phase >= 3 ? "#a87cff" : phase === 2 ? "#8f6bff" : "#6d4cff";
      const F = !!flash;
      const edge = F ? "#ffffff" : t.color;

      if (!F) {
        const aura = 0.15 + 0.07 * Math.sin(time * (phase >= 3 ? 5.4 : 3.3) + ph);
        ctx.save();
        const ag = ctx.createRadialGradient(0, 0, 22, 0, 0, 86);
        ag.addColorStop(0, withAlpha(glowColor, aura * 2.2));
        ag.addColorStop(0.55, withAlpha("#5b2bd6", aura));
        ag.addColorStop(1, "rgba(20, 6, 44, 0)");
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(0, 0, 86, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = withAlpha(coreColor, 0.24 + 0.12 * Math.sin(time * 3.6 + ph));
        ctx.lineWidth = 1.6;
        ctx.setLineDash([16, 9]);
        ctx.lineDashOffset = time * (phase >= 3 ? 46 : 24);
        ctx.beginPath();
        ctx.arc(0, 0, 68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + (F ? 0 : time * (phase >= 3 ? 0.9 : 0.45) + ph);
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = F ? "#ffffff" : i % 2 === 0 ? "#231542" : "#1a0f33";
        ctx.strokeStyle = edge;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -30);
        ctx.quadraticCurveTo(24, -42, 30, -70);
        ctx.quadraticCurveTo(13, -50, 0, -40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (!F) {
          ctx.strokeStyle = withAlpha(coreColor, 0.55);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(4, -40);
          ctx.quadraticCurveTo(17, -48, 22, -64);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.fillStyle = F ? "#ffffff" : "#1c1038";
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const r = i % 2 === 0 ? 43 : 33;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = F ? "#ffffff" : phase >= 3 ? "#3c1d72" : "#2a1654";
        ctx.strokeStyle = F ? "#ffffff" : withAlpha(coreColor, 0.8);
        ctx.lineWidth = 1.3;
        tracePoly(ctx, [[0, -36], [11, -16], [0, -8], [-11, -16]]);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const pulse = 0.7 + 0.3 * Math.sin(time * (phase >= 3 ? 7 : 4.4) + ph);
      ctx.save();
      ctx.fillStyle = F ? "#ffffff" : "#090414";
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = F ? "#ffffff" : coreColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 19, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (!F) {
        const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
        cg.addColorStop(0, "#ffffff");
        cg.addColorStop(0.35, coreColor);
        cg.addColorStop(0.75, glowColor);
        cg.addColorStop(1, "rgba(20, 6, 44, 0)");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, 11 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(8, 2, 20, 0.85)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 2.2, 9 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (!F) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + ph + time * 0.35;
          const dist = 32 + ((time * 20 + i * 15) % 40);
          const fade = 1 - (dist - 32) / 40;
          ctx.fillStyle = withAlpha(i % 2 === 0 ? "#e6d6ff" : "#8f6bff", Math.max(0, fade) * 0.75);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist * 0.85, 1.2 + fade * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawBeacon(ctx, -28, -19, 1.25, coreColor, time, 5.0, ph);
      drawBeacon(ctx, 28, -19, 1.25, coreColor, time, 5.0, ph + 1.5);
      drawBeacon(ctx, -22, 26, 1.0, glowColor, time, 3.2, ph + 0.6);
      drawBeacon(ctx, 22, 26, 1.0, glowColor, time, 3.2, ph + 2.1);

      const flashRing = Math.max(0, Math.min(1, (e.phaseFlash || 0) / 0.6));
      if (flashRing > 0 && !F) {
        ctx.strokeStyle = withAlpha("#e6d6ff", 0.55 * flashRing);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 40 + (1 - flashRing) * 48, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawBaseStation(ctx, time, isRepairing, player) {
      const bx = C.WORLD.baseX;
      const by = C.WORLD.baseY;
      const r = C.WORLD.safeRadius;

      // Safe-zone energy field
      const grad = ctx.createRadialGradient(bx, by, 30, bx, by, r);
      grad.addColorStop(0, "rgba(38, 198, 255, 0.16)");
      grad.addColorStop(0.55, "rgba(34, 176, 240, 0.07)");
      grad.addColorStop(0.84, "rgba(38, 198, 255, 0.04)");
      grad.addColorStop(1, "rgba(38, 198, 255, 0.0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();

      const pulse = 0.5 + 0.5 * Math.sin(time * 1.8);
      const innerGlow = ctx.createRadialGradient(bx, by, 18, bx, by, 190);
      innerGlow.addColorStop(0, `rgba(78, 236, 255, ${0.09 + pulse * 0.04})`);
      innerGlow.addColorStop(0.55, "rgba(46, 186, 255, 0.045)");
      innerGlow.addColorStop(1, "rgba(46, 186, 255, 0)");
      ctx.fillStyle = innerGlow;
      ctx.beginPath();
      ctx.arc(bx, by, 190, 0, Math.PI * 2);
      ctx.fill();

      // Zone boundary rings and navigation ticks
      ctx.save();
      ctx.strokeStyle = "rgba(64, 208, 246, 0.1)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(92, 226, 255, 0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([16, 11]);
      ctx.lineDashOffset = -time * 16;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "rgba(116, 238, 255, 0.24)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 14]);
      ctx.lineDashOffset = time * 10;
      ctx.beginPath();
      ctx.arc(bx, by, r - 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "rgba(128, 236, 255, 0.45)";
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const major = i % 4 === 0;
        const len = major ? 14 : 6;
        const r0 = r + 3;
        ctx.lineWidth = major ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(a) * r0, by + Math.sin(a) * r0);
        ctx.lineTo(bx + Math.cos(a) * (r0 + len), by + Math.sin(a) * (r0 + len));
        ctx.stroke();
      }
      ctx.restore();

      // Header plate
      ctx.save();
      ctx.translate(bx, by);
      ctx.textAlign = "center";
      const plateY = -r + 26;
      ctx.fillStyle = "rgba(4, 14, 26, 0.82)";
      ctx.strokeStyle = "rgba(86, 226, 255, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-96, plateY - 12, 192, 24, 12);
      else ctx.rect(-96, plateY - 12, 192, 24);
      ctx.fill();
      ctx.stroke();
      drawBeacon(ctx, -80, plateY, 2.1, isRepairing ? "#6dffc8" : "#5ee6ff", time, 3.4);
      ctx.font = "700 10.5px system-ui, Arial, sans-serif";
      ctx.fillStyle = "rgba(196, 243, 255, 0.92)";
      ctx.fillText("A-1 · REPAIR STATION", 9, plateY + 3.8);
      ctx.font = "600 8px system-ui, Arial, sans-serif";
      ctx.fillStyle = isRepairing ? "rgba(126, 255, 208, 0.85)" : "rgba(128, 214, 238, 0.6)";
      ctx.fillText(isRepairing ? "HULL & SHIELD RESTORING" : "SAFE ZONE · AUTO REPAIR", 0, plateY + 26);
      ctx.restore();

      ctx.save();
      ctx.translate(bx, by);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // Station ambient halo
      const halo = ctx.createRadialGradient(0, 0, 20, 0, 0, 104);
      halo.addColorStop(0, "rgba(64, 204, 255, 0.2)");
      halo.addColorStop(0.55, "rgba(42, 152, 232, 0.08)");
      halo.addColorStop(1, "rgba(42, 152, 232, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 104, 0, Math.PI * 2);
      ctx.fill();

      // Solar arrays on diagonals
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate(Math.PI / 4 + (i * Math.PI) / 2 + Math.sin(time * 0.45 + i * 0.7) * 0.035);
        ctx.strokeStyle = "#28455f";
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.lineTo(0, -45);
        ctx.stroke();
        ctx.fillStyle = "#0e2a44";
        ctx.strokeStyle = "#3d7ea3";
        ctx.lineWidth = 1;
        ctx.fillRect(-19, -45, 16, 27);
        ctx.strokeRect(-19, -45, 16, 27);
        ctx.fillRect(3, -45, 16, 27);
        ctx.strokeRect(3, -45, 16, 27);
        const panelG = ctx.createLinearGradient(-19, -45, 19, -18);
        panelG.addColorStop(0, "rgba(78, 174, 224, 0.55)");
        panelG.addColorStop(0.5, "rgba(22, 78, 126, 0.58)");
        panelG.addColorStop(1, "rgba(10, 38, 66, 0.6)");
        ctx.fillStyle = panelG;
        ctx.fillRect(-19, -45, 16, 27);
        ctx.fillRect(3, -45, 16, 27);
        ctx.strokeStyle = "rgba(104, 190, 236, 0.42)";
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (const panelX of [-19, 3]) {
          for (let gx = 1; gx <= 3; gx++) {
            ctx.moveTo(panelX + gx * 4, -45);
            ctx.lineTo(panelX + gx * 4, -18);
          }
          for (let gy = 1; gy <= 3; gy++) {
            ctx.moveTo(panelX, -45 + gy * 6.75);
            ctx.lineTo(panelX + 16, -45 + gy * 6.75);
          }
        }
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.13)";
        tracePoly(ctx, [[-19, -45], [-7, -45], [-19, -27]]);
        ctx.fill();
        tracePoly(ctx, [[3, -45], [15, -45], [3, -27]]);
        ctx.fill();
        ctx.fillStyle = "#173650";
        ctx.strokeStyle = "#4f9ec4";
        ctx.lineWidth = 0.9;
        ctx.fillRect(-5.5, -43, 11, 5);
        ctx.strokeRect(-5.5, -43, 11, 5);
        ctx.fillStyle = "#5ff2ff";
        ctx.beginPath();
        ctx.arc(0, -19.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Rotating outer service ring
      ctx.save();
      ctx.rotate(time * 0.18);
      for (let i = 0; i < 8; i++) {
        const a0 = (i * Math.PI) / 4 + 0.14;
        const a1 = a0 + Math.PI / 4 - 0.28;
        ctx.fillStyle = "#16354f";
        ctx.beginPath();
        ctx.arc(0, 0, 58, a0 + 0.08, a1 - 0.08);
        ctx.arc(0, 0, 50, a1 - 0.08, a0 + 0.08, true);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(118, 212, 246, 0.55)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = "rgba(155, 198, 228, 0.4)";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(0, 0, 54, a0 + 0.14, a1 - 0.14);
        ctx.stroke();
      }
      ctx.restore();

      // Cardinal docking arms (lower arm faces the repair bay)
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        const ag = ctx.createLinearGradient(-12, 0, 12, 0);
        ag.addColorStop(0, "#173650");
        ag.addColorStop(0.45, "#356a8e");
        ag.addColorStop(0.58, "#2a5878");
        ag.addColorStop(1, "#112a42");
        ctx.fillStyle = ag;
        ctx.strokeStyle = "#69c9ea";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-9, -28);
        ctx.lineTo(-12, -44);
        ctx.lineTo(-10, -66);
        ctx.lineTo(-7.5, -78);
        ctx.lineTo(7.5, -78);
        ctx.lineTo(10, -66);
        ctx.lineTo(12, -44);
        ctx.lineTo(9, -28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "rgba(8, 25, 42, 0.78)";
        ctx.strokeStyle = "rgba(120, 218, 248, 0.48)";
        ctx.lineWidth = 0.8;
        ctx.fillRect(-4.2, -64, 8.4, 13);
        ctx.strokeRect(-4.2, -64, 8.4, 13);
        ctx.fillStyle = i === 2 ? "#5fe6ff" : "rgba(95, 230, 255, 0.7)";
        ctx.fillRect(-4.2, -49, 8.4, 1.7);
        ctx.fillRect(-4.2, -38, 8.4, 1.2);

        // Wing pods along arm
        ctx.fillStyle = "#1b405e";
        ctx.strokeStyle = "#61b9dd";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[-11, -52], [-18, -47], [-18, -39], [-11, -41]]);
        ctx.fill();
        ctx.stroke();
        tracePoly(ctx, [[11, -52], [18, -47], [18, -39], [11, -41]]);
        ctx.fill();
        ctx.stroke();

        // Docking clamp tip
        ctx.fillStyle = i === 2 ? "#1d5a6e" : "#143550";
        ctx.strokeStyle = i === 2 ? "#8dffe2" : "#80e6ff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-7.5, -78);
        ctx.lineTo(-10.5, -72);
        ctx.lineTo(-6, -67);
        ctx.lineTo(6, -67);
        ctx.lineTo(10.5, -72);
        ctx.lineTo(7.5, -78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        drawBeacon(ctx, 0, -72.5, 2.1, i === 2 ? "#6dffc8" : "#5fe6ff", time, 3.4, i * 0.7);
        ctx.restore();
      }

      // Inner counter-rotating ring
      ctx.save();
      ctx.rotate(-time * 0.5);
      for (let i = 0; i < 4; i++) {
        const a0 = (i * Math.PI) / 2 + 0.3;
        ctx.strokeStyle = "rgba(136, 236, 255, 0.62)";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 40, a0, a0 + 0.86);
        ctx.stroke();
        const lx = Math.cos(a0 + 0.86) * 40;
        const ly = Math.sin(a0 + 0.86) * 40;
        ctx.fillStyle = "#e9fdff";
        ctx.beginPath();
        ctx.arc(lx, ly, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Central hub armor
      const hg = ctx.createRadialGradient(-8, -10, 4, 0, 0, 34);
      hg.addColorStop(0, "#4e7fa2");
      hg.addColorStop(0.45, "#264c6c");
      hg.addColorStop(1, "#0e2439");
      ctx.fillStyle = hg;
      ctx.strokeStyle = "#9be6ff";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const hx = Math.cos(a) * 31;
        const hy = Math.sin(a) * 31;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(182, 236, 255, 0.38)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 22.5, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.fillStyle = "rgba(148, 214, 238, 0.55)";
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 27, Math.sin(a) * 27, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Radar sweep on hub deck
      ctx.save();
      ctx.rotate(time * 0.75);
      const sweep = ctx.createLinearGradient(0, 0, 27, 0);
      sweep.addColorStop(0, "rgba(96, 244, 255, 0)");
      sweep.addColorStop(1, "rgba(110, 246, 255, 0.3)");
      ctx.fillStyle = sweep;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 27, -0.46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Core reactor
      const corePulse = 11.5 + Math.sin(time * 2.5) * 2;
      const cg = ctx.createRadialGradient(0, 0, 1.5, 0, 0, corePulse * 1.9);
      cg.addColorStop(0, "#f4ffff");
      cg.addColorStop(0.28, "#9ff6ff");
      cg.addColorStop(0.55, "#38e2ff");
      cg.addColorStop(1, "rgba(56, 226, 255, 0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, corePulse * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(232, 254, 255, 0.92)";
      ctx.beginPath();
      ctx.arc(0, 0, 3.4 + Math.sin(time * 3.2) * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Docking control dish
      ctx.fillStyle = "#1d405c";
      ctx.strokeStyle = "#77d6f4";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(-21, 19, 7.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2d6486";
      ctx.beginPath();
      ctx.ellipse(-21, 18, 5.2, 3.6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(200, 246, 255, 0.7)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-21, 18);
      ctx.lineTo(-16.5, 13);
      ctx.stroke();
      ctx.fillStyle = "#aef8ff";
      ctx.beginPath();
      ctx.arc(-16.3, 12.8, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting maintenance pods
      for (let i = 0; i < 3; i++) {
        const oa = time * (0.42 + i * 0.08) + i * 2.15;
        const orad = 69 + Math.sin(time * 0.8 + i * 1.7) * 5 + i * 5;
        const ox = Math.cos(oa) * orad;
        const oy = Math.sin(oa) * orad;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(oa + Math.PI / 2);
        ctx.fillStyle = "rgba(94, 238, 255, 0.16)";
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d7f8ff";
        ctx.strokeStyle = "#5cd6f5";
        ctx.lineWidth = 0.9;
        tracePoly(ctx, [[0, -4.4], [3.4, 2.2], [0, 4.1], [-3.4, 2.2]]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffb84d";
        ctx.beginPath();
        ctx.arc(0, 5.4, 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Slow station scan pulse
      const scanT = (time * 0.14) % 1;
      ctx.strokeStyle = `rgba(94, 232, 255, ${(1 - scanT) * 0.16})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 42 + scanT * 150, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();

      if (isRepairing && player && !player.dead) {
        const dx = player.x - bx;
        const dy = player.y - by;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;
        const perpX = -uy;
        const perpY = ux;
        ctx.save();
        ctx.lineCap = "round";
        for (let k = -1; k <= 1; k++) {
          const sx = bx + ux * 34 + perpX * 16 * k;
          const sy = by + uy * 34 + perpY * 16 * k;
          const tx = player.x - ux * (8 + Math.abs(k) * 4) + perpX * 6 * k;
          const ty = player.y - uy * (8 + Math.abs(k) * 4) + perpY * 6 * k;
          ctx.strokeStyle = "rgba(78, 247, 200, 0.16)";
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.strokeStyle = "rgba(88, 250, 200, 0.78)";
          ctx.lineWidth = k === 0 ? 2.4 : 1.7;
          ctx.setLineDash(k === 0 ? [12, 7] : [7, 9]);
          ctx.lineDashOffset = -time * (k === 0 ? 95 : 70) + k * 11;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(235, 255, 246, 0.75)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        }

        // Repair field around the docked ship
        const rr = 44 + Math.sin(time * 5) * 3;
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.strokeStyle = "rgba(78, 247, 200, 0.16)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(110, 255, 212, 0.82)";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([9, 9]);
        ctx.lineDashOffset = -time * 42;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 4; i++) {
          const ma = time * 1.7 + (i * Math.PI) / 2;
          const mr = rr - 7 + Math.sin(time * 3.1 + i) * 3;
          const mx = Math.cos(ma) * mr;
          const my = Math.sin(ma) * mr;
          ctx.fillStyle = "rgba(120, 255, 214, 0.24)";
          ctx.beginPath();
          ctx.arc(mx, my, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#d8fff1";
          ctx.beginPath();
          ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        ctx.restore();
      }
    }

    drawJumpGate(ctx, gate, time, active) {
      const r = C.WORLD.gateRadius;
      ctx.save();
      ctx.translate(gate.x, gate.y);

      // Ambient wormhole halo
      const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, r * 1.2);
      halo.addColorStop(0, active ? "rgba(255, 255, 255, 0.42)" : "rgba(180, 240, 255, 0.16)");
      halo.addColorStop(0.48, gate.color + (active ? "66" : "36"));
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Rotating armored ring segments
      ctx.save();
      ctx.rotate(-time * 0.55);
      for (let i = 0; i < 8; i++) {
        const a0 = (i * Math.PI) / 4 + 0.17;
        const a1 = a0 + Math.PI / 4 - 0.34;
        ctx.fillStyle = "rgba(11, 25, 42, 0.82)";
        ctx.beginPath();
        ctx.arc(0, 0, 87, a0, a1);
        ctx.arc(0, 0, 78, a1, a0, true);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = withAlpha(gate.color, active ? 0.85 : 0.5);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.strokeStyle = "rgba(170, 232, 250, 0.35)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, 82.5, a0 + 0.12, a1 - 0.12);
        ctx.stroke();
        const ma = (a0 + a1) / 2;
        const lx = Math.cos(ma) * 82.5;
        const ly = Math.sin(ma) * 82.5;
        const blink = 0.3 + 0.7 * Math.abs(Math.sin(time * 2.6 + i * 0.8));
        ctx.fillStyle = withAlpha(gate.color, 0.28 * blink);
        ctx.beginPath();
        ctx.arc(lx, ly, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = withAlpha("#ffffff", 0.45 + 0.5 * blink);
        ctx.beginPath();
        ctx.arc(lx, ly, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Outer dashed beacon ring
      ctx.save();
      ctx.rotate(time * 0.35);
      ctx.strokeStyle = "rgba(64, 208, 246, 0.12)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = gate.color;
      ctx.globalAlpha = active ? 0.95 : 0.55;
      ctx.lineWidth = active ? 3.4 : 2.2;
      ctx.setLineDash([20, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Inner counter-rotating swirl arcs
      ctx.save();
      ctx.rotate(-time * 1.25);
      ctx.strokeStyle = "#f2fdff";
      ctx.globalAlpha = active ? 0.9 : 0.55;
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        const start = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, 56, start, start + 1.1);
        ctx.stroke();
      }
      ctx.restore();

      // Four anchor pylons
      ctx.save();
      ctx.rotate(time * 0.12);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        ctx.fillStyle = "#16293d";
        ctx.strokeStyle = gate.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-11, -r - 8);
        ctx.lineTo(11, -r - 8);
        ctx.lineTo(6, -r + 22);
        ctx.lineTo(-6, -r + 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = withAlpha(gate.color, 0.55);
        ctx.fillRect(-2.2, -r - 4, 4.4, 8);
        ctx.fillStyle = withAlpha("#ffffff", 0.75);
        ctx.beginPath();
        ctx.arc(0, -r - 8, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Orbiting energy motes
      for (let i = 0; i < 6; i++) {
        const ma = time * (1.1 + i * 0.08) + (i * Math.PI) / 3;
        const mr = 34 + (i % 3) * 9 + Math.sin(time * 2 + i) * 3;
        const mx = Math.cos(ma) * mr;
        const my = Math.sin(ma) * mr;
        ctx.fillStyle = withAlpha(gate.color, 0.3);
        ctx.beginPath();
        ctx.arc(mx, my, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.beginPath();
        ctx.arc(mx, my, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Core iris
      const coreR = 26 + Math.sin(time * 5) * 4;
      const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, coreR);
      coreGrad.addColorStop(0, "#ffffff");
      coreGrad.addColorStop(0.55, gate.color);
      coreGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = withAlpha(gate.color, active ? 0.9 : 0.55);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      // Label plate
      const labelY = r + 23;
      const plateW = gate.label.length * 7.4 + 22;
      ctx.fillStyle = "rgba(4, 12, 22, 0.76)";
      ctx.strokeStyle = withAlpha(gate.color, active ? 0.8 : 0.38);
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-plateW / 2, labelY - 12, plateW, 17, 8);
      else ctx.rect(-plateW / 2, labelY - 12, plateW, 17);
      ctx.fill();
      ctx.stroke();

      ctx.font = "800 12px system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#040a14";
      ctx.fillText(gate.label, 1, labelY + 1);
      ctx.fillStyle = active ? "#ffffff" : gate.color;
      ctx.fillText(gate.label, 0, labelY);
      if (active) {
        const hintY = labelY + 18;
        ctx.fillStyle = "rgba(4, 10, 18, 0.72)";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-78, hintY - 10, 156, 14, 7);
        else ctx.rect(-78, hintY - 10, 156, 14);
        ctx.fill();
        ctx.font = "700 10px system-ui, Arial, sans-serif";
        ctx.fillStyle = "#ffe285";
        ctx.fillText("TAP JUMP OR PRESS J", 0, hintY + 1);
      }
      ctx.restore();
    }

    drawGateIndicators(ctx, w, h, state, sector) {
      if (state.mode !== "playing" || !sector.gates.length) return;
      const pad = 28;
      const zoom = C.WORLD.cameraZoom || 1;
      for (const gate of sector.gates) {
        const sx = (gate.x - state.camX) * zoom;
        const sy = (gate.y - state.camY) * zoom;
        if (sx >= 16 && sx <= w - 16 && sy >= 16 && sy <= h - 16) continue;

        const cx = w / 2;
        const cy = h / 2;
        const ang = Math.atan2(sy - cy, sx - cx);
        const rx = w / 2 - pad - 18;
        const ry = h / 2 - pad - 18;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const scale = Math.min(Math.abs(rx / (cos || 0.0001)), Math.abs(ry / (sin || 0.0001)));
        const ix = cx + cos * scale;
        const iy = cy + sin * scale;
        const distM = Math.round(Math.hypot(gate.x - state.player.x, gate.y - state.player.y));

        ctx.save();
        ctx.translate(ix, iy);
        ctx.fillStyle = "rgba(5, 16, 28, 0.82)";
        ctx.strokeStyle = gate.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-28, -11, 56, 22, 6) : ctx.rect(-28, -11, 56, 22);
        ctx.fill();
        ctx.stroke();

        ctx.font = "800 9px system-ui, Arial, sans-serif";
        ctx.fillStyle = gate.color;
        ctx.textAlign = "center";
        ctx.fillText(gate.targetSector, 0, -1);
        ctx.font = "600 8px ui-monospace, monospace";
        ctx.fillStyle = "#cde4f2";
        ctx.fillText(`${distM}m`, 0, 8);
        ctx.restore();
      }
    }

    drawAsteroids(ctx, sector, viewLeft, viewTop, viewRight, viewBottom, time) {
      const pal = sector.palette;
      for (const a of sector.asteroids) {
        if (
          a.x + a.radius < viewLeft - 40 ||
          a.x - a.radius > viewRight + 40 ||
          a.y + a.radius < viewTop - 40 ||
          a.y - a.radius > viewBottom + 40
        ) {
          continue;
        }
        ctx.save();
        ctx.translate(a.x, a.y);

        ctx.fillStyle = "rgba(3, 7, 16, 0.32)";
        ctx.beginPath();
        ctx.ellipse(a.radius * 0.16, a.radius * 0.2, a.radius * 1.04, a.radius * 0.96, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(a.angle + time * a.spin);

        const g = ctx.createRadialGradient(-a.radius * 0.36, -a.radius * 0.4, 2, 0, 0, a.radius * 1.18);
        g.addColorStop(0, a.tint > 0.5 ? pal.rockLight : pal.rockLightAlt);
        g.addColorStop(0.42, pal.rockMid);
        g.addColorStop(0.82, pal.rockDark);
        g.addColorStop(1, "rgba(4, 8, 18, 0.95)");
        ctx.fillStyle = g;
        ctx.beginPath();
        a.verts.forEach((v, idx) => {
          if (idx === 0) ctx.moveTo(v.x, v.y);
          else ctx.lineTo(v.x, v.y);
        });
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.clip();
        for (let i = 0; i < a.verts.length; i++) {
          const v0 = a.verts[i];
          const v1 = a.verts[(i + 1) % a.verts.length];
          const mx = (v0.x + v1.x) * 0.5;
          const my = (v0.y + v1.y) * 0.5;
          const facing = (-mx * 0.6 - my * 0.8) / Math.max(1, a.radius);
          ctx.fillStyle = facing > 0.04
            ? "rgba(255, 255, 255, " + Math.min(0.15, facing * 0.2).toFixed(3) + ")"
            : "rgba(2, 6, 16, " + Math.min(0.24, -facing * 0.28).toFixed(3) + ")";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(v0.x, v0.y);
          ctx.lineTo(v1.x, v1.y);
          ctx.closePath();
          ctx.fill();
        }

        for (const c of a.craters) {
          ctx.fillStyle = "rgba(6, 10, 20, 0.55)";
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.13)";
          ctx.lineWidth = Math.max(0.7, c.r * 0.22);
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r * 0.94, Math.PI * 0.95, Math.PI * 1.9);
          ctx.stroke();
        }

        ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
        ctx.lineWidth = Math.max(1.4, a.radius * 0.09);
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, a.radius - 1.8), Math.PI * 1.05, Math.PI * 1.72);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = pal.rockStroke;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        a.verts.forEach((v, idx) => {
          if (idx === 0) ctx.moveTo(v.x, v.y);
          else ctx.lineTo(v.x, v.y);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }

    drawSectorBackdrop(ctx, w, h, sector, camX, camY, time) {
      const nx = camX / C.WORLD.width - 0.5;
      const ny = camY / C.WORLD.height - 0.5;
      const unit = Math.min(w, h);
      ctx.save();

      if (sector.id === "A-1") {
        // Ringed ocean world in the Home Frontier sky
        const px = w * 0.8 - nx * 120;
        const py = h * 0.24 - ny * 80;
        const pr = unit * 0.24;

        const glow = ctx.createRadialGradient(px, py, pr * 0.85, px, py, pr * 1.48);
        glow.addColorStop(0, "rgba(74, 188, 232, 0.17)");
        glow.addColorStop(1, "rgba(74, 188, 232, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, pr * 1.48, 0, Math.PI * 2);
        ctx.fill();

        // Rear ring plane
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.34);
        const ringG = ctx.createLinearGradient(-pr * 1.8, 0, pr * 1.8, 0);
        ringG.addColorStop(0, "rgba(130, 214, 240, 0.05)");
        ringG.addColorStop(0.3, "rgba(160, 228, 250, 0.36)");
        ringG.addColorStop(0.55, "rgba(92, 170, 214, 0.18)");
        ringG.addColorStop(0.8, "rgba(190, 238, 255, 0.32)");
        ringG.addColorStop(1, "rgba(130, 214, 240, 0.04)");
        ctx.strokeStyle = ringG;
        ctx.lineWidth = pr * 0.11;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.72, pr * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(196, 240, 255, 0.28)";
        ctx.lineWidth = pr * 0.04;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.98, pr * 0.54, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Planet disc
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.clip();
        const pg = ctx.createRadialGradient(px - pr * 0.38, py - pr * 0.4, pr * 0.08, px, py, pr * 1.12);
        pg.addColorStop(0, "rgba(150, 226, 245, 0.86)");
        pg.addColorStop(0.38, "rgba(62, 140, 190, 0.76)");
        pg.addColorStop(0.76, "rgba(22, 66, 112, 0.72)");
        pg.addColorStop(1, "rgba(6, 22, 46, 0.74)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(214, 246, 255, 0.16)";
        ctx.lineWidth = pr * 0.075;
        for (let i = 0; i < 5; i++) {
          const byy = py - pr * 0.56 + i * pr * 0.28;
          ctx.beginPath();
          ctx.ellipse(px + (i % 2 ? pr * 0.1 : -pr * 0.08), byy, pr * 0.9, pr * 0.12, -0.12, 0, Math.PI);
          ctx.stroke();
        }
        const term = ctx.createLinearGradient(px - pr, py - pr * 0.4, px + pr, py + pr * 0.7);
        term.addColorStop(0, "rgba(0, 0, 0, 0)");
        term.addColorStop(0.55, "rgba(2, 8, 20, 0.2)");
        term.addColorStop(1, "rgba(2, 8, 20, 0.78)");
        ctx.fillStyle = term;
        ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
        ctx.restore();

        // Front ring arc
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.34);
        ctx.strokeStyle = "rgba(170, 232, 252, 0.34)";
        ctx.lineWidth = pr * 0.09;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.72, pr * 0.46, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = "rgba(190, 242, 255, 0.42)";
        ctx.lineWidth = Math.max(1.2, pr * 0.025);
        ctx.beginPath();
        ctx.arc(px, py, pr, Math.PI * 1.05, Math.PI * 1.68);
        ctx.stroke();

        // Small moon
        const mx = px - pr * 1.35;
        const my = py + pr * 0.95;
        const mg = ctx.createRadialGradient(mx - 5, my - 5, 1, mx, my, pr * 0.24);
        mg.addColorStop(0, "rgba(210, 238, 250, 0.8)");
        mg.addColorStop(0.6, "rgba(116, 158, 190, 0.55)");
        mg.addColorStop(1, "rgba(28, 50, 76, 0.5)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, pr * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(20, 42, 64, 0.36)";
        ctx.beginPath();
        ctx.arc(mx - pr * 0.05, my + pr * 0.04, pr * 0.045, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(mx + pr * 0.07, my - pr * 0.03, pr * 0.03, 0, Math.PI * 2);
        ctx.fill();
      } else if (sector.id === "A-2") {
        // Aurora ribbons across the Nebula Corridor
        for (let b = 0; b < 3; b++) {
          const yBase = h * (0.26 + b * 0.13) - ny * (50 + b * 16);
          const wave = Math.sin(time * 0.25 + b * 1.3) * 18;
          const rg = ctx.createLinearGradient(0, yBase - 40, w, yBase + 60);
          rg.addColorStop(0, "rgba(28, 190, 168, 0)");
          rg.addColorStop(0.32, "rgba(32, 204, 178, 0.11)");
          rg.addColorStop(0.62, "rgba(126, 104, 224, 0.1)");
          rg.addColorStop(1, "rgba(32, 204, 178, 0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(-40, yBase - 34 - nx * 70);
          ctx.quadraticCurveTo(w * 0.45, yBase - 82 + wave, w + 40, yBase - 18 - nx * 90);
          ctx.lineTo(w + 40, yBase + 6 - nx * 90);
          ctx.quadraticCurveTo(w * 0.45, yBase - 36 + wave, -40, yBase - 4 - nx * 70);
          ctx.closePath();
          ctx.fill();
        }

        // Teal gas giant with storm bands
        const px = w * 0.2 - nx * 90;
        const py = h * 0.78 - ny * 70;
        const pr = unit * 0.3;
        const glow = ctx.createRadialGradient(px, py, pr * 0.8, px, py, pr * 1.5);
        glow.addColorStop(0, "rgba(80, 210, 190, 0.15)");
        glow.addColorStop(1, "rgba(80, 210, 190, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, pr * 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.clip();
        const pg = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.05, px, py, pr * 1.15);
        pg.addColorStop(0, "rgba(126, 230, 214, 0.8)");
        pg.addColorStop(0.35, "rgba(38, 142, 152, 0.75)");
        pg.addColorStop(0.72, "rgba(42, 64, 142, 0.7)");
        pg.addColorStop(1, "rgba(10, 20, 54, 0.75)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 6; i++) {
          const yy = py - pr * 0.72 + i * pr * 0.26;
          ctx.fillStyle = i % 2 ? "rgba(186, 255, 240, 0.08)" : "rgba(90, 110, 230, 0.10)";
          ctx.beginPath();
          ctx.ellipse(px, yy, pr * 1.05, pr * 0.09, 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "rgba(190, 255, 244, 0.22)";
        ctx.beginPath();
        ctx.ellipse(px + pr * 0.22, py + pr * 0.1, pr * 0.26, pr * 0.15, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(22, 64, 92, 0.3)";
        ctx.beginPath();
        ctx.ellipse(px + pr * 0.22, py + pr * 0.1, pr * 0.14, pr * 0.07, -0.25, 0, Math.PI * 2);
        ctx.fill();
        const term = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
        term.addColorStop(0, "rgba(0,0,0,0)");
        term.addColorStop(1, "rgba(2, 8, 18, 0.75)");
        ctx.fillStyle = term;
        ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
        ctx.restore();

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(0.42);
        ctx.strokeStyle = "rgba(150, 240, 224, 0.26)";
        ctx.lineWidth = pr * 0.06;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.55, pr * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = "rgba(170, 250, 236, 0.38)";
        ctx.lineWidth = Math.max(1.2, pr * 0.022);
        ctx.beginPath();
        ctx.arc(px, py, pr, Math.PI * 1.12, Math.PI * 1.86);
        ctx.stroke();
      } else if (sector.id === "A-3") {
        // Apex Rift: accretion singularity
        const px = w * 0.74 - nx * 110;
        const py = h * 0.28 - ny * 70;
        const pr = unit * 0.145;

        const halo = ctx.createRadialGradient(px, py, pr * 0.4, px, py, pr * 3.4);
        halo.addColorStop(0, "rgba(255, 96, 70, 0.20)");
        halo.addColorStop(0.45, "rgba(210, 54, 64, 0.09)");
        halo.addColorStop(1, "rgba(160, 30, 60, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, pr * 3.4, 0, Math.PI * 2);
        ctx.fill();

        const diskG = ctx.createLinearGradient(px - pr * 2.4, py, px + pr * 2.4, py);
        diskG.addColorStop(0, "rgba(255, 150, 60, 0.05)");
        diskG.addColorStop(0.28, "rgba(255, 122, 58, 0.46)");
        diskG.addColorStop(0.5, "rgba(255, 226, 160, 0.78)");
        diskG.addColorStop(0.72, "rgba(255, 100, 72, 0.46)");
        diskG.addColorStop(1, "rgba(255, 90, 60, 0.05)");
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.26 + Math.sin(time * 0.18) * 0.04);
        ctx.strokeStyle = diskG;
        ctx.lineWidth = pr * 0.32;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 2.05, pr * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 220, 170, 0.62)";
        ctx.lineWidth = pr * 0.07;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.62, pr * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 146, 86, 0.34)";
        ctx.lineWidth = pr * 0.11;
        ctx.beginPath();
        ctx.arc(0, 0, pr * 1.09, 0.25, Math.PI - 0.25);
        ctx.stroke();
        ctx.restore();

        const core = ctx.createRadialGradient(px, py, pr * 0.25, px, py, pr);
        core.addColorStop(0, "rgba(2, 2, 8, 0.98)");
        core.addColorStop(0.72, "rgba(8, 4, 14, 0.96)");
        core.addColorStop(0.9, "rgba(96, 20, 34, 0.85)");
        core.addColorStop(1, "rgba(255, 118, 74, 0.55)");
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(190, 120, 255, 0.24)";
        ctx.lineWidth = Math.max(1.4, pr * 0.05);
        ctx.beginPath();
        ctx.arc(px, py, pr * 1.055, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 126, 80, 0.14)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, pr * 2.8, -0.7, 0.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, pr * 3.05, 2.1, 3.4);
        ctx.stroke();
      } else if (sector.id === "RIFT") {
        // Rift Trials: unstable violet singularity with orbiting portal rings
        const px = w * 0.5 - nx * 150;
        const py = h * 0.46 - ny * 120;
        const pr = unit * 0.16;
        const pulse = 1 + Math.sin(time * 0.9) * 0.035;

        const halo = ctx.createRadialGradient(px, py, pr * 0.45, px, py, pr * 3.2);
        halo.addColorStop(0, "rgba(196, 132, 255, 0.24)");
        halo.addColorStop(0.45, "rgba(120, 66, 220, 0.11)");
        halo.addColorStop(1, "rgba(70, 30, 160, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, pr * 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(time * 0.045);
        for (let i = 0; i < 3; i++) {
          const rr = pr * (1.5 + i * 0.52);
          ctx.strokeStyle = i === 1 ? "rgba(120, 220, 255, 0.26)" : "rgba(208, 150, 255, 0.22)";
          ctx.lineWidth = Math.max(1.2, pr * (0.05 - i * 0.008));
          ctx.setLineDash(i === 1 ? [pr * 0.34, pr * 0.22] : []);
          ctx.beginPath();
          ctx.ellipse(0, 0, rr * 1.22, rr * 0.48, i * 0.6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();

        const core = ctx.createRadialGradient(px, py, pr * 0.1, px, py, pr * pulse);
        core.addColorStop(0, "rgba(4, 2, 12, 0.98)");
        core.addColorStop(0.62, "rgba(20, 8, 46, 0.95)");
        core.addColorStop(0.88, "rgba(112, 52, 200, 0.78)");
        core.addColorStop(1, "rgba(224, 172, 255, 0.42)");
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(px, py, pr * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(232, 200, 255, 0.35)";
        ctx.lineWidth = Math.max(1, pr * 0.025);
        ctx.beginPath();
        ctx.arc(px, py, pr * 1.08 * pulse, Math.PI * 1.1, Math.PI * 1.72);
        ctx.stroke();

        for (let i = 0; i < 7; i++) {
          const ang = (i / 7) * Math.PI * 2 + time * 0.11;
          const dist = pr * (2.05 + (i % 3) * 0.24);
          const sx = px + Math.cos(ang) * dist * 1.18;
          const sy = py + Math.sin(ang) * dist * 0.52;
          const sz = pr * (0.045 + (i % 2) * 0.025);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang * 1.4);
          ctx.fillStyle = i % 2 === 0 ? "rgba(214, 166, 255, 0.55)" : "rgba(122, 226, 255, 0.48)";
          ctx.beginPath();
          ctx.moveTo(0, -sz * 1.8);
          ctx.lineTo(sz * 0.85, 0);
          ctx.lineTo(0, sz * 1.8);
          ctx.lineTo(-sz * 0.85, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (sector.id === "A-5") {
        // Cinder Reach: eclipsed solar forge with a corona ring of fire
        const px = w * 0.72 - nx * 110;
        const py = h * 0.3 - ny * 70;
        const pr = unit * 0.2;
        const pulse = 1 + Math.sin(time * 0.8) * 0.025;

        const halo = ctx.createRadialGradient(px, py, pr * 0.5, px, py, pr * 3.6);
        halo.addColorStop(0, "rgba(255, 176, 78, 0.26)");
        halo.addColorStop(0.4, "rgba(255, 112, 44, 0.12)");
        halo.addColorStop(0.74, "rgba(188, 56, 24, 0.06)");
        halo.addColorStop(1, "rgba(150, 40, 16, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, pr * 3.6, 0, Math.PI * 2);
        ctx.fill();

        // Rotating solar rays
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(time * 0.05);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const len = pr * (1.55 + ((i * 37) % 5) * 0.11 + Math.sin(time * 0.7 + i) * 0.08);
          const half = pr * 0.09;
          ctx.fillStyle = i % 3 === 0 ? "rgba(255, 214, 138, 0.16)" : "rgba(255, 132, 52, 0.13)";
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * pr * 0.92, Math.sin(a) * pr * 0.92);
          ctx.lineTo(Math.cos(a - half) * len, Math.sin(a - half) * len);
          ctx.lineTo(Math.cos(a + half) * len, Math.sin(a + half) * len);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Glowing stellar surface
        const surface = ctx.createRadialGradient(px - pr * 0.12, py - pr * 0.14, pr * 0.08, px, py, pr * 1.05);
        surface.addColorStop(0, "rgba(255, 250, 226, 0.98)");
        surface.addColorStop(0.34, "rgba(255, 214, 130, 0.96)");
        surface.addColorStop(0.64, "rgba(255, 142, 58, 0.92)");
        surface.addColorStop(0.86, "rgba(210, 76, 28, 0.86)");
        surface.addColorStop(1, "rgba(110, 30, 12, 0.72)");
        ctx.fillStyle = surface;
        ctx.beginPath();
        ctx.arc(px, py, pr * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Dark eclipse disc carving a burning crescent
        const darkX = px + pr * 0.3;
        const darkY = py + pr * 0.12;
        const dark = ctx.createRadialGradient(darkX, darkY, pr * 0.12, darkX, darkY, pr * 0.98);
        dark.addColorStop(0, "rgba(8, 4, 3, 0.99)");
        dark.addColorStop(0.72, "rgba(18, 8, 4, 0.98)");
        dark.addColorStop(1, "rgba(40, 14, 6, 0.9)");
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.arc(darkX, darkY, pr * 0.94 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Corona rim on the exposed crescent
        ctx.strokeStyle = "rgba(255, 236, 188, 0.62)";
        ctx.lineWidth = Math.max(1.4, pr * 0.032);
        ctx.beginPath();
        ctx.arc(px, py, pr * pulse, Math.PI * 0.72, Math.PI * 1.72);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 148, 68, 0.35)";
        ctx.lineWidth = Math.max(1, pr * 0.02);
        ctx.beginPath();
        ctx.arc(px, py, pr * 1.12 * pulse, Math.PI * 0.82, Math.PI * 1.62);
        ctx.stroke();

        // Drifting forge sparks
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2 + time * (0.16 + (i % 3) * 0.04);
          const dist = pr * (1.45 + ((i * 29) % 5) * 0.2);
          const sx = px + Math.cos(a) * dist;
          const sy = py + Math.sin(a) * dist * 0.72;
          const sz = pr * (0.024 + (i % 3) * 0.012);
          ctx.fillStyle = i % 2 === 0 ? "rgba(255, 224, 156, 0.6)" : "rgba(255, 128, 56, 0.55)";
          ctx.beginPath();
          ctx.arc(sx, sy, sz, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (sector.id === "A-6") {
        // Void Graveyard: collapsed dead star ringed by a violet gravity halo
        const px = w * 0.72 - nx * 120;
        const py = h * 0.3 - ny * 75;
        const pr = unit * 0.17;
        const pulse = 1 + Math.sin(time * 0.7) * 0.03;

        const halo = ctx.createRadialGradient(px, py, pr * 0.35, px, py, pr * 3.8);
        halo.addColorStop(0, "rgba(180, 140, 255, 0.26)");
        halo.addColorStop(0.4, "rgba(108, 72, 214, 0.12)");
        halo.addColorStop(0.72, "rgba(58, 32, 140, 0.06)");
        halo.addColorStop(1, "rgba(30, 12, 80, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, pr * 3.8, 0, Math.PI * 2);
        ctx.fill();

        // Tilted accretion disk
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.3);
        const ringG = ctx.createLinearGradient(-pr * 2.5, 0, pr * 2.5, 0);
        ringG.addColorStop(0, "rgba(196, 144, 255, 0.05)");
        ringG.addColorStop(0.3, "rgba(208, 164, 255, 0.42)");
        ringG.addColorStop(0.5, "rgba(120, 88, 255, 0.5)");
        ringG.addColorStop(0.72, "rgba(180, 132, 255, 0.34)");
        ringG.addColorStop(1, "rgba(196, 144, 255, 0.04)");
        ctx.strokeStyle = ringG;
        ctx.lineWidth = pr * 0.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 2.05, pr * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(226, 206, 255, 0.42)";
        ctx.lineWidth = pr * 0.045;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.58, pr * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Dead star core
        const core = ctx.createRadialGradient(px - pr * 0.22, py - pr * 0.24, pr * 0.05, px, py, pr * pulse);
        core.addColorStop(0, "rgba(42, 26, 86, 0.98)");
        core.addColorStop(0.55, "rgba(18, 10, 40, 0.99)");
        core.addColorStop(0.86, "rgba(8, 4, 20, 1)");
        core.addColorStop(1, "rgba(168, 124, 255, 0.6)");
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(px, py, pr * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(226, 204, 255, 0.42)";
        ctx.lineWidth = Math.max(1.2, pr * 0.028);
        ctx.beginPath();
        ctx.arc(px, py, pr * pulse * 1.03, Math.PI * 0.78, Math.PI * 1.66);
        ctx.stroke();

        // Orbiting grave shards
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + time * (0.05 + (i % 3) * 0.012) + i * 0.41;
          const dist = pr * (1.42 + ((i * 31) % 7) * 0.11);
          const sx = px + Math.cos(ang) * dist * 1.08;
          const sy = py + Math.sin(ang) * dist * 0.56 - pr * 0.04;
          const sz = pr * (0.04 + (i % 4) * 0.018);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang * 1.5 + i);
          ctx.fillStyle = i % 3 === 0 ? "rgba(206, 176, 255, 0.6)" : i % 3 === 1 ? "rgba(122, 214, 255, 0.45)" : "rgba(110, 84, 160, 0.6)";
          ctx.strokeStyle = "rgba(226, 210, 255, 0.36)";
          ctx.lineWidth = 0.9;
          tracePoly(ctx, [[0, -sz * 1.9], [sz * 0.9, -sz * 0.2], [sz * 0.4, sz * 1.5], [-sz * 0.7, sz * 0.8], [-sz * 0.85, -sz * 0.35]]);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Distant dead moon
        const mx = px - pr * 1.58;
        const my = py + pr * 1.12;
        const mg = ctx.createRadialGradient(mx - 5, my - 5, 1, mx, my, pr * 0.24);
        mg.addColorStop(0, "rgba(192, 168, 242, 0.72)");
        mg.addColorStop(0.58, "rgba(84, 62, 140, 0.55)");
        mg.addColorStop(1, "rgba(22, 12, 48, 0.55)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, pr * 0.16 * pulse, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Shard Belt: shattered crystal world with a molten amber core
        const px = w * 0.78 - nx * 110;
        const py = h * 0.72 - ny * 70;
        const pr = unit * 0.2;
        const breathe = 1 + Math.sin(time * 0.55) * 0.03;

        // Outer jade and amber haze
        const haze = ctx.createRadialGradient(px, py, pr * 0.7, px, py, pr * 2.25);
        haze.addColorStop(0, "rgba(84, 224, 168, 0.16)");
        haze.addColorStop(0.5, "rgba(128, 214, 96, 0.08)");
        haze.addColorStop(1, "rgba(84, 224, 168, 0)");
        ctx.fillStyle = haze;
        ctx.beginPath();
        ctx.arc(px, py, pr * 2.25, 0, Math.PI * 2);
        ctx.fill();

        // Rear debris ring
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.28);
        const ringG = ctx.createLinearGradient(-pr * 2.2, 0, pr * 2.2, 0);
        ringG.addColorStop(0, "rgba(140, 255, 196, 0.04)");
        ringG.addColorStop(0.28, "rgba(150, 240, 190, 0.24)");
        ringG.addColorStop(0.52, "rgba(255, 208, 110, 0.24)");
        ringG.addColorStop(0.78, "rgba(150, 240, 190, 0.18)");
        ringG.addColorStop(1, "rgba(140, 255, 196, 0.04)");
        ctx.strokeStyle = ringG;
        ctx.lineWidth = pr * 0.16;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.92, pr * 0.46, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(190, 255, 220, 0.2)";
        ctx.lineWidth = pr * 0.035;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 2.22, pr * 0.56, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Glowing molten interior
        const core = ctx.createRadialGradient(px - pr * 0.1, py + pr * 0.08, pr * 0.05, px, py, pr * 1.02);
        core.addColorStop(0, "rgba(255, 244, 200, 0.96)");
        core.addColorStop(0.28, "rgba(255, 190, 84, 0.9)");
        core.addColorStop(0.58, "rgba(210, 116, 38, 0.78)");
        core.addColorStop(0.85, "rgba(66, 40, 18, 0.8)");
        core.addColorStop(1, "rgba(10, 26, 22, 0.85)");
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();

        // Fractured crystal crust plates clipped to the planet disc
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.clip();
        const plates = [
          [[-1.0, -0.86], [-0.1, -1.02], [0.24, -0.52], [-0.34, -0.16], [-0.72, -0.44]],
          [[0.12, -1.02], [0.86, -0.72], [0.62, -0.2], [0.18, -0.32]],
          [[0.9, -0.6], [1.04, 0.14], [0.56, 0.36], [0.5, -0.22]],
          [[0.52, 0.36], [0.86, 0.72], [0.2, 0.94], [0.02, 0.44], [0.28, 0.26]],
          [[-0.02, 0.96], [-0.62, 0.82], [-0.5, 0.3], [-0.14, 0.34]],
          [[-0.84, 0.7], [-1.02, 0.04], [-0.66, -0.12], [-0.42, 0.26], [-0.56, 0.56]],
          [[-0.68, -0.24], [-0.24, -0.14], [-0.18, 0.22], [-0.46, 0.24]],
          [[0.26, -0.1], [0.52, -0.14], [0.46, 0.24], [0.16, 0.2]]
        ];
        for (let i = 0; i < plates.length; i++) {
          const plate = plates[i];
          const pg = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
          if (i % 2 === 0) {
            pg.addColorStop(0, "rgba(104, 196, 156, 0.94)");
            pg.addColorStop(0.5, "rgba(38, 108, 88, 0.94)");
            pg.addColorStop(1, "rgba(12, 46, 42, 0.96)");
          } else {
            pg.addColorStop(0, "rgba(138, 212, 152, 0.94)");
            pg.addColorStop(0.5, "rgba(52, 122, 84, 0.94)");
            pg.addColorStop(1, "rgba(16, 50, 38, 0.96)");
          }
          ctx.fillStyle = pg;
          ctx.strokeStyle = "rgba(206, 255, 222, 0.28)";
          ctx.lineWidth = Math.max(0.9, pr * 0.018);
          ctx.beginPath();
          ctx.moveTo(px + plate[0][0] * pr, py + plate[0][1] * pr);
          for (let k = 1; k < plate.length; k++) {
            ctx.lineTo(px + plate[k][0] * pr, py + plate[k][1] * pr);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Glowing fissures between crust plates
        ctx.strokeStyle = "rgba(255, 216, 130, " + (0.42 + 0.16 * Math.sin(time * 0.8)).toFixed(3) + ")";
        ctx.lineWidth = Math.max(1, pr * 0.03);
        ctx.beginPath();
        ctx.moveTo(px - pr * 0.72, py - pr * 0.44);
        ctx.lineTo(px - pr * 0.34, py - pr * 0.16);
        ctx.lineTo(px + pr * 0.24, py - pr * 0.52);
        ctx.moveTo(px - pr * 0.34, py - pr * 0.16);
        ctx.lineTo(px - pr * 0.18, py + pr * 0.22);
        ctx.lineTo(px + pr * 0.02, py + pr * 0.44);
        ctx.moveTo(px + pr * 0.24, py - pr * 0.52);
        ctx.lineTo(px + pr * 0.5, py - pr * 0.22);
        ctx.stroke();

        // Terminator shade
        const term = ctx.createLinearGradient(px - pr * 0.6, py - pr, px + pr, py + pr);
        term.addColorStop(0, "rgba(0, 0, 0, 0)");
        term.addColorStop(0.5, "rgba(2, 10, 12, 0.1)");
        term.addColorStop(1, "rgba(2, 8, 10, 0.72)");
        ctx.fillStyle = term;
        ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
        ctx.restore();

        // Rim light
        ctx.strokeStyle = "rgba(190, 255, 218, 0.42)";
        ctx.lineWidth = Math.max(1.2, pr * 0.024);
        ctx.beginPath();
        ctx.arc(px, py, pr, Math.PI * 1.04, Math.PI * 1.7);
        ctx.stroke();

        // Front debris ring arc
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.28);
        ctx.strokeStyle = "rgba(164, 248, 202, 0.26)";
        ctx.lineWidth = pr * 0.12;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.92, pr * 0.46, 0, 0, Math.PI);
        ctx.stroke();
        ctx.restore();

        // Orbiting crystal shards
        for (let i = 0; i < 11; i++) {
          const ang = (i / 11) * Math.PI * 2 + time * (0.025 + (i % 3) * 0.006) + i * 0.37;
          const dist = pr * (1.34 + (((i * 37) % 10) / 10) * 0.62);
          const sx = px + Math.cos(ang) * dist * 1.06;
          const sy = py + Math.sin(ang) * dist * 0.55 - pr * 0.05;
          const sz = pr * (0.055 + (((i * 13) % 7) / 7) * 0.075);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang * 1.7 + i);
          ctx.fillStyle = i % 3 === 0 ? "rgba(255, 208, 120, 0.62)" : "rgba(120, 226, 174, 0.56)";
          ctx.strokeStyle = "rgba(214, 255, 228, 0.42)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, -sz * 1.7);
          ctx.lineTo(sz * 0.8, -sz * 0.2);
          ctx.lineTo(sz * 0.35, sz * 1.45);
          ctx.lineTo(-sz * 0.65, sz * 0.8);
          ctx.lineTo(-sz * 0.8, -sz * 0.35);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Small pale crystal moon
        const mx = px - pr * 1.5;
        const my = py - pr * 1.06;
        const mg = ctx.createRadialGradient(mx - 4, my - 4, 1, mx, my, pr * 0.22);
        mg.addColorStop(0, "rgba(226, 255, 238, 0.82)");
        mg.addColorStop(0.55, "rgba(128, 190, 166, 0.58)");
        mg.addColorStop(1, "rgba(32, 62, 58, 0.5)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, pr * 0.17 * breathe, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawAmbientMotes(ctx, w, h, sector, camX, camY, time) {
      const id = sector.id;
      const count = 26;
      ctx.save();
      for (let i = 0; i < count; i++) {
        const seed = (i * 7919 + (id === "A-2" ? 131 : id === "A-3" ? 257 : id === "A-4" ? 389 : id === "A-5" ? 613 : id === "A-6" ? 811 : id === "RIFT" ? 523 : 17)) % 1000;
        const rx = ((seed * 37) % 100) / 100;
        const ry = ((seed * 61 + 13) % 100) / 100;
        const ph = (seed % 31) * 0.21;
        let x;
        let y;
        let size;
        let color;
        let alpha;
        if (id === "A-1") {
          const drift = time * (6 + (seed % 5) * 2);
          x = ((((rx * (w + 80) + drift - camX * 0.16) % (w + 80)) + (w + 80)) % (w + 80)) - 40;
          y = ((((ry * (h + 60) - drift * 0.35 - camY * 0.12) % (h + 60)) + (h + 60)) % (h + 60)) - 30;
          size = 0.8 + (seed % 4) * 0.35;
          color = i % 3 === 0 ? "#bff4ff" : "#89c9e8";
          alpha = 0.08 + 0.12 * Math.abs(Math.sin(time * 0.9 + ph));
        } else if (id === "A-2") {
          const drift = time * (9 + (seed % 6) * 2);
          x = ((((rx * (w + 100) + drift * 0.6 - camX * 0.2) % (w + 100)) + (w + 100)) % (w + 100)) - 50;
          y = ((((ry * (h + 80) - drift - camY * 0.16) % (h + 80)) + (h + 80)) % (h + 80)) - 40;
          size = 1.1 + (seed % 4) * 0.5;
          color = i % 2 === 0 ? "#7cf5df" : "#b79cff";
          alpha = 0.1 + 0.16 * Math.abs(Math.sin(time * 1.2 + ph));
        } else if (id === "A-3") {
          const drift = time * (14 + (seed % 7) * 3);
          x = ((((rx * (w + 100) + Math.sin(time * 0.5 + ph) * 24 - camX * 0.22) % (w + 100)) + (w + 100)) % (w + 100)) - 50;
          y = ((((ry * (h + 90) - drift - camY * 0.18) % (h + 90)) + (h + 90)) % (h + 90)) - 45;
          size = 1.0 + (seed % 4) * 0.45;
          color = i % 3 === 0 ? "#ffd08a" : i % 3 === 1 ? "#ff7d58" : "#ff5c77";
          alpha = 0.1 + 0.2 * Math.abs(Math.sin(time * 2.1 + ph));
        } else if (id === "A-5") {
          const drift = time * (12 + (seed % 6) * 3);
          x = ((((rx * (w + 100) + Math.sin(time * 0.8 + ph) * 24 - camX * 0.18) % (w + 100)) + (w + 100)) % (w + 100)) - 50;
          y = ((((ry * (h + 110) - drift - camY * 0.16) % (h + 110)) + (h + 110)) % (h + 110)) - 55;
          size = 0.85 + (seed % 4) * 0.5;
          color = i % 3 === 0 ? "#ffe2a0" : i % 3 === 1 ? "#ff9b54" : "#ff6e3a";
          alpha = 0.12 + 0.22 * Math.abs(Math.sin(time * 2.2 + ph));
        } else if (id === "A-6") {
          const drift = time * (8 + (seed % 6) * 3);
          x = ((((rx * (w + 110) + Math.sin(time * 0.6 + ph) * 30 - camX * 0.2) % (w + 110)) + (w + 110)) % (w + 110)) - 55;
          y = ((((ry * (h + 100) - drift - camY * 0.17) % (h + 100)) + (h + 100)) % (h + 100)) - 50;
          size = 0.85 + (seed % 4) * 0.5;
          color = i % 3 === 0 ? "#e6d6ff" : i % 3 === 1 ? "#b48cff" : "#7fdcff";
          alpha = 0.12 + 0.22 * Math.abs(Math.sin(time * 1.8 + ph));
        } else if (id === "RIFT") {
          const drift = time * (10 + (seed % 6) * 3);
          x = ((((rx * (w + 100) + drift - camX * 0.2) % (w + 100)) + (w + 100)) % (w + 100)) - 50;
          y = ((((ry * (h + 90) - drift * 0.8 - camY * 0.16) % (h + 90)) + (h + 90)) % (h + 90)) - 45;
          size = 0.9 + (seed % 4) * 0.45;
          color = i % 3 === 0 ? "#e0b8ff" : i % 3 === 1 ? "#8fe6ff" : "#c58cff";
          alpha = 0.12 + 0.2 * Math.abs(Math.sin(time * 1.9 + ph));
        } else {
          const drift = time * (8 + (seed % 5) * 3);
          x = ((((rx * (w + 100) + drift * 0.55 + Math.sin(time * 0.7 + ph) * 18 - camX * 0.18) % (w + 100)) + (w + 100)) % (w + 100)) - 50;
          y = ((((ry * (h + 90) - drift - camY * 0.15) % (h + 90)) + (h + 90)) % (h + 90)) - 45;
          size = 0.9 + (seed % 4) * 0.5;
          color = i % 3 === 0 ? "#ffd68a" : i % 3 === 1 ? "#9cffca" : "#d6fff0";
          alpha = 0.1 + 0.18 * Math.abs(Math.sin(time * 1.6 + ph));
        }
        if (alpha < 0.04) continue;
        if (id !== "A-1") {
          ctx.globalAlpha = alpha * 0.35;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, size * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawHazards(ctx, state, time) {
      const list = state.hazards || [];
      for (const h of list) {
        if (h.kind === "meteor") {
          const pulse = 0.5 + 0.5 * Math.sin(time * 15 + h.tx * 0.08);
          const size = Math.max(6, h.size || 12);
          ctx.save();
          ctx.globalAlpha = 0.14 + pulse * 0.1;
          ctx.fillStyle = h.color;
          ctx.beginPath();
          ctx.arc(h.tx, h.ty, size * 3.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = withAlpha(h.color, 0.55 + pulse * 0.32);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(h.tx, h.ty, size * 2.35 * (1 + 0.1 * pulse), 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = withAlpha(h.accent, 0.55);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(h.tx - size * 2.9, h.ty);
          ctx.lineTo(h.tx - size * 1.7, h.ty);
          ctx.moveTo(h.tx + size * 1.7, h.ty);
          ctx.lineTo(h.tx + size * 2.9, h.ty);
          ctx.moveTo(h.tx, h.ty - size * 2.9);
          ctx.lineTo(h.tx, h.ty - size * 1.7);
          ctx.moveTo(h.tx, h.ty + size * 1.7);
          ctx.lineTo(h.tx, h.ty + size * 2.9);
          ctx.stroke();

          const ang = Math.atan2(h.ty - h.sy, h.tx - h.sx);
          ctx.strokeStyle = withAlpha(h.color, 0.3);
          ctx.lineWidth = 2.2;
          ctx.setLineDash([9, 7]);
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(h.x + Math.cos(ang) * 78, h.y + Math.sin(ang) * 78);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(ang + Math.PI / 2);
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = h.color;
          ctx.beginPath();
          ctx.arc(0, 0, size * 2.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          const rock = ctx.createLinearGradient(-size, -size, size, size);
          rock.addColorStop(0, h.accent);
          rock.addColorStop(0.45, h.color);
          rock.addColorStop(1, "#4a2214");
          ctx.fillStyle = rock;
          ctx.strokeStyle = "#ffe2bd";
          ctx.lineWidth = 1;
          tracePoly(ctx, [
            [0, -size * 1.35],
            [size * 0.92, -size * 0.35],
            [size * 0.72, size * 0.8],
            [0, size * 1.25],
            [-size * 0.78, size * 0.72],
            [-size * 0.95, -size * 0.28]
          ]);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "rgba(50, 18, 8, 0.55)";
          ctx.beginPath();
          ctx.arc(-size * 0.22, size * 0.12, size * 0.24, 0, Math.PI * 2);
          ctx.arc(size * 0.3, -size * 0.28, size * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.restore();
        } else if (h.kind === "ion") {
          const pulse = 0.5 + 0.5 * Math.sin(time * 18 + h.x * 0.05);
          const radius = Math.max(20, h.radius || 58);
          ctx.save();
          ctx.globalAlpha = 0.12 + pulse * 0.08;
          ctx.fillStyle = h.color;
          ctx.beginPath();
          ctx.arc(h.x, h.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = withAlpha(h.color, 0.5 + pulse * 0.35);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(h.x, h.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = withAlpha(h.accent, 0.75);
          ctx.lineWidth = 1.4;
          for (let i = 0; i < 6; i++) {
            const a = time * 1.6 + (i / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(h.x, h.y, radius * (0.58 + 0.22 * pulse), a, a + 0.44);
            ctx.stroke();
          }
          ctx.strokeStyle = withAlpha(h.accent, 0.45 + pulse * 0.3);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(h.x, h.y - radius * 1.7);
          ctx.lineTo(h.x - 5, h.y - radius * 0.6);
          ctx.lineTo(h.x + 5, h.y - radius * 0.1);
          ctx.lineTo(h.x, h.y + radius * 0.15);
          ctx.stroke();
          ctx.restore();
        } else if (h.kind === "flare") {
          const radius = Math.max(24, h.radius || 70);
          const fuse = Math.max(0.001, h.maxLife || 1.05);
          const t = Math.max(0, Math.min(1, h.life / fuse));
          const pulse = 0.5 + 0.5 * Math.sin(time * 14 + h.x * 0.05);
          ctx.save();
          ctx.globalAlpha = 0.12 + (1 - t) * 0.16 + pulse * 0.05;
          ctx.fillStyle = h.color;
          ctx.beginPath();
          ctx.arc(h.x, h.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = withAlpha(h.color, 0.55 + pulse * 0.35);
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(h.x, h.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = withAlpha(h.accent, 0.78);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(h.x, h.y, radius * (0.24 + 0.76 * t), 0, Math.PI * 2);
          ctx.stroke();
          // Targeting ticks around the flare zone
          ctx.strokeStyle = withAlpha(h.accent, 0.7);
          ctx.lineWidth = 1.4;
          for (let i = 0; i < 4; i++) {
            const a = Math.PI / 4 + (i * Math.PI) / 2;
            const r0 = radius * 1.08;
            const r1 = radius * 1.26;
            ctx.beginPath();
            ctx.moveTo(h.x + Math.cos(a) * r0, h.y + Math.sin(a) * r0);
            ctx.lineTo(h.x + Math.cos(a) * r1, h.y + Math.sin(a) * r1);
            ctx.stroke();
          }
          // Rotating sun glyph in the center
          ctx.translate(h.x, h.y);
          ctx.rotate(time * 1.6);
          ctx.fillStyle = withAlpha(h.accent, 0.55 + pulse * 0.35);
          ctx.beginPath();
          ctx.arc(0, 0, 4.5 + (1 - t) * 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = withAlpha(h.color, 0.7);
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
            ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
            ctx.stroke();
          }
          ctx.restore();
        } else if (h.kind === "void") {
          const radius = Math.max(30, h.radius || 70);
          const fuse = Math.max(0.001, h.maxLife || 1.1);
          const t = Math.max(0, Math.min(1, h.life / fuse));
          const pulse = 0.5 + 0.5 * Math.sin(time * 12 + h.x * 0.05);
          const pullR = radius * 3.2;
          ctx.save();
          ctx.globalAlpha = 0.1 + (1 - t) * 0.1 + pulse * 0.04;
          ctx.fillStyle = h.color;
          ctx.beginPath();
          ctx.arc(h.x, h.y, pullR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = withAlpha(h.accent, 0.28 + pulse * 0.2);
          ctx.lineWidth = 1.2;
          ctx.setLineDash([12, 14]);
          for (let i = 0; i < 3; i++) {
            const rr = pullR * (0.42 + i * 0.23) * (0.7 + 0.3 * t);
            ctx.lineDashOffset = time * (80 + i * 30);
            ctx.beginPath();
            ctx.arc(h.x, h.y, rr, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = "rgba(8, 3, 20, 0.92)";
          ctx.beginPath();
          ctx.arc(h.x, h.y, radius * (0.3 + 0.5 * t), 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = withAlpha(h.color, 0.7 + pulse * 0.3);
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(h.x, h.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = withAlpha(h.accent, 0.85);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(h.x, h.y, radius * (0.55 + 0.4 * t), time * 2.2, time * 2.2 + Math.PI * 1.2);
          ctx.stroke();
          ctx.strokeStyle = withAlpha(h.color, 0.55);
          ctx.lineWidth = 1.3;
          for (let i = 0; i < 3; i++) {
            const a = time * 1.4 + (i / 3) * Math.PI * 2;
            const r0 = radius * 1.65;
            const r1 = radius * 2.35;
            ctx.beginPath();
            ctx.moveTo(h.x + Math.cos(a) * r0, h.y + Math.sin(a) * r0);
            ctx.lineTo(h.x + Math.cos(a + 0.5) * r1, h.y + Math.sin(a + 0.5) * r1);
            ctx.stroke();
          }
          ctx.restore();
        } else if (h.kind === "shard") {
          const size = Math.max(4, h.radius || 7);
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(h.angle + Math.PI / 2);
          ctx.globalAlpha = 0.24;
          ctx.fillStyle = h.color;
          ctx.beginPath();
          ctx.arc(0, 0, size * 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.fillStyle = withAlpha(h.color, 0.86);
          ctx.strokeStyle = h.accent;
          ctx.lineWidth = 1.1;
          tracePoly(ctx, [
            [0, -size * 1.7],
            [size * 0.72, -size * 0.1],
            [size * 0.42, size * 1.35],
            [-size * 0.42, size * 1.35],
            [-size * 0.72, -size * 0.1]
          ]);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(0, -size * 1.25);
          ctx.lineTo(0, size * 0.9);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    renderWorld(ctx, w, h, state) {
      const inRift = !!(state.rift && state.rift.active);
      const sector = inRift ? C.RIFT_ARENA : C.getSector(state.sectorId);
      const pal = sector.palette;
      const camX = state.camX;
      const camY = state.camY;
      const time = state.time;

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bg.addColorStop(0, pal.bgCenter);
      bg.addColorStop(0.55, pal.bgMid);
      bg.addColorStop(1, pal.bgEdge);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      this.drawSectorBackdrop(ctx, w, h, sector, camX, camY, time);

      for (const s of this.stars) {
        const sx = (((s.x - camX * s.parallax) % w) + w) % w;
        const sy = (((s.y - camY * s.parallax) % h) + h) % h;
        const tw = Math.sin(time * 2.2 + s.phase);
        const twinkle = 0.72 + tw * 0.28;
        ctx.globalAlpha = s.baseAlpha * twinkle;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.parallax > 0.4 && s.r > 1.75) {
          ctx.globalAlpha = s.baseAlpha * Math.max(0, tw) * 0.55;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sx - s.r * 3.2, sy);
          ctx.lineTo(sx + s.r * 3.2, sy);
          ctx.moveTo(sx, sy - s.r * 3.2);
          ctx.lineTo(sx, sy + s.r * 3.2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      this.drawAmbientMotes(ctx, w, h, sector, camX, camY, time);

      const zoom = C.WORLD.cameraZoom || 1;
      const viewWWorld = w / zoom;
      const viewHWorld = h / zoom;
      ctx.save();
      ctx.scale(zoom, zoom);
      ctx.translate(-camX, -camY);

      const viewLeft = camX;
      const viewTop = camY;
      const viewRight = camX + viewWWorld;
      const viewBottom = camY + viewHWorld;

      for (const n of pal.nebulae) {
        if (n.x + n.rx < viewLeft || n.x - n.rx > viewRight || n.y + n.ry < viewTop || n.y - n.ry > viewBottom) {
          continue;
        }
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.scale(1, n.ry / n.rx);
        const ng = ctx.createRadialGradient(0, 0, 20, 0, 0, n.rx);
        ng.addColorStop(0, n.color);
        ng.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(0, 0, n.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, n.rx * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const gridSize = 240;
      const gxStart = Math.max(0, Math.floor(viewLeft / gridSize) * gridSize);
      const gyStart = Math.max(0, Math.floor(viewTop / gridSize) * gridSize);
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = gxStart; x <= Math.min(C.WORLD.width, viewRight + gridSize); x += gridSize) {
        ctx.moveTo(x, Math.max(0, viewTop));
        ctx.lineTo(x, Math.min(C.WORLD.height, viewBottom));
      }
      for (let y = gyStart; y <= Math.min(C.WORLD.height, viewBottom + gridSize); y += gridSize) {
        ctx.moveTo(Math.max(0, viewLeft), y);
        ctx.lineTo(Math.min(C.WORLD.width, viewRight), y);
      }
      ctx.stroke();

      // Major grid lines every 960px
      const majorSize = gridSize * 4;
      const mxStart = Math.max(0, Math.floor(viewLeft / majorSize) * majorSize);
      const myStart = Math.max(0, Math.floor(viewTop / majorSize) * majorSize);
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = mxStart; x <= Math.min(C.WORLD.width, viewRight + majorSize); x += majorSize) {
        ctx.moveTo(x, Math.max(0, viewTop));
        ctx.lineTo(x, Math.min(C.WORLD.height, viewBottom));
      }
      for (let y = myStart; y <= Math.min(C.WORLD.height, viewBottom + majorSize); y += majorSize) {
        ctx.moveTo(Math.max(0, viewLeft), y);
        ctx.lineTo(Math.min(C.WORLD.width, viewRight), y);
      }
      ctx.stroke();

      // Navigation crosshair ticks at major intersections
      ctx.strokeStyle = pal.border;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = mxStart; x <= Math.min(C.WORLD.width, viewRight + majorSize); x += majorSize) {
        for (let y = myStart; y <= Math.min(C.WORLD.height, viewBottom + majorSize); y += majorSize) {
          if (x < viewLeft - 20 || x > viewRight + 20 || y < viewTop - 20 || y > viewBottom + 20) continue;
          ctx.moveTo(x - 7, y);
          ctx.lineTo(x + 7, y);
          ctx.moveTo(x, y - 7);
          ctx.lineTo(x, y + 7);
        }
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, C.WORLD.width - 4, C.WORLD.height - 4);

      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.45;
      ctx.strokeRect(10, 10, C.WORLD.width - 20, C.WORLD.height - 20);
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 3;
      const bracket = 86;
      const edge = 14;
      ctx.beginPath();
      ctx.moveTo(edge + bracket, edge); ctx.lineTo(edge, edge); ctx.lineTo(edge, edge + bracket);
      ctx.moveTo(C.WORLD.width - edge - bracket, edge); ctx.lineTo(C.WORLD.width - edge, edge); ctx.lineTo(C.WORLD.width - edge, edge + bracket);
      ctx.moveTo(edge, C.WORLD.height - edge - bracket); ctx.lineTo(edge, C.WORLD.height - edge); ctx.lineTo(edge + bracket, C.WORLD.height - edge);
      ctx.moveTo(C.WORLD.width - edge, C.WORLD.height - edge - bracket); ctx.lineTo(C.WORLD.width - edge, C.WORLD.height - edge); ctx.lineTo(C.WORLD.width - edge - bracket, C.WORLD.height - edge);
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (sector.hasBase) {
        this.drawBaseStation(
          ctx,
          time,
          state.inSafeZone && (state.player.hull < state.stats.maxHull || state.player.shield < state.stats.maxShield),
          state.player
        );
      }

      for (const gate of sector.gates) {
        if (gate.x + 170 < viewLeft || gate.x - 170 > viewRight || gate.y + 170 < viewTop || gate.y - 170 > viewBottom) {
          continue;
        }
        this.drawJumpGate(ctx, gate, time, state.activeGate === gate);
      }

      if (state.dest && !state.player.dead) {
        ctx.save();
        ctx.strokeStyle = "rgba(56, 226, 255, 0.25)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(state.player.x, state.player.y);
        ctx.lineTo(state.dest.x, state.dest.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const pulse = 10 + Math.sin(time * 7) * 3;
        ctx.strokeStyle = "rgba(92, 235, 255, 0.8)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(state.dest.x, state.dest.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(state.dest.x, state.dest.y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#baf7ff";
        ctx.fill();
        ctx.restore();
      }

      if (state.aim && state.aim.active && !state.player.dead) {
        const aimFade = Math.max(0, Math.min(1, state.aim.fade == null ? 1 : state.aim.fade));
        if (aimFade > 0) {
          const range = (state.stats && state.stats.aimConeRange) || C.WORLD.aimConeRange;
          const a1 = state.aim.angle - C.WORLD.aimConeHalfAngle;
          const a2 = state.aim.angle + C.WORLD.aimConeHalfAngle;
          ctx.save();
          ctx.globalAlpha = aimFade;
          const ag = ctx.createRadialGradient(state.player.x, state.player.y, 16, state.player.x, state.player.y, range);
          ag.addColorStop(0, "rgba(56, 226, 255, 0.24)");
          ag.addColorStop(1, "rgba(56, 226, 255, 0.03)");
          ctx.fillStyle = ag;
          ctx.strokeStyle = "rgba(116, 240, 255, 0.8)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(state.player.x, state.player.y);
          ctx.arc(state.player.x, state.player.y, range, a1, a2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      this.drawAsteroids(ctx, sector, viewLeft, viewTop, viewRight, viewBottom, time);

      for (const ore of state.ores) {
        if (ore.x < viewLeft - 30 || ore.x > viewRight + 30 || ore.y < viewTop - 30 || ore.y > viewBottom + 30) continue;
        const bob = Math.sin(time * 3.2 + ore.phase) * 2.5;
        const sz = ore.type.id === "solarite" ? 9.5 : ore.type.id === "nova" ? 8.5 : 6.8;
        const cy = ore.y + bob;

        const aura = 0.55 + 0.25 * Math.sin(time * 4 + ore.phase);
        ctx.fillStyle = withAlpha(ore.type.glow, 0.12 * aura);
        ctx.beginPath();
        ctx.arc(ore.x, cy, sz * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = withAlpha(ore.type.glow, 0.2 * aura);
        ctx.beginPath();
        ctx.arc(ore.x, cy, sz * 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(ore.x, cy);
        ctx.rotate(Math.PI / 4 + Math.sin(time * 1.6 + ore.phase) * 0.25);
        ctx.lineJoin = "round";
        let pts;
        if (ore.type.id === "gold") {
          pts = [[0, -sz * 1.05], [sz * 0.72, -sz * 0.62], [sz * 0.95, 0], [sz * 0.62, sz * 0.72], [0, sz * 1.02], [-sz * 0.66, sz * 0.68], [-sz * 0.96, 0], [-sz * 0.7, -sz * 0.64]];
        } else if (ore.type.id === "cyan") {
          pts = [[0, -sz * 1.28], [sz * 0.62, -sz * 0.36], [sz * 0.52, sz * 0.62], [0, sz * 1.16], [-sz * 0.52, sz * 0.62], [-sz * 0.62, -sz * 0.36]];
        } else if (ore.type.id === "nova") {
          pts = [[0, -sz * 1.3], [sz * 0.86, 0], [0, sz * 1.3], [-sz * 0.86, 0]];
        } else {
          pts = [[0, -sz * 1.22], [sz * 0.66, -sz * 0.66], [sz * 1.22, 0], [sz * 0.66, sz * 0.66], [0, sz * 1.22], [-sz * 0.66, sz * 0.66], [-sz * 1.22, 0], [-sz * 0.66, -sz * 0.66]];
        }
        ctx.fillStyle = ore.type.color;
        ctx.strokeStyle = "#fff8dc";
        ctx.lineWidth = 1.2;
        tracePoly(ctx, pts);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
        tracePoly(ctx, [[0, -sz * 0.98], [sz * 0.52, 0], [0, sz * 0.9], [-sz * 0.52, 0]]);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 252, 230, 0.55)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -sz * 0.9);
        ctx.lineTo(0, sz * 0.85);
        ctx.moveTo(-sz * 0.48, 0);
        ctx.lineTo(sz * 0.48, 0);
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx.beginPath();
        ctx.arc(-sz * 0.28, -sz * 0.42, Math.max(1, sz * 0.13), 0, Math.PI * 2);
        ctx.fill();

        const spark = 0.35 + 0.5 * Math.abs(Math.sin(time * 2.6 + ore.phase));
        ctx.strokeStyle = withAlpha("#fffbe6", spark * 0.8);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(sz * 0.56, -sz * 1.16);
        ctx.lineTo(sz * 0.56, -sz * 0.62);
        ctx.moveTo(sz * 0.29, -sz * 0.89);
        ctx.lineTo(sz * 0.83, -sz * 0.89);
        ctx.stroke();
        ctx.restore();

        if (ore.magnetized) {
          ctx.save();
          ctx.strokeStyle = ore.type.color;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(state.player.x, state.player.y);
          ctx.lineTo(ore.x, cy);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const box of state.cargoBoxes) {
        if (box.x < viewLeft - 36 || box.x > viewRight + 36 || box.y < viewTop - 36 || box.y > viewBottom + 36) continue;
        const bob = Math.sin(time * 3.8 + box.phase) * 3;
        const alpha = box.life < 6 ? Math.max(0.25, box.life / 6) : 1;
        const cy = box.y + bob;
        ctx.save();
        ctx.globalAlpha = alpha;

        ctx.fillStyle = "rgba(255, 196, 77, 0.08)";
        ctx.beginPath();
        ctx.arc(box.x, cy, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 196, 77, 0.14)";
        ctx.beginPath();
        ctx.arc(box.x, cy, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(box.x, cy);
        ctx.fillStyle = "rgba(2, 6, 14, 0.3)";
        ctx.beginPath();
        ctx.ellipse(1.5, 10.5, 12, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        const cg = ctx.createLinearGradient(0, -8, 0, 8);
        cg.addColorStop(0, "#c98a36");
        cg.addColorStop(0.5, "#8a5a20");
        cg.addColorStop(1, "#4c2f12");
        ctx.fillStyle = cg;
        ctx.strokeStyle = "#ffe39a";
        ctx.lineWidth = 1.5;
        ctx.fillRect(-10, -8, 20, 16);
        ctx.strokeRect(-10, -8, 20, 16);
        ctx.strokeStyle = "rgba(48, 26, 8, 0.72)";
        ctx.lineWidth = 1;
        ctx.strokeRect(-7.6, -5.8, 15.2, 11.6);
        ctx.fillStyle = "#ffd66b";
        ctx.fillRect(-10, -2, 20, 3);
        ctx.fillRect(-2, -8, 4, 16);
        ctx.fillStyle = "rgba(48, 26, 8, 0.55)";
        ctx.fillRect(-10, 1, 20, 0.8);
        ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
        tracePoly(ctx, [[-10, -8], [-2.5, -8], [-10, 1.4]]);
        ctx.fill();
        ctx.fillStyle = "#fff0bd";
        for (const rv of [[-8.4, -6.4], [8.4, -6.4], [-8.4, 6.4], [8.4, 6.4]]) {
          ctx.beginPath();
          ctx.arc(rv[0], rv[1], 1.05, 0, Math.PI * 2);
          ctx.fill();
        }
        const blink = 0.3 + 0.7 * Math.abs(Math.sin(time * 4.2 + box.phase));
        ctx.fillStyle = withAlpha("#ff7b5c", 0.28 * blink);
        ctx.beginPath();
        ctx.arc(0, -9.2, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = withAlpha("#ffd7a8", 0.25 + 0.75 * blink);
        ctx.beginPath();
        ctx.arc(0, -9.2, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (box.magnetized) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 224, 130, 0.65)";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(state.player.x, state.player.y);
          ctx.lineTo(box.x, cy);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Module drops (rarity-coded salvage cores)
      for (const drop of (state.moduleDrops || [])) {
        if (drop.x < viewLeft - 40 || drop.x > viewRight + 40 || drop.y < viewTop - 40 || drop.y > viewBottom + 40) continue;
        const rarity = C.MODULE_RARITIES[drop.rarity] || C.MODULE_RARITIES.common;
        const bob = Math.sin(time * 4.1 + drop.phase) * 2.8;
        const cy = drop.y + bob;
        const fade = drop.life < 8 ? Math.max(0.25, drop.life / 8) : 1;
        const pulse = 0.55 + 0.45 * Math.abs(Math.sin(time * 3.2 + drop.phase));
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = withAlpha(rarity.color, 0.12 * pulse);
        ctx.beginPath();
        ctx.arc(drop.x, cy, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = withAlpha(rarity.color, 0.22);
        ctx.beginPath();
        ctx.arc(drop.x, cy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = withAlpha(rarity.color, 0.72);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(drop.x, cy, 18 + pulse * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.translate(drop.x, cy);
        ctx.rotate(time * 0.9 + drop.phase);
        ctx.fillStyle = rarity.color;
        ctx.strokeStyle = "#f6fbff";
        ctx.lineWidth = 1.4;
        if (drop.rarity === "mythical") {
          ctx.shadowColor = rarity.glow || rarity.color;
          ctx.shadowBlur = 14 + pulse * 12;
        }
        tracePoly(ctx, [[0, -11], [10, 0], [0, 11], [-10, 0]]);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(4, 10, 20, 0.6)";
        tracePoly(ctx, [[0, -6], [5.5, 0], [0, 6], [-5.5, 0]]);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (drop.rarity === "mythical") {
          const mythTime = time * 2.4 + drop.phase;
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.translate(drop.x, cy);
          for (let ring = 0; ring < 2; ring++) {
            const q = (mythTime * 0.42 + ring * 0.5) % 1;
            ctx.strokeStyle = withAlpha(rarity.color, (1 - q) * 0.62);
            ctx.lineWidth = 1.4 + (1 - q) * 1.3;
            ctx.beginPath();
            ctx.arc(0, 0, 17 + q * 28, 0, Math.PI * 2);
            ctx.stroke();
          }
          for (let spark = 0; spark < 5; spark++) {
            const angle = mythTime * 1.55 + spark * ((Math.PI * 2) / 5);
            const radius = 21 + Math.sin(mythTime * 2.2 + spark) * 2.6;
            ctx.fillStyle = spark % 2 === 0 ? rarity.color : "#ffd7de";
            ctx.beginPath();
            ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, spark % 2 === 0 ? 2.0 : 1.45, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        if (drop.magnetized) {
          ctx.save();
          ctx.strokeStyle = withAlpha(rarity.color, 0.65);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(state.player.x, state.player.y);
          ctx.lineTo(drop.x, cy);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const tg of (state.telegraphs || [])) {
        const total = Math.max(0.001, tg.maxLife || 0.95);
        const progress = Math.max(0, Math.min(1, 1 - tg.life / total));
        const pulse = 0.35 + 0.4 * Math.abs(Math.sin(time * 22 + progress * 6));
        if (tg.zone) {
          const radius = Math.max(18, tg.radius || 62);
          const accent = tg.accent || "#ffd166";
          ctx.save();
          ctx.globalAlpha = 0.14 + progress * 0.2;
          ctx.fillStyle = tg.color;
          ctx.beginPath();
          ctx.arc(tg.x, tg.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.92;
          ctx.strokeStyle = tg.color;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(tg.x, tg.y, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = withAlpha(accent, 0.85);
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(tg.x, tg.y, radius * (0.2 + 0.78 * progress), 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = withAlpha(accent, 0.75);
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 4; i++) {
            const a = Math.PI / 4 + (i * Math.PI) / 2;
            const r0 = radius * 1.08;
            const r1 = radius * 1.24;
            ctx.beginPath();
            ctx.moveTo(tg.x + Math.cos(a) * r0, tg.y + Math.sin(a) * r0);
            ctx.lineTo(tg.x + Math.cos(a) * r1, tg.y + Math.sin(a) * r1);
            ctx.stroke();
          }
          ctx.translate(tg.x, tg.y);
          ctx.rotate(time * 1.8);
          ctx.fillStyle = withAlpha(accent, 0.5 + pulse * 0.35);
          ctx.beginPath();
          ctx.arc(0, 0, 4.2 + (1 - progress) * 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = withAlpha(tg.color, 0.7);
          ctx.lineWidth = 1.4;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
            ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
            ctx.stroke();
          }
          ctx.restore();
          continue;
        }
        ctx.save();
        ctx.lineCap = "round";
        ctx.globalAlpha = 0.16 + progress * 0.2;
        ctx.strokeStyle = tg.color;
        ctx.lineWidth = (tg.width || 5) * 3.6;
        ctx.beginPath();
        ctx.moveTo(tg.x1, tg.y1);
        ctx.lineTo(tg.x2, tg.y2);
        ctx.stroke();
        ctx.globalAlpha = 0.5 + progress * 0.45;
        ctx.strokeStyle = tg.color;
        ctx.lineWidth = (tg.width || 5) * 0.55;
        ctx.setLineDash([14, 10]);
        ctx.lineDashOffset = -time * 140;
        ctx.beginPath();
        ctx.moveTo(tg.x1, tg.y1);
        ctx.lineTo(tg.x2, tg.y2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = pulse * 0.9;
        ctx.fillStyle = tg.color;
        ctx.beginPath();
        ctx.arc(tg.x2, tg.y2, (tg.width || 5) * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const e of state.enemies) {
        if (e.x < viewLeft - 80 || e.x > viewRight + 80 || e.y < viewTop - 80 || e.y > viewBottom + 80) continue;

        if (state.aim && state.aim.active && state.aim.candidate === e) {
          const aimFade = Math.max(0, Math.min(1, state.aim.fade == null ? 1 : state.aim.fade));
          if (aimFade > 0) {
            ctx.save();
            ctx.globalAlpha = aimFade;
            ctx.strokeStyle = "#ffe277";
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.type.radius + 11, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        if (state.target === e) {
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.rotate(time * 1.4);
          const br = e.type.radius + 13;
          ctx.strokeStyle = "#ff5e7b";
          ctx.lineWidth = 2;
          for (let q = 0; q < 4; q++) {
            const a = (q * Math.PI) / 2;
            ctx.beginPath();
            ctx.arc(0, 0, br, a - 0.34, a + 0.34);
            ctx.stroke();
          }
          ctx.restore();
        }

        this.drawNpcSprite(ctx, e, time);

        const barW = Math.max(e.isBoss ? 78 : 36, e.type.radius * (e.isBoss ? 2.4 : 1.85));
        const barH = e.isBoss ? 4 : 3;
        const bx = e.x - barW / 2;
        const by = e.y - e.type.radius - (e.isBoss ? 22 : 14);
        if (e.isBoss) {
          const bossId = e.type.id;
          const phaseNames = bossId === "reaper"
            ? ["", "GRAVE VEIL", "RIFT CORE", "VOID COLLAPSE"]
            : bossId === "sovereign"
              ? ["", "FURNACE AEGIS", "CORE VENT", "SOLAR OVERDRIVE"]
              : ["", "CRYSTAL SHELL", "CORE EXPOSED", "SHARD STORM"];
          const phase = e.phase || 1;
          ctx.font = "800 10px system-ui, Arial, sans-serif";
          ctx.fillStyle = bossId === "reaper"
            ? (phase >= 3 ? "#e6d6ff" : phase === 2 ? "#c58cff" : "#b48cff")
            : bossId === "sovereign"
              ? (phase >= 3 ? "#ff8a5c" : phase === 2 ? "#ffd166" : "#ffb347")
              : (phase >= 3 ? "#ff8a5c" : phase === 2 ? "#ffd166" : "#9ffbe6");
          ctx.textAlign = "center";
          ctx.fillText(`PHASE ${phase} · ${phaseNames[phase] || phaseNames[1]}`, e.x, by - 7);
        }
        ctx.fillStyle = "rgba(8, 18, 30, 0.85)";
        ctx.fillRect(bx, by, barW, barH);
        ctx.fillStyle = "#5edcff";
        ctx.fillRect(bx, by, barW * Math.max(0, e.shield / e.maxShield), barH);

        ctx.fillStyle = "rgba(42, 16, 28, 0.85)";
        ctx.fillRect(bx, by + barH + 1, barW, barH);
        ctx.fillStyle = e.isBoss ? "#ff7b5c" : "#ff5676";
        ctx.fillRect(bx, by + barH + 1, barW * Math.max(0, e.hull / e.maxHull), barH);

        ctx.font = e.isBoss ? "800 11px system-ui, Arial, sans-serif" : "700 9.5px system-ui, Arial, sans-serif";
        ctx.fillStyle = e.type.color;
        ctx.textAlign = "center";
        ctx.fillText(e.type.name, e.x, e.y + e.type.radius + (e.isBoss ? 16 : 13));
      }

      if (state.target && !state.player.dead) {
        ctx.save();
        ctx.strokeStyle = state.firing ? "rgba(255, 92, 120, 0.32)" : "rgba(255, 92, 120, 0.16)";
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.moveTo(state.player.x, state.player.y);
        ctx.lineTo(state.target.x, state.target.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      if (!state.player.dead) {
        const speed = Math.hypot(state.player.vx, state.player.vy);
        const thrust = Math.min(1, speed / Math.max(80, state.stats.speed * 0.72));
        ctx.save();
        ctx.translate(state.player.x, state.player.y);
        ctx.rotate(state.player.angle + Math.PI / 2);
        this.drawShipSprite(ctx, state.activeShipId, {
          scale: 1,
          thrust: Math.max(0.18, thrust),
          boost: state.boostTimer > 0,
          time,
          flash: state.player.hitFlash
        });
        ctx.restore();

        const pilotLabel = state.pilotName || "PILOT";
        const equippedTitle =
          (state.achievements && state.achievements.selectedTitle) || C.DEFAULT_TITLE;
        const shipRadius = state.stats.ship.radius || 24;
        const labelY = state.player.y + shipRadius + 26;
        const titleY = state.player.y + shipRadius + 11;
        const titleDef = C.ACHIEVEMENT_ORDER
          .map((id) => C.ACHIEVEMENTS[id])
          .find((def) => def && def.reward && def.reward.title === equippedTitle);
        const titleMeta = C.getTitleMeta(equippedTitle);
        const titleAccent = titleMeta.mythical
          ? titleMeta.color
          : titleDef
            ? titleDef.accent
            : "#38e2ff";
        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(3, 10, 22, 0.88)";
        // Equipped pilot title sits above the callsign.
        ctx.font = titleMeta.mythical
          ? "900 10px system-ui, Arial, sans-serif"
          : "800 9px system-ui, Arial, sans-serif";
        ctx.lineWidth = 2.8;
        ctx.strokeText(equippedTitle, state.player.x, titleY);
        if (titleMeta.mythical) {
          ctx.shadowColor = titleMeta.glow;
          ctx.shadowBlur = 11 + Math.sin(time * 4) * 3;
        }
        ctx.fillStyle = titleAccent;
        ctx.fillText(equippedTitle, state.player.x, titleY);
        ctx.shadowBlur = 0;
        // Pilot callsign
        ctx.font = "800 11px system-ui, Arial, sans-serif";
        ctx.lineWidth = 3.2;
        ctx.strokeText(pilotLabel, state.player.x, labelY);
        ctx.fillStyle = "#c9f7ff";
        ctx.fillText(pilotLabel, state.player.x, labelY);
        ctx.restore();

        if (state.invulnTimer > 0 || state.player.shieldFlash > 0) {
          const inv = state.invulnTimer > 0;
          const a = inv ? 0.35 + Math.sin(time * 12) * 0.18 : state.player.shieldFlash * 0.65;
          const col = inv ? "104, 240, 255" : "148, 126, 255";
          const r = state.stats.ship.radius + 14;
          const aa = Math.max(0, a);
          ctx.save();
          ctx.translate(state.player.x, state.player.y);
          ctx.strokeStyle = `rgba(${col}, ${aa * 0.24})`;
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          const sg = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
          sg.addColorStop(0, `rgba(${col}, ${aa * 0.06})`);
          sg.addColorStop(0.72, `rgba(${col}, ${aa * 0.22})`);
          sg.addColorStop(1, `rgba(${col}, ${aa * 0.34})`);
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(${col}, ${aa * 0.85})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.rotate(time * 1.8);
          ctx.strokeStyle = `rgba(255, 255, 255, ${aa * 0.7})`;
          ctx.lineWidth = 1.6;
          for (let q = 0; q < 3; q++) {
            const qa = (q * Math.PI * 2) / 3;
            ctx.beginPath();
            ctx.arc(0, 0, r - 2.2, qa, qa + 0.72);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      if (!state.player.dead && state.stats && state.stats.droneActive && state.drone) {
        const drone = state.drone;
        if (drone.fetching && Number.isFinite(drone.fetchX) && Number.isFinite(drone.fetchY)) {
          const pulse = 0.72 + 0.28 * Math.sin(time * 8.5);
          ctx.save();
          ctx.lineCap = "round";
          ctx.strokeStyle = `rgba(126, 247, 212, ${0.22 + pulse * 0.16})`;
          ctx.lineWidth = 4.4;
          ctx.beginPath();
          ctx.moveTo(drone.x, drone.y);
          ctx.lineTo(drone.fetchX, drone.fetchY);
          ctx.stroke();
          ctx.strokeStyle = "rgba(242, 253, 255, 0.88)";
          ctx.lineWidth = 1.4;
          ctx.setLineDash([6, 5]);
          ctx.lineDashOffset = -time * 85;
          ctx.beginPath();
          ctx.moveTo(drone.x, drone.y);
          ctx.lineTo(drone.fetchX, drone.fetchY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "rgba(126, 247, 212, 0.9)";
          ctx.beginPath();
          ctx.arc(drone.fetchX, drone.fetchY, 3.6 + pulse * 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (drone.repairing && state.player) {
          const px = state.player.x;
          const py = state.player.y;
          const pulse = 0.65 + 0.35 * Math.sin(time * 7.4);
          ctx.save();
          ctx.lineCap = "round";
          ctx.strokeStyle = `rgba(126, 255, 176, ${0.16 + pulse * 0.14})`;
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(drone.x, drone.y);
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.strokeStyle = `rgba(206, 255, 224, ${0.72 + pulse * 0.2})`;
          ctx.lineWidth = 1.7;
          ctx.setLineDash([7, 6]);
          ctx.lineDashOffset = -time * 95;
          ctx.beginPath();
          ctx.moveTo(drone.x, drone.y);
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.setLineDash([]);
          const bx = px - drone.x;
          const by = py - drone.y;
          for (let q = 0; q < 3; q++) {
            const t = (time * 0.85 + q / 3) % 1;
            const sx = drone.x + bx * t;
            const sy = drone.y + by * t;
            ctx.fillStyle = `rgba(154, 255, 195, ${0.35 + (1 - t) * 0.55})`;
            ctx.beginPath();
            ctx.arc(sx, sy, 2.1 + (1 - t) * 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = `rgba(154, 255, 195, ${0.55 + pulse * 0.35})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, 17 + pulse * 2.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        this.drawDroneSprite(ctx, state.drone, state.stats, time, state.droneMode);
      }

      this.drawHazards(ctx, state, time);

      for (const b of state.beams) {
        const alpha = Math.max(0, b.life / b.maxLife);
        ctx.save();
        ctx.lineCap = "round";
        if (b.siphon) {
          ctx.globalAlpha = alpha * 0.22;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 4.4;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          ctx.globalAlpha = alpha * 0.9;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 2.1;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = state.time * 120;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.globalAlpha = alpha * 0.55;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, b.width * 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = alpha * 0.28;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 4.2;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          ctx.globalAlpha = alpha * 0.66;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = b.width * 2.6;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          ctx.globalAlpha = alpha;
          ctx.strokeStyle = "#f2fdff";
          ctx.lineWidth = b.width;
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();

          ctx.globalAlpha = alpha * 0.8;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, b.width * 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(b.x2, b.y2, b.width * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = alpha * 0.55;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x1, b.y1, b.width * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const r of state.rockets) {
        const flicker = 0.82 + Math.sin(time * 42 + r.x * 0.1) * 0.18;
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle + Math.PI / 2);

        const fg = ctx.createLinearGradient(0, 6, 0, 27 * flicker);
        fg.addColorStop(0, "rgba(255, 246, 206, 0.95)");
        fg.addColorStop(0.34, "rgba(255, 178, 66, 0.8)");
        fg.addColorStop(0.74, "rgba(255, 92, 40, 0.34)");
        fg.addColorStop(1, "rgba(255, 60, 20, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-3.4, 5.8);
        ctx.quadraticCurveTo(-2.5, 14 * flicker, 0, 26 * flicker);
        ctx.quadraticCurveTo(2.5, 14 * flicker, 3.4, 5.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "rgba(255, 184, 56, 0.24)";
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ff8a3d";
        tracePoly(ctx, [[-3.2, 2.6], [-5.8, 7], [-3.4, 6.1]]);
        ctx.fill();
        tracePoly(ctx, [[3.2, 2.6], [5.8, 7], [3.4, 6.1]]);
        ctx.fill();

        const rg = ctx.createLinearGradient(-4, 0, 4, 0);
        rg.addColorStop(0, "#ffb86b");
        rg.addColorStop(0.45, "#fff1c4");
        rg.addColorStop(1, "#ff9a4d");
        ctx.fillStyle = rg;
        ctx.strokeStyle = "#fff6d6";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -10.6);
        ctx.lineTo(3.6, 4);
        ctx.lineTo(2.6, 7);
        ctx.lineTo(-2.6, 7);
        ctx.lineTo(-3.6, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ff5d5d";
        tracePoly(ctx, [[0, -10.6], [1.9, -4.2], [-1.9, -4.2]]);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        tracePoly(ctx, [[0, -9.2], [1.1, -5], [-1.1, -5]]);
        ctx.fill();
        ctx.restore();
      }

      for (const sw of state.shockwaves) {
        const t = 1 - sw.life / sw.maxLife;
        const sr = sw.r0 + (sw.r1 - sw.r0) * t;
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.26);
        ctx.lineWidth = 8 * (1 - t) + 4;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.85);
        ctx.lineWidth = 3 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.55);
        ctx.lineWidth = Math.max(0.8, (1 - t) * 1.3);
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const pt of state.particles) {
        const a = Math.max(0, pt.life / pt.maxLife);
        const pr = pt.size * (0.4 + 0.6 * a);
        if (pr > 2.2) {
          ctx.globalAlpha = a * 0.22;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pr * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const markers = state.hitMarkers || [];
      if (markers.length) {
        const dirs = [[-1, -1], [1, 1], [1, -1], [-1, 1]];
        for (const hm of markers) {
          const p = Math.max(0, Math.min(1, hm.life / (hm.maxLife || 0.22)));
          const t = 1 - p;
          const alpha = Math.min(1, p * 1.6);
          const baseR = hm.big ? 15 : 11;
          const rIn = baseR * (0.55 + t * 0.55);
          const rOut = rIn + (hm.big ? 9 : 6.5);
          const hasShield = !!hm.shield;
          const hasHull = !!hm.hull;
          const both = hasShield && hasHull;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.lineCap = "round";
          ctx.lineWidth = hm.lethal ? 2.6 : hm.big ? 2.2 : 1.8;
          for (let i = 0; i < 4; i++) {
            const d = dirs[i];
            let color = hasHull ? "#ff916b" : "#78e6ff";
            if (both) color = i < 2 ? "#78e6ff" : "#ff916b";
            ctx.strokeStyle = color;
            const nx = d[0] / Math.SQRT2;
            const ny = d[1] / Math.SQRT2;
            ctx.beginPath();
            ctx.moveTo(hm.x + nx * rIn, hm.y + ny * rIn);
            ctx.lineTo(hm.x + nx * rOut, hm.y + ny * rOut);
            ctx.stroke();
          }
          if (hm.lethal) {
            const ringR = baseR + 4 + t * 8;
            ctx.globalAlpha = alpha * 0.85;
            ctx.strokeStyle = "#ffe08a";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(hm.x, hm.y, ringR, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      ctx.textAlign = "center";
      for (const ft of state.floaters) {
        const a = Math.max(0, ft.life / ft.maxLife);
        const size = ft.size || 12;
        ctx.globalAlpha = a;
        ctx.font = `800 ${size}px system-ui, Arial, sans-serif`;
        ctx.strokeStyle = "rgba(4, 10, 20, 0.85)";
        ctx.lineWidth = 3;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // Subtle screen-space vignette for depth
      const vg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.38,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      vg.addColorStop(0, "rgba(0, 0, 0, 0)");
      vg.addColorStop(0.72, "rgba(2, 6, 16, 0.16)");
      vg.addColorStop(1, "rgba(1, 4, 12, 0.44)");
      ctx.save();
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // Screen-space Jump Gate direction indicators
      this.drawGateIndicators(ctx, w, h, state, sector);

      // Rift Trials wave banner
      if (inRift && state.rift && state.rift.bannerTimer > 0 && state.rift.banner) {
        const a = Math.min(1, state.rift.bannerTimer / 0.45);
        const boss = /BOSS|WARDEN|SOVEREIGN/.test(state.rift.banner);
        const bx = w / 2;
        const by = h * 0.17;
        const bw = Math.min(w - 40, boss ? 310 : 210);
        const bh = 38;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = boss ? "rgba(42, 14, 12, 0.78)" : "rgba(20, 10, 42, 0.78)";
        ctx.strokeStyle = boss ? "rgba(255, 138, 92, 0.75)" : "rgba(216, 167, 255, 0.65)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx - bw / 2, by - bh / 2, bw, bh, 8);
        else ctx.rect(bx - bw / 2, by - bh / 2, bw, bh);
        ctx.fill();
        ctx.stroke();
        ctx.font = "900 17px system-ui, Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = boss ? "#ffd3b0" : "#ecd9ff";
        ctx.fillText(state.rift.banner, bx, by + 1);
        ctx.restore();
      }

      // Active sector hazard screen tint
      const hz = state.hazard;
      if (!inRift && hz && hz.type && hz.phase !== "idle" && C.HAZARDS[hz.type]) {
        const hdef = C.HAZARDS[hz.type];
        const active = hz.phase === "active";
        const pulse = 0.72 + 0.28 * Math.sin(time * 4.6);
        const tintAlpha = (active ? 0.19 : 0.09) * pulse;
        const hg = ctx.createRadialGradient(
          w * 0.5,
          h * 0.5,
          Math.min(w, h) * 0.34,
          w * 0.5,
          h * 0.5,
          Math.max(w, h) * 0.74
        );
        hg.addColorStop(0, "rgba(0, 0, 0, 0)");
        hg.addColorStop(1, withAlpha(hdef.color, tintAlpha));
        ctx.save();
        ctx.fillStyle = hg;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // Low hull / shield screen-edge warning vignette
      if (state.mode === "playing" && state.player && !state.player.dead && state.stats && !state.inSafeZone) {
        const maxHull = Math.max(1, state.stats.maxHull);
        const maxShield = Math.max(1, state.stats.maxShield);
        const hullRatio = state.player.hull / maxHull;
        const shieldRatio = state.player.shield / maxShield;
        const lowHull = hullRatio <= 0.3;
        const lowShield = !lowHull && !!(state.inCombat || state.rift && state.rift.active) && shieldRatio <= 0.25;
        if (lowHull || lowShield) {
          const red = lowHull;
          const severity = red
            ? Math.max(0, Math.min(1, (0.3 - hullRatio) / 0.3))
            : Math.max(0, Math.min(1, (0.25 - shieldRatio) / 0.24));
          const speed = red ? 4.6 + severity * 3.4 : 3.4;
          const pulse = 0.62 + 0.38 * Math.sin(time * speed);
          const alpha = (red ? 0.14 + severity * 0.24 : 0.08 + severity * 0.16) * pulse;
          const edge = red ? "255, 72, 96" : "92, 196, 255";
          const vg = ctx.createRadialGradient(
            w * 0.5,
            h * 0.5,
            Math.min(w, h) * (red ? 0.34 : 0.4),
            w * 0.5,
            h * 0.5,
            Math.max(w, h) * 0.74
          );
          vg.addColorStop(0, "rgba(0, 0, 0, 0)");
          vg.addColorStop(0.68, `rgba(${edge}, ${alpha * 0.28})`);
          vg.addColorStop(1, `rgba(${edge}, ${alpha})`);
          ctx.save();
          ctx.fillStyle = vg;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }
      }

      // Hyperspace warp transition flash
      if (state.warpFlash > 0) {
        const a = Math.min(1, state.warpFlash);
        ctx.save();
        const wg = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.72);
        wg.addColorStop(0, `rgba(255, 255, 255, ${a * 0.9})`);
        wg.addColorStop(0.5, state.warpColor || `rgba(56, 226, 255, ${a * 0.55})`);
        wg.addColorStop(1, `rgba(4, 10, 20, ${a * 0.3})`);
        ctx.globalAlpha = a;
        ctx.fillStyle = wg;
        ctx.fillRect(0, 0, w, h);

        // Radial speed streaks
        ctx.strokeStyle = "#e8fcff";
        ctx.lineWidth = 2;
        for (let i = 0; i < 20; i++) {
          const ang = (i / 20) * Math.PI * 2 + time * 2;
          const r0 = 30 + (1 - a) * 180;
          const r1 = r0 + 180 * a;
          ctx.beginPath();
          ctx.moveTo(w / 2 + Math.cos(ang) * r0, h / 2 + Math.sin(ang) * r0);
          ctx.lineTo(w / 2 + Math.cos(ang) * r1, h / 2 + Math.sin(ang) * r1);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    renderMinimap(ctx, w, h, state, viewW, viewH) {
      const inRift = !!(state.rift && state.rift.active);
      const sector = inRift ? C.RIFT_ARENA : C.getSector(state.sectorId);
      const pal = sector.palette;
      ctx.clearRect(0, 0, w, h);

      // Deep-space map background
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 4, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, pal.bgCenter);
      bg.addColorStop(0.6, pal.bgMid);
      bg.addColorStop(1, pal.bgEdge);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Faint nebula footprints
      const sx = w / C.WORLD.width;
      const sy = h / C.WORLD.height;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      for (const n of pal.nebulae) {
        ctx.fillStyle = n.color;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(n.x * sx, n.y * sy, n.rx * sx, n.ry * sy, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Tactical grid
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < 4; i++) {
        ctx.moveTo((w * i) / 4, 0);
        ctx.lineTo((w * i) / 4, h);
        ctx.moveTo(0, (h * i) / 4);
        ctx.lineTo(w, (h * i) / 4);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(180, 232, 255, 0.12)";
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      // Safe zone + base icon
      if (sector.hasBase) {
        const bxs = C.WORLD.baseX * sx;
        const bys = C.WORLD.baseY * sy;
        const br = Math.max(9, C.WORLD.safeRadius * sx);
        const pulse = 0.7 + 0.3 * Math.abs(Math.sin(state.time * 2));
        ctx.fillStyle = "rgba(56, 226, 255, 0.12)";
        ctx.strokeStyle = "rgba(86, 232, 255, " + (0.55 * pulse).toFixed(3) + ")";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(bxs, bys, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#9ff3ff";
        ctx.beginPath();
        ctx.arc(bxs, bys, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(160, 244, 255, 0.85)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bxs, bys, 4.6, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Asteroid field
      ctx.save();
      ctx.fillStyle = pal.rockStroke;
      ctx.globalAlpha = 0.55;
      for (const a of sector.asteroids) {
        ctx.beginPath();
        ctx.arc(a.x * sx, a.y * sy, Math.max(1.1, a.radius * sx), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Ore scatter
      if (state.ores && state.ores.length) {
        ctx.save();
        for (const ore of state.ores) {
          ctx.fillStyle = ore.type.color;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.arc(ore.x * sx, ore.y * sy, 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Cargo crates
      const cratePulse = 0.65 + 0.35 * Math.abs(Math.sin(state.time * 3.4));
      ctx.save();
      ctx.fillStyle = "#ffd66b";
      ctx.globalAlpha = cratePulse;
      for (const b of state.cargoBoxes) {
        ctx.fillRect(b.x * sx - 1.3, b.y * sy - 1.3, 2.6, 2.6);
      }
      ctx.restore();

      // Module drops
      for (const drop of (state.moduleDrops || [])) {
        const rarity = C.MODULE_RARITIES[drop.rarity] || C.MODULE_RARITIES.common;
        const mx = drop.x * sx;
        const my = drop.y * sy;
        const mp = 0.7 + 0.3 * Math.abs(Math.sin(state.time * 4.4 + drop.phase));
        const ms = drop.rarity === "mythical" ? 2.7 + mp * 1.4 : 2.2;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = rarity.color;
        ctx.globalAlpha = mp;
        ctx.fillRect(-ms, -ms, ms * 2, ms * 2);
        ctx.restore();
      }

      // Hostiles
      for (const e of state.enemies) {
        const ex = e.x * sx;
        const ey = e.y * sy;
        const isLocked = state.target === e;
        const isBig =
          e.type.id === "archon" ||
          e.type.id === "overlord" ||
          e.type.id === "lancer" ||
          e.type.id === "pyre" ||
          e.type.id === "aegis" ||
          e.type.id === "warden" ||
          e.type.id === "sovereign" ||
          e.type.id === "reaper";
        if (isBig) {
          const sz =
            e.type.id === "reaper"
              ? 3.5
              : e.type.id === "sovereign"
                ? 3.3
                : e.type.id === "warden"
                  ? 3.0
                  : e.type.id === "archon"
                    ? 2.4
                    : e.type.id === "pyre"
                      ? 2.2
                      : e.type.id === "aegis"
                        ? 2.1
                        : 2.0;
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = isLocked ? "#ffffff" : e.type.color;
          ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
          ctx.restore();
        } else {
          ctx.fillStyle = isLocked ? "#ffffff" : e.type.color;
          ctx.beginPath();
          ctx.arc(ex, ey, isLocked ? 2.9 : 2, 0, Math.PI * 2);
          ctx.fill();
        }
        if (isLocked) {
          const lr = 5.4 + Math.sin(state.time * 6) * 0.7;
          ctx.strokeStyle = "#ff5c77";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(ex, ey, lr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Jump gates
      ctx.font = "800 8px system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      for (const gate of sector.gates) {
        const gx = gate.x * sx;
        const gy = gate.y * sy;
        ctx.fillStyle = withAlpha(gate.color, 0.24);
        ctx.beginPath();
        ctx.arc(gx, gy, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = gate.color;
        ctx.lineWidth = 1.7;
        ctx.stroke();
        ctx.fillStyle = gate.color;
        ctx.beginPath();
        ctx.arc(gx, gy, 1.6, 0, Math.PI * 2);
        ctx.fill();
        const ly = gy < 20 ? gy + 15 : gy - 9;
        ctx.fillStyle = "rgba(4, 12, 22, 0.72)";
        ctx.fillRect(gx - 12.5, ly - 7, 25, 10);
        ctx.fillStyle = gate.color;
        ctx.fillText(gate.targetSector, gx, ly + 1.5);
      }

      // Camera viewport
      const zoom = C.WORLD.cameraZoom || 1;
      const vx = state.camX * sx;
      const vy = state.camY * sy;
      const vw = (viewW / zoom) * sx;
      const vh = (viewH / zoom) * sy;
      ctx.fillStyle = "rgba(190, 244, 255, 0.06)";
      ctx.fillRect(vx, vy, vw, vh);
      ctx.strokeStyle = "rgba(216, 248, 255, 0.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(vx, vy, vw, vh);

      // Destination marker
      if (state.dest) {
        const dx = state.dest.x * sx;
        const dy = state.dest.y * sy;
        const dp = 0.5 + 0.5 * Math.sin(state.time * 6);
        ctx.strokeStyle = "rgba(94, 236, 255, " + (0.35 + dp * 0.45).toFixed(3) + ")";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2 + dp * 2.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#38e2ff";
        ctx.beginPath();
        ctx.arc(dx, dy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player blip
      const plx = state.player.x * sx;
      const ply = state.player.y * sy;
      ctx.fillStyle = "rgba(100, 236, 255, 0.22)";
      ctx.beginPath();
      ctx.arc(plx, ply, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(plx, ply);
      ctx.rotate(state.player.angle + Math.PI / 2);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(40, 170, 220, 0.9)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(3.4, 3.4);
      ctx.lineTo(0, 1.6);
      ctx.lineTo(-3.4, 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Map frame, corner brackets and sector tag
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(0.7, 0.7, w - 1.4, h - 1.4);
      ctx.strokeStyle = "rgba(210, 246, 255, 0.55)";
      ctx.lineWidth = 1.2;
      const cb = 9;
      const eo = 3.5;
      ctx.beginPath();
      ctx.moveTo(eo, eo + cb); ctx.lineTo(eo, eo); ctx.lineTo(eo + cb, eo);
      ctx.moveTo(w - eo - cb, eo); ctx.lineTo(w - eo, eo); ctx.lineTo(w - eo, eo + cb);
      ctx.moveTo(eo, h - eo - cb); ctx.lineTo(eo, h - eo); ctx.lineTo(eo + cb, h - eo);
      ctx.moveTo(w - eo - cb, h - eo); ctx.lineTo(w - eo, h - eo); ctx.lineTo(w - eo, h - eo - cb);
      ctx.stroke();

      ctx.font = "800 8px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(4, 12, 22, 0.68)";
      ctx.fillRect(5, h - 16, 27, 11);
      ctx.fillStyle = "rgba(188, 240, 255, 0.85)";
      ctx.fillText(sector.id, 8, h - 8);
      ctx.textAlign = "center";
    }
  }

  NS.Renderer = new Renderer();
})(window);
