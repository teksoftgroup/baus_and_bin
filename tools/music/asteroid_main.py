# Asteroid Belt, version 3: built to follow what was measured in main_track:
# 161.5 BPM, one chord per bar (maj7 / sus4 / minor 7 in C minor: Eb, Ab, G sus, Cm), a steady eighth-note bass that rides the chord root
# and walks up into the next chord, a mid-range arpeggio, soft pads, very little treble, a steady level the whole way, almost no drum backbeat.
# On top of that, a little rock: a stomp on the first beat, quiet metal clangs and a tom roll at the end of each phrase.
import sys, os
MIDG = float(os.environ.get('MIDG', '0.35'))          # level of everything above the bass: main_track is almost all bass
BASSCUT = float(os.environ.get('BASSCUT', '240'))
from compose import *

def melody(song, bar, phrase, lad, kind, bus, g, **k):
    for st, idx, ln in phrase:
        bus.add(voice(kind, lad[idx % len(lad)], ln * song.step * 0.96, **k), song.t(bar, st), pan=k.get('pan', 0.1), g=g)

def asteroid_main(path):
    A = [('Eb', 'M7'), ('Ab', 'M7'), ('G', 'sus'), ('C', 'm7')]
    B = [('Bb', 'M7'), ('Ab', 'M7'), ('G', 'sus'), ('C', 'm7')]
    Cc = [('F', 'sus'), ('Ab', 'M7'), ('G', 'sus'), ('G', 'sus')]
    prog = A + A + B + B + Cc + A + B + Cc                     # 32 bars of chords, repeated: 2 x 32 = 64 bars
    s = Song(161.5, 64, prog + prog, 91)
    S = sections([{'pad', 'bass', 'arp'}, {'pad', 'bass', 'arp', 'stomp'}, {'pad', 'bass', 'arp', 'stomp', 'lead', 'clang'}, {'pad', 'bass', 'arp', 'stomp', 'lead', 'clang'},
                  {'pad', 'bass', 'arp', 'stomp', 'clang'}, {'pad', 'bass', 'arp', 'stomp', 'lead', 'clang', 'harm'}, {'pad', 'bass', 'arp', 'stomp', 'lead', 'clang', 'harm'}, {'pad', 'bass', 'arp'}])
    K = kick(f0=46, punch=80, dur=0.3, decay=10)
    pool = [60, 63, 67, 70, 72, 75]
    phr = [[(0, 3, 6), (6, 4, 2), (8, 5, 6), (14, 4, 2)], [(0, 4, 8), (8, 3, 4), (12, 5, 4)], [(0, 5, 6), (6, 4, 2), (8, 3, 8)], [(0, 3, 4), (4, 4, 4), (8, 5, 8)]]
    def rootm(c):
        r = chord(c, 0)[0]
        while r < 31: r += 12                 # bass notes sit around G1 to Eb2 (50 to 78 Hz), like main_track
        while r >= 43: r -= 12
        return r
    for bar in range(s.bars):
        c = s.chord_at(bar); nxt = s.chord_at(bar + 1); root = rootm(c); nroot = rootm(nxt); lad = ladder(c, 4, 3)
        if on(S, bar, 'bass'):
            for e in range(8):
                if e == 5: continue
                m = root if e < 5 else (nroot - (3 if e == 6 else 1))
                s.bass.add(voice('bass', m, s.step * 1.9, wave='saw', cut=BASSCUT, decay=None), s.t(bar, e * 2), g=1.0)
        if on(S, bar, 'pad'):
            for m in chord(c, 3): s.verb.add(voice('pad', m, s.barlen * 1.03, cut=900, a=0.35), s.t(bar), g=0.2 * MIDG)
        if on(S, bar, 'arp'):
            seq = [0, 1, 2, 3, 2, 1, 2, 1]
            for j, q in enumerate(seq):
                v = voice('pluck', lad[q + 2], s.step * 1.8, wave='p25', cut=1700, decay=0.22)
                s.verb.add(v, s.t(bar, j * 2), pan=-0.35 if j % 2 else 0.35, g=0.26 * MIDG)
        if on(S, bar, 'stomp'): s.drums.add(K, s.t(bar), g=0.55)
        if on(S, bar, 'clang'):
            for i in range(16):
                if s.rng.rand() < 0.07: s.drums.add(clang(float(hz(s.rng.choice(pool)) * 2), 0.6), s.t(bar, i), pan=s.rng.uniform(-0.6, 0.6), g=0.28 * MIDG)
        if on(S, bar, 'lead'):
            melody(s, bar, phr[bar % 4], lad, 'lead', s.verb, 0.22 * MIDG, wave='saw', cut=1500, vib=0.005, a=0.03, rel=0.2, pan=0.15)
        if on(S, bar, 'harm'):
            melody(s, bar, [(a, b - 2, c2) for a, b, c2 in phr[bar % 4]], lad, 'soft', s.verb, 0.14 * MIDG, a=0.05, rel=0.3, pan=-0.2)
        if bar % 8 == 7 and bar < 63:                         # a short tom roll before each new phrase
            for i, f in zip((12, 13, 14, 15), (140, 120, 105, 90)): s.drums.add(tom(f), s.t(bar, i), g=0.5 * MIDG)
    s.finish(path, echo_delay=s.step * 3, verb_secs=1.4, lp=9000)

if __name__ == '__main__':
    asteroid_main(sys.argv[1])
