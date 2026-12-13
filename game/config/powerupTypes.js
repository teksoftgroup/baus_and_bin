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
    rapid:  {frame: 1, name: 'RAPID FIRE',  weight: 4, duration: 8000},
    triple: {frame: 2, name: 'TRIPLE SHOT', weight: 4, duration: 10000},
    heart:  {frame: 3, name: 'EXTRA LIFE',  weight: 2},
    bomb:   {frame: 4, name: 'BOMB!',       weight: 2},
    magnet: {frame: 5, name: 'MAGNET',      weight: 2, duration: 10000},
    double: {frame: 6, name: 'SCORE X2',    weight: 2, duration: 10000},
    speed:  {frame: 7, name: 'SPEED UP',    weight: 3, duration: 8000},
    charge: {frame: 8, name: 'CHARGE SHOT', weight: 2, shots: 5, hint: 'HOLD FIRE TO CHARGE A BIG SHOT!  5 SHOTS'}
};

var POWERUP_SETTINGS = {
    dropChance: 0.12,       // per kill
    dropChanceTough: 0.20,  // for enemies with 2+ hp
    maxShield: 3,
    shieldPerPickup: 1,
    rapidDelay: 110,        // ms between beams while rapid fire is on
    speedMult: 1.5,
    magnetRange: 420,
    bombBossDamage: 10,
    chargeLevel1: 600,      // ms of holding for a medium shot
    chargeLevel2: 1300      // ms of holding for the giant shot
};
