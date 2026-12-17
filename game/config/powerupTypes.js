// One row per power-up. To add one: add an icon to tools/make_sprites.mjs (or draw a 32x32 frame pair
// in assets/sprites/powerups.png), add a row here, then add its effect in game/systems/powerups.js.
//
//  frame    : index of the icon in powerups.png (each icon uses 2 frames)
//  name     : text shown when picked up
//  duration : ms the effect lasts (omit for instant effects)
//  shots    : instead of a timer, the effect lasts for this many uses (CHARGE SHOT: 5 big shots)
//  hint     : a line of help shown when picked up
//  weight   : how often it drops, relative to the others
var POWERUPS = {
    shield: {frame: 0, name: 'SHIELD +2',   weight: 3},
    rapid:  {frame: 1, name: 'RAPID FIRE',  weight: 3, duration: 8000},
    triple: {frame: 2, name: 'TRIPLE SHOT', weight: 2, duration: 10000},
    heart:  {frame: 3, name: 'EXTRA LIFE',  weight: 2},
    bomb:   {frame: 4, name: 'BOMB!',       weight: 2},
    magnet: {frame: 5, name: 'MAGNET',      weight: 2, duration: 10000},
    double: {frame: 6, name: 'SCORE X2',    weight: 2, duration: 10000},
    speed:  {frame: 7, name: 'SPEED UP',    weight: 3, duration: 8000},
    charge: {frame: 8, name: 'CHARGE SHOT', weight: 2, shots: 5, hint: 'HOLD FIRE TO CHARGE A BIG SHOT!  5 SHOTS'},
    twin:   {frame: 9, name: 'DOUBLE SHOT', weight: 2, duration: 10000},
    bounce: {frame: 11, name: 'BOUNCE BEAM', weight: 2, duration: 10000, hint: 'BLUE BEAMS BOUNCE OFF THE WALLS!'},
    laser:  {frame: 10, name: 'BIG LASER',  weight: 1, shots: 1, hint: 'TAP FIRE FOR A 2 SECOND LASER!  ONE USE'}
};

var MINE = {fuse: 1300, radius: 115, push: 170, damage: 3};   // ms from the first hit to the blast, blast radius (px), how far enemies are shoved

var POWERUP_SETTINGS = {
    dropChance: 0.07,       // per kill
    dropChanceTough: 0.13,  // for enemies with 2+ hp
    weaponKeys: ['triple', 'twin', 'bounce', 'rapid'],   // the shot upgrades: only one at a time, with a rest in between
    weaponRest: 30000,      // ms after one drops before another can
    spreadBossDamage: 0.5,  // triple / double / bounce beams hit a boss at half strength (they are for crowds, not for bosses)
    coinChance: 0.2,        // an easy enemy (1 hp) drops an energy pellet this often
    coinChanceTough: 0.45,  // a tougher one (2 or 3 hp) drops one this often; the biggest (4+ hp) always drop one
    coinsWorm: 3,           // the cave worm pays this much in total (only its head drops, not every part of the body)
    maxShield: 3,
    shieldPerPickup: 1,
    rapidDelay: 110,        // ms between beams while rapid fire is on
    speedMult: 1.5,
    magnetRange: 420,
    bombBossDamage: 10,
    chargeLevel1: 600,      // ms of holding for a medium shot
    chargeLevel2: 1300,     // ms of holding for the giant shot
    laserTime: 2000,        // ms the big laser stays on
    laserWidth: 40,         // px tall
    laserTick: 80,          // ms between laser damage ticks
    laserDamage: 0.7,       // x beam damage per tick (about 25 ticks per laser)
    laserShake: 0.012,
    pickupScale: 1.4        // size of the pickups on screen (bigger = easier to grab)
};
