// NEON FRAME and the "67!" flash.
//  Neon.frame(scene, lines, color, done) : a sci-fi HUD frame that slides up from the bottom of the screen, shows the
//      lines of text, then slides down again (same timing the old bottom messages had: 0.3 s in, 3.3 s shown, 0.5 s out).
//      The frame is sized to the text, so a short message gets a small frame and a long one a wide, tall frame.
//      An optional last argument sets how long it stays up (default 3.3 s); messages queue up one after another.
//      lines: [{text, scale, tint, maxWidth}]   color: the neon colour of the frame.
//  Neon.sixtySeven(scene) : call after the energy may have changed. Shows a bold 67! for one second
//      when the energy count gets a 67 in it (67, 167, 670 to 679, 1670 ...).
var Neon = {
    SLIDE_IN: 300, SHOWN: 3300, SLIDE_OUT: 500,

    // draws the frame and the text into a container centred on (0, 0); returns {box, w, h}
    build(scene, lines, color, maxW){
        var padX = 30, padY = 16, gap = 6, cut = 14;
        maxW = maxW || config.width;
        var box = scene.add.container(0, 0);
        var texts = lines.map(l => {
            var sc = l.scale || 1;
            var t = scene.add.bitmapText(0, 0, "pixelFont", l.text, 16).setOrigin(0.5, 0).setScale(sc).setCenterAlign();
            if(l.tint !== undefined) t.setTint(l.tint);
            if(l.alpha !== undefined) t.setAlpha(l.alpha);
            t.setMaxWidth(Math.min(l.maxWidth || maxW * 0.85, maxW - 2 * padX - 20) / sc);
            t.gapAfter = l.gap;
            return t;
        });
        var cw = Math.max.apply(null, texts.map(t => t.displayWidth)), ch = texts.reduce((a, t, i) => a + t.displayHeight + (i === texts.length - 1 ? 0 : (t.gapAfter === undefined ? gap : t.gapAfter)), 0);
        var w = Math.round(cw + 2 * padX), h = Math.round(ch + 2 * padY), x0 = -w / 2, y0 = -h / 2;
        var outline = [{x: x0 + cut, y: y0}, {x: -x0, y: y0}, {x: -x0, y: -y0 - cut}, {x: -x0 - cut, y: -y0}, {x: x0, y: -y0}, {x: x0, y: y0 + cut}];

        var glow = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
        [[12, 0.06], [8, 0.1], [4, 0.2]].forEach(s => { glow.lineStyle(s[0], color, s[1]); glow.strokePoints(outline, true); });
        var g = scene.add.graphics();
        g.fillStyle(0x040c1a, 0.9); g.fillPoints(outline, true);
        g.fillStyle(color, 0.12);                                          // faint dot grid, like a screen
        for(var yy = y0 + 8; yy < -y0 - 4; yy += 9) for(var xx = x0 + 8; xx < -x0 - 4; xx += 9) g.fillRect(xx, yy, 1, 1);
        g.lineStyle(2, color, 1); g.strokePoints(outline, true);
        g.lineStyle(1, 0xffffff, 0.5); g.strokePoints(outline.map(p => ({x: p.x + Math.sign(-p.x) * 4, y: p.y + Math.sign(-p.y) * 4})), true);
        g.fillStyle(color, 1);                                             // corner pieces on two corners
        g.fillRect(x0 + cut + 8, y0 - 3, 42, 5); g.fillRect(-x0 - cut - 50, -y0 - 2, 42, 5);
        g.fillRect(-x0 - 3, y0 + 8, 5, 22); g.fillRect(x0 - 2, -y0 - cut - 30, 5, 22);

        var y = y0 + padY;
        texts.forEach(t => { t.setPosition(0, y); y += t.displayHeight + (t.gapAfter === undefined ? gap : t.gapAfter); });
        box.add([glow, g].concat(texts));
        return {box: box, w: w, h: h};
    },

    // one frame at a time: a second message waits until the first has slid away
    frame(scene, lines, color, done, shown){
        if(scene.neonActive){ (scene.neonQueue = scene.neonQueue || []).push([lines, color, done, shown]); return null; }
        scene.neonActive = true;
        var H = config.height, f = this.build(scene, lines, color), box = f.box, h = f.h;
        box.setPosition(config.width / 2, H + 200).setDepth(15);
        scene.tweens.add({targets: box, y: H - 22 - h / 2, duration: this.SLIDE_IN, ease: 'Cubic.easeOut'});
        scene.tweens.add({targets: box, y: H + h / 2 + 30, delay: this.SLIDE_IN + (shown || this.SHOWN), duration: this.SLIDE_OUT, ease: 'Cubic.easeIn',
            onComplete: () => {
                box.destroy(); scene.neonActive = false;
                if(done) done();
                var next = scene.neonQueue && scene.neonQueue.shift();
                if(next) this.frame(scene, next[0], next[1], next[2], next[3]);
            }});
        return box;
    },

    // the same frame in the middle of the screen: it pops in, stays `ms`, then fades. `done` runs when it starts to fade.
    panel(scene, lines, color, ms, done){
        var f = this.build(scene, lines, color), box = f.box;
        box.setPosition(config.width / 2, config.height / 2).setDepth(18).setAlpha(0).setScale(0.88);
        scene.tweens.add({targets: box, alpha: 1, scale: 1, duration: 260, ease: 'Back.easeOut'});
        scene.time.delayedCall(ms, () => {
            if(done) done();
            scene.tweens.add({targets: box, alpha: 0, scale: 1.04, duration: 450, onComplete: () => box.destroy()});
        });
        return box;
    },

    // ----- 67! -----
    sixtySeven(scene){
        var coins = SAVE.data.coins | 0, prev = scene.s67;
        scene.s67 = {coins: coins};
        if(!prev) return;                                                  // the first look only remembers the number
        var has = c => String(c).indexOf('67') >= 0;
        if(has(coins) && !has(prev.coins)) this.flash67(scene);           // the energy count just got a 67 in it (67, 167, 670, 1670 ...)
    },

    flash67(scene){
        if(scene.show67) return;                                           // one at a time
        scene.show67 = true;
        this.pop(scene, "67!", 800, () => { scene.show67 = false; });
        if(scene.upgradeSound) playSfx(scene.upgradeSound, 0.6, 0, 1.4);
    },

    // big bright text in the middle of the screen (yellow, purple shadow, pink glow): pops in, wiggles, then fades out
    // used for the 67! flash and the countdown to the hyperdrive
    pop(scene, text, hold, done){
        var W = config.width, H = config.height, objs = [];
        var mk = (dx, dy, tint, blend) => {
            var t = scene.add.bitmapText(W / 2 + dx, H * 0.42 + dy, "pixelFont", text, 16).setOrigin(0.5).setScale(11).setDepth(30).setTint(tint);
            if(blend) t.setBlendMode(blend);
            objs.push(t); return t;
        };
        mk(7, 7, 0x4a0066);                                                // dark purple shadow
        mk(0, 0, 0xff2fd2, Phaser.BlendModes.ADD).setAlpha(0.55).setScale(12.5);          // pink glow
        var main = mk(0, 0, 0xffee33);                                     // the bright yellow text
        objs.forEach(o => o.setAlpha(o === objs[1] ? 0.55 : 1));
        objs.forEach(o => { var s = o.scale; o.setScale(s * 0.3); scene.tweens.add({targets: o, scale: s, duration: 220, ease: 'Back.easeOut'}); });
        scene.tweens.add({targets: main, angle: {from: -4, to: 4}, duration: 120, yoyo: true, repeat: Math.max(1, Math.round(hold / 240) - 1)});
        scene.tweens.add({targets: objs, alpha: 0, delay: hold, duration: 200, onComplete: () => { objs.forEach(o => o.destroy()); if(done) done(); }});
    }
};
