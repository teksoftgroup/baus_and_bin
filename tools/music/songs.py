import sys, numpy as np
from compose import *

def grid(song, bar, pattern, fn):
    for i, ch in enumerate(pattern):
        if ch not in '.': fn(song.t(bar, i), i, ch)

def melody(song, bar, phrase, lad, kind, bus, g, **k):
    for st, idx, ln in phrase:
        m = lad[idx % len(lad)]
        bus.add(voice(kind, m, ln * song.step * 0.96, **k), song.t(bar, st), pan=k.get('pan', 0.1), g=g)

# =====================================================================  STAGE 2: ASTEROID BELT
def thump(f=56, dur=0.34):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.5 * np.exp(-t * 30))) / SR) * np.exp(-t * 13)
    return filt(x, 160) * 1.3

def asteroid(path, variant='normal'):          # 'deep' adds a low sub bass under the whole song
    s = Song(150, 64, [('C', 'm'), ('C', 'm'), ('Ab', 'M'), ('Bb', 'M'), ('C', 'm'), ('F', 'm'), ('Ab', 'M'), ('G', 'M')], 21)
    S = sections([{'bass', 'hat', 'clang'}, {'bass', 'hat', 'kick', 'clang', 'arp'}, {'bass', 'hat', 'kick', 'snare', 'clang', 'arp', 'pad'},
                  {'bass', 'hat', 'kick', 'snare', 'clang', 'arp', 'pad', 'lead'}, {'bass', 'kick', 'snare', 'hat', 'pad', 'arp'},
                  {'bass', 'hat', 'kick', 'snare', 'clang', 'arp', 'pad', 'lead'}, {'bass', 'hat', 'kick', 'snare', 'clang', 'arp', 'pad', 'lead'},
                  {'bass', 'hat', 'clang', 'pad'}])
    deep = variant == 'deep'
    K, SN, H, CL = (kick(f0=44, punch=110, decay=7) if deep else kick()), snare(), hat(), None
    pool = [60, 63, 67, 70, 72, 75, 79]
    lead_a = [(0, 4, 6), (6, 5, 2), (8, 6, 4), (12, 5, 4)]
    lead_b = [(0, 7, 6), (6, 6, 2), (8, 5, 3), (11, 4, 5)]
    for bar in range(s.bars):
        c = s.chord_at(bar); root = chord(c, 2)[0]; lad = ladder(c, 4, 3)
        if on(S, bar, 'bass'):
            def b(t, i, ch):
                m = root + (12 if ch == 'o' else 0)
                s.bass.add(voice('bass', m, s.step * 1.6, cut=520, decay=0.25), t, g=0.7)
            grid(s, bar, 'x.xo..x.x.xo..xo', b)
        if deep and on(S, bar, 'bass'):          # sub bass: a saturated sine an octave under the bass line (the squash lets small speakers hear it)
            def sub(t, i, ch):
                x = np.tanh(2.2 * voice('pad', root - 12 if root - 12 >= 28 else root, s.step * (3.6 if i in (0, 8) else 1.8), cut=300, a=0.01, rel=0.08)) / 1.6
                s.bass.add(filt(x, 400), t, g=0.85)
            grid(s, bar, 'x.....x...x.....', sub)
            s.bass.add(filt(np.tanh(2.0 * voice('pad', root - 12, s.barlen, cut=200, a=0.2, rel=0.3)) / 1.5, 300), s.t(bar), g=0.5)
        if on(S, bar, 'kick'):
            grid(s, bar, 'x.....x...x.....' if bar % 2 == 0 else 'x.....x...x..x..', lambda t, i, ch: s.drums.add(K, t, g=0.9))
        if on(S, bar, 'snare'):
            grid(s, bar, '....x.......x...', lambda t, i, ch: s.drums.add(SN, t, g=0.7))
        if on(S, bar, 'hat'):
            grid(s, bar, 'x.x.x.x.x.x.x.xo', lambda t, i, ch: s.drums.add(hat(ch == 'o'), t, pan=0.25, g=0.35 if i % 4 else 0.5))
        if on(S, bar, 'clang'):
            for i in range(16):
                if s.rng.rand() < 0.16:
                    s.drums.add(clang(float(hz(s.rng.choice(pool)) * 2)), s.t(bar, i), pan=s.rng.uniform(-0.7, 0.7), g=0.55)
        if on(S, bar, 'arp'):
            seq = [0, 1, 2, 1, 3, 2, 1, 2, 0, 2, 3, 4, 3, 2, 1, 2]
            for i, q in enumerate(seq):
                v = voice('pluck', lad[q + 3], s.step * 0.9, wave='p25', cut=3200, decay=0.12)
                s.verb.add(v, s.t(bar, i), pan=-0.4 if i % 2 else 0.4, g=0.26)
        if on(S, bar, 'pad'):
            for m in chord(c, 3): s.verb.add(voice('pad', m, s.barlen * 1.02, cut=1100, a=0.5), s.t(bar), pan=0, g=0.16)
        if on(S, bar, 'lead'):
            melody(s, bar, lead_a if bar % 2 == 0 else lead_b, lad, 'lead', s.verb, 0.3, wave='saw', cut=2600, vib=0.005, pan=0.15)
        if bar % 8 == 7 and bar < 63:          # tom fill into the next section
            for i, f in zip((8, 10, 12, 13, 14, 15), (150, 130, 110, 100, 90, 80)): s.drums.add(tom(f), s.t(bar, i), g=0.7)
        if bar % 8 == 0: s.drums.add(crash(), s.t(bar), g=0.45)
    s.finish(path, echo_delay=s.step * 3, verb_secs=1.6)

# =====================================================================  STAGE 3: DEEP CAVES
def caves(path, variant='calm'):          # 'calm' = no high notes, 'heart' = a heartbeat where they were
    s = Song(84, 32, [('C', 'm9'), ('C', 'm9'), ('Db', 'M7'), ('Db', 'M7'), ('C', 'm9'), ('C', 'm9'), ('Bb', 'm7'), ('G', 'sus')], 33)
    S = sections([{'drone', 'drops'}, {'drone', 'drops', 'pad'}, {'drone', 'drops', 'pad', 'bell', 'beat'}, {'drone', 'drops', 'pad', 'bell', 'beat', 'lead'},
                  {'drone', 'drops', 'pad', 'rumble'}, {'drone', 'drops', 'pad', 'bell', 'beat', 'lead'}, {'drone', 'drops', 'pad', 'bell', 'beat', 'lead', 'rumble'},
                  {'drone', 'drops', 'pad'}], 4)
    K = kick(f0=42, punch=60, dur=0.5, decay=6)
    scale = [60, 62, 63, 65, 67, 68, 70, 72, 75, 77, 79, 82]       # C natural minor, high register for the drops
    tone = lambda c: ladder(c, 4, 3)
    for bar in range(s.bars):
        c = s.chord_at(bar); root = chord(c, 1)[0]; lad = tone(c)
        if on(S, bar, 'drone'):
            if bar % 2 == 0:
                s.bass.add(voice('pad', root, s.barlen * 2.05, cut=300, a=1.2, rel=1.4), s.t(bar), g=0.45)
                s.bass.add(voice('pad', root + 12, s.barlen * 2.05, cut=500, a=1.5, rel=1.4), s.t(bar), g=0.2)
        if on(S, bar, 'pad') and bar % 2 == 0:
            for m in chord(c, 3): s.verb.add(voice('pad', m, s.barlen * 2.1, cut=900, a=1.4, rel=1.5), s.t(bar), g=0.13)
        if on(S, bar, 'drops'):
            for i in range(16):
                if s.rng.rand() < 0.085:
                    m = int(s.rng.choice(scale)) + 12 * int(s.rng.choice([0, 1]))
                    s.echoes.add(voice('drop', m, 0.5), s.t(bar, i), pan=s.rng.uniform(-0.8, 0.8), g=0.22)
        if on(S, bar, 'beat'):
            for i in (0, 3, 8): s.drums.add(K, s.t(bar, i), g=0.55 if i == 0 else 0.3)
            if bar % 2: s.drums.add(clang(310, 0.9), s.t(bar, 12), pan=0.3, g=0.35)
        if on(S, bar, 'bell') and variant == 'heart':          # a heartbeat (lub-dub, once a beat) takes the place of the high bells and flute
            for beat in range(4):
                s.drums.add(thump(56, 0.34), s.t(bar, beat * 4), g=0.95)
                s.drums.add(thump(68, 0.26), s.t(bar, beat * 4 + 1.6), g=0.55)
        if False:
            for j, q in enumerate([0, 2, 4, 2, 3, 1, 2, 0]):
                s.verb.add(voice('bell', lad[q + 3], 1.2, ratio=2.0, index=1.6, decay=0.8), s.t(bar, j * 2), pan=-0.5 + 0.14 * j, g=0.18)
        if False and bar % 2 == 0:
            melody(s, bar, [(0, 7, 12), (12, 6, 4), (16, 5, 8), (24, 4, 8)] if bar % 4 == 0 else [(0, 6, 8), (8, 8, 8), (16, 7, 12), (28, 6, 4)], lad, 'soft', s.verb, 0.36, a=0.2, rel=0.6, pan=0.1)
        if on(S, bar, 'rumble'):
            n = int(s.barlen * SR); t = np.arange(n) / SR
            r = filt(np.random.randn(n), 140) * (0.6 + 0.4 * np.sin(2 * np.pi * t / s.barlen * 2)) * 0.5
            s.bass.add(r, s.t(bar), g=0.55)
    s.finish(path, echo_delay=s.step * 6, verb_secs=4.0)

# =====================================================================  STAGE 4: ALIEN FLEET
def fleet(path):
    s = Song(116, 48, [('C', 'm'), ('Db', 'M'), ('C', 'm'), ('Gb', 'M'), ('C', 'm'), ('Db', 'M'), ('C', 'dim'), ('G', 'sus')], 44)
    S = sections([{'bass', 'hat', 'bleep'}, {'bass', 'hat', 'bleep', 'kick', 'pad'}, {'bass', 'hat', 'bleep', 'kick', 'snare', 'pad', 'stab'},
                  {'bass', 'hat', 'bleep', 'kick', 'snare', 'pad', 'stab', 'lead'}, {'bass', 'pad', 'bleep', 'kick', 'lead'},
                  {'bass', 'hat', 'bleep', 'kick', 'snare', 'pad', 'stab', 'lead'}])
    K, SN = kick(f0=52), snare(tone=210)
    ws = [60, 62, 64, 66, 68, 70, 72, 74, 76, 78]                 # whole-tone: floaty, alien
    leadnotes = [0, 2, 3, 2, 5, 4, 3, 2, 0, 3, 5, 7, 6, 5, 4, 3]
    for bar in range(s.bars):
        c = s.chord_at(bar); root = chord(c, 2)[0]; lad = ladder(c, 4, 3)
        if on(S, bar, 'bass'):
            def b(t, i, ch):
                s.bass.add(voice('bass', root + (12 if i in (6, 14) else 0), s.step * 0.9, wave='sq', cut=360, decay=0.2), t, g=0.6)
            grid(s, bar, 'xxx.xxx.xxx.xxx.', b)
        if on(S, bar, 'kick'): grid(s, bar, 'x.....x.x.......', lambda t, i, ch: s.drums.add(K, t, g=0.85))
        if on(S, bar, 'snare'): grid(s, bar, '....x.....x.x...', lambda t, i, ch: s.drums.add(SN, t, g=0.6 if i != 10 else 0.3))
        if on(S, bar, 'hat'): grid(s, bar, 'xxxxxxxxxxxxxxxx', lambda t, i, ch: s.drums.add(hat(i == 14), t, pan=0.3, g=0.3 if i % 2 else 0.18))
        if on(S, bar, 'pad'):
            for m in chord(c, 3): s.verb.add(voice('pad', m, s.barlen * 1.02, cut=800, a=0.4), s.t(bar), g=0.15)
        if on(S, bar, 'stab'):
            for m in (root + 12 + 6, root + 24): s.verb.add(voice('pluck', m, s.step * 2, wave='saw', cut=2400, decay=0.16), s.t(bar, 6), g=0.28)
        if on(S, bar, 'bleep'):
            for i in range(16):
                if s.rng.rand() < 0.28:
                    m = int(s.rng.choice(ws)) + 12
                    s.echoes.add(voice('bell', m, 0.5, ratio=1.41, index=3.2, fdecay=9, decay=0.14), s.t(bar, i), pan=s.rng.uniform(-0.8, 0.8), g=0.2)
        if on(S, bar, 'lead'):
            seq = leadnotes[(bar % 2) * 8:(bar % 2) * 8 + 8]
            for j, q in enumerate(seq):
                m = ws[q % len(ws)] + (12 if q > 6 else 0)
                prev = ws[seq[j - 1] % len(ws)] if j else m
                s.verb.add(voice('lead', m, s.step * 1.9, wave='sq', cut=2200, vib=0.014, vrate=8.5, a=0.01, glide=float(hz(prev)) if j else None), s.t(bar, j * 2), pan=0.2, g=0.2)
        if bar % 8 == 7: s.drums.add(riser(s.step * 8), s.t(bar, 8), g=0.5)
        if bar % 8 == 0 and bar: s.drums.add(crash(), s.t(bar), g=0.4)
    s.finish(path, echo_delay=s.step * 3, verb_secs=2.0)

# =====================================================================  STAGE 5: FINAL APPROACH
def final(path):
    s = Song(168, 64, [('C', 'm'), ('Ab', 'M'), ('Eb', 'M'), ('Bb', 'M'), ('C', 'm'), ('Ab', 'M'), ('F', 'm'), ('G', 'M')], 55)
    allp = {'bass', 'hat', 'kick', 'snare', 'pad', 'arp', 'lead', 'harm'}
    S = sections([{'bass', 'pad', 'hat'}, {'bass', 'pad', 'hat', 'kick', 'snare', 'arp'}, {'bass', 'pad', 'hat', 'kick', 'snare', 'arp', 'lead'}, allp,
                  {'pad', 'arp', 'lead'}, allp, allp, {'bass', 'kick', 'snare', 'hat', 'pad', 'arp'}])
    K, SN = kick(f0=52, punch=140), snare(tone=200)
    hero = [[(0, 7, 6), (6, 8, 2), (8, 9, 6), (14, 8, 2)], [(0, 10, 8), (8, 9, 4), (12, 8, 4)], [(0, 7, 4), (4, 8, 4), (8, 9, 4), (12, 11, 4)], [(0, 10, 12), (12, 9, 2), (14, 8, 2)]]
    for bar in range(s.bars):
        c = s.chord_at(bar); root = chord(c, 2)[0]; lad = ladder(c, 3, 4)          # one octave lower than before: the melody and arp were shrill
        if on(S, bar, 'bass'):
            grid(s, bar, 'xxxxxxxxxxxxxxxx', lambda t, i, ch: s.bass.add(voice('bass', root + (12 if i % 4 == 2 else 0), s.step * 0.85, cut=640, decay=0.14), t, g=0.6))
        if on(S, bar, 'kick'): grid(s, bar, 'x...x...x...x.x.', lambda t, i, ch: s.drums.add(K, t, g=0.9))
        if on(S, bar, 'snare'):
            grid(s, bar, '....x.......x...', lambda t, i, ch: s.drums.add(SN, t, g=0.75))
            if bar % 4 == 3: grid(s, bar, '..............xx', lambda t, i, ch: s.drums.add(SN, t, g=0.45))
        if on(S, bar, 'hat'): grid(s, bar, 'x.x.x.x.x.x.x.xo', lambda t, i, ch: s.drums.add(hat(ch == 'o'), t, pan=0.3, g=0.26))
        if on(S, bar, 'pad'):
            for m in chord(c, 3) + [chord(c, 4)[0]]: s.verb.add(voice('pad', m, s.barlen * 1.02, cut=1700, a=0.15), s.t(bar), g=0.14)
        if on(S, bar, 'arp'):
            for i in range(16):
                s.verb.add(voice('pluck', lad[(i * 5 // 2) % 6 + 3], s.step * 0.9, wave='p25', cut=1800, decay=0.1), s.t(bar, i), pan=-0.4 if i % 2 else 0.4, g=0.17)
        if on(S, bar, 'lead'):
            melody(s, bar, [(a, b - 3, c2) for a, b, c2 in hero[bar % 4]], lad, 'lead', s.verb, 0.3, wave='saw', cut=1900, vib=0.006, pan=0.1)
        if on(S, bar, 'harm'):
            melody(s, bar, [(a, b - 1, c2) for a, b, c2 in hero[bar % 4]], lad, 'lead', s.verb, 0.14, wave='tri', cut=1700, vib=0.005, pan=-0.25)
        if bar % 8 == 0: s.drums.add(crash(), s.t(bar), g=0.3)
        if bar % 8 == 7: s.drums.add(riser(s.barlen), s.t(bar), g=0.3)
    s.finish(path, echo_delay=s.step * 3, verb_secs=1.8, lp=7000)

if __name__ == '__main__':
    out = sys.argv[1]
    for name, fn in (('asteroid', asteroid), ('asteroid_deep', lambda p: asteroid(p, 'deep')), ('caves', caves), ('caves_heart', lambda p: caves(p, 'heart')), ('fleet', fleet), ('final', final)):
        if len(sys.argv) > 2 and name not in sys.argv[2:]: continue
        print('rendering', name, flush=True); fn(out + '/' + name + '.wav')
