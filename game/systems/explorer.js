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
    scanSeconds: 1.6,
    surfaceSeconds: 45,       // how long a visit to a planet lasts
    cometOreChance: 0.33,
    orePerElement: 8          // rare ores needed to refine a new element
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
            if(this.comet) this.dropCometOre(this.comet);
            this.comet = null;
            this.blackHole = null; this.dive = null; this.surface = null;
            scene.noCoins = false;
            this.nextHoleIn = Phaser.Math.Between(60, 120);      // seconds; a black hole is rare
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

        if(this.blackHole && !this.dive && (this.kind === 'boss' || this.kind === 'cave')) this.removeBlackHole();     // not in a boss fight or a tunnel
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
        if(first){
            // the start of a run: this run's missions, big and in the middle (the pause menu shows them again)
            var head = [{text: "SECTOR 1   " + sub, scale: 1.3, tint: 0x9aa6c8, gap: 12}];
            var lines = missionLines(this.missions.list, head);
            lines.push({text: "PAUSE MENU: MISSIONS", scale: 1, tint: 0x9aa6c8, alpha: 0.8});
            Neon.panel(scene, lines, 0x58d68d, 5200, () => { this.state = 'playing'; });
        }
        else this.banner("SECTOR " + (n + 1), sub, 1800, () => { this.state = 'playing'; });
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
        // the missions are shown big in the middle of the screen when the run starts (see beginSector)
        // and any time from the pause menu, so there is no small text in the corner any more
    }

    updateMissionHud(){}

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
        if(this.state === 'surface'){ this.updateSurface(dt); return; }
        if(this.state === 'dive'){ this.updateBlackHole(dt); this.updatePlanets(dt); this.updateGalaxies(dt); return; }     // falling in: nothing else matters
        if(this.state !== 'playing' && this.state !== 'clear') return;
        this.updatePlanets(dt);
        this.updateGalaxies(dt);
        this.updateComet(dt);
        this.updateBlackHole(dt);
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
            Badges.award('dock');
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

    // ----- planet surfaces (see surface.js): only planets with signs of life can be visited -----
    offerLanding(p){
        var scene = this.scene, W = config.width, done = false, SECONDS = 8;
        if(this.state !== 'playing' || this.bossSpawned || scene.gameEnded || !p.img.active || p.img.x < 80) return;
        var go = land => {
            if(done) return;
            done = true;
            timer.remove(false);
            objs.forEach(o => o.destroy());
            scene.input.keyboard.off('keydown-L', onKey);
            if(land && this.state === 'playing') this.startSurface(p);
        };
        var onKey = () => go(true), objs = [];
        objs.push(scene.add.bitmapText(W / 2, 74, "pixelFont", "SIGNS OF LIFE ON " + p.info.name, 16).setOrigin(0.5).setScale(1.7).setDepth(20).setTint(0x58d68d));
        var btn = uiButton(scene, W / 2, 128, 220, 54, "LAND", () => go(true), {depth: 20, textScale: 2.2});
        objs.push({destroy: () => btn.destroy()});
        objs.push(scene.add.bitmapText(W / 2, 168, "pixelFont", IS_TOUCH ? "TAP LAND OR KEEP FLYING" : "PRESS L TO LAND OR KEEP FLYING", 16).setOrigin(0.5).setScale(0.95).setDepth(20).setAlpha(0.8));
        var bar = scene.add.graphics().setDepth(20); objs.push(bar);
        var t0 = scene.time.now;
        var tick = scene.time.addEvent({delay: 50, loop: true, callback: () => {
            var f = 1 - (scene.time.now - t0) / (SECONDS * 1000);
            bar.clear().fillStyle(0x000000, 0.6).fillRect(W / 2 - 110, 184, 220, 8).fillStyle(0x58d68d, 1).fillRect(W / 2 - 110, 184, 220 * Math.max(0, f), 8);
            if(this.state !== 'playing') go(false);              // something else took over (a boss, a black hole)
        }});
        objs.push({destroy: () => tick.remove(false)});
        var timer = scene.time.delayedCall(SECONDS * 1000, () => go(false));
        scene.input.keyboard.on('keydown-L', onKey);
    }

    // everything of space that must not show (or run) while we are down on the planet
    spaceObjects(){
        var scene = this.scene, list = [scene.background, scene.middleground, scene.foreground];
        if(scene.backdrop && scene.backdrop.nebula) list.push(scene.backdrop.nebula);
        this.planets.forEach(q => { list.push(q.img, q.mark, q.ring); q.moons.forEach(m => list.push(m.img)); });
        this.galaxies.forEach(g => list.push(g));
        if(this.comet){ list.push(this.comet); if(this.comet.ore) list.push(this.comet.ore.glow, this.comet.ore.gem); }
        if(this.blackHole) list.push(this.blackHole.gfx, this.blackHole.warn);
        return list.filter(o => o && o.visible);
    }

    // quietly remove every enemy, bullet and pickup (no explosions)
    wipe(){
        var scene = this.scene;
        scene.enemyBullets.clear(true, true);
        scene.enemies.getChildren().slice().forEach(e => e.destroy());
        scene.powerups.group.getChildren().slice().forEach(o => o.destroy());
        if(scene.cave){ scene.cave.destroy(); scene.cave = null; }
    }

    startSurface(p){
        var scene = this.scene, info = p.info;
        this.state = 'surface'; this.surfacePlanet = p;
        Badges.award('lander');
        scene.cameras.main.fadeOut(500, 255, 255, 255);
        scene.time.delayedCall(600, () => {
            if(scene.gameEnded) return;
            this.wipe();
            var tone = planetTone(p.img);
            this.hidden = this.spaceObjects();
            this.hidden.forEach(o => o.setVisible(false));
            this.surface = new Surface(scene, info, tone);
            scene.groundY = this.surface.groundTop;
            scene.noCoins = true;
            scene.physics.world.setBounds(0, 0, config.width, scene.groundY);
            scene.attackHoldUntil = 0;
            this.surfaceT = 0; this.nextAlienIn = 2.2; this.oreGot = 0;
            this.alienKeys = [0, 1, 2].map(i => BossGen.makeMini(scene, info.seed * 3 + i));
            scene.ship.body.reset(100, 300);
            this.grace(1800);
            this.oreText = scene.add.bitmapText(config.width / 2, 64, "pixelFont", "", 16).setOrigin(0.5).setScale(1.3).setDepth(11);
            this.oreBg = scene.add.rectangle(config.width / 2, 64, 360, 26, 0x000000, 0.45).setDepth(10.9);
            scene.cameras.main.fadeIn(600, 255, 255, 255);
            this.banner("LANDING", info.name, 1800);
            if(!this.landHint){ this.landHint = true; scene.powerups.hint("FLY LOW TO GRAB RARE ORE. ENOUGH ORE MAKES A NEW ELEMENT"); }
        });
    }

    grace(ms){
        var scene = this.scene;
        scene.invulnerable = true;
        scene.time.delayedCall(ms, () => { if(scene.ship.active && !scene.inHyperdrive && this.state !== 'dive') scene.invulnerable = false; });
    }

    updateSurface(dt){
        var scene = this.scene, S = this.surface, ship = scene.ship;
        if(!S) return;
        S.update(dt);
        this.surfaceT += dt;
        // aliens: a few at a time, tougher as the run goes on
        var alive = scene.enemies.countActive();
        this.nextAlienIn -= dt;
        if(this.nextAlienIn <= 0 && this.surfaceT < EXPLORER.surfaceSeconds - 4){
            this.nextAlienIn = Phaser.Math.FloatBetween(3.2, 5);
            if(alive < Math.min(4, 2 + Math.floor(this.index / 4))){
                var key = Phaser.Math.RND.pick(this.alienKeys), e = scene.spawnEnemy(key, config.width + 80, Phaser.Math.Between(110, S.groundTop - 90));
                e.setDepth(1);
            }
        }
        // the ground stops bullets
        scene.enemyBullets.getChildren().slice().forEach(b => { if(b.y > S.groundTop - 4) b.destroy(); });
        // rare ore: fly into it
        if(ship.active) S.ores = S.ores.filter(o => {
            if(Phaser.Math.Distance.Between(ship.x, ship.y, o.img.x, o.img.y) > 46) return true;
            o.img.destroy(); o.glow.destroy();
            this.gotOre();
            return false;
        });
        var ex = SAVE.data.explorer;
        this.oreText.setText("ORE " + ex.ore + "/" + EXPLORER.orePerElement + "    TAKE OFF IN " + Math.max(0, Math.ceil(EXPLORER.surfaceSeconds - this.surfaceT)));
        if(this.surfaceT >= EXPLORER.surfaceSeconds) this.endSurface();
    }

    dropCometOre(c){
        if(!c.ore) return;
        this.scene.tweens.killTweensOf([c.ore.glow, c.ore.gem]);
        c.ore.glow.destroy(); c.ore.gem.destroy(); c.ore = null;
    }

    gotOre(){
        var scene = this.scene, ex = SAVE.data.explorer;
        ex.ore++; ex.oreMined = (ex.oreMined | 0) + 1; this.oreGot++;
        playSfx(scene.upgradeSound, 0.5, 0, 1.3);
        scene.powerups.popup("RARE ORE", scene.ship.x, scene.ship.y - 40);
        scene.score += 50; scene.updateHud();
        if(ex.ore >= EXPLORER.orePerElement && pickNewElement(ex.elements) !== null){
            ex.ore -= EXPLORER.orePerElement;
            scene.time.delayedCall(700, () => this.findElement('REFINED ORE'));
        }
        SAVE.write();
    }

    endSurface(){
        var scene = this.scene, S = this.surface;
        if(!S || this.leaving) return;
        this.leaving = true;
        scene.cameras.main.fadeOut(500, 255, 255, 255);
        scene.time.delayedCall(600, () => {
            this.leaving = false;
            if(!this.surface) return;
            this.wipe();
            this.surface.destroy(); this.surface = null;
            BossGen.clearMinis(scene);
            this.oreText.destroy(); this.oreBg.destroy();
            this.hidden.forEach(o => { if(o.active) o.setVisible(true); });
            scene.noCoins = false; scene.groundY = null;
            scene.physics.world.setBounds(0, 0, config.width, config.height);
            scene.ship.body.reset(100, config.height / 2);
            this.grace(1800);
            if(this.surfacePlanet) this.surfacePlanet.landed = true;
            this.state = 'playing';
            scene.cameras.main.fadeIn(600, 255, 255, 255);
            this.banner("BACK IN SPACE", this.oreGot ? "ORE COLLECTED: " + this.oreGot : "NO ORE THIS TIME", 1800);
        });
    }

    // ----- the black hole (see blackhole.js for the rules it follows) -----
    spawnBlackHole(){
        var scene = this.scene;
        this.blackHole = new BlackHole(scene, config.width + 8.5 * 30, Phaser.Math.Between(190, config.height - 190));
        if(!this.holeHint){
            this.holeHint = true;
            scene.powerups.hint("A BLACK HOLE! STAY AWAY FROM IT");
        }
    }

    removeBlackHole(){
        if(this.blackHole) this.blackHole.destroy();
        this.blackHole = null;
        this.nextHoleIn = Phaser.Math.Between(110, 190);
    }

    updateBlackHole(dt){
        var scene = this.scene, bh = this.blackHole;
        if(!bh){
            this.nextHoleIn -= dt;
            if(this.nextHoleIn <= 0 && this.state === 'playing' && !this.bossSpawned && (this.kind === 'fleet' || this.kind === 'asteroids') && this.index >= 1 && !scene.cave)
                this.spawnBlackHole();
            return;
        }
        bh.update(dt);
        if(bh.x < -bh.size && !this.dive) return this.removeBlackHole();
        var ship = scene.ship;

        // everything loose falls in: pickups are pulled, and anything that reaches the horizon is gone
        scene.powerups.group.getChildren().slice().forEach(o => {
            var d = Phaser.Math.Distance.Between(o.x, o.y, bh.x, bh.y);
            if(d < bh.rs * 1.05) return o.destroy();
            var mv = Math.min(bh.pull(d), 420) * dt;
            o.x += (bh.x - o.x) / d * mv; o.y += (bh.y - o.y) / d * mv;
        });
        [scene.enemyBullets, scene.projectiles].forEach(grp => grp.getChildren().slice().forEach(o => {
            if(Phaser.Math.Distance.Between(o.x, o.y, bh.x, bh.y) < bh.rs * 1.05) o.destroy();
        }));
        // no one is safe: enemies are pulled too. Close in they are caught, spun and shrunk until they vanish
        scene.enemies.getChildren().slice().forEach(e => {
            if(e === scene.boss || e.def.move === 'genboss' || e.def.move === 'worm' || e.def.move === 'boss' || e.leader || e.def.tail) return;
            var d = Math.max(Phaser.Math.Distance.Between(e.x, e.y, bh.x, bh.y), 1), ex = (bh.x - e.x) / d, ey = (bh.y - e.y) / d;
            if(!e.held && d < bh.rs * 3.2){
                e.held = {r0: d, s0: e.scaleX, s0y: e.scaleY, t: 0};
                e.body.enable = false;                       // it cannot fight any more
                e.nextShot = Infinity;
            }
            if(e.held){
                var h = e.held;
                h.t += dt;
                d = Math.max(bh.rs * 0.7, d - (40 + 330 * h.t * h.t) * dt);
                var ang = Math.atan2(e.y - bh.y, e.x - bh.x) + (1.5 + 2 / (d / bh.rs)) * dt;       // it swirls as it falls
                e.x = bh.x + Math.cos(ang) * d; e.y = bh.y + Math.sin(ang) * d;
                var k = Phaser.Math.Clamp((d - bh.rs * 0.7) / Math.max(1, h.r0 - bh.rs * 0.7), 0, 1);
                e.setScale(h.s0 * k, h.s0y * k).setAlpha(0.3 + 0.7 * k);
                e.rotation += 8 * dt;
                if(d <= bh.rs * 0.85 || k < 0.05) e.destroy();
            }
            else if(d < bh.size * 1.5){
                var mv = Math.min(bh.pull(d) * 0.9, 600) * dt;
                e.x += ex * mv; e.y += ey * mv;
            }
        });

        if(!ship.active || scene.inHyperdrive) return;
        var dx = bh.x - ship.x, dy = bh.y - ship.y, r = Math.max(Math.hypot(dx, dy), 1), safe = bh.noReturn(scene.stats.speed);

        if(this.state === 'dive'){ this.diveStep(dt, bh); return; }

        // gravity: 1 / r^2
        // (a gentle tug from far away that you notice when you stop; it only becomes the full pull close to the point of no return)
        var gain = 0.4 + 0.6 * Phaser.Math.Clamp((safe * 2.2 - r) / (safe * 1.2), 0, 1);
        var reach = Phaser.Math.Clamp((bh.size * 2.2 - r) / (bh.size * 0.8), 0, 1);           // no pull at all very far away
        var mv = Math.min(bh.pull(r) * gain * reach, 900) * dt;
        ship.x += dx / r * mv; ship.y += dy / r * mv;
        // gravitational redshift: the ship gets redder and dimmer as it nears the hole
        var near = Phaser.Math.Clamp(1 - (r - bh.rs) / (bh.rs * 5), 0, 1);
        if(near > 0.02) ship.setTint(Phaser.Display.Color.GetColor(255, Math.round(255 * (1 - near * 0.8)), Math.round(255 * (1 - near * 0.9))));
        else if(ship.isTinted) ship.clearTint();
        // a red ring shows the point of no return when you get close to it
        bh.warn.clear();
        if(r < safe * 2.4){
            bh.warn.lineStyle(2, 0xff3b30, 0.35 + 0.35 * Math.sin(this.time * 9 + bh.t * 9));
            bh.warn.strokeCircle(bh.x, bh.y, safe);
        }
        if(r < safe) this.startDive(bh, r);
    }

    // past the point of no return: no more steering, you fall in
    startDive(bh, r){
        var scene = this.scene, ship = scene.ship;
        this.state = 'dive';
        scene.invulnerable = true;
        scene.cancelCharge && scene.cancelCharge();
        scene.stopLaser && scene.stopLaser();
        ship.setVelocity(0, 0);
        bh.warn.clear();
        this.dive = {t: 0, r0: r, sx: ship.scaleX, sy: ship.scaleY};
        scene.powerups.popup("POINT OF NO RETURN", ship.x, ship.y - 44);
        scene.cameras.main.shake(2200, 0.004);
        playSfx(scene.chargeReadySound, 0.6, 0, 0.5);
    }

    diveStep(dt, bh){
        var scene = this.scene, ship = scene.ship, d = this.dive;
        d.t += dt;
        var cur = Math.hypot(ship.x - bh.x, ship.y - bh.y);
        var ang = Math.atan2(ship.y - bh.y, ship.x - bh.x);
        cur = Math.max(bh.rs * 0.8, cur - (60 + 520 * d.t * d.t) * dt);                // falling faster and faster
        ship.x = bh.x + Math.cos(ang) * cur; ship.y = bh.y + Math.sin(ang) * cur;
        // the tide: the nose is pulled harder than the tail, so the ship is stretched along the way in and squeezed across
        var k = Phaser.Math.Clamp(1 - (cur - bh.rs) / Math.max(1, d.r0 - bh.rs), 0, 1);
        ship.rotation = ang + Math.PI;                                                  // the nose points at the hole
        ship.setScale(d.sx * (1 + 9 * k * k), d.sy * (1 - 0.9 * k));
        ship.setTint(Phaser.Display.Color.GetColor(255, Math.round(255 * (1 - 0.8 * Math.max(0.5, k))), Math.round(255 * (1 - 0.9 * Math.max(0.5, k)))));
        ship.setAlpha(1 - 0.75 * k * k);
        if(cur <= bh.rs * 0.95) this.swallowed(d);
    }

    swallowed(d){
        var scene = this.scene, ship = scene.ship;
        this.dive = null;
        Badges.award('spaghetti');
        ship.setAlpha(0).setScale(d.sx, d.sy).setRotation(0).clearTint();
        ship.setVelocity(0, 0);
        scene.cameras.main.flash(600, 255, 200, 140);
        playSfx(scene.hurtSound, 0.8);
        this.state = 'warp';
        var k = Phaser.Math.Between(0, Math.max(0, this.index - 1));        // any sector you have already finished, never a later one
        this.banner("TORN APART", "STRETCHED LIKE SPAGHETTI. BACK IN SECTOR " + (k + 1), 2600);
        scene.time.delayedCall(2000, () => scene.cameras.main.fadeOut(600, 0, 0, 0));
        scene.time.delayedCall(2700, () => {
            this.removeBlackHole();
            scene.clearHazards(null);
            this.index = k;
            scene.resetPlayer();
            scene.cameras.main.fadeIn(700, 0, 0, 0);
            this.beginSector(k, false);
        });
    }

    // ----- a comet: rare, slow and far away; it crosses the screen diagonally with a long tail -----
    updateComet(dt){
        var scene = this.scene;
        if(!this.comet){
            this.nextCometIn -= dt;
            if(this.nextCometIn > 0 || this.kind === 'cave') return;
            this.nextCometIn = Phaser.Math.Between(70, 140);
            var key = Phaser.Math.RND.pick(COMET_KEYS);          // a comet in one of several colours (see makeCometTextures)
            var down = Math.random() < 0.5, W = config.width, H = config.height;
            var vx = -Phaser.Math.Between(70, 100), vy = (down ? 1 : -1) * Phaser.Math.Between(22, 40);
            var sc = Phaser.Math.FloatBetween(0.5, 0.75);
            var img = scene.add.image(W + 140, down ? Phaser.Math.Between(70, H * 0.4) : Phaser.Math.Between(H * 0.6, H - 70), key)
                .setScale(sc).setDepth(-7.5).setRotation(Math.atan2(vy, vx)).setAlpha(0);
            img.vx = vx; img.vy = vy;
            scene.tweens.add({targets: img, alpha: 0.95, duration: 1200});
            // about one comet in three carries rare ore in its head: fly into the glowing crystal
            if(Math.random() < EXPLORER.cometOreChance){
                var kind = Phaser.Math.Between(0, 2), col = [0x7fe0ff, 0xff8ae0, 0xffe26a][kind];
                img.ore = {
                    n: Math.random() < 0.3 ? 2 : 1,
                    glow: scene.add.circle(0, 0, 30, col, 0.35).setDepth(0.6),
                    gem: scene.add.star(0, 0, 4, 5, 13, col).setStrokeStyle(2, 0xffffff).setDepth(0.7)
                };
                scene.tweens.add({targets: img.ore.glow, alpha: 0.12, scale: 1.4, duration: 600, yoyo: true, repeat: -1});
                scene.tweens.add({targets: img.ore.gem, angle: 360, duration: 2400, repeat: -1});
            }
            this.comet = img;
            return;
        }
        var c = this.comet;
        c.x += c.vx * dt; c.y += c.vy * dt;
        if(c.ore){
            // the head is the leading end of the picture
            var hx = c.x + Math.cos(c.rotation) * c.displayWidth * 0.4, hy = c.y + Math.sin(c.rotation) * c.displayWidth * 0.4;
            c.ore.glow.setPosition(hx, hy); c.ore.gem.setPosition(hx, hy);
            c.ore.glow.setAlpha(Math.min(c.ore.glow.alpha, c.alpha));
            var ship = scene.ship;
            if(ship && ship.active && this.state === 'playing' && Phaser.Math.Distance.Between(ship.x, ship.y, hx, hy) < 50){
                var n = c.ore.n;
                this.dropCometOre(c);
                for(var i = 0; i < n; i++) this.gotOre();
            }
        }
        if(c.x < -c.displayWidth - 40 || c.y < -80 || c.y > config.height + 80){ this.dropCometOre(c); c.destroy(); this.comet = null; }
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
        if(q.isNew) playSfx(scene.upgradeSound, 0.4);
        // the message is a neon frame that slides up from the bottom, then back down (see game/systems/neon.js)
        Neon.frame(scene, [
            {text: "PASSING " + p.name, scale: 2, tint: c},
            {text: p.fact, scale: 1, maxWidth: W * 0.8},
            {text: formatLY(p.ly) + (q.isNew ? "     NEW!  +" + q.reward + " ENERGY" : ""), scale: 1.1, tint: q.isNew ? 0xf1c40f : 0x9aa6c8}
        ], c, () => { this.placeShowing = false; });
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
        // then a spinner checks the planet for life, so you know whether landing is possible; a planet with life offers it
        scene.time.delayedCall(700, () => this.lifeCheck(p));
        if(info.life) scene.time.delayedCall(3500, () => this.offerLanding(p));
    }

    // "CHECKING FOR LIFE" with a spinning ring, about 1.8 s, then the answer
    lifeCheck(p){
        var scene = this.scene, W = config.width, y = 244;
        if(scene.gameEnded || this.state !== 'playing') return;
        var label = scene.add.bitmapText(0, y, "pixelFont", "CHECKING FOR LIFE", 16).setOrigin(0, 0.5).setScale(1.5).setDepth(20).setTint(0xcfe8ff);
        var ring = scene.add.graphics().setDepth(20);
        var w0 = label.displayWidth, cx = W / 2 - (w0 + 30) / 2 + 11, dots = 0;      // spinner on the left, text next to it
        label.x = cx + 24;
        var tw = scene.tweens.addCounter({from: 0, to: 1, duration: 1800, onUpdate: t => {
            var v = t.getValue(), a = v * Math.PI * 2 * 3;                     // three turns
            ring.clear().lineStyle(4, 0x7fe0ff, 0.25).strokeCircle(cx, y, 11);
            ring.lineStyle(4, 0x7fe0ff, 1).beginPath().arc(cx, y, 11, a, a + Math.PI * 1.2, false).strokePath();
            var d = Math.floor(v * 9) % 4;
            if(d !== dots){ dots = d; label.setText("CHECKING FOR LIFE" + ".".repeat(d)); }
        }, onComplete: () => {
            ring.destroy();
            var life = !!p.info.life;
            label.setText(life ? "SIGNS OF LIFE!" : "NO LIFE HERE").setTint(life ? 0x58d68d : 0xe67e7e).setScale(life ? 2 : 1.6).setOrigin(0.5).x = W / 2;
            playSfx(life ? scene.chargeReadySound : scene.beepSound, 0.6, 0, life ? 1.1 : 0.7);
            if(life) scene.tweens.add({targets: label, scale: 2.3, duration: 160, yoyo: true});
            scene.tweens.add({targets: label, alpha: 0, delay: 1300, duration: 400, onComplete: () => label.destroy()});
        }});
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
