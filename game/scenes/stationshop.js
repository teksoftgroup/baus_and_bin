// The station shop: spend ENERGY on things that only last for this run (repairs, shield, a perk).
// Opens over the station; the stock is rolled once per dock, so closing and reopening can't reroll it.
class StationShopScene extends Phaser.Scene{
    constructor(){
        super("stationshopscene");
    }

    init(data){
        this.parentKey = data.parent;          // the game scene
        this.closing = false;
        this.msg = "";
    }

    create(){
        centerMenu(this);
        var W = MENU_W, H = config.height, gs = this.scene.get(this.parentKey), L = gs.levels;
        // one stock per dock visit: two perks (not already maxed) plus the two fixed repairs
        if(!L.shopStock || L.shopStock.sector !== L.index){
            L.shopStock = {sector: L.index, perks: L.offerPerks().slice(0, 2).map(k => ({key: k, sold: false}))};
        }
        this.stock = L.shopStock;
        this.add.rectangle(0, 0, W, H, 0x000010, 0.94).setOrigin(0, 0);
        this.add.bitmapText(W / 2, 20, "pixelFont", "STATION SHOP", 16).setOrigin(0.5, 0).setScale(3).setTint(0x7fe0ff);
        this.add.bitmapText(W / 2, 64, "pixelFont", "THESE LAST UNTIL THE RUN ENDS", 16).setOrigin(0.5, 0).setScale(1.05).setAlpha(0.8);
        this.add.image(W / 2 - 100, 104, 'coin', 0).setScale(1.5);
        this.energyText = this.add.bitmapText(W / 2 - 80, 94, "pixelFont", "", 16).setScale(1.8);

        // the goods
        this.items = [
            {name: 'REPAIR', desc: 'GET ONE LIFE BACK', icon: 6, cost: 18, can: () => gs.lives < gs.stats.maxLives, full: 'LIVES FULL',
             buy: () => { gs.lives++; }},
            {name: 'SHIELDS', desc: 'REFILL ALL SHIELDS', icon: 0, cost: 10, can: () => gs.powerups.shield < gs.stats.maxShield, full: 'SHIELDS FULL',
             buy: () => { gs.powerups.shield = gs.stats.maxShield; }}
        ];
        this.stock.perks.forEach(p => {
            var perk = PERKS[p.key];
            this.items.push({name: perk.name, desc: perk.desc, icon: perk.frame * 2, cost: 30 + 8 * gs.perkLevel(p.key), perk: true,
                can: () => !p.sold && gs.perkLevel(p.key) < perk.max, get full(){ return p.sold ? 'SOLD' : 'MAXED'; },
                buy: () => { p.sold = true; L.applyPerk(p.key); }});
        });
        // the first two are repairs: give them their own icons from the perk sheet
        this.items[0].icon = PERKS.life.frame * 2;
        this.items[1].icon = PERKS.plating.frame * 2;

        var n = this.items.length, cw = 176, gap = 14, x0 = W / 2 - (cw * n + gap * (n - 1)) / 2, y0 = 140, ch = 270;
        this.cards = [];
        this.stateTexts = [];
        this.items.forEach((it, i) => {
            var x = x0 + i * (cw + gap), cx = x + cw / 2;
            var box = uiPanel(this, cx, y0 + ch / 2, cw, ch, 'night');
            this.add.image(cx, y0 + 52, 'powerups', it.icon).setScale(2.2);
            this.add.bitmapText(cx, y0 + 100, "pixelFont", it.name, 16).setOrigin(0.5, 0).setScale(1.3).setTint(0xf1c40f).setMaxWidth(cw / 1.3 - 12).setCenterAlign();
            this.add.bitmapText(cx, y0 + 146, "pixelFont", it.desc, 16).setOrigin(0.5, 0).setScale(0.9).setMaxWidth(cw / 0.9 - 20).setCenterAlign();
            this.stateTexts.push(this.add.bitmapText(cx, y0 + ch - 20, "pixelFont", "", 16).setOrigin(0.5, 1).setScale(1.5));
            this.cards.push(box);
            var zone = this.add.zone(x, y0, cw, ch).setOrigin(0, 0).setInteractive({useHandCursor: true});
            zone.on('pointerup', () => this.buy(i));
        });
        this.msgText = this.add.bitmapText(W / 2, y0 + ch + 14, "pixelFont", "", 16).setOrigin(0.5, 0).setScale(1.4);
        uiButton(this, W / 2, H - 62, 220, 50, "BACK", () => this.close(), {variant: 'stone', textScale: 2});
        this.add.bitmapText(W / 2, H - 14, "pixelFont", IS_TOUCH ? "TAP TO BUY" : "PRESS 1 TO 4 TO BUY   ESC TO CLOSE", 16).setOrigin(0.5, 1).setScale(0.95).setAlpha(0.7);

        var kb = this.input.keyboard, keys = ['ONE', 'TWO', 'THREE', 'FOUR'];
        keys.slice(0, n).forEach((k, i) => kb.on('keydown-' + k, () => this.buy(i)));
        ['ESC', 'ENTER', 'SPACE'].forEach(k => kb.on('keydown-' + k, () => this.close()));
        this.selectSound = this.sound.add('upgrade-sound');
        this.render();
    }

    energy(){ return SAVE.data.coins; }

    render(){
        this.energyText.setText("ENERGY " + this.energy());
        this.items.forEach((it, i) => {
            var can = it.can(), afford = this.energy() >= it.cost, t = this.stateTexts[i];
            if(!can) t.setText(it.full).setTint(0x888888);
            else t.setText(it.cost + " ENERGY").setTint(afford ? 0x58d68d : 0xe74c3c);
            this.cards[i].setSelected(false);
        });
        this.msgText.setText(this.msg);
    }

    buy(i){
        var it = this.items[i];
        if(!it || this.closing) return;
        if(!it.can()) this.msg = it.full === 'SOLD' ? "ALREADY BOUGHT" : it.full;
        else if(this.energy() < it.cost) this.msg = "NOT ENOUGH ENERGY";
        else{
            SAVE.data.coins -= it.cost;
            SAVE.write();
            it.buy();
            this.scene.get(this.parentKey).updateHud();
            playSfx(this.selectSound, 0.6);
            this.msg = it.name + " BOUGHT";
        }
        this.msgText.setTint(this.msg.indexOf('BOUGHT') >= 0 ? 0x58d68d : 0xe74c3c);
        this.render();
    }

    close(){
        if(this.closing) return;
        this.closing = true;
        this.scene.stop();
        this.scene.resume('stationscene');
    }
}
