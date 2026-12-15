// Generates placeholder sprite strips in the hand-drawn style of the game
// (thick black outlines, flat colors, grumpy faces).
// Run:  node tools/make_sprites.mjs
// To replace one with your own art, just overwrite the PNG with a strip of the same frame size.
import {deflateSync, crc32} from 'node:zlib';
import {writeFileSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const OUT = process.env.SPRITE_OUT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sprites');
mkdirSync(OUT, {recursive: true});

// ---------- tiny raster canvas ----------
class Canvas {
    constructor(w, h){ this.w = w; this.h = h; this.px = new Uint8Array(w * h * 4); }
    set(x, y, c, a = 255){
        if(x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        const i = (y * this.w + x) * 4;
        this.px[i] = c[0]; this.px[i+1] = c[1]; this.px[i+2] = c[2]; this.px[i+3] = a;
    }
    // paint a shape (predicate) with a black outline of `ol` pixels
    shape(inside, color, ol = 2){
        const pts = [];
        for(let y = 0; y < this.h; y++) for(let x = 0; x < this.w; x++) if(inside(x + 0.5, y + 0.5)) pts.push([x, y]);
        if(ol > 0){
            for(let y = 0; y < this.h; y++) for(let x = 0; x < this.w; x++){
                let hit = false;
                for(let dy = -ol; dy <= ol && !hit; dy++) for(let dx = -ol; dx <= ol; dx++){
                    if(dx*dx + dy*dy <= ol*ol + 1 && inside(x + dx + 0.5, y + dy + 0.5)){ hit = true; break; }
                }
                if(hit) this.set(x, y, [0, 0, 0]);
            }
        }
        for(const [x, y] of pts) this.set(x, y, color);
    }
    detail(inside, color){ this.shape(inside, color, 0); }
}

const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
const circle = (cx, cy, r) => (x, y) => (x-cx)**2 + (y-cy)**2 <= r*r;
const ellipse = (cx, cy, rx, ry) => (x, y) => ((x-cx)/rx)**2 + ((y-cy)/ry)**2 <= 1;
const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const line = (x0, y0, x1, y1, w) => (x, y) => {
    const dx = x1-x0, dy = y1-y0, t = Math.max(0, Math.min(1, ((x-x0)*dx + (y-y0)*dy) / (dx*dx + dy*dy)));
    return Math.hypot(x - (x0 + t*dx), y - (y0 + t*dy)) <= w/2;
};
const polygon = pts => (x, y) => {
    let c = false;
    for(let i = 0, j = pts.length - 1; i < pts.length; j = i++){
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if((yi > y) !== (yj > y) && x < (xj-xi) * (y-yi) / (yj-yi) + xi) c = !c;
    }
    return c;
};
const union = (...fs) => (x, y) => fs.some(f => f(x, y));

// angry face (looking at the player, i.e. facing left)
function grumpyFace(c, cx, cy, r, opts = {}){
    const e = r * 0.36, lw = opts.lw || 2;
    c.detail(circle(cx - e, cy - r*0.1, Math.max(1.5, r*0.13)), [0,0,0]);
    c.detail(circle(cx + e*0.8, cy - r*0.1, Math.max(1.5, r*0.13)), [0,0,0]);
    // eyebrows slanting down toward the middle
    c.detail(line(cx - e*1.6, cy - r*0.55, cx - e*0.3, cy - r*0.3, lw), [0,0,0]);
    c.detail(line(cx + e*1.4, cy - r*0.55, cx + e*0.2, cy - r*0.3, lw), [0,0,0]);
    // frown
    c.detail(line(cx - r*0.35, cy + r*0.5, cx - r*0.05, cy + r*0.3, lw), [0,0,0]);
    c.detail(line(cx - r*0.05, cy + r*0.3, cx + r*0.3, cy + r*0.5, lw), [0,0,0]);
    if(opts.teeth) c.detail(rect(cx - r*0.15, cy + r*0.34, cx + r*0.05, cy + r*0.46), [255,255,255]);
}

// ---------- PNG writer ----------
function writePng(name, frames, fw, fh, drawFrame){
    const c = new Canvas(fw * frames, fh);
    for(let f = 0; f < frames; f++){
        const sub = new Canvas(fw, fh);
        drawFrame(sub, f);
        for(let y = 0; y < fh; y++) for(let x = 0; x < fw; x++){
            const i = (y * fw + x) * 4, o = (y * c.w + f * fw + x) * 4;
            for(let k = 0; k < 4; k++) c.px[o + k] = sub.px[i + k];
        }
    }
    const raw = Buffer.alloc((c.w * 4 + 1) * c.h);
    for(let y = 0; y < c.h; y++){
        raw[y * (c.w * 4 + 1)] = 0;
        Buffer.from(c.px.buffer, y * c.w * 4, c.w * 4).copy(raw, y * (c.w * 4 + 1) + 1);
    }
    const chunk = (type, data) => {
        const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
        const td = Buffer.concat([Buffer.from(type), data]);
        const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
        return Buffer.concat([len, td, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(c.w, 0); ihdr.writeUInt32BE(c.h, 4); ihdr[8] = 8; ihdr[9] = 6;
    const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr),
        chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
    writeFileSync(path.join(OUT, name), png);
    console.log(`${name}: ${frames} frames of ${fw}x${fh}`);
}

// ---------- the sprites ----------

// Space mine: dark spiked ball with a blinking light (2 frames). The game makes it glow when it is hit.
writePng('mine.png', 2, 48, 48, (c, f) => {
    const cx = 24, cy = 24, pts = [];
    for(let i = 0; i < 16; i++){
        const a = i * Math.PI / 8, r = i % 2 ? 15 : 22;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    c.shape(polygon(pts), hex('#5d6d7e'), 2);
    c.shape(circle(cx, cy, 14), hex('#34495e'), 2);
    c.detail(circle(cx - 5, cy - 6, 3), hex('#85929e'));
    c.shape(circle(cx, cy, 6), f ? hex('#ffe066') : hex('#e74c3c'), 2);
    for(let i = 0; i < 16; i += 2){ const a = i * Math.PI / 8; c.detail(circle(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 2), hex('#f1c40f')); }
});

// Spinner: spiky orange star ball, 4 frames rotating (12 spikes => 30deg period)
writePng('spinner.png', 4, 48, 48, (c, f) => {
    const cx = 24, cy = 24, rot = f * (Math.PI / 12 / 2);
    const pts = [];
    for(let i = 0; i < 24; i++){
        const a = rot + i * Math.PI / 12, r = i % 2 ? 14 : 21;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    c.shape(polygon(pts), hex('#f39c12'), 2);
    c.shape(circle(cx, cy, 12), hex('#f7dc6f'), 2);
    grumpyFace(c, cx, cy + 1, 10);
});

// Shooter: blue face with a gray cannon on the front, muzzle flash on frame 2
writePng('shooter.png', 2, 64, 48, (c, f) => {
    c.shape(polygon([[44,10],[62,2],[56,16],[64,22],[54,26],[60,38],[44,30]]), hex('#e74c3c'), 2); // tail fin
    c.shape(rect(10, 19, 30, 29), hex('#95a5a6'), 2);                                              // barrel
    c.shape(rect(8, 16, 13, 32), hex('#7f8c8d'), 2);                                               // muzzle ring
    if(f === 1) c.shape(circle(5, 24, 5), hex('#f7dc6f'), 1);
    c.shape(circle(38, 24, 17), hex('#3498db'), 2);
    c.detail(circle(34, 14, 3), hex('#aed6f1'));
    grumpyFace(c, 38, 25, 16);
});

// Charger: red face with horns, spiky yellow tail (longer on frame 2)
writePng('charger.png', 2, 64, 44, (c, f) => {
    const t = f ? 0 : 6;
    c.shape(polygon([[40,14],[56+t,6],[50+t,16],[62+t,22],[50+t,26],[56+t,38],[40,30]]), hex('#f1c40f'), 2); // flame tail
    c.shape(polygon([[16,12],[12,0],[26,8]]), hex('#ecf0f1'), 2);   // horns
    c.shape(polygon([[34,8],[40,0],[42,12]]), hex('#ecf0f1'), 2);
    c.shape(circle(26, 24, 18), hex('#e74c3c'), 2);
    grumpyFace(c, 26, 25, 17, {teeth: true});
});

// Splitter (big): two-lobed teal blob that breaks into two minis
writePng('splitter.png', 2, 80, 72, (c, f) => {
    const w = f ? 2 : -2;
    c.shape(polygon([[58,22],[78,12+w],[70,30],[80,40],[66,46],[76,62-w],[56,50]]), hex('#1abc9c'), 2);
    c.shape(union(circle(30, 22 + w, 18), circle(34, 48 - w, 20)), hex('#48c9b0'), 2);
    c.detail(line(22, 40, 44, 36, 2), [0,0,0]); // crack
    grumpyFace(c, 32, 32, 20, {teeth: true});
});
writePng('splitter_mini.png', 2, 40, 36, (c, f) => {
    const w = f ? 1 : -1;
    c.shape(polygon([[26,10],[38,6+w],[34,18],[40,24],[30,28],[36,34-w],[24,28]]), hex('#1abc9c'), 2);
    c.shape(circle(18, 18, 13), hex('#48c9b0'), 2);
    grumpyFace(c, 18, 19, 12);
});

// Enemy bullet: pink orb
writePng('enemy_bullet.png', 2, 16, 16, (c, f) => {
    c.shape(circle(8, 8, f ? 6 : 5.5), hex('#ff6fb5'), 2);
    c.detail(circle(6, 6, 1.6), hex('#ffffff'));
});

// ---------- power-ups ----------
// 12 pickups x 2 frames (frame 2 has a sparkle). Order must match `frame` in game/config/powerupTypes.js
const white = [255,255,255], black = [0,0,0];
const orbs = [
    ['#3498db', c => {   // 0 shield
        c.shape(polygon([[9,8],[23,8],[23,17],[16,25],[9,17]]), white, 1);
        c.detail(polygon([[12,11],[20,11],[20,16],[16,21],[12,16]]), hex('#85c1e9'));
    }],
    ['#f1c40f', c => {   // 1 rapid fire
        c.detail(line(9,10,15,16,3.2), black); c.detail(line(15,16,9,22,3.2), black);
        c.detail(line(17,10,23,16,3.2), black); c.detail(line(23,16,17,22,3.2), black);
    }],
    ['#9b59b6', c => {   // 2 triple shot
        c.detail(line(8,16,24,8,3), white); c.detail(line(8,16,24,16,3), white); c.detail(line(8,16,24,24,3), white);
    }],
    ['#fadbd8', c => {   // 3 heart
        c.shape(union(circle(12.5,13,4.8), circle(19.5,13,4.8), polygon([[8,15],[24,15],[16,25]])), hex('#e74c3c'), 1);
    }],
    ['#f39c12', c => {   // 4 bomb
        c.shape(circle(15,19,7), black, 1);
        c.detail(circle(13,17,1.8), hex('#85929e'));
        c.detail(line(19,13,22,9,2.2), white);
        c.detail(circle(23,8,2.8), hex('#f7dc6f'));
    }],
    ['#d6eaf8', c => {   // 5 magnet
        c.detail((x,y) => { const d = Math.hypot(x-16, y-14); return d >= 4.5 && d <= 9 && y <= 16; }, hex('#e74c3c'));
        c.detail(rect(7,14,11.5,22), hex('#e74c3c')); c.detail(rect(20.5,14,25,22), hex('#e74c3c'));
        c.detail(rect(7,20,11.5,24), white); c.detail(rect(20.5,20,25,24), white);
    }],
    ['#2ecc71', c => {   // 6 score x2
        c.detail(line(7,11,14,20,3), black); c.detail(line(14,11,7,20,3), black);
        c.detail(line(17,11,24,11,2.6), white); c.detail(line(24,11,24,16,2.6), white);
        c.detail(line(24,16,17,17,2.6), white); c.detail(line(17,17,17,21,2.6), white); c.detail(line(17,21,25,21,2.6), white);
    }],
    ['#e67e22', c => {   // 7 speed
        c.shape(polygon([[18,6],[9,17],[15,17],[13,26],[23,14],[16.5,14]]), white, 1);
    }],
    ['#00bcd4', c => {   // 8 charge shot: a big glowing orb with rays
        for(let a = 0; a < 8; a++){ const r = a * Math.PI / 4; c.detail(line(16 + Math.cos(r) * 7, 16 + Math.sin(r) * 7, 16 + Math.cos(r) * 11.5, 16 + Math.sin(r) * 11.5, 2), white); }
        c.shape(circle(16, 16, 6), white, 1);
        c.detail(circle(16, 16, 3), hex('#a2f1ff'));
    }],
    ['#16a085', c => {   // 9 double shot: two parallel beams
        c.detail(line(7,12,25,12,3.2), white); c.detail(line(7,20,25,20,3.2), white);
        c.detail(circle(25,12,2.2), white); c.detail(circle(25,20,2.2), white);
    }],
    ['#c0392b', c => {   // 10 big laser: one thick beam with a hot core
        c.detail(rect(6,10.5,26,21.5), white);
        c.detail(rect(6,13.5,26,18.5), hex('#f9e79f'));
        c.detail(circle(6,16,5), white); c.detail(circle(6,16,2.6), hex('#f9e79f'));
    }],
    ['#2980b9', c => {   // 11 bounce beam: a zig-zag bolt
        c.detail(line(6,22,12,10,3), white); c.detail(line(12,10,19,22,3), white); c.detail(line(19,22,26,10,3), white);
        c.detail(circle(26,10,2.2), hex('#a9dfff'));
    }]
];
writePng('powerups.png', orbs.length * 2, 32, 32, (c, f) => {
    const [color, symbol] = orbs[f >> 1];
    c.shape(circle(16, 16, f & 1 ? 13.5 : 13), hex(color), 2);
    symbol(c);
    if(f & 1){ c.detail(circle(8.5, 8.5, 1.6), white); c.detail(circle(24, 23, 1.2), white); }
});

// Shield bubble: translucent cyan ellipse with a bright rim (alpha PNG)
writePng('shield_bubble.png', 1, 210, 90, c => {
    for(let y = 0; y < 90; y++) for(let x = 0; x < 210; x++){
        const d = ((x + 0.5 - 105) / 103) ** 2 + ((y + 0.5 - 45) / 43) ** 2;
        if(d <= 1) c.set(x, y, d > 0.9 ? hex('#aef0ff') : hex('#5dade2'), d > 0.9 ? 230 : 70);
    }
    c.detail(ellipse(60, 22, 18, 5), white);
});

// ---------- energy pellets and pilots ----------
// Energy pellet: a glowing green orb with a lightning bolt, pulsing (4 frames). (file is still coin.png)
writePng('coin.png', 4, 20, 20, (c, f) => {
    const r = [7, 7.8, 8.6, 7.8][f];
    c.shape(circle(10, 10, r), hex('#2ecc71'), 2);
    c.detail(circle(10, 10, r - 2.5), hex('#82e0aa'));
    c.detail(polygon([[11.5,4.2],[6.5,10.8],[9.5,10.8],[8.5,15.8],[13.5,9],[10.5,9]]), hex('#fff9c4'));
});

// Shield icon for the HUD
writePng('shield_icon.png', 1, 18, 20, c => {
    c.shape(polygon([[2,3],[9,1],[16,3],[16,10],[9,19],[2,10]]), hex('#5dade2'), 2);
    c.detail(polygon([[5,5],[9,4],[9,15],[5,10]]), hex('#aed6f1'));
});

// Pilot portraits (placeholders: friendly faces, unlike the grumpy enemies)
function smileFace(c, cx, cy, r){
    c.detail(circle(cx - r*0.38, cy - r*0.05, 2.6), [0,0,0]);
    c.detail(circle(cx + r*0.38, cy - r*0.05, 2.6), [0,0,0]);
    c.detail(line(cx - r*0.4, cy + r*0.42, cx - r*0.15, cy + r*0.58, 2.4), [0,0,0]);
    c.detail(line(cx - r*0.15, cy + r*0.58, cx + r*0.15, cy + r*0.58, 2.4), [0,0,0]);
    c.detail(line(cx + r*0.15, cy + r*0.58, cx + r*0.4, cy + r*0.42, 2.4), [0,0,0]);
    c.detail(circle(cx - r*0.62, cy + r*0.3, 3.5), hex('#f1948a'));   // blush
    c.detail(circle(cx + r*0.62, cy + r*0.3, 3.5), hex('#f1948a'));
}
// Baus: short brown hair, blue shirt, red tie
const drawBaus = c => {
    c.shape(ellipse(48, 86, 38, 22), hex('#3498db'), 2);                       // shirt
    c.shape(polygon([[48,66],[42,76],[48,94],[54,76]]), hex('#e74c3c'), 2);   // tie
    c.shape(ellipse(48, 30, 32, 24), hex('#6e4b2a'), 2);                       // hair back
    c.shape(circle(48, 46, 30), hex('#f5cba7'), 2);                            // face
    c.shape(polygon([[18,40],[24,18],[48,10],[72,18],[78,40],[66,30],[48,34],[32,28]]), hex('#6e4b2a'), 2); // fringe
    smileFace(c, 48, 52, 30);
};
writePng('portrait_baus.png', 1, 96, 96, drawBaus);
// Bin: dark hair with a bun and a pink bow, teal shirt
const drawBin = c => {
    c.shape(ellipse(48, 86, 38, 22), hex('#1abc9c'), 2);                       // shirt
    c.shape(circle(48, 12, 11), hex('#2c3e50'), 2);                            // bun
    c.shape(ellipse(48, 48, 36, 38), hex('#2c3e50'), 2);                       // hair back
    c.shape(circle(48, 50, 29), hex('#f0b27a'), 2);                            // face
    c.shape(polygon([[19,46],[24,24],[48,16],[72,24],[77,46],[64,34],[48,38],[34,32]]), hex('#2c3e50'), 2); // fringe
    c.shape(union(polygon([[60,16],[74,8],[74,24]]), polygon([[60,16],[46,8],[46,24]])), hex('#ff6fb5'), 2); // bow
    smileFace(c, 48, 56, 29);
};
writePng('portrait_bin.png', 1, 96, 96, drawBin);

// Small heart for the lives counter in the top bar
writePng('heart_icon.png', 1, 20, 18, c => {
    c.shape(union(circle(6.5, 6.5, 5), circle(13.5, 6.5, 5), polygon([[1.8, 8], [18.2, 8], [10, 17]])), hex('#e74c3c'), 1);
    c.detail(circle(5, 5, 1.6), white);
});

// ---------- space worm (cave enemy) ----------
// Head: pink, chomping jaws. Frame 2 has the mouth wide open.
writePng('worm_head.png', 2, 60, 50, (c, f) => {
    c.shape(polygon([[42,10],[56,2],[52,16],[60,22]]), hex('#f7dc6f'), 2);        // little yellow crest
    c.shape(circle(30, 26, 22), hex('#ff7aa8'), 2);
    c.detail(circle(40, 14, 3), hex('#ffc2d6'));
    if(f === 1){
        c.shape(ellipse(20, 36, 11, 8), black, 0);                                     // open mouth
        c.detail(polygon([[12,30],[16,36],[19,30]]), white); c.detail(polygon([[22,30],[26,36],[29,30]]), white);
        grumpyFace(c, 30, 20, 18);
    }
    else grumpyFace(c, 30, 26, 20, {teeth: true});
});
// Body segment: pink ball with yellow spots (spots swap places between frames = wiggle)
writePng('worm_body.png', 2, 40, 40, (c, f) => {
    c.shape(circle(20, 20, 16 + f * 0.5), hex('#ff7aa8'), 2);
    const spots = f ? [[14,13],[26,22],[16,27]] : [[25,13],[13,22],[24,27]];
    spots.forEach(([x, y]) => c.detail(circle(x, y, 3), hex('#f7dc6f')));
});

// ---------- app icon (home screen on tablets / phones) ----------
function drawIcon(c, size){
    const base = new Canvas(192, 192);
    for(let y = 0; y < 192; y++) for(let x = 0; x < 192; x++) base.set(x, y, hex('#10142e'));
    for(let i = 0; i < 40; i++) base.set((i * 73 + 19) % 192, (i * 41 + 7) % 192, white);       // stars
    for(const [fn, ox] of [[drawBaus, 0], [drawBin, 96]]){
        const t = new Canvas(96, 96); fn(t);
        for(let y = 0; y < 96; y++) for(let x = 0; x < 96; x++){
            const i = (y * 96 + x) * 4;
            if(t.px[i + 3]) base.set(ox + x, 48 + y, [t.px[i], t.px[i+1], t.px[i+2]]);
        }
    }
    for(let y = 0; y < size; y++) for(let x = 0; x < size; x++){
        const i = (Math.floor(y * 192 / size) * 192 + Math.floor(x * 192 / size)) * 4;
        c.set(x, y, [base.px[i], base.px[i+1], base.px[i+2]]);
    }
}
writePng('../../icon-192.png', 1, 192, 192, c => drawIcon(c, 192));
writePng('../../icon-512.png', 1, 512, 512, c => drawIcon(c, 512));

// ---------- planets (map nodes, distant backdrop planets) ----------
// 12 frames of 96x96:  0 earth, 1 orange, 2 purple, 3 ringed, 4 red, 5 ice, 6 pink gas, 7 green, 8 yellow,
//                      9 earth 2.0, 10 moon, 11 boss planet (angry)
const inCircle = (cx, cy, r) => circle(cx, cy, r);
const clipped = (cr, fn) => (x, y) => cr(x, y) && fn(x, y);
writePng('planets.png', 12, 96, 96, (c, f) => {
    const cx = 48, cy = 48, R = 34, disc = inCircle(cx, cy, R);
    const planet = col => c.shape(circle(cx, cy, R), hex(col), 2);
    const spots = (col, list) => list.forEach(([x, y, r]) => c.detail(clipped(disc, circle(x, y, r)), hex(col)));
    const bands = (col, ys, w) => ys.forEach(y => c.detail(clipped(disc, line(8, y, 88, y, w)), hex(col)));
    if(f === 0){          // earth
        planet('#3498db');
        c.detail(clipped(disc, union(ellipse(38, 40, 13, 9), ellipse(58, 58, 10, 14), ellipse(54, 30, 8, 5))), hex('#2ecc71'));
        c.detail(clipped(disc, line(24, 52, 44, 48, 3)), white); c.detail(clipped(disc, line(50, 70, 70, 64, 3)), white);
    }
    else if(f === 1){ planet('#e67e22'); spots('#ca6f1e', [[36,38,7],[58,50,9],[44,64,5],[62,32,4]]); }
    else if(f === 2){ planet('#9b59b6'); bands('#8e44ad', [34, 46, 58], 5); bands('#c39bd3', [40, 52], 2); }
    else if(f === 3){     // ringed
        const ring = ellipse(cx, cy, 46, 13);
        c.shape(ring, hex('#d5a06a'), 2);
        c.shape(circle(cx, cy, 26), hex('#f5cba7'), 2);
        c.detail(clipped(inCircle(cx, cy, 26), line(10, 40, 86, 40, 4)), hex('#e5b98d'));
        c.detail((x, y) => y > cy + 3 && ring(x, y) && !ellipse(cx, cy, 36, 8)(x, y), hex('#d5a06a'));
    }
    else if(f === 4){ planet('#e74c3c'); spots('#c0392b', [[38,40,8],[56,56,10],[60,34,5]]); spots('#f1948a', [[34,34,3]]); }
    else if(f === 5){ planet('#85c1e9'); bands('#ffffff', [38, 52], 3); spots('#d6eaf8', [[58,38,6]]); }
    else if(f === 6){ planet('#f1948a'); bands('#ec7063', [34, 44, 54, 64], 4); }
    else if(f === 7){ planet('#58d68d'); spots('#28b463', [[36,42,9],[58,52,8],[48,66,6]]); }
    else if(f === 8){ planet('#f7dc6f'); spots('#f39c12', [[40,40,10],[58,58,7],[60,34,5]]); bands('#f5b041', [50], 3); }
    else if(f === 9){     // earth 2.0: bright halo, teal sea, pink and green land, a moon
        c.shape(circle(cx, cy, 40), hex('#d6eaf8'), 2);
        c.shape(circle(cx, cy, R), hex('#1abc9c'), 2);
        c.detail(clipped(disc, union(ellipse(38, 40, 13, 9), ellipse(58, 58, 10, 14))), hex('#82e0aa'));
        c.detail(clipped(disc, union(ellipse(54, 32, 8, 5), ellipse(34, 60, 7, 6))), hex('#f1948a'));
        c.shape(circle(82, 16, 7), hex('#bdc3c7'), 2);
        c.detail(polygon([[14,16],[17,22],[23,24],[17,27],[14,33],[11,27],[5,24],[11,22]]), hex('#f7dc6f'));
    }
    else if(f === 10){ planet('#bdc3c7'); spots('#95a5a6', [[38,40,7],[58,52,9],[44,64,5]]); }
    else if(f === 11){    // boss planet: angry red with horns
        c.shape(polygon([[26,26],[18,4],[40,20]]), white, 2); c.shape(polygon([[70,26],[78,4],[56,20]]), white, 2);
        planet('#c0392b');
        grumpyFace(c, cx, cy + 2, 26, {teeth: true});
    }
});

// ---------- asteroids (3 sizes x 2 shapes) ----------
const lcg = seed => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
function rock(c, cx, cy, r, seed, n = 11, rough = 0.3){
    const rnd = lcg(seed), pts = [];
    for(let i = 0; i < n; i++){
        const a = i * 2 * Math.PI / n, rr = r * (1 - rough + rnd() * rough);
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    const inside = polygon(pts);
    c.shape(inside, hex('#a8a29b'), 2);
    for(let i = 0; i < Math.max(2, Math.round(r / 12)); i++){            // craters
        const px = cx + (rnd() - 0.5) * r, py = cy + (rnd() - 0.5) * r, pr = r * (0.1 + rnd() * 0.12);
        c.detail(clipped(inside, circle(px, py, pr)), hex('#7f8c8d'));
        c.detail(clipped(inside, circle(px - pr * 0.3, py - pr * 0.3, pr * 0.4)), hex('#c9c4bd'));
    }
    return inside;
}
[['asteroid_l', 96, 42], ['asteroid_m', 56, 24], ['asteroid_s', 32, 13]].forEach(([name, size, r]) =>
    writePng(name + '.png', 2, size, size, (c, f) => rock(c, size / 2, size / 2, r, 7 + f * 31 + size)));

// ---------- bosses (big, drawn facing left) ----------
// Rock King: a huge angry asteroid wearing a gold crown
writePng('boss_rock.png', 1, 220, 200, c => {
    rock(c, 110, 112, 86, 99, 16, 0.18);
    c.shape(polygon([[68,40],[74,6],[92,28],[110,2],[128,28],[146,6],[152,40]]), hex('#f1c40f'), 3);
    c.detail(circle(110, 24, 5), hex('#e74c3c')); c.detail(circle(82, 30, 3), hex('#3498db')); c.detail(circle(138, 30, 3), hex('#3498db'));
    c.detail(circle(60, 140, 12), hex('#7f8c8d')); c.detail(circle(160, 150, 9), hex('#7f8c8d'));
    grumpyFace(c, 108, 114, 62, {lw: 6, teeth: true});
});
// Worm Queen: giant pink head, crown, wiggly body behind
writePng('boss_queen.png', 1, 250, 190, c => {
    [[196,118,34],[230,128,24]].forEach(([x, y, r]) => { c.shape(circle(x, y, r), hex('#ff9bbd'), 3); c.detail(circle(x - 6, y - 6, r * 0.22), hex('#f7dc6f')); });
    c.shape(circle(100, 104, 80), hex('#ff7aa8'), 3);
    c.shape(polygon([[58,40],[64,8],[82,30],[100,4],[118,30],[136,8],[142,40]]), hex('#f1c40f'), 3);
    c.detail(circle(100, 22, 5), hex('#3498db'));
    [[60,70],[130,66],[142,120],[56,128]].forEach(([x, y]) => c.detail(circle(x, y, 7), hex('#f7dc6f')));
    grumpyFace(c, 100, 98, 66, {lw: 6});
    c.shape(ellipse(88, 144, 34, 20), [0,0,0], 0);
    [[64,130],[82,130],[100,130],[118,130]].forEach(([x, y]) => c.detail(polygon([[x-7,y],[x+7,y],[x,y+16]]), white));
});
// Mothership: a saucer with an angry alien in the dome
writePng('boss_mother.png', 1, 270, 180, c => {
    c.shape(polygon([[220,96],[268,76],[256,100],[268,124],[220,112]]), hex('#f39c12'), 3);         // engine flame
    c.shape(ellipse(125, 116, 118, 38), hex('#95a5a6'), 3);
    c.shape(circle(125, 74, 56), hex('#58d68d'), 3);
    c.detail(clipped(circle(125, 74, 56), ellipse(125, 116, 118, 38)), hex('#95a5a6'));
    c.detail(ellipse(104, 48, 18, 8), hex('#d5f5e3'));
    grumpyFace(c, 125, 80, 34, {lw: 4, teeth: true});
    for(let i = 0; i < 7; i++) c.shape(circle(30 + i * 33, 120, 6), i % 2 ? hex('#f7dc6f') : hex('#e74c3c'), 2);
    c.shape(rect(100, 150, 150, 168), hex('#7f8c8d'), 2);                                              // underside cannon
});
