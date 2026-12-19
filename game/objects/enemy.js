class Enemy extends Phaser.Physics.Arcade.Sprite{
    constructor(scene, x, y, typeKey){
        var def = ENEMY_TYPES[typeKey];
        super(scene, x, y, def.texture);
        this.typeKey = typeKey;
        this.def = def;
        this.hp = def.hp + (def.hp > 1 && def.move !== 'boss' && def.move !== 'genboss' ? scene.hpBonus : 0);
        if(def.move === 'boss' || def.move === 'bossShip' || def.move === 'genboss') this.hp = Math.max(1, Math.round(this.hp * (scene.bossHpMult || 1)));      // EASY / HARD change boss health
        this.maxHp = this.hp;
        this.age = 0;
        this.state = null;

        scene.add.existing(this);
        scene.enemies.add(this);          // adds the physics body (and resets velocity)
        if(def.scale) this.setScale(def.scale);
        if(def.randomFrame) this.setFrame(Phaser.Math.Between(0, def.frames - 1));       // a few rock shapes
        else if(def.frame) this.play(def.texture + '_anim');
        if(def.gen){                    // generated boss: the sprite is placed by the middle of its body
            var A = def.art;
            this.setOrigin(A.ox / A.w, A.oy / A.h);
            this.body.setCircle(A.r, A.ox - A.r, A.oy - A.r);
        }
        else if(def.round)   // circular hit box centred on the picture
            this.body.setCircle(def.body[0] / 2, (def.frame[0] - def.body[0]) / 2, (def.frame[1] - def.body[1]) / 2);
        else
            this.body.setSize(def.body[0], def.body[1]);
        this.spin = def.spin ? def.spin * Phaser.Math.RND.sign() * Phaser.Math.FloatBetween(0.6, 1.4) : 0;
        this.fireDelay = def.fireDelay ? def.fireDelay * scene.shotDelayMult : 0;
        this.baseY = y;
        this.speed = Phaser.Math.Between(def.speed[0], def.speed[1]) * scene.speedMult;
        this.nextShot = this.fireDelay ? scene.time.now + this.fireDelay : 0;
        this.setVelocityX(-this.speed);
        this.setDepth(1);
        if(def.tail) this.buildTail();
    }

    // ----- the Worm Queen's wriggling tail (pink balls that trail behind her and ripple like a worm) -----
    buildTail(){
        var T = this.def.tail;
        this.tailSegs = [];
        this.tailY = [];                                           // where her tail joint was over the last frames
        for(var i = T.segments - 1; i >= 0; i--){
            var k = i / (T.segments - 1);
            var seg = this.scene.add.image(this.x, this.y, 'worm_body', i % 2)
                .setScale((T.size[0] + (T.size[1] - T.size[0]) * k) * 1.1).setDepth(0.9 - i * 0.001);
            this.tailSegs[i] = seg;
        }
    }

    updateTail(){
        var T = this.def.tail, sc = this.scaleX, ax = this.x + T.anchor[0] * sc / 0.9, ay = this.y + T.anchor[1] * sc / 0.9;
        this.tailY.unshift(ay);
        if(this.tailY.length > 80) this.tailY.pop();
        for(var i = 0; i < T.segments; i++){
            var k = (i + 1) / T.segments, lag = Math.min(this.tailY.length - 1, (i + 1) * 3);
            // the wave grows toward the tip, and the tip also trails behind when she bobs
            var wave = Math.sin(this.age / 230 - i * 0.7) * T.wave * k;
            var seg = this.tailSegs[i];
            seg.setPosition(ax + (i + 1) * T.spacing * (1 - 0.1 * Math.sin(this.age / 400 - i * 0.5)), this.tailY[lag] + wave);
            seg.setFrame(Math.floor(this.age / 220 + i) % 2);
        }
    }

    // movement behaviors: each is called every frame as behavior(enemy, time, delta)
    static get behaviors(){
        return {
            straight(e){ },

            // wavy path
            sine(e){
                e.setVelocityY(Math.cos(e.age / 350) * 150);
            },

            // quick diagonal zig-zag
            zigzag(e){
                if(!e.state) e.state = {dir: Phaser.Math.RND.sign(), t: 0};
                e.state.t += e.dt;
                if(e.state.t > 550){ e.state.t = 0; e.state.dir *= -1; }
                if(e.y < 50) e.state.dir = 1;
                if(e.y > config.height - 50) e.state.dir = -1;
                e.setVelocityY(e.state.dir * 190);
            },

            // drifts in, stops on the right side and shoots at the ship
            stopAndShoot(e, time){
                var stopX = config.width - 120;
                if(e.x <= stopX){
                    e.setVelocityX(0);
                    e.setVelocityY(Math.sin(e.age / 700) * 60);
                    if(time >= e.nextShot){
                        e.nextShot = time + e.fireDelay;
                        e.scene.fireEnemyBullet(e.x - 30, e.y, 260);
                    }
                }
            },

            // creeps forward, locks on to the ship, flashes, then dashes
            charge(e, time){
                if(!e.state) e.state = {phase: 'approach', t: 0};
                var s = e.state;
                s.t += e.dt;
                if(s.phase === 'approach' && e.x < config.width - 220){
                    s.phase = 'aim'; s.t = 0;
                    e.setVelocity(0, 0);
                }
                else if(s.phase === 'aim'){
                    e.setTint(Math.floor(s.t / 100) % 2 ? 0xffffff : 0xff8888);
                    if(s.t > 700){
                        e.clearTint();
                        var ship = e.scene.ship;
                        var tx = ship.active ? ship.x : 0, ty = ship.active ? ship.y : e.y;
                        var v = new Phaser.Math.Vector2(tx - e.x, ty - e.y).normalize().scale(520);
                        e.setVelocity(v.x, v.y);
                        s.phase = 'dash';
                    }
                }
            },

            // cave worm: slithers along the middle of the tunnel; its body segments follow the path it took
            worm(e){
                var def = e.def, STEP = 3, lag = Math.ceil(def.spacing / STEP);
                if(!e.state){
                    var n = def.segments, hist = [];
                    for(var i = n * lag + 2; i >= 0; i--) hist.push({x: e.x + i * STEP, y: e.y});   // start in a straight line
                    e.state = {history: hist, segs: [], lag: lag};
                    for(var s = 1; s <= n; s++){
                        var seg = e.scene.spawnEnemy('wormseg', e.x + s * def.spacing, e.y);
                        seg.leader = e; seg.index = s;
                        e.state.segs.push(seg);
                    }
                    e.setDepth(1.1);
                }
                // aim for the middle of the tunnel (or the middle of the screen) with a slow wiggle
                var top = 60, bottom = config.height - 40, cave = e.scene.cave;
                if(cave && cave.active){ var g = cave.macroAt(e.x); top = g.top; bottom = g.bottom; }
                var amp = Math.max(0, (bottom - top) / 2 - 70);
                var target = (top + bottom) / 2 + Math.sin(e.age / 520) * amp;
                e.setVelocityY(Phaser.Math.Clamp((target - e.y) * 5, -230, 230));

                var h = e.state.history, last = h[h.length - 1];
                if(Math.hypot(e.x - last.x, e.y - last.y) >= STEP){
                    h.push({x: e.x, y: e.y});
                    h.shift();
                }
            },

            // space mine: drifts; once hit it glows faster and faster, then the scene blows it up (see mineBlast)
            mine(e, time){
                if(!e.armed) return;
                var left = e.fuseEnd - time, frac = Phaser.Math.Clamp(left / MINE.fuse, 0, 1);
                var period = 70 + 230 * frac;
                e.setTint(Math.floor((time - e.armedAt) / period) % 2 ? 0xffe08a : 0xff4d3d);
                e.setScale(1 + 0.2 * (1 - frac) + 0.05 * Math.sin(time / 40));
                e.ring.clear();
                e.ring.lineStyle(2, 0xff5533, 0.2 + 0.4 * (1 - frac)).strokeCircle(e.x, e.y, MINE.radius);
                if(left <= 0 && !e.blown){ e.blown = true; e.scene.killEnemy(e, true, true); }
            },

            follow(e){
                var L = e.leader;
                if(!L || !L.active){ if(!e.doomed) e.destroy(); return; }   // doomed = about to explode with the head
                var h = L.state.history;
                var pos = h[Math.max(0, h.length - 1 - e.index * L.state.lag)];
                e.setPosition(pos.x, pos.y);
            },

            // Star Cruiser: bobs like the other bosses, shoots from its 3 cannon tips and runs random bullet patterns
            bossShip(e, time){
                var def = e.def, scene = e.scene, stopX = config.width - 200;
                if(e.x > stopX) return;
                var changing = Enemy.enrage(e, time);
                e.setVelocityX(0);
                e.setVelocityY(Math.sin(e.age / (e.enraged ? 700 : 900)) * (def.bob || 120));
                if(changing) return;

                var frac = e.hp / e.maxHp, phase = def.phases[def.phases.length - 1];
                for(var i = 0; i < def.phases.length; i++){
                    if(frac > def.phases[i].above){ phase = def.phases[i]; break; }
                }

                // the player just died: hold every attack (and push the timers back) until they are ready again
                if(time < scene.attackHoldUntil){
                    e.nextShot = Math.max(e.nextShot || 0, scene.attackHoldUntil + 500);
                    if(e.nextPattern) e.nextPattern = Math.max(e.nextPattern, scene.attackHoldUntil + 1500);
                    for(var k in (e.lastSpawn || {})) e.lastSpawn[k] = Math.max(e.lastSpawn[k], scene.attackHoldUntil);
                    return;
                }
                var sc = e.scaleX, m = def.muzzles, bm = scene.bulletMult;
                var at = o => [e.x + o[0] * sc, e.y + o[1] * sc];
                var tilt = Phaser.Math.DegToRad(30);

                if(!e.nextShot) e.nextShot = time + 800;
                if(time >= e.nextShot){
                    e.nextShot = time + phase.fire * scene.shotDelayMult;
                    var p = at(m.top);    scene.launchBullet(p[0], p[1], Math.PI + tilt, phase.speed * bm);      // up-left
                    p = at(m.bottom);     scene.launchBullet(p[0], p[1], Math.PI - tilt, phase.speed * bm);      // down-left
                    p = at(m.mid);        scene.launchBullet(p[0], p[1], Math.PI, phase.speed * bm, 1.25);       // straight left, 25% bigger
                }

                if(!e.nextPattern) e.nextPattern = time + 2500;
                if(time >= e.nextPattern){
                    e.nextPattern = time + phase.every * scene.shotDelayMult;
                    var kind = Phaser.Math.RND.pick(phase.patterns);
                    Enemy.patterns[kind](e, phase, at(m.mid));
                }

                if(phase.spawn){
                    e.lastSpawn = e.lastSpawn || {};
                    var last = e.lastSpawn[phase.spawn.type] || time;
                    e.lastSpawn[phase.spawn.type] = last;
                    if(time - last >= phase.spawn.every){
                        e.lastSpawn[phase.spawn.type] = time;
                        scene.spawnEnemy(phase.spawn.type, e.x - e.displayWidth * 0.3,
                            Phaser.Math.Clamp(e.y + Phaser.Math.Between(-80, 80), 70, config.height - 70));
                    }
                }
            },

            // Explorer's generated bosses (see bossgen.js)
            genboss(e, time){ BossGen.behave(e, time); },

            // a small tentacled alien on a planet: floats in, stops, sways its tentacles and shoots a fan of three
            alien(e, time){
                var scene = e.scene;
                if(!e.state) e.state = {stopX: Phaser.Math.Between(config.width - 430, config.width - 130), ph: Math.random() * 6.28};
                e.angle = Math.sin(e.age / 420 + e.state.ph) * 5;                    // the tentacles make it rock
                var floor = (scene.groundY || config.height) - e.displayHeight / 2 - 8;
                if(e.x > e.state.stopX){ if(e.y > floor) e.y = floor; return; }
                e.setVelocityX(0);
                e.setVelocityY(Math.cos(e.age / 700 + e.state.ph) * 45);
                e.y = Phaser.Math.Clamp(e.y, 70 + e.displayHeight / 2, floor);
                if(time >= e.nextShot){
                    e.nextShot = time + (e.fireDelay || 2300) + Math.random() * 600;
                    scene.fireSpread(e.x - e.displayWidth * 0.3, e.y, 3, 220);
                }
            },

            // boss: slides in, bobs up and down, and uses the attacks of its current phase (see ENEMY_TYPES)
            boss(e, time){
                var def = e.def, stopX = config.width - (def.stopFromRight || 170);
                if(e.x > stopX) return;                       // still entering
                var changing = Enemy.enrage(e, time);         // at half health it changes into its second phase
                e.setVelocityX(0);
                var fast = e.enraged && def.phases[def.phases.length - 1].fast;
                e.setVelocityY(Math.sin(e.age / (fast ? 650 : 900)) * (def.bob || 130));
                if(changing) return;

                var frac = e.hp / e.maxHp, phase = def.phases[def.phases.length - 1];
                for(var i = 0; i < def.phases.length; i++){
                    if(frac > def.phases[i].above){ phase = def.phases[i]; break; }
                }

                var scene = e.scene, muzzleX = e.x - e.displayWidth * 0.35;
                // the player just died: hold every attack (and push the timers back) until they are ready again
                if(time < scene.attackHoldUntil){
                    e.nextShot = Math.max(e.nextShot || 0, scene.attackHoldUntil + 500);
                    if(e.nextPattern) e.nextPattern = Math.max(e.nextPattern, scene.attackHoldUntil + 1500);
                    for(var k in (e.lastSpawn || {})) e.lastSpawn[k] = Math.max(e.lastSpawn[k], scene.attackHoldUntil);
                    return;
                }

                if(time >= e.nextShot){
                    e.nextShot = time + phase.fire * scene.shotDelayMult;
                    if(phase.spread <= 1) scene.fireEnemyBullet(muzzleX, e.y, phase.speed);
                    else scene.fireSpread(muzzleX, e.y, phase.spread, phase.speed);
                }
                if(phase.ring){                               // phase 2: now and then it also bursts a ring of bullets
                    if(!e.nextRing) e.nextRing = time + phase.ring.every;
                    if(time >= e.nextRing){
                        e.nextRing = time + phase.ring.every * scene.shotDelayMult;
                        var off = Math.random() * Math.PI * 2;
                        for(var ri = 0; ri < phase.ring.count; ri++)
                            scene.launchBullet(e.x - 20, e.y, off + ri * Math.PI * 2 / phase.ring.count, phase.ring.speed * scene.bulletMult);
                    }
                }
                if(phase.spawn){
                    e.lastSpawn = e.lastSpawn || {};
                    var last = e.lastSpawn[phase.spawn.type] || time;     // first one after a full delay
                    e.lastSpawn[phase.spawn.type] = last;
                    if(time - last >= phase.spawn.every){
                        e.lastSpawn[phase.spawn.type] = time;
                        scene.spawnEnemy(phase.spawn.type, e.x - e.displayWidth * 0.3,
                            Phaser.Math.Clamp(e.y + Phaser.Math.Between(-80, 80), 70, config.height - 70));
                    }
                }
            }
        };
    }

    // The second phase of a story boss. At half health it stops shooting for a moment, cannot be hurt, shakes the screen and
    // lights up with a red glow; after that it fights with its tougher phase (more bullets, rings, faster moves).
    // Returns true while it is changing (the caller must not attack).
    static enrage(e, time){
        var s = e.scene;
        if(!e.enraged && e.hp / e.maxHp <= 0.5){
            e.enraged = true;
            e.shieldUntil = time + 1800;
            e.nextShot = time + 2300;
            if(e.nextPattern) e.nextPattern = time + 2800;
            e.lastSpawn = {};
            s.enemyBullets.clear(true, true);
            s.cameras.main.shake(800, 0.012);
            s.cameras.main.flash(350, 255, 60, 40);
            playSfx(s.bigShotSound, 0.9, 0, 0.6);
            e.aura = s.add.image(e.x, e.y, e.texture.key, e.frame.name).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff2a10).setAlpha(0).setDepth(e.depth - 0.05);
            if(s.levels && s.levels.banner) s.levels.banner("PHASE 2", "IT IS FURIOUS NOW!", 1800);
        }
        if(e.aura){
            var calm = time > (e.shieldUntil || 0);
            e.aura.setPosition(e.x, e.y).setScale(e.scaleX * 1.12, e.scaleY * 1.12).setRotation(e.rotation)
                .setAlpha(calm ? 0.45 + 0.2 * Math.sin(time / 170) : 0.5 + 0.4 * Math.sin(time / 45));
        }
        if(time < (e.shieldUntil || 0)){
            e.setTint(Math.floor(time / 110) % 2 ? 0xffffff : 0xff8a7a);
            return true;
        }
        if(e.shieldUntil && e.isTinted){ e.clearTint(); }
        return false;
    }

    // Star Cruiser bullet patterns. Each gets (boss, phase, [muzzleX, muzzleY]).
    static get patterns(){
        return {
            // a wall of bullets across the whole screen with a gap to fly through
            wave(e, phase){
                var sc = e.scene, step = 40, rows = Math.floor((config.height - 80) / step), gapAt = Phaser.Math.Between(1, rows - 4);
                for(var r = 0; r < rows; r++){
                    if(r >= gapAt && r < gapAt + 3) continue;             // 3 rows (about 140 px) stay open
                    sc.launchBullet(e.x - 40, 60 + r * step, Math.PI, 210 * sc.bulletMult);
                }
            },
            // rings that keep growing: 3 rings, each with more bullets, flying outward from the cannon
            ring(e, phase, pos){
                var sc = e.scene;
                [10, 14, 18].forEach((count, k) => {
                    sc.time.delayedCall(k * 450, () => {
                        if(!e.active) return;
                        var off = Phaser.Math.FloatBetween(0, Math.PI * 2);
                        for(var i = 0; i < count; i++) sc.launchBullet(e.x - 60, e.y + 20, off + i * Math.PI * 2 / count, (150 + k * 20) * sc.bulletMult);
                    });
                });
            },
            // a snake of bullets: each one leaves with a different up-down speed, so together they draw a sine wave
            sine(e, phase, pos){
                var sc = e.scene, n = 16;
                for(var i = 0; i < n; i++){
                    sc.time.delayedCall(i * 110, () => {
                        if(!e.active) return;
                        var b = sc.launchBullet(e.x - 90, e.y + 30, Math.PI, 230 * sc.bulletMult);
                        if(b) b.sineBorn = sc.time.now;
                    });
                }
            }
        };
    }

    update(time, delta){
        this.age += delta;
        this.dt = delta;
        if(this.spin) this.angle += this.spin * delta / 1000;
        if(this.tailSegs) this.updateTail();
        var behavior = Enemy.behaviors[this.def.move];
        if(behavior) behavior(this, time, delta);
        if(!this.active) return;                  // the behavior may have destroyed it (a mine blowing up)

        var move = this.def.move;
        if(move === 'boss' || move === 'genboss' || move === 'follow') return;

        // left the screen: just remove it, no penalty (a worm waits until its whole body has left)
        var margin = move === 'worm' ? this.def.segments * this.def.spacing + 80 : this.displayWidth;
        if(this.x < -margin){ this.destroy(); return; }

        // inside a cave: stay in the tunnel (and turn around at the walls)
        var cave = this.scene.cave;
        if(cave && cave.active){
            var hit = cave.clampInside(this, this.body.halfHeight);
            if(hit && this.state && this.state.dir !== undefined) this.state.dir = -hit;
        }
        // bounced off the top/bottom bars
        else if(this.y < 30 || this.y > config.height - 10)
            this.y = Phaser.Math.Clamp(this.y, 30, config.height - 10);
    }

    destroy(fromScene){
        if(this.ring){ this.ring.destroy(); this.ring = null; }
        if(this.aura){ this.aura.destroy(); this.aura = null; }
        if(this.tailSegs){ this.tailSegs.forEach(s => s.destroy()); this.tailSegs = null; }
        super.destroy(fromScene);
    }

    // returns true if this hit killed the enemy
    takeDamage(amount){
        if(this.shieldUntil && this.scene.time.now < this.shieldUntil) return false;      // changing into phase 2: cannot be hurt
        if(this.def.mine){                       // a mine never dies from shots: the first hit lights the fuse
            if(!this.armed){
                this.armed = true; this.armedAt = this.scene.time.now; this.fuseEnd = this.armedAt + MINE.fuse;
                this.ring = this.scene.add.graphics().setDepth(0.9);
                playSfx(this.scene.beepSound, 0.5, 0, 1.4);
            }
            return false;
        }
        this.hp -= amount;
        if(this.hp <= 0) return true;
        // white flash to show the hit landed
        this.setTintFill(0xffffff);
        this.scene.time.delayedCall(80, () => { if(this.active) this.clearTint(); });
        return false;
    }
}
