var settings = {
    shipSpeed: 200,
    shipScale: 0.75,        // ship is drawn at 75% of the sprite size
    shipAccelFactor: 4.2,   // thrust, as a multiple of top speed (px/s^2). Lower = floatier
    shipDragFactor: 1.9,    // how fast it slows down when you let go. Lower = drifts further
    beamSpeed: 450,
    beamRange: 520,         // px a beam travels before fizzling
    beamCooldown: 180,      // ms between taps of SPACE

    playerLives: 3,
    maxLives: 5,
};

// touch steering feel
var TOUCH = {
    radius: 46,       // px the finger travels from centre to full speed (smaller = lighter touch)
    deadzone: 0.08,   // ignore tiny finger wobble
    follow: 30,       // how fast the ship catches up with the stick (higher = snappier)
    brake: 24         // how fast it stops when you let go
};

function zeroPad(number, size){
    var stringNumber = String(number);
    while(stringNumber.length < (size || 2)){
        stringNumber = "0" + stringNumber;
    }
    return stringNumber;
}

var config = {
    width: GAME_W,
    height: 600,
    backgroundColor: 0x000000,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: GAME_W,
        height: 600
    },
    input: {activePointers: 3},
    // order matters: scenes are drawn in this order, so the map, shop and options must come AFTER the game
    scene: [BootScene, TitleScene, PilotScene, StoryScene, GameScene, MapScene, ShopScene, OptionsScene, RocketScene, ChartScene, ElementsScene, StationScene, StationShopScene, GameOverScene, PlanetariumScene, ArrivalScene, CreditsScene, PerkScene, BadgesScene, MissionViewScene, BadgeToastScene],
    pixelArt: true,
    physics: {
        default: "arcade",
        arcade: {
            gravity: {y: 0},
            debug: false
        }
    }
};

// the durable save (IndexedDB) is loaded first; the game starts as soon as that is done
var game;
protectLoop();
SAVE.ready().then(() => { game = new Phaser.Game(config); });

function protectLoop(){
    var start = Phaser.Core.TimeStep.prototype.start;
    Phaser.Core.TimeStep.prototype.start = function(cb){
        start.call(this, cb);
        guard(this.raf);
    };
}

function guard(raf){
    var original = raf.callback, lastShown = 0;
    raf.callback = function(time){
        try{ original.call(this, time); }
        catch(err){
            console.error(err);
            var now = Date.now();
            if(now - lastShown < 4000) return;               // one message at a time, not one per frame
            lastShown = now;
            var box = document.getElementById('game-error');
            if(!box){
                box = document.createElement('div'); box.id = 'game-error';
                box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:98;background:rgba(120,0,0,0.85);color:#fff;font:11px monospace;padding:3px 6px;pointer-events:none;text-align:center';
                document.body.appendChild(box);
            }
            box.textContent = 'OOPS: ' + String(err && err.message).slice(0, 120) + (err && err.stack ? ' (' + String(err.stack.split('\n')[1] || '').trim().split('/').pop() + ')' : '');
            box.style.display = 'block';
            setTimeout(() => { box.style.display = 'none'; }, 6000);
        }
    };
}
