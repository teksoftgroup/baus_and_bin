// Sound helpers. Volumes come from the save file (set in the options screen).
function playSfx(sound, base, jitter, rate){
    var cfg = {volume: (base === undefined ? 1 : base) * SAVE.data.sfxVolume};
    if(jitter || rate) cfg.rate = (rate || 1) + (jitter ? (Math.random() * 2 - 1) * jitter : 0);   // random pitch so repeats don't sound identical
    sound.play(cfg);
}

// the calm "loading" music used by the Choose Your Pilot and Planetarium screens: loops, stops when the scene shuts down
function playLoadingMusic(scene){
    var music = scene.sound.add('loading_song');
    music.play({loop: true, volume: SAVE.data.musicVolume});
    scene.events.once('shutdown', () => music.stop());
    return music;
}

function applyMusicVolume(soundManager){
    soundManager.sounds.forEach(s => {
        if(s.key === 'main_song' || s.key === 'title_song' || s.key === 'loading_song') s.setVolume(SAVE.data.musicVolume);
    });
}
