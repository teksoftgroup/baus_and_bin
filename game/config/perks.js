// ---- Explorer mode RUN PERKS: at the start of every sector you pick 1 of 3. They last until the run ends. ----
//   frame  : picture from powerups.png     max : how many times it can be picked     weight : how often it is offered
//   (the effects are in applyPerk() in game/systems/explorer.js)
var PERKS = {
    plating:  {frame: 0, name: 'SHIELD PLATING', desc: '+1 SHIELD NOW AND +1 MAX SHIELD',     max: 3, weight: 10},
    life:     {frame: 3, name: 'EXTRA LIFE',     desc: '+1 LIFE AND +1 MAX LIVES',            max: 3, weight: 6},
    rapid:    {frame: 1, name: 'RAPID FIRE',     desc: 'SHOOT FASTER. HOLD FIRE TO AUTO-FIRE', max: 4, weight: 10},
    damage:   {frame: 4, name: 'HEAVY BEAMS',    desc: 'YOUR BEAMS HIT 30% HARDER',           max: 4, weight: 10},
    engines:  {frame: 7, name: 'ENGINES',        desc: 'THE SHIP FLIES 10% FASTER',           max: 3, weight: 8},
    magnet:   {frame: 5, name: 'PELLET MAGNET',  desc: 'PICKUPS FLY TO YOUR SHIP',            max: 1, weight: 6},
    charge:   {frame: 8, name: 'CHARGE CORE',    desc: 'CHARGE SHOT ALWAYS ON. MORE: CHARGES FASTER', max: 3, weight: 6},
    triple:   {frame: 2, name: 'TRIPLE SHOT',    desc: 'THREE BEAMS EVERY SHOT',              max: 1, weight: 3},
    greed:    {frame: 6, name: 'ENERGY BOOST',   desc: 'EVERY PELLET GIVES +1 EXTRA ENERGY',  max: 2, weight: 7},
    scanner:  {frame: 6, name: 'PLANET SCANNER', desc: 'SCAN FROM FARTHER AWAY, TWICE AS FAST', max: 2, weight: 6},
    regen:    {frame: 0, name: 'SHIELD REGEN',   desc: 'A SHIELD RECHARGES EVERY 30 SECONDS', max: 2, weight: 6}
};
