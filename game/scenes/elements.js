// The Elements screen: the periodic table continues past 118. Every element you find in Explorer is added here and
// makes life on Earth 2.0 better (the meter at the top). Collection only.
class ElementsScene extends Phaser.Scene{
    constructor(){
        super("elementsscene");
    }

    init(data){
        this.parentKey = data.parent || null;           // paused scene to resume (pause menu), or null
        this.back = data.back || 'titlescene';
        this.backData = data.backData;
        this.focus = data.focus;                        // an element to show first (just found)
        this.closing = false;
    }

    create(){
        centerMenu(this);
        var W = MENU_W, H = config.height;
        this.add.tileSprite(0, 0, W, H, 'background').setOrigin(0, 0).setScale(2);
        this.add.tileSprite(0, 0, W, H, 'star-background').setOrigin(0, 0).setAlpha(0.6);
        this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0, 0);

        this.found = SAVE.data.explorer.elements.slice();
        var st = earth2Status(this.found);
        this.add.bitmapText(W / 2, 12, "pixelFont", "NEW ELEMENTS", 16).setOrigin(0.5, 0).setScale(3).setTint(0x7fe0ff);
        this.add.bitmapText(W / 2, 52, "pixelFont", "BEYOND THE PERIODIC TABLE   " + this.found.length + "/" + ELEMENTS.length + " FOUND", 16).setOrigin(0.5, 0).setScale(1);

        // ----- the Earth 2.0 meter -----
        var mx = 40, mw = W - 80, my = 92;
        this.add.bitmapText(mx, my - 18, "pixelFont", "LIFE ON EARTH 2.0:", 16).setScale(1.05);
        this.add.bitmapText(mx + 190, my - 18, "pixelFont", st.level, 16).setScale(1.05).setTint(0xf1c40f);
        this.add.bitmapText(mx + mw, my - 18, "pixelFont", st.people + " MILLION PEOPLE BETTER OFF", 16).setOrigin(1, 0).setScale(1.05).setTint(0x58d68d);
        var mg = this.add.graphics();
        mg.fillStyle(0x1b2240, 1).fillRoundedRect(mx, my + 2, mw, 14, 5);
        if(st.frac > 0) mg.fillStyle(0x58d68d, 1).fillRoundedRect(mx, my + 2, Math.max(10, mw * st.frac), 14, 5);
        mg.lineStyle(2, 0xffffff, 0.8).strokeRoundedRect(mx, my + 2, mw, 14, 5);
        EARTH2_LEVELS.slice(1, 5).forEach(l => mg.lineStyle(2, 0xffffff, 0.6).lineBetween(mx + mw * l.at, my + 2, mx + mw * l.at, my + 16));

        // ----- the tiles: a 6 x 4 grid per page, and as many pages as it takes -----
        this.tiles = [];
        this.pageObjs = [];
        this.perPage = 24; this.cols = 6;
        this.pages = Math.ceil(ELEMENTS.length / this.perPage);
        this.selected = this.focus !== undefined && this.focus !== null ? this.focus : Math.max(0, ELEMENTS.findIndex((e, i) => this.found.indexOf(i) < 0));
        this.page = Math.floor(this.selected / this.perPage);
        this.sel = this.add.graphics().setDepth(5);
        this.detail = [];
        this.pageLabel = this.add.bitmapText(290, 506, "pixelFont", "", 16).setOrigin(0.5).setScale(1.2).setDepth(3);
        if(this.pages > 1){
            this.prevBtn = uiButton(this, 32 + 40, 506, 80, 34, "<", () => this.turn(-1), {textScale: 1.6});
            this.nextBtn = uiButton(this, 32 + 6 * 86 - 8 - 40, 506, 80, 34, ">", () => this.turn(1), {textScale: 1.6});
        }
        this.buildPage();
        this.drawDetail();

        var kb = this.input.keyboard;
        kb.on('keydown-LEFT', () => this.moveSel(-1));
        kb.on('keydown-RIGHT', () => this.moveSel(1));
        kb.on('keydown-UP', () => this.moveSel(-this.cols));
        kb.on('keydown-DOWN', () => this.moveSel(this.cols));
        kb.on('keydown-PAGEUP', () => this.turn(-1));
        kb.on('keydown-PAGEDOWN', () => this.turn(1));
        kb.on('keydown-Q', () => this.turn(-1));
        kb.on('keydown-E', () => this.turn(1));
        ['ESC', 'ENTER', 'SPACE'].forEach(k => kb.on('keydown-' + k, () => this.close()));
        uiButton(this, W / 2, H - 38, 200, 46, "BACK", () => this.close(), {textScale: 1.6});
    }

    // draws the tiles of the current page
    buildPage(){
        this.pageObjs.forEach(o => o.destroy());
        this.pageObjs = [];
        this.tiles = [];
        var tw = 78, th = 78, gap = 8, gx = 32, gy = 134, from = this.page * this.perPage, gotHere = 0;
        for(var i = from; i < Math.min(ELEMENTS.length, from + this.perPage); i++){
            var el = ELEMENTS[i], k = i - from;
            var x = gx + (k % this.cols) * (tw + gap) + tw / 2, y = gy + Math.floor(k / this.cols) * (th + gap) + th / 2;
            var got = this.found.indexOf(i) >= 0, objs;
            if(got){ objs = elementTile(this, x, y, tw, th, el, 2); gotHere++; }
            else{                                          // not found yet: a dark tile with the number only
                var g = this.add.graphics().setDepth(2);
                g.fillStyle(0x0b1230, 0.8).fillRoundedRect(x - tw / 2, y - th / 2, tw, th, 6);
                g.lineStyle(2, 0x3a4468, 1).strokeRoundedRect(x - tw / 2, y - th / 2, tw, th, 6);
                objs = [g, this.add.bitmapText(x - tw / 2 + 6, y - th / 2 + 5, "pixelFont", String(el.z), 16).setScale(0.8).setDepth(3).setTint(0x5a6690),
                        this.add.bitmapText(x, y + 2, "pixelFont", "?", 16).setOrigin(0.5).setScale(2.6).setDepth(3).setTint(0x3a4468)];
            }
            var zone = this.add.zone(x - tw / 2, y - th / 2, tw, th).setOrigin(0, 0).setInteractive({useHandCursor: true});
            zone.on('pointerdown', (idx => () => { this.selected = idx; this.drawDetail(); })(i));
            this.pageObjs.push(zone);
            objs.forEach(o => this.pageObjs.push(o));
            this.tiles[i] = {x: x, y: y, w: tw, h: th};
        }
        var count = Math.min(this.perPage, ELEMENTS.length - from);
        this.pageLabel.setText("PAGE " + (this.page + 1) + " OF " + this.pages + "     " + gotHere + "/" + count + " FOUND");
        if(this.prevBtn){ this.prevBtn.setEnabled(this.page > 0); this.nextBtn.setEnabled(this.page < this.pages - 1); }
    }

    // flip a page: the selection moves to the same spot on the new page
    turn(d){
        var np = Phaser.Math.Clamp(this.page + d, 0, this.pages - 1);
        if(np === this.page) return;
        this.selected = Phaser.Math.Clamp(this.selected + d * this.perPage, np * this.perPage, Math.min(ELEMENTS.length, (np + 1) * this.perPage) - 1);
        this.page = np;
        this.buildPage();
        this.drawDetail();
    }

    moveSel(d){
        this.selected = Phaser.Math.Clamp(this.selected + d, 0, ELEMENTS.length - 1);
        var np = Math.floor(this.selected / this.perPage);
        if(np !== this.page){ this.page = np; this.buildPage(); }          // walking off the edge of a page turns it
        this.drawDetail();
    }

    // the panel on the right: the selected element and what it did for Earth 2.0
    drawDetail(){
        var el = ELEMENTS[this.selected], got = this.found.indexOf(this.selected) >= 0, W = MENU_W;
        var t = this.tiles[this.selected], cat = ELEMENT_CATS[el.cat];
        this.sel.clear().lineStyle(4, 0xffffff, 1).strokeRoundedRect(t.x - t.w / 2 - 3, t.y - t.h / 2 - 3, t.w + 6, t.h + 6, 8);
        this.detail.forEach(o => o.destroy());
        var d = this.detail = [], px = 560, pw = W - px - 22, py = 134;
        var g = this.add.graphics().setDepth(2); d.push(g);
        g.fillStyle(0x0b1230, 0.9).fillRoundedRect(px, py, pw, 352, 8);
        g.lineStyle(3, got ? cat.color : 0x3a4468, 1).strokeRoundedRect(px, py, pw, 352, 8);
        var say = (y, text, scale, tint, alpha) => d.push(this.add.bitmapText(px + 12, y, "pixelFont", text, 16).setScale(scale).setDepth(3).setTint(tint).setAlpha(alpha || 1).setMaxWidth((pw - 24) / scale));
        if(got){
            elementTile(this, px + pw / 2, py + 64, 90, 90, el, 3).forEach(o => d.push(o));
            say(py + 124, el.z + "  " + el.name, 1.3, 0xffffff);
            say(py + 152, "HELPS WITH " + cat.name, 0.9, cat.color);
            say(py + 182, "WHAT IT DOES", 0.85, 0x9aa6c8);
            say(py + 200, el.prop, 0.95, 0xffffff);
            say(py + 252, "LIFE ON EARTH 2.0", 0.85, 0x58d68d);
            say(py + 270, el.life, 0.95, 0xffffff);
            say(py + 326, el.people + " MILLION PEOPLE", 1, 0x58d68d);
        }
        else{
            d.push(this.add.bitmapText(px + pw / 2, py + 64, "pixelFont", "?", 16).setOrigin(0.5).setScale(6).setDepth(3).setTint(0x3a4468));
            say(py + 124, "ELEMENT " + el.z, 1.3, 0x7f8c8d);
            say(py + 160, "NOT FOUND YET", 1, 0xf1c40f);
            say(py + 200, "LAND ON PLANETS WITH LIFE AND COLLECT RARE ORE. ENOUGH ORE MAKES A NEW ELEMENT", 0.9, 0xcfd8ff, 0.9);
        }
    }

    close(){
        if(this.closing) return;
        this.closing = true;
        if(this.parentKey){
            this.scene.stop();
            this.scene.resume(this.parentKey);
        }
        else this.scene.start(this.back, this.backData);
    }
}
