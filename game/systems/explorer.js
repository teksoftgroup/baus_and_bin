// EXPLORER MODE: an endless run. The distance you travel (in light years) is your score, a boss appears every
// 10 light years, and unknown planets drift by that you can scan to discover them.
// It reuses the LevelManager's wave spawning, banners and caves. There is no hyperdrive here: we are crossing the
// endless void, so after a sector you grab your pickups and simply fly on into the next one.
// Far galaxies drift by in the background, and real places (game/config/places.js) are found as the distance grows.
var EXPLORER = {
    lyPerSecond: 0.12,        // how fast the distance grows
    sectorLY: 5,              // length of a sector
    bossEverySectors: 2,      // a boss at the end of every 2nd sector (= every 10 LY)
    bosses: ['boss', 'boss_rock', 'boss_queen', 'boss_mother', 'boss_ship'],
    scanRange: 70,            // how close to the planet's edge the ship must be to scan it
    scanSeconds: 1.6
};

class ExplorerManager extends LevelManager{
    // (LevelManager's constructor calls startLevel(0), which starts sector 0)
    // Every sector starts with a perk choice (the game pauses while you pick), then the sector begins.
    startLevel(n){
        var scene = this.scene, first = !this.began;
        if(scene.ship) scene.ship.setAlpha(1);          // the hyperdrive leaves it hidden
        if(first){
            this.began = true;
            this.missions = new MissionTracker();
            this.perkOrder = [];
            this.regenT = 0;
            this.createMissionHud();
            this.distance = 0;
            this.bestAtStart = SAVE.data.explorer.best;
            this.announcedBest = false;
            this.discovered = [];
            this.elementsFound = [];
            this.planets = [];
            this.nextPlanetIn = 9;
            this.bossCount = 0;
            this.galaxies = [];
            this.nextGalaxyIn = 2;
            for(var gi = 0; gi < 2; gi++) this.spawnGalaxy(Phaser.Math.Between(150, config.width - 150));    // the void is not empty at the start
            this.comet = null;
            this.nextCometIn = Phaser.Math.Between(35, 70);       // seconds; then one every minute or two
            this.nextPlace = 0;                // index of the next real place to pass
            this.placeQueue = [];
            this.placeShowing = false;
            scene.distance = 0;
        }
        this.index = n;
        this.state = 'perk';
        var begin = () => this.beginSector(n, first);
        var offer = this.offerPerks();
        if(offer.length === 0) return begin();
        // (the first offer waits a moment so the scene has finished starting)
        scene.time.delayedCall(first ? 400 : 0, () => scene.openPerks(offer, n, this.missions.list, perk => { this.applyPerk(perk); begin(); }));
    }

    beginSector(n, first){
        var scene = this.scene;
        this.time = 0;
        this.pending = 0;
        this.bossSpawned = false;
        this.nextWaveIn = 1.5;
        this.waveCount = 0;
        this.state = 'intro';

        // what kind of sector is this?
        var boss = n % EXPLORER.bossEverySectors === EXPLORER.bossEverySectors - 1;
        var kinds = ['fleet'];
        if(n >= 1) kinds.push('asteroids');
        if(n >= 2) kinds.push('cave');
        this.kind = boss ? 'boss' : (n === 0 ? 'fleet' : Phaser.Math.RND.pick(kinds));
        var si = n % STAGES.length, stage = STAGES[si];
        var names = {fleet: 'ALIEN PATROL', asteroids: 'ASTEROID FIELD', cave: 'THE TUNNEL', boss: 'BOSS SECTOR'};
        // the calm story-mode backdrop (dark stars + a haze in the colour of the stage, but thinner than in story mode)
        this.def = {stage: stage, stageIndex: si, levelInStage: n, name: names[this.kind], tint: stage.tint, bg: 'background', haze: 0.3, boss: boss ? 'x' : null};
        this.sectorLength = EXPLORER.sectorLY / EXPLORER.lyPerSecond;       // seconds

        // difficulty rises a little with every sector
        var d = n;
        scene.speedMult = Math.min(1.8, 1 + 0.035 * d);
        scene.hpBonus = Math.min(4, Math.floor(d / 4));
        scene.countBonus = Math.min(3, Math.floor(d / 3));
        scene.bulletMult = Math.min(1.5, 1 + 0.02 * d);
        scene.shotDelayMult = Math.max(0.65, 1 - 0.02 * d);
        scene.livesLostThisLevel = 0;
        if(scene.ship) scene.ship.setAlpha(1);          // the hyperdrive leaves it hidden
        if(scene.powerups) scene.powerups.driftSpeed = 90;

        if(scene.cave) scene.cave.destroy();
        scene.cave = this.kind === 'cave'
            ? new Cave(scene, {speed: 110 + d * 2, duration: this.sectorLength, minGap: Math.max(225, 300 - d * 5), maxGap: 400}) : null;

        if(scene.backdrop) scene.backdrop.destroy();
        scene.backdrop = new Backdrop(scene, this.def);
        scene.backdrop.randomPlanets = false;           // Explorer has its own planets
        scene.backdrop.nextPlanet = 1e9;
        scene.setBackground(this.def.bg);
        if(!first){ var ba = scene.background.alpha; scene.background.setAlpha(0); scene.tweens.add({targets: scene.background, alpha: ba, duration: 1400}); }      // the stars blend into the next sector
        scene.updateHud();

        var sub = this.kind === 'boss' ? 'WATCH OUT! A BIG ONE IS COMING' : this.def.name;
        this.banner("SECTOR " + (n + 1), sub, first ? 2400 : 1800, () => { this.state = 'playing'; });
    }

    // ----- run perks -----
    offerPerks(){
        var scene = this.scene, pool = [];
        Object.keys(PERKS).forEach(k => { if(scene.perkLevel(k) < PERKS[k].max) pool.push(k); });
        var out = [];
        while(out.length < 3 && pool.length){
            var total = pool.reduce((a, k) => a + PERKS[k].weight, 0), roll = Math.random() * total, pick = pool[0];
            for(var i = 0; i < pool.length; i++){ roll -= PERKS[pool[i]].weight; if(roll <= 0){ pick = pool[i]; break; } }
            out.push(pick);
            pool.splice(pool.indexOf(pick), 1);
        }
        return out;
    }

    applyPerk(key){
        var scene = this.scene, st = scene.stats;
        scene.perks[key] = (scene.perks[key] || 0) + 1;
        this.perkOrder.push(key);
        if(key === 'plating'){ st.maxShield++; scene.powerups.shield = Math.min(st.maxShield, scene.powerups.shield + 1); }
        else if(key === 'life'){ st.maxLives++; scene.lives = Math.min(st.maxLives, scene.lives + 1); }
        else if(key === 'rapid'){ st.fireDelay = Math.max(120, (st.fireDelay || 400) * 0.8); st.maxBeams += 1; }
        else if(key === 'damage'){ st.beamDamage *= 1.3; }
        else if(key === 'engines'){ st.speed *= 1.1; }
        scene.updateHud();
    }

    // ----- missions -----
    createMissionHud(){
        this.missionText = this.scene.add.bitmapText(8, 30, "pixelFont", "", 16).setScale(0.85).setAlpha(0.7).setDepth(11);
        this.updateMissionHud();
    }

    updateMissionHud(){
        var lines = this.missions.list.map(m => (m.done ? "DONE " : "") + m.type.text(m.target) + (m.done ? "" : " " + m.value + "/" + m.target));
        this.missionText.setText(lines.join("\n"));
    }

    // the game scene reports what happens: kill, pellet, planet, boss, hit
    track(evt, data){
        var done = this.missions.track(evt, data, this.distance || 0);
        done.forEach(m => this.missionComplete(m));
        this.updateMissionHud();
    }

    missionComplete(m){
        var scene = this.scene;
        SAVE.data.coins += m.reward;
        SAVE.data.explorer.missions = (SAVE.data.explorer.missions || 0) + 1;
        SAVE.write();
        scene.updateHud();
        playSfx(scene.upgradeSound, 0.7);
        playSfx(scene.chargeReadySound, 0.6, 0, 1.3);
        var t1 = scene.add.bitmapText(config.width / 2, 250, "pixelFont", "MISSION COMPLETE!", 16).setOrigin(0.5).setScale(2.4).setDepth(20).setTint(0x58d68d);
        var t2 = scene.add.bitmapText(config.width / 2, 288, "pixelFont", m.type.text(m.target) + "   +" + m.reward + " ENERGY", 16).setOrigin(0.5).setScale(1.3).setDepth(20);
        scene.tweens.add({targets: [t1, t2], y: '-=30', alpha: 0, delay: 1600, duration: 800, onComplete: () => { t1.destroy(); t2.destroy(); }});
    }

    // ----- waves are made up as we go -----
    makeWave(){
        var d = this.index, k = this.kind, pool = [];
        var add = (type, weight, minD) => { if(d >= minD) pool.push([type, weight]); };
        if(k === 'asteroids'){
            add('asteroid_l', 4, 0); add('asteroid_m', 4, 0); add('asteroid_s', 2, 0);
            add('green', 1, 0); add('purple', 2, 2); add('spinner', 1, 2); add('charger', 1, 4); add('orange', 1, 3);
        }
        else if(k === 'cave'){
            add('green', 2, 0); add('purple', 2, 0); add('spinner', 3, 0); add('worm', 2, 2); add('shooter', 2, 3); add('charger', 1, 4);
        }
        else{
            add('green', 5, 0); add('purple', 4, 0); add('spinner', 3, 1); add('asteroid_m', 1, 1); add('charger', 2, 2);
            add('shooter', 2, 3); add('orange', 2, 2); add('splitter', 2, 4); add('worm', 1, 5);
        }
        var total = pool.reduce((a, p) => a + p[1], 0), roll = Math.random() * total, type = pool[0][0];
        for(var i = 0; i < pool.length; i++){ roll -= pool[i][1]; if(roll <= 0){ type = pool[i][0]; break; } }

        var count = type === 'worm' ? 1 : (type === 'asteroid_l' ? Phaser.Math.Between(1, 2) : Phaser.Math.Between(2, 3 + Math.floor(d / 3)));
        if(type === 'asteroid_s') count += 3;
        var pattern = Phaser.Math.RND.pick(type === 'worm' ? ['random'] : ['line', 'column', 'vee', 'random']);
        return {type: type, count: Math.min(count, 8), pattern: pattern, gap: Phaser.Math.Between(400, 900)};
    }

    update(delta){
        var scene = this.scene, dt = delta / 1000;
        if(this.state !== 'playing' && this.state !== 'clear') return;
        this.updatePlanets(dt);
        this.updateGalaxies(dt);
        this.updateComet(dt);
        if(this.state !== 'playing') return;

        this.time += dt;
        if(scene.cave) scene.cave.update(delta);

        // distance only grows while we are not fighting a boss
        var fightingBoss = this.bossSpawned && scene.boss;
        if(!fightingBoss){
            this.distance += EXPLORER.lyPerSecond * dt;
            scene.distance = this.distance;
        }
        this.updateDistanceHud();
        this.updatePlaces();
        if(Math.floor(this.distance * 10) !== this.lastTenth){        // missions about distance, every 0.1 LY
            this.lastTenth = Math.floor(this.distance * 10);
            this.track('distance');
        }
        var regen = scene.perkLevel('regen');
        if(regen > 0 && scene.powerups.shield < scene.stats.maxShield){
            this.regenT += dt;
            if(this.regenT >= 30 / regen){
                this.regenT = 0;
                scene.powerups.shield++;
                scene.powerups.popup("SHIELD +1", scene.ship.x, scene.ship.y - 40);
            }
        }

        // waves (not while the boss is alive; the boss sector stops waves at 18 s)
        var wavesAllowed = !this.bossSpawned && !(this.kind === 'boss' && this.time > 18);
        if(wavesAllowed){
            this.nextWaveIn -= dt;
            if(this.nextWaveIn <= 0){
                this.spawnWave(this.makeWave());
                this.waveCount++;
                this.nextWaveIn = Math.max(2.4, 6.2 - 0.3 * this.index) + Math.random() * 1.5;
            }
        }

        // planets (never in caves or boss fights)
        if(this.kind !== 'cave' && !this.bossSpawned){
            this.nextPlanetIn -= dt;
            if(this.nextPlanetIn <= 0 && this.planets.length === 0 && this.time < this.sectorLength - 14){
                this.spawnPlanet();
                this.nextPlanetIn = Phaser.Math.Between(20, 32);
            }
        }

        if(this.kind === 'boss'){
            if(this.time > 18 && !this.bossSpawned && scene.enemies.countActive() === 0) this.startBoss();
            else if(this.bossSpawned && !scene.boss) this.bossDown();
        }
        else if(this.time >= this.sectorLength && (!scene.cave || scene.cave.finished)){
            this.startLevel(this.index + 1);         // straight into the next sector, no break
        }
    }

    // After a boss sector a space station is ahead. The DOCK button stays for a few seconds: tap it (or press D / ENTER)
    // to visit the station, or ignore it and the next sector simply begins.
    offerDock(){
        var scene = this.scene, W = config.width, done = false, SECONDS = 7;
        var go = dock => {
            if(done) return;
            done = true;
            timer.remove(false);
            objs.forEach(o => o.destroy());
            scene.input.keyboard.off('keydown-D', onKey); scene.input.keyboard.off('keydown-ENTER', onKey);
            if(!dock) return this.startLevel(this.index + 1);
            scene.events.once('stationclosed', () => this.startLevel(this.index + 1));
            scene.scene.pause();
            scene.scene.launch('stationscene', {parent: 'gamescene'});
            scene.scene.bringToTop('stationscene');
        };
        var onKey = () => go(true);
        var objs = [];
        objs.push(scene.add.bitmapText(W / 2, 74, "pixelFont", "SPACE STATION AHEAD", 16).setOrigin(0.5).setScale(1.8).setDepth(20).setTint(0x7fe0ff));
        var btn = uiButton(scene, W / 2, 128, 220, 54, "DOCK", () => go(true), {depth: 20, textScale: 2.2});
        objs.push({destroy: () => btn.destroy()});
        objs.push(scene.add.bitmapText(W / 2, 168, "pixelFont", IS_TOUCH ? "TAP DOCK OR KEEP FLYING" : "PRESS D TO DOCK OR KEEP FLYING", 16).setOrigin(0.5).setScale(0.95).setDepth(20).setAlpha(0.8));
        var bar = scene.add.graphics().setDepth(20); objs.push(bar);
        var t0 = scene.time.now;
        var tick = scene.time.addEvent({delay: 50, loop: true, callback: () => {
            var f = 1 - (scene.time.now - t0) / (SECONDS * 1000);
            bar.clear().fillStyle(0x000000, 0.6).fillRect(W / 2 - 110, 184, 220, 8).fillStyle(0x7fe0ff, 1).fillRect(W / 2 - 110, 184, 220 * Math.max(0, f), 8);
        }});
        objs.push({destroy: () => tick.remove(false)});
        var timer = scene.time.delayedCall(SECONDS * 1000, () => go(false));
        scene.input.keyboard.on('keydown-D', onKey); scene.input.keyboard.on('keydown-ENTER', onKey);
    }

    // no 3-2-1 and no hyperdrive in Explorer
    countdown(then){ then(); }

    startBoss(){
        var scene = this.scene, n = this.bossCount++;
        this.bossSpawned = true;
        // every boss is new: built from a random seed out of the boss kit (see bossgen.js)
        var made = BossGen.make(scene, Phaser.Math.Between(1, 2147483000));
        scene.spawnBoss(made.key);
        var def = ENEMY_TYPES[made.key];
        scene.boss.x = config.width + (def.art.w - def.art.ox) + 40;           // start fully off screen
        var mult = 1 + 0.15 * n;                                                // each boss is tougher than the last
        scene.boss.hp = scene.boss.maxHp = Math.round(scene.boss.hp * mult);
        scene.powerups.spawn('charge', config.width + 20, Phaser.Math.Between(160, config.height - 160));
        this.banner("WARNING", made.name, 1800);
    }

    bossDown(){
        var scene = this.scene;
        this.state = 'clear';
        this.track('boss');
        scene.score += 500 + 250 * this.bossCount;
        scene.updateHud();
        playSfx(scene.upgradeSound, 0.6);
        scene.enemyBullets.clear(true, true);
        if(Math.random() < 0.6) scene.time.delayedCall(2600, () => this.findElement('THE BOSS CORE'));
        this.banner("SECTOR CLEAR!", "BONUS +" + (500 + 250 * (this.bossCount)), 2400, () => {
            // collect the pickups, then fly straight on into the next sector (no hyperdrive in the endless void)
            this.collectPhase(() => this.offerDock());
        });
    }

    updateDistanceHud(){
        var scene = this.scene, ly = this.distance;
        var text = ly.toFixed(1) + " LY";
        if(scene.levelLabel.text !== text) scene.levelLabel.text = text;
        if(!this.announcedBest && this.bestAtStart > 0 && ly > this.bestAtStart){
            this.announcedBest = true;
            this.banner("NEW BEST!", "FARTHEST YOU HAVE EVER GONE", 1800);
        }
    }

    // ----- galaxies: far, faint, slow, behind the planets -----
    spawnGalaxy(x){
        var scene = this.scene, seed = Phaser.Math.Between(1, 2147483000), key = makeGalaxyTexture(scene.textures, seed);
        var scale = Phaser.Math.FloatBetween(1.4, 3), size = 96 * scale;
        var img = scene.add.image(x === undefined ? config.width + size / 2 + 20 : x, Phaser.Math.Between(70, config.height - 70), key)
            .setScale(scale).setDepth(-8).setAlpha(Phaser.Math.FloatBetween(0.4, 0.6)).setTint(0xb8c4ff);
        img.vx = -Phaser.Math.FloatBetween(4, 9);           // much slower than anything else: it is very far away
        img.spin = Phaser.Math.FloatBetween(-0.8, 0.8);
        this.galaxies.push(img);
    }

    updateGalaxies(dt){
        this.nextGalaxyIn -= dt;
        if(this.nextGalaxyIn <= 0 && this.galaxies.length < 3){
            this.nextGalaxyIn = Phaser.Math.Between(25, 45);
            this.spawnGalaxy();
        }
        this.galaxies = this.galaxies.filter(g => {
            g.x += g.vx * dt;
            g.angle += g.spin * dt;
            if(g.x < -g.displayWidth){ g.destroy(); return false; }
            return true;
        });
    }

    // ----- a comet: rare, slow and far away; it crosses the screen diagonally with a long tail -----
    updateComet(dt){
        var scene = this.scene;
        if(!this.comet){
            this.nextCometIn -= dt;
            if(this.nextCometIn > 0 || this.kind === 'cave') return;
            this.nextCometIn = Phaser.Math.Between(70, 140);
            var key = 'comet'; scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);      // smooth cartoon art, not chunky pixels
            var down = Math.random() < 0.5, W = config.width, H = config.height;
            var vx = -Phaser.Math.Between(70, 100), vy = (down ? 1 : -1) * Phaser.Math.Between(22, 40);
            var sc = Phaser.Math.FloatBetween(0.5, 0.75);
            var img = scene.add.image(W + 140, down ? Phaser.Math.Between(70, H * 0.4) : Phaser.Math.Between(H * 0.6, H - 70), key)
                .setScale(sc).setDepth(-7.5).setRotation(Math.atan2(vy, vx)).setAlpha(0);
            img.vx = vx; img.vy = vy;
            scene.tweens.add({targets: img, alpha: 0.95, duration: 1200});
            this.comet = img;
            if(!this.cometHint && pickNewElement(SAVE.data.explorer.elements) !== null){
                this.cometHint = true;
                scene.powerups.hint("A COMET! FLY INTO ITS HEAD TO TAKE A SAMPLE");
            }
            return;
        }
        var c = this.comet;
        c.x += c.vx * dt; c.y += c.vy * dt;
        // fly into the comet's head to take a sample (it may hold a new element)
        var ship = scene.ship, hr = c.displayWidth / 2 * 0.85, hx = c.x + Math.cos(c.rotation) * hr, hy = c.y + Math.sin(c.rotation) * hr;
        if(!c.sampled && ship.active && !scene.inHyperdrive && Phaser.Math.Distance.Between(ship.x, ship.y, hx, hy) < 55){
            c.sampled = true;
            scene.tweens.add({targets: c, alpha: 0.3, duration: 400});
            if(pickNewElement(SAVE.data.explorer.elements) !== null) this.findElement('A COMET SAMPLE');
            else scene.powerups.hint("COMET SAMPLE TAKEN");
        }
        if(c.x < -c.displayWidth - 40 || c.y < -80 || c.y > config.height + 80){ c.destroy(); this.comet = null; }
    }

    // ----- real places: passing one shows its name and a fact (see game/config/places.js) -----
    updatePlaces(){
        while(this.nextPlace < PLACES.length && PLACES[this.nextPlace].ly <= this.distance){
            var p = PLACES[this.nextPlace], isNew = p.ly > this.bestAtStart;
            this.nextPlace++;
            this.placeQueue.push({place: p, isNew: isNew, reward: isNew ? 3 + this.nextPlace : 0});
            if(this.placeQueue.length > 3) this.placeQueue.shift();
        }
        if(!this.placeShowing && this.placeQueue.length) this.showPlace(this.placeQueue.shift());
    }

    showPlace(q){
        var scene = this.scene, p = q.place, W = config.width, c = PLACE_REGIONS[p.r].color;
        this.placeShowing = true;
        if(q.reward){ SAVE.data.coins += q.reward; SAVE.write(); scene.updateHud(); }
        var y = config.height - 150;
        var t1 = scene.add.bitmapText(W / 2, y, "pixelFont", "PASSING " + p.name, 16).setOrigin(0.5).setScale(2).setDepth(15).setTint(c);
        var t2 = scene.add.bitmapText(W / 2, y + 30, "pixelFont", p.fact, 16).setOrigin(0.5).setScale(1).setDepth(15).setMaxWidth(W * 0.9);
        var t3 = scene.add.bitmapText(W / 2, y + 54, "pixelFont", formatLY(p.ly) + (q.isNew ? "     NEW!  +" + q.reward + " ENERGY" : ""), 16)
            .setOrigin(0.5).setScale(1.1).setDepth(15).setTint(q.isNew ? 0xf1c40f : 0x9aa6c8);
        if(q.isNew) playSfx(scene.upgradeSound, 0.4);
        var all = [t1, t2, t3];
        all.forEach(t => t.setAlpha(0));
        scene.tweens.add({targets: all, alpha: 1, duration: 300});
        scene.tweens.add({targets: all, alpha: 0, delay: 3300, duration: 500, onComplete: () => { all.forEach(t => t.destroy()); this.placeShowing = false; }});
    }

    // ----- new elements (see game/config/elements.js) -----
    findElement(source){
        var scene = this.scene, ex = SAVE.data.explorer, idx = pickNewElement(ex.elements);
        if(idx === null || scene.gameEnded) return;
        ex.elements.push(idx);
        this.elementsFound.push(idx);
        SAVE.write();
        var el = ELEMENTS[idx], cat = ELEMENT_CATS[el.cat], st = earth2Status(ex.elements), W = config.width, y = 250;
        playSfx(scene.upgradeSound, 0.8);
        playSfx(scene.chargeReadySound, 0.6, 0, 1.2);
        scene.cameras.main.flash(250, 200, 255, 220);
        var objs = [];
        var t1 = scene.add.bitmapText(W / 2, y - 112, "pixelFont", "UNKNOWN ELEMENT FOUND!", 16).setOrigin(0.5).setScale(2.2).setDepth(20).setTint(0x7fe0ff);
        var t0 = scene.add.bitmapText(W / 2, y - 82, "pixelFont", source, 16).setOrigin(0.5).setScale(1).setDepth(20).setAlpha(0.8);
        objs.push(t1, t0);
        elementTile(scene, W / 2, y, 96, 96, el, 20).forEach(o => objs.push(o));
        objs.push(scene.add.bitmapText(W / 2, y + 62, "pixelFont", el.z + " " + el.name, 16).setOrigin(0.5).setScale(1.8).setDepth(20));
        objs.push(scene.add.bitmapText(W / 2, y + 92, "pixelFont", el.life, 16).setOrigin(0.5).setScale(1.1).setDepth(20).setTint(cat.color).setMaxWidth(W * 0.8 / 1.1));
        objs.push(scene.add.bitmapText(W / 2, y + 128, "pixelFont", "EARTH 2.0: " + st.level + "   +" + el.people + " MILLION PEOPLE BETTER OFF", 16).setOrigin(0.5).setScale(1.1).setDepth(20).setTint(0x58d68d));
        objs.forEach(o => o.setAlpha === undefined || (o.alpha = 0));
        scene.tweens.add({targets: objs, alpha: 1, duration: 350});
        scene.tweens.add({targets: objs, alpha: 0, delay: 4200, duration: 600, onComplete: () => objs.forEach(o => o.destroy())});
        scene.score += 300;
        scene.updateHud();
    }

    // ----- planets -----
    spawnPlanet(){
        var scene = this.scene, seed = Phaser.Math.Between(1, 2147483000);
        var info = planetInfo(seed), key = makePlanetTexture(scene.textures, seed, true);
        var scale = Phaser.Math.FloatBetween(2.6, 3.6), y = Phaser.Math.Between(150, config.height - 150);
        var img = scene.add.image(config.width + 24 * scale + 40, y, key).setScale(scale).setDepth(-6);
        if(info.glow) scene.tweens.add({targets: img, alpha: 0.75, duration: 500, yoyo: true, repeat: -1});
        var mark = scene.add.bitmapText(img.x, y - 24 * scale - 26, "pixelFont", "?", 16).setOrigin(0.5).setScale(3).setDepth(6).setTint(0xf1c40f);
        scene.tweens.add({targets: mark, alpha: 0.3, duration: 500, yoyo: true, repeat: -1});
        var ring = scene.add.graphics().setDepth(6);
        // orbiting moons (see planetMoons): they swing around the planet and pass behind it
        var moons = planetMoons(seed).map(m => {
            var s = scene.add.image(img.x, y, makeMoonTexture(scene.textures, m.tone)).setScale(m.size * scale / 2.4).setDepth(-5.9);
            return Object.assign(m, {img: s});
        });
        this.planets.push({info: info, img: img, mark: mark, ring: ring, radius: 24 * scale, progress: 0, done: false, moons: moons});
        // a short hint the first time
        if(!this.hintShown){
            this.hintShown = true;
            scene.powerups.hint("AN UNKNOWN PLANET! FLY CLOSE TO SCAN IT");
        }
    }

    updatePlanets(dt){
        var scene = this.scene, ship = scene.ship;
        this.planets = this.planets.filter(p => {
            p.img.x -= 26 * dt;
            p.mark.x = p.img.x;
            p.moons.forEach(m => {
                m.phase += m.speed * dt;
                var rx = p.radius * m.dist;
                m.img.setPosition(p.img.x + Math.cos(m.phase) * rx, p.img.y + Math.sin(m.phase) * rx * 0.28);
                m.img.setDepth(Math.sin(m.phase) > 0 ? -5.9 : -6.1);          // in front of the planet, or behind it
            });
            var gone = p.img.x < -p.radius * (p.moons.length ? 2.3 : 1) - 40;
            if(!p.done && ship.active && !this.scene.inHyperdrive){
                var near = Phaser.Math.Distance.Between(ship.x, ship.y, p.img.x, p.img.y) < p.radius + EXPLORER.scanRange * (1 + 0.5 * scene.perkLevel('scanner'));
                p.progress = Phaser.Math.Clamp(p.progress + (near ? dt * (1 + scene.perkLevel('scanner')) / EXPLORER.scanSeconds : -dt / 2.5), 0, 1);
                p.ring.clear();
                if(p.progress > 0){
                    p.ring.lineStyle(5, 0x7fe0ff, 0.9);
                    p.ring.beginPath();
                    p.ring.arc(p.img.x, p.img.y, p.radius + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.progress, false);
                    p.ring.strokePath();
                }
                if(p.progress >= 1) this.discover(p);
            }
            if(gone){ p.img.destroy(); p.mark.destroy(); p.ring.destroy(); p.moons.forEach(m => m.img.destroy()); return false; }
            return true;
        });
    }

    discover(p){
        var scene = this.scene, info = p.info;
        p.done = true;
        p.ring.clear();
        p.mark.setText("").setVisible(false);
        this.discovered.push(info.seed);
        this.track('planet');
        var ex = SAVE.data.explorer;
        if(ex.planets.indexOf(info.seed) < 0) ex.planets.push(info.seed);
        SAVE.data.coins += info.reward;
        scene.score += info.reward * 20;
        scene.updateHud();
        SAVE.write();
        playSfx(scene.upgradeSound, 0.7);
        playSfx(scene.chargeReadySound, 0.6, 0, 0.8 + info.rarity * 0.15);
        scene.cameras.main.flash(250, 160, 230, 255);

        // celebration text
        var W = config.width;
        var t1 = scene.add.bitmapText(W / 2, 120, "pixelFont", "NEW PLANET DISCOVERED!", 16).setOrigin(0.5).setScale(2.2).setDepth(20).setTint(0x7fe0ff);
        var t2 = scene.add.bitmapText(W / 2, 160, "pixelFont", info.name, 16).setOrigin(0.5).setScale(3).setDepth(20);
        var t3 = scene.add.bitmapText(W / 2, 200, "pixelFont", info.rarityName + "   +" + info.reward + " ENERGY", 16).setOrigin(0.5).setScale(1.8).setDepth(20).setTint(info.color);
        scene.tweens.add({targets: [t1, t2, t3], alpha: 0, delay: 2400, duration: 700, onComplete: () => { t1.destroy(); t2.destroy(); t3.destroy(); }});
        // the planet glows briefly
        scene.tweens.add({targets: p.img, scale: p.img.scale * 1.08, duration: 300, yoyo: true});
        // rarer planets are likelier to hold a new element
        if(Math.random() < [0.1, 0.22, 0.45, 1][info.rarity]) scene.time.delayedCall(2800, () => this.findElement('SCANNING ' + info.name));
    }

    // called when the run ends (game over): saves records, returns what to show on the result screen
    finish(){
        var ex = SAVE.data.explorer, ly = this.distance;
        var newBest = ly > ex.best;
        if(newBest) ex.best = ly;
        ex.runs++;
        ex.totalLY += ly;
        SAVE.write();
        return {elements: this.elementsFound.slice(), ly: ly, best: ex.best, newBest: newBest, discovered: this.discovered.slice(), bestBefore: this.bestAtStart,
                missions: this.missions.list.map(m => ({text: m.type.text(m.target), value: m.value, target: m.target, reward: m.reward, done: m.done})),
                perks: this.perkOrder.slice()};
    }
}
