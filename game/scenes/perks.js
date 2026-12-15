// The "pick a perk" screen, shown over the paused game at the start of every Explorer sector.
class PerkScene extends Phaser.Scene{
    constructor(){
        super("perkscene");
    }

    init(data){
        this.parentKey = data.parent;
        this.choices = data.choices;         // perk keys
        this.sector = data.sector;
        this.missions = data.missions || [];
        this.have = data.have || {};
        this.selected = 1;
        this.leaving = false;
    }

    create(){
        centerMenu(this);
        var W = MENU_W, H = config.height;
        this.add.rectangle(0, 0, W, H, 0x000010, 0.82).setOrigin(0, 0);
        this.add.bitmapText(W / 2, 22, "pixelFont", "CHOOSE A PERK", 16).setOrigin(0.5, 0).setScale(3).setTint(0x7fe0ff);
        this.add.bitmapText(W / 2, 66, "pixelFont", "SECTOR " + (this.sector + 1) + "   PERKS LAST UNTIL THE RUN ENDS", 16).setOrigin(0.5, 0).setScale(1.1).setAlpha(0.85);

        this.cards = [];
        this.rects = [];
        var cw = 232, ch = 290, gap = 18, x0 = W / 2 - (cw * 3 + gap * 2) / 2, y0 = 100;
        this.choices.forEach((key, i) => {
            var perk = PERKS[key], lvl = this.have[key] || 0, x = x0 + i * (cw + gap), cx = x + cw / 2;
            var box = uiPanel(this, cx, y0 + ch / 2, cw, ch, 'night');
            this.add.image(cx, y0 + 62, 'powerups', perk.frame * 2).setScale(2.6);
            this.add.bitmapText(cx, y0 + 118, "pixelFont", perk.name, 16).setOrigin(0.5, 0).setScale(1.5).setTint(0xf1c40f).setMaxWidth(cw / 1.5 - 14).setCenterAlign();
            this.add.bitmapText(cx, y0 + 168, "pixelFont", perk.desc, 16).setOrigin(0.5, 0).setScale(0.95).setMaxWidth(cw / 0.95 - 24).setCenterAlign();
            this.add.bitmapText(cx, y0 + ch - 24, "pixelFont", lvl ? "LEVEL " + lvl + " > " + (lvl + 1) : "NEW!", 16)
                .setOrigin(0.5, 1).setScale(1.3).setTint(lvl ? 0x7fe0ff : 0x58d68d);
            this.add.bitmapText(x + 8, y0 + 6, "pixelFont", "" + (i + 1), 16).setScale(1.4).setAlpha(0.6);
            this.cards.push(box);
            this.rects.push(new Phaser.Geom.Rectangle(x, y0, cw, ch));
        });

        // this run's missions
        this.add.bitmapText(W / 2, 404, "pixelFont", "MISSIONS", 16).setOrigin(0.5, 0).setScale(1.5).setTint(0x58d68d);
        this.missions.forEach((m, i) => {
            this.add.bitmapText(W / 2, 436 + i * 26, "pixelFont",
                (m.done ? "DONE  " : "") + m.type.text(m.target) + "   " + m.value + "/" + m.target + "   +" + m.reward, 16)
                .setOrigin(0.5, 0).setScale(1.1).setTint(m.done ? 0x58d68d : 0xffffff).setAlpha(m.done ? 0.7 : 1);
        });
        this.add.bitmapText(W / 2, H - 14, "pixelFont", IS_TOUCH ? "TAP A PERK" : "PRESS 1, 2 OR 3   OR   LEFT / RIGHT AND ENTER", 16)
            .setOrigin(0.5, 1).setScale(1.1).setAlpha(0.75);

        this.openedAt = this.time.now;
        this.input.on('pointerup', p => {
            if(this.time.now - this.openedAt < 500) return;
            for(var i = 0; i < this.rects.length; i++) if(this.rects[i].contains((p.x - MENU_X), p.y)) return this.pick(i);
        });
        var kb = this.input.keyboard;
        kb.on('keydown-ONE', () => this.pick(0));
        kb.on('keydown-TWO', () => this.pick(1));
        kb.on('keydown-THREE', () => this.pick(2));
        kb.on('keydown-LEFT', () => { this.selected = (this.selected + 2) % 3; this.highlight(); });
        kb.on('keydown-RIGHT', () => { this.selected = (this.selected + 1) % 3; this.highlight(); });
        kb.on('keydown-ENTER', () => this.pick(this.selected));
        this.selectSound = this.sound.add('upgrade-sound');
        this.highlight();
    }

    highlight(){
        this.cards.forEach((c, i) => c.setSelected(i === this.selected));
    }

    pick(i){
        if(this.leaving || this.time.now - this.openedAt < 400) return;
        this.leaving = true;
        playSfx(this.selectSound, 0.6);
        var parent = this.parentKey;
        var game = this.scene.get(parent);
        this.scene.stop();
        this.scene.resume(parent);
        game.events.emit('perkclosed', this.choices[i]);
    }
}
