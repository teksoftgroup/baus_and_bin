// A PLANET SURFACE (Explorer): the same flying and shooting as in space, but down on a planet. There is a sky (blue, light
// pink or light red), mountains in the back, and a solid ground (or water) at the bottom in the colour of the planet.
// This file only draws and scrolls the scenery and the rare ore crystals; the rules are in ExplorerManager.
var SURFACE_SKIES = [
    {top: '#4f9be8', bottom: '#cdeaff', mountain: '#6a8fc0', cloud: '#ffffff'},     // blue
    {top: '#f09ac4', bottom: '#ffe4ef', mountain: '#b878a0', cloud: '#fff4fa'},     // light pink
    {top: '#ee8478', bottom: '#ffd8cc', mountain: '#b8707a', cloud: '#fff1ea'}      // light red
];

function surfaceMix(a, b, t){
    var pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16));
    return '#' + pa.map((v, i) => ('0' + Math.round(v + (pb[i] - v) * t).toString(16)).slice(-2)).join('');
}

// the average colour of a planet's picture, as '#rrggbb'
function planetTone(img){
    var cv = document.createElement('canvas'); cv.width = cv.height = 16;
    var ctx = cv.getContext('2d'); ctx.drawImage(img.texture.getSourceImage(), 0, 0, 16, 16);
    var d = ctx.getImageData(0, 0, 16, 16).data, r = 0, g = 0, b = 0, n = 0;
    for(var i = 0; i < d.length; i += 4) if(d[i + 3] > 200){ r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    if(!n) return '#7a8a5a';
    return '#' + [r, g, b].map(v => ('0' + Math.round(v / n).toString(16)).slice(-2)).join('');
}

class Surface {
    constructor(scene, info, tone){
        this.scene = scene;
        this.id = info.seed;
        this.keys = [];
        var W = config.width, H = config.height, sky = SURFACE_SKIES[info.sky % 3], water = info.water;
        this.groundTop = H - 56;
        var rnd = seededRng(info.seed * 13 + 5);

        // the sky (a few chunky bands) and a low sun
        var cv = this.canvas('sky', 2, 150), ctx = cv.getContext('2d');
        var gr = ctx.createLinearGradient(0, 0, 0, 150); gr.addColorStop(0, sky.top); gr.addColorStop(1, sky.bottom);
        ctx.fillStyle = gr; ctx.fillRect(0, 0, 2, 150);
        this.sky = scene.add.image(0, 0, this.add('sky', cv)).setOrigin(0, 0).setDisplaySize(W, H).setDepth(-9.95);
        var sun = scene.add.circle(W * (0.15 + rnd() * 0.6), 120 + rnd() * 50, 34 + rnd() * 16, 0xfffbe0, 0.85).setDepth(-9.9);
        this.parts = [this.sky, sun];

        // clouds (they drift slowly)
        cv = this.canvas('cloud', 256, 60); ctx = cv.getContext('2d'); ctx.fillStyle = sky.cloud; ctx.globalAlpha = 0.7;
        for(var c = 0; c < 5; c++){
            var cx = c * 51 + 10 + rnd() * 20, cy = 18 + rnd() * 24;
            for(var k = 0; k < 4; k++){
                var rx = 16 + rnd() * 8, ry = 6 + rnd() * 3;
                // drawn again one tile to the left and right, so a cloud that crosses the edge continues on the other side (no cut-off)
                for(var wrap = -256; wrap <= 256; wrap += 256){ ctx.beginPath(); ctx.ellipse(cx + k * 9 + wrap, cy + (k % 2) * 3, rx, ry, 0, 0, 6.283); ctx.fill(); }
            }
        }
        this.clouds = scene.add.tileSprite(0, 70, W, 120, this.add('cloud', cv)).setOrigin(0, 0).setTileScale(2).setDepth(-9.85).setAlpha(0.9);

        // two rows of mountains: far (pale, with snow) and near (darker)
        this.far = this.mountains('far', info, sky.mountain, 0.55, 68, 40, rnd, true);
        this.near = this.mountains('near', info, surfaceMix(sky.mountain, tone, 0.45), 0.0, 44, 30, rnd, false);
        this.far.setDepth(-9.8); this.near.setDepth(-9.7);

        // the ground: solid, in the planet's colour; or water
        var gcv = this.canvas('ground', 64, 28), g = gcv.getContext('2d');
        if(water){
            g.fillStyle = '#2f86b8'; g.fillRect(0, 0, 64, 28);
            for(var y = 0; y < 28; y++){ g.fillStyle = 'rgba(10,40,90,' + (y / 28 * 0.55).toFixed(2) + ')'; g.fillRect(0, y, 64, 1); }
            g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1;
            for(var row = 0; row < 3; row++){ g.beginPath(); for(var x = 0; x <= 64; x += 2) g.lineTo(x, 2 + row * 8 + Math.sin(x / 64 * Math.PI * 4 + row) * 1.5); g.stroke(); }
        }
        else{
            var dark = surfaceMix(tone, '#000000', 0.35), light = surfaceMix(tone, '#ffffff', 0.25);
            g.fillStyle = tone; g.fillRect(0, 0, 64, 28);
            g.fillStyle = light; g.fillRect(0, 0, 64, 3);                           // the lit top edge
            g.fillStyle = dark; g.fillRect(0, 3, 64, 1);
            for(var i = 0; i < 90; i++){ g.fillStyle = rnd() < 0.5 ? dark : light; g.globalAlpha = 0.35; g.fillRect(Math.floor(rnd() * 64), 5 + Math.floor(rnd() * 22), 1 + Math.floor(rnd() * 2), 1); }
            g.globalAlpha = 1;
            for(var s = 0; s < 3; s++){ g.fillStyle = dark; g.fillRect(8 + s * 21 + Math.floor(rnd() * 6), 3 + Math.floor(rnd() * 20), 4, 2); }   // a few stones
        }
        this.ground = scene.add.tileSprite(0, this.groundTop, W, 56, this.add('ground', gcv)).setOrigin(0, 0).setTileScale(2).setDepth(0.5);
        this.parts.push(this.clouds, this.far, this.near, this.ground);
        this.water = water;
        this.ores = [];
        this.nextOre = 2.5;
    }

    canvas(name, w, h){ var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    add(name, cv){
        var key = 'sf_' + name + '_' + this.id;
        if(this.scene.textures.exists(key)) this.scene.textures.remove(key);
        this.scene.textures.addCanvas(key, cv);
        this.keys.push(key);
        return key;
    }

    // a seamless ridge line: a few sine waves that repeat exactly across the tile
    mountains(name, info, color, snow, base, amp, rnd, caps){
        var w = 256, h = 100, cv = this.canvas(name, w, h), ctx = cv.getContext('2d');
        var k1 = 2 + Math.floor(rnd() * 2), k2 = 5 + Math.floor(rnd() * 3), p1 = rnd() * 6.28, p2 = rnd() * 6.28;
        var top = x => {
            var t = x / w * 6.283, peak = 1 - Math.abs(Math.sin(t * k1 + p1));                   // pointed tops
            return h - (base * 0.55 + amp * Math.pow(peak, 1.3) + amp * 0.3 * Math.sin(t * k2 + p2));
        };
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h);
        for(var x = 0; x <= w; x++) ctx.lineTo(x, top(x));
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
        if(caps){ ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(0, 0, w, h - (base * 0.55 + amp * 0.7)); }
        return this.scene.add.tileSprite(0, this.groundTop + 6, config.width, h * 2, this.add(name, cv)).setOrigin(0, 1).setTileScale(2);
    }

    // a rare ore crystal sitting on the ground (it scrolls by with it)
    spawnOre(){
        var scene = this.scene, kind = Phaser.Math.Between(0, 2), key = 'sf_ore' + kind;
        if(!scene.textures.exists(key)){
            var cols = [['#7fe0ff', '#2a9fd0'], ['#ff8ae0', '#c0409f'], ['#ffe26a', '#d08a10']][kind];
            var cv = this.canvas('ore', 18, 22), c = cv.getContext('2d');
            c.fillStyle = cols[1]; c.beginPath(); c.moveTo(9, 0); c.lineTo(17, 8); c.lineTo(14, 21); c.lineTo(4, 21); c.lineTo(1, 8); c.closePath(); c.fill();
            c.fillStyle = cols[0]; c.beginPath(); c.moveTo(9, 0); c.lineTo(17, 8); c.lineTo(9, 10); c.closePath(); c.fill();
            c.beginPath(); c.moveTo(9, 0); c.lineTo(1, 8); c.lineTo(5, 12); c.lineTo(9, 10); c.closePath(); c.globalAlpha = 0.6; c.fill();
            c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1; c.strokeRect(8, 14, 1, 1);
            scene.textures.addCanvas(key, cv);
        }
        var y = this.groundTop - 18;
        var glow = scene.add.circle(config.width + 40, y, 26, [0x7fe0ff, 0xff8ae0, 0xffe26a][kind], 0.28).setDepth(0.6);
        var img = scene.add.image(config.width + 40, y, key).setScale(2.2).setDepth(0.7);
        scene.tweens.add({targets: glow, alpha: 0.1, scale: 1.3, duration: 700, yoyo: true, repeat: -1});
        this.ores.push({img: img, glow: glow});
    }

    update(dt){
        var sp = 150 * dt;
        this.far.tilePositionX += 6 * dt / 2; this.near.tilePositionX += 22 * dt / 2;
        this.clouds.tilePositionX += 5 * dt / 2;
        this.ground.tilePositionX += sp / 2;
        this.nextOre -= dt;
        if(this.nextOre <= 0){ this.nextOre = Phaser.Math.FloatBetween(5, 8); this.spawnOre(); }
        this.ores = this.ores.filter(o => {
            o.img.x -= sp; o.glow.x = o.img.x;
            if(o.img.x < -40){ o.img.destroy(); o.glow.destroy(); return false; }
            return true;
        });
    }

    destroy(){
        this.parts.forEach(p => p.destroy());
        this.ores.forEach(o => { o.img.destroy(); o.glow.destroy(); });
        this.keys.forEach(k => { if(this.scene.textures.exists(k)) this.scene.textures.remove(k); });
    }
}
