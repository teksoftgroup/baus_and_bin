// ============================================================================
//  THE JOURNEY: 5 stages, each with 3 levels. The 3rd level of a stage ends with a boss.
//  Beat the boss and you move on to the next stage (a bit harder every time).
// ============================================================================
//
// A level is a timeline of waves:  wave(atSecond, enemyType, count, pattern, options)
//   Patterns: 'line'   enemies in a row, one behind the other
//             'column' enemies side by side, spread over the screen height
//             'vee'    a V shape pointing at the player
//             'random' enemies at random heights, one every `gap` ms
//   Options : y (0..1 fraction of screen height), gap (ms, for 'random')
//
// Level fields:
//   name     : shown in the banner and on the map
//   tint     : background tint (leave out to use the stage tint)
//   speedMult/hpBonus : extra on top of the stage's difficulty
//   cave     : makes a scrolling tunnel (see game/systems/cave.js)
//   boss     : the boss to fight after the last wave (a key from ENEMY_TYPES)
//   bg       : background picture (default: the classic 'background' with the stage's haze). Keys space_bg_0 to space_bg_9 are used by Explorer
//   planet   : a big planet in the background {frame, x, y, scale, speed}  (speed < 0 moves left)
function wave(at, type, count, pattern, options){
    return Object.assign({at: at, type: type, count: count, pattern: pattern || 'random'}, options);
}

// 'story' (the 5 stages) or 'explorer' (the endless run). Set by the title screen.
var RUN_MODE = 'story';

var STORY_INTRO = [
    "EARTH IS NOT SAFE ANYMORE.",
    "BUT HUMANS FOUND A NEW HOME:",
    "EARTH 2.0!",
    "BAUS AND BINS ARE THE SCIENTISTS WHO",
    "CHECKED THAT THE NEW PLANET IS SAFE,",
    "AND MADE SURE EVERYONE GOT THERE.",
    "THEY WERE THE LAST OF THEIR CREW TO LEAVE.",
    "NOW STRANGE ALIENS BLOCK THE WAY...",
    "HELP BAUS AND BINS REACH EARTH 2.0!"
];
var STORY_END = [
    "BAUS AND BINS MADE IT!",
    "EARTH 2.0 IS SAFE FOR EVERYONE.",
    "THE LAST SCIENTISTS HAVE ARRIVED HOME."
];

// difficulty goes up with every stage (these multiply the levels' own numbers)
//   speedMult      enemy speed          hpBonus     extra hp for tough enemies
//   countBonus     extra enemies per wave   bulletMult  enemy bullet speed   shotDelayMult  < 1 = enemies shoot more often
var STAGES = [
    {
        name: "EARTH ORBIT", bgs: ['space_bg_3', 'space_bg_2', 'space_bg_9'], color: 0x3498db, nebula: '#2d5bd1', tint: 0xffffff, planets: [1, 4, 6, 10],
        speedMult: 0.95, hpBonus: 0, countBonus: 0, bulletMult: 1.0, shotDelayMult: 1.0,
        story: "THE LAST SHIPS HAVE LEFT. STRANGE GRUMPS ARE WATCHING FROM THE DARK.",
        levels: [
            {
                name: "FIRST CONTACT",
                planet: {frame: 0, x: 170, y: 430, scale: 3.4, speed: -6},     // Earth, shrinking behind you
                waves: [
                    wave(2,  'green', 3, 'line'),
                    wave(8,  'green', 4, 'random', {gap: 700}),
                    wave(16, 'green', 3, 'column'),
                    wave(24, 'green', 5, 'vee'),
                    wave(32, 'green', 6, 'random', {gap: 500})
                ]
            },
            {
                name: "PURPLE RAIN",
                waves: [
                    wave(2,  'purple', 3, 'line'),
                    wave(8,  'green',  4, 'column'),
                    wave(14, 'purple', 4, 'random', {gap: 800}),
                    wave(22, 'purple', 5, 'vee'),
                    wave(28, 'green',  6, 'random', {gap: 400}),
                    wave(34, 'purple', 3, 'column')
                ]
            },
            {
                name: "THE BIG GRUMP", boss: 'boss',
                waves: [
                    wave(2,  'green',   4, 'line'),
                    wave(8,  'purple',  3, 'column'),
                    wave(15, 'spinner', 4, 'random', {gap: 600}),
                    wave(23, 'purple',  4, 'vee'),
                    wave(30, 'spinner', 5, 'random', {gap: 450})
                ]
            }
        ]
    },
    {
        name: "ASTEROID BELT", bgs: ['space_bg_5', 'space_bg_1', 'space_bg_6'], color: 0xe67e22, nebula: '#d1792d', tint: 0xffe6cc, planets: [3, 8, 1, 5],
        speedMult: 1.05, hpBonus: 0, countBonus: 1, bulletMult: 1.1, shotDelayMult: 0.95,
        story: "ROCKS EVERYWHERE! SHOOT THE BIG ONES AND THEY BREAK INTO SMALLER ROCKS.",
        levels: [
            {
                name: "ROCK STORM",
                waves: [
                    wave(2,  'asteroid_l', 2, 'random', {gap: 1800}),
                    wave(6,  'asteroid_m', 4, 'random', {gap: 700}),
                    wave(10, 'mine',       2, 'random', {gap: 2000}),
                    wave(13, 'green',      3, 'line'),
                    wave(17, 'asteroid_l', 3, 'random', {gap: 1300}),
                    wave(24, 'asteroid_m', 5, 'column'),
                    wave(30, 'purple',     3, 'vee'),
                    wave(36, 'asteroid_s', 8, 'random', {gap: 350})
                ]
            },
            {
                name: "DEBRIS FIELD",
                waves: [
                    wave(2,  'asteroid_m', 5, 'random', {gap: 600}),
                    wave(8,  'spinner',    3, 'random', {gap: 700}),
                    wave(14, 'asteroid_l', 3, 'random', {gap: 1100}),
                    wave(11, 'mine',       3, 'random', {gap: 1500}),
                    wave(21, 'charger',    2, 'column'),
                    wave(24, 'orange',     2, 'line'),
                    wave(27, 'asteroid_l', 2, 'column'),
                    wave(33, 'purple',     4, 'line'),
                    wave(40, 'asteroid_m', 8, 'random', {gap: 400})
                ]
            },
            {
                name: "THE ROCK KING", boss: 'boss_rock',
                waves: [
                    wave(2,  'asteroid_l', 3, 'random', {gap: 1200}),
                    wave(9,  'purple',     4, 'vee'),
                    wave(16, 'asteroid_m', 6, 'random', {gap: 500}),
                    wave(23, 'charger',    3, 'random', {gap: 1100}),
                    wave(30, 'asteroid_l', 3, 'column')
                ]
            }
        ]
    },
    {
        name: "DEEP CAVES", bgs: ['space_bg_4', 'space_bg_7', 'space_bg_0'], color: 0x9b59b6, nebula: '#8a2dd1', tint: 0xd9c9ff, planets: [2, 7, 6, 10],
        speedMult: 1.1, hpBonus: 1, countBonus: 1, bulletMult: 1.2, shotDelayMult: 0.9,
        story: "A HUGE SPACE CAVE. STAY IN THE MIDDLE. WORMS LIVE HERE!",
        levels: [
            {
                // A tunnel of rock scrolls past: it is different every time, but always passable.
                // cave: speed (px/s), duration (s), minGap / maxGap = the narrowest / widest the tunnel gets (px)
                name: "THE CAVE",
                cave: {speed: 110, duration: 55, minGap: 250, maxGap: 400},
                waves: [
                    wave(3,  'green',   3, 'line'),
                    wave(9,  'worm',    1, 'random'),
                    wave(17, 'spinner', 3, 'random', {gap: 700}),
                    wave(25, 'worm',    2, 'random', {gap: 3500}),
                    wave(34, 'purple',  4, 'line'),
                    wave(41, 'shooter', 2, 'column'),
                    wave(47, 'worm',    2, 'random', {gap: 3000})
                ]
            },
            {
                name: "NARROW PASSAGE",
                cave: {speed: 125, duration: 60, minGap: 235, maxGap: 340},
                waves: [
                    wave(3,  'spinner', 3, 'random', {gap: 700}),
                    wave(10, 'worm',    2, 'random', {gap: 3500}),
                    wave(15, 'mine',    2, 'random', {gap: 2500}),
                    wave(19, 'charger', 2, 'column'),
                    wave(23, 'orange',  2, 'random', {gap: 1500}),
                    wave(27, 'shooter', 2, 'column'),
                    wave(35, 'worm',    2, 'random', {gap: 3000}),
                    wave(44, 'purple',  4, 'line'),
                    wave(52, 'spinner', 4, 'random', {gap: 500})
                ]
            },
            {
                name: "THE WORM QUEEN", boss: 'boss_queen',
                waves: [
                    wave(2,  'worm',    1, 'random'),
                    wave(9,  'spinner', 4, 'random', {gap: 600}),
                    wave(16, 'worm',    2, 'random', {gap: 3000}),
                    wave(24, 'charger', 3, 'random', {gap: 1000}),
                    wave(31, 'shooter', 2, 'column')
                ]
            }
        ]
    },
    {
        name: "ALIEN FLEET", bgs: ['space_bg_8', 'space_bg_9', 'space_bg_2'], color: 0x2ecc71, nebula: '#2dd18a', tint: 0xd0ffe6, planets: [8, 5, 3, 4],
        speedMult: 1.2, hpBonus: 1, countBonus: 2, bulletMult: 1.3, shotDelayMult: 0.8,
        story: "EARTH 2.0 IS CLOSE! THE ALIEN FLEET WILL NOT LET YOU PASS.",
        levels: [
            {
                name: "HEAVY FIRE",
                waves: [
                    wave(2,  'shooter',  2, 'column'),
                    wave(10, 'splitter', 2, 'random', {gap: 2500}),
                    wave(18, 'purple',   4, 'vee'),
                    wave(24, 'shooter',  3, 'column'),
                    wave(32, 'charger',  3, 'random', {gap: 1200}),
                    wave(38, 'splitter', 3, 'random', {gap: 1800}),
                    wave(44, 'spinner',  6, 'random', {gap: 400})
                ]
            },
            {
                name: "THE SWARM",
                waves: [
                    wave(2,  'spinner',    5, 'vee'),
                    wave(8,  'asteroid_l', 2, 'random', {gap: 1500}),
                    wave(12, 'shooter',    3, 'column'),
                    wave(20, 'charger',    4, 'random', {gap: 900}),
                    wave(27, 'splitter',   3, 'random', {gap: 1600}),
                    wave(34, 'worm',       2, 'random', {gap: 3000}),
                    wave(42, 'purple',     6, 'line'),
                    wave(48, 'spinner',    8, 'random', {gap: 350})
                ]
            },
            {
                name: "THE MOTHERSHIP", boss: 'boss_mother',
                waves: [
                    wave(2,  'shooter',  3, 'column'),
                    wave(9,  'charger',  4, 'random', {gap: 1000}),
                    wave(17, 'splitter', 3, 'random', {gap: 1800}),
                    wave(25, 'spinner',  6, 'random', {gap: 450})
                ]
            }
        ]
    },
    {
        name: "FINAL APPROACH", bgs: ['space_bg_6', 'space_bg_7', 'space_bg_5'], color: 0xe74c3c, nebula: '#d13a2d', tint: 0xffe0e0, planets: [6, 7, 2, 10],
        speedMult: 1.3, hpBonus: 2, countBonus: 2, bulletMult: 1.4, shotDelayMult: 0.75,
        story: "SO CLOSE! BUT THE ORANGE GRUMPS AND THE STAR CRUISER GUARD THE LAST GATE TO EARTH 2.0.",
        levels: [
            {
                name: "ORANGE GRUMPS",
                waves: [
                    wave(2,  'orange',  2, 'line'),
                    wave(9,  'shooter', 3, 'column'),
                    wave(16, 'orange',  3, 'random', {gap: 1400}),
                    wave(24, 'purple',  5, 'vee'),
                    wave(31, 'orange',  3, 'column'),
                    wave(40, 'spinner', 7, 'random', {gap: 400})
                ]
            },
            {
                name: "THE LAST GATE",
                waves: [
                    wave(2,  'f2',       4, 'vee'),
                    wave(9,  'orange',   3, 'random', {gap: 1300}),
                    wave(16, 'splitter', 3, 'random', {gap: 1600}),
                    wave(23, 'charger',  4, 'random', {gap: 900}),
                    wave(30, 'orange',   4, 'column'),
                    wave(38, 'f2',       6, 'line'),
                    wave(46, 'shooter',  3, 'column')
                ]
            },
            {
                name: "THE STAR CRUISER", boss: 'boss_ship',
                planet: {frame: 9, x: 1000, y: 300, scale: 3.6, speed: -9, stopAt: 690},     // Earth 2.0 drifts into view
                noPlanets: true,                                                              // and no other planet is shown: the last stretch before home
                waves: [
                    wave(2,  'orange',  3, 'random', {gap: 1300}),
                    wave(9,  'f2',      5, 'vee'),
                    wave(17, 'shooter', 3, 'column'),
                    wave(25, 'orange',  3, 'column')
                ]
            }
        ]
    }
];

// ---- flat list of every level in order (the game and map count levels this way) ----
var LEVELS = [];
var STAGE_START = [];        // index of the first level of each stage
STAGES.forEach(function(st, si){
    STAGE_START.push(LEVELS.length);
    st.levels.forEach(function(lv, li){
        lv.stage = st;
        lv.stageIndex = si;
        lv.levelInStage = li;
        lv.index = LEVELS.length;
        lv.speedMult = (lv.speedMult || 1) * st.speedMult;
        lv.hpBonus = (lv.hpBonus || 0) + st.hpBonus;
        lv.countBonus = st.countBonus;
        lv.bulletMult = st.bulletMult;
        lv.shotDelayMult = st.shotDelayMult;
        if(lv.tint === undefined) lv.tint = st.tint;
        if(!lv.bg) lv.bg = 'background';        // story levels: the classic backdrop + a haze in the stage colour (the random Space_Background pictures are for Explorer)
        LEVELS.push(lv);
    });
});

// ---- the map (800x600): Earth bottom-left, the route snakes right, back left, then right again to Earth 2.0 top-right ----
var LIGHT_YEARS = 60;        // the whole trip, shown on the map
var MAP_LAYOUT = {
    earth:  {x: 55,  y: 552, frame: 0},
    earth2: {x: 742, y: 88,  frame: 9},
    // one position per level, in order (3 per stage). The text panel sits in the top-left corner.
    nodes: [
        {x: 150, y: 500}, {x: 255, y: 548}, {x: 360, y: 500},       // stage 1
        {x: 465, y: 548}, {x: 570, y: 500}, {x: 685, y: 430},       // stage 2
        {x: 560, y: 360}, {x: 425, y: 405}, {x: 290, y: 345},       // stage 3
        {x: 215, y: 335}, {x: 105, y: 300}, {x: 190, y: 235},       // stage 4
        {x: 385, y: 225}, {x: 510, y: 165}, {x: 635, y: 225}        // stage 5
    ]
};
