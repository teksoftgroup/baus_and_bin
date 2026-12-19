// The short film between the last boss and the credits: the rocket reaches Earth 2.0, flies into its sky, and Baus and Bins are home.
// About 17 seconds, any key or tap skips it. Everything is made from the game's own pictures.
class ArrivalScene extends Phaser.Scene{
    constructor(){
        super("arrivalscene");
    }

    init(data){
        this.finalScore = (data && data.score) || 0;
        this.leaving = false; this.handoff = false; this.diving = false; this.sceneHome = false; this.trailEvt = null;
    }

    create(){
        centerMenu(this);
        var W = MENU_W, H = config.height;
        this.W = W; this.H = H;
        this.openedAt = this.time.now;

        // slow music (the credits song starts here and keeps going into the credits)
        this.music = this.sound.get('credits_song') || this.sound.add('credits_song');
        if(!this.music.isPlaying) this.music.play({loop: true, volume: 0});
        this.tweens.add({targets: this.music, volume: SAVE.data.musicVolume, duration: 3000});
        this.events.once('shutdown', () => { if(!this.handoff && this.music) this.music.stop(); });

        // ----- space: stars drifting past -----
        this.bg = this.add.tileSprite(0, 0, W, H, 'background').setOrigin(0, 0).setScale(2).setDepth(0);
        this.stars = this.add.tileSprite(0, 0, W, H, 'star-background').setOrigin(0, 0).setDepth(1);
        this.stars2 = this.add.tileSprite(0, 0, W, H, 'star-background').setOrigin(0, 0).setScale(1.7).setAlpha(0.45).setDepth(1);

        // ----- Earth 2.0: far away at first, then it fills the screen -----
        this.glow = this.add.graphics().setDepth(2).setBlendMode(Phaser.BlendModes.ADD);
        this.planet = this.add.image(W * 0.72, H * 0.42, 'planets', 9).setScale(0.5).setDepth(3);
        this.shade = this.add.graphics().setDepth(4);

        // ----- the rocket (the pilot you chose) -----
        var tex = computeStats(SAVE.data.pilot, SAVE.data.upgrades).shipTexture;
        this.ship = this.add.sprite(-60, H * 0.7, tex).setScale(0.45).setDepth(6);
        this.ship.play(tex + '_anim');
        this.trail = this.add.graphics().setDepth(5).setBlendMode(Phaser.BlendModes.ADD);

        this.white = this.add.rectangle(0, 0, W, H, 0xffffff, 0).setOrigin(0, 0).setDepth(30);
        this.black = this.add.rectangle(0, 0, W, H, 0x000000, 1).setOrigin(0, 0).setDepth(31);
        this.tweens.add({targets: this.black, alpha: 0, duration: 1500});

        // ----- timeline -----
        // act 1 (0 - 8 s): the planet grows while the rocket flies in on a long curve and slows down
        this.t1 = 0;
        this.tweens.add({targets: this.planet, scale: 4.6, duration: 8500, ease: 'Sine.easeInOut'});
        this.tweens.add({targets: this.planet, x: W * 0.62, y: H * 0.62, duration: 8500, ease: 'Sine.easeInOut'});
        this.caption(900, "AFTER 60 LIGHT YEARS...", 2600);
        this.caption(4200, "EARTH 2.0", 3000, 0x7fe0ff, 3.4);
        // act 2 (8 - 10.5 s): the rocket dives into the sky, a bright flash
        this.time.delayedCall(8600, () => this.enterSky());
        // act 3 (10.5 - 17 s): Baus and Bins on the hill at sunrise
        this.time.delayedCall(10600, () => this.home());
        this.time.delayedCall(17200, () => this.leave());

        this.ready = false;
        var kb = this.input.keyboard;
        kb.on('keydown-ENTER', () => this.skip());
        kb.on('keydown-SPACE', () => this.skip());
        kb.on('keydown-ESC', () => this.skip());
        this.input.on('pointerup', () => this.skip());
    }

    // a line of text that fades in, waits and fades out
    caption(at, text, ms, tint, scale){
        this.time.delayedCall(at, () => {
            if(this.leaving) return;
            var t = this.add.bitmapText(this.W / 2, this.H * 0.12, "pixelFont", text, 16).setOrigin(0.5).setScale(scale || 2.2).setDepth(20).setAlpha(0).setTint(tint || 0xffffff);
            this.tweens.add({targets: t, alpha: 1, duration: 600});
            this.tweens.add({targets: t, alpha: 0, delay: ms, duration: 700, onComplete: () => t.destroy()});
        });
    }

    update(time, delta){
        var dt = delta / 1000, W = this.W, H = this.H;
        this.bg.tilePositionX += 0.2;
        this.stars.tilePositionX += (this.diving ? 3 : 0.8);
        this.stars2.tilePositionX += (this.diving ? 7 : 2);
        if(this.sceneHome) return this.updateHome(dt);

        this.t1 += dt;
        var t = this.t1;
        // the planet's glow and night side (drawn from its current size)
        var r = this.planet.displayWidth * 0.5 * 0.9;
        this.glow.clear();
        for(var i = 0; i < 4; i++) this.glow.fillStyle(0x4fc3ff, 0.05).fillCircle(this.planet.x, this.planet.y, r + 6 + i * 9);
        this.shade.clear().fillStyle(0x000010, 0.28).fillCircle(this.planet.x - r * 0.55, this.planet.y + r * 0.15, r * 0.95);

        if(!this.diving){
            // the rocket: from the left edge in a long curve toward the planet, shrinking as it gets farther away from us
            var p = Math.min(1, t / 8.4), e = p * p * (3 - 2 * p);
            var sx = -60, sy = H * 0.72, tx = this.planet.x - r * 0.62, ty = this.planet.y - r * 0.1;
            this.ship.x = Phaser.Math.Linear(sx, tx, e);
            this.ship.y = Phaser.Math.Linear(sy, ty, e) - Math.sin(p * Math.PI) * 70;
            this.ship.setScale(0.45 - 0.2 * e).setAngle(-8 + 22 * p);
            this.ship.y += Math.sin(t * 3) * 2;
            this.drawTrail(r);
        }
    }

    drawTrail(){
        var s = this.ship, g = this.trail;
        g.clear();
        var L = 90 * s.scaleX / 0.45;
        for(var i = 0; i < 6; i++){
            var f = i / 6;
            g.fillStyle(i < 2 ? 0xfff1a8 : 0xff8a3d, 0.5 * (1 - f)).fillCircle(s.x - 70 * s.scaleX / 0.45 * 0.5 - L * f * 0.6, s.y + 2 * f, Math.max(2, 9 * (1 - f) * s.scaleX / 0.45));
        }
    }

    enterSky(){
        if(this.leaving) return;
        this.diving = true;
        var s = this.ship, W = this.W, H = this.H;
        // the rocket dives toward the middle of the planet, glowing as it burns through the air, and fades into a flash
        this.tweens.add({targets: s, x: this.planet.x, y: this.planet.y, scale: 0.06, angle: 40, duration: 1700, ease: 'Quad.easeIn'});
        this.tweens.add({targets: s, alpha: 0, delay: 1300, duration: 400});
        this.time.delayedCall(1300, () => { this.tweens.add({targets: this.white, alpha: 1, duration: 700}); });
        this.trailEvt = this.time.addEvent({delay: 16, loop: true, callback: () => this.drawTrail()});
        playSfx(this.sound.add('hyperdrive-sound'), 0.5, 0, 1.3);
    }

    // ----- act 3: sunrise on Earth 2.0 -----
    home(){
        if(this.leaving) return;
        if(this.trailEvt) this.trailEvt.remove(false);
        var W = this.W, H = this.H;
        [this.bg, this.stars, this.stars2, this.planet, this.glow, this.shade, this.ship, this.trail].forEach(o => o.setVisible(false));
        this.sceneHome = true;
        var g = this.add.graphics().setDepth(2);
        // the sky: deep blue at the top, warm light at the horizon
        var cols = [0x0b1d4d, 0x143a7a, 0x2b6cb0, 0x6aa9e0, 0xf6c177, 0xffe3a3], bands = 24;
        for(var i = 0; i < bands; i++){
            var f = i / (bands - 1), k = f * (cols.length - 1), a = Math.floor(k), b = Math.min(cols.length - 1, a + 1);
            var c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.IntegerToColor(cols[a]), Phaser.Display.Color.IntegerToColor(cols[b]), 100, Math.round((k - a) * 100));
            g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1).fillRect(0, i * (H * 0.74 / bands), W, H * 0.74 / bands + 1);
        }
        // stars still showing in the dark part of the sky
        this.skyStars = [];
        for(var s = 0; s < 40; s++) this.skyStars.push(this.add.rectangle(Phaser.Math.Between(0, W), Phaser.Math.Between(0, H * 0.35), 2, 2, 0xffffff, Phaser.Math.FloatBetween(0.3, 0.9)).setDepth(3));
        // the sun coming up, big and soft
        this.sun = this.add.circle(W * 0.5, H * 0.78, 70, 0xfff2c2, 1).setDepth(3);
        this.sunGlow = this.add.circle(W * 0.5, H * 0.78, 150, 0xffd27a, 0.25).setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({targets: [this.sun, this.sunGlow], y: H * 0.66, duration: 5200, ease: 'Sine.easeOut'});
        // Earth 2.0's moon-like planet far off in the sky: a little blue world next to the sun (a neighbour of the new home)
        this.add.image(W * 0.16, H * 0.2, 'planets', 3).setScale(0.8).setDepth(3).setAlpha(0.9).setTint(0xc9d9ff);
        // hills (dark green, two layers)
        var h = this.add.graphics().setDepth(4);
        h.fillStyle(0x1f5a3a, 1).fillRect(0, H * 0.74, W, H * 0.26);
        h.fillStyle(0x1f5a3a, 1).beginPath().moveTo(0, H * 0.78).lineTo(W * 0.18, H * 0.7).lineTo(W * 0.38, H * 0.77).lineTo(W * 0.62, H * 0.72).lineTo(W * 0.82, H * 0.68).lineTo(W, H * 0.75).lineTo(W, H).lineTo(0, H).closePath().fillPath();
        var h2 = this.add.graphics().setDepth(6);
        h2.fillStyle(0x2f8a4e, 1).beginPath().moveTo(0, H * 0.86).lineTo(W * 0.22, H * 0.8).lineTo(W * 0.5, H * 0.84).lineTo(W * 0.78, H * 0.79).lineTo(W, H * 0.84).lineTo(W, H).lineTo(0, H).closePath().fillPath();
        // them: whole body, side by side, standing on the front hill
        this.duo = this.add.image(W / 2, H * 0.88, 'credits_duo').setOrigin(0.5, 1).setDepth(7).setAlpha(0).setScale(0.8);
        this.tweens.add({targets: this.duo, alpha: 1, duration: 1800, delay: 800});
        this.duoY = this.duo.y;
        var t = this.add.bitmapText(W / 2, H * 0.1, "pixelFont", "BAUS AND BINS ARE HOME", 16).setOrigin(0.5).setScale(2.4).setDepth(9).setAlpha(0);
        var t2 = this.add.bitmapText(W / 2, H * 0.1 + 40, "pixelFont", "EARTH 2.0 IS SAFE FOR EVERYONE", 16).setOrigin(0.5).setScale(1.5).setDepth(9).setAlpha(0).setTint(0xffe9b0);
        this.tweens.add({targets: t, alpha: 1, delay: 2200, duration: 900});
        this.tweens.add({targets: t2, alpha: 1, delay: 3600, duration: 900});
        // the white flash from the dive fades away to reveal the scene
        this.white.setAlpha(1);
        this.tweens.add({targets: this.white, alpha: 0, duration: 1400});
        this.time.delayedCall(5400, () => { this.tweens.add({targets: this.black, alpha: 1, duration: 1000}); });
    }

    updateHome(dt){
        var t = this.time.now / 1000;
        if(this.duo) this.duo.y = this.duoY + Math.sin(t * 1.6) * 2;                 // they breathe
        this.skyStars.forEach((s, i) => s.setAlpha(0.35 + 0.5 * Math.abs(Math.sin(t * (0.6 + i * 0.05) + i))));
    }

    skip(){
        if(this.leaving || this.time.now - this.openedAt < 800) return;
        this.leave();
    }

    leave(){
        if(this.leaving) return;
        this.leaving = true;
        this.handoff = true;                      // the music keeps playing into the credits
        this.scene.start("creditsscene", {score: this.finalScore});
    }
}
