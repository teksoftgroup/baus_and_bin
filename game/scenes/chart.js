// The star chart: REAL places in space (see game/config/places.js), from Proxima Centauri to the edge of the
// universe. Places you have flown past are named; the others stay "???" until you get there.
// Opened from the title screen, from the pause menu in Explorer, and from the run-over screen.
class ChartScene extends Phaser.Scene{
    constructor(){
        super("chartscene");
    }

    init(data){
        this.parentKey = data.parent || null;           // paused scene to resume (pause menu), or null
        this.back = data.back || 'titlescene';          // scene to start otherwise (with backData)
        this.backData = data.backData;
        this.runLY = data.runLY || 0;                   // distance of the run in progress (pause menu)
        this.closing = false;
        this.scroll = 0;
    }

    create(){
        centerMenu(this);
        var W = MENU_W, H = config.height;
        this.add.tileSprite(0, 0, W, H, 'background').setOrigin(0, 0).setScale(2);
        this.add.tileSprite(0, 0, W, H, 'star-background').setOrigin(0, 0).setAlpha(0.6);
        this.add.rectangle(0, 0, W, H, 0x000000, 0.55).setOrigin(0, 0);

        this.reached = Math.max(SAVE.data.explorer.best, this.runLY);        // how far you have ever been
        this.found = placesReached(this.reached);
        this.add.bitmapText(W / 2, 16, "pixelFont", "STAR CHART", 16).setOrigin(0.5, 0).setScale(3).setTint(0x7fe0ff);
        var sub = "FARTHEST " + formatLY(this.reached) + "     PLACES FOUND " + this.found + "/" + PLACES.length;
        if(this.runLY > 0) sub = "THIS RUN " + formatLY(this.runLY) + "     " + sub;
        this.add.bitmapText(W / 2, 58, "pixelFont", sub, 16).setOrigin(0.5, 0).setScale(1.05).setMaxWidth(W * 0.95 / 1.05);

        this.drawAxis();

        // the list: a header for each region, then its places. Only the visible rows exist (a small pool).
        this.items = [];
        PLACE_REGIONS.forEach((reg, ri) => {
            var inRegion = PLACES.filter(p => p.r === ri), got = inRegion.filter(p => p.ly <= this.reached).length;
            this.items.push({header: true, region: ri, text: reg.name + "   " + got + "/" + inRegion.length});
            PLACES.forEach((p, pi) => { if(p.r === ri) this.items.push({place: p, index: pi}); });
        });
        this.rowH = 46; this.listTop = 148; this.listH = 372;
        this.maxScroll = Math.max(0, this.items.length * this.rowH - this.listH);
        this.gfx = this.add.graphics().setDepth(2);
        this.pool = [];
        for(var k = 0; k < Math.ceil(this.listH / this.rowH) + 2; k++){
            this.pool.push({
                name: this.add.bitmapText(60, 0, "pixelFont", "", 16).setScale(1.5).setDepth(3),
                dist: this.add.bitmapText(W - 50, 0, "pixelFont", "", 16).setOrigin(1, 0).setScale(1.2).setDepth(3),
                fact: this.add.bitmapText(60, 0, "pixelFont", "", 16).setScale(0.85).setDepth(3).setAlpha(0.85)
            });
        }
        // start with the next place to find in view
        var nextIdx = this.items.findIndex(it => it.place && it.place.ly > this.reached);
        if(nextIdx < 0) nextIdx = this.items.length - 1;
        this.scroll = Phaser.Math.Clamp((nextIdx - 2) * this.rowH, 0, this.maxScroll);
        this.drawList();

        // scrolling: mouse wheel, arrow keys, or drag with a finger
        var dragY = null, moved = 0;
        this.input.on('pointerdown', p => { dragY = p.y; moved = 0; });
        this.input.on('pointermove', p => {
            if(dragY === null || !p.isDown) return;
            this.scroll = Phaser.Math.Clamp(this.scroll - (p.y - dragY), 0, this.maxScroll);
            moved += Math.abs(p.y - dragY); dragY = p.y;
            this.drawList();
        });
        this.input.on('pointerup', () => { dragY = null; });
        this.input.on('wheel', (p, o, dx, dy) => { this.scroll = Phaser.Math.Clamp(this.scroll + dy, 0, this.maxScroll); this.drawList(); });
        var kb = this.input.keyboard;
        kb.on('keydown-DOWN', () => { this.scroll = Phaser.Math.Clamp(this.scroll + this.rowH, 0, this.maxScroll); this.drawList(); });
        kb.on('keydown-UP', () => { this.scroll = Phaser.Math.Clamp(this.scroll - this.rowH, 0, this.maxScroll); this.drawList(); });
        ['ESC', 'ENTER', 'SPACE'].forEach(k => kb.on('keydown-' + k, () => this.close()));

        uiButton(this, W / 2, H - 46, 200, 48, "BACK", () => this.close(), {textScale: 1.6});
        this.add.bitmapText(W / 2, H - 86, "pixelFont", IS_TOUCH ? "DRAG TO SCROLL" : "UP / DOWN OR WHEEL TO SCROLL", 16).setOrigin(0.5).setScale(0.9).setAlpha(0.6);
    }

    // a line from 4 light years to 46 billion, in decades, with a dot for every place and a ship at your farthest point
    drawAxis(){
        var W = MENU_W, x0 = 40, x1 = W - 40, y = 118, lo = Math.log10(4), hi = Math.log10(5e10);
        var px = ly => x0 + (Math.log10(Math.max(4, ly)) - lo) / (hi - lo) * (x1 - x0);
        var g = this.add.graphics().setDepth(2);
        g.lineStyle(2, 0x4a5a8a, 1).lineBetween(x0, y, x1, y);
        g.lineStyle(2, 0xf1c40f, 1).lineBetween(x0, y, px(this.reached), y);
        [['10', 10], ['100', 100], ['1K', 1e3], ['10K', 1e4], ['100K', 1e5], ['1M', 1e6], ['10M', 1e7], ['100M', 1e8], ['1B', 1e9], ['10B', 1e10]].forEach(t => {
            g.lineStyle(1, 0x4a5a8a, 1).lineBetween(px(t[1]), y - 4, px(t[1]), y + 4);
            this.add.bitmapText(px(t[1]), y + 8, "pixelFont", t[0], 16).setOrigin(0.5, 0).setScale(0.7).setAlpha(0.7);
        });
        PLACES.forEach(p => {
            var got = p.ly <= this.reached, c = PLACE_REGIONS[p.r].color;
            g.fillStyle(got ? c : 0x3a4468, 1).fillCircle(px(p.ly), y, got ? 3 : 2);
        });
        var sx = px(this.reached);
        g.fillStyle(0x58d68d, 1).fillTriangle(sx - 6, y - 16, sx + 6, y - 16, sx, y - 5);
        this.add.bitmapText(x0, y - 22, "pixelFont", "LIGHT YEARS FROM EARTH", 16).setScale(0.75).setAlpha(0.65);
    }

    drawList(){
        var g = this.gfx, W = MENU_W, first = Math.floor(this.scroll / this.rowH), off = this.scroll - first * this.rowH;
        g.clear();
        this.pool.forEach((row, k) => {
            var it = this.items[first + k], y = this.listTop + k * this.rowH - off;
            // rows fade out near the top and bottom of the list so nothing overlaps the header or the button
            var a = it ? Phaser.Math.Clamp(Math.min(y - this.listTop + 24, this.listTop + this.listH - y - 14) / 30, 0, 1) : 0;
            if(!it || a <= 0){ row.name.setVisible(false); row.dist.setVisible(false); row.fact.setVisible(false); return; }
            row.name.setVisible(true).setAlpha(a); row.dist.setVisible(true).setAlpha(a);
            if(it.header){
                var rc = PLACE_REGIONS[it.region].color;
                row.name.setText(it.text).setPosition(40, y + 12).setScale(1.3).setTint(rc);
                row.dist.setText("");
                row.fact.setVisible(false);
                g.fillStyle(rc, 0.18 * a).fillRect(30, y + 4, W - 60, 30);
                return;
            }
            var p = it.place, got = p.ly <= this.reached, next = !got && it.index === this.found, rc = PLACE_REGIONS[p.r].color;
            g.fillStyle(got ? rc : (next ? 0xffffff : 0x3a4468), a).fillCircle(46, y + 14, got ? 6 : 4);
            row.name.setText(got || next ? p.name : "???").setPosition(66, y + 4).setScale(1.5).setTint(got ? 0xffffff : (next ? 0xf1c40f : 0x7f8c8d));
            row.dist.setText(formatLY(p.ly)).setPosition(W - 40, y + 8).setTint(got ? rc : 0x7f8c8d);
            row.fact.setVisible(true).setAlpha(a * 0.85).setPosition(66, y + 26)
                .setText(got ? p.fact : (next ? "NEXT STOP. " + formatLY(p.ly - this.reached) + " TO GO" : "FLY FARTHER TO FIND OUT"))
                .setTint(got ? 0xcfd8ff : 0x7f8c8d).setMaxWidth((W - 120) / 0.85);
        });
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
