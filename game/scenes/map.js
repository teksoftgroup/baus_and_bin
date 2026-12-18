// The journey map: Earth at the bottom-left, a dotted path through the four stages, Earth 2.0 at the end.
//  mode 'start'  : at the beginning of a run. Pick the stage to start from (the ones you unlocked) and go.
//  mode 'travel' : shown on top of the paused game after a level. The ship flies to the next planet.
class MapScene extends Phaser.Scene{
    constructor(){
        super("mapscene");
    }

    init(data){
        this.mode = data.mode;
        this.parentKey = data.parent;
        this.from = data.from;               // level just cleared (travel mode)
        this.to = data.to;                   // next level index, or LEVELS.length when arriving at Earth 2.0
        this.maxLevel = SAVE.maxPlayableLevel();     // farthest level you may pick (start mode)
        this.choice = SAVE.nextLevel();              // level to play (start mode): the next one you haven't cleared
        this.view = !!data.view;                     // opened from the pause menu: just look at the map, then close
        this.current = 0;
        if(this.view){ this.current = this.choice = this.maxLevel = Phaser.Math.Clamp(data.current | 0, 0, LEVELS.length - 1); }     // you may go back to any earlier level
        this.busy = false;
        this.leaving = false;        // scenes are reused, so reset every visit
        this.ring = null;
    }

    // ---------- helpers ----------
    // the map points in order: Earth, 12 levels, Earth 2.0
    pointAt(i){
        var L = MAP_LAYOUT;
        if(i <= 0) return L.earth;
        if(i > LEVELS.length) return L.earth2;
        return L.nodes[i - 1];
    }

    // how many levels are behind the ship
    doneCount(){
        return this.mode === 'start' ? this.choice : this.from + 1;
    }

    create(){
        centerMenu(this);
        this.openedAt = this.time.now;
        this.flySound = this.sound.add('mapfly-sound');
        if(this.mode === 'travel') this.cameras.main.fadeIn(700, 255, 255, 255);      // coming out of hyperdrive
        this.add.tileSprite(0, 0, MENU_W, config.height, 'background').setOrigin(0, 0).setScale(2);
        this.add.tileSprite(0, 0, MENU_W, config.height, 'star-background').setOrigin(0, 0).setAlpha(0.8);
        this.add.rectangle(0, 0, MENU_W, config.height, 0x000000, 0.45).setOrigin(0, 0);

        this.gfx = this.add.graphics();
        this.drawRegions();
        this.pathGfx = this.add.graphics();
        this.nodeLayer = this.add.container(0, 0);
        this.markers = this.add.container(0, 0);

        this.add.bitmapText(MAP_LAYOUT.earth2.x, MAP_LAYOUT.earth2.y + 62, "pixelFont", LIGHT_YEARS + " LIGHT YEARS", 16)
            .setOrigin(0.5, 0).setScale(0.75).setAlpha(0.85).setTint(0x7fffd4);
        this.createPanel();
        this.createShip();
        this.refresh();

        var kb = this.input.keyboard;
        if(this.view){ kb.on('keydown-ESC', () => this.closeView()); kb.on('keydown-BACKSPACE', () => this.closeView()); kb.on('keydown-M', () => this.closeView()); }
        kb.on('keydown-LEFT',  () => this.pickStage(-1));
        kb.on('keydown-RIGHT', () => this.pickStage(1));
        kb.on('keydown-ENTER', () => this.go());
        kb.on('keydown-SPACE', () => this.go());

        if(this.mode === 'travel') this.travel();
    }

    // ---------- the coloured regions (one per stage) ----------
    drawRegions(){
        STAGES.forEach((st, si) => {
            var pts = [];
            for(var l = 0; l < 3; l++) pts.push(MAP_LAYOUT.nodes[si * 3 + l]);
            var minX = Math.min(...pts.map(p => p.x)), maxX = Math.max(...pts.map(p => p.x));
            var minY = Math.min(...pts.map(p => p.y)), maxY = Math.max(...pts.map(p => p.y));
            var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
            var rx = Math.max(115, (maxX - minX) / 2 + 75), ry = Math.max(80, (maxY - minY) / 2 + 62);
            var poly = [];
            for(var a = 0; a < 40; a++){
                var t = a / 40 * Math.PI * 2, w = 1 + 0.07 * Math.sin(3 * t + si) + 0.05 * Math.sin(5 * t + si * 2);
                poly.push({x: cx + Math.cos(t) * rx * w, y: cy + Math.sin(t) * ry * w});
            }
            this.gfx.fillStyle(st.color, 0.18).fillPoints(poly, true);
            this.gfx.lineStyle(3, st.color, 0.85).strokePoints(poly, true, true);
            this.add.bitmapText(cx, cy - ry + 10, "pixelFont", st.name, 16).setOrigin(0.5, 0).setScale(1.6).setTint(st.color);
        });
    }

    // ---------- dots, planets, stars (redrawn whenever the choice changes) ----------
    refresh(){
        var done = this.doneCount(), total = LEVELS.length;
        var g = this.pathGfx;
        g.clear();

        // dotted path
        for(var i = 0; i <= total; i++){
            var a = this.pointAt(i), b = this.pointAt(i + 1);
            var len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.floor(len / 14);
            var passed = i < done;                                  // segment already flown
            g.fillStyle(passed ? 0xf1c40f : 0xffffff, passed ? 1 : 0.55);
            for(var k = 1; k < n; k++)
                g.fillCircle(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n, passed ? 3 : 2.4);
        }

        // planets
        this.nodeLayer.removeAll(true);
        var add = (obj) => this.nodeLayer.add(obj);
        var earth = MAP_LAYOUT.earth, e2 = MAP_LAYOUT.earth2;
        add(this.add.image(earth.x, earth.y, 'planets', 0).setScale(0.8));
        add(this.add.bitmapText(earth.x, earth.y + 38, "pixelFont", "EARTH", 16).setOrigin(0.5, 0).setScale(1.1));
        var home = this.add.image(e2.x, e2.y, 'planets', 9).setScale(1.05);
        add(home);
        this.tweens.add({targets: home, scale: 1.15, duration: 900, yoyo: true, repeat: -1});
        add(this.add.bitmapText(e2.x, e2.y + 46, "pixelFont", "EARTH 2.0", 16).setOrigin(0.5, 0).setScale(1.3).setTint(0x7fffd4));

        LEVELS.forEach((lv, li) => {
            var p = MAP_LAYOUT.nodes[li], boss = !!lv.boss, cleared = li < done;
            var frame = boss ? 11 : lv.stage.planets[lv.levelInStage % lv.stage.planets.length];
            var img = this.add.image(p.x, p.y, 'planets', frame).setScale(boss ? 0.68 : 0.52).setAlpha(cleared || (SAVE.data.stars[li] || 0) > 0 ? 1 : 0.7);
            add(img);
            var stars = SAVE.data.stars[li] || 0;
            if(cleared && stars === 0) stars = 1;
            if(stars){
                for(var s = 0; s < 3; s++)
                    add(this.add.star(p.x + (s - 1) * 15, p.y + (boss ? 40 : 30), 5, 2.6, 6.5, s < stars ? 0xf1c40f : 0x3a3a3a)
                        .setStrokeStyle(1, 0x000000));
            }
        });
    }

    // ---------- the ship that shows where you are ----------
    createShip(){
        var tex = PILOTS[SAVE.data.pilot].ship;
        var p = this.pointAt(this.mode === 'start' ? this.choice + 1 : this.from + 1);       // start mode: on the circled planet
        this.ship = this.add.image(p.x, p.y - 36, tex, 0).setScale(0.4).setDepth(5);
        this.bob = this.tweens.add({targets: this.ship, y: '+=6', duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'});
        this.ring = this.add.circle(0, 0, 30).setStrokeStyle(3, 0xf1c40f).setDepth(4);
        this.tweens.add({targets: this.ring, scale: 1.25, alpha: 0.3, duration: 800, yoyo: true, repeat: -1});
        this.placeRing();
    }

    // the ring marks the planet you are about to play
    placeRing(){
        if(!this.ring) return;
        var idx = this.mode === 'start' ? this.choice + 1 : (this.to + 1);
        var p = this.pointAt(idx);
        this.ring.setPosition(p.x, p.y);
    }

    // ship flies from the cleared level to the next planet
    travel(){
        this.busy = true;
        var a = this.pointAt(this.from + 1), b = this.pointAt(this.to + 1);
        var ang = Math.atan2(b.y - a.y, b.x - a.x), left = Math.abs(ang) > Math.PI / 2;
        this.bob.stop();
        this.ship.setPosition(a.x, a.y - 30).setRotation(left ? ang - Math.PI : ang).setFlipX(left);
        var T = 2300;
        // safety net: if the flight does not finish by itself, put the rocket on its planet and let the player continue
        this.time.delayedCall(800 + T + 2500, () => {
            if(!this.busy) return;
            console.error('The map flight did not finish; skipping it.');
            this.tweens.killTweensOf(this.ship);
            this.ship.setPosition(b.x, b.y - 30).setRotation(0).setFlipX(false);
            this.busy = false;
            this.refresh();
            this.updatePanel();
        });
        this.time.delayedCall(800, () => {
            playSfx(this.flySound, 0.7);
            // sparks behind the rocket while it flies
            var trail = this.time.addEvent({delay: 35, loop: true, callback: () => {
                var d = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI;
                var dot = this.add.circle(this.ship.x + Math.cos(d) * 22 + Phaser.Math.Between(-3, 3), this.ship.y + Math.sin(d) * 22 + Phaser.Math.Between(-3, 3),
                    Phaser.Math.Between(2, 4), Phaser.Math.RND.pick([0xf1c40f, 0xe67e22, 0xffffff])).setDepth(4);
                this.tweens.add({targets: dot, alpha: 0, scale: 0.2, duration: 450, onComplete: () => dot.destroy()});
            }});
            this.tweens.add({
                targets: this.ship, x: b.x, y: b.y - 30, duration: T, ease: 'Sine.easeInOut',
                onComplete: () => {
                    trail.remove(false);
                    this.ship.setRotation(0).setFlipX(false);
                    this.bob = this.tweens.add({targets: this.ship, y: '+=6', duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'});
                    this.busy = false;
                    this.refresh();
                    this.updatePanel();
                }
            });
        });
        this.refresh();
    }

    // ---------- the text panel ----------
    createPanel(){
        var x = 12, y = 12, w = 318, h = 170;
        this.panel = this.add.graphics().setDepth(6);
        this.panel.fillStyle(0x000000, 0.78).fillRoundedRect(x, y, w, h, 12);
        this.panelBorder = this.add.graphics().setDepth(6);
        this.t1 = this.add.bitmapText(x + w / 2, y + 12, "pixelFont", "", 16).setOrigin(0.5, 0).setScale(1.35).setDepth(7);
        this.t2 = this.add.bitmapText(x + w / 2, y + 38, "pixelFont", "", 16).setOrigin(0.5, 0).setScale(1.0).setMaxWidth(w * 0.9).setDepth(7);
        this.t3 = this.add.bitmapText(x + 14, y + 58, "pixelFont", "", 16).setScale(0.9).setDepth(7).setMaxWidth(w * 0.84 / 0.9);
        this.hint = this.add.bitmapText(x + w / 2, y + h - 12, "pixelFont", "", 16).setOrigin(0.5, 1).setScale(0.9).setDepth(7).setAlpha(0.85);

        // START / CONTINUE button and the stage arrows: stone buttons that are only drawn here (taps are handled below)
        var by = y + h - 48;
        this.btnUi = uiButton(this, x + w / 2, by, 130, 50, "", null, {noInput: true, depth: 6, textScale: 1.4});
        this.left = uiButton(this, x + 30, by, 46, 50, "<", null, {noInput: true, depth: 6, textScale: 2.2});
        this.right = uiButton(this, x + w - 30, by, 46, 50, ">", null, {noInput: true, depth: 6, textScale: 2.2});

        // back to the title (only when picking a level at the start of a run)
        if(this.mode === 'start' && !this.view){
            this.titleRect = new Phaser.Geom.Rectangle(344, 14, 120, 44);          // just right of the text panel (Earth 2.0 is in the top-right corner)
            uiButton(this, 344 + 60, 14 + 22, 120, 44, "TITLE", null, {noInput: true, depth: 6, textScale: 1.3});
            this.input.keyboard.on('keydown-ESC', () => this.toTitle());
            this.input.keyboard.on('keydown-BACKSPACE', () => this.toTitle());
        }

        // Taps are handled with ONE scene-wide listener (the same way the story screen does, which works on iPad)
        // instead of tap zones. The arrows are checked by position; any other tap starts / continues.
        this.leftRect = new Phaser.Geom.Rectangle(x, by - 34, 62, 68);
        this.rightRect = new Phaser.Geom.Rectangle(x + w - 62, by - 34, 62, 68);
        this.input.on('pointerup', (p) => {
            if(this.leaving || this.busy || this.time.now - this.openedAt < 600) return;
            if(this.mode === 'start'){
                if(this.titleRect && this.titleRect.contains(p.x - MENU_X, p.y)) return this.toTitle();
                // tapping a planet you may play selects it
                var mx = p.x - MENU_X;
                for(var li = 0; li <= this.maxLevel; li++){
                    var np = MAP_LAYOUT.nodes[li];
                    if(Math.hypot(mx - np.x, p.y - np.y) < 30){ if(li !== this.choice) return this.pickLevel(li); break; }
                }
                if(this.left.img.visible && this.leftRect.contains((p.x - MENU_X), p.y)) return this.pickStage(-1);
                if(this.right.img.visible && this.rightRect.contains((p.x - MENU_X), p.y)) return this.pickStage(1);
            }
            this.go();
        });
        this.updatePanel();
    }

    updatePanel(){
        var st, lv, story = "";
        var total = LEVELS.length;
        var showArrows = this.mode === 'start' && this.maxLevel > 0;
        var canLeft = showArrows && this.choice > 0, canRight = showArrows && this.choice < this.maxLevel;
        this.left.setVisible(canLeft); this.right.setVisible(canRight);

        if(this.mode === 'start'){
            lv = LEVELS[this.choice]; st = lv.stage;
            var got = SAVE.data.stars[this.choice] || 0;
            this.t1.text = "STAGE " + (lv.stageIndex + 1) + "-" + (lv.levelInStage + 1) + ": " + st.name;
            this.t2.text = lv.name;
            story = got
                ? (got >= 3 ? "CLEARED WITH 3 STARS!  REPLAY IT JUST FOR FUN." : "CLEARED WITH " + got + " OF 3 STARS.  REPLAY IT WITHOUT LOSING A LIFE FOR 3 STARS!")
                : (lv.levelInStage === 0 ? st.story : "THE JOURNEY CONTINUES...") + "  EARTH 2.0 IS " + Math.round(LIGHT_YEARS * (LEVELS.length - this.choice) / LEVELS.length) + " LIGHT YEARS AWAY.";
            this.btnUi.setLabel(this.view ? (this.choice === this.current ? "BACK" : "PLAY") : (got ? "REPLAY" : "START"));
            this.btnUi.setVisible(true);
            if(this.view){
                var here = this.choice === this.current;
                story = here ? "YOU ARE HERE.  EARTH 2.0 IS " + Math.round(LIGHT_YEARS * (LEVELS.length - this.choice) / LEVELS.length) + " LIGHT YEARS AWAY."
                             : "PLAYING THIS LEVEL ENDS YOUR CURRENT RUN.";
                this.hint.text = IS_TOUCH ? "TAP < > OR A PLANET TO PICK A LEVEL" : (here ? "LEFT/RIGHT PICK A LEVEL   ENTER OR ESC BACK" : "LEFT/RIGHT PICK A LEVEL   ENTER PLAY   ESC BACK");
            }
            else this.hint.text = showArrows ? (IS_TOUCH ? "TAP < > OR A PLANET TO PICK A LEVEL" : "LEFT/RIGHT PICK A LEVEL   ENTER START") : (IS_TOUCH ? "" : "PRESS ENTER");
        }
        else{
            var cleared = LEVELS[this.from], arrived = this.to >= total;
            if(arrived){
                this.t1.text = "YOU ARRIVED!";
                this.t2.text = "EARTH 2.0";
                story = STORY_END[1];
            }
            else{
                lv = LEVELS[this.to]; st = lv.stage;
                this.t1.text = cleared.boss ? "STAGE " + (cleared.stageIndex + 1) + " CLEAR!" : "LEVEL CLEAR!";
                this.t2.text = "NEXT: " + lv.name;
                story = lv.levelInStage === 0 ? st.story : (lv.boss ? "A BOSS IS WAITING AHEAD. GET READY!" : "KEEP GOING!");
            }
                        story += arrived ? "" : "  EARTH 2.0 IS STILL " + Math.round(LIGHT_YEARS * (total - this.to) / total) + " LIGHT YEARS AWAY.";
            this.btnUi.setLabel(this.busy ? "" : "CONTINUE");
            this.btnUi.setVisible(!this.busy);
            this.hint.text = IS_TOUCH ? "" : (this.busy ? "" : "PRESS SPACE");
        }
        this.t3.text = story;
        var col = (lv && lv.stage.color) || 0x7fffd4;
        this.t1.setTint(this.mode === 'travel' ? 0x2ecc71 : col);
        this.panelBorder.clear().lineStyle(3, col, 0.9).strokeRoundedRect(12, 12, 318, 170, 12);
        if(this.mode === 'start') this.placeRing();
    }

    pickStage(d){ this.pickLevel(this.choice + d); }

    pickLevel(level){
        if(this.mode !== 'start' || this.busy || this.leaving) return;
        var c = Phaser.Math.Clamp(level, 0, this.maxLevel);
        if(c === this.choice) return;
        this.choice = c;
        var p = this.pointAt(c + 1);
        // stop the hover while the ship moves, or the two animations fight over the height
        this.bob.stop(); this.tweens.killTweensOf(this.ship);
        this.tweens.add({targets: this.ship, x: p.x, y: p.y - 36, duration: 350, ease: 'Sine.easeInOut',
            onComplete: () => { this.bob = this.tweens.add({targets: this.ship, y: '+=6', duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'}); }});
        this.refresh();
        this.updatePanel();
    }

    toTitle(){
        if(this.leaving || this.busy || this.mode !== 'start' || this.view) return;
        this.leaving = true;
        this.scene.start('titlescene');
    }

    // close the map and go back to whatever opened it (the game, or the pause menu)
    closeView(){
        if(this.leaving) return;
        this.leaving = true;
        this.scene.stop();
        this.scene.resume(this.parentKey);
    }

    go(){
        if(this.busy || this.leaving) return;
        this.leaving = true;
        if(this.view){
            if(this.choice === this.current){ this.leaving = false; return this.closeView(); }
            // go back to an earlier level: the current run is abandoned
            SAVE.write();
            var lv = this.choice;
            this.scene.stop('optionsscene');
            this.scene.stop('gamescene');
            this.scene.start('gamescene', {startIndex: lv, replay: (SAVE.data.stars[lv] || 0) > 0});
            return;
        }
        if(this.mode === 'start'){
            // a level you already cleared is replayed on its own (for the stars), then you come back here
            this.scene.start('gamescene', {startIndex: this.choice, replay: (SAVE.data.stars[this.choice] || 0) > 0});
        }
        else{
            this.scene.stop();
            this.scene.resume(this.parentKey);
            this.scene.get(this.parentKey).events.emit('mapclosed');
        }
    }
}
