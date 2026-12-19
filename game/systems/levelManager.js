// Runs the level timeline: intro banner -> waves -> (boss) -> level clear -> map -> shop -> next level.
class LevelManager{
    constructor(scene, startIndex){
        this.scene = scene;
        scene.levels = this;          // so the HUD can read the current level right away
        this.startLevel(startIndex || 0);
    }

    startLevel(index){
        var scene = this.scene;
        this.index = index;
        this.def = LEVELS[index];
        this.time = 0;
        this.nextWave = 0;
        this.pending = 0;          // enemies waiting on a spawn timer
        this.bossSpawned = false;
        this.mineTimer = 0;
        this.state = 'intro';
        if(scene.playStageMusic) scene.playStageMusic(this.def.stageIndex);

        if(scene.cave) scene.cave.destroy();
        scene.cave = this.def.cave ? new Cave(scene, this.def.cave) : null;

        if(scene.backdrop) scene.backdrop.destroy();
        scene.backdrop = new Backdrop(scene, this.def);

        // difficulty (grows with every stage, see STAGES in game/config/levels.js)
        var df = difficultyNow();                              // EASY / MEDIUM / HARD (title screen)
        scene.difficulty = difficultyKey();
        scene.speedMult = this.def.speedMult * df.speed;
        scene.hpBonus = Math.max(0, this.def.hpBonus + df.hp);
        scene.countBonus = Math.max(0, this.def.countBonus + df.count);
        scene.bulletMult = this.def.bulletMult * df.bullet;
        scene.shotDelayMult = this.def.shotDelayMult * df.delay;
        scene.bossHpMult = df.boss;
        scene.coinMult = df.coins;
        scene.livesLostThisLevel = 0;
        if(scene.ship) scene.ship.setAlpha(1);
        if(scene.powerups) scene.powerups.driftSpeed = 90;
        scene.setBackground(this.def.bg, this.def.tint);
        scene.updateHud();

        var d = this.def;
        this.banner("STAGE " + (d.stageIndex + 1) + "-" + (d.levelInStage + 1), d.name, 2200, () => { this.state = 'playing'; });
    }

    update(delta){
        if(this.state !== 'playing') return;
        var scene = this.scene;
        this.time += delta / 1000;
        if(scene.cave) scene.cave.update(delta);

        while(this.nextWave < this.def.waves.length && this.def.waves[this.nextWave].at <= this.time)
            this.spawnWave(this.def.waves[this.nextWave++]);

        // during a boss fight, space mines drift in from the right every few seconds
        if(this.bossSpawned && scene.boss && scene.boss.x < config.width && scene.time.now >= scene.attackHoldUntil){
            this.mineTimer = (this.mineTimer || 0) + delta;
            if(this.mineTimer >= 7000){
                this.mineTimer = 0;
                scene.spawnEnemy('mine', config.width + 40, Phaser.Math.Between(110, config.height - 110));
            }
        }

        var wavesDone = this.nextWave >= this.def.waves.length && this.pending === 0 && (!scene.cave || scene.cave.finished);
        var fieldClear = scene.enemies.countActive() === 0;
        if(!wavesDone || !fieldClear) return;

        if(this.def.boss && !this.bossSpawned){
            this.bossSpawned = true;
            scene.spawnBoss(this.def.boss);
            scene.powerups.spawn('charge', config.width + 20, Phaser.Math.Between(160, config.height - 160));   // a charge shot for the fight
            this.banner("WARNING", "BOSS INCOMING", 1800);
        }
        else if(!this.def.boss || !scene.boss){
            this.complete();
        }
    }

    spawnWave(w){
        var scene = this.scene;
        var h = config.height;
        var baseY = w.y !== undefined ? w.y * h : Phaser.Math.Between(110, h - 110);

        var count = w.count + (w.type === 'worm' ? 0 : this.scene.countBonus);       // later stages send more
        w = Object.assign({}, w, {count: count});
        for(var i = 0; i < w.count; i++){
            var dx = 0, y = baseY, delay = 0, k = i - (w.count - 1) / 2;

            if(w.pattern === 'line')        dx = i * 70;
            else if(w.pattern === 'column') y = 90 + (h - 180) * (w.count === 1 ? 0.5 : i / (w.count - 1));
            else if(w.pattern === 'vee'){   dx = Math.abs(k) * 60; y = h / 2 + k * 70; }
            else                            { y = Phaser.Math.Between(60, h - 60); delay = i * (w.gap || 600); }

            y = Phaser.Math.Clamp(y, 60, h - 60);
            this.spawnLater(w.type, config.width + 50 + dx, y, delay);
        }
    }

    spawnLater(type, x, y, delay){
        if(delay <= 0){
            this.scene.spawnEnemy(type, x, this.insideCave(x, y));
            return;
        }
        this.pending++;
        this.scene.time.delayedCall(delay, () => {
            this.pending--;
            if(!this.scene.gameEnded) this.scene.spawnEnemy(type, x, this.insideCave(x, y));
        });
    }

    // in a cave level, make sure a new enemy appears in the open part of the tunnel
    insideCave(x, y){
        var cave = this.scene.cave;
        if(!cave || !cave.active) return y;
        var g = cave.macroAt(x);
        return Phaser.Math.Clamp(y, g.top + 50, g.bottom - 50);
    }

    complete(){
        var scene = this.scene, d = this.def;
        this.state = 'clear';
        var bonus = (this.index + 1) * 250;
        scene.score += bonus;
        scene.updateHud();
        playSfx(scene.upgradeSound, 0.6);
        scene.enemyBullets.clear(true, true);

        // star rating: 3 stars if you never lost a life in this level
        var lost = scene.livesLostThisLevel, stars = lost === 0 ? 3 : (lost === 1 ? 2 : 1);
        SAVE.data.stars[this.index] = Math.max(SAVE.data.stars[this.index] || 0, stars);
        if(scene.difficulty === 'hard') SAVE.data.hardStars[this.index] = Math.max(SAVE.data.hardStars[this.index] || 0, stars);       // for the hard-only badges
        if(d.boss) SAVE.data.stagesUnlocked = Math.max(SAVE.data.stagesUnlocked, Math.min(d.stageIndex + 1, STAGES.length - 1));
        SAVE.write();

        // (replaying the last level is different: it plays the ending again, so the way to Earth 2.0 is never lost)
        if(scene.replayOnly && this.index < LEVELS.length - 1){          // replaying one cleared level: bonus banner, then back to the map
            this.banner(title0(d), "BONUS +" + bonus, 2400, () => {
                scene.gameEnded = true;
                scene.scene.start('mapscene', {mode: 'start'});
            }, stars);
            return;
        }

        var last = this.index >= LEVELS.length - 1;
        var title = last ? "FINAL BOSS DOWN!" : (d.boss ? "STAGE " + (d.stageIndex + 1) + " CLEAR!" : "LEVEL CLEAR");
        // 1) banner, 2) time to fly around and grab the pickups, 3) countdown, 4) hyperdrive, 5) the map
        this.banner(title, "BONUS +" + bonus, 2400, () => {
            var next = this.index + 1;
            var toMap = () => {
                if(last) scene.openMap(this.index, LEVELS.length, () => scene.win());
                else scene.openMap(this.index, next, () => scene.openShop(() => this.startLevel(next)));
            };
            this.collectPhase(toMap);
        }, stars);
    }

    // the player keeps flying so nothing is missed; pickups drift slowly. Ends when all are taken (or after 8 s).
    collectPhase(then){
        var scene = this.scene;
        scene.powerups.driftSpeed = 22;
        var msg = scene.add.bitmapText(config.width / 2, 70, "pixelFont", "GRAB YOUR POWER-UPS!", 16)
            .setOrigin(0.5).setScale(1.8).setDepth(20).setTint(0x7fe0ff);
        scene.tweens.add({targets: msg, alpha: 0.35, duration: 450, yoyo: true, repeat: -1});
        var waited = 0;
        var ev = scene.time.addEvent({delay: 200, loop: true, callback: () => {
            waited += 200;
            var left = scene.powerups.group.countActive();
            if((waited >= 1200 && left === 0) || waited >= 8000){
                ev.remove(false);
                msg.destroy();
                this.countdown(then);
            }
        }});
    }

    // 3, 2, 1 ... then the jump to hyperdrive
    countdown(then){
        var scene = this.scene, n = 3;
        var show = () => {
            if(n === 0){ scene.startHyperdrive(then); return; }
            Neon.pop(scene, "" + n, 780);                                  // same bright style as the 67! flash
            playSfx(scene.beepSound, 0.7, 0, n === 1 ? 1.25 : 1);
            n--;
            scene.time.delayedCall(1000, show);
        };
        show();
    }

    // big text in the middle of the screen that fades out, then calls done()
    banner(title, subtitle, ms, done, stars){
        var scene = this.scene;
        var t = scene.add.bitmapText(config.width/2, config.height * 0.38, "pixelFont", title, 16)
            .setOrigin(0.5).setScale(4).setDepth(20);
        var s = scene.add.bitmapText(config.width/2, config.height * 0.50, "pixelFont", subtitle, 16)
            .setOrigin(0.5).setScale(2).setDepth(20);
        var fade = [t, s];
        if(stars){
            // gold star images, popping in one after another
            for(var i = 0; i < stars; i++){
                var star = scene.add.image(config.width/2 + (i - (stars - 1) / 2) * 56, config.height * 0.50 + 56, 'gold_star')
                    .setDisplaySize(48, 48).setDepth(20).setAlpha(0);
                scene.tweens.add({targets: star, alpha: 1, delay: 250 + i * 250, duration: 200});
                fade.push(star);
            }
        }
        scene.tweens.add({targets: fade, alpha: 0, delay: ms - 600, duration: 600,
            onComplete: () => { fade.forEach(o => o.destroy()); }});
        if(done) scene.time.delayedCall(ms, () => {
            try{ done(); }
            catch(err){
                // never leave the player stuck on a dead screen: say what went wrong and keep going
                console.error('Level flow error:', err);
                scene.scene.stop('mapscene'); scene.scene.stop('shopscene'); scene.scene.resume();
                scene.add.bitmapText(config.width/2, 80, "pixelFont", "OOPS: " + String(err.message).slice(0, 40), 16).setOrigin(0.5).setScale(1.5).setDepth(30).setTint(0xff6666);
                if(this.state === 'clear' && !this.retried){ this.retried = true; this.startLevel(Math.min(this.index + 1, LEVELS.length - 1)); }
            }
        });
    }
}

// the banner title for a cleared level (used by the replay flow)
function title0(d){ return d.boss ? "STAGE " + (d.stageIndex + 1) + " CLEAR!" : "LEVEL CLEAR"; }
