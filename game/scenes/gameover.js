class GameOverScene extends Phaser.Scene{
    constructor(){
        super("gameoverscene");
    }

    init(data){
        this.explorer = data.explorer || null;          // set in Explorer mode: {ly, best, newBest, discovered}
        this.finalScore = data.score || 0;
        this.won = !!data.win;
        this.newRecord = this.finalScore > SAVE.data.highScore;
        if(this.newRecord){
            SAVE.data.highScore = this.finalScore;
            SAVE.write();
        }
    }

    // ----- the result screen of an Explorer run -----
    createExplorer(){
        var W = MENU_W, H = config.height, r = this.explorer;
        this.add.bitmapText(W / 2, H * 0.08, "pixelFont", "RUN OVER", 16).setOrigin(0.5).setScale(3.5);
        this.add.bitmapText(W / 2, H * 0.20, "pixelFont", "YOU TRAVELED", 16).setOrigin(0.5).setScale(1.4);
        this.add.bitmapText(W / 2, H * 0.29, "pixelFont", r.ly.toFixed(1) + " LY", 16).setOrigin(0.5).setScale(6).setTint(0x7fe0ff);
        var best = this.add.bitmapText(W / 2, H * 0.40, "pixelFont", r.newBest ? "NEW BEST DISTANCE!" : "BEST " + r.best.toFixed(1) + " LY", 16)
            .setOrigin(0.5).setScale(1.8).setTint(r.newBest ? 0xf1c40f : 0xffffff);
        if(r.newBest) this.tweens.add({targets: best, scale: 2.2, duration: 400, yoyo: true, repeat: -1});

        // planets found this run
        var n = r.discovered.length;
        this.add.bitmapText(W / 2, H * 0.50, "pixelFont", n ? "PLANETS DISCOVERED: " + n : "NO PLANETS THIS TIME. FLY CLOSE TO THE ? NEXT TIME!", 16)
            .setOrigin(0.5).setScale(1.1);
        var shown = r.discovered.slice(0, 6), step = 100, x0 = W / 2 - (shown.length - 1) * step / 2;
        shown.forEach((seed, i) => {
            var info = planetInfo(seed), key = makePlanetTexture(this.textures, seed);
            this.add.image(x0 + i * step, H * 0.585, key).setScale(0.9);
            this.add.bitmapText(x0 + i * step, H * 0.585 + 34, "pixelFont", info.name, 16).setOrigin(0.5, 0).setScale(0.7).setTint(info.color);
        });

        // missions of this run
        var my = H * 0.70;
        this.add.bitmapText(W / 2, my, "pixelFont", "MISSIONS", 16).setOrigin(0.5).setScale(1.2).setTint(0x58d68d);
        (r.missions || []).forEach((m, i) => {
            this.add.bitmapText(W / 2, my + 22 + i * 20, "pixelFont",
                (m.done ? "DONE   " : "") + m.text + (m.done ? "   +" + m.reward : "   " + m.value + "/" + m.target), 16)
                .setOrigin(0.5).setScale(0.95).setTint(m.done ? 0x58d68d : 0xffffff).setAlpha(m.done ? 1 : 0.7);
        });
        var counts = {};
        (r.perks || []).forEach(k => counts[k] = (counts[k] || 0) + 1);
        var perkNames = Object.keys(counts).map(k => PERKS[k].name + (counts[k] > 1 ? " X" + counts[k] : ""));
        this.add.bitmapText(W / 2, H * 0.855, "pixelFont", perkNames.length ? "PERKS: " + perkNames.join(", ") : "", 16)
            .setOrigin(0.5).setScale(0.75).setAlpha(0.8).setMaxWidth(W * 0.95 / 0.75);
        this.add.bitmapText(W / 2, H * 0.89, "pixelFont", "SCORE " + zeroPad(this.finalScore, 8) + "     ENERGY " + SAVE.data.coins, 16).setOrigin(0.5).setScale(1).setAlpha(0.85);

        // buttons (stone style)
        var by = H * 0.945;
        uiButton(this, W / 2 - 150, by, 250, 52, "FLY AGAIN", null, {noInput: true, textScale: 1.9});
        uiButton(this, W / 2 + 150, by, 250, 52, "PLANETARIUM", null, {noInput: true, textScale: 1.5});
        var againRect = new Phaser.Geom.Rectangle(W / 2 - 275, by - 25, 250, 50), planetRect = new Phaser.Geom.Rectangle(W / 2 + 25, by - 25, 250, 50);
        var again = () => this.scene.start('gamescene', {mode: 'explorer'});
        var planets = () => this.scene.start('planetariumscene', {back: 'titlescene'});
        this.time.delayedCall(600, () => {                  // so a held fire button doesn't skip this screen
            this.input.keyboard.once('keydown-SPACE', again);
            this.input.keyboard.once('keydown-ENTER', again);
            this.input.keyboard.once('keydown-P', planets);
            this.input.keyboard.once('keydown-ESC', () => this.scene.start('titlescene'));
            this.input.on('pointerup', p => {
                if(againRect.contains((p.x - MENU_X), p.y)) again();
                else if(planetRect.contains((p.x - MENU_X), p.y)) planets();
            });
        });
    }

    create(){
        centerMenu(this);
        this.background = this.add.tileSprite(0,0, MENU_W, config.height, 'background');
        this.background.setOrigin(0,0);
        this.background.setScale(2);
        if(this.explorer) return this.createExplorer();

        this.add.bitmapText(MENU_W/2, config.height * 0.32, "pixelFont", this.won ? "YOU WIN!" : "GAME OVER", 16)
            .setOrigin(0.5).setScale(4);
        this.add.bitmapText(MENU_W/2, config.height * 0.50, "pixelFont", "SCORE " + zeroPad(this.finalScore, 8), 16)
            .setOrigin(0.5).setScale(2);

        this.add.bitmapText(MENU_W/2, config.height * 0.58, "pixelFont",
            this.newRecord ? "NEW HIGH SCORE!" : "HIGH SCORE " + zeroPad(SAVE.data.highScore, 8), 16)
            .setOrigin(0.5).setScale(1.6).setTint(this.newRecord ? 0xf1c40f : 0xffffff);
        this.add.bitmapText(MENU_W/2, config.height * 0.64, "pixelFont", "ENERGY " + SAVE.data.coins + " - SPEND IT IN THE SHOP", 16)
            .setOrigin(0.5).setScale(1.3);
        this.add.bitmapText(MENU_W/2, config.height * 0.69, "pixelFont", "ENEMIES DESTROYED " + SAVE.data.kills, 16)
            .setOrigin(0.5).setScale(1.1).setAlpha(0.8);

        if(this.won){
            STORY_END.forEach((line, i) => this.add.bitmapText(MENU_W/2, 70 + i * 26, "pixelFont", line, 16)
                .setOrigin(0.5).setScale(1.3).setTint(i === 0 ? 0xf1c40f : 0xffffff));
            this.add.image(MENU_W/2 - 70, config.height * 0.9, 'portrait_baus').setScale(0.7);
            this.add.image(MENU_W/2 + 70, config.height * 0.9, 'portrait_bin').setScale(0.7);
        }
        var prompt = this.add.bitmapText(MENU_W/2, config.height * 0.76, "pixelFont", "PRESS SPACE OR CLICK TO CONTINUE", 16)
            .setOrigin(0.5).setScale(1.5);
        this.tweens.add({targets: prompt, alpha: 0.2, duration: 600, yoyo: true, repeat: -1});

        // short delay so a held space bar from the game doesn't skip this screen
        this.time.delayedCall(600, () => {
            this.input.keyboard.once('keydown-SPACE', () => this.scene.start("pilotscene"));
            this.input.once('pointerup', () => this.scene.start("pilotscene"));
        });
    }
}
