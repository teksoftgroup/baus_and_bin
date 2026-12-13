class Explosion extends Phaser.GameObjects.Sprite{
    constructor(scene, x, y, scale){
        super(scene, x, y, "explosion");
        scene.add.existing(this);
        if(scale) this.setScale(scale);
        this.setDepth(5);
        this.play("explode");
    }
}
