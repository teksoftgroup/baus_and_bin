// The collection of every planet you have discovered in Explorer mode.
class PlanetariumScene extends Phaser.Scene{
    constructor(){
        super("planetariumscene");
    }

    init(data){
        this.back = (data && data.back) || 'titlescene';
        this.page = 0;
        this.perPage = 12;
        this.leaving = false;
    }

    create(){
        this.music = playLoadingMusic(this);
        this.add.tileSprite(0, 0, config.width, config.height, 'background').setOrigin(0, 0).setScale(2);
        this.add.tileSprite(0, 0, config.width, config.height, 'star-background').setOrigin(0, 0).setAlpha(0.8);
        this.add.rectangle(0, 0, config.width, config.height, 0x000000, 0.35).setOrigin(0, 0);

        var ex = SAVE.data.explorer;
        this.seeds = ex.planets.slice().reverse();            // newest first
        this.pages = Math.max(1, Math.ceil((this.seeds.length + 1) / this.perPage));

        this.add.bitmapText(config.width / 2, 22, "pixelFont", "PLANETARIUM", 16).setOrigin(0.5, 0).setScale(3).setTint(0x7fe0ff);
        this.add.bitmapText(config.width / 2, 68, "pixelFont",
            this.seeds.length + " DISCOVERED     BEST " + ex.best.toFixed(1) + " LY     RUNS " + ex.runs, 16).setOrigin(0.5, 0).setScale(1.2);

        this.grid = this.add.container(0, 0);
        this.pageLabel = this.add.bitmapText(config.width / 2, config.height - 26, "pixelFont", "", 16).setOrigin(0.5, 1).setScale(1.3);
        this.leftArrow = uiButton(this, config.width / 2 - 110, config.height - 38, 64, 48, "<", null, {noInput: true, textScale: 2.2});
        this.rightArrow = uiButton(this, config.width / 2 + 110, config.height - 38, 64, 48, ">", null, {noInput: true, textScale: 2.2});
        uiButton(this, 80, config.height - 40, 120, 44, "BACK", null, {noInput: true, textScale: 1.6});

        this.backRect = new Phaser.Geom.Rectangle(20, config.height - 62, 120, 44);
        this.leftRect = new Phaser.Geom.Rectangle(config.width / 2 - 160, config.height - 70, 100, 60);
        this.rightRect = new Phaser.Geom.Rectangle(config.width / 2 + 60, config.height - 70, 100, 60);

        // one scene-wide tap listener (works on touch screens)
        this.input.on('pointerup', p => {
            if(this.backRect.contains(p.x, p.y)) this.close();
            else if(this.leftRect.contains(p.x, p.y)) this.turn(-1);
            else if(this.rightRect.contains(p.x, p.y)) this.turn(1);
        });
        var kb = this.input.keyboard;
        kb.on('keydown-LEFT', () => this.turn(-1));
        kb.on('keydown-RIGHT', () => this.turn(1));
        kb.on('keydown-ESC', () => this.close());
        kb.on('keydown-ENTER', () => this.close());
        kb.on('keydown-SPACE', () => this.close());

        this.render();
    }

    turn(d){
        var np = Phaser.Math.Clamp(this.page + d, 0, this.pages - 1);
        if(np === this.page) return;
        this.page = np;
        this.render();
    }

    render(){
        this.grid.removeAll(true);
        var cols = 4, cw = 190, ch = 132, x0 = (config.width - cols * cw) / 2 + cw / 2, y0 = 108;
        var start = this.page * this.perPage;
        for(var i = 0; i < this.perPage; i++){
            var idx = start + i, cx = x0 + (i % cols) * cw, cy = y0 + Math.floor(i / cols) * ch;
            if(idx < this.seeds.length){
                var info = planetInfo(this.seeds[idx]), key = makePlanetTexture(this.textures, info.seed);
                var img = this.add.image(cx, cy + 42, key).setScale(1.4);
                if(info.glow) this.tweens.add({targets: img, alpha: 0.7, duration: 600, yoyo: true, repeat: -1});
                this.grid.add(img);
                this.grid.add(this.add.bitmapText(cx, cy + 92, "pixelFont", info.name, 16).setOrigin(0.5, 0).setScale(1.1));
                this.grid.add(this.add.bitmapText(cx, cy + 108, "pixelFont", info.rarityName, 16).setOrigin(0.5, 0).setScale(0.8).setTint(info.color));
            }
            else if(idx === this.seeds.length){            // the next one to find
                this.grid.add(this.add.circle(cx, cy + 42, 34, 0x14202e).setStrokeStyle(3, 0x3a4a5e));
                this.grid.add(this.add.bitmapText(cx, cy + 42, "pixelFont", "?", 16).setOrigin(0.5).setScale(3).setAlpha(0.7));
                this.grid.add(this.add.bitmapText(cx, cy + 92, "pixelFont", "UNDISCOVERED", 16).setOrigin(0.5, 0).setScale(0.9).setAlpha(0.6));
            }
        }
        if(this.seeds.length === 0)
            this.grid.add(this.add.bitmapText(config.width / 2, 300, "pixelFont", "NO PLANETS YET. TRY EXPLORER MODE AND\nFLY CLOSE TO EACH ? PLANET TO SCAN IT!", 16)
                .setOrigin(0.5).setScale(1.4).setCenterAlign().setAlpha(0.9));
        this.pageLabel.text = "PAGE " + (this.page + 1) + " / " + this.pages;
        this.leftArrow.setVisible(this.page > 0);
        this.rightArrow.setVisible(this.page < this.pages - 1);
    }

    close(){
        if(this.leaving) return;
        this.leaving = true;
        this.scene.start(this.back);
    }
}
