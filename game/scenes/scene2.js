class GameScene extends Phaser.Scene{
    constructor(){
        super("gamescene")
    }

    init(data){
        this.startIndex = data && data.startIndex !== undefined ? data.startIndex : null;
        this.explorer = !!(data && data.mode === 'explorer');       // the endless Explorer mode
        this.perks = {};                                            // run perks picked so far (key -> level)
        this.runKills = 0;                                          // enemies destroyed in this run
        this.replayOnly = !!(data && data.replay);                  // replaying one cleared level from the map: back to the map afterwards
    }

    create(){
        this.background = this.add.tileSprite(0,0, config.width, config.height, 'background').setDepth(-10);
        this.background.setOrigin(0,0).setTileScale(2).setAlpha(0.25);     // dimmed: the white stars were mistaken for enemy bullets
        this.bgScale = 2;

        this.middleground = this.add.tileSprite(0,0,config.width, config.height,"star-background").setDepth(-9);
        this.middleground.setOrigin(0,0).setAlpha(0.55);

        // a closer, bigger, faster star layer for depth
        this.foreground = this.add.tileSprite(0,0,config.width, config.height,"star-background");
        this.foreground.setOrigin(0,0).setScale(1.7).setAlpha(0.3);

        // Explorer ignores the shop upgrades (nothing to max out): only the pilot's own traits count
        this.stats = computeStats(SAVE.data.pilot, this.explorer ? {damage: 0, fire: 0, speed: 0, lives: 0, shield: 0, duration: 0} : SAVE.data.upgrades);

        this.ship = this.physics.add.sprite(100, config.height/2, this.stats.shipTexture);
        this.ship.play(this.stats.shipTexture + "_anim");
        this.ship.setScale(settings.shipScale);
        this.ship.setDepth(2);
        this.ship.setCollideWorldBounds(true);
        // the sprite is 200x57 but the visible hull is smaller: shrink the hit box (scaled with the ship)
        this.ship.body.setSize(120, 30);
        this.ship.body.setOffset(60, 14);

        this.enemies = this.physics.add.group({runChildUpdate: true});
        this.enemyBullets = this.physics.add.group();
        this.projectiles = this.add.group();
        this.boss = null;
        this.laser = null;
        this.suppressBlast = false;
        this.cave = null;
        this.backdrop = null;
        this.countBonus = 0;
        this.bulletMult = 1;
        this.shotDelayMult = 1;
        this.livesLostThisLevel = 0;
        this.wallGraceUntil = 0;
        this.chargeStart = null;
        this.prevHeld = false;
        this.inHyperdrive = false;
        this.hyper = null;
        this.speedMult = 1;
        this.hpBonus = 0;
        this.bossHpMult = 1; this.coinMult = 1;          // set by the difficulty (story mode)

        this.lives = this.stats.startLives;
        this.score = 0;
        this.s67 = null; this.show67 = false; this.neonActive = false; this.neonQueue = [];      // for the 67! flash (game/systems/neon.js)
        this.invulnerable = false;
        this.attackHoldUntil = 0;       // enemies stop shooting until this time (while you are dead / flying back in)
        this.gameEnded = false;

        this.beamSound = this.sound.add("beam-sound");
        this.canonSound = this.sound.add("canon-sound");
        this.coinSound = this.sound.add("coin-sound");
        this.beepSound = this.sound.add("beep-sound");
        this.hyperSound = this.sound.add("hyperdrive-sound");
        this.chargeSound = this.sound.add("charge-sound");
        this.chargeReadySound = this.sound.add("charge-ready-sound");
        this.bigShotSound = this.sound.add("big-shot-sound");
        this.hurtSound = this.sound.add("hurt-sound");
        this.upgradeSound = this.sound.add("upgrade-sound");
        this.mainSound = null;
        if(this.explorer) this.playStageMusic(0);          // story mode: the level manager picks the song of the stage
        this.events.once('shutdown', () => { if(this.mainSound) this.mainSound.stop(); });

        this.setupKeyboard();
        this.setupHud();
        this.powerups = new PowerUpManager(this);
        this.powerups.shield = this.stats.startShield;
        this.events.on('shopclosed', () => this.updateHud());
        this.nextTap = 0;
        this.nextAuto = 0;

        // ?level=3 in the URL starts at that level (handy for testing)  [1 to 12]
        var wanted = parseInt(new URLSearchParams(window.location.search).get('level'), 10);
        var startIndex = this.startIndex !== null ? this.startIndex : Phaser.Math.Clamp((wanted || 1) - 1, 0, LEVELS.length - 1);
        this.levels = this.explorer ? new ExplorerManager(this) : new LevelManager(this, startIndex);
        if(IS_TOUCH && !this.explorer && this.levels.index === 0 && !this.replayOnly) this.showTouchGuide();          // level 1-1 on a phone: show how to play

        //when player bullets hit the enemy
        this.physics.add.overlap(this.projectiles, this.enemies, this.hitEnemy,
            (beam, enemy) => enemy.x - enemy.displayWidth / 2 < config.width, this);
        this.physics.add.overlap(this.ship, this.enemies, this.hurtPlayer, null, this);
        this.physics.add.overlap(this.ship, this.enemyBullets, this.hitByBullet, null, this);
    }

    spawnEnemy(typeKey, x, y){
        return new Enemy(this, x, y, typeKey);
    }

    spawnBoss(typeKey){
        this.boss = this.spawnEnemy(typeKey || 'boss', config.width + 160, config.height/2);
        this.bossBar = this.add.graphics().setDepth(11);
    }

    // one bullet aimed at the ship
    fireEnemyBullet(x, y, speed){
        speed *= this.bulletMult;
        var angle = this.ship.active
            ? Phaser.Math.Angle.Between(x, y, this.ship.x, this.ship.y)
            : Math.PI;
        this.launchBullet(x, y, angle, speed);
    }

    // a fan of bullets centered on the ship direction
    fireSpread(x, y, count, speed){
        speed *= this.bulletMult;
        var center = this.ship.active
            ? Phaser.Math.Angle.Between(x, y, this.ship.x, this.ship.y)
            : Math.PI;
        var step = Phaser.Math.DegToRad(16);
        for(var i = 0; i < count; i++)
            this.launchBullet(x, y, center + (i - (count - 1) / 2) * step, speed);
    }

    launchBullet(x, y, angle, speed, scale){
        if(this.time.now < this.attackHoldUntil) return null;       // no shooting while you are respawning
        // a boss's bullets are red and glow (and pulse a little); the others keep the normal look
        var bs = this.boss && this.boss.active ? this.boss : null;
        var fromBoss = !!bs && Math.abs(x - bs.x) < bs.displayWidth * 0.7 + 60;
        var b = this.enemyBullets.create(x, y, fromBoss ? 'enemy_bullet_boss' : 'enemy_bullet');
        if(fromBoss){ b.body.setCircle(5, 7, 7); b.isBoss = true; b.baseScale = scale || 1; }
        else{ b.play('enemy_bullet_anim'); b.body.setCircle(5, 3, 3); }
        if(scale) b.setScale(scale);
        b.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
        b.setDepth(2);
        return b;
    }

    setupKeyboard(){
        this.cursorKeys = this.input.keyboard.createCursorKeys();
        this.wasd = this.input.keyboard.addKeys('W,A,S,D');
        this.input.keyboard.on('keydown-ESC', () => this.pauseGame());
        this.input.keyboard.on('keydown-P', () => this.pauseGame());
        this.input.keyboard.on('keydown-M', () => this.openMapView());
        this.input.keyboard.on('keydown-F', () => this.scale.toggleFullscreen());
        this.setupTouch();
        this.spacebar = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    }

    // each story stage has its own song (stage 1 is the main track); a new level in the same stage keeps playing
    playStageMusic(stageIndex){
        var key = stageIndex > 0 ? 'stage' + (stageIndex + 1) + '_song' : 'main_song';
        if(!this.cache.audio.exists(key)) key = 'main_song';
        if(this.mainSound && this.mainSound.key === key && this.mainSound.isPlaying) return;
        if(this.mainSound) this.mainSound.stop();
        this.mainSound = this.sound.add(key);
        this.mainSound.play({loop: true, volume: SAVE.data.musicVolume});
    }

    // M: pause and look at the journey map (story mode); from there you can go back to an earlier level
    openMapView(){
        if(this.gameEnded || this.explorer || !this.levels || this.scene.isPaused() || this.hyper) return;
        this.scene.pause();
        this.scene.launch('mapscene', {mode: 'start', view: true, parent: 'gamescene', current: this.levels.index});
        this.scene.bringToTop('mapscene');
    }

    pauseGame(){
        if(this.gameEnded || this.scene.isPaused()) return;
        this.scene.pause();
        this.scene.launch('optionsscene', {parent: 'gamescene', mode: 'pause'});
    }

    // On-screen controls for phones/tablets (add ?touch=1 to the URL to try them on a computer).
    // Drag anywhere on the left half to steer; hold the FIRE strip along the right edge.
    setupTouch(){
        this.touch = {enabled: false, dx: 0, dy: 0, fire: false, stickId: null, fireId: null, origin: null};
        if(!IS_TOUCH) return;
        var t = this.touch;
        t.enabled = true;

        t.gfx = this.add.graphics().setDepth(30).setAlpha(0.5);
        // the whole right-hand strip (under the pause button) is the fire trigger
        t.zoneW = 140; t.zoneX = config.width - t.zoneW; t.zoneY = 98; t.zoneH = config.height - t.zoneY - 8;
        t.fireX = t.zoneX + t.zoneW / 2; t.fireY = t.zoneY + t.zoneH / 2;
        t.fireLabel = this.add.bitmapText(t.fireX, t.fireY, "pixelFont", "FIRE", 16).setOrigin(0.5).setScale(2).setDepth(31).setAlpha(0.7);
        // pause button: a clear box with the pause symbol (two bars) and a label, below the top bar
        var b = t.pauseBtn = {x: config.width - 134, y: 34, w: 122, h: 46};
        var pg = this.add.graphics().setDepth(31).setAlpha(0.85);
        pg.fillStyle(0x000000, 0.6).fillRoundedRect(b.x, b.y, b.w, b.h, 10);
        pg.lineStyle(3, 0xffffff, 1).strokeRoundedRect(b.x, b.y, b.w, b.h, 10);
        pg.fillStyle(0xffffff, 1).fillRect(b.x + 14, b.y + 11, 7, 24).fillRect(b.x + 26, b.y + 11, 7, 24);
        this.add.bitmapText(b.x + 44, b.y + b.h / 2, "pixelFont", "PAUSE", 16).setOrigin(0, 0.5).setScale(1.6).setDepth(32);
        // like the steering ring: show the fire strip only as a hint at the start, then get out of the way
        t.showHint = true;
        t.hideHint = () => {
            if(!t.showHint) return;
            t.showHint = false;
            this.tweens.add({targets: t.fireLabel, alpha: 0, duration: 500});
            this.drawTouch();
        };
        this.time.delayedCall(6000, t.hideHint);
        this.drawTouch();

        this.input.on('pointerdown', (p) => {
            if(this.debugHit && this.debugHit(p)) return;
            var b = t.pauseBtn;   // generous tap area around the button
            if(p.x >= b.x - 14 && p.y >= b.y - 8 && p.y <= b.y + b.h + 14) return this.pauseGame();
            if(p.x >= t.zoneX - 6){ t.fire = true; t.fireId = p.id; t.hideHint(); }
            else if(p.x < config.width * 0.5 && t.stickId === null){ t.stickId = p.id; t.origin = {x: p.x, y: p.y}; }
            this.drawTouch(p);
        });
        this.input.on('pointermove', (p) => {
            if(p.id !== t.stickId) return;
            // floating stick: if the finger runs past the ring, the ring follows it, so reversing is instant
            var R = TOUCH.radius, ox = t.origin.x, oy = t.origin.y;
            var dist = Phaser.Math.Distance.Between(ox, oy, p.x, p.y);
            if(dist > R){
                var k = (dist - R) / dist;
                t.origin.x += (p.x - ox) * k; t.origin.y += (p.y - oy) * k;
            }
            var rx = (p.x - t.origin.x) / R, ry = (p.y - t.origin.y) / R;
            var m = Math.hypot(rx, ry);
            // small dead zone, then a straight response up to full speed
            var mag = m < TOUCH.deadzone ? 0 : Math.min(1, (m - TOUCH.deadzone) / (1 - TOUCH.deadzone));
            t.dx = m ? rx / m * mag : 0;
            t.dy = m ? ry / m * mag : 0;
            this.drawTouch(p);
        });
        var release = (p) => {
            if(p.id === t.stickId){ t.stickId = null; t.dx = 0; t.dy = 0; }
            if(p.id === t.fireId){ t.fireId = null; t.fire = false; }
            this.drawTouch();
        };
        this.input.on('pointerup', release);
        this.input.on('pointerupoutside', release);
    }

    // Level 1-1 on a touch screen: a ghost joystick shows how to steer (a thumb slides around the ring, arrows light up for each direction)
    // and an arrow points at the fire strip. The ghost stick shows every time for a few seconds; the arrows and words only the very first time.
    showTouchGuide(){
        var t = this.touch, first = !SAVE.data.touchTutorial, R = TOUCH.radius * 1.15, cx = 150, cy = config.height * 0.62;
        var g = this.add.graphics().setDepth(29), objs = [g];
        var steer = this.add.bitmapText(cx, cy + R + 62, "pixelFont", "DRAG TO STEER", 16).setOrigin(0.5).setScale(1.6).setDepth(30).setTint(0x7fe0ff);
        var fireTxt = this.add.bitmapText(t.zoneX - 18, t.fireY + 60, "pixelFont", "HOLD TO FIRE", 16).setOrigin(1, 0.5).setScale(1.6).setDepth(30).setTint(0xf1c40f);
        if(first){ objs.push(steer, fireTxt); } else { steer.destroy(); fireTxt.destroy(); }
        var dirs = [[1, 0], [0, -1], [-1, 0], [0, 1]], tri = (x, y, dx, dy, s) => g.fillTriangle(x + dx * s, y + dy * s, x - dy * s * 0.8 - dx * s * 0.2, y + dx * s * 0.8 - dy * s * 0.2, x + dy * s * 0.8 - dx * s * 0.2, y - dx * s * 0.8 - dy * s * 0.2);
        var live = true, born = this.time.now, life = first ? 9000 : 4500;
        var fireArrowDone = false;
        var draw = (v) => {
            g.clear();
            if(!live) return;
            var ph = Math.floor(v * 4) % 4, f = v * 4 - Math.floor(v * 4), k = Math.sin(Math.min(1, f * 1.15) * Math.PI);      // out and back
            g.lineStyle(4, 0xffffff, 0.55).strokeCircle(cx, cy, TOUCH.radius);
            g.lineStyle(2, 0xffffff, 0.25).strokeCircle(cx, cy, R + 4);
            var tx = cx + dirs[ph][0] * TOUCH.radius * 0.85 * k, ty = cy + dirs[ph][1] * TOUCH.radius * 0.85 * k;
            g.fillStyle(0xffffff, 0.75).fillCircle(tx, ty, 22);
            if(first){
                for(var i = 0; i < 4; i++){
                    var on = i === ph, d = dirs[i], dist = R + 30 + (on ? 6 * k : 0);
                    g.fillStyle(on ? 0xf1c40f : 0xffffff, on ? 0.95 : 0.35);
                    tri(cx + d[0] * dist, cy + d[1] * dist, d[0], d[1], 16);
                }
                // an arrow bouncing toward the fire strip
                var bx = t.zoneX - 34 - 8 * Math.abs(Math.sin(this.time.now / 260)), by = t.fireY;
                g.fillStyle(0xf1c40f, 0.95); tri(bx, by, 1, 0, 20);
                g.fillRect(bx - 34, by - 5, 26, 10);
            }
        };
        var ctr = this.tweens.addCounter({from: 0, to: 1, duration: 4800, repeat: -1, onUpdate: tw => draw(tw.getValue())});
        var stop = () => {
            if(!live) return;
            live = false; ctr.stop(); g.clear();
            this.tweens.add({targets: objs.slice(1), alpha: 0, duration: 400, onComplete: () => objs.forEach(o => o.destroy())});
        };
        // it ends when you start steering (after a moment, so it can be read), or after a few seconds
        this.time.addEvent({delay: 120, loop: true, callback: ev => { if(live && ((t.stickId !== null && this.time.now - born > 1500) || this.time.now - born > life)){ stop(); ev.remove(false); SAVE.data.touchTutorial = true; SAVE.write(); } }});
        if(first){ SAVE.data.touchTutorial = true; SAVE.write(); }      // (it only teaches the first time)
    }

    drawTouch(p){
        var t = this.touch, g = t.gfx;
        g.clear();
        if(t.showHint){
            g.fillStyle(0xffffff, 0.1).fillRoundedRect(t.zoneX, t.zoneY, t.zoneW, t.zoneH, 12);
            g.lineStyle(4, 0xffffff, 1).strokeRoundedRect(t.zoneX, t.zoneY, t.zoneW, t.zoneH, 12);
        }
        // while you hold it: just a soft yellow glow at the edge, nothing over the action
        if(t.fire) g.fillStyle(0xf1c40f, 0.16).fillRoundedRect(t.zoneX, t.zoneY, t.zoneW, t.zoneH, 12);
        if(t.stickId !== null && t.origin){
            g.lineStyle(4, 0xffffff, 1).strokeCircle(t.origin.x, t.origin.y, TOUCH.radius);
            g.fillStyle(0xffffff, 0.8).fillCircle(t.origin.x + t.dx * TOUCH.radius, t.origin.y + t.dy * TOUCH.radius, 22);
        }
    }

    setupHud(){
        var bar = this.add.graphics();
        bar.fillStyle(0x000000,1);
        bar.fillRect(0, 0, config.width, 24);
        bar.setDepth(10);

        this.scoreLabel = this.add.bitmapText(10,5,"pixelFont", "SCORE " + zeroPad(0, 8), 16).setScale(1.5).setDepth(11);
        this.coinIcon = this.add.sprite(232, 12, 'coin').setDepth(11);
        this.coinIcon.play('coin_anim');
        this.coinLabel = this.add.bitmapText(250, 5, "pixelFont", "", 16).setScale(1.5).setDepth(11);
        this.levelLabel = this.add.bitmapText(config.width/2 + 50, 5, "pixelFont", "", 16)
            .setScale(1.5).setOrigin(0.5, 0).setDepth(11);
        this.livesLabel = this.add.bitmapText(config.width - 10, 5, "pixelFont", "", 16)
            .setScale(1.5).setOrigin(1, 0).setDepth(11);
        this.heartIcon = this.add.image(0, 12, 'heart_icon').setDepth(11);
        this.shieldIcon = this.add.image(0, 12, 'shield_icon').setDepth(11);
        this.shieldLabel = this.add.bitmapText(0, 5, "pixelFont", "", 16).setScale(1.5).setOrigin(1, 0).setDepth(11);
        this.shownShield = -1;
        if(this.explorer){
            this.bestLabel = this.add.bitmapText(config.width/2 + 50, 28, "pixelFont", "BEST " + SAVE.data.explorer.best.toFixed(1) + " LY", 16)
                .setOrigin(0.5, 0).setScale(1).setAlpha(0.75).setDepth(11);
        }

        // reminder for new players (the touch layout already has a pause button)
        if(!(this.touch && this.touch.enabled)){
            this.pauseHint = this.add.bitmapText(config.width - 10, config.height - 8, "pixelFont", "ESC OR P = PAUSE   M = MAP", 16)
                .setOrigin(1, 1).setScale(1.2).setAlpha(0.6).setDepth(11);
        }
        this.progGfx = null;          // scenes are reused: forget the strip from a previous visit
        if(!this.explorer) this.setupProgress();
        if(DEBUG) this.setupDebug();
        this.updateHud();
    }

    // ---------- level progress: a little map strip under the HUD (story mode) ----------
    setupProgress(){
        this.progW = 240; this.progX = Math.round(config.width / 2 - this.progW / 2) + 50; this.progY = 36;
        this.progGfx = this.add.graphics().setDepth(11);
        this.progShown = -1;
    }

    // how far along the level is, 0..1 (waves and cave run on a timeline; the boss is the end of the line)
    levelProgress(){
        var L = this.levels;
        if(!L || !L.def || !L.def.waves) return 0;
        if(L.state === 'clear') return 1;
        if(L.bossSpawned) return 1;
        var waves = L.def.waves, end = waves.length ? waves[waves.length - 1].at : 0;
        if(L.def.cave) end = Math.max(end, L.def.cave.duration);
        end += 6;
        return Math.min(0.97, L.time / end);
    }

    updateProgress(){
        if(this.explorer || !this.progGfx) return;
        var p = this.levelProgress(), px = Math.round(p * this.progW), boss = !!(this.levels.def && this.levels.def.boss);
        var key = px + (this.levels.bossSpawned ? 1000 : 0);
        if(key === this.progShown) return;
        this.progShown = key;
        var g = this.progGfx, x = this.progX, y = this.progY, w = this.progW;
        g.clear();
        g.fillStyle(0x000000, 0.55).fillRect(x - 4, y - 5, w + 8, 12);
        g.fillStyle(0x3a4468, 1).fillRect(x, y - 1, w, 4);                       // the track
        g.fillStyle(0xf1c40f, 1).fillRect(x, y - 1, px, 4);                      // what you have flown
        // end of the line: a red boss marker (or a white finish flag when there is no boss)
        var bossNow = this.levels.bossSpawned;
        g.fillStyle(boss ? (bossNow && (this.time.now % 500 < 250) ? 0xffffff : 0xe74c3c) : 0xffffff, 1).fillRect(x + w - 2, y - 4, 6, 10);
        // the ship marker
        g.fillStyle(0x58d68d, 1).fillTriangle(x + px - 5, y - 5, x + px - 5, y + 5, x + px + 5, y);
    }

    // ---------- debug mode (open the game with ?debug=1) ----------
    setupDebug(){
        var self = this, y = 30, x = 8;
        this.godMode = false;
        this.debugRects = [];
        this.fpsText = this.add.bitmapText(config.width / 2, 46, "pixelFont", "", 16).setOrigin(0.5, 0).setScale(0.9).setDepth(40).setTint(0x00ff88);
        var puKeys = Object.keys(POWERUPS), puIndex = 0;
        var jump = d => {
            var L = this.levels;
            if(this.explorer || !L.startLevel) return;
            this.clearHazards(null);
            L.startLevel(Phaser.Math.Clamp(L.index + d, 0, LEVELS.length - 1));
        };
        var buttons = [
            ['GOD', function(b){ self.godMode = !self.godMode; b.setText(self.godMode ? 'GOD ON' : 'GOD'); b.setTint(self.godMode ? 0x00ff88 : 0xffffff); }],
            ['PWR', function(b){ var k = puKeys[puIndex++ % puKeys.length]; self.powerups.apply(k); self.powerups.popup(POWERUPS[k].name, self.ship.x, self.ship.y - 40); b.setText('PWR ' + k.toUpperCase()); }],
            ['LVL-', function(){ jump(-1); }],
            ['LVL+', function(){ jump(1); }],
            ['KILL', function(){ self.clearHazards(self.boss); }],
            ['ENERGY', function(){ SAVE.data.coins += 500; SAVE.write(); self.updateHud(); }],
            ['BOX', function(){
                var w = self.physics.world;
                if(!w.debugGraphic) w.createDebugGraphic();
                w.drawDebug = !w.drawDebug; w.debugGraphic.visible = w.drawDebug;
                if(!w.drawDebug) w.debugGraphic.clear();
            }]
        ];
        buttons.forEach(def => {
            var t = this.add.bitmapText(x + 6, y + 6, "pixelFont", def[0], 16).setScale(1.1).setDepth(41);
            var w = Math.max(64, t.displayWidth + 12);
            var bg = this.add.rectangle(x, y, w, 30, 0x000000, 0.7).setOrigin(0, 0).setDepth(40).setStrokeStyle(2, 0x00ff88);
            this.debugRects.push({x: x, y: y, w: w, h: 30, run: () => def[1](t)});
            x += w + 6;
            if(x > config.width * 0.55){ x = 8; y += 36; }
        });
        this.debugHit = p => {
            for(var i = 0; i < this.debugRects.length; i++){
                var r = this.debugRects[i];
                if(p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h){ r.run(); return true; }
            }
            return false;
        };
        if(!(this.touch && this.touch.enabled)) this.input.on('pointerdown', p => this.debugHit(p));
        this.add.bitmapText(config.width - 8, config.height - 26, "pixelFont", "DEBUG MODE", 16).setOrigin(1, 0).setScale(0.8).setDepth(40).setTint(0x00ff88).setAlpha(0.8);
    }

    updateDebug(time){
        if(!this.fpsText || time < (this.nextFps || 0)) return;
        this.nextFps = time + 400;
        this.fpsText.text = Math.round(this.game.loop.actualFps) + " FPS  E" + this.enemies.countActive() + " B" + this.enemyBullets.countActive() +
            " P" + this.projectiles.countActive() + " PU" + this.powerups.group.countActive() + "  LV " + (this.levels.index + 1);
    }

    updateHud(){
        this.scoreLabel.text = "SCORE " + zeroPad(this.score, 8);
        this.livesLabel.text = "LIVES " + this.lives;
        // keep the heart just left of the text, whatever its width
        this.heartIcon.x = this.livesLabel.x - this.livesLabel.displayWidth - 16;
        this.updateShieldHud();
        this.coinLabel.text = "ENERGY " + SAVE.data.coins;
        if(this.levels && this.explorer) this.levelLabel.text = (this.distance || 0).toFixed(1) + " LY";
        else if(this.levels) this.levelLabel.text = "STAGE " + (this.levels.def.stageIndex + 1) + "-" + (this.levels.def.levelInStage + 1);
        Neon.sixtySeven(this);
    }

    // shield count sits just left of the heart: dim at 0, bright when you have some
    updateShieldHud(){
        var n = this.powerups ? this.powerups.shield : 0;
        this.shownShield = n;
        this.shieldLabel.text = "SHIELD " + n;
        this.shieldLabel.x = this.heartIcon.x - 16;
        this.shieldIcon.x = this.shieldLabel.x - this.shieldLabel.displayWidth - 14;
        var a = n > 0 ? 1 : 0.4;
        this.shieldLabel.setAlpha(a); this.shieldIcon.setAlpha(a);
    }

    hitEnemy(projectile, enemy){
        if(projectile && projectile.pierce){          // a charged shot flies through, hurting each enemy once
            if(projectile.hits.has(enemy)) return;
            projectile.hits.add(enemy);
        }
        else if(projectile) projectile.destroy();
        if(projectile && projectile.pierce) enemy.chargedKill = true;
        // multi-beam shots (triple, double, bounce) are for crowds: a boss takes them at reduced strength
        var spread = projectile && projectile.multi && enemy === this.boss ? POWERUP_SETTINGS.spreadBossDamage : 1;
        if(enemy.takeDamage(this.stats.beamDamage * ((projectile && projectile.damageMult) || 1) * spread))
            this.killEnemy(enemy, true);
        else
            playSfx(this.hurtSound, 0.45, 0.12);
    }

    addScore(points){
        this.score += points * (this.powerups.isActive('double') ? 2 : 1);
        this.updateHud();
    }

    killEnemy(enemy, giveScore, noSplit){
        var isBoss = enemy === this.boss;
        if(enemy.def.mine && !this.suppressBlast) this.mineBlast(enemy);
        new Explosion(this, enemy.x, enemy.y, isBoss ? 3 : 1);
        playSfx(this.hurtSound, 0.6, 0.12);
        this.cameras.main.shake(isBoss ? 700 : 90, isBoss ? 0.02 : (enemy.def.hp >= 3 ? 0.004 : 0.0015));

        if(giveScore){
            if(enemy.typeKey !== 'wormseg'){ SAVE.data.kills++; this.runKills++; }
            if(this.explorer && enemy.typeKey !== 'wormseg' && !isBoss) this.levels.track('kill', {type: enemy.typeKey, charged: !!enemy.chargedKill});
            this.addScore(enemy.def.score);
            if(!isBoss && !enemy.def.noLoot){
                this.powerups.maybeDrop(enemy);
                this.powerups.dropCoins(enemy);
            }
        }

        if(enemy.typeKey === 'worm' && enemy.state){
            enemy.state.segs.forEach((seg, i) => {
                seg.doomed = true;
                this.time.delayedCall(70 * (i + 1), () => { if(seg.active) this.killEnemy(seg, giveScore, true); });
            });
        }

        if(enemy.def.pieces){
            // 3 pieces: straight left, diagonal up-left, diagonal down-left, until they are off the screen
            var dirs = [[-1, 0], [-1, -1], [-1, 1]], far = config.width + 400;
            dirs.forEach((dv, i) => {
                var piece = this.add.image(enemy.x, enemy.y, 'orange_piece_' + i).setScale(enemy.scaleX * 4).setDepth(3);
                var dist = enemy.x + 400;
                this.tweens.add({targets: piece, x: enemy.x + dv[0] * dist, y: enemy.y + dv[1] * dist,
                    angle: (i === 0 ? -1 : (i === 1 ? -1 : 1)) * Phaser.Math.Between(180, 360),
                    duration: 1700, ease: 'Sine.easeIn', onComplete: () => piece.destroy()});
            });
        }

        if(enemy.def.splitInto && !noSplit){
            var count = enemy.def.splitInto[1];
            for(var i = 0; i < count; i++){
                var mini = this.spawnEnemy(enemy.def.splitInto[0], enemy.x, enemy.y + (i % 2 ? 14 : -14));
                if(enemy.def.scatter){      // rock pieces: keep drifting left, fly apart up and down
                    mini.setVelocity(enemy.body.velocity.x * Phaser.Math.FloatBetween(0.8, 1.2), (i % 2 ? 1 : -1) * Phaser.Math.Between(50, 110));
                }
                else{
                    mini.setVelocityY((i % 2 ? 1 : -1) * 140);
                    mini.state = {dir: i % 2 ? 1 : -1, t: 0};
                }
            }
        }

        if(isBoss){
            // the boss always drops a heart and a shield
            for(var c = 0; c < 6 + 2 * this.levels.def.stageIndex; c++) this.powerups.spawnCoin(enemy.x + Phaser.Math.Between(-50, 50), enemy.y + Phaser.Math.Between(-70, 70));
            this.powerups.spawn('heart', enemy.x, enemy.y - 30);
            this.powerups.spawn('shield', enemy.x, enemy.y + 30);
            if(enemy.tailSegs) enemy.tailSegs.forEach((seg, i) => {         // the tail blows up bit by bit
                var sx = seg.x, sy = seg.y;
                this.time.delayedCall(60 + i * 70, () => new Explosion(this, sx, sy, 0.9));
            });
            if(enemy.def.gen) enemy.def.art.tips.concat(enemy.def.art.eyes).forEach((pt, i) => {       // arms and eyes blow up one by one
                var wx = enemy.x + pt.x - enemy.def.art.ox, wy = enemy.y + pt.y - enemy.def.art.oy;
                this.time.delayedCall(80 + i * 90, () => new Explosion(this, wx, wy, 0.9));
            });
            this.boss = null;
            this.bossBar.destroy();
            this.clearHazards(enemy);
            // chain of explosions
            for(var j = 1; j <= 5; j++){
                this.time.delayedCall(j * 150, () => {
                    new Explosion(this, enemy.x + Phaser.Math.Between(-60, 60), enemy.y + Phaser.Math.Between(-60, 60), 2);
                });
            }
        }
        enemy.destroy();
    }

    // after a boss dies nothing that can hurt the ship stays on the screen
    clearHazards(except){
        this.suppressBlast = true;                            // mines just vanish, no blast
        this.enemyBullets.clear(true, true);
        this.attackHoldUntil = this.time.now + 6000;          // no more bullets from anything still scheduled to shoot
        this.enemies.getChildren().slice().forEach(e => {
            if(e !== except && e.active) this.killEnemy(e, false, true);
        });
        this.suppressBlast = false;
    }

    // space mine blast: a visible ring, the ship inside it is hurt, nearby enemies are shoved away (but not hurt)
    mineBlast(mine){
        var R = MINE.radius, x = mine.x, y = mine.y;
        var ring = this.add.graphics().setDepth(6);
        var st = {r: 14, a: 0.9};
        this.tweens.add({targets: st, r: R, a: 0, duration: 420, ease: 'Cubic.easeOut',
            onUpdate: () => {
                ring.clear();
                ring.fillStyle(0xffb347, st.a * 0.35).fillCircle(x, y, st.r);
                ring.lineStyle(5, 0xfff2b0, st.a).strokeCircle(x, y, st.r);
                ring.lineStyle(2, 0xff5533, st.a).strokeCircle(x, y, st.r * 0.82);
            },
            onComplete: () => ring.destroy()});
        new Explosion(this, x, y, 1.8);
        playSfx(this.hurtSound, 0.8, 0.1, 0.7);
        this.cameras.main.shake(260, 0.008);

        this.enemies.getChildren().slice().forEach(e => {
            if(e === mine || !e.active || e === this.boss) return;
            var mv = e.def.move;
            if(mv === 'boss' || mv === 'bossShip') return;                                         // too big to be hurt or shoved
            var d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
            if(d > R) return;
            // the blast hurts too (stronger in the middle); other mines get lit, so mines can chain
            if(e.takeDamage(MINE.damage * (1.4 - 0.7 * d / R))){ this.killEnemy(e, true); return; }
            if(mv === 'follow' || mv === 'worm') return;                                           // chained to something: hurt, but not moved
            var ang = d < 1 ? Math.random() * Math.PI * 2 : Math.atan2(e.y - y, e.x - x);
            var dist = MINE.push * (1 - d / R) + 50;
            var tx = e.x + Math.cos(ang) * dist, ty = Phaser.Math.Clamp(e.y + Math.sin(ang) * dist, 45, config.height - 20);
            this.tweens.add({targets: e, x: tx, y: ty, duration: 320, ease: 'Cubic.easeOut'});
        });

        if(this.ship.active && Phaser.Math.Distance.Between(x, y, this.ship.x, this.ship.y) < R * 0.9)
            this.damagePlayer();
    }

    hurtPlayer(player, enemy){
        // most enemies die when they ram the ship; the boss does not
        if(enemy.def.contactDies !== false)
            this.killEnemy(enemy, false, true);     // true: rammed things don't split into more enemies
        this.damagePlayer();
    }

    hitByBullet(player, bullet){
        bullet.destroy();
        this.damagePlayer();
    }

    damagePlayer(){
        if(this.invulnerable || this.gameEnded || !this.ship.active || this.godMode)
            return;
        if(this.levels && this.levels.state === 'clear') return;     // the level is won: nothing can hurt you any more
        if(this.explorer) this.levels.track('hit');
        if(this.powerups.absorbHit())
            return;

        var lastLife = this.lives <= 1;
        if(lastLife) this.breakUpShip();                      // the last life: the rocket falls apart
        else{
            new Explosion(this, this.ship.x, this.ship.y);
            playSfx(this.hurtSound, 0.8);
            this.cameras.main.shake(300, 0.012);
        }
        this.stopLaser();
        this.ship.disableBody(true,true);
        this.enemyBullets.clear(true, true);                 // nothing already in the air can hit you on the way back
        this.attackHoldUntil = this.time.now + 4000;         // (shortened when the ship is back, see resetPlayer)

        this.lives--;
        this.livesLostThisLevel++;
        this.updateHud();

        if(this.lives <= 0){
            this.gameOver();
            return;
        }

        this.time.delayedCall(1000, this.resetPlayer, [], this);
    }

    drawBossBar(){
        if(!this.boss) return;
        var w = 300, x = config.width/2 - w/2, y = 32;
        var frac = Phaser.Math.Clamp(this.boss.hp / this.boss.maxHp, 0, 1);
        this.bossBar.clear();
        this.bossBar.fillStyle(0x000000, 1).fillRect(x - 3, y - 3, w + 6, 16);
        this.bossBar.fillStyle(0xe74c3c, 1).fillRect(x, y, w * frac, 10);
    }

    // ---------- hyperdrive: light streaks, the ship shrinks into the distance, white flash, then the map ----------
    startHyperdrive(done){
        var W = config.width, H = config.height, D = 2000;
        this.inHyperdrive = true;
        this.invulnerable = true;
        this.cancelCharge();
        this.stopLaser();
        this.ship.body.setAcceleration(0, 0);
        this.ship.body.setVelocity(0, 0);
        this.powerups.group.clear(true, true);          // leftover pickups are left behind
        playSfx(this.hyperSound, 0.8);

        var dim = this.add.rectangle(0, 0, W, H, 0x000018, 0).setOrigin(0, 0).setDepth(8);
        this.tweens.add({targets: dim, alpha: 0.6, duration: 900});
        var gfx = this.add.graphics().setDepth(9);
        var streaks = [];
        for(var i = 0; i < 90; i++)
            streaks.push({x: Math.random() * (W + 200), y: 30 + Math.random() * (H - 30), sp: 0.4 + Math.random() * 1.2,
                          col: Phaser.Math.RND.pick([0xffffff, 0xffffff, 0x9be7ff, 0xc9a7ff])});
        var label = this.add.bitmapText(W / 2, H * 0.16, "pixelFont", "HYPERDRIVE!", 16).setOrigin(0.5).setScale(3).setDepth(20).setTint(0x9be7ff);
        this.tweens.add({targets: label, alpha: 0, duration: 1200, delay: 500});

        this.hyper = {t: 0, D: D, gfx: gfx, dim: dim, streaks: streaks, label: label};

        // the ship stays on the left and stretches forward as the world rushes past (right to left), then blasts off
        var k = settings.shipScale;
        this.tweens.add({targets: this.ship, x: 260, y: H / 2, angle: 0, scaleX: k * 2.2, scaleY: k * 0.8, duration: D - 350, ease: 'Quad.easeIn'});
        this.tweens.add({targets: this.ship, x: W + 250, delay: D - 350, duration: 350, ease: 'Cubic.easeIn'});

        // white-out at the end, then show the map
        this.time.delayedCall(D - 250, () => {
            var flash = this.add.rectangle(0, 0, W, H, 0xffffff, 0).setOrigin(0, 0).setDepth(30);
            this.tweens.add({targets: flash, alpha: 1, duration: 400, onComplete: () => {
                this.endHyperdrive();
                flash.destroy();
                try{ done(); }
                catch(err){                       // never leave the player on a white screen: say what went wrong and move on
                    console.error('After hyperdrive:', err);
                    this.add.bitmapText(config.width / 2, 80, "pixelFont", "OOPS: " + String(err.message).slice(0, 40), 16).setOrigin(0.5).setScale(1.5).setDepth(30).setTint(0xff6666);
                    if(this.levels && this.levels.index >= LEVELS.length - 1) this.win();
                }
            }});
        });
    }

    updateHyper(delta){
        var h = this.hyper, dt = delta / 1000, W = config.width, H = config.height;
        h.t += delta;
        var p = Math.min(1, h.t / h.D);
        var speed = 500 + 3800 * p * p;                       // px/s, streaks fly from the right edge to the left
        h.gfx.clear();
        h.streaks.forEach(st => {
            st.x -= st.sp * speed * dt;
            var len = (30 + 520 * p * p) * st.sp;
            if(st.x + len < 0){ st.x = W + Math.random() * 200; st.y = 30 + Math.random() * (H - 30); }
            h.gfx.lineStyle(1 + 2.5 * p * st.sp, st.col, 0.3 + 0.7 * Math.min(1, p * 1.4));
            h.gfx.lineBetween(st.x, st.y, st.x + len, st.y);
        });
        this.background.tilePositionX += 30 * p * (2 / this.bgScale);
    }

    endHyperdrive(){
        var h = this.hyper;
        if(h){ h.gfx.destroy(); h.dim.destroy(); h.label.destroy(); }
        this.hyper = null;
        this.tweens.killTweensOf(this.ship);
        // stay hidden (the next level shows the ship again) so the reset ship never flashes on screen
        this.ship.setScale(settings.shipScale).setPosition(100, config.height / 2).setAngle(0).setAlpha(0);
        this.ship.body.setVelocity(0, 0);
        this.inHyperdrive = false;
        this.invulnerable = false;
    }

    // swap the backdrop (the tiles are 200x200: shown 3x bigger = 600 px, so they repeat exactly once per screen height)
    setBackground(key, tint){
        var kids = !key || key === 'background';
        this.background.setTexture(kids ? 'background' : key);
        this.bgScale = kids ? 2 : 3;
        this.background.setTileScale(this.bgScale).setAlpha(kids ? 0.25 : 1);
        if(kids && tint !== undefined) this.background.setTint(tint);
        else this.background.clearTint();
    }

    perkLevel(key){ return this.perks[key] || 0; }

    // the perk choice (Explorer), shown over the paused game
    openPerks(choices, sector, missions, done){
        this.events.once('perkclosed', done);
        this.scene.pause();
        this.scene.launch('perkscene', {parent: 'gamescene', choices: choices, sector: sector, missions: missions, have: this.perks});
        this.scene.bringToTop('perkscene');
    }

    // the journey map, shown on top of the paused game
    openMap(from, to, done){
        var finished = false;
        var once = () => { if(finished) return; finished = true; done(); };
        this.events.once('mapclosed', once);
        try{
            this.scene.pause();
            this.scene.launch('mapscene', {mode: 'travel', parent: 'gamescene', from: from, to: to});
            this.scene.bringToTop('mapscene');
        }
        catch(err){ console.error('Map failed to open:', err); this.events.off('mapclosed', once); this.scene.resume(); return once(); }
        // safety net: if the map never shows up (an error while it was starting), do not leave the player on a blank screen
        setTimeout(() => {
            if(finished || this.scene.isActive('mapscene')) return;
            console.error('The map did not open; carrying on.');
            this.events.off('mapclosed', once);
            this.scene.resume();
            once();
        }, 2500);
    }

    openShop(done){
        this.events.once('shopclosed', done);
        this.scene.pause();
        this.scene.launch('shopscene', {parent: 'gamescene'});
    }

    win(){
        this.gameEnded = true;
        SAVE.write();
        this.scene.start("arrivalscene", {score: this.score});          // a short film of the arrival, then the credits
    }

    // the rocket breaks into pieces that tumble and fall, with fires along the way (the ship itself is hidden right after)
    breakUpShip(){
        var ship = this.ship, k = settings.shipScale, fw = ship.frame.width, fh = ship.frame.height, key = ship.texture.key, fr = ship.frame.name;
        var cols = 4, rows = 2, cw = fw / cols, ch = fh / rows;
        var puff = (x, y, sc) => { var e = new Explosion(this, x, y, sc); e.once('animationcomplete', () => e.destroy()); };
        for(var r = 0; r < rows; r++) for(var c = 0; c < cols; c++){
            var cx = (c + 0.5) * cw, cy = (r + 0.5) * ch;
            var piece = this.add.sprite(ship.x + (cx - fw / 2) * k, ship.y + (cy - fh / 2) * k, key, fr).setOrigin(cx / fw, cy / fh).setScale(k).setDepth(3).setTint(0xbbbbbb);
            piece.setCrop(c * cw, r * ch, cw, ch);
            // no gravity in space: every piece flies straight away from the middle of the ship, spinning, slowing down as it goes
            var ang = Math.atan2(piece.y - ship.y, piece.x - ship.x) + Phaser.Math.FloatBetween(-0.45, 0.45), dist = Phaser.Math.Between(140, 320);
            this.tweens.add({targets: piece, x: piece.x + Math.cos(ang) * dist, y: piece.y + Math.sin(ang) * dist, angle: Phaser.Math.Between(-540, 540),
                duration: Phaser.Math.Between(1500, 2100), ease: 'Quad.easeOut', onComplete: () => piece.destroy()});
            this.tweens.add({targets: piece, alpha: 0, delay: 1000, duration: 800});
            this.tweens.addCounter({from: 0, to: 1, duration: 1400, onUpdate: tw => {            // little fires follow the pieces down
                if(piece.active && Math.random() < 0.07) puff(piece.x, piece.y, 0.25 + Math.random() * 0.2);
            }});
        }
        for(var i = 0; i < 5; i++) this.time.delayedCall(i * 140, () => puff(ship.x + Phaser.Math.Between(-60, 60), ship.y + Phaser.Math.Between(-18, 18), 0.8 + Math.random() * 0.5));
        playSfx(this.hurtSound, 1);
        this.cameras.main.shake(700, 0.02);
    }

    gameOver(){
        this.gameEnded = true;
        SAVE.write();
        if(this.mainSound){ var m = this.mainSound; this.tweens.add({targets: m, volume: 0, duration: 900, onComplete: () => m.stop()}); }      // the music fades out
        this.time.delayedCall(500, () => { try{ playSfx(this.sound.add('gameover-sound'), 0.9); }catch(e){} });
        this.time.delayedCall(2600, () => {
            this.scene.start("gameoverscene", {score: this.score, explorer: this.explorer ? this.levels.finish() : null});
        });
    }

    randomY(){
        return Phaser.Math.Between(40, config.height - 40);
    }

    resetPlayer(){
        // respawn off-screen left, fly in, and stay invulnerable for a moment
        var cave = this.cave && this.cave.active ? this.cave : null;
        var startY = cave ? (cave.macroAt(100).top + cave.macroAt(100).bottom) / 2 : config.height/2;
        this.ship.enableBody(true, 0, startY, true, true);
        this.ship.setVelocity(0, 0);
        this.ship.setAcceleration(0, 0);
        this.ship.setAngle(0);
        this.invulnerable = true;
        this.ship.alpha = 0.5;

        this.tweens.add({
            targets: this.ship,
            x: 100,
            ease:'Power1',
            duration: 1500,
            onUpdate: () => {
                // follow the middle of the tunnel while flying in
                if(this.cave && this.cave.active){
                    var g = this.cave.macroAt(this.ship.x);
                    this.ship.y = (g.top + g.bottom) / 2;
                }
            },
            onComplete: () => {
                this.ship.alpha = 1;
                this.invulnerable = false;
                this.wallGraceUntil = this.time.now + 1200;
                this.attackHoldUntil = this.time.now + 1500;     // a moment to get ready before the bosses and shooters start again
            }
        });
    }

    // rock hurts the ship, and stops beams and enemy bullets
    caveCollisions(time){
        var cave = this.cave;
        if(!cave || !cave.active) return;

        var b = this.ship.body;
        if(this.ship.active && !this.invulnerable && time >= this.wallGraceUntil && cave.hitTest(b.left, b.right, b.top, b.bottom))
            this.damagePlayer();

        this.projectiles.getChildren().slice().forEach(beam => {
            if(!beam.bounce && cave.solidAt(beam.x, beam.y)){ new Explosion(this, beam.x, beam.y, 0.4); beam.destroy(); }
        });
        this.enemyBullets.getChildren().slice().forEach(bl => {
            if(cave.solidAt(bl.x, bl.y)){ new Explosion(this, bl.x, bl.y, 0.4); bl.destroy(); }
        });
    }

    // Space-style flight: the engines add thrust, and the ship keeps drifting when you let go.
    moveShip(){
        var max = this.powerups.shipSpeed();
        var k = this.cursorKeys, w = this.wasd, t = this.touch;
        var ax = 0, ay = 0;

        if(k.left.isDown || w.A.isDown) ax = -1;
        else if(k.right.isDown || w.D.isDown) ax = 1;
        if(k.up.isDown || w.W.isDown) ay = -1;
        else if(k.down.isDown || w.S.isDown) ay = 1;
        var body = this.ship.body;
        body.setMaxVelocity(max, max);

        if(t.enabled && !ax && !ay){
            // Touch: the ship follows the stick directly (no floaty drift). Velocity chases the stick quickly
            // and stops almost at once when you let go.
            var dt = Math.min(this.game.loop.delta, 50) / 1000;
            var rate = (t.dx || t.dy) ? TOUCH.follow : TOUCH.brake;
            var f = 1 - Math.exp(-rate * dt);
            body.setAcceleration(0, 0);
            body.setDrag(0, 0);
            body.setVelocity(body.velocity.x + (t.dx * max - body.velocity.x) * f,
                             body.velocity.y + (t.dy * max - body.velocity.y) * f);
            if(!t.dx && !t.dy && Math.abs(body.velocity.x) + Math.abs(body.velocity.y) < 6) body.setVelocity(0, 0);
        }
        else{
            var len = Math.hypot(ax, ay);
            if(len > 1){ ax /= len; ay /= len; }              // no faster diagonally
            body.setDrag(max * settings.shipDragFactor, max * settings.shipDragFactor);
            body.setAcceleration(ax * max * settings.shipAccelFactor, ay * max * settings.shipAccelFactor);
        }

        // bank into the turn
        var tilt = Phaser.Math.Clamp(body.velocity.y / max, -1, 1) * 9;
        this.ship.angle += (tilt - this.ship.angle) * 0.15;
    }

    // ms between auto-fired beams while holding SPACE (null = no auto-fire)
    fireDelay(){
        var d = this.stats.fireDelay;
        if(this.powerups.isActive('rapid')) d = Math.min(d || Infinity, POWERUP_SETTINGS.rapidDelay);
        return d;
    }

    // each extra level of the CHARGE CORE perk charges 20% faster
    chargeMult(){ return 1 - 0.2 * Math.max(0, this.perkLevel('charge') - 1); }

    // ---------- charge shot (like Mega Man) ----------
    handleCharge(time, held, pressed){
        var P = POWERUP_SETTINGS;
        if(pressed){
            this.tryShoot(time, true, false, true);          // a tap still shoots normally
            this.chargeStart = time;
            this.chargeLevel = 0;
        }
        if(this.chargeStart === null) return;

        if(held){
            var t = time - this.chargeStart;
            var cm = this.chargeMult(), level = t >= P.chargeLevel2 * cm ? 2 : (t >= P.chargeLevel1 * cm ? 1 : 0);
            if(t > 250){
                if(!this.chargeFx){
                    this.chargeFx = this.add.circle(0, 0, 8, 0x7fe0ff, 0.9).setDepth(3).setStrokeStyle(3, 0xffffff);
                    playSfx(this.chargeSound, 0.35);
                }
                var grow = Math.min(t, P.chargeLevel2 * cm) / (P.chargeLevel2 * cm);
                this.chargeFx.setPosition(this.ship.x + 78, this.ship.y);
                this.chargeFx.setRadius(8 + grow * 26 + Math.sin(t / 60) * 2);
                this.chargeFx.setFillStyle(level === 2 ? 0xffffff : (level === 1 ? 0xf7dc6f : 0x7fe0ff), 0.9);
                this.ship.setTint(level === 2 && Math.floor(t / 80) % 2 ? 0xbfefff : 0xffffff);
            }
            if(level > this.chargeLevel){
                this.chargeLevel = level;
                playSfx(this.chargeReadySound, 0.5, 0, 1 + level * 0.25);
            }
        }
        else if(this.prevHeld){                                // released
            if(this.chargeLevel > 0) this.fireCharged(this.chargeLevel);
            this.cancelCharge();
        }
    }

    fireCharged(level){
        var full = level === 2;
        this.powerups.useShot('charge');                         // the pickup is good for 5 big shots
        new Beam(this, 0, full ? 6 : 3, {scale: full ? 3.6 : 2.2, pierce: true, speed: full ? 560 : 500, range: 760});
        playSfx(this.bigShotSound, full ? 0.8 : 0.55);
        this.cameras.main.shake(full ? 220 : 120, full ? 0.006 : 0.003);
        this.nextTap = this.time.now + 250;
    }

    cancelCharge(){
        this.chargeStart = null;
        this.chargeLevel = 0;
        if(this.chargeFx){ this.chargeFx.destroy(); this.chargeFx = null; this.chargeSound.stop(); }
        if(this.ship && this.ship.active) this.ship.clearTint();
    }

    // most beams allowed in flight at once
    maxBeams(){
        var n = this.stats.maxBeams;
        if(this.powerups.isActive('bounce')) n *= 3;
        else if(this.powerups.isActive('triple')) n *= 3;
        else if(this.powerups.isActive('twin')) n *= 2;
        if(this.powerups.isActive('rapid')) n += 3;
        return n;
    }

    // tapping or holding SPACE (or the FIRE button) calls this
    tryShoot(time, tapped, held, noTouchAuto){
        var fd = this.fireDelay();
        var tapGap = Math.min(settings.beamCooldown, fd || Infinity);

        var fire = (tapped && time >= this.nextTap) ||
                   (held && fd && time >= this.nextAuto && time >= this.nextTap) ||
                   (!noTouchAuto && this.touch.fire && time >= this.nextTap);
        if(!fire || this.projectiles.countActive() >= this.maxBeams()) return;

        if(this.powerups.isActive('bounce')){
            new Beam(this, 0, 1, {multi: true, tint: 0x88ccff});
            new Beam(this, -170, 0.6, {bounce: true, multi: true, tint: 0x88ccff});     // same fan as the triple shot, but they ricochet
            new Beam(this, 170, 0.6, {bounce: true, multi: true, tint: 0x88ccff});
        }
        else if(this.powerups.isActive('triple')){
            new Beam(this, -170, 0.6, {multi: true});
            new Beam(this, 0, 1, {multi: true});
            new Beam(this, 170, 0.6, {multi: true});
        }
        else if(this.powerups.isActive('twin')){
            new Beam(this, 0, 1, {dy: -12, multi: true});
            new Beam(this, 0, 1, {dy: 12, multi: true});
        }
        else{
            new Beam(this);
        }

        // two different shot sounds, random pitch, kept quiet so the music stays on top
        if(Math.random() < 0.5) playSfx(this.beamSound, 0.22, 0.2);
        else playSfx(this.canonSound, 0.3, 0.2);

        this.nextTap = time + tapGap;
        this.nextAuto = time + (fd || 0);
    }

    update(time, delta){
        if(DEBUG) this.updateDebug(time);
        this.updateProgress();
        if(!this.gameEnded)
            this.levels.update(delta);

        this.enemyBullets.getChildren().forEach(b => {
            if(b.isBoss) b.setScale(b.baseScale * (1 + 0.14 * Math.sin(time / 80 + b.y)));        // the glow throbs
            if(b.x < -20 || b.x > config.width + 20 || b.y < -20 || b.y > config.height + 20)
                b.destroy();
            else if(b.sineBorn !== undefined)       // snake bullets (Star Cruiser): swing up and down as they fly
                b.setVelocityY(Math.cos((time - b.sineBorn) / 260) * 170);
        });

        this.drawBossBar();
        if(this.backdrop) this.backdrop.update(delta);
        if(this.powerups.shield !== this.shownShield) this.updateShieldHud();
        this.powerups.update(time, delta);
        this.caveCollisions(time);

        // the stars rush by faster when the ship flies forward
        var push = this.ship.active ? this.ship.body.velocity.x * 0.004 : 0;
        this.background.tilePositionX += (0.50 + push * 0.3) * (2 / this.bgScale);
        this.middleground.tilePositionX += 0.02 + push * 0.1;
        this.foreground.tilePositionX += 1.6 + push;

        if(this.hyper) this.updateHyper(delta);

        if(this.ship.active && !this.inHyperdrive){
            // the respawn tween owns the ship's x while invulnerable
            if(!this.invulnerable && !this.inHyperdrive)
                this.moveShip();

            var kbPressed = Phaser.Input.Keyboard.JustDown(this.spacebar);
            var held = this.spacebar.isDown || (this.touch.enabled && this.touch.fire);
            var pressed = kbPressed || (this.touch.enabled && this.touch.fire && !this.prevHeld);
            if(this.laser){
                this.updateLaser(time, delta);
            }
            else if(pressed && this.powerups.isActive('laser') && this.powerups.timed.laser.shots > 0){
                this.startLaser(time);
            }
            else if(this.powerups.isActive('charge')){
                // CHARGE SHOT: tap = normal shot, hold = charge up, release = big shot
                this.handleCharge(time, held, pressed);
            }
            else{
                this.cancelCharge();
                // holding space auto-fires with the fire-rate upgrade, Bin, or rapid fire
                this.tryShoot(time, kbPressed, this.spacebar.isDown);
            }
            this.prevHeld = held;
        }
        else{
            this.cancelCharge();
            this.stopLaser();
        }

        this.projectiles.getChildren().forEach(beam => beam.update());
    }

    // ---------- big laser: one wide straight beam for 2 seconds, everything on its line takes damage ----------
    startLaser(time){
        var P = POWERUP_SETTINGS;
        this.powerups.useShot('laser');
        this.cancelCharge();
        this.laser = {end: time + P.laserTime, nextTick: time, gfx: this.add.graphics().setDepth(3)};
        this.cameras.main.shake(P.laserTime, P.laserShake);
        playSfx(this.bigShotSound, 0.9);
        this.nextTap = time + P.laserTime + 150;
    }

    stopLaser(){
        if(!this.laser) return;
        var cut = this.time.now < this.laser.end - 50;
        this.laser.gfx.destroy();
        this.laser = null;
        if(cut) this.cameras.main.resetFX();    // stop the shake right away if the laser was cut short
    }

    updateLaser(time){
        var L = this.laser, P = POWERUP_SETTINGS;
        if(!this.ship.active || time >= L.end){ this.stopLaser(); return; }

        var x0 = this.ship.x + 70, w = config.width - x0 + 40, h = P.laserWidth, y0 = this.ship.y - h / 2;
        var flick = 0.85 + Math.random() * 0.3;
        var g = L.gfx;
        g.clear();
        g.fillStyle(0xff5533, 0.35).fillRect(x0, y0 - 10 * flick, w, h + 20 * flick);
        g.fillStyle(0xffd27f, 0.9).fillRect(x0, y0, w, h);
        g.fillStyle(0xffffff, 1).fillRect(x0, y0 + h * 0.3, w, h * 0.4);
        g.fillStyle(0xffffff, 0.9).fillCircle(x0, this.ship.y, 18 * flick);

        if(time < L.nextTick) return;
        L.nextTick = time + P.laserTick;
        var rect = new Phaser.Geom.Rectangle(x0, y0, w, h);
        this.enemyBullets.getChildren().slice().forEach(b => { if(rect.contains(b.x, b.y)) b.destroy(); });
        this.enemies.getChildren().slice().forEach(e => {
            if(!e.active || e.x > config.width + 10) return;
            var b = e.body, r = new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height);
            if(!Phaser.Geom.Intersects.RectangleToRectangle(rect, r)) return;
            if(e.takeDamage(this.stats.beamDamage * P.laserDamage)){ e.chargedKill = true; this.killEnemy(e, true); }
        });
    }
}
