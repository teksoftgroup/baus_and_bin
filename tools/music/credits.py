# credits music: slow, soft synthwave (run: python3 credits.py OUT.wav)
import sys
from compose import *

def credits(path, arp=True):
    s = Song(76, 48, [('Eb', 'M7'), ('C', 'm7'), ('Ab', 'M7'), ('Bb', 'M'), ('Ab', 'M7'), ('Bb', 'M'), ('C', 'm7'), ('G', 'm7')], 77)
    ALL = {'pad', 'bass', 'arp', 'kick', 'hat', 'lead', 'harm'}
    S = sections([{'pad', 'arp'}, {'pad', 'arp', 'bass', 'kick'}, {'pad', 'arp', 'bass', 'kick', 'hat', 'lead'},
                  {'pad', 'arp', 'bass', 'lead'}, ALL, {'pad', 'arp', 'lead'}])
    K = kick(f0=45, punch=60, dur=0.4, decay=11)
    phr = [[(0, 3, 6), (6, 4, 2), (8, 5, 6), (14, 4, 2)], [(0, 4, 8), (8, 3, 4), (12, 2, 4)],
           [(0, 5, 6), (6, 4, 2), (8, 3, 8)], [(0, 2, 8), (8, 3, 4), (12, 4, 4)]]
    for bar in range(s.bars):
        c = s.chord_at(bar); root = chord(c, 2)[0]; lad = ladder(c, 4, 3)
        if on(S, bar, 'pad'):
            for m in chord(c, 3) + [chord(c, 4)[1]]:
                s.verb.add(voice('pad', m, s.barlen * 1.05, cut=1500, a=0.9, rel=1.1), s.t(bar), g=0.2)
        if on(S, bar, 'bass'):
            for i in (0, 6, 8):
                s.bass.add(voice('bass', root, s.step * (5 if i == 0 else 2.5), wave='saw', cut=260, decay=None), s.t(bar, i), g=0.55 if i == 0 else 0.4)
        if on(S, bar, 'kick'):
            for i in (0, 8): s.drums.add(K, s.t(bar, i), g=0.5)
        if on(S, bar, 'hat'):
            for i in (4, 12): s.drums.add(hat(False), s.t(bar, i), pan=0.3, g=0.16)
            s.drums.add(hat(True), s.t(bar, 14), pan=-0.3, g=0.12)
        if arp and on(S, bar, 'arp'):
            seq = [0, 1, 2, 1, 3, 2, 1, 2]
            for j, q in enumerate(seq):
                s.verb.add(voice('bell', lad[q], 0.9, ratio=1.0, index=1.1, fdecay=7, decay=0.5), s.t(bar, j * 2), pan=-0.5 + 0.14 * j, g=0.2)
                s.echoes.add(voice('bell', lad[q], 0.9, ratio=1.0, index=1.1, fdecay=7, decay=0.5), s.t(bar, j * 2), pan=0.3, g=0.05)
        if on(S, bar, 'lead'):
            melody(s, bar, phr[bar % 4], lad, 'lead', s.verb, 0.26, wave='saw', cut=1700, vib=0.007, vrate=4.8, a=0.06, rel=0.4, pan=0.1)
        if on(S, bar, 'harm'):
            if arp:        # the original version: airy flute-like line
                melody(s, bar, [(a, b - 1, c2) for a, b, c2 in phr[bar % 4]], lad, 'soft', s.verb, 0.18, a=0.1, rel=0.5, pan=-0.25)
            else:          # the no-arpeggio version: the same line an octave lower, with a smooth round tone
                melody(s, bar, [(a, b - 1, c2) for a, b, c2 in phr[bar % 4]], lad, 'mellow', s.verb, 0.2, shift=-12, a=0.3, rel=0.8, pan=-0.25)
    s.finish(path, echo_delay=s.step * 3, verb_secs=3.6, lp=8000)

def melody(song, bar, phrase, lad, kind, bus, g, **k):
    for st, idx, ln in phrase:
        k2 = dict(k); sh = k2.pop('shift', 0)
        bus.add(voice(kind, lad[idx % len(lad)] + sh, ln * song.step * 0.97, **k2), song.t(bar, st), pan=k.get('pan', 0.1), g=g)

if __name__ == '__main__':
    credits(sys.argv[1], arp=not (len(sys.argv) > 2 and sys.argv[2] == 'noarp'))          # add 'noarp' for the version without the arpeggio
