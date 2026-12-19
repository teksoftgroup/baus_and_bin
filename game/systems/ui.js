// Stone pixel buttons (the look of the "old school game interface" template): a chunky bevelled slab with a
// light top edge, a darker ledge underneath and dark engraved text.
//   uiButton(scene, x, y, w, h, 'LABEL', onClick, {sub: 'small text', variant: 'stone'|'night', noInput: true, ...})
// The textures are drawn in code at 1/3 size and shown 3x bigger, so every "pixel" is chunky.

var UI_PIXEL = 3;
var UI_PALETTES = {
    stone: {outline: '#2b4560', face: '#8eb0c9', light: '#c4dcea', spark: '#e4f1f8', shade: '#6e93b0', ledge: '#527896', fleck: '#7ea2bc', text: 0x2c4962, textShadow: 0xcfe3f0},
    night: {outline: '#0c1a2c', face: '#1d3250', light: '#3c5b86', spark: '#5f80ad', shade: '#142640', ledge: '#0e1d33', fleck: '#243c5e', text: 0xf1c40f, textShadow: 0x000000}
};

// states: 'normal', 'hover', 'pressed', 'selected', 'disabled'
function stoneTexture(textures, w, h, variant, state){
    variant = variant || 'stone'; state = state || 'normal';
    var key = 'ui_' + variant + '_' + w + 'x' + h + '_' + state;
    if(textures.exists(key)) return key;
    var P = UI_PALETTES[variant], u = UI_PIXEL;
    var gw = Math.ceil(w / u), gh = Math.ceil(h / u);
    var cv = document.createElement('canvas'); cv.width = gw; cv.height = gh;
    var ctx = cv.getContext('2d');
    var lift = state === 'hover' || state === 'selected' ? 1 : 0;
    var pressed = state === 'pressed';
    var ledge = pressed ? 1 : 3;                          // a pressed button sinks: its ledge gets thinner
    var top = pressed ? 2 : 0;                            // ... and the face moves down
    var outline = state === 'selected' ? '#f1c40f' : P.outline;
    var mix = (hex, amt) => {                             // brighten or darken a '#rrggbb' colour
        var n = parseInt(hex.substr(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
        var f = c => Math.max(0, Math.min(255, Math.round(c + amt)));
        return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
    };
    var tone = (hex) => state === 'disabled' ? mix(hex, -30) : (lift ? mix(hex, 22) : hex);
    var hash = (x, y) => { var v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };

    for(var y = top; y < gh; y++){
        for(var x = 0; x < gw; x++){
            var corner = (x === 0 || x === gw - 1) && (y === top || y === gh - 1);
            if(corner) continue;
            var c;
            var border = x === 0 || x === gw - 1 || y === top || y === gh - 1;
            if(border) c = outline;
            else if(y === top + 1 || x === 1) c = tone(P.light);                       // lit top and left edges
            else if(y >= gh - 1 - ledge) c = y === gh - 2 ? tone(P.ledge) : tone(P.shade); // the dark ledge
            else if(x === gw - 2) c = tone(P.shade);                                     // shaded right edge
            else{
                c = tone(P.face);
                var r = hash(x, y);
                if(r > 0.955) c = tone(P.fleck);                                          // a few stone flecks
                else if(r < 0.008) c = tone(P.spark);
            }
            ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1);
        }
    }
    // little highlight chip in the top-left corner like the template
    if(!pressed && gw > 6 && gh > 6){ ctx.fillStyle = tone(P.spark); ctx.fillRect(2, 2, 2, 1); }
    textures.addCanvas(key, cv);
    return key;
}

function uiButton(scene, x, y, w, h, label, onClick, opts){
    opts = opts || {};
    var variant = opts.variant || 'stone', P = UI_PALETTES[variant];
    var img = scene.add.image(x, y, stoneTexture(scene.textures, w, h, variant, 'normal')).setScale(UI_PIXEL);
    img.setDepth(opts.depth !== undefined ? opts.depth : 5);
    var dx = opts.textDx || 0;                                   // shift the label sideways (e.g. to make room for an icon)
    var textScale = opts.textScale || Math.max(1, Math.min(2.4, (h - 14) / 20));
    var ty = opts.sub ? y - h * 0.14 : y;
    // engraved text: a light copy one step down-right, the dark text on top
    var shadow = scene.add.bitmapText(x + dx + 2, ty + 2, 'pixelFont', label, 16).setOrigin(0.5).setScale(textScale).setTint(P.textShadow).setDepth(img.depth + 1);
    var text = scene.add.bitmapText(x + dx, ty, 'pixelFont', label, 16).setOrigin(0.5).setScale(textScale).setTint(P.text).setDepth(img.depth + 2);
    var sub = null;
    if(opts.sub) sub = scene.add.bitmapText(x, y + h * 0.26, 'pixelFont', opts.sub, 16).setOrigin(0.5).setScale(opts.subScale || 0.8).setTint(P.text).setAlpha(0.85).setDepth(img.depth + 2);

    var b = {img: img, text: text, shadow: shadow, w: w, h: h, state: 'normal', selected: false, enabled: true};
    var all = () => [img, shadow, text, sub].filter(Boolean);
    b.setState = st => {
        b.state = st;
        img.setTexture(stoneTexture(scene.textures, w, h, variant, st));
        var dy = st === 'pressed' ? 4 : 0;
        shadow.y = ty + 2 + dy; text.y = ty + dy; if(sub) sub.y = y + h * 0.26 + dy;
    };
    b.setSelected = sel => { b.selected = sel; if(b.state !== 'pressed') b.setState(sel ? 'selected' : 'normal'); };
    b.setLabel = t => { shadow.setText(t); text.setText(t); };
    b.setVisible = v => { all().forEach(o => o.setVisible(v)); return b; };
    b.setPosition = (nx, ny) => { var dx = nx - img.x, dy = ny - img.y; all().forEach(o => { o.x += dx; o.y += dy; }); ty += dy; y = ny; return b; };
    b.setEnabled = en => { b.enabled = en; all().forEach(o => o.setAlpha(en ? 1 : 0.5)); b.setState(en ? (b.selected ? 'selected' : 'normal') : 'disabled'); if(img.input) img.input.enabled = en; };
    b.destroy = () => all().forEach(o => o.destroy());

    if(!opts.noInput){
        img.setInteractive({useHandCursor: true});
        img.on('pointerover', () => { if(b.enabled && b.state === 'normal') b.setState('hover'); if(opts.onHover) opts.onHover(); });
        img.on('pointerout', () => { if(b.enabled) b.setState(b.selected ? 'selected' : 'normal'); });
        img.on('pointerdown', () => { if(b.enabled) b.setState('pressed'); });
        img.on('pointerup', () => {
            if(!b.enabled) return;
            var was = b.state === 'pressed';
            b.setState(b.selected ? 'selected' : 'hover');
            if(was && onClick) onClick();
        });
        img.on('pointerupoutside', () => { if(b.enabled) b.setState(b.selected ? 'selected' : 'normal'); });
    }
    return b;
}

// a big stone panel (no text), e.g. the perk cards
function uiPanel(scene, x, y, w, h, variant, depth){
    var img = scene.add.image(x, y, stoneTexture(scene.textures, w, h, variant || 'night', 'normal')).setScale(UI_PIXEL);
    if(depth !== undefined) img.setDepth(depth);
    img.setSelected = sel => img.setTexture(stoneTexture(scene.textures, w, h, variant || 'night', sel ? 'selected' : 'normal'));
    return img;
}
