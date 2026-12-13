class Beam extends Phaser.GameObjects.Sprite{
    // vy: vertical speed (triple shot fans the beams out), damageMult: side beams hit a bit softer
    // opts (charged shots): scale, pierce (flies through enemies), speed, range
    constructor(scene, vy, damageMult, opts){
        opts = opts || {};
        var x = scene.ship.x + 90 + (opts.scale ? opts.scale * 14 : 0);
        var y = scene.ship.y;

        super(scene, x, y, "beam");
        scene.add.existing(this);

        this.startX = x;
        this.damageMult = damageMult || 1;
        this.pierce = !!opts.pierce;
        this.hits = this.pierce ? new Set() : null;      // enemies a piercing beam already hurt
        this.range = opts.range || settings.beamRange;
        var speed = opts.speed || settings.beamSpeed;

        this.play("beam_anim");
        if(opts.scale) this.setScale(opts.scale);
        scene.physics.world.enableBody(this);
        this.body.velocity.x = speed;
        this.body.velocity.y = vy || 0;
        this.setAngle(Phaser.Math.RadToDeg(Math.atan2(vy || 0, speed)));
        scene.projectiles.add(this);
    }

    update(){
        // beams fizzle out after a while, so they can't hit things far off to the right
        if(this.x - this.startX > this.range || this.x > config.width + 120 || this.y < 20 || this.y > config.height + 10)
            this.destroy();
    }
}
