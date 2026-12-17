// The missions of this Explorer run, opened from the pause menu: what you did and what is left.
class MissionViewScene extends Phaser.Scene{
    constructor(){
        super("missionviewscene");
    }

    init(data){
        this.parentKey = data.parent;
        this.missions = data.missions || [];
        this.leaving = false;
    }

    create(){
        centerMenu(this);
        var W = MENU_W, H = config.height;
        this.add.rectangle(0, 0, W, H, 0x000000, 0.85).setOrigin(0, 0);
        var done = this.missions.filter(m => m.done).length;
        var lines = missionLines(this.missions, [{text: done + " OF " + this.missions.length + " DONE THIS RUN", scale: 1.3, tint: 0x9aa6c8, gap: 12}]);
        lines.push({text: IS_TOUCH ? "TAP TO CLOSE" : "PRESS ANY KEY OR CLICK TO CLOSE", scale: 1, tint: 0x9aa6c8, alpha: 0.8});
        var f = Neon.build(this, lines, 0x58d68d, W);
        f.box.setPosition(W / 2, H / 2);
        this.openedAt = this.time.now;
        this.input.on('pointerup', () => this.close());
        this.input.keyboard.on('keydown', () => this.close());
    }

    close(){
        if(this.leaving || this.time.now - this.openedAt < 250) return;
        this.leaving = true;
        this.scene.stop();
        this.scene.resume(this.parentKey);
    }
}
