// Choose Baus or Bin before a run. Also the way into the shop between runs.
class PilotScene extends Phaser.Scene{
    constructor(){
        super("pilotscene");
    }

    create(){
        centerMenu(this);
        this.picked = SAVE.data.pilot;
        this.starting = false;

        this.add.tileSprite(0, 0, MENU_W, config.height, 'background').setOrigin(0, 0).setScale(2);
        this.add.tileSprite(0, 0, MENU_W, config.height, 'star-background').setOrigin(0, 0);

        this.add.bitmapText(MENU_W/2, 30, "pixelFont", "CHOOSE YOUR PILOT", 16).setOrigin(0.5, 0).setScale(3);
        this.infoText = this.add.bitmapText(MENU_W/2, 80, "pixelFont", "", 16).setOrigin(0.5, 0).setScale(1.4);

        this.gfx = this.add.graphics();
        this.cards = {};
        var keys = Object.keys(PILOTS);
        keys.forEach((key, i) => {
            var p = PILOTS[key], cx = MENU_W * (i === 0 ? 0.27 : 0.73), cy = 330;
            this.add.image(cx, cy - 120, p.portrait).setScale(1);
            this.add.bitmapText(cx, cy - 10, "pixelFont", p.name, 16).setOrigin(0.5, 0).setScale(2.4);
            this.add.sprite(cx, cy + 50, p.ship, 0).setScale(0.6);
            p.lines.forEach((line, n) => {
                this.add.bitmapText(cx, cy + 90 + n * 24, "pixelFont", line, 16).setOrigin(0.5, 0).setScale(n === 0 ? 1.5 : 1.2)
                    .setTint(n === 0 ? 0xf1c40f : 0xffffff);
            });
            var zone = this.add.zone(cx - 180, 100, 360, 440).setOrigin(0, 0).setInteractive({useHandCursor: true});
            zone.on('pointerdown', () => { this.picked = key; this.start(); });
            zone.on('pointerover', () => { this.picked = key; this.render(); });
            this.cards[key] = cx;
        });

        uiButton(this, 80, 552, 124, 44, "BACK", () => this.back(), {textScale: 1.5});
        uiButton(this, MENU_W/2 + 210, 552, 300, 44, IS_TOUCH ? "UPGRADE SHOP" : "U = UPGRADE SHOP", () => this.openShop(), {textScale: 1.3});
        this.add.bitmapText(MENU_W/2 - 70, 540, "pixelFont", IS_TOUCH ? "TAP A PILOT TO START" : "LEFT/RIGHT + ENTER TO START", 16)
            .setOrigin(0.5, 0).setScale(1.2);

        var kb = this.input.keyboard;
        kb.on('keydown-LEFT',  () => { this.picked = 'baus'; this.render(); });
        kb.on('keydown-RIGHT', () => { this.picked = 'bin'; this.render(); });
        kb.on('keydown-ENTER', () => this.start());
        kb.on('keydown-U',     () => this.openShop());
        kb.on('keydown-ESC',   () => this.back());
        kb.on('keydown-BACKSPACE', () => this.back());

        this.selectionSound = this.sound.add('selection_sound');
        // the pilot screen has its own music; it stops when you leave (it keeps playing under the upgrade shop)
        this.music = playLoadingMusic(this);
        this.events.on('resume', () => this.render());
        this.render();
    }

    render(){
        this.gfx.clear();
        var cx = this.cards[this.picked];
        this.gfx.lineStyle(4, 0xf1c40f, 1).strokeRoundedRect(cx - 170, 100, 340, 440, 14);
        this.infoText.text = "ENERGY " + SAVE.data.coins + "    HIGH SCORE " + zeroPad(SAVE.data.highScore, 8) + "    KILLS " + SAVE.data.kills;
    }

    // back to the title page
    back(){
        if(this.starting) return;
        this.starting = true;
        this.scene.start('titlescene');
    }

    openShop(){
        this.scene.pause();
        this.scene.launch('shopscene', {parent: 'pilotscene'});
    }

    start(){
        if(this.starting) return;
        this.starting = true;
        SAVE.data.pilot = this.picked;
        SAVE.write();
        playSfx(this.selectionSound);
        if(RUN_MODE === 'explorer') this.scene.start('gamescene', {mode: 'explorer'});
        else this.scene.start(SAVE.data.introSeen ? 'mapscene' : 'storyscene', {mode: 'start'});
    }
}
