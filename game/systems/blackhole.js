// A BLACK HOLE (Explorer only). It drifts by like a planet, but it follows a few of the real rules:
//  - gravity gets stronger as 1/r^2, so you can fly away from far off, but not from close
//  - there is a point of no return: where the pull is stronger than your engines (escape speed). Closer than that you are lost
//  - at the event horizon nothing comes back; stuff that falls in is gone. Light is bent around it (the bright ring) and
//    the stars around it are stretched along the curve (lensing)
//  - the accretion disk is a hot, fast spinning ring: white inside, red outside, and the side moving toward you is brighter
//  - the ship is stretched into a noodle ("spaghettification") as the tide pulls its nose harder than its tail,
//    and it turns red and dim (gravitational redshift) on the way down
class BlackHole {
    constructor(scene, x, y){
        this.scene = scene;
        this.x = x; this.y = y;
        this.rs = 30;                                           // the event horizon radius
        this.speed = 24;                                        // it scrolls by slowly, like a planet
        this.G = scene.stats.speed * Math.pow(this.rs * 2.7, 2); // pull speed = G / r^2: it equals your engine speed at 2.7 horizons
        this.gfx = scene.add.graphics().setDepth(-3);
        this.warn = scene.add.graphics().setDepth(-2);
        this.t = 0;
        this.diving = false;
        // the particles of the disk (their orbit speed falls with the radius, like a real orbit)
        this.disk = [];
        for(var i = 0; i < 420; i++){
            var r = this.rs * (1.9 + Math.pow(Math.random(), 1.4) * 3.4);
            this.disk.push({r: r, a: Math.random() * 6.283, w: 2.6 * Math.pow(this.rs * 2 / r, 1.5), s: Math.random() < 0.15 ? 3 : 2});
        }
        // stars around it, bent into arcs
        this.stars = [];
        for(var j = 0; j < 110; j++){
            var rr = this.rs * (1.5 + Math.pow(Math.random(), 1.8) * 7);
            this.stars.push({r: rr, a: Math.random() * 6.283, w: 0.9 * Math.pow(this.rs * 3 / rr, 1.2), l: 0.08 + 0.5 * (this.rs * 3 / rr)});
        }
        this.size = this.rs * 8.5;                              // how far the picture reaches
    }

    // how fast the pull moves you (px/s) at a distance
    pull(r){ return this.G / (r * r); }

    // the point of no return for a ship with this engine speed
    noReturn(speed){ return Math.max(this.rs * 1.3, Math.sqrt(this.G / speed)); }

    update(dt){
        this.t += dt;
        this.x -= this.speed * dt;
        this.disk.forEach(p => { p.a += p.w * dt; });
        this.stars.forEach(s => { s.a += s.w * dt; });
        this.draw();
    }

    draw(){
        var g = this.gfx, cx = this.x, cy = this.y, rs = this.rs, tilt = -0.2, ct = Math.cos(tilt), st = Math.sin(tilt), squash = 0.26;
        g.clear();
        // 1. lensed stars: short arcs along the circle, longer and brighter close in
        for(var s of this.stars){
            var a0 = s.a, a1 = s.a + s.l;
            g.lineStyle(s.r < rs * 3 ? 2 : 1, 0xcfe6ff, Math.min(0.75, 0.18 + rs * 2 / s.r * 0.45));
            g.beginPath(); g.arc(cx, cy, s.r, a0, a1, false); g.strokePath();
        }
        // 2. the far side of the disk and the bent image of it, over and under the hole
        this.drawDisk(g, cx, cy, ct, st, squash, true);
        for(var k = 0; k < 4; k++){
            g.lineStyle(7 - k * 1.4, k === 0 ? 0xff9a3c : (k === 1 ? 0xffc46a : 0xfff0c0), 0.13 + k * 0.14);
            g.beginPath(); g.arc(cx, cy, rs * (1.52 + k * 0.045), Math.PI * 1.08, Math.PI * 1.92, false); g.strokePath();     // the top arc
        }
        g.lineStyle(3, 0xff8a3a, 0.4);
        g.beginPath(); g.arc(cx, cy, rs * 1.6, Math.PI * 0.2, Math.PI * 0.8, false); g.strokePath();                       // the thinner bottom arc
        // 3. the hole itself: black, with the thin bright photon ring
        g.fillStyle(0xfff3d0, 0.12); g.fillCircle(cx, cy, rs * 1.28);
        g.fillStyle(0x000000, 1); g.fillCircle(cx, cy, rs * 1.08);
        g.lineStyle(2, 0xfff0c8, 0.9); g.strokeCircle(cx, cy, rs * 1.12);
        // 4. the near side of the disk, in front of the hole
        this.drawDisk(g, cx, cy, ct, st, squash, false);
    }

    drawDisk(g, cx, cy, ct, st, squash, farSide){
        var rs = this.rs;
        // the glowing gas: rings of light from hot white (inside) to deep red (outside); only one half is drawn per pass
        for(var ri = 0; ri < 26; ri++){
            var u = ri / 25, rr = rs * (1.9 + u * 3.4);
            g.lineStyle(3, u < 0.25 ? 0xfff0c8 : (u < 0.5 ? 0xffc04a : (u < 0.78 ? 0xff7a2a : 0xb8321a)), 0.34 * (1 - u * 0.55));
            g.beginPath();
            for(var q = 0; q <= 20; q++){
                var ang = (farSide ? Math.PI : 0) + q / 20 * Math.PI, lx = Math.cos(ang) * rr, ly = Math.sin(ang) * rr * squash;
                var px = cx + lx * ct - ly * st, py = cy + lx * st + ly * ct;
                if(q === 0) g.moveTo(px, py); else g.lineTo(px, py);
            }
            g.strokePath();
        }
        for(var p of this.disk){
            var sn = Math.sin(p.a);
            if(farSide ? sn >= 0 : sn < 0) continue;
            var lx = Math.cos(p.a) * p.r, ly = sn * p.r * squash;
            var x = cx + lx * ct - ly * st, y = cy + lx * st + ly * ct;
            var heat = 1 - Phaser.Math.Clamp((p.r / rs - 1.9) / 3.4, 0, 1);            // 1 = hot, inside
            var beam = Math.cos(p.a) > 0 ? 1 : 0.5;                                        // the side coming toward us is brighter (Doppler beaming)
            var col = heat > 0.66 ? 0xfff4d6 : (heat > 0.33 ? 0xffc04a : (heat > 0.12 ? 0xff7a2a : 0xc4381c));
            g.fillStyle(col, (0.35 + 0.6 * heat) * beam);
            g.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s);
        }
    }

    destroy(){
        this.gfx.destroy();
        this.warn.destroy();
    }
}
