// The Badges screen: every badge as a medal. Earned ones are in colour, the others are dark with a "?".
class BadgesScene extends Phaser.Scene{
    constructor(){
        super("badgesscene");
    }

    init(data){
        this.back = (data && data.back) || 'titlescene';
        this.closing = false;
    }

    create(){
        centerMenu(this);
        var W = MENU_W, H = config.height;
        this.add.tileSprite(0, 0, W, H, 'background').setOrigin(0, 0).setScale(2);
        this.add.tileSprite(0, 0, W, H, 'star-background').setOrigin(0, 0).setAlpha(0.6);
        this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0, 0);
        this.add.bitmapText(W / 2, 12, "pixelFont", "BADGES", 16).setOrigin(0.5, 0).setScale(3).setTint(0xf1c40f);
        this.add.bitmapText(W / 2, 52, "pixelFont", Badges.count() + " OF " + BADGES.length + " EARNED", 16).setOrigin(0.5, 0).setScale(1);

        var cols = 6, gap = 8, gx = 32, gy = 84, rows = Math.ceil(BADGES.length / cols);
        var tw = rows > 5 ? 64 : 76;                       // smaller tiles when there are many rows, so BACK never covers one
        this.tiles = [];
        // the first one you have not earned is selected
        this.selected = Math.max(0, BADGES.findIndex(b => !Badges.has(b.id)));
        BADGES.forEach((b, i) => {
            var x = gx + (i % cols) * (tw + gap) + tw / 2, y = gy + Math.floor(i / cols) * (tw + gap - 2) + tw / 2;
            var got = Badges.has(b.id);
            var g = this.add.graphics().setDepth(1);
            g.fillStyle(0x0b1230, 0.8).fillRoundedRect(x - tw / 2, y - tw / 2, tw, tw, 6);
            g.lineStyle(2, got ? BADGE_TIERS[b.tier].ring : 0x3a4468, 1).strokeRoundedRect(x - tw / 2, y - tw / 2, tw, tw, 6);
            badgeMedal(this, x, y - 2, Math.round(tw * 0.34), b, got, 2);
            var zone = this.add.zone(x - tw / 2, y - tw / 2, tw, tw).setOrigin(0, 0).setInteractive({useHandCursor: true});
            zone.on('pointerdown', () => { this.selected = i; this.drawDetail(); });
            this.tiles.push({x: x, y: y, w: tw, h: tw});
        });
        this.sel = this.add.graphics().setDepth(5);
        this.detail = [];
        this.drawDetail();

        var kb = this.input.keyboard;
        kb.on('keydown-LEFT', () => this.moveSel(-1));
        kb.on('keydown-RIGHT', () => this.moveSel(1));
        kb.on('keydown-UP', () => this.moveSel(-cols));
        kb.on('keydown-DOWN', () => this.moveSel(cols));
        ['ESC', 'ENTER', 'SPACE'].forEach(k => kb.on('keydown-' + k, () => this.close()));
        uiButton(this, W / 2, H - 34, 200, 46, "BACK", () => this.close(), {textScale: 1.6});
    }

    moveSel(d){
        this.selected = Phaser.Math.Clamp(this.selected + d, 0, BADGES.length - 1);
        this.drawDetail();
    }

    drawDetail(){
        var b = BADGES[this.selected], got = Badges.has(b.id), W = MENU_W, t = this.tiles[this.selected], T = BADGE_TIERS[b.tier];
        this.sel.clear().lineStyle(4, 0xffffff, 1).strokeRoundedRect(t.x - t.w / 2 - 3, t.y - t.h / 2 - 3, t.w + 6, t.h + 6, 8);
        this.detail.forEach(o => o.destroy());
        var d = this.detail = [], px = 556, pw = W - px - 22, py = 84, ph = 400;
        var g = this.add.graphics().setDepth(2); d.push(g);
        g.fillStyle(0x0b1230, 0.9).fillRoundedRect(px, py, pw, ph, 8);
        g.lineStyle(3, got ? T.ring : 0x3a4468, 1).strokeRoundedRect(px, py, pw, ph, 8);
        var say = (y, text, scale, tint, alpha) => d.push(this.add.bitmapText(px + 12, y, "pixelFont", text, 16).setScale(scale).setDepth(3).setTint(tint).setAlpha(alpha || 1).setMaxWidth((pw - 24) / scale));
        badgeMedal(this, px + pw / 2, py + 70, 52, b, got, 3).forEach(o => d.push(o));
        say(py + 148, got ? b.name : (b.event ? b.name : "???"), 1.3, got ? 0xffffff : 0x9aa6c8);
        say(py + 182, T.name + " BADGE", 0.9, T.ring);
        say(py + 214, "HOW TO EARN IT", 0.85, 0x9aa6c8);
        say(py + 232, b.desc, 0.95, 0xffffff);
        if(got){
            say(py + 330, "EARNED", 1.1, 0x58d68d);
            var date = new Date(SAVE.data.badges[b.id]);
            if(!isNaN(date)) say(py + 354, date.toLocaleDateString(), 0.9, 0x9aa6c8);
        }
        else if(b.prog){
            var p = b.prog(SAVE.data), frac = Phaser.Math.Clamp(p[0] / p[1], 0, 1);
            say(py + 320, "PROGRESS  " + Math.min(p[0], p[1]) + " / " + p[1], 0.95, 0xf1c40f);
            g.fillStyle(0x1b2240, 1).fillRoundedRect(px + 12, py + 346, pw - 24, 12, 4);
            if(frac > 0) g.fillStyle(0xf1c40f, 1).fillRoundedRect(px + 12, py + 346, Math.max(8, (pw - 24) * frac), 12, 4);
        }
        else say(py + 330, "NOT EARNED YET", 1, 0xf1c40f);
    }

    close(){
        if(this.closing) return;
        this.closing = true;
        this.scene.start(this.back);
    }
}

// A small scene that is always running on top of everything: when a badge is earned it slides in from the top,
// whatever is on the screen (a level, the title, the result screen...).
class BadgeToastScene extends Phaser.Scene{
    constructor(){
        super("badgetoast");
    }

    create(){
        this.showing = false;
        this.cameras.main.setScroll(0, 0);
    }

    update(){
        if(this.showing || !Badges.queue.length) return;
        this.showing = true;
        this.scene.bringToTop();
        var b;
        if(Badges.queue.length > 3){          // a lot at once (e.g. badges for progress made before they existed): one toast for all of them
            var order = ['platinum', 'gold', 'silver', 'bronze'], n = Badges.queue.length;
            var top = order.find(t => Badges.queue.some(q => q.tier === t));
            Badges.queue.length = 0;
            b = {name: n + " NEW BADGES", tier: top, g: String(n)};
        }
        else b = Badges.queue.shift();
        var W = this.scale.width ? config.width : 800, cx = W / 2, y0 = -90, T = BADGE_TIERS[b.tier];
        var panel = this.add.graphics().setDepth(0);
        panel.fillStyle(0x0b1230, 0.95).fillRoundedRect(cx - 190, 0, 380, 74, 10).lineStyle(3, T.ring, 1).strokeRoundedRect(cx - 190, 0, 380, 74, 10);
        var medal = badgeMedal(this, cx - 150, 37, 24, b, true, 1);
        var t1 = this.add.bitmapText(cx - 110, 12, "pixelFont", "BADGE EARNED!", 16).setScale(1.05).setTint(0xf1c40f).setDepth(1);
        var t2 = this.add.bitmapText(cx - 110, 32, "pixelFont", b.name, 16).setScale(1.25).setDepth(1).setMaxWidth(280 / 1.25);
        var t3 = this.add.bitmapText(cx - 110, 54, "pixelFont", T.name, 16).setScale(0.8).setTint(T.ring).setDepth(1).setAlpha(0.9);
        var all = [panel, t1, t2, t3].concat(medal);
        all.forEach(o => o.y += y0);
        try{ var s = this.sound.add('upgrade-sound'); playSfx(s, 0.7, 0, 1.2); }catch(e){}
        this.tweens.add({targets: all, y: '+=' + (-y0 + 8), duration: 450, ease: 'Back.easeOut'});
        this.time.delayedCall(3200, () => {
            this.tweens.add({targets: all, y: '-=' + (-y0 + 8), alpha: 0, duration: 450, onComplete: () => { all.forEach(o => o.destroy()); this.showing = false; }});
        });
    }
}
