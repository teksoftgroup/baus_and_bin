// EXPLORER MODE: an endless run. The distance you travel (in light years) is your score, a boss appears every
// 10 light years, and unknown planets drift by that you can scan to discover them.
// It reuses the LevelManager's wave spawning, banners, caves and the level-end sequence (collect, countdown, hyperdrive).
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
            this.planets = [];
            this.nextPlanetIn = 9;
            this.bossCount = 0;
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
        if(this.fadeOnStart){ this.fadeOnStart = false; scene.cameras.main.fadeIn(700, 255, 255, 255); }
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
        // a different backdrop every sector, picked from all ten (never the same twice in a row)
        var bg;
        do{ bg = 'space_bg_' + Phaser.Math.Between(0, 9); } while(bg === this.lastBg);
        this.lastBg = bg;
        this.def = {stage: stage, stageIndex: si, levelInStage: n, name: names[this.kind], tint: stage.tint, bg: bg, boss: boss ? 'x' : null};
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
            // collect, 3-2-1, hyperdrive, then straight into the next sector
            this.collectPhase(() => {
                this.fadeOnStart = true;           // the white fade happens after the perk choice
                this.startLevel(this.index + 1);
            });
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

    // ----- planets -----
    spawnPlanet(){
        var scene = this.scene, seed = Phaser.Math.Between(1, 2147483000);
        var info = planetInfo(seed), key = makePlanetTexture(scene.textures, seed);
        var scale = Phaser.Math.FloatBetween(2.6, 3.6), y = Phaser.Math.Between(150, config.height - 150);
        var img = scene.add.image(config.width + 24 * scale + 40, y, key).setScale(scale).setDepth(-6);
        if(info.glow) scene.tweens.add({targets: img, alpha: 0.75, duration: 500, yoyo: true, repeat: -1});
        var mark = scene.add.bitmapText(img.x, y - 24 * scale - 26, "pixelFont", "?", 16).setOrigin(0.5).setScale(3).setDepth(6).setTint(0xf1c40f);
        scene.tweens.add({targets: mark, alpha: 0.3, duration: 500, yoyo: true, repeat: -1});
        var ring = scene.add.graphics().setDepth(6);
        this.planets.push({info: info, img: img, mark: mark, ring: ring, radius: 24 * scale, progress: 0, done: false});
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
            var gone = p.img.x < -p.radius - 40;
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
            if(gone){ p.img.destroy(); p.mark.destroy(); p.ring.destroy(); return false; }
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
    }

    // called when the run ends (game over): saves records, returns what to show on the result screen
    finish(){
        var ex = SAVE.data.explorer, ly = this.distance;
        var newBest = ly > ex.best;
        if(newBest) ex.best = ly;
        ex.runs++;
        ex.totalLY += ly;
        SAVE.write();
        return {ly: ly, best: ex.best, newBest: newBest, discovered: this.discovered.slice(), bestBefore: this.bestAtStart,
                missions: this.missions.list.map(m => ({text: m.type.text(m.target), value: m.value, target: m.target, reward: m.reward, done: m.done})),
                perks: this.perkOrder.slice()};
    }
}
