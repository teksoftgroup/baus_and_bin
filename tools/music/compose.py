import numpy as np, sys
from scipy.signal import lfilter, butter, fftconvolve
SR = 44100
_fc = {}
def filt(x, fc, kind='low', order=2):
    key = (round(fc), kind, order)
    if key not in _fc: _fc[key] = butter(order, min(fc, SR * 0.45) / (SR / 2), btype=kind)
    b, a = _fc[key]
    return lfilter(b, a, x)

def hz(m): return 440.0 * 2 ** ((np.asarray(m, dtype=float) - 69) / 12)

def osc(wave, f, n, vib=0, vrate=5.5, glide_from=None):
    t = np.arange(n) / SR
    fr = np.full(n, float(f))
    if glide_from is not None:
        g = np.clip(t / 0.12, 0, 1); fr = glide_from + (f - glide_from) * g
    if vib: fr = fr * (1 + vib * np.sin(2 * np.pi * vrate * t) * np.clip(t / 0.4, 0, 1))
    ph = np.cumsum(fr) / SR
    p = ph % 1.0
    if wave == 'sin': return np.sin(2 * np.pi * ph)
    if wave == 'tri': return 4 * np.abs(p - 0.5) - 1
    if wave == 'saw': return 2 * p - 1
    if wave == 'sq': return np.where(p < 0.5, 1.0, -1.0)
    if wave == 'p25': return np.where(p < 0.25, 1.0, -1.0)
    raise ValueError(wave)

def fm(f, n, ratio=2.0, index=3.0, decay=6.0):
    t = np.arange(n) / SR
    mod = np.sin(2 * np.pi * f * ratio * t) * index * np.exp(-t * decay)
    return np.sin(2 * np.pi * f * t + mod)

def envelope(n, a=0.005, rel=0.05, decay=None):
    t = np.arange(n) / SR
    e = np.ones(n)
    if a > 0: e = np.minimum(1, t / a)
    if decay: e = e * np.exp(-t / decay)
    r = int(rel * SR)
    if r > 0 and r < n: e[-r:] *= np.linspace(1, 0, r)
    return e

class Mix:
    def __init__(self, secs):
        self.n = int(secs * SR); self.b = np.zeros((self.n, 2))
    def add(self, sig, t, pan=0.0, g=1.0):
        i = int(t * SR)
        if i >= self.n or i < 0: return
        m = min(len(sig), self.n - i)
        a = (pan + 1) * np.pi / 4
        self.b[i:i + m, 0] += sig[:m] * g * np.cos(a)
        self.b[i:i + m, 1] += sig[:m] * g * np.sin(a)

def reverb(stereo, secs=2.2, seed=1, damp=5000):
    r = np.random.RandomState(seed); n = int(secs * SR)
    t = np.arange(n) / SR; out = np.zeros_like(stereo)
    for c in range(2):
        ir = r.randn(n) * np.exp(-t * (6.0 / secs)); ir = filt(ir, damp)
        ir[:int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
        out[:, c] = fftconvolve(stereo[:, c], ir)[:len(stereo)] * 0.06
    return out

def echo(stereo, delay, fb=0.45, taps=6):
    out = stereo.copy(); d = int(delay * SR)
    for k in range(1, taps + 1):
        sh = np.zeros_like(stereo); sh[d * k:, :] = stereo[:len(stereo) - d * k, ::(-1 if k % 2 else 1)]
        out += sh * (fb ** k)
    return out

# ---------- drums ----------
def kick(f0=48, punch=120, dur=0.32, decay=9):
    n = int(dur * SR); t = np.arange(n) / SR
    f = f0 + punch * np.exp(-t * 38); ph = np.cumsum(f) / SR
    return (np.sin(2 * np.pi * ph) * np.exp(-t * decay) + 0.25 * np.random.randn(n) * np.exp(-t * 300)) * 1.0
def snare(tone=190, dur=0.28, noise=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; r = np.random.randn(n)
    return filt(r, 1500, 'high') * np.exp(-t * 16) * 0.8 * noise + np.sin(2 * np.pi * tone * t) * np.exp(-t * 28) * 0.6
def hat(open_=False):
    n = int((0.22 if open_ else 0.05) * SR); t = np.arange(n) / SR
    return filt(np.random.randn(n), 7500, 'high') * np.exp(-t * (14 if open_ else 70)) * 0.5
def clang(f=520, dur=0.45):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * r * t + k) * a for k, (r, a) in enumerate([(1, 1), (2.76, .7), (5.4, .5), (8.93, .35), (11.3, .2)]))
    return filt(s, 9000) * np.exp(-t * 8) * 0.3
def tom(f=110, dur=0.35):
    n = int(dur * SR); t = np.arange(n) / SR; ph = np.cumsum(f * (1 + 0.6 * np.exp(-t * 18))) / SR
    return np.sin(2 * np.pi * ph) * np.exp(-t * 9) * 0.8
def crash(dur=2.2):
    n = int(dur * SR); t = np.arange(n) / SR
    return filt(np.random.randn(n), 4500, 'high') * np.exp(-t * 2.2) * 0.45
def riser(dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = filt(np.random.randn(n), 3000, 'high') * (t / dur) ** 2
    return x * 0.5

# ---------- pitched voices ----------
def voice(kind, midi, dur, g=1.0, **k):
    n = int(dur * SR); f = float(hz(midi))
    if kind == 'pad':                     # detuned saws, slow attack, soft top
        s = sum(osc('saw', f * (1 + d), n) for d in (-0.006, 0, 0.006, 0.013)) / 4
        s = filt(s, k.get('cut', 1400)) * envelope(n, a=k.get('a', 0.6), rel=k.get('rel', 0.8))
    elif kind == 'bass':
        s = filt(osc(k.get('wave', 'saw'), f, n), k.get('cut', 420)) + 0.6 * osc('sin', f / 2 if f > 70 else f, n)
        s = s * envelope(n, a=0.004, rel=0.04, decay=k.get('decay'))
    elif kind == 'pluck':
        s = filt(osc(k.get('wave', 'p25'), f, n), k.get('cut', 3500)) * envelope(n, a=0.002, rel=0.03, decay=k.get('decay', 0.18))
    elif kind == 'lead':
        s = filt(osc(k.get('wave', 'saw'), f, n, vib=k.get('vib', 0.006), vrate=k.get('vrate', 5.5), glide_from=k.get('glide')) + 0.5 * osc(k.get('wave', 'saw'), f * 1.004, n), k.get('cut', 3200))
        s = s * envelope(n, a=k.get('a', 0.02), rel=k.get('rel', 0.12))
    elif kind == 'soft':                  # airy flute-like sine/tri
        s = (osc('sin', f, n, vib=0.004, vrate=5) + 0.35 * osc('tri', f * 2, n)) * envelope(n, a=k.get('a', 0.12), rel=k.get('rel', 0.5))
    elif kind == 'mellow':                # smooth, round and low: a sine with a faint second partial (no buzz, no breath)
        s = filt(osc('sin', f, n, vib=0.003, vrate=4.5) + 0.14 * osc('sin', f * 2, n), k.get('lp', 650), 'low', 4) * envelope(n, a=k.get('a', 0.25), rel=k.get('rel', 0.7))
    elif kind == 'bell':
        s = fm(f, n, ratio=k.get('ratio', 3.5), index=k.get('index', 2.5), decay=k.get('fdecay', 5)) * envelope(n, a=0.002, rel=0.05, decay=k.get('decay', 0.9))
    elif kind == 'drop':                  # water drop: quick falling blip with a long tail
        t = np.arange(n) / SR; fr = f * (1 + 0.5 * np.exp(-t * 40)); s = np.sin(2 * np.pi * np.cumsum(fr) / SR) * envelope(n, a=0.001, rel=0.05, decay=0.25)
    else: raise ValueError(kind)
    return s * g

IV = {'m': [0, 3, 7], 'M': [0, 4, 7], 'm7': [0, 3, 7, 10], 'M7': [0, 4, 7, 11], 'dim': [0, 3, 6], 'sus': [0, 5, 7], 'm9': [0, 3, 7, 10, 14], 'M9': [0, 4, 7, 11, 14], '5': [0, 7, 12]}
NOTE = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
def chord(name, oct_=4):
    r, ty = name; return [12 * (oct_ + 1) + NOTE[r] + i for i in IV[ty]]
def ladder(name, oct_=4, n=3):
    base = chord(name, oct_); out = []
    for o in range(n):
        out += [b + 12 * o for b in base]
    return out

class Song:
    def __init__(self, bpm, bars, prog, seed):
        self.bpm = bpm; self.step = 60.0 / bpm / 4; self.bars = bars; self.prog = prog
        self.barlen = self.step * 16; self.total = self.barlen * bars; self.tail = 3.5
        self.rng = np.random.RandomState(seed); np.random.seed(seed)
        L = self.total + self.tail
        self.drums, self.bass, self.verb, self.dry, self.echoes = Mix(L), Mix(L), Mix(L), Mix(L), Mix(L)
    def t(self, bar, step=0): return bar * self.barlen + step * self.step
    def chord_at(self, bar): return self.prog[bar % len(self.prog)]
    def finish(self, path, vol=0.9, echo_delay=None, verb_secs=2.4, lp=None):
        n = int(self.total * SR); tailn = int(self.tail * SR)
        out = self.drums.b + self.bass.b + self.dry.b
        out = out + reverb(self.verb.b, verb_secs) * 1.0 + self.verb.b * 0.55
        if echo_delay: out = out + echo(self.echoes.b, echo_delay) * 0.6
        else: out = out + self.echoes.b
        loop = out[:n].copy(); m = min(tailn, len(out) - n); loop[:m] += out[n:n + m]      # fold the tail onto the start: seamless loop
        if lp: loop = filt(loop.T, lp, 'low', 2).T          # tame the top end
        loop = np.tanh(loop * 1.3) / np.tanh(1.3)
        loop = loop / max(1e-9, np.max(np.abs(loop))) * vol
        import wave
        pcm = (np.clip(loop, -1, 1) * 32767).astype('<i2')
        with wave.open(path, 'wb') as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

def sections(pattern, bars_per=8):
    # pattern: list of sets of layer names, one per 8-bar section
    return [(i * bars_per, (i + 1) * bars_per, s) for i, s in enumerate(pattern)]

def on(secs, bar, layer):
    return any(a <= bar < b and layer in s for a, b, s in secs)
