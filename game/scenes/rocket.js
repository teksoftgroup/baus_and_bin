// "Inspect your rocket": opened from the pause menu. The ship in a frame on the left,
// the pilot, the rocket's stats (with the upgrade levels) and its perks / active power-ups on the right.
class RocketScene extends Phaser.Scene{
    constructor(){
        super("rocketscene");
    }

    init(data){
        this.parentKey = data.parent;
        this.gameKey = data.game;
        this.openedAt = 0;
        this.closing = false;          // scenes are reused: reset on every visit
    }

    create(){
        centerMenu(this);
        var g = this.scene.get(this.gameKey), s = g.stats, W = MENU_W;
        var pilotKey = SAVE.data.pilot, pilot = PILOTS[pilotKey];
        this.openedAt = this.time.now;

        this.add.rectangle(0, 0, W, config.height, 0x000000, 0.96).setOrigin(0, 0);
        this.add.bitmapText(W / 2, 22, "pixelFont", "YOUR ROCKET", 16).setOrigin(0.5, 0).setScale(3).setTint(0xf1c40f);

        // ----- the frame with the ship -----
        var fx = 30, fy = 80, fw = 300, fh = 270;
        this.add.tileSprite(fx, fy, fw, fh, 'background').setOrigin(0, 0).setTileScale(2).setTint(0x8899cc);
        this.add.tileSprite(fx, fy, fw, fh, 'star-background').setOrigin(0, 0).setAlpha(0.7);
        var fr = this.add.graphics();
        fr.lineStyle(6, 0xf1c40f, 1).strokeRoundedRect(fx - 3, fy - 3, fw + 6, fh + 6, 10);
        fr.lineStyle(2, 0x000000, 1).strokeRoundedRect(fx + 2, fy + 2, fw - 4, fh - 4, 8);
        var cx = fx + fw / 2, cy = fy + fh / 2;
        var ship = this.add.sprite(cx, cy, s.shipTexture).setScale(1.2);
        ship.play(s.shipTexture + '_anim');
        this.tweens.add({targets: ship, y: cy + 8, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'});
        var shield = g.powerups ? g.powerups.shield : 0;
        if(shield > 0){
            var bub = this.add.image(cx, cy, 'shield_bubble').setScale(1.15).setAlpha(0.35 + 0.15 * shield);
            this.tweens.add({targets: bub, y: cy + 8, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'});
        }
        this.add.bitmapText(cx, fy + fh - 8, "pixelFont", pilot.name + " ROCKET", 16).setOrigin(0.5, 1).setScale(1.1).setAlpha(0.9);

        // ----- the run so far, under the frame -----
        var lines = [
            ["LIVES", g.lives + " / " + s.maxLives],
            ["SHIELD", shield + " / " + s.maxShield],
            ["SCORE", zeroPad(g.score || 0, 8)],
            ["KILLS THIS RUN", "" + (g.runKills || 0)],
            ["TOTAL KILLS", "" + SAVE.data.kills]
        ];
        lines.forEach((l, i) => {
            var y = fy + fh + 22 + i * 26;
            this.add.bitmapText(fx, y, "pixelFont", l[0], 16).setScale(1.2).setAlpha(0.85);
            this.add.bitmapText(fx + fw, y, "pixelFont", l[1], 16).setOrigin(1, 0).setScale(1.2).setTint(0x7fe0ff);
        });

        // ----- the pilot -----
        var rx = 360, rw = W - 30 - rx;
        var pf = this.add.graphics();
        pf.fillStyle(0x151a33, 1).fillRoundedRect(rx, 80, 96, 96, 8).lineStyle(3, 0xf1c40f, 1).strokeRoundedRect(rx, 80, 96, 96, 8);
        this.add.image(rx + 48, 128, pilot.portrait).setScale(0.5);
        this.add.bitmapText(rx + 112, 80, "pixelFont", "PILOT", 16).setScale(1).setAlpha(0.7);
        this.add.bitmapText(rx + 112, 98, "pixelFont", pilot.name, 16).setScale(2.4);
        pilot.lines.forEach((l, i) => {
            this.add.bitmapText(rx + 112, 130 + i * 18, "pixelFont", (i ? "- " : "") + l, 16).setScale(0.95).setTint(i ? 0xffffff : 0xf1c40f);
        });

        // ----- stats (the pips show the upgrade level you bought in the shop) -----
        this.add.bitmapText(rx, 196, "pixelFont", "ROCKET STATS", 16).setScale(1.4).setTint(0x7fe0ff);
        var rows = [
            ["BEAM POWER",    s.beamDamage.toFixed(1),                                   'damage'],
            ["FIRE RATE",     s.fireDelay ? "AUTO " + (1000 / s.fireDelay).toFixed(1) + "/S" : "TAP",  'fire'],
            ["BEAMS AT ONCE", "" + s.maxBeams,                                           null],
            ["SPEED",         "" + Math.round(s.speed),                                  'speed'],
            ["MAX LIVES",     "" + s.maxLives,                                           'lives'],
            ["MAX SHIELD",    "" + s.maxShield,                                          'shield'],
            ["POWER TIME",    "+" + Math.round((s.durationMult - 1) * 100) + "%",        'duration']
        ];
        var gp = this.add.graphics();
        rows.forEach((r, i) => {
            var y = 224 + i * 27;
            if(i % 2 === 0) gp.fillStyle(0x151a33, 0.8).fillRect(rx - 6, y - 4, rw + 12, 26);
            this.add.bitmapText(rx, y, "pixelFont", r[0], 16).setScale(1.2);
            this.add.bitmapText(rx + rw, y, "pixelFont", r[1], 16).setOrigin(1, 0).setScale(1.2).setTint(0xf1c40f);
            var up = r[2] && UPGRADES.find(u => u.key === r[2]);
            if(up && !g.explorer){
                var lvl = SAVE.data.upgrades[up.key] || 0;
                for(var p = 0; p < up.max; p++){
                    gp.fillStyle(p < lvl ? 0x58d68d : 0x000000, 1).fillRect(rx + 196 + p * 18, y + 1, 14, 14);
                    gp.lineStyle(2, 0xffffff, 0.8).strokeRect(rx + 196 + p * 18, y + 1, 14, 14);
                }
            }
        });

        // ----- perks and active power-ups -----
        var py = 224 + rows.length * 27 + 12;
        this.add.bitmapText(rx, py, "pixelFont", g.explorer ? "PERKS AND POWER-UPS" : "ACTIVE POWER-UPS", 16).setScale(1.4).setTint(0x7fe0ff);
        var items = [];
        if(g.explorer) Object.keys(g.perks || {}).forEach(k => { if(PERKS[k]) items.push(PERKS[k].name + (g.perks[k] > 1 ? " X" + g.perks[k] : "")); });
        var pu = g.powerups;
        if(pu) Object.keys(pu.timed).forEach(k => {
            var t = pu.timed[k], name = POWERUPS[k] ? POWERUPS[k].name : k;
            items.push(name + (t.shots !== undefined ? " X" + t.shots : " " + Math.max(0, Math.ceil((t.end - pu.clock) / 1000)) + "S"));
        });
        this.add.bitmapText(rx, py + 26, "pixelFont", items.length ? items.join(",  ") : "NONE RIGHT NOW", 16)
            .setScale(1).setMaxWidth(rw).setAlpha(items.length ? 1 : 0.6);

        this.add.bitmapText(W / 2, 572, "pixelFont", IS_TOUCH ? "TAP TO CLOSE" : "PRESS ESC OR ENTER TO CLOSE", 16).setOrigin(0.5, 0).setScale(1.1).setAlpha(0.7);

        var kb = this.input.keyboard;
        ['ESC', 'ENTER', 'SPACE', 'P'].forEach(k => kb.on('keydown-' + k, () => this.close()));
        // only a fresh tap closes it: the release of the finger that pressed INSPECT ROCKET must not
        var armed = false;
        this.input.on('pointerdown', () => { armed = true; });
        this.input.on('pointerup', () => { if(armed) this.close(); });
    }

    close(){
        if(this.closing) return;
        this.closing = true;
        this.scene.stop();
        this.scene.resume(this.parentKey);
    }
}
