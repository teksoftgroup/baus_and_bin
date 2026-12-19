// BootScene: loads every asset once, creates every animation once, then shows the title.
class BootScene extends Phaser.Scene{
    constructor(){
        super("bootscene");
    }

    preload(){
        this.loadImages();
        this.loadSpriteSheets();
        this.loadAudio();
        this.load.bitmapFont("pixelFont", "assets/fonts/font.png", "assets/fonts/font.xml");

        //create a loading bar
        let loadingBar = this.add.graphics({fillStyle:{color: 0xF1C40F}});
        this.load.on('progress', (percent) => {
            loadingBar.fillRect(0, config.height/2, config.width * percent, 50);
        });
    }

    loadImages(){
        this.load.image('gold_star', 'assets/images/gold_star.png');
        this.load.image('comet', 'assets/images/comet_cartoon.png');
        this.load.image('bosskit_png', 'assets/bosskit/boss-atlas.png');           // parts for Explorer's generated bosses
        this.load.json('bosskit_atlas', 'assets/bosskit/boss-atlas.json');
        this.load.json('bosskit_manifest', 'assets/bosskit/manifest.json');
        this.load.image('background', 'assets/images/background.png');
        this.load.image('star-background', 'assets/images/parallax-space-stars.png');
        this.load.image('play-button-yellow', 'assets/images/play-button-yellow.png');
        this.load.image('option-button-yellow', 'assets/images/options-button.png');
        this.load.spritesheet('planets', 'assets/sprites/planets.png', {frameWidth: 96, frameHeight: 96});
        for(var b = 0; b < 10; b++) this.load.image('space_bg_' + b, 'assets/images/Space_Background_' + b + '.png');     // tileable 200x200 backgrounds
        this.load.image('top_platform', 'assets/images/top_platform.png?v=20261218f');
        this.load.image('bottom_platform', 'assets/images/bottom_platform.png?v=20261218f');
        this.load.image('main-title', 'assets/images/main-title.png');
    }

    loadSpriteSheets(){
        this.load.spritesheet('ship', 'assets/sprites/shipsprite.png',{
            frameWidth:200, frameHeight:57
        });

        // every enemy in ENEMY_TYPES (game/config/enemyTypes.js)
        for(var key in ENEMY_TYPES){
            var t = ENEMY_TYPES[key];
            if(t.image)
                this.load.image(t.texture, t.image.indexOf('/') >= 0 ? 'assets/' + t.image : 'assets/images/' + t.image);
            else
                this.load.spritesheet(t.texture, 'assets/sprites/' + t.file, {frameWidth: t.frame[0], frameHeight: t.frame[1]});
        }

        this.load.spritesheet('enemy_bullet', 'assets/sprites/enemy_bullet.png',{
            frameWidth:16, frameHeight:16
        });

        this.load.spritesheet('powerups', 'assets/sprites/powerups.png', {frameWidth: 32, frameHeight: 32});
        this.load.image('shield_bubble', 'assets/sprites/shield_bubble.png');

        this.load.spritesheet('coin', 'assets/sprites/coin.png', {frameWidth: 20, frameHeight: 20});
        this.load.image('heart_icon', 'assets/sprites/heart_icon.png');
        this.load.image('portrait_baus', 'assets/sprites/portrait_baus.png');
        this.load.image('credits_duo', 'assets/sprites/credits_duo.png');      // Baus and Bins, whole body, side by side (credits)
        this.load.image('portrait_bin', 'assets/sprites/portrait_bin.png');

        this.load.spritesheet('explosion', 'assets/sprites/explosion.png',{
            frameWidth:48, frameHeight:48
        });

        this.load.spritesheet('beam', 'assets/sprites/beam.png',{
            frameWidth:66, frameHeight: 31
        });
    }

    loadAudio(){
        this.load.audio('main_song', ['assets/audio/main_track.ogg', 'assets/audio/main_track.mp3']);
        // one song per story stage (stage 1 uses the main track)
        this.load.audio('stage2_song', ['assets/audio/stage2_asteroid.ogg', 'assets/audio/stage2_asteroid.mp3']);
        this.load.audio('stage3_song', ['assets/audio/stage3_caves.ogg', 'assets/audio/stage3_caves.mp3']);
        this.load.audio('stage4_song', ['assets/audio/stage4_fleet.ogg', 'assets/audio/stage4_fleet.mp3']);
        this.load.audio('stage5_song', ['assets/audio/stage5_final.ogg', 'assets/audio/stage5_final.mp3']);
        this.load.audio('credits_song', ['assets/audio/credits.ogg', 'assets/audio/credits.mp3']);      // slow space chords for the credits
        this.load.audio('loading_song', 'assets/audio/loading.wav');      // plays on the Choose Your Pilot screen
        this.load.audio('title_song', ['assets/audio/main-title.ogg', 'assets/audio/main-title.mp3']);
        this.load.audio('selection_sound', ['assets/audio/selection-sound.ogg', 'assets/audio/selection-sound.mp3']);

        this.load.audio('beam-sound', 'assets/audio/beam.wav');
        this.load.audio('canon-sound', 'assets/audio/canon_shoot.wav');
        this.load.audio('hurt-sound', 'assets/audio/bad_guy_hurt.wav');
        this.load.image('shield_icon', 'assets/sprites/shield_icon.png');
        this.load.audio('coin-sound', 'assets/audio/coin.wav');
        this.load.audio('beep-sound', 'assets/audio/beep.wav');
        this.load.audio('hyperdrive-sound', 'assets/audio/hyperdrive.wav');
        this.load.audio('mapfly-sound', 'assets/audio/map_fly.wav');
        this.load.audio('charge-sound', 'assets/audio/charge.wav');
        this.load.audio('charge-ready-sound', 'assets/audio/charge_ready.wav');
        this.load.audio('big-shot-sound', 'assets/audio/big_shot.wav');
        this.load.audio('gameover-sound', ['assets/audio/game_over.ogg', 'assets/audio/game_over.mp3']);
        this.load.audio('upgrade-sound', 'assets/audio/upgrade.wav');
    }

    create(){
        SAVE.load();
        ['portrait_baus', 'portrait_bin'].forEach(k => this.textures.get(k).setFilter(Phaser.Textures.FilterMode.LINEAR));     // smooth drawings, not pixel art
        this.createRecoloredShip();
        this.createBossBullet();
        makeCometTextures(this.textures);
        buildCaveProfile(this.textures);
        buildNebulae(this.textures);
        buildOrangePieces(this.textures);
        this.createAnimations();
        this.scene.launch('badgetoast');        // always on top: shows "badge earned"
        this.scene.start("titlescene");
    }

    // Bin's ship: same drawing as the original, with the magenta body shifted to teal
    // the boss bullet: a hot white centre, a red body and a soft red halo (one picture, no animation)
    createBossBullet(){
        var cv = document.createElement('canvas'); cv.width = cv.height = 24;
        var c = cv.getContext('2d'), g = c.createRadialGradient(12, 12, 0, 12, 12, 12);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,235,220,1)'); g.addColorStop(0.36, 'rgba(255,60,40,1)');
        g.addColorStop(0.55, 'rgba(230,20,20,0.75)'); g.addColorStop(0.8, 'rgba(255,20,20,0.22)'); g.addColorStop(1, 'rgba(255,0,0,0)');
        c.fillStyle = g; c.fillRect(0, 0, 24, 24);
        this.textures.addCanvas('enemy_bullet_boss', cv);
        this.textures.get('enemy_bullet_boss').setFilter(Phaser.Textures.FilterMode.LINEAR);
    }

    createRecoloredShip(){
        var src = this.textures.get('ship').getSourceImage();
        var cv = document.createElement('canvas');
        cv.width = src.width; cv.height = src.height;
        var ctx = cv.getContext('2d');
        ctx.drawImage(src, 0, 0);
        var img = ctx.getImageData(0, 0, cv.width, cv.height), d = img.data;
        for(var i = 0; i < d.length; i += 4){
            var r = d[i] / 255, g = d[i+1] / 255, b = d[i+2] / 255;
            var max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
            if(d[i+3] === 0 || delta < 0.25) continue;
            var h = max === r ? ((g - b) / delta + 6) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
            h *= 60;
            if(h < 270 || h > 340) continue;          // only the magenta body
            h = (h - 120 + 360) % 360;                // magenta -> teal
            var s = delta / max, v = max, c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c, rr, gg, bb;
            if(h < 60){ rr = c; gg = x; bb = 0; } else if(h < 120){ rr = x; gg = c; bb = 0; }
            else if(h < 180){ rr = 0; gg = c; bb = x; } else if(h < 240){ rr = 0; gg = x; bb = c; }
            else if(h < 300){ rr = x; gg = 0; bb = c; } else { rr = c; gg = 0; bb = x; }
            d[i] = (rr + m) * 255; d[i+1] = (gg + m) * 255; d[i+2] = (bb + m) * 255;
        }
        ctx.putImageData(img, 0, 0);
        this.textures.addSpriteSheet('ship_bin', cv, {frameWidth: 200, frameHeight: 57});
    }

    createAnimations(){
        this.anims.create({
            key: "ship_anim",
            frames: this.anims.generateFrameNumbers("ship"),
            frameRate:20,
            repeat:-1
        });

        this.anims.create({
            key: "ship_bin_anim",
            frames: this.anims.generateFrameNumbers("ship_bin"),
            frameRate: 20,
            repeat: -1
        });

        this.anims.create({
            key: "coin_anim",
            frames: this.anims.generateFrameNumbers("coin"),
            frameRate: 8,
            repeat: -1
        });

        this.anims.create({
            key:"explode",
            frames: this.anims.generateFrameNumbers("explosion"),
            frameRate: 20,
            repeat:0,
            hideOnComplete:true
        });

        this.anims.create({
            key:"beam_anim",
            frames: this.anims.generateFrameNumbers("beam"),
            frameRate: 20,
            repeat: -1
        });

        for(var key in ENEMY_TYPES){
            var t = ENEMY_TYPES[key];
            if(!t.frame || t.randomFrame) continue;
            this.anims.create({
                key: t.texture + "_anim",
                frames: this.anims.generateFrameNumbers(t.texture),
                frameRate: t.frameRate,
                repeat: -1
            });
        }

        for(var puKey in POWERUPS){
            var f = POWERUPS[puKey].frame * 2;
            this.anims.create({
                key: "pu_" + puKey,
                frames: this.anims.generateFrameNumbers("powerups", {start: f, end: f + 1}),
                frameRate: 3,
                repeat: -1
            });
        }

        this.anims.create({
            key: "enemy_bullet_anim",
            frames: this.anims.generateFrameNumbers("enemy_bullet"),
            frameRate: 8,
            repeat: -1
        });
    }
}
