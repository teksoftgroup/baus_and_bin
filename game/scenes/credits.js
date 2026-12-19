// Credits that scroll up after beating the final boss (the text is in game/config/credits.js).
class CreditsScene extends Phaser.Scene{
    constructor(){
        super("creditsscene");
    }

    init(data){
        this.finalScore = (data && data.score) || 0;
        this.leaving = false;
        this.finished = false;
    }

    create(){
        centerMenu(this);
        var W = MENU_W, H = config.height;
        this.bg = this.add.tileSprite(0, 0, W, H, 'background').setOrigin(0, 0).setScale(2);
        this.stars = this.add.tileSprite(0, 0, W, H, 'star-background').setOrigin(0, 0);
        this.stars2 = this.add.tileSprite(0, 0, W, H, 'star-background').setOrigin(0, 0).setScale(1.7).setAlpha(0.45);

        // lay all the lines out in one tall container, then slide it up
        this.box = this.add.container(0, H + 20);
        var y = 0;
        CREDITS.forEach(item => {
            if(item.gap){ y += item.gap; return; }
            var o;
            if(item.title)      o = this.add.bitmapText(W / 2, y, "pixelFont", item.title, 16).setOrigin(0.5, 0).setScale(4).setTint(0x7fe0ff);
            else if(item.head)  o = this.add.bitmapText(W / 2, y, "pixelFont", item.head, 16).setOrigin(0.5, 0).setScale(2).setTint(0xf1c40f);
            else if(item.text)  o = this.add.bitmapText(W / 2, y, "pixelFont", item.text, 16).setOrigin(0.5, 0).setScale(1.5);
            else if(item.duo){
                o = this.add.image(W / 2, y, item.duo).setOrigin(0.5, 0);
                this.box.add(o);
                var ny = y + o.displayHeight + 12;
                item.names.forEach(n => this.box.add(this.add.bitmapText(W / 2 + n[1], ny, "pixelFont", n[0], 16).setOrigin(0.5, 0).setScale(1.5)));
                y = ny + 24 + 16;                                      // below the names (this item is finished: skip the generic spacing)
                return;
            }
            else if(item.img)   o = this.add.image(W / 2, y, item.img).setOrigin(0.5, 0).setScale(item.img.indexOf('portrait') === 0 ? 0.6 : 1.2);
            else if(item.planet !== undefined) o = this.add.image(W / 2, y, 'planets', item.planet).setOrigin(0.5, 0).setScale(2.4);
            if(!o) return;
            this.box.add(o);
            y += o.displayHeight + (item.img || item.planet !== undefined ? 14 : 16);
        });
        this.endY = H * 0.68 - y;          // where the box stops: the planet, THE END and the last line rest on screen

        this.hint = this.add.bitmapText(W - 12, H - 10, "pixelFont", IS_TOUCH ? "TAP TO SKIP" : "HOLD SPACE = FASTER   ENTER = SKIP", 16)
            .setOrigin(1, 1).setScale(1).setAlpha(0.6).setDepth(5);
        this.done = this.add.bitmapText(W / 2, H - 14, "pixelFont", IS_TOUCH ? "TAP TO CONTINUE" : "PRESS SPACE TO CONTINUE", 16)
            .setOrigin(0.5, 1).setScale(1.5).setAlpha(0).setDepth(5);

        // slow space chords under the scroll; it fades out when you leave
        this.music = this.sound.get('credits_song') || this.sound.add('credits_song');          // (the arrival film already started it)
        if(!this.music.isPlaying){
            this.music.play({loop: true, volume: 0});
            this.tweens.add({targets: this.music, volume: SAVE.data.musicVolume, duration: 2500});
        }
        this.events.once('shutdown', () => this.music.stop());

        this.fast = false;
        var kb = this.input.keyboard;
        this.keyDown = false;
        kb.on('keydown-SPACE', () => { if(this.finished) this.next(); else this.keyDown = true; });
        kb.on('keyup-SPACE', () => { this.keyDown = false; });
        kb.on('keydown-ENTER', () => this.next());
        kb.on('keydown-ESC', () => this.next());
        // taps: skip right away (ignore the very first moments so a held fire button doesn't skip it)
        this.input.on('pointerup', () => { if(this.time.now - this.openedAt > 700) this.next(); });
        this.openedAt = this.time.now;
    }

    next(){
        if(this.leaving) return;
        if(!this.finished && this.time.now - this.openedAt < 700) return;
        this.leaving = true;
        this.scene.start("gameoverscene", {score: this.finalScore, win: true});
    }

    update(time, delta){
        var dt = delta / 1000, speed = this.keyDown ? 200 : 46;
        this.bg.tilePositionX += 0.15;
        this.stars.tilePositionX += 0.5;
        this.stars2.tilePositionX += 1.4;
        if(this.finished) return;
        this.box.y -= speed * dt;
        if(this.box.y <= this.endY){
            this.box.y = this.endY;
            this.finished = true;
            this.hint.setVisible(false);
            this.tweens.add({targets: this.done, alpha: 1, duration: 600, yoyo: true, repeat: -1});
        }
    }
}
