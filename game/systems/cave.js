// Procedural cave: a scrolling tunnel made from top_platform.png / bottom_platform.png.
//
// How it stays fair:
//  * The cave is a smooth curve through random control points. Each point picks a gap size and a
//    centre, but never moves more than a small step from the previous one, so the walls change
//    gently and the player always has time to react.
//  * The gap is never smaller than `minGap` (much bigger than the ship), and after a tight spot the
//    next gap is always wide (a "breather").
//  * The tunnel opens up smoothly at the start and the end of the level.
//
// How it looks: the platform pictures are cut into 8px slices. Every column of the cave puts a slice
// of the jagged rock edge on top of the smooth curve, and fills the rest with the rock colour.

var CAVE_PROFILE = null;

// Called once at boot: reads the rock pictures to find the real edge of the rock in every slice.
function buildCaveProfile(textures){
    var SW = 8;
    function scan(key, isTop){
        var tex = textures.get(key), img = tex.getSourceImage();
        var cv = document.createElement('canvas');
        cv.width = img.width; cv.height = img.height;
        var ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0);
        var d = ctx.getImageData(0, 0, cv.width, cv.height).data, edge = [];
        for(var x = 0; x < cv.width; x++){
            var e = isTop ? 0 : cv.height;
            if(isTop){
                for(var y = cv.height - 1; y >= 0; y--) if(d[(y * cv.width + x) * 4 + 3] > 40){ e = y + 1; break; }
            }
            else{
                for(var y2 = 0; y2 < cv.height; y2++) if(d[(y2 * cv.width + x) * 4 + 3] > 40){ e = y2; break; }
            }
            edge.push(e);
        }
        var n = Math.floor(cv.width / SW), perSlice = [], sum = 0;
        for(var f = 0; f < n; f++){
            var slice = edge.slice(f * SW, f * SW + SW);
            // forgiving for the player: use the edge that leaves the most room
            perSlice.push(isTop ? Math.min.apply(null, slice) : Math.max.apply(null, slice));
        }
        edge.forEach(v => sum += v);
        if(!tex.has('s0')) for(var i = 0; i < n; i++) tex.add('s' + i, 0, i * SW, 0, SW, cv.height);
        var rock = ctx.getImageData(2, 2, 1, 1).data;
        return {n: n, edge: perSlice, avg: sum / edge.length, h: cv.height, rock: (rock[0] << 16) | (rock[1] << 8) | rock[2]};
    }
    var top = scan('top_platform', true), bottom = scan('bottom_platform', false);
    CAVE_PROFILE = {n: Math.min(top.n, bottom.n), topEdge: top.edge, bottomEdge: bottom.edge,
                    avgTop: top.avg, avgBottom: bottom.avg, topH: top.h, bottomH: bottom.h, rock: top.rock};
}

class Cave{
    // opts: speed (px/s), duration (s), minGap, maxGap (px)
    constructor(scene, opts){
        this.scene = scene;
        this.p = Object.assign({speed: 110, duration: 55, minGap: 250, maxGap: 400, ramp: 520, spacing: 200}, opts);
        this.W = config.width; this.H = config.height; this.colW = 8;
        this.prof = CAVE_PROFILE;

        this.scrollX = 0;                         // world x of the left edge of the screen
        this.startX = this.W + 40;                // where the tunnel begins (just off the right edge)
        this.endX = this.startX + this.p.speed * this.p.duration;
        this.points = [];
        this.cols = new Map();
        this.visible = new Map();
        this.pool = [];
        this.active = true;
        this.finished = false;
        this.gfx = scene.add.graphics().setDepth(0.5);
    }

    // ---------- the shape ----------
    addPoint(){
        var p = this.p, R = Phaser.Math.RND, prev = this.points[this.points.length - 1], gap, center;
        if(!prev){ gap = p.maxGap; center = this.H / 2; }
        else{
            var breather = prev.gap < p.minGap + 40;                       // after a tight spot, open up
            gap = R.between(breather ? (p.minGap + p.maxGap) / 2 : p.minGap, p.maxGap);
            gap = Phaser.Math.Clamp(gap, prev.gap - 80, prev.gap + 80);   // gentle change
            gap = Phaser.Math.Clamp(gap, p.minGap, p.maxGap);
            center = prev.center + R.between(-70, 70);                     // gentle drift
        }
        center = Phaser.Math.Clamp(center, 60 + gap / 2, this.H - 40 - gap / 2);   // stay on screen
        this.points.push({gap: gap, center: center});
    }

    point(j){
        while(this.points.length <= j) this.addPoint();
        return this.points[j];
    }

    // 0 = fully open, 1 = full cave (opens smoothly at both ends)
    openness(xw){
        var r = this.p.ramp, s = t => { t = Phaser.Math.Clamp(t, 0, 1); return t * t * (3 - 2 * t); };
        return s((xw - this.startX) / r) * s((this.endX - xw) / r);
    }

    // smooth curve edges (top, bottom) at a world x
    macro(xw){
        var sp = this.p.spacing, j = Math.max(0, Math.floor(xw / sp)), t = Math.max(0, xw / sp - j);
        var a = this.point(j), b = this.point(j + 1), s = t * t * (3 - 2 * t);
        var center = a.center + (b.center - a.center) * s, gap = a.gap + (b.gap - a.gap) * s;
        var r = this.openness(xw);
        return {top: Phaser.Math.Linear(-200, center - gap / 2, r), bottom: Phaser.Math.Linear(this.H + 200, center + gap / 2, r)};
    }

    col(k){
        var c = this.cols.get(k);
        if(c) return c;
        var P = this.prof, N = P.n, m = this.macro(k * this.colW + this.colW / 2);
        var ph = ((k % (2 * N)) + 2 * N) % (2 * N);          // mirror every other tile so the seams match
        var f = ph < N ? ph : 2 * N - 1 - ph;
        c = {k: k, f: f, flip: ph >= N,
             ceilY: m.top - P.avgTop, floorY: m.bottom - P.avgBottom,
             ceilEdge: m.top - P.avgTop + P.topEdge[f], floorEdge: m.bottom - P.avgBottom + P.bottomEdge[f]};
        this.cols.set(k, c);
        return c;
    }

    // ---------- queries used by the game ----------
    macroAt(sx){ return this.macro(sx + this.scrollX); }                       // smooth middle section at a screen x
    edgesAt(sx){ var c = this.col(Math.floor((sx + this.scrollX) / this.colW)); return {ceil: c.ceilEdge, floor: c.floorEdge}; }
    solidAt(sx, sy){ var e = this.edgesAt(sx); return sy < e.ceil || sy > e.floor; }

    hitTest(left, right, top, bottom){
        var k0 = Math.floor((left + this.scrollX) / this.colW), k1 = Math.floor((right + this.scrollX) / this.colW);
        for(var k = k0; k <= k1; k++){
            var c = this.col(k);
            if(top < c.ceilEdge || bottom > c.floorEdge) return true;
        }
        return false;
    }

    // keep something (an enemy, a pickup) inside the open space
    clampInside(obj, half){
        var e = this.edgesAt(obj.x), lo = e.ceil + half + 3, hi = e.floor - half - 3;
        if(hi < lo) obj.y = (e.ceil + e.floor) / 2;
        else if(obj.y < lo){ obj.y = lo; return -1; }
        else if(obj.y > hi){ obj.y = hi; return 1; }
        return 0;
    }

    // ---------- drawing ----------
    acquire(){
        var v = this.pool.pop();
        if(!v){
            v = {c: this.scene.add.image(0, 0, 'top_platform').setOrigin(0, 0).setDepth(0.6),
                 f: this.scene.add.image(0, 0, 'bottom_platform').setOrigin(0, 0).setDepth(0.6)};
        }
        return v;
    }

    update(delta){
        if(!this.active) return;
        this.scrollX += this.p.speed * delta / 1000;
        if(this.scrollX >= this.endX) return this.finish();

        var W = this.W, H = this.H, w = this.colW, P = this.prof;
        var k0 = Math.floor(this.scrollX / w) - 1, k1 = Math.floor((this.scrollX + W) / w) + 1;

        this.visible.forEach((v, k) => {
            if(k < k0){ v.c.setVisible(false); v.f.setVisible(false); this.pool.push(v); this.visible.delete(k); }
        });
        this.cols.forEach((c, k) => { if(k < k0 - 4) this.cols.delete(k); });

        this.gfx.clear();
        this.gfx.fillStyle(P.rock, 1);
        for(var k = k0; k <= k1; k++){
            var c = this.col(k), v = this.visible.get(k);
            if(!v){
                v = this.acquire();
                v.c.setFrame('s' + c.f).setFlipX(c.flip).setY(c.ceilY).setVisible(c.ceilY + P.topH > -2);
                v.f.setFrame('s' + c.f).setFlipX(c.flip).setY(c.floorY).setVisible(c.floorY < H + 2);
                this.visible.set(k, v);
            }
            var x = Math.round(k * w - this.scrollX);
            v.c.setX(x); v.f.setX(x);
            if(c.ceilY + 2 > 0) this.gfx.fillRect(x, 0, w + 1, c.ceilY + 2);
            var fy = c.floorY + P.bottomH - 2;
            if(fy < H) this.gfx.fillRect(x, fy, w + 1, H - fy);
        }
    }

    finish(){
        this.active = false;
        this.finished = true;
        this.destroy();
    }

    destroy(){
        this.active = false;
        this.gfx.destroy();
        this.visible.forEach(v => { v.c.destroy(); v.f.destroy(); });
        this.pool.forEach(v => { v.c.destroy(); v.f.destroy(); });
        this.visible.clear(); this.pool = [];
    }
}
