class TitleScene extends Phaser.Scene{
    constructor(){
        super("titlescene");
    }

    create(){
        centerMenu(this);
        this.starting = false;          // scenes are reused: without this the buttons stopped working after coming back to the title
        this.background = this.add.tileSprite(0,0, MENU_W, config.height, 'background');
        this.background.setOrigin(0,0);
        this.background.setScale(2);

        this.otherbackground = this.add.tileSprite(0,0,MENU_W, config.height,"star-background");
        this.otherbackground.setOrigin(0,0);

        this.selectionSound = this.sound.add('selection_sound');
        this.music = this.sound.add("title_song");
        this.music.play({volume: SAVE.data.musicVolume});

        this.createTitleMenu();

        this.events.once('shutdown', () => this.music.stop());
    }

    createTitleMenu(){
        this.add.image(MENU_W /2, config.height * 0.20, 'main-title').setScale(1.8);

        var W = MENU_W, H = config.height, cx = W / 2;

        // the three main buttons (stone style, see game/systems/ui.js)
        var play = uiButton(this, cx, H * 0.49, 330, 72, "PLAY", () => this.startGame(), {textScale: 2.4, onHover: () => this.select(0)});
        var ex   = uiButton(this, cx, H * 0.635, 330, 72, "EXPLORER MODE", () => this.startExplorer(), {textScale: 2.1, onHover: () => this.select(1)});
        var opt  = uiButton(this, cx, H * 0.77, 330, 56, "OPTIONS", () => this.openOptions(), {textScale: 1.9, onHover: () => this.select(2)});
        this.createDifficulty(cx, H);
        this.input.keyboard.on('keydown-E', () => this.startExplorer());
        this.input.keyboard.on('keydown-O', () => this.openOptions());

        // the collection of discovered planets: a stone button with a small ringed planet, bottom right
        var plBtn = uiButton(this, W - 14 - 125, H - 14 - 24, 250, 48, "PLANETARIUM " + SAVE.data.explorer.planets.length, () => this.openPlanetarium(), {textScale: 1.15, textDx: 24});
        var plIcon = this.add.image(plBtn.img.x - 98, plBtn.img.y - 2, 'planets', 3).setScale(0.5).setDepth(9);
        this.tweens.add({targets: plIcon, y: plIcon.y - 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'});
        this.input.keyboard.on('keydown-L', () => this.openPlanetarium());
        this.done = SAVE.storyDone();          // Explorer and its collections open after the story is finished
        // the star chart: real places in space, found by flying far in Explorer
        var elBtn = uiButton(this, W - 14 - 250 - 8 - 85, H - 14 - 24, 170, 48, "ELEMENTS " + SAVE.data.explorer.elements.length, () => this.openElements(), {textScale: 1.1, textDx: 18});
        var chBtn = uiButton(this, W - 14 - 250 - 8 - 170 - 8 - 85, H - 14 - 24, 170, 48, "STAR CHART", () => this.openChart(), {textScale: 1.1, textDx: 18});
        var bdBtn = uiButton(this, 14 + 75, H - 14 - 24, 150, 48, "BADGES " + Badges.count(), () => this.openBadges(), {textScale: 1.1, textDx: 18});
        this.buttonIcon(elBtn, 'element'); this.buttonIcon(chBtn, 'star'); this.buttonIcon(bdBtn, 'medal');
        if(!this.done){
            [ex, plBtn, elBtn, chBtn].forEach(b => b.setEnabled(false));
            [plIcon].concat(this.iconParts.slice(0, 2).reduce((a, p) => a.concat(p), [])).forEach(o => o.setAlpha(0.35));
            this.tweens.killTweensOf(plIcon); plIcon.y = plBtn.img.y - 2;
        }
        this.input.keyboard.on('keydown-B', () => this.openBadges());

        this.createFullscreenHint();

        // Keyboard menu: UP / DOWN (or W / S) move between PLAY, EXPLORER and OPTIONS, ENTER / SPACE choose.
        // (E, O and L still jump straight to Explorer, Options and the Planetarium.)
        this.menu = [
            {btn: play, obj: play.img, w: play.w, action: () => this.startGame()},
            {btn: ex,   obj: ex.img,   w: ex.w,   action: () => this.startExplorer()},
            {btn: opt,  obj: opt.img,  w: opt.w,  action: () => this.openOptions()}
        ];
        this.selected = 0;
        this.leftArrow = this.add.bitmapText(0, 0, "pixelFont", ">", 16).setOrigin(0.5).setScale(3.5).setTint(0xf1c40f);
        this.rightArrow = this.add.bitmapText(0, 0, "pixelFont", "<", 16).setOrigin(0.5).setScale(3.5).setTint(0xf1c40f);
        this.select(0, true);
        if(!IS_TOUCH)
            this.add.bitmapText(cx, H * 0.865, "pixelFont", this.done ? "UP / DOWN + ENTER   LEFT / RIGHT = DIFFICULTY   E = EXPLORER" : "FINISH THE STORY TO UNLOCK EXPLORER", 16).setOrigin(0.5, 0).setScale(1).setAlpha(0.6);

        var kb = this.input.keyboard;
        kb.on('keydown-UP',   () => this.select(this.selected - 1));
        kb.on('keydown-W',    () => this.select(this.selected - 1));
        kb.on('keydown-DOWN', () => this.select(this.selected + 1));
        kb.on('keydown-S',    () => this.select(this.selected + 1));
        kb.on('keydown-ENTER', () => this.menu[this.selected].action());
        kb.on('keydown-SPACE', () => this.menu[this.selected].action());
    }

    // EASY / MEDIUM / HARD for the story, just above PLAY (LEFT / RIGHT also change it)
    createDifficulty(cx, H){
        var y = H * 0.372, bw = 112, gap = 8, x0 = cx - (3 * bw + 2 * gap) / 2 + bw / 2;
        this.diffBtns = DIFFICULTY_ORDER.map((key, i) => {
            var d = DIFFICULTIES[key];
            var b = uiButton(this, x0 + i * (bw + gap), y, bw, 38, d.name, () => this.setDifficulty(key), {textScale: 1.2});
            return b;
        });
        this.diffTip = this.add.bitmapText(cx, y - 24, "pixelFont", "", 16).setOrigin(0.5, 1).setScale(0.8).setAlpha(0.9);
        this.setDifficulty(difficultyKey(), true);
        var step = d => { var i = DIFFICULTY_ORDER.indexOf(difficultyKey()) + d; if(i >= 0 && i < 3) this.setDifficulty(DIFFICULTY_ORDER[i]); };
        this.input.keyboard.on('keydown-LEFT', () => step(-1));
        this.input.keyboard.on('keydown-RIGHT', () => step(1));
    }

    setDifficulty(key, silent){
        SAVE.data.difficulty = key;
        DIFFICULTY_ORDER.forEach((k, i) => {
            var b = this.diffBtns[i], d = DIFFICULTIES[k], on = k === key;
            b.setSelected(on);
            b.text.setTint(on ? d.dark : 0x2a2a2a);               // the chosen one is lit in its own (deeper) colour: green, gold, red
            b.shadow.setVisible(!on);                              // and it loses the light drop shadow, which made it hard to read
        });
        var d = DIFFICULTIES[key];
        this.diffTip.setText(d.tip).setTint(d.color);
        if(!silent){ playSfx(this.selectionSound, 0.15, 0, 1.6); SAVE.write(); }
    }

    // move the little arrows next to the chosen button and light it up
    select(i, silent){
        var n = (i + this.menu.length) % this.menu.length, dir = i < this.selected ? -1 : 1;
        for(var guard = 0; guard < this.menu.length && this.menu[n].btn.enabled === false; guard++) n = (n + dir + this.menu.length) % this.menu.length;      // locked buttons are skipped
        if(n === this.selected && this.arrowY !== undefined) return;
        this.menu.forEach((m, k) => m.btn.setSelected(k === n));
        this.selected = n;
        var m = this.menu[n];
        this.arrowLeftX = m.obj.x - m.w / 2 - 34;
        this.arrowRightX = m.obj.x + m.w / 2 + 34;
        this.arrowY = m.obj.y;
        if(!silent) playSfx(this.selectionSound, 0.15, 0, 1.6);
    }

    // Fullscreen button where the browser allows it (computers, Android). iPads and iPhones only get
    // fullscreen when launched from the home screen, so tell people how.
    createFullscreenHint(){
        var fs = this.scale.fullscreen;
        if(fs.available && !IS_STANDALONE){
            var btn = this.add.bitmapText(14, config.height - 14, "pixelFont", IS_TOUCH ? "FULLSCREEN" : "F = FULLSCREEN", 16)
                .setOrigin(0, 1).setScale(1.5).setTint(0xf1c40f).setInteractive({useHandCursor: true});
            btn.on('pointerup', () => this.scale.toggleFullscreen());
            this.input.keyboard.on('keydown-F', () => this.scale.toggleFullscreen());
        }
        else if(IS_TOUCH && !IS_STANDALONE){
            this.add.bitmapText(MENU_W/2, config.height - 14, "pixelFont",
                "TIP: SHARE BUTTON, THEN ADD TO HOME SCREEN FOR FULLSCREEN", 16)
                .setOrigin(0.5, 1).setScale(1.1).setTint(0xf1c40f);
        }
    }

    openOptions(){
        this.scene.pause();
        this.scene.launch('optionsscene', {parent: 'titlescene', mode: 'menu'});
    }

    startGame(){
        if(this.starting) return;
        this.starting = true;
        RUN_MODE = 'story';
        playSfx(this.selectionSound);
        this.scene.start("pilotscene");
    }

    startExplorer(){
        if(this.starting || !this.done) return;
        this.starting = true;
        RUN_MODE = 'explorer';
        playSfx(this.selectionSound);
        this.scene.start("pilotscene");
    }

    // a small drawn icon at the left end of a stone button (like the planet on the planetarium button)
    buttonIcon(btn, kind){
        var x = btn.img.x - btn.w / 2 + 26, y = btn.img.y - 2, g, parts = [];
        if(kind === 'star'){
            parts.push(this.add.star(x, y, 5, 5, 12, 0xffd84a).setStrokeStyle(2, 0x6b4a00));
            parts.push(this.add.star(x + 12, y - 10, 4, 1.5, 4.5, 0xffffff));
        } else if(kind === 'medal'){
            g = this.add.graphics();
            g.fillStyle(0xd23a3a, 1); g.fillTriangle(x - 9, y - 14, x - 1, y - 14, x - 3, y + 2); g.fillTriangle(x + 9, y - 14, x + 1, y - 14, x + 3, y + 2);
            parts.push(g);
            parts.push(this.add.circle(x, y + 5, 10, 0xf1c40f).setStrokeStyle(2, 0x7a5200));
            parts.push(this.add.star(x, y + 5, 5, 2.5, 6, 0xfff4b0));
        } else {
            parts.push(this.add.rectangle(x, y, 26, 26, 0x3aa0d8).setStrokeStyle(2, 0x0d3f5c));
            parts.push(this.add.bitmapText(x, y + 1, 'pixelFont', "Au", 16).setOrigin(0.5).setScale(0.9).setTint(0xffffff));
        }
        parts.forEach(o => o.setDepth(9));
        this.iconParts = (this.iconParts || []).concat([parts]);
        if(SAVE.storyDone()) this.tweens.add({targets: parts, y: '-=3', duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'});
    }

    openElements(){
        if(this.starting || !this.done) return;
        this.starting = true;
        this.scene.start('elementsscene', {back: 'titlescene'});
    }

    openBadges(){
        if(this.starting) return;
        this.starting = true;
        this.scene.start('badgesscene', {back: 'titlescene'});
    }

    openChart(){
        if(this.starting || !this.done) return;
        this.starting = true;
        this.scene.start('chartscene', {back: 'titlescene'});
    }

    openPlanetarium(){
        if(this.starting || !this.done) return;
        this.starting = true;
        playSfx(this.selectionSound);
        this.scene.start("planetariumscene", {back: 'titlescene'});
    }

    update(time){
        if(this.arrowY !== undefined){                 // the arrows bob toward the selected button
            var bob = Math.sin(time / 140) * 5;
            this.leftArrow.setPosition(this.arrowLeftX + bob, this.arrowY);
            this.rightArrow.setPosition(this.arrowRightX - bob, this.arrowY);
        }
        this.background.tilePositionX += 0.05;
        this.otherbackground.tilePositionX += 0.02;
    }
}
