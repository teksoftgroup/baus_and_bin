// The story at the very start of the first run.
class StoryScene extends Phaser.Scene{
    constructor(){
        super("storyscene");
    }

    create(){
        this.add.tileSprite(0, 0, config.width, config.height, 'background').setOrigin(0, 0).setScale(2);
        this.add.tileSprite(0, 0, config.width, config.height, 'star-background').setOrigin(0, 0);
        this.add.image(config.width - 130, 120, 'planets', 9).setScale(1.9).setAlpha(0.9);
        this.add.image(110, 520, 'planets', 0).setScale(1.3).setAlpha(0.9);

        this.lines = STORY_INTRO.map((text, i) =>
            this.add.bitmapText(config.width / 2, 70 + i * 40, "pixelFont", text, 16).setOrigin(0.5, 0).setScale(i === 2 || i === 8 ? 2.2 : 1.5)
                .setAlpha(0).setTint(i === 2 ? 0x7fffd4 : (i === 8 ? 0xf1c40f : 0xffffff)));
        this.add.image(330, 515, 'portrait_baus').setScale(1.1);
        this.add.image(470, 515, 'portrait_bin').setScale(1.1);
        this.prompt = this.add.bitmapText(config.width / 2, 580, "pixelFont", IS_TOUCH ? "TAP TO CONTINUE" : "PRESS SPACE TO CONTINUE", 16)
            .setOrigin(0.5, 1).setScale(1.2).setAlpha(0);

        // lines appear one by one
        this.lines.forEach((l, i) => this.time.delayedCall(700 + i * 1500, () => this.tweens.add({targets: l, alpha: 1, duration: 600})));
        this.time.delayedCall(700 + this.lines.length * 1500, () => this.tweens.add({targets: this.prompt, alpha: 1, duration: 600, yoyo: true, repeat: -1}));

        this.shown = false;
        this.leaving = false;
        this.input.keyboard.on('keydown-SPACE', () => this.next());
        this.input.keyboard.on('keydown-ENTER', () => this.next());
        this.input.on('pointerup', () => this.next());
    }

    // first press shows all the text, the next one moves on
    next(){
        if(this.leaving) return;
        if(!this.shown){
            this.shown = true;
            this.time.removeAllEvents();
            this.lines.forEach(l => { this.tweens.killTweensOf(l); l.setAlpha(1); });
            this.tweens.add({targets: this.prompt, alpha: 1, duration: 300});
            return;
        }
        this.leaving = true;
        SAVE.data.introSeen = true;
        SAVE.write();
        this.scene.start('mapscene', {mode: 'start'});
    }
}
