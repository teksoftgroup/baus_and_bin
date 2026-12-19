# the game over sound: a blast, then a slow falling minor phrase (run: python3 gameover.py OUT.wav)
import sys, wave
import numpy as np
from compose import *

np.random.seed(7)
m = Mix(3.6)
n = int(1.1 * SR); t = np.arange(n) / SR
m.add(filt(np.random.randn(n), 900) * np.exp(-t * 4.0) * 1.4, 0.0)                           # blast
m.add(np.sin(2 * np.pi * np.cumsum(70 * (1 + 2 * np.exp(-t * 6))) / SR) * np.exp(-t * 3.5) * 1.2, 0.0)    # low boom
m.add(clang(260, 1.0), 0.05, g=0.5)
# falling phrase: G4 Eb4 C4, then a long low C3 that sags in pitch
for i, (note, start, dur) in enumerate([(67, 0.9, 0.5), (63, 1.35, 0.5), (60, 1.8, 0.6)]):
    m.add(voice('soft', note, dur + 0.3, a=0.03, rel=0.3), start, g=0.5)
d = 1.5; n = int(d * SR); t = np.arange(n) / SR
f = 130.8 * (1 - 0.12 * (t / d) ** 2)
x = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * envelope(n, a=0.05, rel=0.9)
m.add(filt(x, 1200), 2.2, g=0.6)
out = reverb(m.b, 1.4) + m.b
out = np.tanh(out * 1.1); out = out / np.max(np.abs(out)) * 0.9
pcm = (np.clip(out, -1, 1) * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
