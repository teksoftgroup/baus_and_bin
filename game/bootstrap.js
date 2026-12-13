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

function zeroPad(number, size){
    var stringNumber = String(number);
    while(stringNumber.length < (size || 2)){
        stringNumber = "0" + stringNumber;
    }
    return stringNumber;
}

var config = {
    width: 800,
    height: 600,
    backgroundColor: 0x000000,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 800,
        height: 600
    },
    input: {activePointers: 3},
    // order matters: scenes are drawn in this order, so the map, shop and options must come AFTER the game
    scene: [BootScene, TitleScene, PilotScene, StoryScene, GameScene, MapScene, ShopScene, OptionsScene, GameOverScene, PlanetariumScene, CreditsScene, PerkScene],
    pixelArt: true,
    physics: {
        default: "arcade",
        arcade: {
            gravity: {y: 0},
            debug: false
        }
    }
};

var game = new Phaser.Game(config);
