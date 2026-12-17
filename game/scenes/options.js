// Pause menu (in game) and Options (from the title): volume sliders, resume / back / quit.
class OptionsScene extends Phaser.Scene{
    constructor(){
        super("optionsscene");
    }

    init(data){
        this.parentKey = data.parent;
        this.inGame = data.mode === 'pause';
        this.selected = 0;
        this.confirmReset = false;
    }

    create(){
        centerMenu(this);
        this.add.rectangle(0, 0, MENU_W, config.height, 0x000000, 0.8).setOrigin(0, 0);
        this.title = this.add.bitmapText(MENU_W/2, 90, "pixelFont", this.inGame ? "PAUSED" : "OPTIONS", 16).setOrigin(0.5, 0).setScale(4);

        // rows: sliders and buttons
        this.rows = [
            {type: 'slider', label: 'MUSIC VOLUME', key: 'musicVolume'},
            {type: 'slider', label: 'SOUND FX VOLUME', key: 'sfxVolume'}
        ];
        if(this.inGame){
            this.rows.unshift({type: 'button', label: 'RESUME', action: () => this.close()});
            this.rows.push({type: 'button', label: 'INSPECT ROCKET', action: () => this.openRocket()});
            var gs = this.scene.get(this.parentKey);
            if(gs && !gs.explorer && gs.levels) this.rows.push({type: 'button', label: 'MAP', action: () => this.openMap()});
            if(gs && gs.explorer && gs.levels.missions) this.rows.push({type: 'button', label: 'MISSIONS', action: () => this.openMissions()});
            if(gs && gs.explorer) { this.rows.push({type: 'button', label: 'STAR CHART', action: () => this.openChart()}); this.rows.push({type: 'button', label: 'ELEMENTS', action: () => this.openElements()}); }
            this.rows.push({type: 'button', label: 'QUIT TO TITLE', quit: true, action: () => this.quit()});
        }
        else{
            this.rows.push({type: 'button', label: 'RESET PROGRESS', danger: true, action: () => this.askReset()});
            this.rows.push({type: 'button', label: 'BACK', back: true, action: () => this.close()});     // set apart and coloured so it is easy to find
        }

        this.gfx = this.add.graphics();
        var tight = this.rows.length > 6;          // the Explorer pause menu has many rows: pack them closer
        if(tight) this.title.y = 60;
        this.rowY = tight ? 128 : 190; this.rowH = this.rows.length > 7 ? 50 : (tight ? 56 : 64);
        this.rowTop = i => this.rowY + i * this.rowH + (this.rows[i].back || this.rows[i].quit ? 26 : 0);       // BACK and QUIT get a top margin
        this.labels = this.rows.map((row, i) => (row.back || row.quit)
            ? this.add.bitmapText(MENU_W / 2, this.rowTop(i) + (this.rowH - 8) / 2 - 10, "pixelFont", row.label, 16).setOrigin(0.5, 0).setScale(2.2)
            : this.add.bitmapText(130, this.rowTop(i) + (this.rowH - 8) / 2 - 8, "pixelFont", row.label, 16).setScale(1.8));

        this.rows.forEach((row, i) => {
            var y = this.rowTop(i);
            var zone = this.add.zone(100, y, MENU_W - 200, this.rowH - 8).setOrigin(0, 0).setInteractive({useHandCursor: true});
            zone.on('pointermove', () => { if(this.selected !== i){ this.selected = i; this.render(); } });
            zone.on('pointerdown', (pointer) => {
                this.selected = i;
                if(row.type === 'button') return row.action();
                // click on the bar sets the value
                var v = Phaser.Math.Clamp(Math.round(((pointer.x - MENU_X) - 440) / 24) / 10, 0, 1);
                if((pointer.x - MENU_X) >= 430) this.setVolume(row.key, v);
            });
        });

        this.add.bitmapText(MENU_W/2, 572, "pixelFont",
            IS_TOUCH ? "TAP THE BARS TO CHANGE THE VOLUME" : "UP/DOWN CHOOSE   LEFT/RIGHT CHANGE   ENTER SELECT   ESC BACK", 16).setOrigin(0.5, 0).setScale(1.1).setAlpha(0.7);

        var kb = this.input.keyboard;
        kb.on('keydown-UP',    () => { this.selected = (this.selected + this.rows.length - 1) % this.rows.length; this.render(); });
        kb.on('keydown-DOWN',  () => { this.selected = (this.selected + 1) % this.rows.length; this.render(); });
        kb.on('keydown-LEFT',  () => this.nudge(-0.1));
        kb.on('keydown-RIGHT', () => this.nudge(0.1));
        kb.on('keydown-ENTER', () => { var r = this.rows[this.selected]; if(r.type === 'button') r.action(); });
        kb.on('keydown-ESC',   () => this.close());

        this.testSound = this.sound.add('beam-sound');
        this.render();
    }

    nudge(d){
        var row = this.rows[this.selected];
        if(row.type === 'slider') this.setVolume(row.key, SAVE.data[row.key] + d);
    }

    setVolume(key, v){
        v = Math.round(Phaser.Math.Clamp(v, 0, 1) * 10) / 10;
        SAVE.data[key] = v;
        SAVE.write();
        applyMusicVolume(this.sound);                       // music changes live
        if(key === 'sfxVolume') playSfx(this.testSound, 0.3, 0.1);   // let them hear the new level
        this.render();
    }

    render(){
        this.gfx.clear();
        this.rows.forEach((row, i) => {
            var y = this.rowTop(i), sel = i === this.selected;
            if(row.back || row.quit){          // BACK and QUIT are red, set apart from the dark rows so they are not tapped by accident
                var cols = [0x8e2424, 0xc23a3a, 0xff9a9a];        // the same red for both
                this.gfx.fillStyle(sel ? cols[1] : cols[0], 1).fillRoundedRect(100, y, MENU_W - 200, this.rowH - 8, 8);
                this.gfx.lineStyle(3, sel ? 0xf1c40f : cols[2], 1).strokeRoundedRect(100, y, MENU_W - 200, this.rowH - 8, 8);
                this.labels[i].setTint(sel ? 0xf1c40f : 0xffffff);
                return;
            }
            this.gfx.fillStyle(sel ? 0x2c3e75 : 0x151a33, 1).fillRoundedRect(100, y, MENU_W - 200, this.rowH - 8, 8);
            if(sel) this.gfx.lineStyle(3, 0xf1c40f, 1).strokeRoundedRect(100, y, MENU_W - 200, this.rowH - 8, 8);
            if(row.danger && (this.confirmReset || this.labels[i].text === 'PROGRESS ERASED')){ if(!sel && this.confirmReset){ this.confirmReset = false; this.labels[i].text = row.label; } else return; }
            this.labels[i].setTint(row.type === 'button' && sel ? 0xf1c40f : 0xffffff);
            if(row.type !== 'slider') return;
            var level = Math.round(SAVE.data[row.key] * 10);
            for(var p = 0; p < 10; p++){
                this.gfx.fillStyle(p < level ? 0xf1c40f : 0x000000, 1).fillRect(440 + p * 24, y + 14, 20, 28);
                this.gfx.lineStyle(2, 0xffffff, 1).strokeRect(440 + p * 24, y + 14, 20, 28);
            }
        });
    }

    // two taps: the first asks, the second erases all upgrades, stars, energy and kills (volumes are kept)
    askReset(){
        var row = this.rows.find(r => r.danger), i = this.rows.indexOf(row);
        if(!this.confirmReset){
            this.confirmReset = true;
            this.labels[i].text = 'SURE? TAP AGAIN TO ERASE ALL';
            this.labels[i].setTint(0xff6666);
            return;
        }
        SAVE.resetProgress();
        this.confirmReset = false;
        this.labels[i].text = 'PROGRESS ERASED';
        this.render();
        this.labels[i].setTint(0x58d68d);
    }

    openRocket(){
        this.scene.pause();
        this.scene.launch('rocketscene', {parent: 'optionsscene', game: this.parentKey});
    }

    // the journey map (story mode): where you are on the way to Earth 2.0
    openMap(){
        var gs = this.scene.get(this.parentKey);
        this.scene.pause();
        this.scene.launch('mapscene', {mode: 'start', view: true, parent: 'optionsscene', current: gs.levels.index});
        this.scene.bringToTop('mapscene');
    }

    openMissions(){
        var gs = this.scene.get(this.parentKey);
        this.scene.pause();
        this.scene.launch('missionviewscene', {parent: 'optionsscene', missions: gs.levels.missions.list});
        this.scene.bringToTop('missionviewscene');
    }

    openElements(){
        this.scene.pause();
        this.scene.launch('elementsscene', {parent: 'optionsscene'});
    }

    openChart(){
        var gs = this.scene.get(this.parentKey);
        this.scene.pause();
        this.scene.launch('chartscene', {parent: 'optionsscene', runLY: gs && gs.levels ? gs.levels.distance || 0 : 0});
    }

    close(){
        this.scene.stop();
        this.scene.resume(this.parentKey);
    }

    quit(){
        SAVE.write();
        this.scene.stop(this.parentKey);
        this.scene.start('titlescene');
    }
}
