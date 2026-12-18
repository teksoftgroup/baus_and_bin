class Beam extends Phaser.GameObjects.Sprite{
    // vy: vertical speed (triple shot fans the beams out), damageMult: side beams hit a bit softer
    // opts (charged shots): scale, pierce (flies through enemies), speed, range
    constructor(scene, vy, damageMult, opts){
        opts = opts || {};
        var x = scene.ship.x + 90 + (opts.scale ? opts.scale * 14 : 0);
        var y = scene.ship.y + (opts.dy || 0);

        super(scene, x, y, "beam");
        scene.add.existing(this);

        this.startX = x;
        this.damageMult = damageMult || 1;
        this.pierce = !!opts.pierce;
        this.multi = !!opts.multi;                       // part of a triple / double / bounce volley
        this.hits = this.pierce ? new Set() : null;      // enemies a piercing beam already hurt
        // on a wide screen enemies park farther right, so beams fly farther too (800 px wide = the original range)
        this.range = (opts.range || settings.beamRange) + Math.max(0, config.width - 800);
        var speed = opts.speed || settings.beamSpeed;

        this.play("beam_anim");
        if(opts.scale) this.setScale(opts.scale);
        scene.physics.world.enableBody(this);
        this.body.velocity.x = speed;
        this.body.velocity.y = vy || 0;
        this.setAngle(Phaser.Math.RadToDeg(Math.atan2(vy || 0, speed)));
        if(opts.bounce){                       // blue beam that ricochets off the top, bottom and cave walls
            this.bounce = true; this.bounces = 0; this.maxBounces = 10;
        }
        if(opts.tint) this.setTint(opts.tint);      // bounce volley: all three beams get the same wash so it reads as a different shot
        scene.projectiles.add(this);
    }

    update(){
        if(this.bounce) return this.updateBounce();
        // beams fizzle out after a while, so they can't hit things far off to the right
        if(this.x - this.startX > this.range || this.x > config.width + 120 || this.y < 20 || this.y > config.height + 10)
            this.destroy();
    }

    updateBounce(){
        var cave = this.scene.cave && this.scene.cave.active ? this.scene.cave : null, b = this.body;
        var hit = 0;                                          // -1 hit the ceiling, 1 hit the floor
        if(cave){
            if(cave.solidAt(this.x, this.y)){
                var e = cave.edgesAt(this.x);
                hit = this.y < (e.ceil + e.floor) / 2 ? -1 : 1;
                this.y = hit < 0 ? e.ceil + 3 : e.floor - 3;
            }
        }
        else if(this.y < 30){ hit = -1; this.y = 30; }
        else if(this.y > config.height - 10){ hit = 1; this.y = config.height - 10; }
        if(hit){
            if(++this.bounces > this.maxBounces) return this.destroy();
            b.velocity.y = Math.abs(b.velocity.y) * -hit;
            this.setAngle(Phaser.Math.RadToDeg(Math.atan2(b.velocity.y, b.velocity.x)));
            playSfx(this.scene.hurtSound, 0.12, 0.3, 1.6);
        }
        if(this.x > config.width + 120 || this.x < -60) this.destroy();
    }
}
