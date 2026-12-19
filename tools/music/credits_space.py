# credits, "space chords" version: slow evolving synth chords with a wide stereo spread, a breathing filter, a deep drone and a huge reverb.
# No drums and no melody. Run: python3 credits_space.py OUT.wav
import sys
from compose import *

def swell(f, n, bright_cut, dark_cut, period, phase=0.0, detune=0.007):
    t = np.arange(n) / SR
    raw = sum(osc('saw', f * (1 + d), n) for d in (-detune, 0, detune)) / 3
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * t / period + phase)           # the filter breathes open and closed
    return filt(raw, dark_cut, 'low', 2) * (1 - lfo) + filt(raw, bright_cut, 'low', 2) * lfo

def space(path):
    # one chord every 2 bars (about 6 s): Eb, Cm, Ab, Bb, ... (the same key and mood as the credits song)
    prog = [('Eb', 'M9'), ('C', 'm9'), ('Ab', 'M9'), ('Bb', 'sus'), ('Eb', 'M9'), ('Ab', 'M9'), ('C', 'm9'), ('G', 'm7')]
    chords = [prog[(i // 1) % len(prog)] for i in range(24)]
    s = Song(76, 48, [c for c in chords for _ in (0, 1)], 19)
    for k, c in enumerate(chords):
        bar = k * 2; t0 = s.t(bar); dur = s.barlen * 2.0
        notes = chord(c, 3)
        n = int((dur + 2.4) * SR)                                       # each chord overlaps the next, so there are no gaps
        env = envelope(n, a=2.2, rel=2.4)
        for j, m in enumerate(notes):
            pan = -0.8 + 1.6 * j / max(1, len(notes) - 1)
            x = swell(float(hz(m)), n, 1500, 380, period=6.5 + j * 0.9, phase=j * 1.3 + k)
            s.verb.add(x * env, t0 - 0.4 if k else t0, pan=pan, g=0.13)
        for j, m in enumerate(chord(c, 4)[:3]):                         # a soft shimmer an octave up: pure sines, slowly drifting in level
            t = np.arange(n) / SR
            x = (osc('sin', float(hz(m)) * 1.002, n) + osc('sin', float(hz(m)) * 0.998, n)) * 0.5 * (0.55 + 0.45 * np.sin(2 * np.pi * t / (9 + j * 2) + j + k))
            s.verb.add(filt(x, 1300) * env, t0 - 0.4 if k else t0, pan=0.7 - 0.7 * j, g=0.05)
        root = chord(c, 1)[0]                                            # deep drone under each chord
        nn = int((dur + 1.5) * SR)
        s.bass.add(voice('pad', root, dur + 1.5, cut=220, a=1.6, rel=2.0), t0, g=0.5)
        s.bass.add(np.sin(2 * np.pi * np.cumsum(np.full(nn, float(hz(root)) / 1.0)) / SR) * envelope(nn, a=1.8, rel=2.0) * 0.35, t0, g=0.5)
        if k % 2 == 0:                                                   # a distant, glassy note drifting in the dark now and then
            m = int(chord(c, 4)[2 if k % 4 == 0 else 1])
            s.echoes.add(voice('bell', m, 3.0, ratio=2.0, index=1.2, fdecay=4, decay=1.6), s.t(bar + 1, 8), pan=-0.4 if k % 4 else 0.4, g=0.12)
        if k % 6 == 5:                                                   # a slow whoosh of filtered noise, like a ship passing
            nz = int(5 * SR); tt = np.arange(nz) / SR
            w = filt(np.random.randn(nz), 1200, 'low') * np.sin(np.pi * tt / 5) ** 2
            s.verb.add(filt(w, 120, 'high'), t0 + 2, pan=-0.6, g=0.06)
    s.finish(path, echo_delay=s.step * 6, verb_secs=6.0, lp=7000)

if __name__ == '__main__':
    space(sys.argv[1])
