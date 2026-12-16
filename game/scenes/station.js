// The space station: an optional stop in Explorer after a boss sector (a DOCK prompt you can ignore).
// A calm hub: deliver your samples to the lab (the Elements screen), look at the star chart, then launch.
// The station grows with Earth 2.0: the better life is down there, the more windows are lit and ships are docked.
class StationScene extends Phaser.Scene{
    constructor(){
        super("stationscene");
    }

    init(data){
        this.parentKey = data.parent;
        this.closing = false;
    }

    create(){
        centerMenu(this);
        var W = MENU_W, H = config.height, gs = this.scene.get(this.parentKey), L = gs.levels;
        this.add.tileSprite(0, 0, W, H, 'background').setOrigin(0, 0).setScale(2);
        this.add.tileSprite(0, 0, W, H, 'star-background').setOrigin(0, 0).setAlpha(0.7);
        this.add.rectangle(0, 0, W, H, 0x000000, 0.35).setOrigin(0, 0);

        var found = SAVE.data.explorer.elements, st = earth2Status(found), fresh = L.elementsFound ? L.elementsFound.length : 0;
        this.add.bitmapText(W / 2, 14, "pixelFont", "SPACE STATION", 16).setOrigin(0.5, 0).setScale(3).setTint(0x7fe0ff);
        this.drawStation(W / 2, 175, st.frac, found.length);

        // what is going on down on Earth 2.0
        this.add.bitmapText(W / 2, 300, "pixelFont", "LIFE ON EARTH 2.0:  " + st.level, 16).setOrigin(0.5, 0).setScale(1.6).setTint(0xf1c40f);
        this.add.bitmapText(W / 2, 330, "pixelFont", st.people + " MILLION PEOPLE BETTER OFF   " + found.length + "/" + ELEMENTS.length + " ELEMENTS", 16)
            .setOrigin(0.5, 0).setScale(1.05).setTint(0x58d68d);
        var msg = fresh ? "SAMPLES DELIVERED: " + fresh + " NEW ELEMENT" + (fresh > 1 ? "S" : "") + " THIS RUN" : "NO NEW SAMPLES YET. SCAN PLANETS AND FLY INTO COMETS";
        this.add.bitmapText(W / 2, 358, "pixelFont", msg, 16).setOrigin(0.5, 0).setScale(1).setAlpha(0.9);
        var next = PLACES[placesReached(L.distance || 0)];
        if(next) this.add.bitmapText(W / 2, 380, "pixelFont", "NEXT STOP: " + next.name + ", " + formatLY(next.ly - (L.distance || 0)) + " TO GO", 16)
            .setOrigin(0.5, 0).setScale(1).setTint(0x7fe0ff).setAlpha(0.9);

        // the rooms
        var by = 450;
        uiButton(this, 100, by, 180, 64, "LAB", () => this.openLab(), {sub: fresh ? fresh + " NEW" : "ELEMENTS", subScale: 0.9, textScale: 2});
        uiButton(this, 300, by, 180, 64, "CHART", () => this.openChart(), {sub: "REAL PLACES", subScale: 0.9, textScale: 2});
        uiButton(this, 500, by, 180, 64, "SHOP", () => this.openShop(), {sub: "ENERGY " + SAVE.data.coins, subScale: 0.9, textScale: 2});
        uiButton(this, 700, by, 180, 64, "LAUNCH", () => this.close(), {variant: 'stone', sub: "NEXT SECTOR", subScale: 0.9, textScale: 2});
        this.add.bitmapText(W / 2, 515, "pixelFont", IS_TOUCH ? "TAP A ROOM" : "L = LAB   C = CHART   S = SHOP   ENTER = LAUNCH", 16).setOrigin(0.5, 0).setScale(0.9).setAlpha(0.6);

        var kb = this.input.keyboard;
        kb.on('keydown-L', () => this.openLab());
        kb.on('keydown-C', () => this.openChart());
        kb.on('keydown-S', () => this.openShop());
        ['ENTER', 'SPACE', 'ESC'].forEach(k => kb.on('keydown-' + k, () => this.close()));
        this.events.on('resume', () => { this.closing = false; });
    }

    // a ring station with solar wings: windows light up as Earth 2.0 improves, ships dock as you find elements
    drawStation(cx, cy, frac, foundCount){
        var g = this.add.graphics(), ring = {rx: 150, ry: 46};
        // solar wings
        [-1, 1].forEach(s => {
            g.lineStyle(3, 0x8fa0c8, 1).lineBetween(cx + s * 150, cy, cx + s * 205, cy);
            for(var i = 0; i < 3; i++){
                var x = cx + s * (212 + i * 46) - (s < 0 ? 40 : 0);
                g.fillStyle(0x2a5db0, 1).fillRect(x, cy - 40, 40, 80);
                g.lineStyle(2, 0x0b1230, 1).strokeRect(x, cy - 40, 40, 80);
                g.lineStyle(1, 0x7fb2ff, 0.7).lineBetween(x + 20, cy - 40, x + 20, cy + 40).lineBetween(x, cy, x + 40, cy);
            }
        });
        // the ring, spokes and the hub
        g.lineStyle(16, 0x0b1230, 1).strokeEllipse(cx, cy, ring.rx * 2, ring.ry * 2);
        g.lineStyle(11, 0x9aa6c8, 1).strokeEllipse(cx, cy, ring.rx * 2, ring.ry * 2);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(d => g.lineStyle(4, 0x6f7da8, 1).lineBetween(cx, cy, cx + d[0] * ring.rx * 0.7, cy + d[1] * ring.ry * 0.7));
        g.fillStyle(0x0b1230, 1).fillCircle(cx, cy, 34);
        g.fillStyle(0xb8c4e8, 1).fillCircle(cx, cy, 29);
        g.fillStyle(0x6f7da8, 1).fillCircle(cx, cy, 20);
        g.fillStyle(0x7fe0ff, 1).fillCircle(cx, cy, 9);
        // antenna
        g.lineStyle(3, 0x9aa6c8, 1).lineBetween(cx, cy - 34, cx, cy - 78);
        var blink = this.add.circle(cx, cy - 80, 5, 0xff5d5d);
        this.tweens.add({targets: blink, alpha: 0.2, duration: 600, yoyo: true, repeat: -1});
        // windows around the ring: more are lit the better life is on Earth 2.0
        var n = 36, lit = 4 + Math.round(frac * (n - 4)), order = Phaser.Utils.Array.NumberArray(0, n - 1);
        Phaser.Utils.Array.Shuffle(order);
        var on = {}; order.slice(0, lit).forEach(i => on[i] = true);
        for(var i = 0; i < n; i++){
            var a = i / n * Math.PI * 2, wx = cx + Math.cos(a) * ring.rx, wy = cy + Math.sin(a) * ring.ry;
            var w = this.add.rectangle(wx, wy, 6, 5, on[i] ? 0xffe27a : 0x2a3358);
            if(on[i] && i % 5 === 0) this.tweens.add({targets: w, alpha: 0.35, duration: 700 + i * 20, yoyo: true, repeat: -1});
        }
        // docked ships: one for every 5 elements found
        for(var s = 0; s < Math.min(5, Math.floor(foundCount / 5)); s++){
            var sx = cx - 90 + s * 45, sy = cy + ring.ry + 44;
            g.fillStyle(0x0b1230, 1).fillTriangle(sx - 12, sy + 8, sx + 12, sy + 8, sx, sy - 12);
            g.fillStyle(0xe67e22, 1).fillTriangle(sx - 9, sy + 5, sx + 9, sy + 5, sx, sy - 8);
        }
    }

    openLab(){
        if(this.closing) return;
        this.closing = true;
        var L = this.scene.get(this.parentKey).levels, last = L.elementsFound && L.elementsFound.length ? L.elementsFound[L.elementsFound.length - 1] : undefined;
        this.scene.pause();
        this.scene.launch('elementsscene', {parent: 'stationscene', focus: last});
        this.scene.bringToTop('elementsscene');   // the station was raised to the top: the room has to go above it
    }

    openShop(){
        if(this.closing) return;
        this.closing = true;
        this.scene.pause();
        this.scene.launch('stationshopscene', {parent: this.parentKey});
        this.scene.bringToTop('stationshopscene');
    }

    openChart(){
        if(this.closing) return;
        this.closing = true;
        var L = this.scene.get(this.parentKey).levels;
        this.scene.pause();
        this.scene.launch('chartscene', {parent: 'stationscene', runLY: L.distance || 0});
        this.scene.bringToTop('chartscene');
    }

    close(){
        if(this.closing) return;
        this.closing = true;
        var parent = this.parentKey;
        this.scene.stop();
        this.scene.resume(parent);
        this.scene.get(parent).events.emit('stationclosed');
    }
}
