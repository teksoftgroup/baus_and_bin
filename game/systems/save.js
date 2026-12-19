// Progress saved in the browser. No server needed, but it is ready for one.
//  - localStorage is the fast, synchronous copy the game reads and writes all the time.
//  - IndexedDB is the durable copy (more room, harder for the browser to clear). Every write is mirrored to it a moment later.
//    At start-up SAVE.ready() compares the two and keeps the newer one, so an older localStorage-only save is migrated.
//  - Every write bumps a revision number. SAVE.uploader (set later, when there is a backend) is called with the newest
//    revision that was not uploaded yet: see the "backend hook" below.
var SAVE = {
    KEY: 'baus_and_bin_save_v1',
    META_KEY: 'baus_and_bin_meta_v1',     // {rev, updatedAt, deviceId, syncedRev}: small, so it is also kept in localStorage
    DB_NAME: 'baus_and_bin',
    data: null,
    meta: null,
    uploader: null,                       // backend hook: async function(record) -> true when the server has it

    defaults(){
        return {coins: 0, highScore: 0, kills: 0, pilot: 'baus', musicVolume: 0.6, sfxVolume: 0.8,
                stagesUnlocked: 0,      // highest stage you can start from (0 = stage 1)
                introSeen: false,
                touchTutorial: false,   // the steering / firing guide on the first level of a phone or tablet has been shown
                difficulty: 'medium',   // easy, medium or hard (game/config/difficulty.js)
                hardStars: {},          // level index -> best stars earned on HARD (for the hard-only badges)
                badges: {},             // badge id -> when it was earned (see game/config/badges.js)
                stars: {},              // level index -> 1..3 stars
                explorer: {best: 0, runs: 0, totalLY: 0, planets: [], missions: 0, elements: [], ore: 0, oreMined: 0},   // endless mode: best distance, runs, discovered planet seeds
                
                upgrades: {damage: 0, fire: 0, speed: 0, lives: 0, shield: 0, duration: 0}};
    },

    load(){
        var d = this.defaults();
        try{
            var saved = JSON.parse(localStorage.getItem(this.KEY));
            if(saved){
                d.coins = saved.coins | 0;
                d.highScore = saved.highScore | 0;
                d.kills = Math.max(0, saved.kills | 0);
                if(PILOTS[saved.pilot]) d.pilot = saved.pilot;
                d.stagesUnlocked = Math.min(Math.max(saved.stagesUnlocked | 0, 0), STAGES.length - 1);
                d.introSeen = !!saved.introSeen;
                d.touchTutorial = !!saved.touchTutorial;
                if(DIFFICULTIES[saved.difficulty]) d.difficulty = saved.difficulty;
                if(saved.hardStars && typeof saved.hardStars === 'object') for(var h in saved.hardStars) d.hardStars[h] = Math.min(3, Math.max(0, saved.hardStars[h] | 0));
                if(saved.badges && typeof saved.badges === 'object') BADGES.forEach(b => { if(+saved.badges[b.id] > 0) d.badges[b.id] = +saved.badges[b.id]; });
                if(saved.stars && typeof saved.stars === 'object') for(var i in saved.stars) d.stars[i] = Math.min(3, Math.max(0, saved.stars[i] | 0));
                var ex = saved.explorer;
                if(ex && typeof ex === 'object'){
                    d.explorer.best = Math.max(0, +ex.best || 0);
                    d.explorer.runs = ex.runs | 0;
                    d.explorer.missions = ex.missions | 0;
                    d.explorer.ore = Math.max(0, ex.ore | 0);
                    d.explorer.oreMined = Math.max(0, ex.oreMined | 0);
                    d.explorer.totalLY = Math.max(0, +ex.totalLY || 0);
                    if(Array.isArray(ex.elements)) d.explorer.elements = ex.elements.filter((n, i, a) => Number.isInteger(n) && n >= 0 && n < ELEMENTS.length && a.indexOf(n) === i);
                    if(Array.isArray(ex.planets)) d.explorer.planets = ex.planets.filter(n => typeof n === 'number').slice(0, 500);
                }
                if(typeof saved.musicVolume === 'number') d.musicVolume = Math.min(1, Math.max(0, saved.musicVolume));
                if(typeof saved.sfxVolume === 'number') d.sfxVolume = Math.min(1, Math.max(0, saved.sfxVolume));
                for(var k in d.upgrades) d.upgrades[k] = (saved.upgrades && saved.upgrades[k]) | 0;
            }
        }catch(e){ /* no storage or bad data: start fresh */ }
        this.data = d;
        Badges.evaluate();          // badges you already deserve (e.g. from before badges existed) are given right away
        return d;
    },

    write(){
        Badges.evaluate();          // progress may have earned a badge
        try{ localStorage.setItem(this.KEY, JSON.stringify(this.data)); }catch(e){}
        var m = this.getMeta();
        m.rev++; m.updatedAt = Date.now();
        this.saveMeta();
        this.scheduleFlush();
    },

    // ---------- revision info (which device, which version, what the server already has) ----------
    getMeta(){
        if(this.meta) return this.meta;
        var m = null;
        try{ m = JSON.parse(localStorage.getItem(this.META_KEY)); }catch(e){}
        if(!m || typeof m !== 'object') m = {};
        m.rev = m.rev | 0; m.updatedAt = +m.updatedAt || 0; m.syncedRev = m.syncedRev | 0;
        if(!m.deviceId) m.deviceId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        return this.meta = m;
    },

    saveMeta(){
        try{ localStorage.setItem(this.META_KEY, JSON.stringify(this.meta)); }catch(e){}
    },

    // ---------- IndexedDB (every call is safe: if the browser has no IndexedDB we just keep using localStorage) ----------
    db(){
        if(this.dbPromise) return this.dbPromise;
        this.dbPromise = new Promise(resolve => {
            try{
                var req = indexedDB.open(this.DB_NAME, 1);
                req.onupgradeneeded = () => { req.result.createObjectStore('saves', {keyPath: 'slot'}); };
                req.onsuccess = () => resolve(req.result);
                req.onerror = req.onblocked = () => resolve(null);
            }catch(e){ resolve(null); }
        });
        return this.dbPromise;
    },

    idbGet(slot){
        return this.db().then(db => !db ? null : new Promise(resolve => {
            try{
                var r = db.transaction('saves').objectStore('saves').get(slot);
                r.onsuccess = () => resolve(r.result || null);
                r.onerror = () => resolve(null);
            }catch(e){ resolve(null); }
        }));
    },

    idbPut(record){
        return this.db().then(db => !db ? false : new Promise(resolve => {
            try{
                var tx = db.transaction('saves', 'readwrite');
                tx.objectStore('saves').put(record);
                tx.oncomplete = () => resolve(true);
                tx.onerror = tx.onabort = () => resolve(false);
            }catch(e){ resolve(false); }
        }));
    },

    // what is stored (and what a backend would receive)
    record(){
        var m = this.getMeta();
        return {slot: 'main', data: this.data, rev: m.rev, updatedAt: m.updatedAt, deviceId: m.deviceId, syncedRev: m.syncedRev};
    },

    scheduleFlush(){
        if(this.flushTimer) return;
        this.flushTimer = setTimeout(() => this.flush(), 800);        // many writes in a second become one
    },

    flush(){
        clearTimeout(this.flushTimer); this.flushTimer = null;
        if(!this.data) return Promise.resolve();
        return this.idbPut(this.record()).then(() => this.syncNow());
    },

    // call once before the game starts: loads the durable copy and keeps whichever of the two copies is newer
    ready(){
        var self = this;
        var work = this.idbGet('main').then(rec => {
            var m = self.getMeta(), local = null;
            try{ local = localStorage.getItem(self.KEY); }catch(e){}
            if(rec && rec.data && (rec.updatedAt > m.updatedAt || (!local && rec.updatedAt >= m.updatedAt))){
                // the durable copy is newer (or localStorage was cleared): bring it back
                try{ localStorage.setItem(self.KEY, JSON.stringify(rec.data)); }catch(e){}
                m.rev = rec.rev | 0; m.updatedAt = rec.updatedAt; m.syncedRev = Math.max(m.syncedRev, rec.syncedRev | 0);
                self.saveMeta();
            }
            else if(local){
                // localStorage is newer, or this is an old save that was never copied: copy it over
                if(!m.updatedAt){ m.updatedAt = Date.now(); m.rev = Math.max(m.rev, 1); self.saveMeta(); }
                var parsed = null;
                try{ parsed = JSON.parse(local); }catch(e){}
                if(parsed){ var r = self.record(); r.data = parsed; return self.idbPut(r); }
            }
        }).catch(() => {});
        // a stuck database must never keep the game from starting
        var timeout = new Promise(resolve => setTimeout(resolve, 2500));
        if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});     // ask the browser not to clear it
        document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden' && self.flushTimer) self.flush(); });
        window.addEventListener('pagehide', () => { if(self.flushTimer) self.flush(); });
        return Promise.race([work, timeout]);
    },

    // ---------- backend hook ----------
    // Later: SAVE.uploader = async record => { const r = await fetch('/api/save', {method: 'POST', body: JSON.stringify(record)}); return r.ok; };
    // The record has the whole save in `data`, plus rev / updatedAt / deviceId so the server can resolve conflicts between devices.
    syncNow(){
        var m = this.getMeta();
        if(!this.uploader || this.syncing || m.rev <= m.syncedRev || !navigator.onLine) return Promise.resolve(false);
        this.syncing = true;
        var rec = this.record();
        return Promise.resolve().then(() => this.uploader(rec)).then(ok => {
            if(ok){
                m.syncedRev = Math.max(m.syncedRev, rec.rev);
                this.saveMeta();
                return this.idbPut(this.record());
            }
        }).catch(() => {}).then(() => { this.syncing = false; return true; });
    },

    // the whole save as text (for a manual backup, or to send to a server by hand)
    exportJSON(){ return JSON.stringify(this.record(), null, 1); },

    reset(){
        this.data = this.defaults();
        this.write();
    },

    // start over from zero (upgrades, stars, energy, kills, Explorer discoveries); only the volume settings are kept
    resetProgress(){
        var keep = {musicVolume: this.data.musicVolume, sfxVolume: this.data.sfxVolume, badges: this.data.badges, difficulty: this.data.difficulty};      // earned badges are kept
        this.data = Object.assign(this.defaults(), keep);
        this.write();
    },

    // the farthest level you may pick on the map: every level you cleared, plus the next one
    // (and always the first level of the highest stage you unlocked)
    maxPlayableLevel(){
        if(DEBUG) return LEVELS.length - 1;          // debug mode: every level is open
        var best = -1;
        for(var k in this.data.stars) if(this.data.stars[k] > 0) best = Math.max(best, +k);
        var frontier = Math.max(best + 1, STAGE_START[this.data.stagesUnlocked] || 0);
        return Math.min(frontier, LEVELS.length - 1);
    },

    // the story is finished once the last level (the Earth 2.0 boss) is cleared: Explorer and its collections open then
    storyDone(){
        if(DEBUG) return true;
        return (this.data.stars[LEVELS.length - 1] | 0) > 0;
    },

    // the level "Continue" would play: the first one you have not cleared yet (the last one once the game is beaten)
    nextLevel(){
        return this.maxPlayableLevel();
    }
};
