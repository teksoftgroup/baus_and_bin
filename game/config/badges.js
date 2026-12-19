// BADGES: things to collect for playing well. Add a row to BADGES to add a badge.
//  id, name, desc   : what it is called and how you earn it
//  tier             : bronze, silver, gold or platinum (the colour of the medal)
//  g                : the short text on the medal (or icon: 'star' for a gold star)
//  test(d)          : true when the save data `d` says you earned it (checked after every save)
//  prog(d)          : optional [now, goal] to show progress on the badge screen
//  event: true      : earned by a moment in the game: call Badges.award(id) there
var BADGE_TIERS = {
    bronze:   {ring: 0xcd7f32, face: 0x8a5522, name: 'BRONZE'},
    silver:   {ring: 0xdfe6ee, face: 0x7f8c9a, name: 'SILVER'},
    gold:     {ring: 0xf1c40f, face: 0xa97c00, name: 'GOLD'},
    platinum: {ring: 0x7fe0ff, face: 0x2a7fa8, name: 'PLATINUM'}
};

function badgeStars(d){ var n = 0; for(var k in d.stars) n += d.stars[k] | 0; return n; }
function badgeCleared(d){ var n = 0; for(var i = 0; i < LEVELS.length; i++) if((d.stars[i] | 0) > 0) n++; return n; }
function badgePerfect(d){ var n = 0; for(var i = 0; i < LEVELS.length; i++) if((d.stars[i] | 0) >= 3) n++; return n; }
function badgeStageDone(d, si){
    var from = STAGE_START[si], to = si + 1 < STAGE_START.length ? STAGE_START[si + 1] : LEVELS.length;
    for(var i = from; i < to; i++) if(!((d.stars[i] | 0) > 0)) return false;
    return true;
}

function badgeHardCleared(d){ var n = 0; for(var i = 0; i < LEVELS.length; i++) if((d.hardStars[i] | 0) > 0) n++; return n; }
function badgeHardPerfect(d){ var n = 0; for(var i = 0; i < LEVELS.length; i++) if((d.hardStars[i] | 0) >= 3) n++; return n; }
function badgeHardStageDone(d, si){
    var from = STAGE_START[si], to = si + 1 < STAGE_START.length ? STAGE_START[si + 1] : LEVELS.length;
    for(var i = from; i < to; i++) if(!((d.hardStars[i] | 0) > 0)) return false;
    return true;
}

var BADGES = [
    // ----- the story -----
    {id: 'first_light', name: 'FIRST LIGHT',    desc: 'CLEAR YOUR FIRST LEVEL',             tier: 'bronze', g: '1',   test: d => badgeCleared(d) >= 1},
    {id: 'stage_0',     name: 'EARTH ORBIT',    desc: 'CLEAR EVERY LEVEL OF EARTH ORBIT',   tier: 'silver', g: 'S1',  test: d => badgeStageDone(d, 0)},
    {id: 'stage_1',     name: 'BELT BREAKER',   desc: 'CLEAR EVERY LEVEL OF THE ASTEROID BELT', tier: 'silver', g: 'S2', test: d => badgeStageDone(d, 1)},
    {id: 'stage_2',     name: 'CAVE EXPLORER',  desc: 'CLEAR EVERY LEVEL OF THE DEEP CAVES', tier: 'silver', g: 'S3', test: d => badgeStageDone(d, 2)},
    {id: 'stage_3',     name: 'FLEET BUSTER',   desc: 'CLEAR EVERY LEVEL OF THE ALIEN FLEET', tier: 'silver', g: 'S4', test: d => badgeStageDone(d, 3)},
    {id: 'stage_4',     name: 'FINAL APPROACH', desc: 'CLEAR EVERY LEVEL OF THE FINAL APPROACH', tier: 'silver', g: 'S5', test: d => badgeStageDone(d, 4)},
    {id: 'all_clear',   name: 'EARTH 2.0 BOUND', desc: 'CLEAR EVERY LEVEL IN THE STORY',    tier: 'gold',   g: 'ALL', test: d => badgeCleared(d) >= LEVELS.length, prog: d => [badgeCleared(d), LEVELS.length]},
    {id: 'stars_10',    name: 'STAR COLLECTOR', desc: 'EARN 10 STARS',                      tier: 'bronze', icon: 'star', test: d => badgeStars(d) >= 10, prog: d => [badgeStars(d), 10]},
    {id: 'stars_30',    name: 'STAR HUNTER',    desc: 'EARN 30 STARS',                      tier: 'silver', icon: 'star', test: d => badgeStars(d) >= 30, prog: d => [badgeStars(d), 30]},
    {id: 'stars_all',   name: 'STAR COMMANDER', desc: 'EARN 3 STARS ON EVERY LEVEL',        tier: 'platinum', icon: 'star', test: d => badgePerfect(d) >= LEVELS.length, prog: d => [badgePerfect(d), LEVELS.length]},
    {id: 'kills_100',   name: 'ROOKIE GUNNER',  desc: 'DEFEAT 100 ENEMIES',                 tier: 'bronze', g: '100', test: d => d.kills >= 100,  prog: d => [d.kills, 100]},
    {id: 'kills_500',   name: 'ACE PILOT',      desc: 'DEFEAT 500 ENEMIES',                 tier: 'silver', g: '500', test: d => d.kills >= 500,  prog: d => [d.kills, 500]},
    {id: 'kills_2000',  name: 'LIVING LEGEND',  desc: 'DEFEAT 2000 ENEMIES',                tier: 'gold',   g: '2K',  test: d => d.kills >= 2000, prog: d => [d.kills, 2000]},

    // ----- HARD mode only (these count the levels cleared while the difficulty was HARD) -----
    {id: 'hard_1',      name: 'CHALLENGER',     desc: 'CLEAR A LEVEL ON HARD',              tier: 'bronze', g: 'H',   test: d => badgeHardCleared(d) >= 1},
    {id: 'hard_stage',  name: 'IRON PILOT',     desc: 'CLEAR A WHOLE STAGE ON HARD',        tier: 'silver', g: 'H3',  test: d => STAGES.some((s, si) => badgeHardStageDone(d, si))},
    {id: 'hard_stars',  name: 'ACE ON HARD',    desc: 'EARN 3 STARS ON 5 LEVELS ON HARD',   tier: 'gold',   icon: 'star', test: d => badgeHardPerfect(d) >= 5, prog: d => [badgeHardPerfect(d), 5]},
    {id: 'hard_home',   name: 'HOME THE HARD WAY', desc: 'BEAT THE FINAL BOSS ON HARD',     tier: 'platinum', g: 'H15', test: d => (d.hardStars[LEVELS.length - 1] | 0) > 0},

    // ----- Explorer -----
    {id: 'ly_5',        name: 'FIRST VOYAGE',   desc: 'FLY 5 LIGHT YEARS IN EXPLORER',      tier: 'bronze', g: '5',   test: d => d.explorer.best >= 5,   prog: d => [Math.floor(d.explorer.best), 5]},
    {id: 'ly_25',       name: 'DEEP SPACE',     desc: 'FLY 25 LIGHT YEARS IN ONE RUN',      tier: 'silver', g: '25',  test: d => d.explorer.best >= 25,  prog: d => [Math.floor(d.explorer.best), 25]},
    {id: 'ly_100',      name: 'BEYOND THE MAP', desc: 'FLY 100 LIGHT YEARS IN ONE RUN',     tier: 'gold',   g: '100', test: d => d.explorer.best >= 100, prog: d => [Math.floor(d.explorer.best), 100]},
    {id: 'planets_1',   name: 'FIRST CONTACT',  desc: 'DISCOVER A PLANET',                  tier: 'bronze', g: '1',   test: d => d.explorer.planets.length >= 1},
    {id: 'planets_10',  name: 'PLANET HUNTER',  desc: 'DISCOVER 10 PLANETS',                tier: 'silver', g: '10',  test: d => d.explorer.planets.length >= 10, prog: d => [d.explorer.planets.length, 10]},
    {id: 'planets_30',  name: 'WORLD COLLECTOR', desc: 'DISCOVER 30 PLANETS',               tier: 'gold',   g: '30',  test: d => d.explorer.planets.length >= 30, prog: d => [d.explorer.planets.length, 30]},
    {id: 'elements_1',  name: 'CHEMIST',        desc: 'FIND A NEW ELEMENT',                 tier: 'bronze', g: 'Ex',  test: d => d.explorer.elements.length >= 1},
    {id: 'elements_12', name: 'LAB CHIEF',      desc: 'FIND 12 NEW ELEMENTS',               tier: 'silver', g: '12',  test: d => d.explorer.elements.length >= 12, prog: d => [d.explorer.elements.length, 12]},
    {id: 'elements_24', name: 'ALCHEMIST',      desc: 'FIND 24 NEW ELEMENTS',               tier: 'gold',   g: '24',  test: d => d.explorer.elements.length >= 24, prog: d => [d.explorer.elements.length, 24]},
    {id: 'elements_72', name: 'MASTER CHEMIST', desc: 'FIND 72 NEW ELEMENTS',               tier: 'gold',   g: '72',  test: d => d.explorer.elements.length >= 72, prog: d => [d.explorer.elements.length, 72]},
    {id: 'elements_all', name: 'TABLE COMPLETE', desc: 'FIND EVERY NEW ELEMENT',            tier: 'platinum', g: 'ALL', test: d => d.explorer.elements.length >= ELEMENTS.length, prog: d => [d.explorer.elements.length, ELEMENTS.length]},
    {id: 'missions_10', name: 'MISSION CONTROL', desc: 'COMPLETE 10 EXPLORER MISSIONS',     tier: 'silver', g: 'M',   test: d => d.explorer.missions >= 10, prog: d => [d.explorer.missions, 10]},
    {id: 'dock',        name: 'DOCKED',         desc: 'VISIT A SPACE STATION',              tier: 'bronze', g: 'D',   event: true},
    {id: 'lander',      name: 'TOUCHDOWN',      desc: 'LAND ON A PLANET WITH LIFE',         tier: 'silver', g: 'L',   event: true},
    {id: 'prospector',  name: 'PROSPECTOR',     desc: 'MINE 10 RARE ORES ON PLANETS',       tier: 'silver', g: 'Ore', test: d => d.explorer.oreMined >= 10, prog: d => [d.explorer.oreMined, 10]},
    {id: 'spaghetti',   name: 'SPAGHETTI',      desc: 'FALL INTO A BLACK HOLE',             tier: 'bronze', g: 'BH',  event: true},

    // ----- the big one: every other badge -----
    {id: 'all_badges',  name: 'COMPLETIONIST',  desc: 'EARN EVERY OTHER BADGE',             tier: 'platinum', g: 'ALL', test: d => BADGES.every(b => b.id === 'all_badges' || (d.badges && d.badges[b.id])),
     prog: d => [BADGES.filter(b => b.id !== 'all_badges' && d.badges && d.badges[b.id]).length, BADGES.length - 1]}
];

var Badges = {
    queue: [],            // badges earned but not announced yet (BadgeToastScene shows them)

    has(id){ return !!(SAVE.data && SAVE.data.badges && SAVE.data.badges[id]); },
    count(){ return BADGES.filter(b => this.has(b.id)).length; },

    // checks every badge against the save; returns the ones just earned (does not save by itself)
    evaluate(){
        var d = SAVE.data, fresh = [];
        if(!d) return fresh;
        if(!d.badges) d.badges = {};
        BADGES.forEach(b => {
            if(d.badges[b.id] || !b.test) return;
            var ok = false;
            try{ ok = !!b.test(d); }catch(e){}
            if(ok){ d.badges[b.id] = Date.now(); fresh.push(b); this.queue.push(b); }
        });
        // earning one can complete the "every badge" one
        if(fresh.length) this.evaluate();
        return fresh;
    },

    // a badge earned by a moment in the game (a first landing, a black hole...)
    award(id){
        var d = SAVE.data, b = BADGES.find(x => x.id === id);
        if(!d || !b || (d.badges && d.badges[id])) return;
        if(!d.badges) d.badges = {};
        d.badges[id] = Date.now();
        this.queue.push(b);
        SAVE.write();
    }
};

// draws a medal (a round badge with a ribbon). Returns every object it made so the caller can destroy or move them.
function badgeMedal(scene, x, y, r, b, got, depth){
    var objs = [], T = BADGE_TIERS[b.tier], depth0 = depth || 3;
    var g = scene.add.graphics().setDepth(depth0); objs.push(g);
    var ring = got ? T.ring : 0x3a4468, face = got ? T.face : 0x151c38;
    g.fillStyle(got ? 0xc0392b : 0x242c4a, 1).fillTriangle(x - r * 0.55, y + r * 0.5, x - r * 0.1, y + r * 0.5, x - r * 0.5, y + r * 1.25);        // the ribbon tails
    g.fillStyle(got ? 0x2e86c1 : 0x242c4a, 1).fillTriangle(x + r * 0.1, y + r * 0.5, x + r * 0.55, y + r * 0.5, x + r * 0.5, y + r * 1.25);
    g.fillStyle(0x000000, 0.35).fillCircle(x + 2, y + 3, r);
    g.fillStyle(ring, 1).fillCircle(x, y, r);
    g.fillStyle(face, 1).fillCircle(x, y, r * 0.78);
    g.lineStyle(2, 0xffffff, got ? 0.55 : 0.12).beginPath().arc(x, y, r * 0.88, Math.PI * 1.1, Math.PI * 1.65).strokePath();      // a shine
    if(got){
        if(b.icon === 'star') objs.push(scene.add.image(x, y, 'gold_star').setDisplaySize(r * 1.1, r * 1.1).setDepth(depth0 + 1));
        else{
            var len = (b.g || '').length, sc = len <= 1 ? 2.6 : (len === 2 ? 2 : 1.4) * r / 36;
            if(len <= 1) sc = 2.6 * r / 36;
            objs.push(scene.add.bitmapText(x, y, "pixelFont", b.g || '', 16).setOrigin(0.5).setScale(sc).setDepth(depth0 + 1).setTint(0xffffff));
        }
    }
    else objs.push(scene.add.bitmapText(x, y, "pixelFont", "?", 16).setOrigin(0.5).setScale(2.4 * r / 36).setDepth(depth0 + 1).setTint(0x3a4468));
    return objs;
}
