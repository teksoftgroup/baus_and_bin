// ---- Permanent upgrades, bought in the shop with energy pellets (saved as `coins`) ----
//  key  : name in the save file     max : number of levels     cost : price of each next level
var UPGRADES = [
  {
    key: "damage",
    name: "BEAM POWER",
    max: 4,
    cost: [40, 80, 145, 225],
    desc: "+0.5 DAMAGE PER LEVEL",
  },
  {
    key: "fire",
    name: "FIRE RATE",
    max: 4,
    cost: [30, 70, 130, 190],
    desc: "HOLD SPACE TO AUTO-FIRE, FASTER EACH LEVEL",
  },
  {
    key: "speed",
    name: "SHIP SPEED",
    max: 4,
    cost: [30, 65, 110, 175],
    desc: "+10% SPEED PER LEVEL",
  },
  {
    key: "lives",
    name: "EXTRA LIFE",
    max: 3,
    cost: [95, 175, 290],
    desc: "+1 LIFE AT THE START AND +1 MAX LIVES",
  },
  {
    key: "shield",
    name: "SHIELD SIZE",
    max: 2,
    cost: [65, 145],
    desc: "+1 MAX SHIELD CHARGE",
  },
  {
    key: "duration",
    name: "POWER TIME",
    max: 3,
    cost: [50, 95, 160],
    desc: "POWER-UPS LAST 20% LONGER PER LEVEL",
  },
];

// ---- Pilots ----  `apply` tweaks the stats computed from upgrades
var PILOTS = {
  baus: {
    name: "BAUS",
    portrait: "portrait_baus",
    ship: "ship",
    lines: ["THE TOUGH ONE", "+1 LIFE", "STARTS WITH A SHIELD", "SPEED -10%"],
    apply: function (s) {
      s.startLives += 1;
      s.maxLives += 1;
      s.startShield = 1;
      s.speed *= 0.9;
    },
  },
  bin: {
    name: "BINS",
    portrait: "portrait_bin",
    ship: "ship_bin",
    lines: ["THE QUICK ONE", "SPEED +25%", "AUTO-FIRE BEAM"],
    apply: function (s) {
      s.speed *= 1.25;
      s.fireDelay = Math.min(s.fireDelay || 300, 300);
    },
  },
};

// Everything the game scene needs to know, from the save file
function computeStats(pilotKey, up) {
  var s = {
    beamDamage: 1 + 0.5 * up.damage,
    maxBeams: 5 + up.fire, // beams allowed in flight at once
    fireDelay: up.fire > 0 ? 350 - 50 * up.fire : null, // null = no auto-fire
    speed: settings.shipSpeed * (1 + 0.1 * up.speed),
    startLives: settings.playerLives + up.lives,
    maxLives: settings.maxLives + up.lives,
    maxShield: POWERUP_SETTINGS.maxShield + up.shield,
    startShield: 0,
    durationMult: 1 + 0.2 * up.duration,
    shipTexture: PILOTS[pilotKey].ship,
  };
  PILOTS[pilotKey].apply(s);
  return s;
}
