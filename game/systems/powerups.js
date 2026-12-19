// Drops, pickups, timed effects, shield and the effect bar at the bottom of the screen.
class PowerUpManager{
    constructor(scene){
        this.scene = scene;
        this.group = scene.physics.add.group();
        this.timed = {};          // key -> {end, icon}
        this.shield = 0;
        this.graceUntil = 0;      // brief protection after the shield absorbs a hit
        this.clock = 0;           // time for the timed effects. Stops while paused and during the end-of-level sequence
        this.driftSpeed = 90;     // how fast pickups float left (slowed after a level is cleared)
        this.coinCombo = 0;
        this.lastCoin = 0;

        this.bubble = scene.add.image(0, 0, 'shield_bubble').setDepth(4).setVisible(false);
        this.bars = scene.add.graphics().setDepth(12);

        scene.physics.add.overlap(scene.ship, this.group, this.collect, null, this);
    }

    // ----- drops -----
    maybeDrop(enemy){
        var chance = enemy.def.hp > 1 ? POWERUP_SETTINGS.dropChanceTough : POWERUP_SETTINGS.dropChance;
        if(Math.random() < chance)
            this.spawn(this.randomType(), enemy.x, enemy.y);
    }

    // shot upgrades are held back: none while one is running, none during a boss fight, and a rest after each one
    weaponBlocked(){
        var S = POWERUP_SETTINGS;
        return S.weaponKeys.some(k => this.timed[k]) || !!this.scene.boss || this.scene.time.now < (this.nextWeaponAt || 0);
    }

    randomType(){
        for(var tries = 0; tries < 8; tries++){
            var total = 0, key, pick = 'shield';
            for(key in POWERUPS) total += POWERUPS[key].weight;
            var roll = Math.random() * total;
            for(key in POWERUPS){
                roll -= POWERUPS[key].weight;
                if(roll <= 0){ pick = key; break; }
            }
            if(POWERUP_SETTINGS.weaponKeys.indexOf(pick) < 0) return pick;
            if(!this.weaponBlocked()){
                this.nextWeaponAt = this.scene.time.now + POWERUP_SETTINGS.weaponRest;
                return pick;
            }
        }
        return 'shield';
    }

    spawn(key, x, y){
        var p = this.group.create(x, y, 'powerups', POWERUPS[key].frame * 2);
        p.puKey = key;
        p.baseY = y;
        p.age = 0;
        p.play('pu_' + key);
        p.setScale(POWERUP_SETTINGS.pickupScale);
        p.body.setSize(32, 32);
        p.setVelocityX(-90);
        p.setDepth(4);              // always drawn above the energy pellets
    }

    // ----- coins -----
    dropCoins(enemy){
        if(this.scene.noCoins) return;          // no energy pellets down on a planet
        var hp = enemy.def.hp, S = POWERUP_SETTINGS, n;
        if(enemy.typeKey === 'wormseg') return;                   // a worm pays once (its head), not for every part of its body
        var m = this.scene.coinMult || 1;                         // EASY drops more energy
        if(enemy.typeKey === 'worm') n = S.coinsWorm * m;
        else if(hp >= 4) n = m;                                   // the big ones always pay a little
        else if(hp > 1) n = Math.random() < Math.min(1, S.coinChanceTough * m) ? 1 : 0;
        else n = Math.random() < Math.min(1, S.coinChance * m) ? 1 : 0;
        if(m > 1 && n === 1 && hp <= 1 && Math.random() < 0.5) n = 2;
        for(var i = 0; i < n; i++)
            this.spawnCoin(enemy.x + i * 14, enemy.y + (i ? 10 : 0));
    }

    // a spot for a pellet that isn't on top of a power-up
    freeSpot(x, y){
        for(var tries = 0; tries < 6; tries++){
            var clash = this.group.getChildren().find(o => o.puKey !== 'coin' && Phaser.Math.Distance.Between(o.x, o.y, x, y) < 58);
            if(!clash) break;
            y += (y < clash.y ? -1 : 1) * 28;
            x += 10;
        }
        return {x: x, y: Phaser.Math.Clamp(y, 40, config.height - 30)};
    }

    spawnCoin(x, y){
        if(this.scene.noCoins) return;
        var spot = this.freeSpot(x, y); x = spot.x; y = spot.y;
        var p = this.group.create(x, y, 'coin');
        p.puKey = 'coin';
        p.age = 0;
        p.play('coin_anim');
        p.body.setSize(18, 18);
        p.setVelocityX(-90);
        p.setDepth(3);
    }

    // ----- pickup -----
    collect(ship, pickup){
        var key = pickup.puKey;
        if(key === 'coin'){
            pickup.destroy();
            SAVE.data.coins += 1 + this.scene.perkLevel('greed');
            SAVE.write();
            if(this.scene.explorer) this.scene.levels.track('pellet');
            // grabbing coins in quick succession makes the ding climb in pitch
            var now = this.scene.time.now;
            this.coinCombo = now - this.lastCoin < 500 ? Math.min(this.coinCombo + 1, 8) : 0;
            this.lastCoin = now;
            playSfx(this.scene.coinSound, 0.7, 0, 1 + this.coinCombo * 0.07);
            this.scene.updateHud();
            return;
        }
        this.popup(POWERUPS[key].name, pickup.x, pickup.y);
        pickup.destroy();
        playSfx(this.scene.upgradeSound, 0.6);
        this.apply(key);
    }

    apply(key){
        var scene = this.scene, def = POWERUPS[key];

        if(key === 'shield'){
            this.shield = Math.min(scene.stats.maxShield, this.shield + POWERUP_SETTINGS.shieldPerPickup);
        }
        else if(key === 'heart'){
            scene.lives = Math.min(scene.stats.maxLives, scene.lives + 1);
            scene.updateHud();
        }
        else if(key === 'bomb'){
            this.bomb();
        }
        else if(def.shots){
            this.startCounted(key, def.shots);
        }
        else{
            this.startTimed(key, def.duration * scene.stats.durationMult);
        }
        if(def.hint) this.hint(def.hint);
    }

    startTimed(key, duration){
        var now = this.clock;
        if(this.timed[key]){
            this.timed[key].end = now + duration;     // picking it up again refreshes the timer
            return;
        }
        var icon = this.scene.add.image(0, 0, 'powerups', POWERUPS[key].frame * 2).setDepth(12).setScale(0.8);
        this.timed[key] = {end: now + duration, duration: duration, icon: icon};
    }

    // an effect that lasts for a number of uses instead of a time (picking it up again refills it)
    startCounted(key, shots){
        if(this.timed[key]){ this.timed[key].shots = shots; return; }
        var icon = this.scene.add.image(0, 0, 'powerups', POWERUPS[key].frame * 2).setDepth(12).setScale(0.8);
        var label = this.scene.add.bitmapText(0, 0, 'pixelFont', '', 16).setDepth(12).setOrigin(0, 0.5).setScale(1.3).setTint(0xf1c40f);
        this.timed[key] = {end: Infinity, duration: shots, shots: shots, max: shots, icon: icon, label: label};
    }

    // uses up one of the counted shots (the CHARGE CORE perk never runs out)
    useShot(key){
        var t = this.timed[key];
        if(!t || t.shots === undefined) return;
        if(key === 'charge' && this.scene.perkLevel('charge') > 0) return;
        t.shots--;
    }

    bomb(){
        var scene = this.scene;
        scene.cameras.main.flash(300, 255, 255, 255);
        scene.cameras.main.shake(300, 0.012);
        scene.enemyBullets.clear(true, true);
        scene.enemies.getChildren().slice().forEach(e => {
            if(e === scene.boss){
                if(e.takeDamage(POWERUP_SETTINGS.bombBossDamage)) scene.killEnemy(e, true);
            }
            else if(e.x < config.width + 10){      // only what's on screen
                scene.killEnemy(e, true, true);
            }
        });
    }

    // ----- queries used by the game scene -----
    // a perk of the same name (Explorer mode) counts as a permanent power-up
    isActive(key){ return !!this.timed[key] || (this.scene.perkLevel && (key === 'magnet' || key === 'triple' || key === 'charge') && this.scene.perkLevel(key) > 0); }

    shipSpeed(){
        return this.scene.stats.speed * (this.isActive('speed') ? POWERUP_SETTINGS.speedMult : 1);
    }

    // called when the ship would take damage; true = the hit was absorbed
    absorbHit(){
        var now = this.scene.time.now;
        if(now < this.graceUntil) return true;
        if(this.shield <= 0) return false;

        this.shield--;
        this.graceUntil = now + 700;
        playSfx(this.scene.hurtSound, 0.5, 0.1);
        this.scene.tweens.add({targets: this.bubble, alpha: 0.2, duration: 90, yoyo: true, repeat: 2});
        return true;
    }

    // ----- per frame -----
    update(time, delta){
        var scene = this.scene, ship = scene.ship;
        var frozen = scene.inHyperdrive || (scene.levels && scene.levels.state === 'clear');
        if(!frozen) this.clock += delta;

        // floating, magnet pull, cleanup
        this.group.getChildren().forEach(p => {
            p.age += delta;
            if(this.isActive('magnet') && ship.active &&
               Phaser.Math.Distance.Between(p.x, p.y, ship.x, ship.y) < POWERUP_SETTINGS.magnetRange){
                this.scene.physics.moveToObject(p, ship, 320);
            }
            else{
                p.setVelocity(-this.driftSpeed, Math.cos(p.age / 300) * 30);
            }
            if(p.puKey === 'coin') this.keepOffPowerups(p, delta);
            if(p.x < -30) p.destroy();
            else if(scene.cave && scene.cave.active) scene.cave.clampInside(p, 14);
        });

        // shield bubble follows the ship
        var show = this.shield > 0 && ship.active && ship.alpha > 0;
        this.bubble.setVisible(show);
        if(show){
            this.bubble.setPosition(ship.x, ship.y);
            this.bubble.setScale(ship.scaleX, ship.scaleY);        // follows the ship, also while it stretches in hyperdrive
            if(!this.scene.tweens.isTweening(this.bubble)) this.bubble.setAlpha(0.45 + 0.18 * this.shield);
        }

        // timed effects: expire + draw the little icons with a draining bar
        this.bars.clear();
        var i = 0;
        for(var key in this.timed){
            var t = this.timed[key];
            if(t.shots !== undefined){                    // counted effect: shows "x5", gone when used up
                if(t.shots <= 0){
                    t.icon.destroy(); t.label.destroy();
                    delete this.timed[key];
                    continue;
                }
                var cx = 24 + i * 56, cy = config.height - 30;
                t.icon.setPosition(cx, cy).setAlpha(1);
                t.label.setPosition(cx + 18, cy).setText('X' + t.shots);
                this.bars.fillStyle(0x000000, 1).fillRect(cx - 14, cy + 16, 28, 6);
                this.bars.fillStyle(0x7fe0ff, 1).fillRect(cx - 13, cy + 17, 26 * (t.shots / t.max), 4);
                i += 1.5;
                continue;
            }
            var left = t.end - this.clock;
            if(left <= 0){
                t.icon.destroy();
                delete this.timed[key];
                continue;
            }
            var x = 24 + i * 56, y = config.height - 30;
            t.icon.setPosition(x, y);
            // blink during the last 2 seconds
            t.icon.setAlpha(left < 2000 && Math.floor(left / 150) % 2 ? 0.3 : 1);
            this.bars.fillStyle(0x000000, 1).fillRect(x - 14, y + 16, 28, 6);
            this.bars.fillStyle(0xf1c40f, 1).fillRect(x - 13, y + 17, 26 * (left / t.duration), 4);
            i++;
        }
    }

    // pellets that drift into a power-up are nudged away from it
    keepOffPowerups(coin, delta){
        this.group.getChildren().forEach(o => {
            if(o.puKey === 'coin') return;
            var dx = coin.x - o.x, dy = coin.y - o.y, d = Math.hypot(dx, dy);
            if(d < 56){
                var push = (56 - d) / 56 * 260 * delta / 1000;
                if(d < 1){ dx = 0; dy = 1; d = 1; }
                coin.x += dx / d * push; coin.y += dy / d * push;
            }
        });
    }

    // a line of help: a neon frame that slides up from the bottom (same time on screen as the old text: about 2.9 s)
    hint(text){
        Neon.frame(this.scene, [{text: text, scale: 1.4, tint: 0x7fe0ff, maxWidth: config.width * 0.85}], 0x7fe0ff, null, 2100);
    }

    popup(text, x, y){
        var t = this.scene.add.bitmapText(x, y, 'pixelFont', text, 16).setOrigin(0.5).setDepth(15);
        this.scene.tweens.add({targets: t, y: y - 40, alpha: 0, duration: 1100, onComplete: () => t.destroy()});
    }
}
