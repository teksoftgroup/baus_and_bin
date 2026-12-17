// ---- Explorer mode MISSIONS: 3 are given at the start of every run. Finish one for energy pellets. ----
// A mission listens to game events:  kill {type, charged}   pellet   planet   boss   hit   and the distance flown.
//   tiers: [target, reward] from easy to hard
var MISSION_TYPES = [
    {id: 'kills',   text: n => 'DESTROY ' + n + ' ENEMIES',              evt: 'kill',   tiers: [[25, 15], [45, 30], [70, 50]]},
    {id: 'rocks',   text: n => 'SHATTER ' + n + ' ASTEROIDS',            evt: 'kill',   tiers: [[12, 15], [20, 30], [35, 50]], match: d => d.type.indexOf('asteroid') === 0},
    {id: 'pellets', text: n => 'COLLECT ' + n + ' PELLETS',              evt: 'pellet', tiers: [[20, 15], [35, 30], [60, 50]]},
    {id: 'planets', text: n => 'DISCOVER ' + n + (n === 1 ? ' PLANET' : ' PLANETS'), evt: 'planet', tiers: [[1, 20], [2, 40], [3, 70]]},
    {id: 'bosses',  text: n => 'DEFEAT ' + (n === 1 ? 'A BOSS' : n + ' BOSSES'), evt: 'boss', tiers: [[1, 25], [2, 60]]},
    {id: 'charge',  text: n => 'KILL ' + n + ' WITH CHARGE SHOTS',       evt: 'kill',   tiers: [[3, 20], [6, 40]], match: d => d.charged},
    {id: 'reach',   text: n => 'REACH ' + n + ' LY',                     special: 'reach', tiers: [[8, 15], [15, 30], [25, 50]]},
    {id: 'clean',   text: n => 'FLY ' + n + ' LY WITHOUT A HIT',         special: 'clean', tiers: [[3, 20], [5, 35], [8, 60]]}
];

class MissionTracker{
    constructor(){
        this.cleanFrom = 0;
        this.list = [];
        var types = Phaser.Utils.Array.Shuffle(MISSION_TYPES.slice()).slice(0, 3);
        types.forEach(t => {
            var tier = Phaser.Math.RND.weightedPick([0, 0, 1, 1, 2]);       // mostly easy and medium
            tier = Math.min(tier, t.tiers.length - 1);
            this.list.push({type: t, target: t.tiers[tier][0], reward: t.tiers[tier][1], value: 0, done: false});
        });
    }

    // returns the missions completed by this event
    track(evt, data, distance){
        var finished = [];
        this.list.forEach(m => {
            if(m.done) return;
            if(m.type.evt === evt && (!m.type.match || m.type.match(data || {}))) m.value++;
            if(evt === 'hit') this.cleanFrom = distance;
            if(m.type.special === 'reach') m.value = Math.floor(distance);
            if(m.type.special === 'clean') m.value = Math.floor(distance - this.cleanFrom);
            if(m.value >= m.target){ m.value = m.target; m.done = true; finished.push(m); }
        });
        return finished;
    }

    text(m){ return m.type.text(m.target); }
}

// the text lines for a neon box that lists the missions: what to do, the progress and the reward, done ones in green
function missionLines(list, head){
    var lines = head || [];
    lines.push({text: "MISSIONS", scale: 2.8, tint: 0x58d68d, gap: 14});
    list.forEach(m => {
        lines.push({text: (m.done ? "DONE   " : "") + m.type.text(m.target), scale: 1.6, tint: m.done ? 0x58d68d : 0xffffff, gap: 2});
        lines.push({text: m.done ? "+" + m.reward + " ENERGY EARNED" : m.value + " / " + m.target + "     REWARD +" + m.reward + " ENERGY", scale: 1.1, tint: m.done ? 0x58d68d : 0x7fe0ff, alpha: m.done ? 0.8 : 1, gap: 14});
    });
    return lines;
}
