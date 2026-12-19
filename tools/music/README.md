# Stage songs

`songs.py` composes the songs for stages 2 to 5 (stage 1 uses `main_track`). It is plain Python with numpy and scipy, no samples.

    python3 -m venv venv && venv/bin/pip install numpy scipy
    venv/bin/python songs.py OUT_DIR            # all four, or add names: asteroid caves fleet final

Then each wav was loudness matched and encoded (the main track sits near -13.5 LUFS):

    ffmpeg -i asteroid.wav -af loudnorm=I=-15.2:TP=-1.5:LRA=7 -c:a libvorbis -q:a 4 assets/audio/stage2_asteroid.ogg
    (and the same with libmp3lame -b:a 160k for the .mp3)

The game uses the `deep` Asteroid Belt (`python3 songs.py OUT asteroid_deep`) and the `heart` Deep Caves (`caves_heart`). Their files are named `stage2_asteroid` and `stage3_caves`. The other variants (`asteroid`, `caves`) are still in `songs.py`.

Update: stage 2 now uses the third Asteroid Belt version, `asteroid_main.py`, which follows what was measured in `main_track` (161.5 BPM, one chord per bar, a steady eighth-note bass). Run `python3 asteroid_main.py OUT.wav`. The earlier versions are still in `songs.py`.

The credits use the "space chords" version: `python3 credits_space.py OUT.wav`, encoded as `assets/audio/credits.ogg` and `.mp3`. `credits.py` (the synthwave version, with `noarp` for no arpeggio) is kept for reference.
