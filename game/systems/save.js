// Progress saved in the browser (localStorage). No server needed.
var SAVE = {
    KEY: 'baus_and_bin_save_v1',
    data: null,

    defaults(){
        return {coins: 0, highScore: 0, pilot: 'baus', musicVolume: 0.6, sfxVolume: 0.8,
                stagesUnlocked: 0,      // highest stage you can start from (0 = stage 1)
                introSeen: false,
                stars: {},              // level index -> 1..3 stars
                explorer: {best: 0, runs: 0, totalLY: 0, planets: [], missions: 0},   // endless mode: best distance, runs, discovered planet seeds
                
                upgrades: {damage: 0, fire: 0, speed: 0, lives: 0, shield: 0, duration: 0}};
    },

    load(){
        var d = this.defaults();
        try{
            var saved = JSON.parse(localStorage.getItem(this.KEY));
            if(saved){
                d.coins = saved.coins | 0;
                d.highScore = saved.highScore | 0;
                if(PILOTS[saved.pilot]) d.pilot = saved.pilot;
                d.stagesUnlocked = Math.min(Math.max(saved.stagesUnlocked | 0, 0), STAGES.length - 1);
                d.introSeen = !!saved.introSeen;
                if(saved.stars && typeof saved.stars === 'object') for(var i in saved.stars) d.stars[i] = Math.min(3, Math.max(0, saved.stars[i] | 0));
                var ex = saved.explorer;
                if(ex && typeof ex === 'object'){
                    d.explorer.best = Math.max(0, +ex.best || 0);
                    d.explorer.runs = ex.runs | 0;
                    d.explorer.missions = ex.missions | 0;
                    d.explorer.totalLY = Math.max(0, +ex.totalLY || 0);
                    if(Array.isArray(ex.planets)) d.explorer.planets = ex.planets.filter(n => typeof n === 'number').slice(0, 500);
                }
                if(typeof saved.musicVolume === 'number') d.musicVolume = Math.min(1, Math.max(0, saved.musicVolume));
                if(typeof saved.sfxVolume === 'number') d.sfxVolume = Math.min(1, Math.max(0, saved.sfxVolume));
                for(var k in d.upgrades) d.upgrades[k] = (saved.upgrades && saved.upgrades[k]) | 0;
            }
        }catch(e){ /* no storage or bad data: start fresh */ }
        this.data = d;
        return d;
    },

    write(){
        try{ localStorage.setItem(this.KEY, JSON.stringify(this.data)); }catch(e){}
    },

    reset(){
        this.data = this.defaults();
        this.write();
    }
};
