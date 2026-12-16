// Procedural galaxies for Explorer: far, faint and slow shapes behind everything. A galaxy is a seed; the same seed
// always draws the same galaxy. Kinds: spiral, barred spiral, elliptical, ring. Drawn small, so they stay chunky pixels.
var GALAXY_COLORS = [
    ['#fff2c8', '#6fa8ff'], ['#ffe6b0', '#b36bff'], ['#ffffff', '#ff7ab8'], ['#ffd9a0', '#5fe0d0'], ['#fff6e0', '#ff9a5f']
];

function galaxyTextureKey(seed){ return 'galaxy_' + seed; }

function makeGalaxyTexture(textures, seed){
    var key = galaxyTextureKey(seed);
    if(textures.exists(key)) return key;
    var r = seededRng(seed), S = 96, c = S / 2;
    var cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var ctx = cv.getContext('2d');
    var roll = r(), kind = roll < 0.5 ? 'spiral' : (roll < 0.72 ? 'barred' : (roll < 0.88 ? 'elliptical' : 'ring'));
    var col = GALAXY_COLORS[Math.floor(r() * GALAXY_COLORS.length)];
    var tilt = r() * Math.PI, squash = 0.35 + r() * 0.6;          // seen from an angle
    var arms = 2 + Math.floor(r() * 3), wind = 2.2 + r() * 2.2;

    ctx.translate(c, c); ctx.rotate(tilt); ctx.scale(1, squash);
    var R = c - 6, rnd = () => (r() + r() + r() - 1.5) / 1.5;      // a bell-shaped random number, -1..1
    var mix = (t) => {                                              // core colour -> arm colour
        var a = parseInt(col[0].slice(1), 16), b = parseInt(col[1].slice(1), 16), m = (v, s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
        return 'rgb(' + m(a, 16) + ',' + m(a, 8) + ',' + m(a, 0) + ')';
    };
    var dot = (x, y, t, size, alpha) => { ctx.globalAlpha = alpha; ctx.fillStyle = mix(t); ctx.fillRect(Math.round(x), Math.round(y), size, size); };

    // soft glow behind everything
    var glow = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    glow.addColorStop(0, col[1] + '66'); glow.addColorStop(1, col[1] + '00');
    ctx.globalAlpha = 1; ctx.fillStyle = glow; ctx.fillRect(-c, -c * 1.6, S, S * 1.6);

    if(kind === 'elliptical'){
        for(var i = 0; i < 700; i++){
            var rr = Math.pow(r(), 1.7) * R, a = r() * Math.PI * 2;
            dot(Math.cos(a) * rr, Math.sin(a) * rr * 0.8, rr / R, 1 + (r() < 0.1 ? 1 : 0), 0.35 + 0.65 * (1 - rr / R));
        }
    }
    else if(kind === 'ring'){
        for(var i = 0; i < 650; i++){
            var a = r() * Math.PI * 2, rr = R * (0.62 + rnd() * 0.12);
            dot(Math.cos(a) * rr, Math.sin(a) * rr, 0.7, 1 + (r() < 0.12 ? 1 : 0), 0.5 + r() * 0.5);
        }
        for(var i = 0; i < 160; i++){ var a = r() * Math.PI * 2, rr = Math.pow(r(), 2) * R * 0.25; dot(Math.cos(a) * rr, Math.sin(a) * rr, 0, 1, 0.9); }
    }
    else{
        if(kind === 'barred'){                                       // a bright bar through the middle
            for(var i = 0; i < 260; i++){ var x = rnd() * R * 0.55, y = rnd() * R * 0.09; dot(x, y, Math.abs(x) / R, 1 + (r() < 0.2 ? 1 : 0), 0.9); }
        }
        var n = kind === 'barred' ? 760 : 980, start = kind === 'barred' ? 0.3 : 0.08;
        for(var i = 0; i < n; i++){
            var t = start + Math.pow(r(), 0.8) * (1 - start), arm = i % arms;
            var ang = arm * Math.PI * 2 / arms + t * wind * Math.PI + rnd() * 0.35;
            var rr = t * R + rnd() * 3;
            dot(Math.cos(ang) * rr, Math.sin(ang) * rr, t, 1 + (r() < 0.12 ? 1 : 0), 0.9 - 0.55 * t);
        }
    }
    // bright core
    var core = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.32);
    core.addColorStop(0, col[0] + 'ff'); core.addColorStop(0.5, col[0] + '88'); core.addColorStop(1, col[0] + '00');
    ctx.globalAlpha = 1; ctx.fillStyle = core; ctx.fillRect(-R, -R, R * 2, R * 2);
    textures.addCanvas(key, cv);
    return key;
}

// A comet seen from far away: a bright head with a long tail fading out behind it. The head is on the RIGHT
// of the picture (so rotate the sprite to the direction of travel).
function makeCometTexture(textures){
    if(textures.exists('comet')) return 'comet';
    var W = 160, H = 24, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d'), hx = W - 10, cy = H / 2;
    // the dust tail: wide and faint, tapering to nothing
    var g = ctx.createLinearGradient(0, 0, hx, 0);
    g.addColorStop(0, 'rgba(120,190,255,0)'); g.addColorStop(0.6, 'rgba(140,200,255,0.35)'); g.addColorStop(1, 'rgba(210,235,255,0.8)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(hx, cy - 8); ctx.lineTo(hx, cy + 8); ctx.closePath(); ctx.fill();
    // the ion tail: a thin bright line along the middle
    var g2 = ctx.createLinearGradient(0, 0, hx, 0);
    g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.fillStyle = g2; ctx.fillRect(10, cy - 1, hx - 10, 2);
    // a few sparks in the tail
    for(var i = 0; i < 40; i++){
        var x = Math.random() * hx, spread = (x / hx) * 8;
        ctx.fillStyle = 'rgba(255,255,255,' + (0.2 + 0.6 * x / hx) + ')';
        ctx.fillRect(Math.round(x), Math.round(cy + (Math.random() - 0.5) * spread * 2), 1, 1);
    }
    // the head: a glowing ball with a white core
    var hg = ctx.createRadialGradient(hx, cy, 0, hx, cy, 9);
    hg.addColorStop(0, 'rgba(255,255,255,1)'); hg.addColorStop(0.4, 'rgba(200,230,255,0.9)'); hg.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.fillStyle = hg; ctx.fillRect(hx - 10, cy - 10, 20, 20);
    textures.addCanvas('comet', cv);
    return 'comet';
}
