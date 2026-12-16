// Upgrade shop. Opens on top of a paused scene (game or pilot select) and resumes it on close.
class ShopScene extends Phaser.Scene{
    constructor(){
        super("shopscene");
    }

    init(data){
        this.parentKey = data.parent;
        this.selected = 0;
        this.message = "";
    }

    create(){
        centerMenu(this);
        this.add.rectangle(0, 0, MENU_W, config.height, 0x000000, 0.95).setOrigin(0, 0);
        this.add.bitmapText(MENU_W/2, 40, "pixelFont", "UPGRADE SHOP", 16).setOrigin(0.5, 0).setScale(3);
        this.coinText = this.add.bitmapText(MENU_W/2, 100, "pixelFont", "", 16).setOrigin(0.5, 0).setScale(1.8);
        this.add.image(MENU_W/2 - 120, 112, 'coin', 0).setScale(1.5);

        this.rowY = 148;
        this.rowH = 46;
        this.gfx = this.add.graphics();
        this.names = []; this.costs = [];
        var rows = UPGRADES.length + 1;       // + the CONTINUE row
        for(var i = 0; i < rows; i++){
            var y = this.rowTop(i);
            var label = i < UPGRADES.length ? UPGRADES[i].name : "CONTINUE";
            var isGo = i === UPGRADES.length;
            this.names.push(isGo ? this.add.bitmapText(MENU_W/2, y + 12, "pixelFont", label, 16).setScale(1.6).setOrigin(0.5, 0)
                                 : this.add.bitmapText(110, y + 12, "pixelFont", label, 16).setScale(1.6));
            this.costs.push(this.add.bitmapText(MENU_W - 110, y + 12, "pixelFont", "", 16).setScale(1.6).setOrigin(1, 0));

            var zone = this.add.zone(80, y, MENU_W - 160, this.rowH - 4).setOrigin(0, 0).setInteractive({useHandCursor: true});
            zone.on('pointerover', () => { });
            zone.on('pointerdown', ((idx) => () => { this.selected = idx; this.activate(); })(i));
            zone.on('pointermove', ((idx) => () => { if(this.selected !== idx){ this.selected = idx; this.render(); } })(i));
        }
        this.descText = this.add.bitmapText(MENU_W/2, 506, "pixelFont", "", 16).setOrigin(0.5, 0).setScale(1.4);
        this.msgText = this.add.bitmapText(MENU_W/2, 537, "pixelFont", "", 16).setOrigin(0.5, 0).setScale(1.6);
        this.add.bitmapText(MENU_W/2, 570, "pixelFont", IS_TOUCH ? "TAP AN UPGRADE TO BUY IT  -  TAP CONTINUE TO GO ON" : "UP/DOWN CHOOSE   ENTER BUY   ESC CLOSE", 16).setOrigin(0.5, 0).setScale(1.1).setAlpha(0.7);

        var kb = this.input.keyboard;
        kb.on('keydown-UP',    () => this.move(-1));
        kb.on('keydown-DOWN',  () => this.move(1));
        kb.on('keydown-ENTER', () => this.activate());
        kb.on('keydown-SPACE', () => this.activate());
        kb.on('keydown-ESC',   () => this.close());

        this.upgradeSound = this.sound.add('upgrade-sound');
        this.render();
    }

    // upgrade rows are evenly spaced; CONTINUE sits a bit lower so it reads as a different kind of button
    rowTop(i){ return this.rowY + i * this.rowH + (i === UPGRADES.length ? 14 : 0); }

    move(d){
        this.selected = (this.selected + d + UPGRADES.length + 1) % (UPGRADES.length + 1);
        this.message = "";
        this.render();
    }

    activate(){
        if(this.selected === UPGRADES.length) return this.close();
        var u = UPGRADES[this.selected], data = SAVE.data, level = data.upgrades[u.key];

        if(level >= u.max)
            this.message = "ALREADY AT MAX";
        else if(data.coins < u.cost[level])
            this.message = "NOT ENOUGH ENERGY";
        else{
            data.coins -= u.cost[level];
            data.upgrades[u.key] = level + 1;
            SAVE.write();
            playSfx(this.upgradeSound, 0.6);
            this.message = u.name + " UPGRADED!";
        }
        this.render();
    }

    render(){
        var data = SAVE.data;
        this.coinText.text = "ENERGY " + data.coins;
        this.gfx.clear();

        for(var i = 0; i <= UPGRADES.length; i++){
            var y = this.rowTop(i), sel = i === this.selected, go = i === UPGRADES.length;
            // CONTINUE is green so it is not mistaken for an upgrade
            var fill = go ? (sel ? 0x2ecc71 : 0x1e8449) : (sel ? 0x2c3e75 : 0x151a33);
            this.gfx.fillStyle(fill, 1).fillRoundedRect(80, y, MENU_W - 160, this.rowH - 6, 8);
            if(sel) this.gfx.lineStyle(3, go ? 0xffffff : 0xf1c40f, 1).strokeRoundedRect(80, y, MENU_W - 160, this.rowH - 6, 8);

            if(go){ this.costs[i].text = ""; this.names[i].setTint(0xffffff); continue; }

            var u = UPGRADES[i], level = data.upgrades[u.key];
            // level pips
            for(var p = 0; p < u.max; p++){
                var px = 360 + p * 28;
                this.gfx.fillStyle(p < level ? 0xf1c40f : 0x000000, 1).fillRect(px, y + 10, 22, 20);
                this.gfx.lineStyle(2, 0xffffff, 1).strokeRect(px, y + 10, 22, 20);
            }
            var maxed = level >= u.max, afford = !maxed && data.coins >= u.cost[level];
            this.costs[i].text = maxed ? "MAX" : String(u.cost[level]);
            this.costs[i].setTint(maxed ? 0x2ecc71 : (afford ? 0xf1c40f : 0x7f8c8d));
            this.names[i].setTint(afford || maxed ? 0xffffff : 0xaaaaaa);
        }

        this.descText.text = this.selected < UPGRADES.length ? UPGRADES[this.selected].desc : "START THE NEXT LEVEL";
        this.msgText.text = this.message;
    }

    close(){
        var parent = this.parentKey;
        this.scene.stop();
        this.scene.resume(parent);
        this.scene.get(parent).events.emit('shopclosed');
    }
}
