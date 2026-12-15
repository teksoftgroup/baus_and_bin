// One row per enemy type. To add an enemy: draw a sprite strip, add a row here,
// (optionally) add a new `move` behavior in game/objects/enemy.js.
//
//  texture    : key of the sprite strip (loaded + animated automatically by BootScene)
//  file/frame : where the strip lives and the size of one frame
//  hp         : hits to kill (a beam does settings.beamDamage)
//  speed      : [min, max] pixels/second leftward
//  move       : behavior name (see Enemy.behaviors)
//  body       : [width, height] hit box
//  score      : points when killed
//  fireDelay  : ms between shots (shooters only)
//  splitInto  : [typeKey, count] spawned on death
//  frames/randomFrame : a strip of several shapes; one is picked at random (no animation)
//  round      : circular hit box   spin : rotation speed (deg/s)   noLoot : drops no coins/power-ups
//  scatter    : when it splits, the pieces fly apart and keep drifting
//  pieces     : on death it breaks into 3 flying pieces (textures made in BootScene from the image)
//  segments   : (worm) number of body segments, spaced `spacing` px apart
var ENEMY_TYPES = {
    green: {
        texture: 'enemy', file: 'badsprite1.png', frame: [61, 45], frameRate: 20,
        hp: 1, speed: [60, 240], move: 'straight', body: [50, 40],
        score: 15
    },
    purple: {
        texture: 'enemy_level_2', file: 'badsprite2.png', frame: [59, 45], frameRate: 8,
        hp: 2, speed: [100, 160], move: 'sine', body: [50, 40],
        score: 30
    },
    spinner: {
        texture: 'spinner', file: 'spinner.png', frame: [48, 48], frameRate: 16,
        hp: 1, speed: [200, 300], move: 'zigzag', body: [36, 36],
        score: 25
    },
    charger: {
        texture: 'charger', file: 'charger.png', frame: [64, 44], frameRate: 10,
        hp: 2, speed: [90, 130], move: 'charge', body: [46, 36],
        score: 40
    },
    shooter: {
        texture: 'shooter', file: 'shooter.png', frame: [64, 48], frameRate: 3,
        hp: 3, speed: [100, 140], move: 'stopAndShoot', body: [50, 38],
        score: 50, fireDelay: 1800
    },
    splitter: {
        texture: 'splitter', file: 'splitter.png', frame: [80, 72], frameRate: 6,
        hp: 4, speed: [50, 80], move: 'straight', body: [56, 60],
        score: 60, splitInto: ['mini', 2]
    },
    // the orange trio: three angry blobs behind a spiky shield. 3 hits. When it dies it breaks into 3 pieces
    // (see `pieces`): one flies straight left, one up-left and one down-left, until they leave the screen.
    orange: {
        texture: 'bad_guy_orange', image: 'bad_guy_orange.png',
        hp: 3, speed: [70, 110], move: 'straight', body: [900, 900], scale: 0.075,
        score: 70, pieces: true
    },
    // the new purple grump, spawned by the Star Cruiser
    f2: {
        texture: 'enemy_f2', image: 'bad_guy_f2.png',
        hp: 2, speed: [120, 170], move: 'sine', body: [50, 40],
        score: 30
    },
    // only created by a splitter dying
    mini: {
        texture: 'splitter_mini', file: 'splitter_mini.png', frame: [40, 36], frameRate: 10,
        hp: 1, speed: [180, 240], move: 'zigzag', body: [28, 26],
        score: 10
    },
    // the cave worm: a head with a chain of body segments that follow its path
    worm: {
        texture: 'worm_head', file: 'worm_head.png', frame: [60, 50], frameRate: 5,
        hp: 5, speed: [140, 170], move: 'worm', body: [40, 36],
        score: 80, segments: 6, spacing: 28
    },
    wormseg: {
        texture: 'worm_body', file: 'worm_body.png', frame: [40, 40], frameRate: 6,
        hp: 2, speed: [0, 0], move: 'follow', body: [28, 28],
        score: 15
    },
    // asteroids drift in from the right, spin, and break into smaller ones when shot (the small ones just vanish)
    asteroid_l: {
        texture: 'asteroid_l', file: 'asteroid_l.png', frame: [96, 96], frames: 2, randomFrame: true,
        hp: 2, speed: [60, 110], move: 'straight', body: [80, 80], round: true, spin: 40,
        score: 10, noLoot: true, splitInto: ['asteroid_m', 2], scatter: true
    },
    asteroid_m: {
        texture: 'asteroid_m', file: 'asteroid_m.png', frame: [56, 56], frames: 2, randomFrame: true,
        hp: 1, speed: [80, 130], move: 'straight', body: [46, 46], round: true, spin: 70,
        score: 10, noLoot: true, splitInto: ['asteroid_s', 2], scatter: true
    },
    asteroid_s: {
        texture: 'asteroid_s', file: 'asteroid_s.png', frame: [32, 32], frames: 2, randomFrame: true,
        hp: 1, speed: [100, 160], move: 'straight', body: [24, 24], round: true, spin: 110,
        score: 15
    },

    // space mine: harmless to shoot at... until you hit it. The first hit lights the fuse, it glows faster and faster,
    // then it blows up: the ship inside the blast ring is hurt, nearby enemies are pushed away (not killed).
    mine: {
        texture: 'mine', file: 'mine.png', frame: [48, 48], frameRate: 2,
        hp: 3, speed: [40, 70], move: 'mine', body: [34, 34], round: true, spin: 25,
        score: 30, mine: true
    },

    // ---- bosses ----
    // phases: the first one whose `above` is below the boss's hp fraction is used.
    //   fire = ms between volleys, spread = bullets per volley, speed = bullet px/s,
    //   spawn = {type, every} calls in helpers
    boss: {                       // THE BIG GRUMP
        texture: 'boss', image: 'bad_guy_boss.png',
        hp: 40, speed: [120, 120], move: 'boss', body: [230, 220], scale: 0.5, bob: 130,
        score: 1000, contactDies: false,
        phases: [
            {above: 0.66, fire: 1400, spread: 1, speed: 280},
            {above: 0.33, fire: 1200, spread: 3, speed: 280},
            {above: 0,    fire: 1000, spread: 5, speed: 300, spawn: {type: 'green', every: 3000}}
        ]
    },
    // THE STAR CRUISER (stage 2 boss): 3 cannon tips (muzzles are offsets from the picture's centre, in picture pixels).
    // Every `fire` ms it shoots: top tip up-left, bottom tip down-left, middle tip straight left (25% bigger bullet).
    // Every `every` ms it also starts a random pattern from `patterns` (wave, ring, sine), and spawns `spawn` enemies at you.
    boss_ship: {
        texture: 'boss_ship', image: 'bad_guy_boss_spaceship.png',
        hp: 70, speed: [120, 120], move: 'bossShip', body: [900, 560], scale: 0.17, bob: 120,
        score: 1800, contactDies: false,
        muzzles: {top: [-736, 101], mid: [-778, 175], bottom: [-778, 275]},
        phases: [
            {above: 0.66, fire: 1500, speed: 260, every: 5200, patterns: ['wave', 'sine']},
            {above: 0.33, fire: 1300, speed: 280, every: 4300, patterns: ['wave', 'sine', 'ring'], spawn: {type: 'f2', every: 6000}},
            {above: 0,    fire: 1100, speed: 300, every: 3300, patterns: ['wave', 'sine', 'ring'], spawn: {type: 'f2', every: 3800}}
        ]
    },
    boss_rock: {                  // THE ROCK KING
        texture: 'boss_rock', image: 'sprites/boss_rock.png',
        hp: 60, speed: [120, 120], move: 'boss', body: [170, 170], scale: 0.85, bob: 140,
        score: 1500, contactDies: false,
        phases: [
            {above: 0.66, fire: 1500, spread: 3, speed: 280, spawn: {type: 'asteroid_m', every: 2600}},
            {above: 0.33, fire: 1300, spread: 3, speed: 300, spawn: {type: 'asteroid_l', every: 3600}},
            {above: 0,    fire: 1100, spread: 5, speed: 320, spawn: {type: 'asteroid_m', every: 1800}}
        ]
    },
    boss_queen: {                 // THE WORM QUEEN
        texture: 'boss_queen', image: 'sprites/boss_queen.png',
        hp: 80, speed: [120, 120], move: 'boss', body: [150, 150], scale: 0.9, bob: 150,
        score: 2000, contactDies: false,
        stopFromRight: 300,       // she stops further left so her tail has room behind her (nobody can fly back there)
        // a long wriggling tail made of pink balls (just for looks). anchor = where it joins the picture, from the centre
        tail: {segments: 10, spacing: 22, anchor: [89, 30], size: [0.95, 0.35], wave: 30},
        phases: [
            {above: 0.66, fire: 1300, spread: 3, speed: 300},
            {above: 0.33, fire: 1200, spread: 5, speed: 310, spawn: {type: 'worm', every: 6500}},
            {above: 0,    fire: 1000, spread: 5, speed: 330, spawn: {type: 'worm', every: 5000}}
        ]
    },
    boss_mother: {                // THE MOTHERSHIP
        texture: 'boss_mother', image: 'sprites/boss_mother.png',
        hp: 110, speed: [120, 120], move: 'boss', body: [210, 110], scale: 0.9, bob: 120,
        score: 3000, contactDies: false,
        phases: [
            {above: 0.66, fire: 1200, spread: 3, speed: 320, spawn: {type: 'shooter', every: 6000}},
            {above: 0.33, fire: 1100, spread: 5, speed: 330, spawn: {type: 'charger', every: 3500}},
            {above: 0,    fire: 900,  spread: 7, speed: 340, spawn: {type: 'spinner', every: 1800}}
        ]
    }
};
