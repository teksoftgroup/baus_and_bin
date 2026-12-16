// Procedural bosses for Explorer: a boss is put together from the boss kit (assets/bosskit: body, eyes, mouth, arms,
// head piece) from a seed number. The same seed always gives the same boss. The pieces decide how it fights:
// every weapon arm, eye and mouth unlocks attacks, and the boss never uses the same attack twice in a row.
// (The drawing code is a plain-JS port of the kit's boss-factory.ts.)

function bossRng(seed){
    var a = seed >>> 0;
    return function(){
        a = (a + 0x6d2b79f5) >>> 0;
        var t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

var BossGen = {
    BODY_NAMES: {rock: 'ROCK', blob: 'BLOB', squid: 'SQUID', crystal: 'CRYSTAL', jelly: 'JELLY', urchin: 'URCHIN', armored: 'TANK'},
    MOUTH_NAMES: {fangs: 'FANGED', zigzag: 'JAGGED', roar: 'ROARING', frown: 'GLOOMY', mandibles: 'SNAPPING', lamprey: 'HUNGRY', stitched: 'STITCHED', smug: 'SMUG'},
    kit: null,
    lastKey: null,

    // the sprite sheet + the manifest, loaded by the boot scene
    getKit(scene){
        if(this.kit) return this.kit;
        var atlas = scene.cache.json.get('bosskit_atlas'), manifest = scene.cache.json.get('bosskit_manifest');
        var img = scene.textures.get('bosskit_png').getSourceImage();
        var frames = {};
        Object.keys(atlas.frames).forEach(k => { var f = atlas.frames[k].frame; frames[k] = {img: img, x: f.x, y: f.y, w: f.w, h: f.h}; });
        this.kit = {manifest: manifest, frames: frames};
        return this.kit;
    },

    partKey(file, pal){ return file.replace('{palette}', pal).replace(/\.png$/, ''); },

    // which arm slots mirror each other (so a boss is left-right symmetric)
    armGroups(body){
        var cx = body.center[0], used = {}, groups = [];
        body.arms.forEach((a, i) => {
            if(used[i]) return;
            used[i] = true;
            var j = body.arms.findIndex((b, k) => !used[k] && Math.abs(a[0] + b[0] - 2 * cx) < 8 && Math.abs(a[1] - b[1]) < 8);
            if(j >= 0){ used[j] = true; groups.push([i, j]); } else groups.push([i]);
        });
        return groups;
    },

    roll(m, seed){
        var r = bossRng(seed), pick = xs => xs[Math.floor(r() * xs.length)];
        var pals = Object.keys(m.palettes), body = pick(m.bodies), palette = pick(pals);
        var armPalette = r() < 0.6 ? palette : pick(pals);
        var organic = m.arms.filter(a => a.kind === 'organic'), weapons = m.arms.filter(a => a.kind === 'weapon');
        var mainArm = pick(organic), weaponArm = pick(weapons);
        var groups = this.armGroups(body), arms = [], usedWeapon = false;
        groups.forEach((g, gi) => {
            var forceOne = gi === groups.length - 1 && arms.length === 0;
            if(!forceOne && r() > 0.75) return;                      // most slots get an arm
            var useWeapon = !usedWeapon && r() < 0.5;                // a bit more weapons than the kit default: bosses should bite
            if(useWeapon) usedWeapon = true;
            var arm = useWeapon ? weaponArm : mainArm, scale = +(0.75 + r() * 0.3).toFixed(2);
            g.forEach(slot => arms.push({slot: slot, arm: arm.id, scale: scale}));
        });
        if(!arms.some(a => m.arms.find(p => p.id === a.arm).kind === 'weapon') && arms.length){     // always at least one weapon pair
            var g0 = groups[0]; arms = arms.filter(a => g0.indexOf(a.slot) < 0);
            g0.forEach(slot => arms.push({slot: slot, arm: weaponArm.id, scale: 0.9}));
        }
        return {seed: seed, palette: palette, armPalette: armPalette, body: body.id,
                eyeSet: r() < 0.6 ? 0 : Math.floor(r() * body.eyes.length), eye: pick(m.eyes).id, mouth: pick(m.mouths).id,
                top: r() < 0.55 ? pick(m.tops).id : null, arms: arms};
    },

    draw(kit, recipe, S){
        var m = kit.manifest, DEG = Math.PI / 180, body = m.bodies.find(b => b.id === recipe.body);
        var frame = (file, pal) => { var f = kit.frames[this.partKey(file, pal)]; if(!f) throw new Error('boss kit: missing ' + file); return f; };
        var margin = 230, W = Math.ceil((body.size[0] + margin * 2) * S), H = Math.ceil((body.size[1] + margin * 2) * S);
        var canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
        var ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.scale(S, S); ctx.translate(margin, margin);
        var place = (fr, part, x, y, angle, mirror, s) => {
            ctx.save(); ctx.translate(x, y); ctx.rotate(angle || 0); ctx.scale(mirror ? -s : s, s);
            ctx.drawImage(fr.img, fr.x, fr.y, fr.w, fr.h, -part.pivot[0], -part.pivot[1], part.size[0], part.size[1]);
            ctx.restore();
        };
        var tips = [];
        recipe.arms.forEach(a => {
            var part = m.arms.find(p => p.id === a.arm), slot = body.arms[a.slot], deg = slot[2];
            var mirror = Math.cos(deg * DEG) < 0, rot = (deg - (mirror ? 180 : 0)) * DEG;
            place(frame(part.file, recipe.armPalette), part, slot[0], slot[1], rot, mirror, a.scale);
            var tx = (part.tip[0] - part.pivot[0]) * a.scale * (mirror ? -1 : 1), ty = (part.tip[1] - part.pivot[1]) * a.scale;
            tips.push({x: slot[0] + tx * Math.cos(rot) - ty * Math.sin(rot), y: slot[1] + tx * Math.sin(rot) + ty * Math.cos(rot),
                       angle: deg * DEG, arm: part.id, kind: part.kind});
        });
        var bf = frame(body.file, recipe.palette);
        ctx.drawImage(bf.img, bf.x, bf.y, bf.w, bf.h, 0, 0, body.size[0], body.size[1]);
        var eyePart = m.eyes.find(e => e.id === recipe.eye), set = body.eyes[Math.min(recipe.eyeSet, body.eyes.length - 1)];
        set.points.forEach(p => place(frame(eyePart.file, ''), eyePart, p[0], p[1], 0, p[0] > body.center[0] + 2, set.scale));
        var mouth = m.mouths.find(p => p.id === recipe.mouth);
        place(frame(mouth.file, ''), mouth, body.mouth.at[0], body.mouth.at[1], 0, false, body.mouth.scale);
        if(recipe.top){ var top = m.tops.find(p => p.id === recipe.top); place(frame(top.file, recipe.palette), top, body.top[0], body.top[1], 0, false, 1); }

        // crop to what was drawn
        var d = ctx.getImageData(0, 0, W, H).data, x0 = W, y0 = H, x1 = -1, y1 = -1;
        for(var y = 0; y < H; y++) for(var x = 0; x < W; x++) if(d[(y * W + x) * 4 + 3] > 8){
            if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y;
        }
        x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W - 1, x1 + 2); y1 = Math.min(H - 1, y1 + 2);
        var cw = x1 - x0 + 1, ch = y1 - y0 + 1, out = document.createElement('canvas'); out.width = cw; out.height = ch;
        out.getContext('2d').drawImage(canvas, x0, y0, cw, ch, 0, 0, cw, ch);
        var to = (x, y) => ({x: (x + margin) * S - x0, y: (y + margin) * S - y0});
        return {canvas: out, w: cw, h: ch, origin: to(body.center[0], body.center[1]), radius: body.radius * S,
                tips: tips.map(t => Object.assign(t, to(t.x, t.y))), eyes: set.points.map(p => to(p[0], p[1])),
                mouth: to(body.mouth.at[0], body.mouth.at[1]), eyeId: recipe.eye, mouthId: recipe.mouth, topId: recipe.top};
    },

    // builds a boss from a seed, registers its picture and an enemy type for it. Returns the type key and a name.
    make(scene, seed){
        var kit = this.getKit(scene), recipe = this.roll(kit.manifest, seed);
        // bosses must fit the screen: pick a scale that keeps the whole thing about 400 px tall and 480 wide at most
        var S = 0.8, art = this.draw(kit, recipe, S);
        var fit = Math.min(1, 420 / art.h, 500 / art.w);
        if(fit < 0.97){ S = +(S * fit).toFixed(3); art = this.draw(kit, recipe, S); }

        var key = 'genboss_' + seed;
        if(this.lastKey && scene.textures.exists(this.lastKey)) scene.textures.remove(this.lastKey);
        if(scene.textures.exists(key)) scene.textures.remove(key);
        scene.textures.addCanvas(key, art.canvas);
        scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);        // smooth art: the game is pixelArt (nearest) otherwise
        this.lastKey = key;

        var kinds = {};
        art.tips.forEach(t => kinds[t.arm] = (kinds[t.arm] || 0) + 1);
        var name = [this.MOUTH_NAMES[recipe.mouth], this.BODY_NAMES[recipe.body]].join(' ') + (recipe.top === 'crown' ? ' KING' : '');
        var r = art.radius * 1.12;
        ENEMY_TYPES[key] = {
            texture: key, gen: true, hp: 70 + art.tips.length * 5, speed: [120, 120], move: 'genboss',
            body: [r * 2, r * 2], score: 1800, contactDies: false, name: name,
            art: {w: art.w, h: art.h, ox: art.origin.x, oy: art.origin.y, r: r, tips: art.tips, eyes: art.eyes, mouth: art.mouth, arms: kinds, eyeId: art.eyeId, mouthId: art.mouthId},
            bob: Math.max(0, Math.min(110, (config.height - 50 - art.h) / 2 - 12))
        };
        return {key: key, name: name, recipe: recipe};
    },

    // a small tentacled alien for a planet surface: the same kit, but only tentacles and no weapon arms, drawn small so it
    // reads as a mini boss. Returns the enemy type key.
    makeMini(scene, seed){
        var kit = this.getKit(scene), m = kit.manifest, recipe = this.roll(m, seed), r = bossRng(seed * 7 + 3);
        var body = m.bodies.find(b => b.id === recipe.body), arms = [];
        this.armGroups(body).forEach(g => g.forEach(slot => arms.push({slot: slot, arm: r() < 0.7 ? 'tentacle' : 'curl', scale: +(0.85 + r() * 0.3).toFixed(2)})));
        recipe.arms = arms; recipe.armPalette = recipe.palette; recipe.top = null;
        var S = 0.4, art = this.draw(kit, recipe, S), fit = Math.min(1, 118 / art.h, 140 / art.w);
        if(fit < 0.97){ S = +(S * fit).toFixed(3); art = this.draw(kit, recipe, S); }
        var key = 'alien_' + seed;
        if(scene.textures.exists(key)) scene.textures.remove(key);
        scene.textures.addCanvas(key, art.canvas);
        scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
        this.miniKeys = this.miniKeys || []; this.miniKeys.push(key);
        var rad = art.radius * 1.05;
        ENEMY_TYPES[key] = {
            texture: key, gen: true, hp: 7, speed: [60, 85], move: 'alien', fireDelay: 2300,
            body: [rad * 2, rad * 2], score: 120, contactDies: false,
            art: {w: art.w, h: art.h, ox: art.origin.x, oy: art.origin.y, r: rad, tips: art.tips, eyes: art.eyes, mouth: art.mouth, arms: {}, eyeId: art.eyeId, mouthId: art.mouthId}
        };
        return key;
    },

    clearMinis(scene){
        (this.miniKeys || []).forEach(k => { if(scene.textures.exists(k)) scene.textures.remove(k); delete ENEMY_TYPES[k]; });
        this.miniKeys = [];
    },

    // ---------- behaviour (called every frame by the 'genboss' movement) ----------
    behave(e, time){
        var scene = e.scene, A = e.def.art, stopX = config.width - (A.w - A.ox) - 24;
        if(e.x > stopX) return;                                  // still sliding in
        e.setVelocityX(0);
        e.setVelocityY(0);
        e.x = Math.min(e.x, stopX);
        e.y = config.height / 2 + 12 + Math.sin(e.age / 900) * e.def.bob;       // a steady up-and-down float around the middle

        if(time < scene.attackHoldUntil){                        // the player just died: hold every attack
            e.nextAttack = Math.max(e.nextAttack || 0, scene.attackHoldUntil + 1200);
            return;
        }
        if(!e.nextAttack) e.nextAttack = time + 1500;
        if(time < e.nextAttack || e.winding) return;

        var frac = e.hp / e.maxHp, gap = frac > 0.66 ? 2700 : (frac > 0.33 ? 2200 : 1800);
        var picks = [this.pickAttack(e)];
        if(frac <= 0.33 && Math.random() < 0.4) picks.push(this.pickAttack(e, picks[0]));      // a double attack when it is nearly dead
        e.winding = true;
        e.setTint(0xffa890);                                      // wind-up: it flashes red so you can see it coming
        scene.time.delayedCall(420, () => {
            e.winding = false;
            if(!e.active) return;
            e.clearTint();
            picks.forEach(k => this.attacks[k](e, scene));
            e.nextAttack = scene.time.now + gap * scene.shotDelayMult;
        });
    },

    // never the same attack twice in a row; the weapons the boss really has count double
    pickAttack(e, not){
        var A = e.def.art, pool = ['nova', 'roar', 'stare', 'summon', 'wall'], has = k => !!A.arms[k];
        if(has('cannon')) pool.push('cannons', 'cannons');
        if(has('laser')) pool.push('laserSweep', 'laserSweep');
        if(has('mace')) pool.push('maceFan', 'maceFan');
        if(has('tentacle') || has('curl') || has('bone')) pool.push('whip', 'whip');
        if(has('claw') || has('bugleg')) pool.push('pinch', 'pinch');
        if(has('wing')) pool.push('wall', 'gust');
        pool = pool.filter(k => k !== e.lastAttack && k !== not);
        var kind = Phaser.Math.RND.pick(pool);
        e.lastAttack = kind;
        return kind;
    },

    // world position of a point of the picture
    at(e, p){ return [e.x + p.x - e.def.art.ox, e.y + p.y - e.def.art.oy]; },

    tipsOf(e, kinds){ return e.def.art.tips.filter(t => !kinds || kinds.indexOf(t.arm) >= 0); },

    shoot(e, x, y, ang, speed, scale){
        var sc = e.scene;
        return sc.launchBullet(x, y, ang, speed * sc.bulletMult, scale);
    },

    aim(e, x, y){
        var s = e.scene.ship;
        return s.active ? Phaser.Math.Angle.Between(x, y, s.x, s.y) : Math.PI;
    },

    later(e, ms, fn){ e.scene.time.delayedCall(ms, () => { if(e.active) fn(); }); },

    attacks: {
        // a ring of bullets from the body
        nova(e){
            var n = 14, off = Math.random() * Math.PI * 2;
            for(var i = 0; i < n; i++) BossGen.shoot(e, e.x, e.y, off + i * Math.PI * 2 / n, 170);
        },
        // a wide fan from the mouth
        roar(e){
            var m = BossGen.at(e, e.def.art.mouth), base = BossGen.aim(e, m[0], m[1]);
            for(var i = -3; i <= 3; i++) BossGen.shoot(e, m[0], m[1], base + i * 0.2, 250);
        },
        // slow, big, aimed shots from the eyes
        stare(e){
            e.def.art.eyes.forEach((p, i) => BossGen.later(e, i * 220, () => {
                var w = BossGen.at(e, p);
                BossGen.shoot(e, w[0], w[1], BossGen.aim(e, w[0], w[1]), 210, 1.6);
            }));
        },
        // two mines drift out of the boss
        summon(e){
            var active = e.scene.enemies.getChildren().filter(m => m.active && m.def.mine).length;
            if(active >= 3) return BossGen.attacks.nova(e);
            [-1, 1].forEach(s => e.scene.spawnEnemy('mine', e.x - e.def.art.ox * 0.4, Phaser.Math.Clamp(e.y + s * 150, 70, config.height - 70)));
        },
        // a wall across the screen with a gap to slip through
        wall(e){ Enemy.patterns.wave(e, null); },
        // a column of bullets raining from the top (wing flaps)
        gust(e){
            var x0 = e.x - 40;
            for(let k = 0; k < 6; k++) BossGen.later(e, k * 160, () => {
                for(var r = 0; r < 4; r++) BossGen.shoot(e, x0 - r * 30, 60 + Math.random() * (config.height - 120), Math.PI, 200 + r * 20);
            });
        },
        // every cannon fires a quick burst at the ship
        cannons(e){
            BossGen.tipsOf(e, ['cannon']).forEach((t, i) => {
                for(let k = 0; k < 3; k++) BossGen.later(e, i * 90 + k * 150, () => {
                    var w = BossGen.at(e, t);
                    BossGen.shoot(e, w[0], w[1], BossGen.aim(e, w[0], w[1]), 320);
                });
            });
        },
        // lasers sweep up and down, leaving a trail of bullets
        laserSweep(e){
            var tips = BossGen.tipsOf(e, ['laser']), n = 14;
            for(let i = 0; i < n; i++) BossGen.later(e, i * 95, () => {
                var a = Math.PI + Math.sin(i / (n - 1) * Math.PI * 2) * 0.55;
                tips.forEach(t => { var w = BossGen.at(e, t); BossGen.shoot(e, w[0], w[1], a, 330); });
            });
        },
        // maces throw a fan
        maceFan(e){
            BossGen.tipsOf(e, ['mace']).forEach(t => {
                var w = BossGen.at(e, t), base = BossGen.aim(e, w[0], w[1]);
                for(var i = -2; i <= 2; i++) BossGen.shoot(e, w[0], w[1], base + i * 0.25, 240);
            });
        },
        // tentacles whip out a snake of bullets that swings up and down
        whip(e){
            var tips = BossGen.tipsOf(e, ['tentacle', 'curl', 'bone']);
            tips.forEach(t => {
                for(let i = 0; i < 10; i++) BossGen.later(e, i * 110, () => {
                    var w = BossGen.at(e, t), b = BossGen.shoot(e, w[0], w[1], Math.PI, 230);
                    if(b) b.sineBorn = e.scene.time.now;
                });
            });
        },
        // claws pinch: shots from both sides converge on the ship
        pinch(e){
            BossGen.tipsOf(e, ['claw', 'bugleg']).forEach(t => {
                var w = BossGen.at(e, t), base = BossGen.aim(e, w[0], w[1]);
                [-0.35, 0, 0.35].forEach(o => BossGen.shoot(e, w[0], w[1], base + (t.y < e.def.art.oy ? o : -o) * 0.8, 260));
            });
        }
    }
};
