// Procedural planets for Explorer mode. A planet is just a number (its "seed"): the same seed always gives the
// same name, rarity and picture, so we only have to save the seed to remember a discovery.

// small repeatable random number generator
function seededRng(seed){
    var a = seed >>> 0;
    return function(){
        a = (a + 0x6D2B79F5) >>> 0;
        var t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

var PLANET_RARITIES = [
    {name: 'COMMON',    color: 0xffffff, reward: 5,  ring: 0.10, moon: 0.15},
    {name: 'UNCOMMON',  color: 0x58d68d, reward: 12, ring: 0.30, moon: 0.30},
    {name: 'RARE',      color: 0x5dade2, reward: 30, ring: 0.60, moon: 0.50},
    {name: 'LEGENDARY', color: 0xf1c40f, reward: 80, ring: 0.90, moon: 0.80}
];

// [body, second colour, ring colour]
var PLANET_PALETTES = [
    [
        ['#3498db', '#2ecc71', '#d6eaf8'], ['#e67e22', '#ca6f1e', '#f5cba7'], ['#9b59b6', '#c39bd3', '#d2b4de'],
        ['#e74c3c', '#c0392b', '#f1948a'], ['#85c1e9', '#ffffff', '#d6eaf8'], ['#f7dc6f', '#f39c12', '#fdebd0'],
        ['#58d68d', '#28b463', '#abebc6'], ['#bdc3c7', '#95a5a6', '#ecf0f1']
    ],
    [
        ['#1abc9c', '#f1948a', '#a2d9ce'], ['#ec7063', '#f7dc6f', '#fadbd8'], ['#5dade2', '#e67e22', '#aed6f1'],
        ['#af7ac5', '#58d68d', '#d7bde2'], ['#f0b27a', '#6c3483', '#fdebd0']
    ],
    [
        ['#00e5ff', '#ff4081', '#b2ebf2'], ['#c6ff00', '#7c4dff', '#f0f4c3'], ['#ff6e40', '#18ffff', '#ffd180'],
        ['#e040fb', '#ffea00', '#f8bbd0']
    ],
    [
        ['#ffd54f', '#3e2723', '#fff8e1'], ['#212121', '#ffd54f', '#ffe082'], ['#ffffff', '#7e57c2', '#ede7f6']
    ]
];
var PLANET_NAMES = ['KEPLER', 'GLIESE', 'LUMA', 'ZORB', 'NEBU', 'QUILL', 'MOGA', 'TAU', 'BLIP', 'FUZZ', 'ORBO', 'PIXEL', 'WOMP', 'ZIGGY'];

function planetInfo(seed){
    var r = seededRng(seed), roll = r() * 100;
    var rarity = roll < 58 ? 0 : (roll < 84 ? 1 : (roll < 96 ? 2 : 3));
    var R = PLANET_RARITIES[rarity];
    var set = PLANET_PALETTES[rarity], colors = set[Math.floor(r() * set.length)];
    return {
        seed: seed,
        name: PLANET_NAMES[Math.floor(r() * PLANET_NAMES.length)] + '-' + (1 + Math.floor(r() * 99)) + 'bcdefgh'[Math.floor(r() * 7)],
        rarity: rarity, rarityName: R.name, color: R.color, reward: R.reward,
        body: colors[0], second: colors[1], ringColor: colors[2],
        style: ['bands', 'spots', 'land'][Math.floor(r() * 3)],
        ring: r() < R.ring, moon: r() < R.moon, glow: rarity === 3,
        // (rolled last so the planets keep the looks they had before) signs of life: only some planets can be visited
        life: r() < [0.3, 0.4, 0.5, 0.6][rarity], sky: Math.floor(r() * 3), water: r() < 0.3
    };
}

function planetTextureKey(seed){ return 'planet_' + seed; }

// Draws the planet at 64x64 (then shown scaled up, so it looks chunky like the hand drawn art).
function makePlanetTexture(textures, seed, noMoon){
    var key = planetTextureKey(seed) + (noMoon ? '_n' : '');
    if(textures.exists(key)) return key;
    var info = planetInfo(seed), r = seededRng(seed * 7 + 13);
    var S = 64, C = 32, R = 22;
    var hex = h => [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)];
    var body = hex(info.body), second = hex(info.second), ringCol = hex(info.ringColor), moonCol = [189, 195, 199];
    var layer = new Uint8Array(S * S), color = new Array(S * S);
    var put = (x, y, id, c) => { layer[y * S + x] = id; color[y * S + x] = c; };

    // a few random blobs used for spots / land
    var blobs = [];
    for(var i = 0; i < 6; i++) blobs.push({x: C + (r() - 0.5) * 36, y: C + (r() - 0.5) * 36, r: 4 + r() * 7});
    var bandPhase = r() * 10;

    var ringRx = 30, ringRy = 8 + Math.floor(r() * 4);
    var ringAt = (x, y) => { var e = Math.pow((x - C) / ringRx, 2) + Math.pow((y - C) / ringRy, 2); return e <= 1 && e >= 0.55; };

    for(var y = 0; y < S; y++){
        for(var x = 0; x < S; x++){
            var dx = x - C, dy = y - C, inDisc = dx * dx + dy * dy <= R * R;
            if(info.ring && ringAt(x, y) && (!inDisc || y >= C)){ put(x, y, 2, ringCol); continue; }
            if(!inDisc) continue;
            var c = body;
            if(info.style === 'bands'){
                if(Math.floor((y + bandPhase) / 5) % 2 === 0) c = second;
            }
            else{
                for(var b = 0; b < blobs.length; b++)
                    if((x - blobs[b].x) * (x - blobs[b].x) + (y - blobs[b].y) * (y - blobs[b].y) <= blobs[b].r * blobs[b].r){ c = second; break; }
            }
            // a little highlight at the top left
            if((x - (C - 9)) * (x - (C - 9)) + (y - (C - 10)) * (y - (C - 10)) <= 9) c = c.map(v => Math.min(255, v + 45));
            put(x, y, 1, c);
        }
    }
    if(info.moon && !noMoon){          // (in the game the moons really orbit instead: see planetMoons)
        var mx = r() < 0.5 ? 52 : 11, my = r() < 0.5 ? 12 : 52;
        for(var y2 = my - 5; y2 <= my + 5; y2++) for(var x2 = mx - 5; x2 <= mx + 5; x2++)
            if(x2 >= 0 && x2 < S && y2 >= 0 && y2 < S && (x2 - mx) * (x2 - mx) + (y2 - my) * (y2 - my) <= 25 && !layer[y2 * S + x2]) put(x2, y2, 3, moonCol);
    }

    // black outlines: around the whole shape and where the ring crosses the planet
    var cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var ctx = cv.getContext('2d'), img = ctx.createImageData(S, S);
    var setPx = (x, y, c, a) => { var o = (y * S + x) * 4; img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = a === undefined ? 255 : a; };
    var at = (x, y) => (x < 0 || y < 0 || x >= S || y >= S) ? 0 : layer[y * S + x];
    for(var y3 = 0; y3 < S; y3++){
        for(var x3 = 0; x3 < S; x3++){
            var id = layer[y3 * S + x3], nb = [at(x3 - 1, y3), at(x3 + 1, y3), at(x3, y3 - 1), at(x3, y3 + 1)];
            if(id === 0){ if(nb.some(n => n !== 0)) setPx(x3, y3, [0, 0, 0]); }
            else if(id === 1 && nb.some(n => n === 2 || n === 3)) setPx(x3, y3, [0, 0, 0]);
            else if(id === 3 && nb.some(n => n === 2)) setPx(x3, y3, [0, 0, 0]);
            else setPx(x3, y3, color[y3 * S + x3]);
        }
    }
    ctx.putImageData(img, 0, 0);
    textures.addCanvas(key, cv);
    return key;
}

// Moons that orbit a planet in Explorer: a few of the planets that have "moon" get one (rarer ones two).
// Returns small descriptors; the Explorer manager moves them around the planet.
function planetMoons(seed){
    var info = planetInfo(seed), r = seededRng(seed * 3 + 5), out = [];
    if(!info.moon) return out;
    var n = info.rarity >= 2 && r() < 0.6 ? 2 : 1;
    for(var i = 0; i < n; i++)
        out.push({dist: 1.5 + i * 0.5 + r() * 0.15, speed: (0.45 + r() * 0.5) * (i % 2 ? -1 : 1), phase: r() * Math.PI * 2,
                  size: 1.6 + r() * 1.2, tone: Math.floor(r() * 3)});
    return out;
}

// a tiny round moon in one of three tones, with a black outline (the same chunky look as the planets)
function makeMoonTexture(textures, tone){
    var key = 'moon_' + tone;
    if(textures.exists(key)) return key;
    var S = 14, C = 7, R = 5.5, cols = [[189, 195, 199], [214, 190, 150], [150, 175, 205]][tone];
    var cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var ctx = cv.getContext('2d'), img = ctx.createImageData(S, S);
    for(var y = 0; y < S; y++) for(var x = 0; x < S; x++){
        var d = Math.hypot(x - C + 0.5, y - C + 0.5), o = (y * S + x) * 4;
        if(d > R + 1) continue;
        var c = d > R ? [0, 0, 0] : cols.map(v => Math.max(0, Math.min(255, v + ((x - C) + (y - C) < -2 ? 35 : ((x - C) + (y - C) > 3 ? -45 : 0)))));
        if(d <= R && (x * 7 + y * 13) % 11 === 0) c = c.map(v => v - 30);                 // a crater
        img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    textures.addCanvas(key, cv);
    return key;
}
